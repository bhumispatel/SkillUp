import { unwrap } from "@skillup/shared-kernel";
import { describe, expect, it } from "vitest";
import { Learner, type OnboardingAnswers } from "./learner";
import { ageBandFor } from "./learner-profile";

const now = new Date("2026-10-18T12:00:00Z");

const answers: OnboardingAnswers = {
  displayName: "  Ada   Lovelace ",
  persona: "builder",
  careerGoal: "land_internship",
  birthYear: 2005,
  dailyGoalMinutes: 10,
  gamificationMode: "balanced",
  timeZone: "America/Toronto",
};

describe("age rules", () => {
  it("uses the youngest possible age for the 13+ rule", () => {
    expect(ageBandFor(2012, now).ok).toBe(true); // at least 13
    expect(ageBandFor(2013, now)).toMatchObject({ ok: false, error: { code: "too_young" } }); // could be 12
  });

  it("classifies teens and adults conservatively", () => {
    expect(unwrap(ageBandFor(2008, now))).toBe("teen"); // could still be 17
    expect(unwrap(ageBandFor(2007, now))).toBe("adult");
  });

  it("rejects impossible birth years", () => {
    expect(ageBandFor(2030, now).ok).toBe(false);
    expect(ageBandFor(1800, now).ok).toBe(false);
  });
});

describe("Learner", () => {
  it("onboards with normalised values and announces it", () => {
    const learner = unwrap(Learner.onboard("u1", answers, now));

    expect(learner.snapshot()).toMatchObject({ displayName: "Ada Lovelace", persona: "builder", dailyGoalMinutes: 10 });
    expect(learner.ageBand(now)).toBe("adult");
    const [event] = learner.pullEvents();
    expect(event).toMatchObject({
      type: "identity.LearnerOnboarded",
      payload: { learnerId: "u1", timeZone: "America/Toronto", dailyGoalMinutes: 10, ageBand: "adult" },
    });
  });

  it.each([
    ["displayName", ""],
    ["persona", "wizard"],
    ["careerGoal", "become_famous"],
    ["dailyGoalMinutes", 7],
    ["gamificationMode", "extreme"],
    ["timeZone", "Mars/Base"],
    ["birthYear", 2020],
  ])("rejects an invalid %s", (field, value) => {
    expect(Learner.onboard("u1", { ...answers, [field]: value }, now).ok).toBe(false);
  });

  it("announces preference changes only when settings other contexts use change", () => {
    const learner = unwrap(Learner.onboard("u1", answers, now));
    learner.pullEvents();

    expect(learner.updatePreferences({ gamificationMode: "zen", displayName: "Ada" }, now).ok).toBe(true);
    expect(learner.pullEvents()).toHaveLength(0);

    expect(learner.updatePreferences({ dailyGoalMinutes: 20, timeZone: "Europe/London" }, now).ok).toBe(true);
    expect(learner.pullEvents()[0]).toMatchObject({
      type: "identity.LearnerPreferencesChanged",
      payload: { dailyGoalMinutes: 20, timeZone: "Europe/London" },
    });
    expect(learner.snapshot()).toMatchObject({ gamificationMode: "zen", displayName: "Ada" });
  });

  it.each([
    [{ displayName: " " }],
    [{ dailyGoalMinutes: 3 }],
    [{ gamificationMode: "loud" }],
    [{ timeZone: "Nowhere" }],
  ])("rejects invalid preference changes %o and leaves the learner unchanged", (changes) => {
    const learner = unwrap(Learner.onboard("u1", answers, now));
    const before = learner.snapshot();
    expect(learner.updatePreferences(changes, now).ok).toBe(false);
    expect(learner.snapshot()).toEqual(before);
  });
});
