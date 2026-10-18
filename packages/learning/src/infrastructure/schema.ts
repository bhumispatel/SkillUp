import { index, integer, jsonb, pgSchema, primaryKey, text, timestamp } from "drizzle-orm/pg-core";

/** Learning's own Postgres schema. */
export const learningSchema = pgSchema("learning");

/** Serialized LessonSession state that is only ever read back whole. */
export interface SessionStateJson {
  baseXp: number;
  totalExercises: number;
  queue: string[];
  attempts: Array<{ exerciseId: string; correct: boolean; at: string }>;
  combo: number;
  maxCombo: number;
  hintsUsed: Record<string, number>;
}

export const lessonSessions = learningSchema.table(
  "lesson_sessions",
  {
    id: text("id").primaryKey(),
    learnerId: text("learner_id").notNull(),
    lessonId: text("lesson_id").notNull(),
    status: text("status").notNull(),
    state: jsonb("state").$type<SessionStateJson>().notNull(),
    startedAt: timestamp("started_at", { withTimezone: true }).notNull(),
    completedAt: timestamp("completed_at", { withTimezone: true }),
    version: integer("version").notNull(),
  },
  (t) => [index("lesson_sessions_learner_lesson_status_idx").on(t.learnerId, t.lessonId, t.status)],
);

export const lessonCompletions = learningSchema.table(
  "lesson_completions",
  {
    learnerId: text("learner_id").notNull(),
    lessonId: text("lesson_id").notNull(),
    firstCompletedAt: timestamp("first_completed_at", { withTimezone: true }).notNull(),
    timesCompleted: integer("times_completed").notNull(),
  },
  (t) => [primaryKey({ columns: [t.learnerId, t.lessonId] })],
);
