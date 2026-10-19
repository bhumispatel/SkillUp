import { createHash } from "node:crypto";
import type { Database } from "@skillup/db";
import { and, count, eq, gte, sql } from "drizzle-orm";
import type { HintCache, HintLog } from "../application/ports";
import type { HintEvent } from "../domain/hint-event";
import { hintCache, hintEvents } from "./schema";

const hashKey = (key: string): string => createHash("sha256").update(key).digest("hex");

export class DrizzleHintCache implements HintCache {
  constructor(private readonly db: Database) {}

  async get(key: string): Promise<string | null> {
    const [row] = await this.db
      .update(hintCache)
      .set({ hits: sql`${hintCache.hits} + 1`, lastUsedAt: new Date() })
      .where(eq(hintCache.keyHash, hashKey(key)))
      .returning({ text: hintCache.text });
    return row?.text ?? null;
  }

  async put(key: string, text: string, model: string): Promise<void> {
    await this.db
      .insert(hintCache)
      .values({ keyHash: hashKey(key), model, text })
      .onConflictDoNothing();
  }
}

export class DrizzleHintLog implements HintLog {
  constructor(private readonly db: Database) {}

  async record(event: HintEvent): Promise<void> {
    await this.db.insert(hintEvents).values(event);
  }

  async countAiCalls(query: { since: Date; learnerId?: string }): Promise<number> {
    const conditions = [eq(hintEvents.source, "ai"), gte(hintEvents.createdAt, query.since)];
    if (query.learnerId) conditions.push(eq(hintEvents.learnerId, query.learnerId));
    const [row] = await this.db
      .select({ value: count() })
      .from(hintEvents)
      .where(and(...conditions));
    return row?.value ?? 0;
  }

  async rate(input: { hintId: string; learnerId: string; helpful: boolean }): Promise<boolean> {
    const updated = await this.db
      .update(hintEvents)
      .set({ helpful: input.helpful })
      .where(and(eq(hintEvents.id, input.hintId), eq(hintEvents.learnerId, input.learnerId)))
      .returning({ id: hintEvents.id });
    return updated.length > 0;
  }
}
