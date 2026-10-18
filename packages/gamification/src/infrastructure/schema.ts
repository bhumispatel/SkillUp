import { date, integer, jsonb, pgSchema, primaryKey, text, timestamp, uniqueIndex, uuid } from "drizzle-orm/pg-core";

/** Gamification owns its own Postgres schema; no other context reads or writes these tables. */
export const gamificationSchema = pgSchema("gamification");

export const players = gamificationSchema.table("players", {
  learnerId: text("learner_id").primaryKey(),
  version: integer("version").notNull(),
  timeZone: text("time_zone").notNull(),
  dailyGoalMinutes: integer("daily_goal_minutes").notNull(),
  totalXp: integer("total_xp").notNull(),
  lessonsCompleted: integer("lessons_completed").notNull(),
  streakCurrent: integer("streak_current").notNull(),
  streakLongest: integer("streak_longest").notNull(),
  streakLastActiveDay: date("streak_last_active_day", { mode: "string" }),
  streakFreezes: integer("streak_freezes").notNull(),
  dailyDay: date("daily_day", { mode: "string" }),
  dailyXp: integer("daily_xp").notNull(),
  updatedAt: timestamp("updated_at", { withTimezone: true }).notNull().defaultNow(),
});

export const achievements = gamificationSchema.table(
  "achievements",
  {
    learnerId: text("learner_id").notNull(),
    code: text("code").notNull(),
    unlockedAt: timestamp("unlocked_at", { withTimezone: true }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.learnerId, t.code] })],
);

/** Append-only XP ledger. The unique index makes lesson rewards idempotent per session. */
export const xpLedger = gamificationSchema.table(
  "xp_ledger",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    learnerId: text("learner_id").notNull(),
    sessionId: text("session_id").notNull(),
    amount: integer("amount").notNull(),
    reward: jsonb("reward").notNull(),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull(),
  },
  (t) => [uniqueIndex("xp_ledger_learner_session_uq").on(t.learnerId, t.sessionId)],
);
