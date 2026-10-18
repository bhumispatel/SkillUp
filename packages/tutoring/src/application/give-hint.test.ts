import { FixedClock } from "@skillup/shared-kernel";
import { describe, expect, it, vi } from "vitest";
import { authoredHint, type HintRequest, toHintLevel } from "../domain/hint";
import { InMemoryHintRateLimiter } from "../infrastructure/in-memory-hint-rate-limiter";
import { renderHintRequest } from "../infrastructure/tutor-prompt";
import { GiveHint } from "./give-hint";
import type { HintGenerator } from "./ports";

const clock = new FixedClock(new Date("2026-10-18T10:00:00Z"));
const silentLogger = { error: vi.fn() };

const request: HintRequest = {
  learnerId: "l1",
  ageBand: "teen",
  hintLevel: 2,
  lesson: { title: "Hello", objective: "Print things" },
  exercise: {
    type: "code",
    prompt: "Write add(a, b)",
    code: "def add(a, b):\n    pass",
    referenceAnswer: "return a + b",
    authoredHints: ["Use return.", "Add the parameters."],
  },
  learnerAttempt: "def add(a, b): print(a + b)",
};

const collect = async (chunks: AsyncIterable<string>) => {
  let text = "";
  for await (const chunk of chunks) text += chunk;
  return text;
};

const generator = (impl: () => AsyncIterable<string>): HintGenerator => ({ generate: impl });

describe("GiveHint", () => {
  it("streams the AI hint when available", async () => {
    const ai = generator(async function* () {
      yield "What does ";
      yield "return do?";
    });
    const give = new GiveHint(ai, new InMemoryHintRateLimiter(5), clock, silentLogger);

    const response = await give.execute(request);

    expect(response).toMatchObject({ level: 2, source: "ai" });
    expect(await collect(response.chunks)).toBe("What does return do?");
  });

  it("uses the authored hint when no AI tutor is configured", async () => {
    const response = await new GiveHint(null, new InMemoryHintRateLimiter(5), clock).execute(request);
    expect(response.source).toBe("authored");
    expect(await collect(response.chunks)).toBe("Add the parameters.");
  });

  it("uses the authored hint once the daily AI limit is reached", async () => {
    const ai = generator(async function* () {
      yield "AI";
    });
    const give = new GiveHint(ai, new InMemoryHintRateLimiter(1), clock, silentLogger);

    expect((await give.execute(request)).source).toBe("ai");
    expect((await give.execute(request)).source).toBe("authored");
  });

  it("falls back to the authored hint when the AI fails or says nothing", async () => {
    const failing = generator(async function* () {
      yield* [];
      throw new Error("network down");
    });
    const empty = generator(async function* () {
      yield* [];
    });
    const partial = generator(async function* () {
      yield "Think about";
      throw new Error("cut off");
    });
    const limiter = new InMemoryHintRateLimiter(10);

    expect(await collect((await new GiveHint(failing, limiter, clock, silentLogger).execute(request)).chunks)).toBe(
      "Add the parameters.",
    );
    expect(await collect((await new GiveHint(empty, limiter, clock, silentLogger).execute(request)).chunks)).toBe(
      "Add the parameters.",
    );
    expect(await collect((await new GiveHint(partial, limiter, clock, silentLogger).execute(request)).chunks)).toBe(
      "Think about\n\nAdd the parameters.",
    );
  });
});

describe("hint domain", () => {
  it("picks the authored hint for the level, or the last one available", () => {
    expect(authoredHint({ ...request, hintLevel: 1 })).toBe("Use return.");
    expect(authoredHint({ ...request, hintLevel: 4 })).toBe("Add the parameters.");
    expect(authoredHint({ ...request, exercise: { ...request.exercise, authoredHints: [] } })).toMatch(
      /you've got this/,
    );
  });

  it("clamps hint levels to the ladder", () => {
    expect([0, 1, 3.7, 9].map(toHintLevel)).toEqual([1, 1, 3, 4]);
  });
});

describe("tutor prompt", () => {
  it("wraps learner input as data and includes the level instruction", () => {
    const prompt = renderHintRequest(request);
    expect(prompt).toContain("Hint level: 2 of 4");
    expect(prompt).toContain("<learner_attempt>\ndef add(a, b): print(a + b)\n</learner_attempt>");
    expect(prompt).not.toContain("<error_output>");
  });
});
