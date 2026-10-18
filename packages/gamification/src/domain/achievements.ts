export type AchievementCode =
  | "first_lesson"
  | "perfect_lesson"
  | "on_fire"
  | "goal_getter"
  | "streak_3"
  | "streak_7"
  | "one_billion";

export interface AchievementDefinition {
  readonly code: AchievementCode;
  readonly title: string;
  readonly description: string;
  readonly icon: string;
}

export const ACHIEVEMENTS: Readonly<Record<AchievementCode, AchievementDefinition>> = {
  first_lesson: {
    code: "first_lesson",
    title: "Hello, World!",
    description: "Complete your first lesson.",
    icon: "👋",
  },
  perfect_lesson: {
    code: "perfect_lesson",
    title: "Flawless",
    description: "Finish a lesson with every answer right on the first try.",
    icon: "💎",
  },
  on_fire: {
    code: "on_fire",
    title: "On Fire",
    description: "Get 5 answers in a row right.",
    icon: "🔥",
  },
  goal_getter: {
    code: "goal_getter",
    title: "Goal Getter",
    description: "Hit your daily XP goal.",
    icon: "🎯",
  },
  streak_3: {
    code: "streak_3",
    title: "Habit Forming",
    description: "Reach a 3-day streak.",
    icon: "📅",
  },
  streak_7: {
    code: "streak_7",
    title: "Week Warrior",
    description: "Reach a 7-day streak.",
    icon: "🏆",
  },
  one_billion: {
    code: "one_billion",
    title: "Billion-Param Brain",
    description: "Grow your model to 1B parameters.",
    icon: "🧠",
  },
};

export const ALL_ACHIEVEMENT_CODES = Object.keys(ACHIEVEMENTS) as AchievementCode[];

/** Facts about the player right after a lesson, used to decide which achievements are earned. */
export interface AchievementFacts {
  readonly lessonsCompleted: number;
  readonly perfectLesson: boolean;
  readonly maxCombo: number;
  readonly dailyGoalMet: boolean;
  readonly streak: number;
  readonly levelNumber: number;
}

const RULES: Readonly<Record<AchievementCode, (facts: AchievementFacts) => boolean>> = {
  first_lesson: (f) => f.lessonsCompleted >= 1,
  perfect_lesson: (f) => f.perfectLesson,
  on_fire: (f) => f.maxCombo >= 5,
  goal_getter: (f) => f.dailyGoalMet,
  streak_3: (f) => f.streak >= 3,
  streak_7: (f) => f.streak >= 7,
  one_billion: (f) => f.levelNumber >= 5,
};

/** Returns the achievements earned by these facts that the player does not have yet. */
export function newlyEarnedAchievements(
  facts: AchievementFacts,
  alreadyUnlocked: ReadonlySet<AchievementCode>,
): AchievementCode[] {
  return ALL_ACHIEVEMENT_CODES.filter((code) => !alreadyUnlocked.has(code) && RULES[code](facts));
}
