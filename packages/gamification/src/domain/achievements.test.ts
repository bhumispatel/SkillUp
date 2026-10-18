import { describe, expect, it } from "vitest";
import { type AchievementFacts, newlyEarnedAchievements } from "./achievements";

const facts = (overrides: Partial<AchievementFacts> = {}): AchievementFacts => ({
  lessonsCompleted: 0,
  perfectLesson: false,
  maxCombo: 0,
  dailyGoalMet: false,
  streak: 0,
  levelNumber: 1,
  ...overrides,
});

describe("newlyEarnedAchievements", () => {
  it("earns nothing before any activity", () => {
    expect(newlyEarnedAchievements(facts(), new Set())).toEqual([]);
  });

  it("earns every achievement whose rule is met", () => {
    const earned = newlyEarnedAchievements(
      facts({ lessonsCompleted: 1, perfectLesson: true, maxCombo: 5, dailyGoalMet: true, streak: 7, levelNumber: 5 }),
      new Set(),
    );
    expect(earned).toEqual([
      "first_lesson",
      "perfect_lesson",
      "on_fire",
      "goal_getter",
      "streak_3",
      "streak_7",
      "one_billion",
    ]);
  });

  it("skips achievements that are already unlocked", () => {
    expect(newlyEarnedAchievements(facts({ lessonsCompleted: 3, streak: 3 }), new Set(["first_lesson"]))).toEqual([
      "streak_3",
    ]);
  });
});
