# SkillUp

Gamified, bite-sized learning that takes high-school students, college students and software
engineers from their first line of Python to building with LLMs — streaks, XP, levels,
achievements, real Python in the browser, and **Byte**, an AI tutor that teaches with hints.

> Product plan: [`docs/PRODUCT_PLAN.md`](docs/PRODUCT_PLAN.md) · **Technical overview** (stack, services, database, endpoints, config): [`docs/TECHNICAL_OVERVIEW.md`](docs/TECHNICAL_OVERVIEW.md) · Architecture: [`docs/ARCHITECTURE.md`](docs/ARCHITECTURE.md) · Decisions: [`docs/adr/`](docs/adr)

## Run it locally

Prerequisites: **Node.js 24+**, **pnpm 10** (`npm i -g pnpm@10`), **Docker Desktop** (for Postgres).
Python 3 is optional (used by the content tests).

```bash
pnpm install
cp .env.example .env          # then set BETTER_AUTH_SECRET (and ANTHROPIC_API_KEY for the AI tutor)
pnpm setup                    # starts Postgres, runs migrations, creates the demo learner
pnpm dev                      # http://localhost:3000
```

Sign in with **demo@skillup.dev / skillup-demo**, or create your own account.

Without `ANTHROPIC_API_KEY`, Byte uses the hints and feedback written into each lesson. With a
key, Byte calls Claude Haiku 5.5 — but only for code exercises (hint level 3+ and "Explain my
error"), reuses cached answers for repeated mistakes, and stays within daily budgets
(`TUTOR_DAILY_HINT_LIMIT`, `TUTOR_GLOBAL_DAILY_AI_LIMIT`). See `docs/adr/0003-ai-tutor-cost-policy.md`.

## Everyday commands

| Command | What it does |
|---|---|
| `pnpm dev` | Run the web app with hot reload |
| `pnpm verify` | Lint + typecheck + architecture rules + unit tests (run before pushing) |
| `pnpm test` / `pnpm test:watch` | Unit tests (domain, use cases, curriculum content) |
| `pnpm test:coverage` | Unit tests with the 90% domain/application coverage gate |
| `pnpm test:integration` | Repository tests against Postgres (uses a separate `skillup_test` DB) |
| `pnpm test:e2e` | Playwright end-to-end test of the full learning loop |
| `pnpm check:arch` | Enforce DDD layer and context boundaries |
| `pnpm db:generate` | Create a migration after changing a `schema.ts` |
| `pnpm db:migrate` / `pnpm db:studio` | Apply migrations / browse the database |
| `pnpm build` | Production build (Next.js standalone output) |

## Repository layout

```
apps/web/                 Next.js app (UI, server actions, API routes)
  src/server/             Composition root, auth, session helpers, anti-corruption layers
packages/shared-kernel/   Result, AggregateRoot, domain events, event bus, Clock, LocalDay
packages/db/              Drizzle connection, migrations, env loading
packages/identity/        Bounded context: learner profile, onboarding, preferences
packages/learning/        Bounded context: curriculum, grading, lesson sessions, learning path
packages/gamification/    Bounded context: XP, levels, streaks, daily goal, achievements
packages/tutoring/        Bounded context: Byte the AI tutor (Claude + authored fallback)
content/tracks/           Lessons as YAML (content-as-code)
docs/                     Product plan, architecture, ADRs
```

## Adding a lesson

1. Create `content/tracks/<track>/lessons/<lesson-id>.yaml` (copy an existing lesson).
2. Add its id to the unit's `lessons` list in `track.yaml`.
3. Run `pnpm test` — the content tests validate the YAML and **execute your Python**: solutions
   must pass their tests, starters must fail, and predicted outputs must match real output.

Exercise types: `multiple_choice`, `predict_output`, `parsons` (order the lines) and `code`
(write code that passes `tests`, optionally with hidden `setup` helpers).

Give learners precise, free feedback on predictable mistakes:

```yaml
answer: 1
feedback:              # multiple choice: keyed by wrong option index
  0: "`echo` is a command for terminals, not Python."
common_mistakes:       # predict_output: likely wrong outputs
  - output: "Claude2026"
    feedback: "`print` puts a space between values separated by commas."
```

## Docker

`docker compose --profile app up --build` runs the production image next to Postgres (run
`pnpm db:migrate` first). Behind a TLS-inspecting proxy or antivirus, add its root certificate to
the image or the dependency install will fail.
