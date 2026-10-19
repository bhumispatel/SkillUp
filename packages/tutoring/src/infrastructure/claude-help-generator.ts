import { createHash } from "node:crypto";
import Anthropic from "@anthropic-ai/sdk";
import { type GenerationEvent, HelpGenerationError, type HelpGenerator } from "../application/ports";
import type { HelpRequest } from "../domain/hint";
import { renderHelpRequest, TUTOR_SYSTEM_PROMPT } from "./tutor-prompt";

/** Fast, low-cost model: hints are short and the task is narrow. Override with TUTOR_MODEL. */
export const DEFAULT_TUTOR_MODEL = "claude-haiku-5-5";

export interface ClaudeHelpGeneratorOptions {
  readonly apiKey: string;
  readonly model?: string;
  /** Per-attempt request timeout. Hints are short, so fail fast and fall back. */
  readonly timeoutMs?: number;
  /** SDK retries for 408/409/429/5xx and connection errors (only before streaming starts). */
  readonly maxRetries?: number;
  /** For tests: a fetch implementation that never touches the network. */
  readonly fetch?: typeof fetch;
}

/**
 * Streams help from Claude through the Messages API.
 * Request choices:
 * - low effort: Haiku 5.5 thinks adaptively; low effort keeps thinking (billed as output) minimal.
 * - max_tokens leaves room for thinking plus an 80-word answer; a cut-off answer is treated as failed.
 * - no sampling parameters, no prefill, no server-side fallback (not supported on this model).
 * - metadata.user_id is a one-way hash: Anthropic can spot abuse without receiving who the learner is.
 */
export class ClaudeHelpGenerator implements HelpGenerator {
  readonly model: string;
  readonly #client: Anthropic;

  constructor(options: ClaudeHelpGeneratorOptions) {
    this.model = options.model ?? DEFAULT_TUTOR_MODEL;
    this.#client = new Anthropic({
      apiKey: options.apiKey,
      timeout: options.timeoutMs ?? 20_000,
      maxRetries: options.maxRetries ?? 2,
      ...(options.fetch ? { fetch: options.fetch } : {}),
    });
  }

  async *generate(request: HelpRequest, signal?: AbortSignal): AsyncIterable<GenerationEvent> {
    const startedAt = Date.now();
    try {
      const stream = this.#client.messages.stream(
        {
          model: this.model,
          max_tokens: 1024,
          output_config: { effort: "low" },
          system: TUTOR_SYSTEM_PROMPT,
          messages: [{ role: "user", content: renderHelpRequest(request) }],
          metadata: { user_id: anonymousUserId(request.learnerId) },
        },
        signal ? { signal } : undefined,
      );

      for await (const event of stream) {
        if (event.type === "content_block_delta" && event.delta.type === "text_delta") {
          yield { type: "text", text: event.delta.text };
        }
      }

      const message = await stream.finalMessage();
      if (message.stop_reason === "refusal") {
        throw new HelpGenerationError("refused", `Declined (${message.stop_details?.category ?? "unspecified"})`);
      }
      if (message.stop_reason === "max_tokens") {
        throw new HelpGenerationError("truncated", "The answer hit max_tokens before finishing");
      }
      yield {
        type: "done",
        usage: {
          model: message.model,
          inputTokens: message.usage.input_tokens,
          outputTokens: message.usage.output_tokens,
          latencyMs: Date.now() - startedAt,
        },
      };
    } catch (error) {
      throw toGenerationError(error);
    }
  }
}

/** Maps SDK errors, most specific first, to reasons the use case can log and act on. */
export function toGenerationError(error: unknown): HelpGenerationError {
  if (error instanceof HelpGenerationError) return error;
  const wrap = (reason: ConstructorParameters<typeof HelpGenerationError>[0]) =>
    new HelpGenerationError(reason, error instanceof Error ? error.message : String(error), { cause: error });

  if (error instanceof Anthropic.APIUserAbortError) return wrap("aborted");
  // Bad key, no access to the model or a wrong model id: needs a config fix, not a retry.
  if (
    error instanceof Anthropic.AuthenticationError ||
    error instanceof Anthropic.PermissionDeniedError ||
    error instanceof Anthropic.NotFoundError
  ) {
    return wrap("misconfigured");
  }
  if (error instanceof Anthropic.RateLimitError) return wrap("rate_limited");
  // APIConnectionError (incl. timeouts) is a subclass of APIError, so it must be checked first.
  if (error instanceof Anthropic.APIConnectionError || error instanceof Anthropic.InternalServerError) {
    return wrap("unavailable");
  }
  if (error instanceof Anthropic.APIError) return wrap("api_error");
  return wrap("unknown");
}

/** Opaque, stable id for Anthropic's abuse detection. Never sends the learner's real id, name or email. */
export const anonymousUserId = (learnerId: string): string =>
  createHash("sha256").update(`skillup-learner:${learnerId}`).digest("hex").slice(0, 32);
