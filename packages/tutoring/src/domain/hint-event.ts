import type { HelpKind, HintLevel } from "./hint";

/**
 * Where a piece of help came from:
 * - "authored": written into the lesson (no API call)
 * - "cache":    an earlier AI answer reused (no API call)
 * - "ai":       an API call was made (counts towards the AI budget, even if it failed)
 */
export type HelpSource = "authored" | "cache" | "ai";

/** One help request, logged for cost tracking, budgets and quality measurement. */
export interface HintEvent {
  readonly id: string;
  readonly learnerId: string;
  readonly sessionId: string;
  readonly exerciseId: string;
  readonly kind: HelpKind;
  readonly level: HintLevel;
  readonly source: HelpSource;
  /** Why authored help was used, or why an AI call failed. Null for a successful AI or cache answer. */
  readonly reason: string | null;
  readonly model: string | null;
  readonly inputTokens: number | null;
  readonly outputTokens: number | null;
  readonly latencyMs: number | null;
  readonly createdAt: Date;
}
