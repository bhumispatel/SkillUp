import { join } from "node:path";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import postgres from "postgres";
import { connectDatabase } from "./client";
import { findRepoRoot } from "./env";

/** Same server and credentials, different database: integration tests never touch dev data. */
export function toTestDatabaseUrl(url: string, name = "skillup_test"): string {
  const parsed = new URL(url);
  parsed.pathname = `/${name}`;
  return parsed.toString();
}

/** Creates the test database if needed and applies all migrations to it. */
export async function prepareTestDatabase(testUrl: string): Promise<void> {
  const name = new URL(testUrl).pathname.slice(1);
  if (!/^[a-z_][a-z0-9_]*$/.test(name)) throw new Error(`Unsafe test database name: ${name}`);

  const admin = postgres(toTestDatabaseUrl(testUrl, "postgres"), { max: 1, onnotice: () => {} });
  try {
    const existing = await admin`select 1 from pg_database where datname = ${name}`;
    if (existing.length === 0) await admin.unsafe(`create database ${name}`);
  } finally {
    await admin.end();
  }

  const connection = connectDatabase(testUrl, { maxConnections: 1 });
  try {
    await migrate(connection.db, { migrationsFolder: join(findRepoRoot(), "packages/db/migrations") });
  } finally {
    await connection.close();
  }
}
