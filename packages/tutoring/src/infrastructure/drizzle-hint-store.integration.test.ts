import { randomUUID } from "node:crypto";
import { connectDatabase, loadRootEnv, requireEnv } from "@skillup/db";
import { afterAll, describe, expect, it } from "vitest";
import type { HintEvent } from "../domain/hint-event";
import { DrizzleHintCache, DrizzleHintLog } from "./drizzle-hint-store";

loadRootEnv();
const connection = connectDatabase(requireEnv("DATABASE_URL"), { maxConnections: 2 });
const cache = new DrizzleHintCache(connection.db);
const log = new DrizzleHintLog(connection.db);
afterAll(() => connection.close());

const event = (overrides: Partial<HintEvent>): HintEvent => ({
  id: randomUUID(),
  learnerId: "learner",
  sessionId: "session",
  exerciseId: "exercise",
  kind: "hint",
  level: 3,
  source: "ai",
  reason: null,
  model: "claude-haiku-5-5",
  inputTokens: 500,
  outputTokens: 60,
  latencyMs: 800,
  createdAt: new Date(),
  ...overrides,
});

describe("DrizzleHintCache", () => {
  it("stores an answer once and returns it for the same key", async () => {
    const key = `key-${randomUUID()}`;
    expect(await cache.get(key)).toBeNull();

    await cache.put(key, "first answer", "claude-haiku-5-5");
    await cache.put(key, "second answer is ignored", "claude-haiku-5-5");

    expect(await cache.get(key)).toBe("first answer");
  });
});

describe("DrizzleHintLog", () => {
  it("counts only AI calls, per learner and in total, since a moment", async () => {
    const learnerId = randomUUID();
    const since = new Date(Date.now() - 60_000);
    const totalBefore = await log.countAiCalls({ since });

    await log.record(event({ learnerId }));
    await log.record(event({ learnerId, source: "cache", reason: null }));
    await log.record(event({ learnerId, source: "authored", reason: "fixed_answer_exercise", model: null }));
    await log.record(event({ learnerId, createdAt: new Date(Date.now() - 86_400_000) }));

    expect(await log.countAiCalls({ since, learnerId })).toBe(1);
    expect(await log.countAiCalls({ since })).toBe(totalBefore + 1);
  });

  it("records ratings only for the learner who received the hint", async () => {
    const hint = event({ learnerId: randomUUID() });
    await log.record(hint);

    expect(await log.rate({ hintId: hint.id, learnerId: hint.learnerId, helpful: true })).toBe(true);
    expect(await log.rate({ hintId: hint.id, learnerId: "someone-else", helpful: false })).toBe(false);
    expect(await log.rate({ hintId: "missing", learnerId: hint.learnerId, helpful: true })).toBe(false);
  });
});
