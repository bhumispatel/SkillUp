# ADR 0002 — Technology choices for iteration 1

- Status: accepted
- Date: 2026-10-18

| Area | Choice | Why | Alternatives considered |
|---|---|---|---|
| Monorepo | pnpm workspaces + Turborepo | Fast installs, strict deps, task caching | Nx (heavier), npm workspaces |
| Web | Next.js 16 (App Router), React 19, Tailwind 4 | Server components + server actions keep secrets server-side; best Vercel fit | Remix, SvelteKit |
| Database | Postgres 17 + Drizzle ORM | SQL-first, typed, per-context schemas, simple migrations | Prisma (heavier runtime) |
| Auth | Better Auth (self-hosted) | Users stay in our DB, works offline locally, no vendor lock-in; teen/parental flows can be added | Clerk (hosted, needs keys) |
| Content | YAML files + Zod, content-as-code | Reviewed in PRs, versioned, validated and executed in tests | Headless CMS (later) |
| Code runner | Pyodide in a module Web Worker | Real Python, zero server cost, works offline after first load | Server sandbox (iteration 2, for projects) |
| AI tutor | Claude API (`claude-opus-5-5`, low effort, server-side fallback) | Strong pedagogy and safety; streaming; authored-hint fallback keeps it working without a key | Bedrock/Vertex (see product plan) |
| Lint/format | Biome | One fast tool for lint + format + import sorting | ESLint + Prettier |
| Tests | Vitest, Playwright | Fast unit tests; real-browser e2e including Pyodide | Jest, Cypress |
| Architecture checks | dependency-cruiser | Enforces DDD/hexagonal boundaries in CI | Convention only |
| Local DB | Docker Compose Postgres | Same engine as production | PGlite (embedded) |
