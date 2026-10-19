// Public API of the Learning bounded context (curriculum, lesson sessions, progress).
// Adapters live in "@skillup/learning/infrastructure" and are wired by the composition root.
export {
  GetLearningPath,
  GetLessonSession,
  type HelpKind,
  type HintContext,
  RequestExerciseHint,
  StartLesson,
  SubmitAnswer,
  type SubmitAnswerInput,
} from "./application/use-cases";
export type { AnswerResultView, SessionView } from "./application/views";
export type { Catalog, Lesson, Track, Unit } from "./domain/catalog/catalog";
export type { Exercise, ExerciseAnswer, ExerciseType, ExerciseView } from "./domain/catalog/exercise";
export type { LearningPath, LessonState, PathLesson, PathUnit } from "./domain/learning-path";
export {
  type LearningEvent,
  type LessonCompleted,
  type LessonCompletedPayload,
  MAX_HINT_LEVEL,
} from "./domain/lesson-session";
export type { CatalogRepository, LearnerProgressRepository, LessonSessionRepository } from "./domain/repositories";
