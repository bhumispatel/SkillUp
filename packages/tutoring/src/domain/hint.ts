/**
 * The tutor ("Byte") never hands out the answer straight away. Each request for the same
 * exercise climbs one rung of the hint ladder.
 */
export const HINT_LADDER = {
  1: "Ask a guiding question that points the learner in the right direction.",
  2: "Name the concept or Python feature they need, with a tiny unrelated example.",
  3: "Point to the exact part of their answer (or the line) that needs to change, and why.",
  4: "Show most of the solution, leaving one small piece for the learner to finish.",
} as const;

export type HintLevel = keyof typeof HINT_LADDER;

export const toHintLevel = (n: number): HintLevel => Math.min(4, Math.max(1, Math.trunc(n))) as HintLevel;

export type LearnerAgeBand = "teen" | "adult";

/** Everything the tutor knows when giving a hint. Built by the composition root from other contexts. */
export interface HintRequest {
  readonly learnerId: string;
  readonly ageBand: LearnerAgeBand;
  readonly hintLevel: HintLevel;
  readonly lesson: { readonly title: string; readonly objective: string };
  readonly exercise: {
    readonly type: string;
    readonly prompt: string;
    /** Code shown with the exercise (snippet or starter code), if any. */
    readonly code?: string;
    /** The correct answer. Never shown verbatim below level 4. */
    readonly referenceAnswer: string;
    readonly authoredHints: readonly string[];
  };
  /** The learner's current answer or code, if they have one. Untrusted input. */
  readonly learnerAttempt?: string;
  /** Error output from running their code, if any. Untrusted input. */
  readonly errorOutput?: string;
}

/** The hint an author wrote for this level (or the closest lower one). Always available, no AI needed. */
export function authoredHint(request: HintRequest): string {
  const hints = request.exercise.authoredHints;
  return hints[Math.min(request.hintLevel, hints.length) - 1] ?? "Re-read the question carefully — you've got this!";
}
