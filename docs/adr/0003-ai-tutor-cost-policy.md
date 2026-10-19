# ADR 0003 — AI tutor: authored content first, Claude only where it adds value

- Status: accepted (supersedes the "Claude on every hint" approach in iteration 1)
- Date: 2026-10-18

## Context

Iteration 1 called Claude Opus 5.5 for every hint request. For the MVP we need the lowest
possible running cost, and most SkillUp exercises are *fixed-answer* (multiple choice,
predict-the-output, Parsons) where a handful of predictable mistakes can be covered by authors.

## Decision

1. **Fixed-answer exercises never call the AI.** Authors write targeted feedback per wrong option
   (`feedback`) and per common wrong output (`common_mistakes`); Parsons feedback is computed
   ("line 3 isn't in the right place yet"). The content tests reject feedback that can never show.
2. **Code exercises call the AI only when it can see something to diagnose:** hint level 3+ (after
   the authored hints) or "Explain my error" after a failed test run — and never for untouched
   starter code.
3. **Answers are cached** by (prompt version, model, exercise content, level, age band, normalised
   learner code, error). Learner identity is not part of the key, so the same mistake by many
   learners costs one call. Bump `PROMPT_VERSION` whenever the prompt changes.
4. **Budgets:** per learner (`TUTOR_DAILY_HINT_LIMIT`, default 20) and global
   (`TUTOR_GLOBAL_DAILY_AI_LIMIT`, default 1000) AI calls per UTC day, counted in Postgres so they
   hold across restarts and instances. Over budget → authored help, never an error.
5. **Model: Claude Haiku 5.5** (`claude-haiku-5-5`, configurable with `TUTOR_MODEL`) at `low` effort.
6. **Every request is logged** (`tutoring.hint_events`: source, reason, model, tokens, latency) and
   learners can rate hints 👍/👎, so authored vs. AI help can be compared with data.

## Claude API practices applied

- Streaming, with the browser's abort signal passed through: if the learner leaves, generation stops.
- Explicit `output_config.effort: "low"`; `max_tokens` leaves room for adaptive thinking; a
  `max_tokens` stop is treated as a failure (never shown as a half answer).
- No sampling parameters, no prefill, no server-side `fallbacks` (none are supported on Haiku 5.5).
- `stop_reason: "refusal"` is checked before using the answer; refusals fall back to authored help.
- SDK errors are mapped most-specific-first (auth/permission/not-found → misconfigured, 429 →
  rate limited, connection/5xx → unavailable) and logged with the reason; 20 s timeout, 2 retries.
- `metadata.user_id` is a one-way hash, so Anthropic can detect abuse without receiving learner
  identity. No names, emails or ids are sent in prompts.
- Learner text and error output are wrapped in tags and declared untrusted in the system prompt
  (prompt-injection defence) and truncated server-side to cap token cost.
- The system prompt is byte-stable (no dates or ids). It is below Haiku 5.5's 512-token minimum
  for prompt caching, so no `cache_control` is set; the application-level answer cache is the
  bigger saving at this traffic level.

## Consequences

- ✅ Most hint requests cost nothing; AI spend has a hard daily ceiling.
- ✅ Learners get more precise feedback on common mistakes than a generic AI hint would give.
- ⚠️ Authors must write wrong-answer feedback; Claude can draft it offline (Batch API) for review.
- ⚠️ Haiku 5.5 hint quality is assumed, not yet measured: use the 👍/👎 data and a small eval of
  real wrong answers before scaling up.
