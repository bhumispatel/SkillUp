# SkillUp — Product & Implementation Plan

_Created: 2026-10-18 · Status: planning (no code yet)_

## 1. Vision & personas

**SkillUp turns "I want to work in AI" into a daily 10-minute habit that ends in a portfolio and a job.** Duolingo-style bite-sized, gamified learning — but learners write and run real code and ship real projects reviewed by an AI tutor.

| Persona | Age | Motivation | How the product adapts |
|---|---|---|---|
| **Explorer** (high school) | 14–18 | Curiosity, fun, something to show friends | Visual intuition before math, heavy celebration, leagues, cosmetics, 5-min lessons |
| **Builder** (college) | 18–24 | Internship, projects, interview prep | Project-heavy path, portfolio, mock interviews, friend/class competitions |
| **Switcher** (working SWE) | 22+ | Fast pivot to AI engineering (LLM apps, RAG, agents, evals) | Placement test skips basics, "Zen" low-gamification mode, career outcome tracking |

## 2. Must-have features (prioritized)

| # | Feature | Why it's a must | Phase |
|---|---|---|---|
| 1 | **Onboarding + placement** (goal, daily minutes, persona, 3-min adaptive quiz) | First lesson in <60 s; personalization starts here | MVP |
| 2 | **Skill-tree learning path** (DAG: Python → ML → LLMs → RAG → Agents → Evals → Deploy) | Clear "where am I / what's next"; test-out of known skills | MVP |
| 3 | **Bite-sized interactive lessons** — MCQ, predict-output, fill-in-code, Parsons (reorder lines), fix-the-bug, prompt challenges | Active recall > video; 3–7 min each | MVP |
| 4 | **In-browser code runner** (Pyodide in a Web Worker) | Real code, zero setup, near-zero server cost | MVP |
| 5 | **Game core**: XP, daily goal, streaks + freeze, achievements, level-ups | The retention engine | MVP |
| 6 | **AI tutor "Byte"** — Socratic hint ladder, error explainer, age-adaptive tone | 24/7 personal tutor; hints, not answers | MVP |
| 7 | **Progress dashboard + reminders** (skill mastery radar, weekly report, smart push/email) | Visible progress, re-engagement | MVP |
| 8 | **Spaced-repetition review** — skills "crack" as memory decays, learners repair them | Long-term retention + daily return reason | v2 |
| 9 | **Leagues, quests, "Tokens" shop** (weekly leaderboards, daily/friend quests, cosmetics) | Social competition (huge for teens/college) | v2 |
| 10 | **Projects & portfolio** — guided capstones auto-graded by tests in server sandbox, public portfolio + GitHub export | Converts learning into hireability | v2 |
| 11 | **Social** — friends, follow, friend quests, study clubs | Accountability + virality | v2 |
| 12 | **Career hub** — role roadmaps, AI resume/portfolio review, mock interviews, certificates | The outcome people pay for | v3 |
| 13 | **Classrooms** — teacher dashboard, assignments, school leagues | B2B channel into high schools/colleges | v3 |
| 14 | **Safety & compliance for minors** | Non-negotiable before teen launch | MVP (baseline) |

### Curriculum tracks (skill tree)

`Python & Git` → `Data & NumPy` → `Math intuition (vectors, probability)` → `Classical ML` → `Deep Learning` → **`LLM Engineering`** (prompting, APIs, structured output, tool use) → **`RAG & Embeddings`** → **`Agents`** → **`Evals & AI Safety`** → `Deploy / MLOps` → `AI Product Sense`

Switchers can place straight into LLM Engineering; Explorers get a "Build your first chatbot in week 1" hook before any math.

## 3. Gamification design

### Core loop

```
 Reminder ──▶ Open app ──▶ 5-min lesson ──▶ Instant feedback + combo
    ▲                                              │
    │                                              ▼
 Streak / league / quest  ◀── Celebrate (XP, confetti, level-up, badge)
 pressure next day              │
                                ▼
                 Unlock next node / project / cosmetic
```

### Mechanics (AI-themed)

| Mechanic | SkillUp twist | Notes |
|---|---|---|
| **XP & levels** | Your avatar is a model that grows: *1M params → 7B → 70B → 1T* | Strong identity hook, shareable |
| **Streak** | Day streak + **Streak Freeze** + weekend amulet + streak repair | Timezone-aware; gentle for minors |
| **Combo** | Consecutive correct answers multiply XP in-lesson | Instant dopamine |
| **Leagues** | Weekly cohorts of 30: *Perceptron → CNN → LSTM → Transformer → AGI* | Top 7 promote, bottom 5 demote; opt-out available |
| **Currency** | **Tokens 🪙** | Spend on freezes, avatar skins, mascot outfits, IDE themes |
| **Quests** | Daily ("earn 50 XP"), weekly, **friend quests** (shared goal) | Variety + social glue |
| **Boss battles** | End-of-unit timed challenge with hearts — *only here* | Mistakes never punished in normal learning |
| **Badges** | "First API call", "RAG Master", "Bug Slayer", "30-day streak" | Shown on portfolio |
| **Mascot "Byte"** | Animated robot that reacts, celebrates, sasses your streak | Personality is half of Duolingo's magic |
| **Events** | Weekend hackathons, "Agent Week", double-XP hours | Live-ops levers |

### Ethical guardrails (must for teens)

- No loot boxes; no paid currency for under-18 (cosmetics earned only).
- **Gamification intensity setting: Zen / Balanced / Competitive** — serves busy pros and competitive teens alike.
- Quiet hours for notifications; private-by-default profiles for minors.

## 4. Customization model

| Layer | What the user controls | Implementation |
|---|---|---|
| **Learning** | Goal, track, daily minutes (5/10/20), difficulty, pace, test-outs | `preferences` JSONB → path generator |
| **Style** | Lesson format mix (more code vs. more concept), explanation depth, reading level | Tutor prompt variables + exercise selection weights |
| **Game** | Zen/Balanced/Competitive, hide leagues, sound, reduced motion | Per-user feature flags |
| **UI / a11y** | Theme, dark mode, dyslexia font, screen reader, font size | CSS tokens + user settings |
| **Org** (v3) | Custom tracks, branding, assignments | Multi-tenant `org_id` + content overrides |

**Path generation:** skill DAG + placement results mark mastered nodes → topological order weighted by the user's goal tags → sliced into daily sessions sized to their minute budget, interleaved with due spaced-repetition reviews.

## 5. Architecture

```
┌────────────── Client (Next.js PWA → later Expo mobile) ──────────────┐
│ Lessons UI · CodeMirror editor · Pyodide worker · Framer Motion/Rive │
└───────────────┬──────────────────────────────────────────────────────┘
                │ tRPC / Server Actions
┌───────────────▼─────────────── Backend (Next.js / Node) ─────────────┐
│ Auth+age gate │ Path engine │ Game engine │ Grading │ AI Tutor svc   │
└──┬──────────────┬──────────────┬─────────────┬──────────────┬────────┘
   │              │              │             │              │
 Postgres       Redis         Jobs           Code sandbox   Claude API
 (Neon)       (Upstash)    (Inngest)       (server, v2)   (tutor, grading,
 users,       leaderboards, streak checks,  heavy projects  content drafts)
 progress,    rate limits,  league resets,
 xp ledger    session cache notifications        PostHog: analytics,
                                                 A/B tests, feature flags
```

**Stack:** Next.js (App Router) + TypeScript + Tailwind + shadcn/ui · Framer Motion + Rive (mascot) · CodeMirror 6 (mobile-friendlier than Monaco) · Pyodide · Postgres + Drizzle · Redis · Inngest · Clerk or Auth.js · PostHog (gamification needs constant A/B tuning) · Claude API (`@anthropic-ai/sdk`) · Vercel.

### Repo structure (Turborepo monorepo)

```
skillup/
├─ apps/web/                 # Next.js app
├─ apps/mobile/              # Expo (phase 3)
├─ packages/db/              # Drizzle schema + migrations
├─ packages/game-engine/     # XP, streaks, leagues, quests, SRS (pure TS, unit-tested)
├─ packages/path-engine/     # skill DAG + personalization
├─ packages/ai/              # tutor, graders, prompts, evals
├─ packages/ui/              # design system, mascot, celebrations
└─ content/                  # lessons as YAML/MDX (content-as-code, PR-reviewed)
```

## 6. Data model (key tables)

```
users(id, email, birth_year, age_band, tz, org_id)
profiles(user_id, goal, persona, daily_goal_xp, preferences JSONB, avatar)
skills(id, track, title)          skill_edges(from_skill, to_skill)   -- the DAG
units → lessons → exercises(id, lesson_id, type, payload JSONB, xp)
attempts(id, user_id, exercise_id, correct, answer, hints_used, ms, created_at)
skill_mastery(user_id, skill_id, half_life_ms, last_practiced, strength)  -- SRS
xp_events(id, user_id, amount, source, idempotency_key, created_at)       -- append-only ledger
streaks(user_id, current, longest, last_active_day, freezes)
leagues(id, tier, week_id)        league_members(league_id, user_id, xp)
quests / user_quests · achievements / user_achievements · wallet_txns
projects / submissions(test_results, ai_review) · friendships · classrooms
```

### Exercise as content-as-code

```yaml
# content/llm-engineering/unit-02/structured-output.yaml
id: llm-02-04
skill: llm.structured-output
type: fix_the_bug
xp: 15
prompt: "This function should return parsed JSON from the model but crashes. Fix it."
starter: |
  def get_user(text):
      reply = call_model(text)
      return reply["name"]
tests:
  - "assert get_user('Ana, 21')['name'] == 'Ana'"
hints:
  - "What type is `reply` — a dict or a string?"
  - "Look at the json module."
```

## 7. Key engines (sketches)

**Streak** — `packages/game-engine/streak.ts` (timezone-aware, auto-consumes freezes):

```ts
export function recordActivity(s: StreakState, now: Date, tz: string): StreakState {
  const today = localDay(now, tz);                 // "2026-10-18" in user's TZ
  if (s.lastActiveDay === today) return s;         // already counted today
  const missed = daysBetween(s.lastActiveDay, today) - 1;
  if (missed <= 0 || missed <= s.freezes) {
    const current = s.current + 1;
    return { ...s, current, longest: Math.max(s.longest, current),
             freezes: s.freezes - Math.max(missed, 0), lastActiveDay: today };
  }
  return { ...s, current: 1, lastActiveDay: today }; // streak lost → trigger "repair" offer
}
```

**XP:** append-only ledger with idempotency keys (no double-awards on retries); the server re-grades every answer — never trust client-reported scores.

**Leagues** — Redis sorted sets:

```ts
const key = `league:${weekId}:${leagueId}`;
await redis.zincrby(key, xp, userId);
const board = await redis.zrange(key, 0, 29, { rev: true, withScores: true });
// Inngest cron Sunday 23:59 UTC: promote top 7, demote bottom 5, regroup into cohorts of 30
```

**Spaced repetition** — Duolingo-style half-life decay; a skill "cracks" in Review when recall < 0.5:

```ts
export const recall = (m: Mastery, now: number) =>
  Math.pow(2, -(now - m.lastPracticed) / m.halfLifeMs);

export const practice = (m: Mastery, correct: boolean, now: number): Mastery => ({
  lastPracticed: now,
  halfLifeMs: correct ? m.halfLifeMs * 2 : Math.max(m.halfLifeMs / 2, DAY),
});
```

**AI tutor with hint ladder** — `packages/ai/tutor.ts`. Stable system prompt (cacheable); volatile lesson/code goes in messages:

```ts
import Anthropic from "@anthropic-ai/sdk";
const client = new Anthropic();

const TUTOR_SYSTEM = `You are Byte, SkillUp's friendly coding tutor.
Never give the full solution. Follow the hint ladder for the requested level:
1 = a guiding question, 2 = name the concept, 3 = point to the line, 4 = partial code.
Match the learner's age band: teens get simple words and encouragement; adults get concise, technical answers.
Keep replies under 120 words. Stay on topic of programming and AI careers.`;

export function streamHint(i: { lessonTitle: string; objective: string; ageBand: string;
  hintLevel: 1 | 2 | 3 | 4; code: string; error?: string; history: Anthropic.MessageParam[] }) {
  return client.beta.messages.stream({
    model: "claude-opus-5-5",
    max_tokens: 8000,
    output_config: { effort: "low" },            // chat-style route: fast and cheap
    betas: ["server-side-fallback-2026-07-01"],
    fallbacks: "default",                        // auto-reroute on safety refusals
    cache_control: { type: "ephemeral" },
    system: TUTOR_SYSTEM,
    messages: [...i.history, { role: "user", content:
      `Lesson: ${i.lessonTitle}\nGoal: ${i.objective}\nLearner: ${i.ageBand}\n` +
      `Hint level: ${i.hintLevel}/4\n\nCode:\n${i.code}\n\nError:\n${i.error ?? "none"}` }],
  });
}
```

- Check `stop_reason === "refusal"` before rendering; rate-limit tutor calls per user/day (also the free-vs-Pro lever).
- **LLM-graded prompt challenges:** structured output (`output_config.format`) returning `{score, rubric_hits, feedback}`.
- **Content drafting:** offline via the Batch API (50% cheaper), always human-reviewed.
- Moving grading to Haiku 5.5 for cost is an open decision — measure on a small graded eval set first.

## 8. Roadmap

| Phase | Weeks | Ships | Exit criteria |
|---|---|---|---|
| **0 — Foundations** | 1–2 | Monorepo, auth + age gate, DB schema, design system + mascot, CI/CD, PostHog | Deployed skeleton |
| **1 — MVP** | 3–10 | Onboarding/placement, **one track: "Python → your first LLM app" (~60 lessons)**, 5 exercise types, Pyodide runner, XP/streak/freeze/badges v1, AI tutor, dashboard, email reminders | Closed beta 200 users, D7 retention ≥ 25% |
| **2 — Engagement** | 11–18 | SRS review, leagues, quests, Tokens shop, friends + friend quests, server sandbox projects, prompt challenges, PWA push | D30 ≥ 12%, ≥ 30% of WAU on 7+ day streak |
| **3 — Outcomes & growth** | 19–30 | Career hub (portfolio, resume review, mock interviews), certificates, classrooms + teacher dashboard, hackathons, Expo app, **Pro plan** | Paid conversion 3–5%, first school pilots |

**North-star metric:** weekly active learners who hit their daily goal on ≥ 3 days.
Also track: D1/D7/D30 retention, lesson completion, tutor helpfulness (thumbs up/down), project completion, AI cost per active user.

## 9. Before launching to teens

- **Compliance:** 13+ only (COPPA), parental consent where required (GDPR-K varies by country), FERPA/DPA for schools.
- **Safety:** no open DMs for minors, LLM moderation on community content, report button, tutor stays on topic.
- **Business model:**
  - Free: all core lessons, with a daily tutor limit.
  - **Pro** ($9–12/mo): unlimited tutor, projects, interview prep, certificates; student discount.
  - **Schools / bootcamps:** seat licenses.

## 10. Next step

Scaffold the Phase 0/1 monorepo: Next.js app, Drizzle schema, unit-tested game engine (streak/XP/SRS), one sample lesson with the Pyodide runner, and the tutor route.
