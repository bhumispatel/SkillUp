import { join } from "node:path";
import { migrate } from "drizzle-orm/postgres-js/migrator";
import { connectDatabase } from "./client";
import { findRepoRoot, loadRootEnv, requireEnv } from "./env";

/** Applies pending SQL migrations from packages/db/migrations. Safe to run repeatedly. */
async function main(): Promise<void> {
  loadRootEnv();
  const connection = connectDatabase(requireEnv("DATABASE_URL"), { maxConnections: 1 });
  try {
    await migrate(connection.db, {
      migrationsFolder: join(findRepoRoot(), "packages/db/migrations"),
    });
    console.log("✔ Database is up to date.");
  } finally {
    await connection.close();
  }
}

main().catch((error: unknown) => {
  console.error("✖ Migration failed:", error);
  process.exit(1);
});
