import { LocalDay } from "@skillup/shared-kernel";
import { describe, expect, it } from "vitest";
import { DailyProgress, dailyGoalXpForMinutes } from "./daily-goal";

const today = LocalDay.parse("2026-10-18");
const tomorrow = LocalDay.parse("2026-10-19");

describe("daily goal", () => {
  it("converts minutes into an XP target", () => {
    expect(dailyGoalXpForMinutes(10)).toBe(40);
    expect(() => dailyGoalXpForMinutes(0)).toThrow();
  });

  it("accumulates XP within a day and flags the moment the goal is met", () => {
    const first = DailyProgress.empty().add(today, 25, 40);
    expect(first.justMetGoal).toBe(false);
    const second = first.progress.add(today, 20, 40);
    expect(second.justMetGoal).toBe(true);
    expect(second.progress.xpOn(today)).toBe(45);
    const third = second.progress.add(today, 10, 40);
    expect(third.justMetGoal).toBe(false);
  });

  it("starts over on a new day", () => {
    const progress = DailyProgress.empty().add(today, 30, 40).progress;
    expect(progress.xpOn(tomorrow)).toBe(0);
    expect(progress.add(tomorrow, 10, 40).progress.xpOn(tomorrow)).toBe(10);
  });

  it("round-trips through a snapshot", () => {
    const progress = DailyProgress.empty().add(today, 30, 40).progress;
    expect(DailyProgress.restore(progress.snapshot()).xpOn(today)).toBe(30);
    expect(DailyProgress.restore(DailyProgress.empty().snapshot()).day).toBeNull();
  });
});
