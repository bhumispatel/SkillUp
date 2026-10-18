import { prepareTestDatabase } from "./test-database";

/** Vitest global setup for integration tests (see vitest.integration.config.ts). */
export default async function setup(): Promise<void> {
  const url = process.env.DATABASE_URL;
  if (!url) throw new Error("DATABASE_URL is not set. Copy .env.example to .env and run `pnpm db:up`.");
  await prepareTestDatabase(url);
}
