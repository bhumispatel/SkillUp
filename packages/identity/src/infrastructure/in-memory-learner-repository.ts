import { Learner, type LearnerSnapshot } from "../domain/learner";
import type { LearnerRepository } from "../domain/learner-repository";

export class InMemoryLearnerRepository implements LearnerRepository {
  readonly #learners = new Map<string, LearnerSnapshot>();

  async findById(id: string): Promise<Learner | null> {
    const snapshot = this.#learners.get(id);
    return snapshot ? Learner.restore(structuredClone(snapshot)) : null;
  }

  async save(learner: Learner): Promise<void> {
    this.#learners.set(learner.id, structuredClone(learner.snapshot()));
  }
}
