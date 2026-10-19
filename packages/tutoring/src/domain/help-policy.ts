import type { HelpRequest } from "./hint";

/**
 * Cost policy: when is an AI call worth it?
 *
 * - Fixed-answer exercises (multiple choice, predict-the-output, Parsons) have a handful of
 *   possible mistakes, which authors cover with targeted feedback and hints. AI adds little.
 * - Code exercises are open-ended. The AI is worth it only once authored hints are used up
 *   (level 3+) or to explain a real error — and only if the learner has written code to look at.
 */
export const FIRST_AI_HINT_LEVEL = 3;

export type AuthoredReason = "fixed_answer_exercise" | "early_hint_level" | "nothing_to_diagnose";

export type HelpDecision = { readonly useAi: true } | { readonly useAi: false; readonly reason: AuthoredReason };

export function decideHelpSource(request: HelpRequest): HelpDecision {
  if (request.exercise.type !== "code") return { useAi: false, reason: "fixed_answer_exercise" };

  const attempt = normalizeCode(request.learnerAttempt ?? "");
  if (!attempt || attempt === normalizeCode(request.exercise.starter ?? "")) {
    return { useAi: false, reason: "nothing_to_diagnose" };
  }
  if (request.kind === "explain_error") {
    return request.errorOutput?.trim() ? { useAi: true } : { useAi: false, reason: "nothing_to_diagnose" };
  }
  return request.hintLevel >= FIRST_AI_HINT_LEVEL ? { useAi: true } : { useAi: false, reason: "early_hint_level" };
}

/** Ignores whitespace-only differences so equivalent attempts share a cache entry. */
export function normalizeCode(code: string): string {
  return code
    .replace(/\r\n/g, "\n")
    .split("\n")
    .map((line) => line.trimEnd())
    .filter((line) => line.trim().length > 0)
    .join("\n");
}

/** Bump when the prompt changes so cached answers from the old prompt are not reused. */
export const PROMPT_VERSION = "2026-10-18.2";

/**
 * Identifies an AI answer that can be reused: same prompt version, model, exercise content,
 * level, age band, and (normalised) learner code and error. Learner identity is not part of it.
 */
export function helpCacheKey(request: HelpRequest, model: string): string {
  return JSON.stringify([
    PROMPT_VERSION,
    model,
    request.kind,
    request.hintLevel,
    request.ageBand,
    request.exercise.id,
    request.exercise.prompt,
    request.exercise.referenceAnswer,
    normalizeCode(request.learnerAttempt ?? ""),
    (request.errorOutput ?? "").trim(),
  ]);
}
