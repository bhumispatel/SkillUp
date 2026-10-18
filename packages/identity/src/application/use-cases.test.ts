import { FixedClock, InMemoryEventBus, unwrap } from "@skillup/shared-kernel";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { InMemoryLearnerRepository } from "../infrastructure/in-memory-learner-repository";
import { GetLearnerProfile, OnboardLearner, UpdatePreferences } from "./use-cases";

const answers = {
  learnerId: "u1",
  displayName: "Sam",
  persona: "explorer",
  careerGoal: "explore_ai",
  birthYear: 2010,
  dailyGoalMinutes: 5,
  gamificationMode: "competitive",
  timeZone: "Asia/Kolkata",
};

describe("Identity use cases", () => {
  let learners: InMemoryLearnerRepository;
  let bus: InMemoryEventBus;
  const clock = new FixedClock(new Date("2026-10-18T12:00:00Z"));

  beforeEach(() => {
    learners = new InMemoryLearnerRepository();
    bus = new InMemoryEventBus();
  });

  it("onboards a learner once and publishes LearnerOnboarded", async () => {
    const handler = vi.fn(async () => {});
    bus.subscribe("identity.LearnerOnboarded", handler);
    const onboard = new OnboardLearner(learners, bus, clock);

    const profile = unwrap(await onboard.execute(answers));

    expect(profile).toMatchObject({ id: "u1", ageBand: "teen", persona: "explorer" });
    expect(handler).toHaveBeenCalledOnce();
    expect(await onboard.execute(answers)).toMatchObject({ ok: false, error: { code: "already_onboarded" } });
  });

  it("does not save invalid onboarding answers", async () => {
    const result = await new OnboardLearner(learners, bus, clock).execute({ ...answers, birthYear: 2015 });
    expect(result.ok).toBe(false);
    expect(await new GetLearnerProfile(learners, clock).execute({ learnerId: "u1" })).toBeNull();
  });

  it("updates preferences and publishes the change", async () => {
    await new OnboardLearner(learners, bus, clock).execute(answers);
    const handler = vi.fn(async () => {});
    bus.subscribe("identity.LearnerPreferencesChanged", handler);
    const update = new UpdatePreferences(learners, bus, clock);

    const profile = unwrap(await update.execute({ learnerId: "u1", dailyGoalMinutes: 15 }));

    expect(profile.dailyGoalMinutes).toBe(15);
    expect(handler).toHaveBeenCalledOnce();
    expect((await update.execute({ learnerId: "u1", dailyGoalMinutes: 99 })).ok).toBe(false);
    expect((await update.execute({ learnerId: "nobody", dailyGoalMinutes: 5 })).ok).toBe(false);
  });
});
