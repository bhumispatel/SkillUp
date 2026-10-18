import type { Clock, Logger } from "@skillup/shared-kernel";
import { authoredHint, type HintLevel, type HintRequest } from "../domain/hint";
import type { HintGenerator, HintRateLimiter } from "./ports";

export type HintSource = "ai" | "authored";

export interface HintResponse {
  readonly level: HintLevel;
  readonly source: HintSource;
  readonly chunks: AsyncIterable<string>;
}

/**
 * Gives the learner a hint. Uses the AI tutor when available and within the learner's limit,
 * otherwise (or if the AI fails before saying anything) falls back to the authored hint,
 * so a hint request never fails.
 */
export class GiveHint {
  constructor(
    private readonly ai: HintGenerator | null,
    private readonly limiter: HintRateLimiter,
    private readonly clock: Clock,
    private readonly logger: Logger = console,
  ) {}

  async execute(request: HintRequest): Promise<HintResponse> {
    const authored = authoredHint(request);
    const useAi = this.ai !== null && (await this.limiter.tryConsume(request.learnerId, this.clock.now()));

    if (!this.ai || !useAi) {
      return { level: request.hintLevel, source: "authored", chunks: single(authored) };
    }
    return { level: request.hintLevel, source: "ai", chunks: this.#withFallback(this.ai.generate(request), authored) };
  }

  async *#withFallback(chunks: AsyncIterable<string>, fallback: string): AsyncIterable<string> {
    let produced = false;
    try {
      for await (const chunk of chunks) {
        produced = true;
        yield chunk;
      }
      if (!produced) yield fallback;
    } catch (error) {
      this.logger.error("AI hint generation failed; using authored hint", { error });
      yield produced ? `\n\n${fallback}` : fallback;
    }
  }
}

async function* single(text: string): AsyncIterable<string> {
  yield text;
}
