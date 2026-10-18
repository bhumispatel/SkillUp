import { LocalDay } from "@skillup/shared-kernel";

/** Learners pick a daily time budget; the goal is expressed in XP (≈4 XP per minute). */
export const XP_PER_MINUTE = 4;

export const dailyGoalXpForMinutes = (minutes: number): number => {
  if (!Number.isInteger(minutes) || minutes <= 0) {
    throw new Error(`Daily goal minutes must be a positive integer, got ${minutes}`);
  }
  return minutes * XP_PER_MINUTE;
};

export interface DailyProgressSnapshot {
  readonly day: string | null;
  readonly xp: number;
}

export interface DailyProgressUpdate {
  readonly progress: DailyProgress;
  readonly justMetGoal: boolean;
}

/** XP earned on the learner's current local day. Resets automatically on a new day. */
export class DailyProgress {
  private constructor(
    readonly day: LocalDay | null,
    readonly xp: number,
  ) {}

  static empty(): DailyProgress {
    return new DailyProgress(null, 0);
  }

  static restore(snapshot: DailyProgressSnapshot): DailyProgress {
    return new DailyProgress(snapshot.day ? LocalDay.parse(snapshot.day) : null, snapshot.xp);
  }

  xpOn(today: LocalDay): number {
    return this.day?.equals(today) ? this.xp : 0;
  }

  add(today: LocalDay, xp: number, goalXp: number): DailyProgressUpdate {
    const before = this.xpOn(today);
    const after = before + xp;
    return {
      progress: new DailyProgress(today, after),
      justMetGoal: before < goalXp && after >= goalXp,
    };
  }

  snapshot(): DailyProgressSnapshot {
    return { day: this.day?.value ?? null, xp: this.xp };
  }
}
