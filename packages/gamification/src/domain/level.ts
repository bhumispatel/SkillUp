/**
 * Levels are themed as a growing language model: every learner starts as a tiny 1M-parameter
 * model and grows towards 1T parameters as they earn XP.
 */
const LEVEL_TABLE: ReadonlyArray<{ readonly minXp: number; readonly params: string }> = [
  { minXp: 0, params: "1M" },
  { minXp: 60, params: "10M" },
  { minXp: 150, params: "100M" },
  { minXp: 300, params: "350M" },
  { minXp: 500, params: "1B" },
  { minXp: 800, params: "3B" },
  { minXp: 1200, params: "7B" },
  { minXp: 1700, params: "13B" },
  { minXp: 2300, params: "34B" },
  { minXp: 3000, params: "70B" },
  { minXp: 4000, params: "175B" },
  { minXp: 5500, params: "405B" },
  { minXp: 7500, params: "1T" },
];

export interface Level {
  /** 1-based level number. */
  readonly number: number;
  /** Model size label, e.g. "7B". */
  readonly params: string;
  readonly minXp: number;
  /** XP needed for the next level, or null at max level. */
  readonly nextLevelXp: number | null;
  /** Progress towards the next level, 0..1 (1 at max level). */
  readonly progress: number;
}

export function levelForXp(totalXp: number): Level {
  if (!Number.isInteger(totalXp) || totalXp < 0) {
    throw new Error(`XP must be a non-negative integer, got ${totalXp}`);
  }
  let index = 0;
  for (let i = 0; i < LEVEL_TABLE.length; i++) {
    if (totalXp >= (LEVEL_TABLE[i]?.minXp ?? Number.POSITIVE_INFINITY)) index = i;
  }
  const current = LEVEL_TABLE[index] ?? { minXp: 0, params: "1M" };
  const next = LEVEL_TABLE[index + 1];
  return {
    number: index + 1,
    params: current.params,
    minXp: current.minXp,
    nextLevelXp: next?.minXp ?? null,
    progress: next ? (totalXp - current.minXp) / (next.minXp - current.minXp) : 1,
  };
}

export const MAX_LEVEL = LEVEL_TABLE.length;
