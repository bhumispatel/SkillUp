import { unwrap } from "@skillup/shared-kernel";
import { describe, expect, it } from "vitest";
import { Player } from "./player";
import type { LessonPerformance } from "./xp-policy";

const settings = { timeZone: "America/Toronto", dailyGoalMinutes: 5 }; // 20 XP goal

const goodLesson: LessonPerformance = {
  baseXp: 10,
  totalExercises: 5,
  firstTryCorrect: 5,
  maxCombo: 5,
  hintsUsed: 0,
};

const at = (iso: string) => new Date(iso);

describe("Player", () => {
  it("validates settings on creation", () => {
    expect(Player.create("l1", { ...settings, timeZone: "Nowhere/Land" }).ok).toBe(false);
    expect(Player.create("l1", { ...settings, dailyGoalMinutes: 0 }).ok).toBe(false);
    expect(Player.create("l1", settings).ok).toBe(true);
  });

  it("rewards a first perfect lesson with XP, streak, goal and achievements", () => {
    const player = unwrap(Player.create("l1", settings));

    const reward = player.rewardLesson({
      sessionId: "s1",
      lessonId: "py-hello",
      performance: goodLesson,
      completedAt: at("2026-10-18T15:00:00Z"),
    });

    expect(reward.xp.total).toBe(18);
    expect(reward.totalXp).toBe(18);
    expect(reward.streak).toMatchObject({ current: 1, change: "started" });
    expect(reward.dailyGoal).toEqual({ xp: 18, targetXp: 20, met: false, justMet: false });
    expect(reward.achievementsUnlocked).toEqual(["first_lesson", "perfect_lesson", "on_fire"]);
    expect(reward.leveledUp).toBe(false);
    expect(player.pullEvents()).toHaveLength(1);
    expect(player.pullPendingRewards()).toHaveLength(1);
  });

  it("does not unlock the same achievement twice, and detects the daily goal and level up", () => {
    const player = unwrap(Player.create("l1", settings));
    const complete = (sessionId: string, iso: string) =>
      player.rewardLesson({ sessionId, lessonId: "x", performance: goodLesson, completedAt: at(iso) });

    complete("s1", "2026-10-18T15:00:00Z");
    const second = complete("s2", "2026-10-18T15:10:00Z");
    expect(second.dailyGoal).toMatchObject({ met: true, justMet: true });
    expect(second.achievementsUnlocked).toEqual(["goal_getter"]);

    const third = complete("s3", "2026-10-18T15:20:00Z");
    expect(third.leveledUp).toBe(false);
    const fourth = complete("s4", "2026-10-18T15:30:00Z");
    expect(fourth.totalXp).toBe(72);
    expect(fourth.leveledUp).toBe(true);
    expect(fourth.level.params).toBe("10M");
    expect(fourth.dailyGoal.justMet).toBe(false);
  });

  it("measures days in the learner's time zone", () => {
    const player = unwrap(Player.create("l1", settings));
    // 03:00 UTC on the 19th is still the 18th in Toronto.
    player.rewardLesson({
      sessionId: "s1",
      lessonId: "x",
      performance: goodLesson,
      completedAt: at("2026-10-18T15:00:00Z"),
    });
    const reward = player.rewardLesson({
      sessionId: "s2",
      lessonId: "x",
      performance: goodLesson,
      completedAt: at("2026-10-19T03:00:00Z"),
    });
    expect(reward.streak.change).toBe("already_counted");
  });

  it("reports stats for the dashboard", () => {
    const player = unwrap(Player.create("l1", settings));
    player.rewardLesson({
      sessionId: "s1",
      lessonId: "x",
      performance: goodLesson,
      completedAt: at("2026-10-18T15:00:00Z"),
    });

    const sameDay = player.stats(at("2026-10-18T20:00:00Z"));
    expect(sameDay.streak).toMatchObject({ current: 1, practicedToday: true, atRisk: false });
    expect(sameDay.dailyGoal).toEqual({ xp: 18, targetXp: 20, met: false });
    expect(sameDay.achievements.find((a) => a.code === "first_lesson")?.unlockedAt).toBeInstanceOf(Date);
    expect(sameDay.achievements.find((a) => a.code === "streak_7")?.unlockedAt).toBeNull();

    const nextDay = player.stats(at("2026-10-19T20:00:00Z"));
    expect(nextDay.streak).toMatchObject({ current: 1, practicedToday: false, atRisk: true });
    expect(nextDay.dailyGoal.xp).toBe(0);
  });

  it("changes settings only when valid", () => {
    const player = unwrap(Player.create("l1", settings));
    expect(player.changeSettings({ timeZone: "Europe/Berlin", dailyGoalMinutes: 20 }).ok).toBe(true);
    expect(player.stats(at("2026-10-18T12:00:00Z")).dailyGoal.targetXp).toBe(80);
    expect(player.changeSettings({ timeZone: "bad", dailyGoalMinutes: 20 }).ok).toBe(false);
  });

  it("round-trips through a snapshot", () => {
    const player = unwrap(Player.create("l1", settings));
    player.rewardLesson({
      sessionId: "s1",
      lessonId: "x",
      performance: goodLesson,
      completedAt: at("2026-10-18T15:00:00Z"),
    });
    const restored = Player.restore(player.snapshot());
    expect(restored.snapshot()).toEqual(player.snapshot());
  });
});
