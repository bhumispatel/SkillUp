import type { Catalog } from "../domain/catalog/catalog";
import { type ExerciseView, toExerciseView } from "../domain/catalog/exercise";
import type { LessonSession, SessionStatus } from "../domain/lesson-session";

/** Read models returned to the UI. They never contain answers. */

export interface SessionView {
  readonly sessionId: string;
  readonly lesson: { readonly id: string; readonly title: string; readonly unitTitle: string };
  readonly status: SessionStatus;
  readonly progress: { readonly completed: number; readonly total: number };
  readonly combo: number;
  readonly exercise: ExerciseView | null;
}

export interface AnswerResultView {
  readonly correct: boolean;
  readonly correctAnswer: string;
  readonly explanation: string;
  /** Targeted feedback about this particular wrong answer, if the content anticipated it. */
  readonly feedback: string | null;
  readonly combo: number;
  readonly requeued: boolean;
  readonly lessonCompleted: boolean;
  readonly progress: { readonly completed: number; readonly total: number };
  readonly nextExercise: ExerciseView | null;
}

export function currentExerciseView(catalog: Catalog, session: LessonSession): ExerciseView | null {
  const exerciseId = session.currentExerciseId();
  const exercise = exerciseId ? catalog.exercise(session.lessonId, exerciseId) : null;
  return exercise ? toExerciseView(exercise) : null;
}

export function toSessionView(catalog: Catalog, session: LessonSession): SessionView {
  const location = catalog.locateLesson(session.lessonId);
  return {
    sessionId: session.id,
    lesson: {
      id: session.lessonId,
      title: location?.lesson.title ?? session.lessonId,
      unitTitle: location?.unit.title ?? "",
    },
    status: session.status,
    progress: { completed: session.completedCount(), total: session.totalExercises() },
    combo: session.combo,
    exercise: currentExerciseView(catalog, session),
  };
}
