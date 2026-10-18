"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getContainer } from "@/server/container";
import { requireUser } from "@/server/session";

export interface OnboardingState {
  readonly error: string | null;
}

const answersSchema = z.object({
  displayName: z.string(),
  persona: z.string(),
  careerGoal: z.string(),
  birthYear: z.coerce.number().int(),
  dailyGoalMinutes: z.coerce.number().int(),
  gamificationMode: z.string(),
  timeZone: z.string(),
});

/** Validates the shape here; business rules (13+, allowed values, time zone) live in the Learner aggregate. */
export async function completeOnboarding(_previous: OnboardingState, formData: FormData): Promise<OnboardingState> {
  const user = await requireUser();
  const answers = answersSchema.safeParse(Object.fromEntries(formData));
  if (!answers.success) return { error: "Please answer every question." };

  const result = await getContainer().identity.onboard.execute({ learnerId: user.id, ...answers.data });
  if (!result.ok && result.error.code !== "already_onboarded") return { error: result.error.message };

  redirect("/learn");
}
