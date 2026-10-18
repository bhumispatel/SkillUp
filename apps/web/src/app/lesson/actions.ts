"use server";

import { ACHIEVEMENTS, type AchievementDefinition, type LessonReward } from "@skillup/gamification";
import type { AnswerResultView } from "@skillup/learning";
import { z } from "zod";
import { getContainer } from "@/server/container";
import { getCurrentUser } from "@/server/session";

export interface RewardView extends Omit<LessonReward, "achievementsUnlocked" | "learnerId" | "awardedAt"> {
  readonly achievements: AchievementDefinition[];
}

export type SubmitAnswerResponse =
  | { readonly ok: true; readonly result: AnswerResultView; readonly reward: RewardView | null }
  | { readonly ok: false; readonly error: string };

const answerSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("multiple_choice"), choiceIndex: z.number().int().min(0) }),
  z.object({ type: z.literal("predict_output"), output: z.string().max(5_000) }),
  z.object({ type: z.literal("parsons"), order: z.array(z.string()).max(100) }),
  z.object({ type: z.literal("code"), code: z.string().max(20_000), testsPassed: z.boolean() }),
]);

const submitSchema = z.object({
  sessionId: z.string().min(1),
  exerciseId: z.string().min(1),
  answer: answerSchema,
});

/** Checks an answer; when it completes the lesson, also returns the rewards granted. */
export async function submitAnswer(input: unknown): Promise<SubmitAnswerResponse> {
  const user = await getCurrentUser();
  if (!user) return { ok: false, error: "Your session expired. Please sign in again." };
  const parsed = submitSchema.safeParse(input);
  if (!parsed.success) return { ok: false, error: "Invalid answer." };

  const { learning, gamification } = getContainer();
  const result = await learning.submitAnswer.execute({ learnerId: user.id, ...parsed.data });
  if (!result.ok) return { ok: false, error: result.error.message };

  let reward: RewardView | null = null;
  if (result.value.lessonCompleted) {
    const granted = await gamification.getLessonReward.execute({
      learnerId: user.id,
      sessionId: parsed.data.sessionId,
    });
    if (granted) {
      const { achievementsUnlocked, learnerId: _learnerId, awardedAt: _awardedAt, ...rest } = granted;
      reward = { ...rest, achievements: achievementsUnlocked.map((code) => ACHIEVEMENTS[code]) };
    }
  }
  return { ok: true, result: result.value, reward };
}
