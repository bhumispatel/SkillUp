import { domainError, err, ok, type Result } from "@skillup/shared-kernel";

/** Value objects that describe who the learner is and how they want to learn. */

export const PERSONAS = ["explorer", "builder", "switcher"] as const;
export type Persona = (typeof PERSONAS)[number];

export const CAREER_GOALS = ["explore_ai", "land_internship", "switch_to_ai", "level_up_at_work"] as const;
export type CareerGoal = (typeof CAREER_GOALS)[number];

export const DAILY_GOAL_MINUTES = [5, 10, 15, 20] as const;
export type DailyGoalMinutes = (typeof DAILY_GOAL_MINUTES)[number];

/** How loud the game layer is: Zen hides competition, Competitive shows everything. */
export const GAMIFICATION_MODES = ["zen", "balanced", "competitive"] as const;
export type GamificationMode = (typeof GAMIFICATION_MODES)[number];

export type AgeBand = "teen" | "adult";

export const MINIMUM_AGE = 13;

const isOneOf = <T extends string | number>(values: readonly T[], value: unknown): value is T =>
  values.includes(value as T);

export function parsePersona(value: string): Result<Persona> {
  return isOneOf(PERSONAS, value) ? ok(value) : err(domainError("invalid_persona", `Unknown persona "${value}".`));
}

export function parseCareerGoal(value: string): Result<CareerGoal> {
  return isOneOf(CAREER_GOALS, value)
    ? ok(value)
    : err(domainError("invalid_career_goal", `Unknown career goal "${value}".`));
}

export function parseDailyGoalMinutes(value: number): Result<DailyGoalMinutes> {
  return isOneOf(DAILY_GOAL_MINUTES, value)
    ? ok(value)
    : err(domainError("invalid_daily_goal", `Daily goal must be one of ${DAILY_GOAL_MINUTES.join(", ")} minutes.`));
}

export function parseGamificationMode(value: string): Result<GamificationMode> {
  return isOneOf(GAMIFICATION_MODES, value)
    ? ok(value)
    : err(domainError("invalid_gamification_mode", `Unknown gamification mode "${value}".`));
}

export function parseDisplayName(value: string): Result<string> {
  const name = value.trim().replace(/\s+/g, " ");
  if (name.length < 1 || name.length > 40) {
    return err(domainError("invalid_display_name", "Display name must be 1–40 characters."));
  }
  return ok(name);
}

/**
 * We only ask for a birth year, so the learner's exact age is unknown. Using the *youngest*
 * possible age keeps the 13+ rule (COPPA) and teen protections strict.
 */
export function youngestPossibleAge(birthYear: number, now: Date): number {
  return now.getUTCFullYear() - birthYear - 1;
}

export function ageBandFor(birthYear: number, now: Date): Result<AgeBand> {
  const currentYear = now.getUTCFullYear();
  if (!Number.isInteger(birthYear) || birthYear < 1900 || birthYear > currentYear) {
    return err(domainError("invalid_birth_year", "Please enter a valid birth year."));
  }
  const age = youngestPossibleAge(birthYear, now);
  if (age < MINIMUM_AGE) {
    return err(domainError("too_young", `SkillUp is for learners aged ${MINIMUM_AGE} and over.`));
  }
  return ok(age < 18 ? "teen" : "adult");
}
