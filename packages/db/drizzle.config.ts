import { defineConfig } from "drizzle-kit";
import { loadRootEnv } from "./src/env";

loadRootEnv();

/**
 * Each bounded context owns its tables (and Postgres schema) in its own infrastructure folder.
 * This config only gathers them to generate migrations.
 */
export default defineConfig({
  dialect: "postgresql",
  schema: [
    "../identity/src/infrastructure/schema.ts",
    "../learning/src/infrastructure/schema.ts",
    "../gamification/src/infrastructure/schema.ts",
    "../tutoring/src/infrastructure/schema.ts",
  ],
  out: "./migrations",
  schemaFilter: ["public", "identity", "learning", "gamification", "tutoring"],
  dbCredentials: { url: process.env.DATABASE_URL ?? "" },
  strict: true,
  verbose: true,
});
