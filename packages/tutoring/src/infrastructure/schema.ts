import { boolean, index, integer, pgSchema, text, timestamp } from "drizzle-orm/pg-core";

/** Tutoring's own Postgres schema. */
export const tutoringSchema = pgSchema("tutoring");

/** Reusable AI answers, keyed by a hash of the situation (see helpCacheKey). */
export const hintCache = tutoringSchema.table("hint_cache", {
  keyHash: text("key_hash").primaryKey(),
  model: text("model").notNull(),
  text: text("text").notNull(),
  hits: integer("hits").notNull().default(0),
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  lastUsedAt: timestamp("last_used_at", { withTimezone: true }).notNull().defaultNow(),
});

/** Every help request: source, tokens and latency (cost tracking, budgets) and the learner's rating. */
export const hintEvents = tutoringSchema.table(
  "hint_events",
  {
    id: text("id").primaryKey(),
    learnerId: text("learner_id").notNull(),
    sessionId: text("session_id").notNull(),
    exerciseId: text("exercise_id").notNull(),
    kind: text("kind").notNull(),
    level: integer("level").notNull(),
    source: text("source").notNull(),
    reason: text("reason"),
    model: text("model"),
    inputTokens: integer("input_tokens"),
    outputTokens: integer("output_tokens"),
    latencyMs: integer("latency_ms"),
    helpful: boolean("helpful"),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [
    index("hint_events_learner_created_idx").on(t.learnerId, t.createdAt),
    index("hint_events_source_created_idx").on(t.source, t.createdAt),
  ],
);
