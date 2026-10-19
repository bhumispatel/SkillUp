import {
  AggregateRoot,
  createEvent,
  type DomainEvent,
  domainError,
  err,
  ok,
  type Result,
} from "@skillup/shared-kernel";
import type { Lesson } from "./catalog/catalog";
import type { Exercise, ExerciseAnswer } from "./catalog/exercise";
import { type Grade, gradeAnswer } from "./grading";

export const MAX_HINT_LEVEL = 4;

export type SessionStatus = "in_progress" | "completed";

export interface Attempt {
  readonly exerciseId: string;
  readonly correct: boolean;
  readonly at: Date;
}

export interface LessonSessionSnapshot {
  readonly id: string;
  readonly learnerId: string;
  readonly lessonId: string;
  readonly baseXp: number;
  readonly totalExercises: number;
  /** Exercises still to answer correctly; the first one is the current exercise. */
  readonly queue: readonly string[];
  readonly attempts: readonly Attempt[];
  readonly combo: number;
  readonly maxCombo: number;
  readonly hintsUsed: Readonly<Record<string, number>>;
  readonly status: SessionStatus;
  readonly startedAt: Date;
  readonly completedAt: Date | null;
  /** Optimistic-concurrency version; 0 means never persisted. */
  readonly version: number;
}

export interface LessonCompletedPayload {
  readonly sessionId: string;
  readonly learnerId: string;
  readonly lessonId: string;
  readonly baseXp: number;
  readonly totalExercises: number;
  readonly firstTryCorrect: number;
  readonly maxCombo: number;
  readonly hintsUsed: number;
  readonly completedAt: Date;
}

export type LessonCompleted = DomainEvent<"learning.LessonCompleted", LessonCompletedPayload>;
export type LearningEvent = LessonCompleted;

export interface AnswerOutcome {
  readonly grade: Grade;
  readonly combo: number;
  /** True when this wrong answer sent the exercise to the back of the queue. */
  readonly requeued: boolean;
  readonly lessonCompleted: boolean;
  readonly nextExerciseId: string | null;
}

/**
 * One play-through of a lesson. Wrong answers go to the back of the queue (Duolingo-style),
 * so a lesson ends only when every exercise has been answered correctly.
 */
export class LessonSession extends AggregateRoot<LearningEvent> {
  private constructor(private props: LessonSessionSnapshot) {
    super();
  }

  static start(id: string, learnerId: string, lesson: Lesson, now: Date): LessonSession {
    if (lesson.exercises.length === 0) throw new Error(`Lesson ${lesson.id} has no exercises`);
    return new LessonSession({
      id,
      learnerId,
      lessonId: lesson.id,
      baseXp: lesson.xp,
      totalExercises: lesson.exercises.length,
      queue: lesson.exercises.map((e) => e.id),
      attempts: [],
      combo: 0,
      maxCombo: 0,
      hintsUsed: {},
      status: "in_progress",
      startedAt: now,
      completedAt: null,
      version: 0,
    });
  }

  static restore(snapshot: LessonSessionSnapshot): LessonSession {
    return new LessonSession(snapshot);
  }

  get id(): string {
    return this.props.id;
  }
  get learnerId(): string {
    return this.props.learnerId;
  }
  get lessonId(): string {
    return this.props.lessonId;
  }
  get status(): SessionStatus {
    return this.props.status;
  }
  get combo(): number {
    return this.props.combo;
  }

  currentExerciseId(): string | null {
    return this.props.queue[0] ?? null;
  }

  /** Exercises answered correctly so far (for the progress bar). */
  completedCount(): number {
    return this.props.totalExercises - this.props.queue.length;
  }

  totalExercises(): number {
    return this.props.totalExercises;
  }

  isOwnedBy(learnerId: string): boolean {
    return this.props.learnerId === learnerId;
  }

  submitAnswer(exercise: Exercise, answer: ExerciseAnswer, now: Date): Result<AnswerOutcome> {
    const current = this.#ensureCurrent(exercise.id);
    if (!current.ok) return current;
    const graded = gradeAnswer(exercise, answer);
    if (!graded.ok) return graded;

    const { correct } = graded.value;
    const [, ...rest] = this.props.queue;
    const queue = correct ? rest : [...rest, exercise.id];
    const combo = correct ? this.props.combo + 1 : 0;
    const completed = queue.length === 0;

    this.props = {
      ...this.props,
      queue,
      attempts: [...this.props.attempts, { exerciseId: exercise.id, correct, at: now }],
      combo,
      maxCombo: Math.max(this.props.maxCombo, combo),
      status: completed ? "completed" : "in_progress",
      completedAt: completed ? now : null,
    };
    if (completed) this.record(createEvent("learning.LessonCompleted", this.#completionPayload(now), now));

    return ok({
      grade: graded.value,
      combo,
      requeued: !correct,
      lessonCompleted: completed,
      nextExerciseId: queue[0] ?? null,
    });
  }

  /** Records a hint request and returns the hint level to give (1 = gentle … 4 = near-solution). */
  requestHint(exerciseId: string): Result<number> {
    const current = this.#ensureCurrent(exerciseId);
    if (!current.ok) return current;
    const used = (this.props.hintsUsed[exerciseId] ?? 0) + 1;
    this.props = { ...this.props, hintsUsed: { ...this.props.hintsUsed, [exerciseId]: used } };
    return ok(Math.min(used, MAX_HINT_LEVEL));
  }

  /**
   * Checks the learner may get help on this exercise without climbing the hint ladder
   * (used by "explain my error"). Returns the hint level reached so far (at least 1).
   */
  currentHelpLevel(exerciseId: string): Result<number> {
    const current = this.#ensureCurrent(exerciseId);
    if (!current.ok) return current;
    return ok(Math.min(Math.max(this.props.hintsUsed[exerciseId] ?? 0, 1), MAX_HINT_LEVEL));
  }

  snapshot(): LessonSessionSnapshot {
    return this.props;
  }

  #ensureCurrent(exerciseId: string): Result<void> {
    if (this.props.status !== "in_progress") {
      return err(domainError("session_completed", "This lesson is already complete."));
    }
    if (this.currentExerciseId() !== exerciseId) {
      return err(domainError("not_current_exercise", "That is not the current exercise."));
    }
    return ok(undefined);
  }

  #completionPayload(now: Date): LessonCompletedPayload {
    const firstAttempts = new Map<string, boolean>();
    for (const attempt of this.props.attempts) {
      if (!firstAttempts.has(attempt.exerciseId)) firstAttempts.set(attempt.exerciseId, attempt.correct);
    }
    return {
      sessionId: this.props.id,
      learnerId: this.props.learnerId,
      lessonId: this.props.lessonId,
      baseXp: this.props.baseXp,
      totalExercises: this.props.totalExercises,
      firstTryCorrect: [...firstAttempts.values()].filter(Boolean).length,
      maxCombo: this.props.maxCombo,
      hintsUsed: Object.values(this.props.hintsUsed).reduce((sum, n) => sum + n, 0),
      completedAt: now,
    };
  }
}
