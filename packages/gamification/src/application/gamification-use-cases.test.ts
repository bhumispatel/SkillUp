import { FixedClock, InMemoryEventBus, unwrap } from "@skillup/shared-kernel";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { LessonPerformance } from "../domain/xp-policy";
import { InMemoryPlayerRepository } from "../infrastructure/in-memory-player-repository";
import { GetLessonReward, GetPlayerStats } from "./queries";
import { RewardLessonCompletion } from "./reward-lesson-completion";
import { SetUpPlayer } from "./set-up-player";

const performance: LessonPerformance = { baseXp: 10, totalExercises: 4, firstTryCorrect: 3, maxCombo: 3, hintsUsed: 1 };

describe("Gamification use cases", () => {
  let players: InMemoryPlayerRepository;
  let bus: InMemoryEventBus;
  let clock: FixedClock;
  let setUp: SetUpPlayer;
  let reward: RewardLessonCompletion;

  beforeEach(() => {
    players = new InMemoryPlayerRepository();
    bus = new InMemoryEventBus();
    clock = new FixedClock(new Date("2026-10-18T15:00:00Z"));
    setUp = new SetUpPlayer(players);
    reward = new RewardLessonCompletion(players, bus, clock);
  });

  const completion = (sessionId: string) => ({
    learnerId: "l1",
    sessionId,
    lessonId: "py-hello",
    performance,
    completedAt: clock.now(),
  });

  it("sets up a player once and updates its settings afterwards", async () => {
    expect((await setUp.execute({ learnerId: "l1", timeZone: "UTC", dailyGoalMinutes: 10 })).ok).toBe(true);
    expect((await setUp.execute({ learnerId: "l1", timeZone: "Asia/Tokyo", dailyGoalMinutes: 20 })).ok).toBe(true);

    const stats = await new GetPlayerStats(players, clock).execute({ learnerId: "l1" });
    expect(stats?.dailyGoal.targetXp).toBe(80);
  });

  it("rejects invalid settings", async () => {
    expect((await setUp.execute({ learnerId: "l1", timeZone: "Nope", dailyGoalMinutes: 10 })).ok).toBe(false);
    await setUp.execute({ learnerId: "l1", timeZone: "UTC", dailyGoalMinutes: 10 });
    expect((await setUp.execute({ learnerId: "l1", timeZone: "UTC", dailyGoalMinutes: -1 })).ok).toBe(false);
  });

  it("rewards a lesson, publishes an event, and exposes the reward", async () => {
    await setUp.execute({ learnerId: "l1", timeZone: "UTC", dailyGoalMinutes: 10 });
    const published = vi.fn(async () => {});
    bus.subscribe("gamification.LessonRewarded", published);

    const result = unwrap(await reward.execute(completion("s1")));

    expect(result.xp.total).toBe(10);
    expect(published).toHaveBeenCalledOnce();
    expect(await new GetLessonReward(players).execute({ learnerId: "l1", sessionId: "s1" })).toEqual(result);
  });

  it("is idempotent per session", async () => {
    await setUp.execute({ learnerId: "l1", timeZone: "UTC", dailyGoalMinutes: 10 });
    const first = unwrap(await reward.execute(completion("s1")));
    const retry = unwrap(await reward.execute(completion("s1")));

    expect(retry).toEqual(first);
    const stats = await new GetPlayerStats(players, clock).execute({ learnerId: "l1" });
    expect(stats?.totalXp).toBe(10);
  });

  it("never dates a reward in the future", async () => {
    await setUp.execute({ learnerId: "l1", timeZone: "UTC", dailyGoalMinutes: 10 });
    const future = { ...completion("s1"), completedAt: new Date("2030-01-01T00:00:00Z") };
    expect(unwrap(await reward.execute(future)).awardedAt).toEqual(clock.now());
  });

  it("fails clearly when the player does not exist", async () => {
    const result = await reward.execute(completion("s1"));
    expect(result.ok).toBe(false);
    expect(await new GetPlayerStats(players, clock).execute({ learnerId: "ghost" })).toBeNull();
  });

  it("detects concurrent modification", async () => {
    await setUp.execute({ learnerId: "l1", timeZone: "UTC", dailyGoalMinutes: 10 });
    const a = await players.findByLearnerId("l1");
    const b = await players.findByLearnerId("l1");
    if (!a || !b) throw new Error("player missing");
    await players.save(a);
    await expect(players.save(b)).rejects.toThrow(/concurrently/);
  });
});
