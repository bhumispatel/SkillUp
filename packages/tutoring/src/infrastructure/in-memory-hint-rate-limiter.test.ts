import { describe, expect, it } from "vitest";
import { InMemoryHintRateLimiter } from "./in-memory-hint-rate-limiter";

describe("InMemoryHintRateLimiter", () => {
  it("allows up to the daily limit per learner, then resets the next day", async () => {
    const limiter = new InMemoryHintRateLimiter(2);
    const day1 = new Date("2026-10-18T10:00:00Z");
    const day2 = new Date("2026-10-19T10:00:00Z");

    expect(await limiter.tryConsume("a", day1)).toBe(true);
    expect(await limiter.tryConsume("a", day1)).toBe(true);
    expect(await limiter.tryConsume("a", day1)).toBe(false);
    expect(await limiter.tryConsume("b", day1)).toBe(true);
    expect(await limiter.tryConsume("a", day2)).toBe(true);
  });
});
