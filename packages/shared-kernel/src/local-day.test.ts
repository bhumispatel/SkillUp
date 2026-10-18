import { describe, expect, it } from "vitest";
import { LocalDay, validateTimeZone } from "./local-day";

describe("LocalDay", () => {
  it("uses the learner's time zone, not UTC", () => {
    const instant = new Date("2026-10-18T02:30:00Z");
    expect(LocalDay.of(instant, "UTC").value).toBe("2026-10-18");
    expect(LocalDay.of(instant, "America/Toronto").value).toBe("2026-10-17");
    expect(LocalDay.of(instant, "Asia/Kolkata").value).toBe("2026-10-18");
  });

  it("counts whole days between days, across month boundaries", () => {
    expect(LocalDay.parse("2026-10-31").daysUntil(LocalDay.parse("2026-11-02"))).toBe(2);
    expect(LocalDay.parse("2026-11-02").daysUntil(LocalDay.parse("2026-10-31"))).toBe(-2);
    expect(LocalDay.parse("2026-10-18").daysUntil(LocalDay.parse("2026-10-18"))).toBe(0);
  });

  it("is not affected by daylight-saving transitions", () => {
    // America/Toronto falls back on 2026-11-01.
    expect(LocalDay.parse("2026-10-31").daysUntil(LocalDay.parse("2026-11-01"))).toBe(1);
  });

  it("rejects malformed days", () => {
    expect(() => LocalDay.parse("2026-13-45")).toThrow();
    expect(() => LocalDay.parse("2026-02-30")).toThrow();
    expect(() => LocalDay.parse("yesterday")).toThrow();
  });

  it("compares by value", () => {
    expect(LocalDay.parse("2026-10-18").equals(LocalDay.parse("2026-10-18"))).toBe(true);
    expect(LocalDay.parse("2026-10-18").toString()).toBe("2026-10-18");
  });
});

describe("validateTimeZone", () => {
  it("accepts IANA zones and rejects unknown ones", () => {
    expect(validateTimeZone("Europe/Berlin").ok).toBe(true);
    expect(validateTimeZone("Mars/Olympus").ok).toBe(false);
  });
});
