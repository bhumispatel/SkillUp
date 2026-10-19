import { FixedClock } from "@skillup/shared-kernel";
import { beforeEach, describe, expect, it, vi } from "vitest";
import type { HelpRequest } from "../domain/hint";
import { InMemoryHintCache, InMemoryHintLog } from "../infrastructure/in-memory-hint-store";
import { codeRequest, multipleChoiceRequest } from "../testing/fixtures";
import { GiveHelp, type GiveHelpDependencies } from "./give-help";
import { type GenerationEvent, HelpGenerationError, type HelpGenerator } from "./ports";
import { RateHint } from "./rate-hint";

const collect = async (chunks: AsyncIterable<string>) => {
  let text = "";
  for await (const chunk of chunks) text += chunk;
  return text;
};

const usage = { model: "claude-haiku-5-5", inputTokens: 500, outputTokens: 60, latencyMs: 900 };

/** A fake LLM that replays scripted events and counts calls. */
const fakeGenerator = (script: () => AsyncIterable<GenerationEvent>) => {
  const generator = {
    model: "claude-haiku-5-5",
    calls: 0,
    generate(_request: HelpRequest) {
      generator.calls += 1;
      return script();
    },
  };
  return generator satisfies HelpGenerator;
};

const answering = (text: string) =>
  fakeGenerator(async function* () {
    yield { type: "text", text };
    yield { type: "done", usage };
  });

describe("GiveHelp", () => {
  const clock = new FixedClock(new Date("2026-10-18T10:00:00Z"));
  let ids = 0;
  let cache: InMemoryHintCache;
  let log: InMemoryHintLog;
  const logger = { error: vi.fn() };

  beforeEach(() => {
    cache = new InMemoryHintCache();
    log = new InMemoryHintLog();
    logger.error.mockClear();
  });

  const giveHelp = (generator: HelpGenerator | null, budget = { perLearnerPerDay: 5, globalPerDay: 100 }) =>
    new GiveHelp({
      generator,
      cache,
      log,
      budget,
      clock,
      newId: () => `hint-${++ids}`,
      logger,
    } as GiveHelpDependencies);

  it("answers fixed-answer exercises from the lesson without calling the AI", async () => {
    const ai = answering("AI hint");
    const response = await giveHelp(ai).execute(multipleChoiceRequest());

    expect(response).toMatchObject({ source: "authored", level: 1, maxLevel: 2, hasMore: true });
    expect(await collect(response.chunks)).toBe("It's a built-in function.");
    expect(ai.calls).toBe(0);
    expect(log.events[0]).toMatchObject({ source: "authored", reason: "fixed_answer_exercise", model: null });
  });

  it("calls the AI for a code exercise at level 3, then caches and logs usage", async () => {
    const ai = answering("Look at what your function gives back.");
    const response = await giveHelp(ai).execute(codeRequest());

    expect(response.source).toBe("ai");
    expect(await collect(response.chunks)).toBe("Look at what your function gives back.");
    expect(cache.entries.size).toBe(1);
    expect(log.events[0]).toMatchObject({
      id: response.hintId,
      source: "ai",
      reason: null,
      model: "claude-haiku-5-5",
      inputTokens: 500,
      outputTokens: 60,
      latencyMs: 900,
    });
  });

  it("reuses a cached answer for the same mistake from another learner, at no cost", async () => {
    const ai = answering("Cached wisdom");
    await collect((await giveHelp(ai).execute(codeRequest({ learnerId: "a" }))).chunks);

    const response = await giveHelp(ai).execute(codeRequest({ learnerId: "b" }));

    expect(await collect(response.chunks)).toBe("Cached wisdom");
    expect(response.source).toBe("ai");
    expect(ai.calls).toBe(1);
    expect(log.events.at(-1)).toMatchObject({ source: "cache", learnerId: "b" });
  });

  it("falls back to the lesson when the learner's daily AI budget is used up", async () => {
    const ai = answering("AI");
    const help = giveHelp(ai, { perLearnerPerDay: 1, globalPerDay: 100 });
    await collect((await help.execute(codeRequest({ learnerAttempt: "x = 1" }))).chunks);

    const response = await help.execute(codeRequest({ learnerAttempt: "x = 2" }));

    expect(response.source).toBe("authored");
    expect(log.events.at(-1)).toMatchObject({ reason: "learner_daily_limit" });
  });

  it("falls back to the lesson when the global daily AI budget is used up", async () => {
    const ai = answering("AI");
    const help = giveHelp(ai, { perLearnerPerDay: 10, globalPerDay: 1 });
    await collect((await help.execute(codeRequest({ learnerId: "a" }))).chunks);

    const response = await help.execute(codeRequest({ learnerId: "b", learnerAttempt: "y = 1" }));

    expect(response.source).toBe("authored");
    expect(log.events.at(-1)).toMatchObject({ reason: "global_daily_limit" });
  });

  it("uses the lesson's hints when no AI is configured", async () => {
    const response = await giveHelp(null).execute(codeRequest());
    expect(await collect(response.chunks)).toBe("return a + b");
    expect(log.events[0]).toMatchObject({ source: "authored", reason: "ai_disabled" });
  });

  it("falls back and logs the reason when the AI fails, refuses or says nothing", async () => {
    const failing = fakeGenerator(async function* () {
      yield* [];
      throw new HelpGenerationError("refused");
    });
    const partial = fakeGenerator(async function* () {
      yield { type: "text", text: "Think about" };
      throw new Error("socket closed");
    });
    const silent = fakeGenerator(async function* () {
      yield { type: "done", usage };
    });

    expect(await collect((await giveHelp(failing).execute(codeRequest())).chunks)).toBe("return a + b");
    expect(log.events.at(-1)).toMatchObject({ source: "ai", reason: "ai_refused" });

    expect(await collect((await giveHelp(partial).execute(codeRequest())).chunks)).toBe("Think about\n\nreturn a + b");
    expect(log.events.at(-1)).toMatchObject({ reason: "ai_unknown" });

    expect(await collect((await giveHelp(silent).execute(codeRequest())).chunks)).toBe("return a + b");
    expect(log.events.at(-1)).toMatchObject({ reason: "ai_empty" });

    expect(cache.entries.size).toBe(0);
    expect(logger.error).toHaveBeenCalledTimes(2);
  });

  it("stays quiet when the learner cancels the request", async () => {
    const aborted = fakeGenerator(async function* () {
      yield* [];
      throw new HelpGenerationError("aborted");
    });
    expect(await collect((await giveHelp(aborted).execute(codeRequest())).chunks)).toBe("");
    expect(log.events.at(-1)).toMatchObject({ reason: "ai_aborted" });
    expect(logger.error).not.toHaveBeenCalled();
  });

  it("still helps the learner if bookkeeping fails", async () => {
    log.record = async () => {
      throw new Error("db down");
    };
    const response = await giveHelp(answering("AI")).execute(codeRequest());
    expect(await collect(response.chunks)).toBe("AI");
    expect(logger.error).toHaveBeenCalled();
  });
});

describe("RateHint", () => {
  it("lets a learner rate only their own hints", async () => {
    const log = new InMemoryHintLog();
    await log.record({
      id: "h1",
      learnerId: "a",
      sessionId: "s",
      exerciseId: "e",
      kind: "hint",
      level: 1,
      source: "authored",
      reason: null,
      model: null,
      inputTokens: null,
      outputTokens: null,
      latencyMs: null,
      createdAt: new Date(),
    });
    const rate = new RateHint(log);

    expect((await rate.execute({ learnerId: "a", hintId: "h1", helpful: true })).ok).toBe(true);
    expect(log.events[0]?.helpful).toBe(true);
    expect((await rate.execute({ learnerId: "b", hintId: "h1", helpful: false })).ok).toBe(false);
  });
});
