import { LocalDay } from "@skillup/shared-kernel";
import { describe, expect, it } from "vitest";
import { Streak } from "./streak";

const day = (value: string) => LocalDay.parse(value);

/** Plays a sequence of active days through a fresh streak. */
const playDays = (...days: string[]) => {
  let streak = Streak.start();
  const changes: string[] = [];
  for (const d of days) {
    const update = streak.recordActivity(day(d));
    streak = update.streak;
    changes.push(update.change);
  }
  return { streak, changes };
};

describe("Streak", () => {
  it("starts at 1 on the first active day, with one welcome freeze", () => {
    const { streak, changes } = playDays("2026-10-18");
    expect(streak.current).toBe(1);
    expect(streak.freezes).toBe(Streak.STARTING_FREEZES);
    expect(changes).toEqual(["started"]);
  });

  it("extends on consecutive days and tracks the longest streak", () => {
    const { streak, changes } = playDays("2026-10-18", "2026-10-19", "2026-10-20");
    expect(streak.current).toBe(3);
    expect(streak.longest).toBe(3);
    expect(changes).toEqual(["started", "extended", "extended"]);
  });

  it("counts a day only once", () => {
    const { streak, changes } = playDays("2026-10-18", "2026-10-18");
    expect(streak.current).toBe(1);
    expect(changes[1]).toBe("already_counted");
  });

  it("treats an earlier day (time-zone change) as already counted", () => {
    const { streak, changes } = playDays("2026-10-18", "2026-10-17");
    expect(streak.current).toBe(1);
    expect(changes[1]).toBe("already_counted");
  });

  it("uses a freeze to cover a single missed day", () => {
    const { streak, changes } = playDays("2026-10-18", "2026-10-20");
    expect(streak.current).toBe(2);
    expect(streak.freezes).toBe(0);
    expect(changes[1]).toBe("kept_by_freeze");
  });

  it("resets when more days were missed than freezes can cover", () => {
    const { streak, changes } = playDays("2026-10-18", "2026-10-19", "2026-10-23");
    expect(streak.current).toBe(1);
    expect(streak.longest).toBe(2);
    expect(changes[2]).toBe("reset");
  });

  it("earns a freeze every 7 days, up to the maximum", () => {
    const days = Array.from({ length: 14 }, (_, i) => `2026-10-${String(i + 1).padStart(2, "0")}`);
    let streak = Streak.start();
    const earnedOn: number[] = [];
    for (const d of days) {
      const update = streak.recordActivity(day(d));
      streak = update.streak;
      if (update.freezeEarned) earnedOn.push(streak.current);
    }
    expect(earnedOn).toEqual([7]);
    expect(streak.freezes).toBe(Streak.MAX_FREEZES);
  });

  describe("as displayed today", () => {
    const { streak } = playDays("2026-10-18", "2026-10-19");

    it("shows the streak if practiced today or yesterday", () => {
      expect(streak.currentAsOf(day("2026-10-19"))).toBe(2);
      expect(streak.currentAsOf(day("2026-10-20"))).toBe(2);
    });

    it("still shows it when a freeze can save it", () => {
      expect(streak.currentAsOf(day("2026-10-21"))).toBe(2);
    });

    it("shows 0 once it can no longer be saved", () => {
      expect(streak.currentAsOf(day("2026-10-22"))).toBe(0);
      expect(Streak.start().currentAsOf(day("2026-10-22"))).toBe(0);
    });

    it("is at risk only when alive and not yet practiced today", () => {
      expect(streak.isAtRisk(day("2026-10-19"))).toBe(false);
      expect(streak.isAtRisk(day("2026-10-20"))).toBe(true);
      expect(streak.isAtRisk(day("2026-10-25"))).toBe(false);
      expect(Streak.start().isAtRisk(day("2026-10-20"))).toBe(false);
    });
  });

  it("round-trips through a snapshot", () => {
    const { streak } = playDays("2026-10-18", "2026-10-19");
    const restored = Streak.restore(streak.snapshot());
    expect(restored.snapshot()).toEqual(streak.snapshot());
    expect(Streak.restore(Streak.start().snapshot()).lastActiveDay).toBeNull();
  });
});
