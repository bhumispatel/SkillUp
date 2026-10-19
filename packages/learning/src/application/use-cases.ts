import { type Clock, domainError, type EventBus, err, ok, type Result } from "@skillup/shared-kernel";
import type { Exercise, ExerciseAnswer } from "../domain/catalog/exercise";
import { buildLearningPath, isLessonUnlocked, type LearningPath } from "../domain/learning-path";
import { LessonSession } from "../domain/lesson-session";
import type { CatalogRepository, LearnerProgressRepository, LessonSessionRepository } from "../domain/repositories";
import { type AnswerResultView, currentExerciseView, type SessionView, toSessionView } from "./views";

const sessionNotFound = () => err(domainError("session_not_found", "Lesson session not found."));

export class GetLearningPath {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly progress: LearnerProgressRepository,
  ) {}

  async execute(input: { readonly learnerId: string }): Promise<LearningPath> {
    const [catalog, progress] = await Promise.all([
      this.catalog.load(),
      this.progress.findByLearnerId(input.learnerId),
    ]);
    return buildLearningPath(catalog.defaultTrack(), progress);
  }
}

/** Starts a lesson, or resumes the learner's unfinished session for it. */
export class StartLesson {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly progress: LearnerProgressRepository,
    private readonly sessions: LessonSessionRepository,
    private readonly clock: Clock,
    private readonly newId: () => string,
  ) {}

  async execute(input: { readonly learnerId: string; readonly lessonId: string }): Promise<Result<SessionView>> {
    const catalog = await this.catalog.load();
    const location = catalog.locateLesson(input.lessonId);
    if (!location) return err(domainError("lesson_not_found", "Lesson not found."));

    const progress = await this.progress.findByLearnerId(input.learnerId);
    if (!isLessonUnlocked(location.track, progress, input.lessonId)) {
      return err(domainError("lesson_locked", "Finish the earlier lessons to unlock this one."));
    }

    const existing = await this.sessions.findInProgress(input.learnerId, input.lessonId);
    if (existing) return ok(toSessionView(catalog, existing));

    const session = LessonSession.start(this.newId(), input.learnerId, location.lesson, this.clock.now());
    await this.sessions.save(session);
    return ok(toSessionView(catalog, session));
  }
}

export class GetLessonSession {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly sessions: LessonSessionRepository,
  ) {}

  async execute(input: { readonly learnerId: string; readonly sessionId: string }): Promise<Result<SessionView>> {
    const session = await this.sessions.findById(input.sessionId);
    if (!session?.isOwnedBy(input.learnerId)) return sessionNotFound();
    return ok(toSessionView(await this.catalog.load(), session));
  }
}

export interface SubmitAnswerInput {
  readonly learnerId: string;
  readonly sessionId: string;
  readonly exerciseId: string;
  readonly answer: ExerciseAnswer;
}

/**
 * Grades an answer. When it completes the lesson, records progress and publishes
 * learning.LessonCompleted so other contexts (Gamification) can react.
 */
export class SubmitAnswer {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly sessions: LessonSessionRepository,
    private readonly progress: LearnerProgressRepository,
    private readonly events: EventBus,
    private readonly clock: Clock,
  ) {}

  async execute(input: SubmitAnswerInput): Promise<Result<AnswerResultView>> {
    const session = await this.sessions.findById(input.sessionId);
    if (!session?.isOwnedBy(input.learnerId)) return sessionNotFound();

    const catalog = await this.catalog.load();
    const exercise = catalog.exercise(session.lessonId, input.exerciseId);
    if (!exercise) return err(domainError("exercise_not_found", "Exercise not found."));

    const now = this.clock.now();
    const outcome = session.submitAnswer(exercise, input.answer, now);
    if (!outcome.ok) return outcome;

    await this.sessions.save(session);
    if (outcome.value.lessonCompleted) {
      const progress = await this.progress.findByLearnerId(input.learnerId);
      await this.progress.saveCompletion(input.learnerId, progress.recordCompletion(session.lessonId, now));
    }
    await this.events.publish(session.pullEvents());

    const { grade, ...rest } = outcome.value;
    return ok({
      correct: grade.correct,
      correctAnswer: grade.correctAnswer,
      explanation: grade.explanation,
      feedback: grade.feedback ?? null,
      combo: rest.combo,
      requeued: rest.requeued,
      lessonCompleted: rest.lessonCompleted,
      progress: { completed: session.completedCount(), total: session.totalExercises() },
      nextExercise: currentExerciseView(catalog, session),
    });
  }
}

/** Everything the tutor needs to give a hint. Server-side only: contains the solution. */
export interface HintContext {
  readonly hintLevel: number;
  readonly lessonTitle: string;
  readonly lessonObjective: string;
  readonly exercise: Exercise;
}

export type HelpKind = "hint" | "explain_error";

/**
 * Returns the context the tutor needs for the current exercise. A "hint" request climbs the
 * learner's hint ladder (and is counted); "explain_error" does not.
 */
export class RequestExerciseHint {
  constructor(
    private readonly catalog: CatalogRepository,
    private readonly sessions: LessonSessionRepository,
  ) {}

  async execute(input: {
    readonly learnerId: string;
    readonly sessionId: string;
    readonly exerciseId: string;
    readonly kind?: HelpKind;
  }): Promise<Result<HintContext>> {
    const session = await this.sessions.findById(input.sessionId);
    if (!session?.isOwnedBy(input.learnerId)) return sessionNotFound();

    const catalog = await this.catalog.load();
    const location = catalog.locateLesson(session.lessonId);
    const exercise = catalog.exercise(session.lessonId, input.exerciseId);
    if (!location || !exercise) return err(domainError("exercise_not_found", "Exercise not found."));

    const climbsLadder = (input.kind ?? "hint") === "hint";
    const level = climbsLadder ? session.requestHint(input.exerciseId) : session.currentHelpLevel(input.exerciseId);
    if (!level.ok) return level;
    if (climbsLadder) await this.sessions.save(session);

    return ok({
      hintLevel: level.value,
      lessonTitle: location.lesson.title,
      lessonObjective: location.lesson.objective,
      exercise,
    });
  }
}
