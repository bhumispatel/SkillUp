import type { HintRequest } from "../domain/hint";

/** Port: produces a hint as a stream of text chunks (e.g. from an LLM). */
export interface HintGenerator {
  generate(request: HintRequest): AsyncIterable<string>;
}

/** Port: limits how many AI hints a learner can use (cost control, free vs. Pro). */
export interface HintRateLimiter {
  tryConsume(learnerId: string, now: Date): Promise<boolean>;
}
