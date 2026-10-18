import { LocalDay } from "@skillup/shared-kernel";

export type StreakChange =
  /** First active day ever, or first day after a lost streak. */
  | "started"
  /** Practiced on the day after the last active day. */
  | "extended"
  /** Missed day(s) were covered by streak freezes. */
  | "kept_by_freeze"
  /** Already practiced today — nothing changes. */
  | "already_counted"
  /** Missed more days than freezes could cover — streak restarts at 1. */
  | "reset";

export interface StreakSnapshot {
  readonly current: number;
  readonly longest: number;
  readonly lastActiveDay: string | null;
  readonly freezes: number;
}

export interface StreakUpdate {
  readonly streak: Streak;
  readonly change: StreakChange;
  readonly freezesUsed: number;
  readonly freezeEarned: boolean;
}

/**
 * Consecutive days of practice, measured in the learner's local days.
 * Streak freezes automatically cover missed days; one is earned every 7 streak days.
 */
export class Streak {
  static readonly STARTING_FREEZES = 1;
  static readonly MAX_FREEZES = 2;
  static readonly FREEZE_EARNED_EVERY = 7;

  private constructor(
    readonly current: number,
    readonly longest: number,
    readonly lastActiveDay: LocalDay | null,
    readonly freezes: number,
  ) {}

  static start(): Streak {
    return new Streak(0, 0, null, Streak.STARTING_FREEZES);
  }

  static restore(snapshot: StreakSnapshot): Streak {
    return new Streak(
      snapshot.current,
      snapshot.longest,
      snapshot.lastActiveDay ? LocalDay.parse(snapshot.lastActiveDay) : null,
      snapshot.freezes,
    );
  }

  recordActivity(day: LocalDay): StreakUpdate {
    if (!this.lastActiveDay) {
      return this.#advanceTo(1, day, "started", 0);
    }
    const gap = this.lastActiveDay.daysUntil(day);
    // gap < 0 happens only if the learner moved time zones; treat it as the same day.
    if (gap <= 0) {
      return { streak: this, change: "already_counted", freezesUsed: 0, freezeEarned: false };
    }
    const missedDays = gap - 1;
    if (missedDays === 0) {
      return this.#advanceTo(this.current + 1, day, "extended", 0);
    }
    if (missedDays <= this.freezes) {
      return this.#advanceTo(this.current + 1, day, "kept_by_freeze", missedDays);
    }
    return this.#advanceTo(1, day, "reset", 0);
  }

  /** The streak as the learner should see it today: 0 if it can no longer be saved. */
  currentAsOf(today: LocalDay): number {
    if (!this.lastActiveDay) return 0;
    const missedDays = this.lastActiveDay.daysUntil(today) - 1;
    return missedDays <= this.freezes ? this.current : 0;
  }

  /** True when the learner has a live streak but has not practiced yet today. */
  isAtRisk(today: LocalDay): boolean {
    if (!this.lastActiveDay || this.currentAsOf(today) === 0) return false;
    return !this.lastActiveDay.equals(today);
  }

  snapshot(): StreakSnapshot {
    return {
      current: this.current,
      longest: this.longest,
      lastActiveDay: this.lastActiveDay?.value ?? null,
      freezes: this.freezes,
    };
  }

  #advanceTo(current: number, day: LocalDay, change: StreakChange, freezesUsed: number): StreakUpdate {
    let freezes = this.freezes - freezesUsed;
    const freezeEarned = current % Streak.FREEZE_EARNED_EVERY === 0 && freezes < Streak.MAX_FREEZES;
    if (freezeEarned) freezes += 1;
    return {
      streak: new Streak(current, Math.max(this.longest, current), day, freezes),
      change,
      freezesUsed,
      freezeEarned,
    };
  }
}
