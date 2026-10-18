import { defineConfig } from "vitest/config";

/** Repository tests against a real Postgres (`pnpm db:up && pnpm db:migrate` first). */
export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.integration.test.ts"],
    environment: "node",
    fileParallelism: false,
  },
});
