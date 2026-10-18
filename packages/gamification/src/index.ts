// Public API of the Gamification bounded context (domain types + use cases).
// Adapters live in "@skillup/gamification/infrastructure" and are wired by the composition root.
export { GetLessonReward, GetPlayerStats } from "./application/queries";
export { RewardLessonCompletion, type RewardLessonCompletionInput } from "./application/reward-lesson-completion";
export { SetUpPlayer, type SetUpPlayerInput } from "./application/set-up-player";
export { ACHIEVEMENTS, type AchievementCode, type AchievementDefinition } from "./domain/achievements";
export { dailyGoalXpForMinutes, XP_PER_MINUTE } from "./domain/daily-goal";
export type { Level } from "./domain/level";
export type { GamificationEvent, LessonReward, LessonRewarded, PlayerStats } from "./domain/player";
export type { PlayerRepository } from "./domain/player-repository";
export type { StreakChange } from "./domain/streak";
export type { LessonPerformance, XpBreakdown } from "./domain/xp-policy";
