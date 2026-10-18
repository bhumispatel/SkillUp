# SkillUp architecture

SkillUp is a modular monolith: one deployable Next.js app, with the business logic split into
**bounded contexts** (Domain-Driven Design) that live in their own packages and can be extracted
into services later without rewrites.

## Bounded contexts

| Context | Package | Owns | Key aggregates / concepts |
|---|---|---|---|
| **Identity** | `@skillup/identity` | Learner profile, onboarding, preferences, 13+ age rule | `Learner`, `Persona`, `DailyGoalMinutes`, `GamificationMode` |
| **Learning** | `@skillup/learning` | Curriculum (YAML), grading, lesson sessions, progress, learning path | `Catalog`, `Exercise`, `LessonSession`, `LearnerProgress` |
| **Gamification** | `@skillup/gamification` | XP ledger, levels, streaks + freezes, daily goal, achievements | `Player`, `Streak`, `DailyProgress`, `XpPolicy`, `Level` |
| **Tutoring** | `@skillup/tutoring` | "Byte" AI tutor: hint ladder, Claude adapter, authored fallback, rate limit | `HintRequest`, `HintLevel`, `GiveHint` |

Supporting packages: `@skillup/shared-kernel` (Result, AggregateRoot, domain events, Clock,
LocalDay) and `@skillup/db` (Drizzle connection, migrations, env loading).

Credentials and sessions are handled by **Better Auth**; the `Learner` aggregate shares the auth
user's id. Each context owns a separate Postgres schema (`identity`, `learning`, `gamification`).

## Layers inside a context (hexagonal)

```
packages/<context>/src/
├─ domain/          Entities, value objects, aggregates, domain events, repository ports.
│                   Pure TypeScript — no framework, no database, no I/O.
├─ application/     Use cases (one class per command/query) that orchestrate the domain
│                   through ports (repositories, Clock, EventBus, HintGenerator…).
└─ infrastructure/  Adapters: Drizzle repositories, YAML catalog loader, Claude client,
                    in-memory fakes for tests. Exposed via "@skillup/<context>/infrastructure".
```

`apps/web/src/server/container.ts` is the **composition root**: the only place that picks
adapters, builds use cases and wires contexts together.

## How contexts talk to each other

Contexts never import each other. They integrate through **domain events** published on an
in-process event bus, and through **anti-corruption layers** in the composition root.

```
Identity ──identity.LearnerOnboarded──────────┐
         ──identity.LearnerPreferencesChanged─┴─▶ Gamification.SetUpPlayer (timezone, daily goal)

Learning ──learning.LessonCompleted──▶ Gamification.RewardLessonCompletion
                                          (XP → level → streak → daily goal → achievements)

Learning.RequestExerciseHint + Identity profile ──toHintRequest() (ACL)──▶ Tutoring.GiveHint
```

The bus awaits handlers, so a request sees the effects of its own events (the lesson-complete
screen can read the reward that was just granted). Handlers are idempotent (the XP ledger is
unique per session), so a future move to an outbox + queue is safe.

## Rules enforced by tooling

`pnpm check:arch` (dependency-cruiser) fails the build when:

- a `domain/` folder imports anything but itself and the shared kernel;
- an `application/` folder imports its own `infrastructure/`;
- a bounded context imports another context;
- the shared kernel depends on anything;
- UI code in `apps/web` imports infrastructure (only `apps/web/src/server/` may);
- there is a circular dependency.

## Consistency and concurrency

- Aggregates carry a `version`; repositories use optimistic concurrency and throw
  `ConcurrencyError` on stale writes.
- The XP ledger is append-only with a unique `(learner_id, session_id)` index: rewards are
  granted at most once per lesson session, even on retries.
- Streaks and daily goals use `LocalDay` in the learner's time zone.

## Testing strategy

| Level | Tool | What | Command |
|---|---|---|---|
| Unit | Vitest | Domain rules and use cases with in-memory adapters (≥90% coverage gate) | `pnpm test` |
| Content | Vitest + Python | Every authored solution passes its tests, starters fail, predicted outputs are real | `pnpm test` |
| Integration | Vitest + Postgres | Drizzle repositories against a real `skillup_test` database | `pnpm test:integration` |
| End-to-end | Playwright | Sign up → onboard → lesson with real Pyodide → rewards → dashboard | `pnpm test:e2e` |

## Known limitations (iteration 1)

- Code exercises are graded from the browser's test result (Pyodide). A server-side sandbox will
  verify submissions for graded projects in iteration 2.
- The AI hint rate limiter is in-memory (single instance). Move to Redis when scaling out.
- The event bus is in-process; switch to a transactional outbox before splitting services.
