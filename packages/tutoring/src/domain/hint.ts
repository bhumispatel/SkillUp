/**
 * The tutor ("Byte") never hands out the answer straight away. Each hint request for the same
 * exercise climbs one rung of the ladder.
 */
export const HINT_LADDER = {
  1: "Ask a guiding question that points the learner in the right direction.",
  2: "Name the concept or Python feature they need, with a tiny unrelated example.",
  3: "Point to the exact part of their answer (or the line) that needs to change, and why.",
  4: "Show most of the solution, leaving one small piece for the learner to finish.",
} as const;

export type HintLevel = keyof typeof HINT_LADDER;
export const MAX_HINT_LEVEL: HintLevel = 4;

export const toHintLevel = (n: number): HintLevel => Math.min(4, Math.max(1, Math.trunc(n))) as HintLevel;

export type LearnerAgeBand = "teen" | "adult";

/** "hint" climbs the ladder; "explain_error" explains a failed test run without climbing it. */
export type HelpKind = "hint" | "explain_error";

/** Everything the tutor knows when helping. Built by the composition root from other contexts. */
export interface HelpRequest {
  readonly kind: HelpKind;
  readonly learnerId: string;
  readonly sessionId: string;
  readonly ageBand: LearnerAgeBand;
  readonly hintLevel: HintLevel;
  readonly lesson: { readonly title: string; readonly objective: string };
  readonly exercise: {
    readonly id: string;
    readonly type: string;
    readonly prompt: string;
    /** Code shown with the exercise (snippet, or setup + starter code), if any. */
    readonly code?: string;
    /** Starter code of a code exercise, to tell whether the learner has written anything yet. */
    readonly starter?: string;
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
export function authoredHelp(request: HelpRequest): string {
  const hints = request.exercise.authoredHints;
  const hint =
    hints[Math.min(request.hintLevel, hints.length) - 1] ?? "Re-read the question carefully. You've got this!";
  if (request.kind === "explain_error" && request.errorOutput?.trim()) {
    return `Python says: ${request.errorOutput.trim()}\n\n${hint}`;
  }
  return hint;
}

/**
 * How many distinct hints this exercise can give: code exercises use the full ladder (the AI covers
 * levels 3–4); fixed-answer exercises have only the hints written into the lesson.
 */
export function maxHintLevel(request: HelpRequest): number {
  if (request.exercise.type === "code") return MAX_HINT_LEVEL;
  return Math.max(1, Math.min(request.exercise.authoredHints.length, MAX_HINT_LEVEL));
}

/** Whether asking again can give a different hint. */
export function hasMoreHints(request: HelpRequest): boolean {
  return request.hintLevel < maxHintLevel(request);
}
