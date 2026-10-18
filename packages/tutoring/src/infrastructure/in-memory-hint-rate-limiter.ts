import type { HintRateLimiter } from "../application/ports";

/**
 * Per-learner daily limit kept in process memory (UTC days). Good enough for a single server;
 * swap for a Redis-backed limiter when running several instances.
 */
export class InMemoryHintRateLimiter implements HintRateLimiter {
  readonly #used = new Map<string, number>();

  constructor(private readonly dailyLimit: number) {}

  async tryConsume(learnerId: string, now: Date): Promise<boolean> {
    const key = `${learnerId}:${now.toISOString().slice(0, 10)}`;
    const used = this.#used.get(key) ?? 0;
    if (used >= this.dailyLimit) return false;
    this.#used.set(key, used + 1);
    return true;
  }
}
