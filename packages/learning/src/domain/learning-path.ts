import { lessonsInOrder, type Track } from "./catalog/catalog";
import type { LearnerProgress } from "./learner-progress";

export type LessonState = "completed" | "available" | "locked";

export interface PathLesson {
  readonly id: string;
  readonly title: string;
  readonly objective: string;
  readonly xp: number;
  readonly exerciseCount: number;
  readonly state: LessonState;
}

export interface PathUnit {
  readonly id: string;
  readonly title: string;
  readonly description: string;
  readonly lessons: readonly PathLesson[];
  readonly completedCount: number;
}

export interface LearningPath {
  readonly track: { readonly id: string; readonly title: string; readonly description: string };
  readonly units: readonly PathUnit[];
  /** The lesson the "Continue" button opens: the first available lesson. */
  readonly nextLessonId: string | null;
  readonly completedCount: number;
  readonly totalCount: number;
}

/**
 * Lessons unlock in order: completed lessons stay replayable, the first incomplete lesson is
 * available and everything after it is locked. (Placement tests will unlock ahead later.)
 */
export function buildLearningPath(track: Track, progress: LearnerProgress): LearningPath {
  const firstIncomplete = lessonsInOrder(track).find((l) => !progress.isCompleted(l.id));

  const stateOf = (lessonId: string): LessonState => {
    if (progress.isCompleted(lessonId)) return "completed";
    return lessonId === firstIncomplete?.id ? "available" : "locked";
  };

  const units = track.units.map((unit) => {
    const lessons = unit.lessons.map((lesson) => ({
      id: lesson.id,
      title: lesson.title,
      objective: lesson.objective,
      xp: lesson.xp,
      exerciseCount: lesson.exercises.length,
      state: stateOf(lesson.id),
    }));
    return {
      id: unit.id,
      title: unit.title,
      description: unit.description,
      lessons,
      completedCount: lessons.filter((l) => l.state === "completed").length,
    };
  });

  return {
    track: { id: track.id, title: track.title, description: track.description },
    units,
    nextLessonId: firstIncomplete?.id ?? null,
    completedCount: units.reduce((sum, u) => sum + u.completedCount, 0),
    totalCount: units.reduce((sum, u) => sum + u.lessons.length, 0),
  };
}

export function isLessonUnlocked(track: Track, progress: LearnerProgress, lessonId: string): boolean {
  const path = buildLearningPath(track, progress);
  const lesson = path.units.flatMap((u) => u.lessons).find((l) => l.id === lessonId);
  return lesson !== undefined && lesson.state !== "locked";
}
