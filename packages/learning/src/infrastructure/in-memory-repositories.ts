import { ConcurrencyError } from "@skillup/shared-kernel";
import type { Catalog } from "../domain/catalog/catalog";
import { LearnerProgress, type LessonCompletion } from "../domain/learner-progress";
import { LessonSession, type LessonSessionSnapshot } from "../domain/lesson-session";
import type { CatalogRepository, LearnerProgressRepository, LessonSessionRepository } from "../domain/repositories";

/** In-memory adapters for tests and prototyping. */

export class InMemoryCatalogRepository implements CatalogRepository {
  constructor(private readonly catalog: Catalog) {}

  async load(): Promise<Catalog> {
    return this.catalog;
  }
}

export class InMemoryLessonSessionRepository implements LessonSessionRepository {
  readonly #sessions = new Map<string, LessonSessionSnapshot>();

  async findById(id: string): Promise<LessonSession | null> {
    const snapshot = this.#sessions.get(id);
    return snapshot ? LessonSession.restore(structuredClone(snapshot)) : null;
  }

  async findInProgress(learnerId: string, lessonId: string): Promise<LessonSession | null> {
    const snapshot = [...this.#sessions.values()].find(
      (s) => s.learnerId === learnerId && s.lessonId === lessonId && s.status === "in_progress",
    );
    return snapshot ? LessonSession.restore(structuredClone(snapshot)) : null;
  }

  async save(session: LessonSession): Promise<void> {
    const snapshot = session.snapshot();
    if ((this.#sessions.get(snapshot.id)?.version ?? 0) !== snapshot.version) {
      throw new ConcurrencyError("LessonSession", snapshot.id);
    }
    this.#sessions.set(snapshot.id, structuredClone({ ...snapshot, version: snapshot.version + 1 }));
  }
}

export class InMemoryLearnerProgressRepository implements LearnerProgressRepository {
  readonly #completions = new Map<string, Map<string, LessonCompletion>>();

  async findByLearnerId(learnerId: string): Promise<LearnerProgress> {
    return LearnerProgress.restore(learnerId, [...(this.#completions.get(learnerId)?.values() ?? [])]);
  }

  async saveCompletion(learnerId: string, completion: LessonCompletion): Promise<void> {
    const forLearner = this.#completions.get(learnerId) ?? new Map<string, LessonCompletion>();
    forLearner.set(completion.lessonId, completion);
    this.#completions.set(learnerId, forLearner);
  }
}
