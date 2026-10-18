import type { Database } from "@skillup/db";
import { ConcurrencyError } from "@skillup/shared-kernel";
import { and, desc, eq } from "drizzle-orm";
import { LearnerProgress, type LessonCompletion } from "../domain/learner-progress";
import { LessonSession, type SessionStatus } from "../domain/lesson-session";
import type { LearnerProgressRepository, LessonSessionRepository } from "../domain/repositories";
import { lessonCompletions, lessonSessions, type SessionStateJson } from "./schema";

type SessionRow = typeof lessonSessions.$inferSelect;

const toSession = (row: SessionRow): LessonSession =>
  LessonSession.restore({
    id: row.id,
    learnerId: row.learnerId,
    lessonId: row.lessonId,
    status: row.status as SessionStatus,
    startedAt: row.startedAt,
    completedAt: row.completedAt,
    version: row.version,
    baseXp: row.state.baseXp,
    totalExercises: row.state.totalExercises,
    queue: row.state.queue,
    attempts: row.state.attempts.map((a) => ({ ...a, at: new Date(a.at) })),
    combo: row.state.combo,
    maxCombo: row.state.maxCombo,
    hintsUsed: row.state.hintsUsed,
  });

export class DrizzleLessonSessionRepository implements LessonSessionRepository {
  constructor(private readonly db: Database) {}

  async findById(id: string): Promise<LessonSession | null> {
    const [row] = await this.db.select().from(lessonSessions).where(eq(lessonSessions.id, id));
    return row ? toSession(row) : null;
  }

  async findInProgress(learnerId: string, lessonId: string): Promise<LessonSession | null> {
    const [row] = await this.db
      .select()
      .from(lessonSessions)
      .where(
        and(
          eq(lessonSessions.learnerId, learnerId),
          eq(lessonSessions.lessonId, lessonId),
          eq(lessonSessions.status, "in_progress"),
        ),
      )
      .orderBy(desc(lessonSessions.startedAt))
      .limit(1);
    return row ? toSession(row) : null;
  }

  async save(session: LessonSession): Promise<void> {
    const s = session.snapshot();
    const state: SessionStateJson = {
      baseXp: s.baseXp,
      totalExercises: s.totalExercises,
      queue: [...s.queue],
      attempts: s.attempts.map((a) => ({ ...a, at: a.at.toISOString() })),
      combo: s.combo,
      maxCombo: s.maxCombo,
      hintsUsed: { ...s.hintsUsed },
    };
    const values = { status: s.status, state, completedAt: s.completedAt, version: s.version + 1 };

    if (s.version === 0) {
      await this.db.insert(lessonSessions).values({
        id: s.id,
        learnerId: s.learnerId,
        lessonId: s.lessonId,
        startedAt: s.startedAt,
        ...values,
      });
      return;
    }
    const updated = await this.db
      .update(lessonSessions)
      .set(values)
      .where(and(eq(lessonSessions.id, s.id), eq(lessonSessions.version, s.version)))
      .returning({ id: lessonSessions.id });
    if (updated.length === 0) throw new ConcurrencyError("LessonSession", s.id);
  }
}

export class DrizzleLearnerProgressRepository implements LearnerProgressRepository {
  constructor(private readonly db: Database) {}

  async findByLearnerId(learnerId: string): Promise<LearnerProgress> {
    const rows = await this.db
      .select({
        lessonId: lessonCompletions.lessonId,
        firstCompletedAt: lessonCompletions.firstCompletedAt,
        timesCompleted: lessonCompletions.timesCompleted,
      })
      .from(lessonCompletions)
      .where(eq(lessonCompletions.learnerId, learnerId));
    return LearnerProgress.restore(learnerId, rows);
  }

  async saveCompletion(learnerId: string, completion: LessonCompletion): Promise<void> {
    await this.db
      .insert(lessonCompletions)
      .values({ learnerId, ...completion })
      .onConflictDoUpdate({
        target: [lessonCompletions.learnerId, lessonCompletions.lessonId],
        set: { timesCompleted: completion.timesCompleted },
      });
  }
}
