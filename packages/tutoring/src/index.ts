// Public API of the Tutoring bounded context (the "Byte" AI tutor).
// Adapters live in "@skillup/tutoring/infrastructure" and are wired by the composition root.
export { GiveHint, type HintResponse, type HintSource } from "./application/give-hint";
export type { HintGenerator, HintRateLimiter } from "./application/ports";
export {
  authoredHint,
  HINT_LADDER,
  type HintLevel,
  type HintRequest,
  type LearnerAgeBand,
  toHintLevel,
} from "./domain/hint";
