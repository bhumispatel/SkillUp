import type { Database } from "@skillup/db";
import { ConcurrencyError } from "@skillup/shared-kernel";
import { and, eq } from "drizzle-orm";
import type { AchievementCode } from "../domain/achievements";
import { type LessonReward, Player } from "../domain/player";
import type { PlayerRepository } from "../domain/player-repository";
import { achievements, players, xpLedger } from "./schema";

/** Postgres adapter for the Player aggregate. One transaction per save keeps state and ledger consistent. */
export class DrizzlePlayerRepository implements PlayerRepository {
  constructor(private readonly db: Database) {}

  async findByLearnerId(learnerId: string): Promise<Player | null> {
    const [row] = await this.db.select().from(players).where(eq(players.learnerId, learnerId));
    if (!row) return null;
    const unlocked = await this.db.select().from(achievements).where(eq(achievements.learnerId, learnerId));

    return Player.restore({
      learnerId: row.learnerId,
      version: row.version,
      settings: { timeZone: row.timeZone, dailyGoalMinutes: row.dailyGoalMinutes },
      totalXp: row.totalXp,
      lessonsCompleted: row.lessonsCompleted,
      streak: {
        current: row.streakCurrent,
        longest: row.streakLongest,
        lastActiveDay: row.streakLastActiveDay,
        freezes: row.streakFreezes,
      },
      daily: { day: row.dailyDay, xp: row.dailyXp },
      achievements: unlocked.map((a) => ({ code: a.code as AchievementCode, unlockedAt: a.unlockedAt })),
    });
  }

  async save(player: Player): Promise<void> {
    const s = player.snapshot();
    const rewards = player.pullPendingRewards();
    const values = {
      timeZone: s.settings.timeZone,
      dailyGoalMinutes: s.settings.dailyGoalMinutes,
      totalXp: s.totalXp,
      lessonsCompleted: s.lessonsCompleted,
      streakCurrent: s.streak.current,
      streakLongest: s.streak.longest,
      streakLastActiveDay: s.streak.lastActiveDay,
      streakFreezes: s.streak.freezes,
      dailyDay: s.daily.day,
      dailyXp: s.daily.xp,
      version: s.version + 1,
      updatedAt: new Date(),
    };

    await this.db.transaction(async (tx) => {
      if (s.version === 0) {
        await tx.insert(players).values({ learnerId: s.learnerId, ...values });
      } else {
        const updated = await tx
          .update(players)
          .set(values)
          .where(and(eq(players.learnerId, s.learnerId), eq(players.version, s.version)))
          .returning({ learnerId: players.learnerId });
        if (updated.length === 0) throw new ConcurrencyError("Player", s.learnerId);
      }

      if (s.achievements.length > 0) {
        await tx
          .insert(achievements)
          .values(s.achievements.map((a) => ({ learnerId: s.learnerId, code: a.code, unlockedAt: a.unlockedAt })))
          .onConflictDoNothing();
      }

      if (rewards.length > 0) {
        await tx.insert(xpLedger).values(
          rewards.map((r) => ({
            learnerId: r.learnerId,
            sessionId: r.sessionId,
            amount: r.xp.total,
            reward: r,
            createdAt: r.awardedAt,
          })),
        );
      }
    });
  }

  async findRewardBySession(learnerId: string, sessionId: string): Promise<LessonReward | null> {
    const [row] = await this.db
      .select({ reward: xpLedger.reward })
      .from(xpLedger)
      .where(and(eq(xpLedger.learnerId, learnerId), eq(xpLedger.sessionId, sessionId)));
    if (!row) return null;
    const stored = row.reward as LessonReward & { awardedAt: string };
    return { ...stored, awardedAt: new Date(stored.awardedAt) };
  }
}
