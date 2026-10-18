// Public API of the Identity bounded context.
// Adapters live in "@skillup/identity/infrastructure" and are wired by the composition root.
export { GetLearnerProfile, type LearnerProfile, OnboardLearner, UpdatePreferences } from "./application/use-cases";
export type {
  IdentityEvent,
  LearnerOnboarded,
  LearnerPreferencesChanged,
  OnboardingAnswers,
  PreferenceChanges,
} from "./domain/learner";
export {
  type AgeBand,
  CAREER_GOALS,
  type CareerGoal,
  DAILY_GOAL_MINUTES,
  type DailyGoalMinutes,
  GAMIFICATION_MODES,
  type GamificationMode,
  MINIMUM_AGE,
  PERSONAS,
  type Persona,
} from "./domain/learner-profile";
export type { LearnerRepository } from "./domain/learner-repository";
