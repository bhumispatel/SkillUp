// Public API of the Tutoring bounded context (Byte, the AI tutor).
// Adapters live in "@skillup/tutoring/infrastructure" and are wired by the composition root.
export { type AiBudget, GiveHelp, type GiveHelpDependencies, type HelpResponse } from "./application/give-help";
export {
  type GenerationEvent,
  type GenerationFailure,
  type GenerationUsage,
  HelpGenerationError,
  type HelpGenerator,
  type HintCache,
  type HintLog,
} from "./application/ports";
export { RateHint } from "./application/rate-hint";
export { decideHelpSource, FIRST_AI_HINT_LEVEL, PROMPT_VERSION } from "./domain/help-policy";
export {
  authoredHelp,
  type HelpKind,
  type HelpRequest,
  HINT_LADDER,
  type HintLevel,
  hasMoreHints,
  type LearnerAgeBand,
  MAX_HINT_LEVEL,
  maxHintLevel,
  toHintLevel,
} from "./domain/hint";
export type { HelpSource, HintEvent } from "./domain/hint-event";
