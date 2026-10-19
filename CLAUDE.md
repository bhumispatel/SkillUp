# SkillUp — notes for Claude Code

Gamified learning platform for future AI engineers. Read these before changing code:

- `docs/TECHNICAL_OVERVIEW.md`: stack, services, database tables, routes, env vars, operations
- `docs/ARCHITECTURE.md`: DDD bounded contexts, layers, events, boundary rules
- `docs/adr/`: decisions (0003 = AI tutor cost policy)
- `docs/PRODUCT_PLAN.md`: product vision and roadmap

## Keep the docs current (required)

Every change that adds or changes a framework, service, database table, environment variable,
page, API endpoint, server action, domain event or operational command must update
`docs/TECHNICAL_OVERVIEW.md` **in the same commit**, following the checklist at the end of that
file, including a line in its Change history and the "Last updated" date. Significant design
decisions get a new ADR. `apps/web/src/server/technical-docs.test.ts` fails when env vars,
tables, pages or API routes are undocumented.

## Engineering rules

- Keep the DDD layering: `domain/` is pure TypeScript; `application/` talks to ports;
  adapters live in `infrastructure/`; only `apps/web/src/server/` wires adapters.
  Contexts never import each other (`pnpm check:arch` enforces this).
- Expected business failures return `Result`; exceptions are for bugs and infrastructure faults.
- Add tests with every feature (domain + use case; integration test for new repositories;
  Playwright for new learner journeys). Run `pnpm verify` before committing; run
  `pnpm test:integration` and `pnpm test:e2e` when touching persistence or UI flows.
- Schema change: edit the context's `schema.ts` → `pnpm db:generate` → review SQL → `pnpm db:migrate`.
- AI: follow ADR 0003. Authored content first; Claude (`claude-haiku-5-5`) only where it adds
  value, with caching, budgets and usage logging. Bump `PROMPT_VERSION` when the tutor prompt changes.
- Secrets live only in the root `.env` (git-ignored). Never use `NEXT_PUBLIC_` for secrets.

## Environment notes (Windows)

- Use PowerShell for node/pnpm; prefer `pnpm.cmd` if script execution is restricted.
- The dev server reads `.env` only at startup: restart `pnpm dev` after editing it.
- Write multi-line commit messages to a file and use `git commit -F <file>`.
