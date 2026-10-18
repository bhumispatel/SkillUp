import { existsSync } from "node:fs";
import { defineConfig } from "vitest/config";

/**
 * Repository tests against a real Postgres (`pnpm db:up` first). They run in a separate
 * `skillup_test` database that is created and migrated automatically, never the dev database.
 */
if (existsSync(".env")) process.loadEnvFile(".env");
const baseUrl = process.env.DATABASE_URL ?? "postgres://skillup:skillup@localhost:5432/skillup";
const testUrl = new URL(baseUrl);
testUrl.pathname = "/skillup_test";
process.env.DATABASE_URL = testUrl.toString();

export default defineConfig({
  test: {
    include: ["packages/*/src/**/*.integration.test.ts"],
    environment: "node",
    fileParallelism: false,
    globalSetup: ["packages/db/src/integration-global-setup.ts"],
    env: { DATABASE_URL: testUrl.toString() },
  },
});
