import { type Clock, domainError, type EventBus, err, ok, type Result } from "@skillup/shared-kernel";
import { Learner, type OnboardingAnswers, type PreferenceChanges } from "../domain/learner";
import type { AgeBand, CareerGoal, DailyGoalMinutes, GamificationMode, Persona } from "../domain/learner-profile";
import type { LearnerRepository } from "../domain/learner-repository";

/** Read model returned to the UI and to other contexts (via the composition root). */
export interface LearnerProfile {
  readonly id: string;
  readonly displayName: string;
  readonly persona: Persona;
  readonly careerGoal: CareerGoal;
  readonly ageBand: AgeBand;
  readonly dailyGoalMinutes: DailyGoalMinutes;
  readonly gamificationMode: GamificationMode;
  readonly timeZone: string;
}

const toProfile = (learner: Learner, now: Date): LearnerProfile => {
  const s = learner.snapshot();
  return {
    id: s.id,
    displayName: s.displayName,
    persona: s.persona,
    careerGoal: s.careerGoal,
    ageBand: learner.ageBand(now),
    dailyGoalMinutes: s.dailyGoalMinutes,
    gamificationMode: s.gamificationMode,
    timeZone: s.timeZone,
  };
};

export class OnboardLearner {
  constructor(
    private readonly learners: LearnerRepository,
    private readonly events: EventBus,
    private readonly clock: Clock,
  ) {}

  async execute(input: OnboardingAnswers & { readonly learnerId: string }): Promise<Result<LearnerProfile>> {
    if (await this.learners.findById(input.learnerId)) {
      return err(domainError("already_onboarded", "This learner has already completed onboarding."));
    }
    const now = this.clock.now();
    const learner = Learner.onboard(input.learnerId, input, now);
    if (!learner.ok) return learner;

    await this.learners.save(learner.value);
    await this.events.publish(learner.value.pullEvents());
    return ok(toProfile(learner.value, now));
  }
}

export class UpdatePreferences {
  constructor(
    private readonly learners: LearnerRepository,
    private readonly events: EventBus,
    private readonly clock: Clock,
  ) {}

  async execute(input: PreferenceChanges & { readonly learnerId: string }): Promise<Result<LearnerProfile>> {
    const learner = await this.learners.findById(input.learnerId);
    if (!learner) return err(domainError("learner_not_found", "Complete onboarding first."));

    const now = this.clock.now();
    const updated = learner.updatePreferences(input, now);
    if (!updated.ok) return updated;

    await this.learners.save(learner);
    await this.events.publish(learner.pullEvents());
    return ok(toProfile(learner, now));
  }
}

export class GetLearnerProfile {
  constructor(
    private readonly learners: LearnerRepository,
    private readonly clock: Clock,
  ) {}

  async execute(input: { readonly learnerId: string }): Promise<LearnerProfile | null> {
    const learner = await this.learners.findById(input.learnerId);
    return learner ? toProfile(learner, this.clock.now()) : null;
  }
}
