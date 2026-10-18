export interface LessonCompletion {
  readonly lessonId: string;
  readonly firstCompletedAt: Date;
  readonly timesCompleted: number;
}

/** Which lessons a learner has completed. Drives unlocking on the learning path. */
export class LearnerProgress {
  readonly #completions: Map<string, LessonCompletion>;

  private constructor(
    readonly learnerId: string,
    completions: readonly LessonCompletion[],
  ) {
    this.#completions = new Map(completions.map((c) => [c.lessonId, c]));
  }

  static empty(learnerId: string): LearnerProgress {
    return new LearnerProgress(learnerId, []);
  }

  static restore(learnerId: string, completions: readonly LessonCompletion[]): LearnerProgress {
    return new LearnerProgress(learnerId, completions);
  }

  recordCompletion(lessonId: string, at: Date): LessonCompletion {
    const existing = this.#completions.get(lessonId);
    const completion: LessonCompletion = existing
      ? { ...existing, timesCompleted: existing.timesCompleted + 1 }
      : { lessonId, firstCompletedAt: at, timesCompleted: 1 };
    this.#completions.set(lessonId, completion);
    return completion;
  }

  isCompleted(lessonId: string): boolean {
    return this.#completions.has(lessonId);
  }

  completions(): LessonCompletion[] {
    return [...this.#completions.values()];
  }
}
