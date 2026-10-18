import { describe, expect, it } from "vitest";
import { levelForXp, MAX_LEVEL } from "./level";

describe("levelForXp", () => {
  it("starts every learner as a 1M-parameter model", () => {
    expect(levelForXp(0)).toMatchObject({ number: 1, params: "1M", nextLevelXp: 60, progress: 0 });
  });

  it("levels up exactly at the threshold", () => {
    expect(levelForXp(59).number).toBe(1);
    expect(levelForXp(60)).toMatchObject({ number: 2, params: "10M" });
  });

  it("reports progress towards the next level", () => {
    expect(levelForXp(105).progress).toBeCloseTo(0.5);
  });

  it("caps at 1T parameters", () => {
    const max = levelForXp(1_000_000);
    expect(max).toMatchObject({ number: MAX_LEVEL, params: "1T", nextLevelXp: null, progress: 1 });
  });

  it("rejects invalid XP", () => {
    expect(() => levelForXp(-1)).toThrow();
    expect(() => levelForXp(1.5)).toThrow();
  });
});
