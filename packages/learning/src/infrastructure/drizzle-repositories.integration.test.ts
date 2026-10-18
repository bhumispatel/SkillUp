import { randomUUID } from "node:crypto";
import { connectDatabase, loadRootEnv, requireEnv } from "@skillup/db";
import { unwrap } from "@skillup/shared-kernel";
import { afterAll, describe, expect, it } from "vitest";
import { LessonSession } from "../domain/lesson-session";
import { lessonOne, mcq } from "../testing/fixtures";
import { DrizzleLearnerProgressRepository, DrizzleLessonSessionRepository } from "./drizzle-repositories";

loadRootEnv();
const connection = connectDatabase(requireEnv("DATABASE_URL"), { maxConnections: 2 });
const sessions = new DrizzleLessonSessionRepository(connection.db);
const progress = new DrizzleLearnerProgressRepository(connection.db);
afterAll(() => connection.close());

const now = new Date("2026-10-18T10:00:00Z");

describe("DrizzleLessonSessionRepository", () => {
  it("round-trips a session, including attempts and hints", async () => {
    const learnerId = randomUUID();
    const session = LessonSession.start(randomUUID(), learnerId, lessonOne, now);
    await sessions.save(session);

    const loaded = await sessions.findById(session.id);
    if (!loaded) throw new Error("session not found");
    unwrap(loaded.requestHint("ex-mcq"));
    unwrap(loaded.submitAnswer(mcq, { type: "multiple_choice", choiceIndex: 0 }, now));
    await sessions.save(loaded);

    const reloaded = await sessions.findInProgress(learnerId, "lesson-1");
    expect(reloaded?.snapshot()).toEqual({ ...loaded.snapshot(), version: 2 });
    expect(await sessions.findInProgress(learnerId, "lesson-2")).toBeNull();
    expect(await sessions.findById("missing")).toBeNull();
  });

  it("rejects a stale write", async () => {
    const session = LessonSession.start(randomUUID(), randomUUID(), lessonOne, now);
    await sessions.save(session);
    const a = await sessions.findById(session.id);
    const b = await sessions.findById(session.id);
    if (!a || !b) throw new Error("session not found");

    await sessions.save(a);
    await expect(sessions.save(b)).rejects.toThrow(/concurrently/);
  });
});

describe("DrizzleLearnerProgressRepository", () => {
  it("records completions and repeat completions", async () => {
    const learnerId = randomUUID();
    const first = (await progress.findByLearnerId(learnerId)).recordCompletion("lesson-1", now);
    await progress.saveCompletion(learnerId, first);
    const again = (await progress.findByLearnerId(learnerId)).recordCompletion("lesson-1", now);
    await progress.saveCompletion(learnerId, again);

    const loaded = await progress.findByLearnerId(learnerId);
    expect(loaded.completions()).toEqual([{ lessonId: "lesson-1", firstCompletedAt: now, timesCompleted: 2 }]);
  });
});
