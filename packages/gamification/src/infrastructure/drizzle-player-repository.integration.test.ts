import { randomUUID } from "node:crypto";
import { connectDatabase, loadRootEnv, requireEnv } from "@skillup/db";
import { unwrap } from "@skillup/shared-kernel";
import { afterAll, describe, expect, it } from "vitest";
import { Player } from "../domain/player";
import { DrizzlePlayerRepository } from "./drizzle-player-repository";

loadRootEnv();
const connection = connectDatabase(requireEnv("DATABASE_URL"), { maxConnections: 2 });
const repo = new DrizzlePlayerRepository(connection.db);
afterAll(() => connection.close());

const performance = { baseXp: 10, totalExercises: 2, firstTryCorrect: 2, maxCombo: 2, hintsUsed: 0 };

describe("DrizzlePlayerRepository", () => {
  it("persists a player with rewards and achievements, and restores it", async () => {
    const learnerId = randomUUID();
    const player = unwrap(Player.create(learnerId, { timeZone: "Europe/Paris", dailyGoalMinutes: 5 }));
    await repo.save(player);

    const loaded = await repo.findByLearnerId(learnerId);
    if (!loaded) throw new Error("player not found");
    const reward = loaded.rewardLesson({
      sessionId: "s1",
      lessonId: "py-hello",
      performance,
      completedAt: new Date("2026-10-18T10:00:00Z"),
    });
    await repo.save(loaded);

    const reloaded = await repo.findByLearnerId(learnerId);
    expect(reloaded?.snapshot()).toMatchObject({
      version: 2,
      totalXp: reward.totalXp,
      lessonsCompleted: 1,
      streak: { current: 1, lastActiveDay: "2026-10-18" },
    });
    expect(reloaded?.snapshot().achievements.map((a) => a.code)).toEqual(
      expect.arrayContaining(["first_lesson", "perfect_lesson"]),
    );
    expect(await repo.findRewardBySession(learnerId, "s1")).toEqual(reward);
    expect(await repo.findRewardBySession(learnerId, "missing")).toBeNull();
  });

  it("rejects a stale write (optimistic concurrency)", async () => {
    const learnerId = randomUUID();
    await repo.save(unwrap(Player.create(learnerId, { timeZone: "UTC", dailyGoalMinutes: 10 })));
    const a = await repo.findByLearnerId(learnerId);
    const b = await repo.findByLearnerId(learnerId);
    if (!a || !b) throw new Error("player not found");

    await repo.save(a);
    await expect(repo.save(b)).rejects.toThrow(/concurrently/);
  });
});
