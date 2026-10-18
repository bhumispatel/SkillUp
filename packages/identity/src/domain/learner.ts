import {
  AggregateRoot,
  createEvent,
  type DomainEvent,
  ok,
  type Result,
  validateTimeZone,
} from "@skillup/shared-kernel";
import {
  type AgeBand,
  ageBandFor,
  type CareerGoal,
  type DailyGoalMinutes,
  type GamificationMode,
  type Persona,
  parseCareerGoal,
  parseDailyGoalMinutes,
  parseDisplayName,
  parseGamificationMode,
  parsePersona,
} from "./learner-profile";

export interface LearnerSnapshot {
  readonly id: string;
  readonly displayName: string;
  readonly persona: Persona;
  readonly careerGoal: CareerGoal;
  readonly birthYear: number;
  readonly dailyGoalMinutes: DailyGoalMinutes;
  readonly gamificationMode: GamificationMode;
  readonly timeZone: string;
  readonly onboardedAt: Date;
  readonly updatedAt: Date;
}

/** Raw onboarding answers, validated by the aggregate. */
export interface OnboardingAnswers {
  readonly displayName: string;
  readonly persona: string;
  readonly careerGoal: string;
  readonly birthYear: number;
  readonly dailyGoalMinutes: number;
  readonly gamificationMode: string;
  readonly timeZone: string;
}

export interface PreferenceChanges {
  readonly displayName?: string;
  readonly dailyGoalMinutes?: number;
  readonly gamificationMode?: string;
  readonly timeZone?: string;
}

interface LearnerSettingsPayload {
  readonly learnerId: string;
  readonly timeZone: string;
  readonly dailyGoalMinutes: number;
}

export type LearnerOnboarded = DomainEvent<
  "identity.LearnerOnboarded",
  LearnerSettingsPayload & { readonly persona: Persona; readonly ageBand: AgeBand }
>;
export type LearnerPreferencesChanged = DomainEvent<"identity.LearnerPreferencesChanged", LearnerSettingsPayload>;
export type IdentityEvent = LearnerOnboarded | LearnerPreferencesChanged;

/**
 * The learner's profile. Credentials live in the auth system; this aggregate shares the same id
 * and owns everything SkillUp needs to personalise learning.
 */
export class Learner extends AggregateRoot<IdentityEvent> {
  private constructor(private props: LearnerSnapshot) {
    super();
  }

  static onboard(id: string, answers: OnboardingAnswers, now: Date): Result<Learner> {
    const displayName = parseDisplayName(answers.displayName);
    if (!displayName.ok) return displayName;
    const persona = parsePersona(answers.persona);
    if (!persona.ok) return persona;
    const careerGoal = parseCareerGoal(answers.careerGoal);
    if (!careerGoal.ok) return careerGoal;
    const ageBand = ageBandFor(answers.birthYear, now);
    if (!ageBand.ok) return ageBand;
    const dailyGoal = parseDailyGoalMinutes(answers.dailyGoalMinutes);
    if (!dailyGoal.ok) return dailyGoal;
    const mode = parseGamificationMode(answers.gamificationMode);
    if (!mode.ok) return mode;
    const timeZone = validateTimeZone(answers.timeZone);
    if (!timeZone.ok) return timeZone;

    const learner = new Learner({
      id,
      displayName: displayName.value,
      persona: persona.value,
      careerGoal: careerGoal.value,
      birthYear: answers.birthYear,
      dailyGoalMinutes: dailyGoal.value,
      gamificationMode: mode.value,
      timeZone: timeZone.value,
      onboardedAt: now,
      updatedAt: now,
    });
    learner.record(
      createEvent(
        "identity.LearnerOnboarded",
        {
          learnerId: id,
          timeZone: timeZone.value,
          dailyGoalMinutes: dailyGoal.value,
          persona: persona.value,
          ageBand: ageBand.value,
        },
        now,
      ),
    );
    return ok(learner);
  }

  static restore(snapshot: LearnerSnapshot): Learner {
    return new Learner(snapshot);
  }

  get id(): string {
    return this.props.id;
  }

  /** Age band is derived from the birth year, so teens graduate to adult automatically. */
  ageBand(now: Date): AgeBand {
    const band = ageBandFor(this.props.birthYear, now);
    return band.ok ? band.value : "teen";
  }

  updatePreferences(changes: PreferenceChanges, now: Date): Result<void> {
    const next = { ...this.props };
    if (changes.displayName !== undefined) {
      const name = parseDisplayName(changes.displayName);
      if (!name.ok) return name;
      next.displayName = name.value;
    }
    if (changes.dailyGoalMinutes !== undefined) {
      const goal = parseDailyGoalMinutes(changes.dailyGoalMinutes);
      if (!goal.ok) return goal;
      next.dailyGoalMinutes = goal.value;
    }
    if (changes.gamificationMode !== undefined) {
      const mode = parseGamificationMode(changes.gamificationMode);
      if (!mode.ok) return mode;
      next.gamificationMode = mode.value;
    }
    if (changes.timeZone !== undefined) {
      const tz = validateTimeZone(changes.timeZone);
      if (!tz.ok) return tz;
      next.timeZone = tz.value;
    }

    const settingsChanged =
      next.timeZone !== this.props.timeZone || next.dailyGoalMinutes !== this.props.dailyGoalMinutes;
    this.props = { ...next, updatedAt: now };
    if (settingsChanged) {
      this.record(
        createEvent(
          "identity.LearnerPreferencesChanged",
          { learnerId: this.props.id, timeZone: next.timeZone, dailyGoalMinutes: next.dailyGoalMinutes },
          now,
        ),
      );
    }
    return ok(undefined);
  }

  snapshot(): LearnerSnapshot {
    return { ...this.props };
  }
}
