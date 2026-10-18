import type { Catalog } from "./catalog/catalog";
import type { LearnerProgress, LessonCompletion } from "./learner-progress";
import type { LessonSession } from "./lesson-session";

/** Port: source of curriculum content (YAML files today, a CMS later). */
export interface CatalogRepository {
  load(): Promise<Catalog>;
}

/** Port: persistence for lesson sessions. */
export interface LessonSessionRepository {
  findById(id: string): Promise<LessonSession | null>;
  findInProgress(learnerId: string, lessonId: string): Promise<LessonSession | null>;
  /** Throws ConcurrencyError when the session changed since it was loaded. */
  save(session: LessonSession): Promise<void>;
}

/** Port: persistence for learner progress. */
export interface LearnerProgressRepository {
  findByLearnerId(learnerId: string): Promise<LearnerProgress>;
  saveCompletion(learnerId: string, completion: LessonCompletion): Promise<void>;
}
