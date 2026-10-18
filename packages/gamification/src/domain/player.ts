import {
  AggregateRoot,
  createEvent,
  type DomainEvent,
  domainError,
  err,
  LocalDay,
  ok,
  type Result,
  validateTimeZone,
} from "@skillup/shared-kernel";
import {
  ACHIEVEMENTS,
  type AchievementCode,
  type AchievementDefinition,
  ALL_ACHIEVEMENT_CODES,
  newlyEarnedAchievements,
} from "./achievements";
import { DailyProgress, type DailyProgressSnapshot, dailyGoalXpForMinutes } from "./daily-goal";
import { type Level, levelForXp } from "./level";
import { Streak, type StreakChange, type StreakSnapshot } from "./streak";
import { calculateLessonXp, isPerfect, type LessonPerformance, type XpBreakdown } from "./xp-policy";

export interface PlayerSettings {
  readonly timeZone: string;
  readonly dailyGoalMinutes: number;
}

/** Everything the learner earned for one lesson. Persisted as an append-only ledger entry. */
export interface LessonReward {
  readonly learnerId: string;
  readonly sessionId: string;
  readonly lessonId: string;
  readonly awardedAt: Date;
  readonly xp: XpBreakdown;
  readonly totalXp: number;
  readonly level: Level;
  readonly leveledUp: boolean;
  readonly streak: {
    readonly current: number;
    readonly change: StreakChange;
    readonly freezesUsed: number;
    readonly freezeEarned: boolean;
  };
  readonly dailyGoal: {
    readonly xp: number;
    readonly targetXp: number;
    readonly met: boolean;
    readonly justMet: boolean;
  };
  readonly achievementsUnlocked: AchievementCode[];
}

export interface UnlockedAchievement {
  readonly code: AchievementCode;
  readonly unlockedAt: Date;
}

export interface PlayerSnapshot {
  readonly learnerId: string;
  /** Optimistic-concurrency version; 0 means never persisted. */
  readonly version: number;
  readonly settings: PlayerSettings;
  readonly totalXp: number;
  readonly lessonsCompleted: number;
  readonly streak: StreakSnapshot;
  readonly daily: DailyProgressSnapshot;
  readonly achievements: readonly UnlockedAchievement[];
}

export interface PlayerStats {
  readonly totalXp: number;
  readonly level: Level;
  readonly lessonsCompleted: number;
  readonly streak: {
    readonly current: number;
    readonly longest: number;
    readonly freezes: number;
    readonly practicedToday: boolean;
    readonly atRisk: boolean;
  };
  readonly dailyGoal: { readonly xp: number; readonly targetXp: number; readonly met: boolean };
  readonly achievements: ReadonlyArray<AchievementDefinition & { readonly unlockedAt: Date | null }>;
}

export type LessonRewarded = DomainEvent<"gamification.LessonRewarded", LessonReward>;
export type GamificationEvent = LessonRewarded;

/**
 * Aggregate root for a learner's game state: XP, level, streak, daily goal and achievements.
 * All reward rules run here so they stay consistent with each other.
 */
export class Player extends AggregateRoot<GamificationEvent> {
  #pendingRewards: LessonReward[] = [];

  private constructor(
    readonly learnerId: string,
    readonly version: number,
    private settings: PlayerSettings,
    private totalXp: number,
    private lessonsCompleted: number,
    private streak: Streak,
    private daily: DailyProgress,
    private readonly achievements: Map<AchievementCode, Date>,
  ) {
    super();
  }

  static create(learnerId: string, settings: PlayerSettings): Result<Player> {
    const valid = validateSettings(settings);
    if (!valid.ok) return valid;
    return ok(new Player(learnerId, 0, settings, 0, 0, Streak.start(), DailyProgress.empty(), new Map()));
  }

  static restore(snapshot: PlayerSnapshot): Player {
    return new Player(
      snapshot.learnerId,
      snapshot.version,
      snapshot.settings,
      snapshot.totalXp,
      snapshot.lessonsCompleted,
      Streak.restore(snapshot.streak),
      DailyProgress.restore(snapshot.daily),
      new Map(snapshot.achievements.map((a) => [a.code, a.unlockedAt])),
    );
  }

  changeSettings(settings: PlayerSettings): Result<void> {
    const valid = validateSettings(settings);
    if (!valid.ok) return valid;
    this.settings = settings;
    return ok(undefined);
  }

  rewardLesson(input: {
    readonly sessionId: string;
    readonly lessonId: string;
    readonly performance: LessonPerformance;
    readonly completedAt: Date;
  }): LessonReward {
    const today = this.#today(input.completedAt);
    const targetXp = this.#dailyGoalXp();
    const levelBefore = levelForXp(this.totalXp);

    const xp = calculateLessonXp(input.performance);
    this.totalXp += xp.total;
    this.lessonsCompleted += 1;

    const streakUpdate = this.streak.recordActivity(today);
    this.streak = streakUpdate.streak;

    const dailyUpdate = this.daily.add(today, xp.total, targetXp);
    this.daily = dailyUpdate.progress;
    const dailyXp = this.daily.xpOn(today);

    const level = levelForXp(this.totalXp);
    const achievementsUnlocked = newlyEarnedAchievements(
      {
        lessonsCompleted: this.lessonsCompleted,
        perfectLesson: isPerfect(input.performance),
        maxCombo: input.performance.maxCombo,
        dailyGoalMet: dailyXp >= targetXp,
        streak: this.streak.current,
        levelNumber: level.number,
      },
      new Set(this.achievements.keys()),
    );
    for (const code of achievementsUnlocked) this.achievements.set(code, input.completedAt);

    const reward: LessonReward = {
      learnerId: this.learnerId,
      sessionId: input.sessionId,
      lessonId: input.lessonId,
      awardedAt: input.completedAt,
      xp,
      totalXp: this.totalXp,
      level,
      leveledUp: level.number > levelBefore.number,
      streak: {
        current: this.streak.current,
        change: streakUpdate.change,
        freezesUsed: streakUpdate.freezesUsed,
        freezeEarned: streakUpdate.freezeEarned,
      },
      dailyGoal: { xp: dailyXp, targetXp, met: dailyXp >= targetXp, justMet: dailyUpdate.justMetGoal },
      achievementsUnlocked,
    };
    this.#pendingRewards.push(reward);
    this.record(createEvent("gamification.LessonRewarded", reward, input.completedAt));
    return reward;
  }

  stats(now: Date): PlayerStats {
    const today = this.#today(now);
    const dailyXp = this.daily.xpOn(today);
    const targetXp = this.#dailyGoalXp();
    return {
      totalXp: this.totalXp,
      level: levelForXp(this.totalXp),
      lessonsCompleted: this.lessonsCompleted,
      streak: {
        current: this.streak.currentAsOf(today),
        longest: this.streak.longest,
        freezes: this.streak.freezes,
        practicedToday: this.streak.lastActiveDay?.equals(today) ?? false,
        atRisk: this.streak.isAtRisk(today),
      },
      dailyGoal: { xp: dailyXp, targetXp, met: dailyXp >= targetXp },
      achievements: ALL_ACHIEVEMENT_CODES.map((code) => ({
        ...ACHIEVEMENTS[code],
        unlockedAt: this.achievements.get(code) ?? null,
      })),
    };
  }

  /** Rewards created since the last save; the repository appends them to the XP ledger. */
  pullPendingRewards(): LessonReward[] {
    const rewards = this.#pendingRewards;
    this.#pendingRewards = [];
    return rewards;
  }

  snapshot(): PlayerSnapshot {
    return {
      learnerId: this.learnerId,
      version: this.version,
      settings: this.settings,
      totalXp: this.totalXp,
      lessonsCompleted: this.lessonsCompleted,
      streak: this.streak.snapshot(),
      daily: this.daily.snapshot(),
      achievements: [...this.achievements].map(([code, unlockedAt]) => ({ code, unlockedAt })),
    };
  }

  #today(instant: Date): LocalDay {
    return LocalDay.of(instant, this.settings.timeZone);
  }

  #dailyGoalXp(): number {
    return dailyGoalXpForMinutes(this.settings.dailyGoalMinutes);
  }
}

function validateSettings(settings: PlayerSettings): Result<void> {
  const tz = validateTimeZone(settings.timeZone);
  if (!tz.ok) return tz;
  if (!Number.isInteger(settings.dailyGoalMinutes) || settings.dailyGoalMinutes <= 0) {
    return err(domainError("invalid_daily_goal", "Daily goal must be a positive number of minutes."));
  }
  return ok(undefined);
}
