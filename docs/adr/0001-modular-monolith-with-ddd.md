# ADR 0001 — Modular monolith with DDD bounded contexts

- Status: accepted
- Date: 2026-10-18

## Context

SkillUp is pre-product-market-fit with a small team. We need to iterate fast on gamification and
content, but the domain (learning, rewards, tutoring, later social/career/classrooms) will grow
and must stay manageable.

## Decision

Build one deployable Next.js app backed by framework-free TypeScript packages, one per bounded
context (identity, learning, gamification, tutoring), each with domain/application/infrastructure
layers. Contexts integrate only through domain events and anti-corruption layers in a single
composition root. Boundaries are enforced by dependency-cruiser in CI.

## Consequences

- ✅ One repo, one deploy, one database — fast to develop and cheap to run.
- ✅ Business rules are unit-testable without a database or browser.
- ✅ Any context can be extracted into a service later by swapping the in-process event bus for
  an outbox/queue.
- ⚠️ More files and indirection than a "pages call the database" app; new contributors must learn
  the layering (see `docs/ARCHITECTURE.md`).
