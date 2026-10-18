import { drizzle, type PostgresJsDatabase } from "drizzle-orm/postgres-js";
import postgres from "postgres";

/** The Drizzle database handle that every context's repositories receive. */
export type Database = PostgresJsDatabase;

export interface DatabaseConnection {
  readonly db: Database;
  close(): Promise<void>;
}

export function connectDatabase(url: string, options: { maxConnections?: number } = {}): DatabaseConnection {
  const client = postgres(url, { max: options.maxConnections ?? 10, onnotice: () => {} });
  return { db: drizzle(client), close: () => client.end() };
}
