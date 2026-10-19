import type { HelpRequest } from "../domain/hint";
import type { HintEvent } from "../domain/hint-event";

export interface GenerationUsage {
  readonly model: string;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly latencyMs: number;
}

export type GenerationEvent =
  | { readonly type: "text"; readonly text: string }
  | { readonly type: "done"; readonly usage: GenerationUsage };

export type GenerationFailure =
  | "aborted"
  | "refused"
  | "truncated"
  | "rate_limited"
  | "unavailable"
  | "misconfigured"
  | "api_error"
  | "unknown";

/** Thrown by generators so the use case can log a precise reason and fall back. */
export class HelpGenerationError extends Error {
  constructor(
    readonly reason: GenerationFailure,
    message: string = reason,
    options?: { cause?: unknown },
  ) {
    super(message, options);
    this.name = "HelpGenerationError";
  }
}

/** Port: produces help as a stream of text chunks, ending with a usage report (e.g. from an LLM). */
export interface HelpGenerator {
  readonly model: string;
  generate(request: HelpRequest, signal?: AbortSignal): AsyncIterable<GenerationEvent>;
}

/** Port: reuse of earlier AI answers for identical situations. */
export interface HintCache {
  get(key: string): Promise<string | null>;
  put(key: string, text: string, model: string): Promise<void>;
}

/** Port: append-only log of help requests, used for budgets, cost tracking and ratings. */
export interface HintLog {
  record(event: HintEvent): Promise<void>;
  /** Number of AI calls since a moment, for one learner or for everyone. */
  countAiCalls(query: { readonly since: Date; readonly learnerId?: string }): Promise<number>;
  /** Stores the learner's rating; false if the hint doesn't exist or isn't theirs. */
  rate(input: { readonly hintId: string; readonly learnerId: string; readonly helpful: boolean }): Promise<boolean>;
}
