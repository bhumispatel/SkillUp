import type { Database } from "@skillup/db";
import { eq } from "drizzle-orm";
import { Learner, type LearnerSnapshot } from "../domain/learner";
import type { LearnerRepository } from "../domain/learner-repository";
import { learners } from "./schema";

export class DrizzleLearnerRepository implements LearnerRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<Learner | null> {
    const [row] = await this.db.select().from(learners).where(eq(learners.id, id));
    // Values were validated by the aggregate before they were stored.
    return row ? Learner.restore(row as LearnerSnapshot) : null;
  }

  async save(learner: Learner): Promise<void> {
    const snapshot = learner.snapshot();
    const { id, ...rest } = snapshot;
    await this.db.insert(learners).values(snapshot).onConflictDoUpdate({ target: learners.id, set: rest });
  }
}
