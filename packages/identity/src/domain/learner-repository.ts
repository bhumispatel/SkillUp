import type { Learner } from "./learner";

/** Port: persistence for Learner profiles. */
export interface LearnerRepository {
  findById(id: string): Promise<Learner | null>;
  save(learner: Learner): Promise<void>;
}
