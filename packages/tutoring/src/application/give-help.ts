import type { Clock, Logger } from "@skillup/shared-kernel";
import { decideHelpSource, helpCacheKey } from "../domain/help-policy";
import { authoredHelp, type HelpRequest, type HintLevel, hasMoreHints, maxHintLevel } from "../domain/hint";
import type { HintEvent } from "../domain/hint-event";
import { type GenerationUsage, HelpGenerationError, type HelpGenerator, type HintCache, type HintLog } from "./ports";

/** Cost guardrails for AI calls (cache hits and authored help are free and unlimited). */
export interface AiBudget {
  readonly perLearnerPerDay: number;
  readonly globalPerDay: number;
}

export interface HelpResponse {
  readonly hintId: string;
  readonly level: HintLevel;
  /** How many distinct hints this exercise has (2 for a lesson with two written hints, 4 for code). */
  readonly maxLevel: number;
  /** "ai" for AI-written help (fresh or cached), "authored" for help written into the lesson. */
  readonly source: "ai" | "authored";
  readonly hasMore: boolean;
  readonly chunks: AsyncIterable<string>;
}

export interface GiveHelpDependencies {
  readonly generator: HelpGenerator | null;
  readonly cache: HintCache;
  readonly log: HintLog;
  readonly budget: AiBudget;
  readonly clock: Clock;
  readonly newId: () => string;
  readonly logger?: Logger;
}

/**
 * Gives the learner a hint or an error explanation, as cheaply as possible:
 * authored content when it is enough → a cached AI answer → a fresh AI answer (within budget).
 * Whatever happens, the learner gets help: every failure falls back to the authored hint.
 */
export class GiveHelp {
  readonly #deps: GiveHelpDependencies;
  readonly #logger: Logger;

  constructor(deps: GiveHelpDependencies) {
    this.#deps = deps;
    this.#logger = deps.logger ?? console;
  }

  async execute(request: HelpRequest, signal?: AbortSignal): Promise<HelpResponse> {
    const { generator, cache, log, budget, clock, newId } = this.#deps;
    const now = clock.now();
    const base = {
      id: newId(),
      learnerId: request.learnerId,
      sessionId: request.sessionId,
      exerciseId: request.exercise.id,
      kind: request.kind,
      level: request.hintLevel,
      createdAt: now,
    };
    const authored = authoredHelp(request);
    const respond = (source: HelpResponse["source"], chunks: AsyncIterable<string>): HelpResponse => ({
      hintId: base.id,
      level: request.hintLevel,
      maxLevel: maxHintLevel(request),
      source,
      hasMore: hasMoreHints(request),
      chunks,
    });
    const fromLesson = async (reason: string) => {
      await this.#record({ ...base, ...NO_USAGE, source: "authored", reason });
      return respond("authored", single(authored));
    };

    const decision = decideHelpSource(request);
    if (!decision.useAi) return fromLesson(decision.reason);
    if (!generator) return fromLesson("ai_disabled");

    const key = helpCacheKey(request, generator.model);
    const cached = await cache.get(key);
    if (cached) {
      await this.#record({ ...base, ...NO_USAGE, source: "cache", reason: null, model: generator.model });
      return respond("ai", single(cached));
    }

    const dayStart = startOfUtcDay(now);
    if ((await log.countAiCalls({ since: dayStart, learnerId: request.learnerId })) >= budget.perLearnerPerDay) {
      return fromLesson("learner_daily_limit");
    }
    if ((await log.countAiCalls({ since: dayStart })) >= budget.globalPerDay) {
      return fromLesson("global_daily_limit");
    }

    return respond("ai", this.#streamFromAi(generator, request, { key, base, authored }, signal));
  }

  async *#streamFromAi(
    generator: HelpGenerator,
    request: HelpRequest,
    ctx: { key: string; base: Omit<HintEvent, "source" | "reason" | keyof typeof NO_USAGE>; authored: string },
    signal?: AbortSignal,
  ): AsyncIterable<string> {
    let text = "";
    let usage: GenerationUsage | null = null;
    const aiEvent = (reason: string | null) => ({
      ...ctx.base,
      source: "ai" as const,
      reason,
      model: usage?.model ?? generator.model,
      inputTokens: usage?.inputTokens ?? null,
      outputTokens: usage?.outputTokens ?? null,
      latencyMs: usage?.latencyMs ?? null,
    });

    try {
      for await (const event of generator.generate(request, signal)) {
        if (event.type === "text") {
          text += event.text;
          yield event.text;
        } else {
          usage = event.usage;
        }
      }
    } catch (error) {
      const reason = error instanceof HelpGenerationError ? error.reason : "unknown";
      if (reason !== "aborted") {
        this.#logger.error("AI help failed; falling back to the authored hint", { reason, error });
        yield text ? `\n\n${ctx.authored}` : ctx.authored;
      }
      await this.#record(aiEvent(`ai_${reason}`));
      return;
    }

    if (!text.trim()) {
      yield ctx.authored;
      await this.#record(aiEvent("ai_empty"));
      return;
    }
    await this.#safely(() => this.#deps.cache.put(ctx.key, text, usage?.model ?? generator.model));
    await this.#record(aiEvent(null));
  }

  /** Logging must never break the learner's experience. */
  #record(event: HintEvent): Promise<void> {
    return this.#safely(() => this.#deps.log.record(event));
  }

  async #safely(action: () => Promise<void>): Promise<void> {
    try {
      await action();
    } catch (error) {
      this.#logger.error("Tutoring bookkeeping failed", { error });
    }
  }
}

const NO_USAGE = { model: null, inputTokens: null, outputTokens: null, latencyMs: null } as const;

const startOfUtcDay = (instant: Date): Date =>
  new Date(Date.UTC(instant.getUTCFullYear(), instant.getUTCMonth(), instant.getUTCDate()));

async function* single(text: string): AsyncIterable<string> {
  yield text;
}
