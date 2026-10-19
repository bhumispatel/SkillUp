# SkillUp — Technical overview

> **Living document.** Update it in the same change that adds a framework, service, database table,
> environment variable, API endpoint or page. `pnpm test` fails if environment variables, database
> tables or API routes are missing from this file (`apps/web/src/server/technical-docs.test.ts`).
>
> Last updated: 2026-10-19

| Document | What it covers |
|---|---|
| [`PRODUCT_PLAN.md`](PRODUCT_PLAN.md) | Vision, personas, features, roadmap |
| **`TECHNICAL_OVERVIEW.md`** (this file) | Stack, services, database, endpoints, configuration, operations |
| [`ARCHITECTURE.md`](ARCHITECTURE.md) | DDD design: bounded contexts, layers, events, boundary rules |
| [`adr/`](adr) | Architecture decision records (why we chose what we chose) |
| [`../README.md`](../README.md) | Quick start and everyday commands |

---

## 1. Tech stack

| Area | Technology | Version | Used for |
|---|---|---|---|
| Runtime | Node.js | 24 LTS | Server, scripts, tooling |
| Package manager | pnpm (workspaces) | 10.34 | Monorepo dependencies |
| Monorepo tasks | Turborepo | 2.11 | Cached `typecheck` / `build` across packages |
| Language | TypeScript (strict) | 6.0 | Everything |
| Web framework | Next.js (App Router, Turbopack) | 16.4 | Pages, server actions, API routes, `proxy.ts` |
| UI | React | 19.3 | Components |
| Styling | Tailwind CSS | 4.3 | Design tokens in `apps/web/src/app/globals.css` |
| Icons / effects | lucide-react, canvas-confetti | 1.59 / 1.9 | Icons, lesson-complete celebration |
| Font | Nunito via `next/font/google` | — | Downloaded at build time, self-hosted |
| Auth | Better Auth (self-hosted) | 1.7 | Email + password, sessions; users stored in our Postgres |
| Database | PostgreSQL | 17 (Docker image `postgres:17-alpine`) | All persistent data |
| ORM / migrations | Drizzle ORM + drizzle-kit, `postgres` driver | 0.45 / 0.31 / 3.4 | Typed queries, SQL migrations |
| Validation | Zod | 4.6 | Env vars, request bodies, lesson YAML |
| Content | YAML (`yaml`) | 2.9 | Lessons as code in `content/` |
| In-browser Python | Pyodide (CDN, module Web Worker) | 314.0.7 | Running learners' code exercises |
| AI | Anthropic SDK → Claude Haiku 5.5 (`claude-haiku-5-5`) | SDK 0.135 | Byte's hints and error explanations |
| Lint / format | Biome | 2.5 | Lint, format, import sorting |
| Architecture checks | dependency-cruiser | 18.6 | Enforces DDD layer / context boundaries |
| Unit / integration tests | Vitest | 5.0 | Domain, use cases, content, repositories |
| End-to-end tests | Playwright (Chromium) | 1.64 | Full learner journeys in a real browser |
| CI | GitHub Actions | — | `.github/workflows/ci.yml` |
| Container | Docker, Docker Compose | — | Local Postgres; optional production image (`Dockerfile`) |

## 2. Runtime services

### Local development

| Service | How it runs | Address | Started by | Notes |
|---|---|---|---|---|
| **Web app** (Next.js dev server) | Node.js process | http://localhost:3000 | `pnpm dev` | Reads the root `.env` **once at startup** — restart after editing `.env` |
| **Database** (PostgreSQL) | Docker container `skillup-db` | `localhost:5432`, db `skillup`, user `skillup` | `pnpm db:up` | Data lives in Docker volume `skillup-db-data`; survives restarts |
| **Test database** | Same container | db `skillup_test` | `pnpm test:integration` | Created and migrated automatically; never touches dev data |
| Python runtime | Pyodide inside the learner's browser | CDN `cdn.jsdelivr.net/pyodide/v314.0.7` | First code exercise | Learner code never runs on our server |
| Claude API | Anthropic cloud | `api.anthropic.com` | Called by the web server only | Only when `ANTHROPIC_API_KEY` is set |

```
Browser ──────► Next.js server :3000 ──────► Postgres :5432 (Docker: skillup-db)
  │  pages, server actions, /api/*      │
  └─ Python (Pyodide web worker)        └──────► Claude API (Haiku 5.5, code-exercise help only)
```

### Production (planned — see product plan)

| Concern | Plan |
|---|---|
| Web app | Vercel (Next.js) — or the `Dockerfile` standalone image on any container host |
| Database | Managed Postgres (e.g. Neon) — run `pnpm db:migrate` on deploy |
| Secrets | Hosting provider's environment variables (never files in the repo) |
| Not yet needed | Redis, background jobs, server code sandbox (iteration 2) |

## 3. Architecture in one page

A **modular monolith** organised by DDD bounded contexts (details in [`ARCHITECTURE.md`](ARCHITECTURE.md)):

| Context | Package | Responsibility |
|---|---|---|
| Identity | `@skillup/identity` | Learner profile, onboarding, preferences, 13+ rule |
| Learning | `@skillup/learning` | Curriculum (YAML), grading + wrong-answer feedback, lesson sessions, progress, learning path |
| Gamification | `@skillup/gamification` | XP ledger, levels, streaks + freezes, daily goal, achievements |
| Tutoring | `@skillup/tutoring` | Byte: hint ladder, "explain my error", AI cost policy, answer cache, budgets, hint log |
| Shared kernel | `@skillup/shared-kernel` | `Result`, `AggregateRoot`, domain events, event bus, `Clock`, `LocalDay` |
| Database | `@skillup/db` | Drizzle connection, migrations, env loading, test database setup |
| Web app | `@skillup/web` (`apps/web`) | Next.js UI; `src/server/container.ts` is the composition root |

Each context has `domain/` (pure TypeScript) → `application/` (use cases + ports) → `infrastructure/`
(adapters). Contexts never import each other; they integrate through domain events wired in the
composition root:

| Event | Published by | Handled by |
|---|---|---|
| `identity.LearnerOnboarded` | Identity | Gamification `SetUpPlayer` |
| `identity.LearnerPreferencesChanged` | Identity | Gamification `SetUpPlayer` |
| `learning.LessonCompleted` | Learning | Gamification `RewardLessonCompletion` |
| `gamification.LessonRewarded` | Gamification | (none yet — for notifications, leagues) |

## 4. Database

One Postgres database; **each bounded context owns its own schema**. Schema files live in each
context's `src/infrastructure/schema.ts`; migrations are generated into `packages/db/migrations/`.

| Schema.table | Owner | Purpose | Key details |
|---|---|---|---|
| `public.user` | Identity (Better Auth) | Accounts | Email unique; id is shared with `identity.learners.id` |
| `public.session` | Identity (Better Auth) | Login sessions | Token unique; cascades on user delete |
| `public.account` | Identity (Better Auth) | Credentials / providers | Hashed password for email login |
| `public.verification` | Identity (Better Auth) | Verification tokens | For future email verification |
| `identity.learners` | Identity | Learner profile | Persona, goal, birth year, daily goal minutes, game mode, time zone |
| `learning.lesson_sessions` | Learning | One play-through of a lesson | Queue, attempts, combo, hints used in `state` JSONB; `version` for optimistic locking |
| `learning.lesson_completions` | Learning | Lessons completed per learner | PK (learner, lesson); drives unlocking |
| `gamification.players` | Gamification | XP, level, streak, daily progress | `version` for optimistic locking |
| `gamification.achievements` | Gamification | Unlocked achievements | PK (learner, code) |
| `gamification.xp_ledger` | Gamification | Append-only rewards | Unique (learner, session) → a lesson is rewarded at most once |
| `tutoring.hint_events` | Tutoring | Every help request | Source (`authored`/`cache`/`ai`), reason, model, tokens, latency, 👍/👎 |
| `tutoring.hint_cache` | Tutoring | Reusable AI answers | Keyed by SHA-256 of the situation; hit counter |

**Changing the schema:** edit the context's `schema.ts` → `pnpm db:generate` → review the SQL in
`packages/db/migrations/` → `pnpm db:migrate` → add the table to this section.

Useful queries:

```sql
-- AI usage today
select source, reason, count(*), sum(input_tokens) as input, sum(output_tokens) as output
from tutoring.hint_events where created_at >= current_date group by 1, 2 order by 3 desc;
```

## 5. Web routes

### Pages

| Path | Access | Purpose |
|---|---|---|
| `/` | Public (signed-in users → `/learn`) | Landing page |
| `/sign-up`, `/sign-in` | Public | Email + password auth |
| `/onboarding` | Signed in, not onboarded | 4-step profile setup |
| `/learn` | Onboarded learner | Dashboard: learning path, stats, daily goal, achievements |
| `/lesson/[lessonId]` | Onboarded learner, lesson unlocked | Lesson player |
| `/settings` | Onboarded learner | Preferences, sign out |

`src/proxy.ts` redirects visitors without a session cookie away from protected pages (an optimistic
check); every page re-checks the session on the server.

### API endpoints

| Method & path | Auth | Purpose |
|---|---|---|
| `GET/POST /api/auth/[...all]` | — | Better Auth (sign-up, sign-in, sign-out, session) |
| `POST /api/hints` | Learner | Byte's help, streamed as text. Body: `kind` (`hint` \| `explain_error`), `sessionId`, `exerciseId`, `attempt?`, `errorOutput?`. Headers: `X-Hint-Id`, `X-Hint-Level`, `X-Hint-Max-Level`, `X-Hint-Source`, `X-Hint-Has-More` |
| `POST /api/hints/[hintId]/rating` | Learner (own hints only) | 👍/👎 — body `{ "helpful": boolean }` → 204 |

### Server actions

| Action | File | Purpose |
|---|---|---|
| `completeOnboarding` | `app/onboarding/actions.ts` | Create the learner profile |
| `saveSettings` | `app/(app)/settings/actions.ts` | Update preferences |
| `submitAnswer` | `app/lesson/actions.ts` | Grade an answer; returns rewards when the lesson completes |

## 6. Configuration

All configuration comes from **one `.env` file at the repo root** (template: `.env.example`).
It is git-ignored; never commit it. Validated at startup by `apps/web/src/server/env.ts`.

| Variable | Required | Default | Used for |
|---|---|---|---|
| `NODE_ENV` | No | `development` | Caching of lesson content (cached in production) |
| `DATABASE_URL` | Yes | — | Postgres connection (web app, migrations, scripts) |
| `BETTER_AUTH_SECRET` | Yes (≥ 32 chars) | — | Signing sessions |
| `BETTER_AUTH_URL` | Yes | — | Public URL of the app (`http://localhost:3000` locally) |
| `ANTHROPIC_API_KEY` | No | — | Enables Claude for Byte; without it, lesson hints only |
| `TUTOR_MODEL` | No | `claude-haiku-5-5` | Model used by Byte |
| `TUTOR_DAILY_HINT_LIMIT` | No | `20` | AI calls per learner per UTC day |
| `TUTOR_GLOBAL_DAILY_AI_LIMIT` | No | `1000` | AI calls for everyone per UTC day (spend ceiling; `0` = AI off) |
| `CONTENT_DIR` | No | `<repo>/content` | Where lesson YAML is read from |

## 7. External services

| Service | When it's used | Cost / limits | Failure behaviour |
|---|---|---|---|
| **Anthropic Claude API** | Code exercises only: hint level 3+ and "Explain my error" (see [ADR 0003](adr/0003-ai-tutor-cost-policy.md)) | ≈ $0.0001 per answer on Haiku 5.5; capped by the two daily limits; cache hits free | Falls back to the lesson's hint; reason logged in `tutoring.hint_events` |
| **jsDelivr CDN (Pyodide)** | First time a learner opens a code exercise | Free | Code exercise shows "Python failed to load" |
| **Google Fonts** | At build / first dev compile (`next/font`) | Free | Build needs internet once |

Run `pnpm tutor:smoke` to check the Claude connection with two real requests (prints tokens and cost).

## 8. Quality gates

| Command | What it checks |
|---|---|
| `pnpm lint` | Biome lint + formatting |
| `pnpm typecheck` | TypeScript in every package |
| `pnpm check:arch` | DDD boundaries (dependency-cruiser) |
| `pnpm test` | Unit tests, curriculum content (runs the authored Python), and this document's sync test |
| `pnpm test:coverage` | Same, with a 90% coverage gate on `domain/` and `application/` |
| `pnpm test:integration` | Repositories against real Postgres (`skillup_test`) |
| `pnpm test:e2e` | Playwright browser tests of the learner journey |
| `pnpm verify` | lint + typecheck + check:arch + test — run before every commit |

CI (`.github/workflows/ci.yml`) runs all of the above on every push and pull request.

## 9. Local operations

| Task | Command |
|---|---|
| First-time setup | `pnpm install` → copy `.env.example` to `.env` → `pnpm setup` |
| Start / stop the app | `pnpm dev` / Ctrl + C |
| Start / stop the database | `pnpm db:up` / `pnpm db:down` (data kept) |
| Apply migrations | `pnpm db:migrate` |
| Browse data | `pnpm db:studio` |
| Demo learner | `pnpm seed` → `demo@skillup.dev` / `skillup-demo` (**local only**) |
| Reset all local data | `docker compose down -v` then `pnpm setup` (**deletes everything**) |
| Check the AI tutor | `pnpm tutor:smoke` |

Windows notes: if PowerShell blocks `pnpm`, use `pnpm.cmd` or run
`Set-ExecutionPolicy -Scope CurrentUser RemoteSigned`.

## 10. Security notes

- Secrets only in `.env` (git-ignored: every `.env*` except `.env.example`) or the host's env settings.
- Only server code reads secrets; never prefix a secret with `NEXT_PUBLIC_` (that ships it to browsers).
- Passwords are hashed by Better Auth; sessions are httpOnly cookies.
- Learners must be 13+ (youngest possible age from birth year); age band only tunes Byte's tone today.
- Claude receives no names, emails or ids: `metadata.user_id` is a one-way hash; learner text is
  marked untrusted in the prompt and truncated.
- Learner code runs in their own browser sandbox (Pyodide), never on the server.

## 11. Known limitations / tech debt

| Item | Impact | Plan |
|---|---|---|
| Code answers graded from the browser's test result | A learner could fake a pass | Server-side sandbox (iteration 2), required before leagues/certificates |
| In-process event bus | Events lost if a handler crashes mid-way (handlers are idempotent) | Transactional outbox before splitting services |
| Docker image build blocked by TLS interception on the dev machine | Can't build the image locally | Add the proxy's root CA to the image, or build in CI |
| Haiku 5.5 hint quality not yet measured | Unknown quality at scale | Use 👍/👎 data and a small eval before scaling |

## 12. Change history

| Date | Change |
|---|---|
| 2026-10-18 | Iteration 1: monorepo, 4 bounded contexts, web app, Postgres, Better Auth, Pyodide, Claude tutor |
| 2026-10-18 | AI cost policy: authored feedback first, Claude Haiku 5.5 for code exercises only, cache, budgets, `tutoring` schema |
| 2026-10-19 | Hint count shown per exercise; `pnpm tutor:smoke`; this technical overview |

## Keeping this document current

When a change does any of the following, update the matching section **in the same commit**:

- [ ] Adds or upgrades a framework/library → §1
- [ ] Adds a service, port or external dependency → §2, §7
- [ ] Adds a bounded context or domain event → §3 (and `ARCHITECTURE.md`)
- [ ] Adds or changes a database table → §4 (the sync test enforces this)
- [ ] Adds a page, API endpoint or server action → §5 (the sync test enforces API routes)
- [ ] Adds an environment variable → §6 and `.env.example` (the sync test enforces this)
- [ ] Adds an operational command → §9 and `README.md`
- [ ] Makes a significant design decision → new ADR in `adr/`
- [ ] Always → a line in §12 Change history and the "Last updated" date
