import { describe, expect, it } from "vitest";
import { COMBO_BONUS, calculateLessonXp, type LessonPerformance, PERFECT_LESSON_BONUS } from "./xp-policy";

const performance = (overrides: Partial<LessonPerformance> = {}): LessonPerformance => ({
  baseXp: 10,
  totalExercises: 5,
  firstTryCorrect: 4,
  maxCombo: 3,
  hintsUsed: 0,
  ...overrides,
});

describe("calculateLessonXp", () => {
  it("awards the lesson's base XP", () => {
    expect(calculateLessonXp(performance())).toEqual({ base: 10, perfectBonus: 0, comboBonus: 0, total: 10 });
  });

  it("adds a bonus for a perfect lesson", () => {
    const xp = calculateLessonXp(performance({ firstTryCorrect: 5 }));
    expect(xp.perfectBonus).toBe(PERFECT_LESSON_BONUS);
  });

  it("adds a bonus for a combo of 5 or more", () => {
    expect(calculateLessonXp(performance({ maxCombo: 5 })).comboBonus).toBe(COMBO_BONUS);
    expect(calculateLessonXp(performance({ maxCombo: 4 })).comboBonus).toBe(0);
  });

  it("never penalises hints", () => {
    expect(calculateLessonXp(performance({ hintsUsed: 9 })).total).toBe(10);
  });

  it("rejects impossible performances", () => {
    expect(() => calculateLessonXp(performance({ firstTryCorrect: 6 }))).toThrow();
    expect(() => calculateLessonXp(performance({ baseXp: -1 }))).toThrow();
  });
});
