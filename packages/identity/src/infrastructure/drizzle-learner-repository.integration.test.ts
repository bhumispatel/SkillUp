import { randomUUID } from "node:crypto";
import { connectDatabase, loadRootEnv, requireEnv } from "@skillup/db";
import { unwrap } from "@skillup/shared-kernel";
import { afterAll, describe, expect, it } from "vitest";
import { Learner } from "../domain/learner";
import { DrizzleLearnerRepository } from "./drizzle-learner-repository";

loadRootEnv();
const connection = connectDatabase(requireEnv("DATABASE_URL"), { maxConnections: 2 });
const repo = new DrizzleLearnerRepository(connection.db);
afterAll(() => connection.close());

const now = new Date("2026-10-18T10:00:00Z");

describe("DrizzleLearnerRepository", () => {
  it("inserts, updates and restores a learner", async () => {
    const id = randomUUID();
    const learner = unwrap(
      Learner.onboard(
        id,
        {
          displayName: "Grace",
          persona: "switcher",
          careerGoal: "switch_to_ai",
          birthYear: 1990,
          dailyGoalMinutes: 20,
          gamificationMode: "zen",
          timeZone: "America/New_York",
        },
        now,
      ),
    );
    await repo.save(learner);
    unwrap(learner.updatePreferences({ dailyGoalMinutes: 10 }, now));
    await repo.save(learner);

    const loaded = await repo.findById(id);
    expect(loaded?.snapshot()).toEqual(learner.snapshot());
    expect(await repo.findById(randomUUID())).toBeNull();
  });
});
