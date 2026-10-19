import type { ExerciseAnswer, ExerciseView } from "@skillup/learning";

/** What an exercise component reports to the lesson player as the learner works. */
export interface ExerciseDraft {
  /** A complete answer ready to check, or null if the learner isn't done yet. */
  readonly answer: ExerciseAnswer | null;
  /** The learner's current work as text — sent to the tutor with hint requests. */
  readonly attempt: string;
  readonly errorOutput?: string;
}

export interface ExerciseProps<TType extends ExerciseView["type"]> {
  readonly exercise: Extract<ExerciseView, { type: TType }>;
  readonly disabled: boolean;
  readonly onChange: (draft: ExerciseDraft) => void;
  /** Asks Byte to explain the error from the last failed run (code exercises only). */
  readonly onExplainError?: () => void;
}
