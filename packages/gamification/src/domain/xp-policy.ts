/** How the learner performed in one completed lesson, as reported by the Learning context. */
export interface LessonPerformance {
  readonly baseXp: number;
  readonly totalExercises: number;
  readonly firstTryCorrect: number;
  readonly maxCombo: number;
  readonly hintsUsed: number;
}

export interface XpBreakdown {
  readonly base: number;
  readonly perfectBonus: number;
  readonly comboBonus: number;
  readonly total: number;
}

export const PERFECT_LESSON_BONUS = 5;
export const COMBO_BONUS = 3;
export const COMBO_BONUS_THRESHOLD = 5;

/** A lesson is perfect when every exercise was answered correctly on the first try. */
export const isPerfect = (p: LessonPerformance): boolean =>
  p.totalExercises > 0 && p.firstTryCorrect === p.totalExercises;

/**
 * XP rules. Mistakes and hints are never penalised (learning should feel safe);
 * accuracy and momentum earn bonuses instead.
 */
export function calculateLessonXp(performance: LessonPerformance): XpBreakdown {
  if (performance.baseXp < 0 || performance.firstTryCorrect > performance.totalExercises) {
    throw new Error("Invalid lesson performance");
  }
  const base = performance.baseXp;
  const perfectBonus = isPerfect(performance) ? PERFECT_LESSON_BONUS : 0;
  const comboBonus = performance.maxCombo >= COMBO_BONUS_THRESHOLD ? COMBO_BONUS : 0;
  return { base, perfectBonus, comboBonus, total: base + perfectBonus + comboBonus };
}
