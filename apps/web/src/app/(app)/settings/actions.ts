"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getContainer } from "@/server/container";
import { requireUser } from "@/server/session";

export interface SettingsState {
  readonly error: string | null;
  readonly saved: boolean;
}

const settingsSchema = z.object({
  displayName: z.string(),
  dailyGoalMinutes: z.coerce.number().int(),
  gamificationMode: z.string(),
  timeZone: z.string(),
});

export async function saveSettings(_previous: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await requireUser();
  const input = settingsSchema.safeParse(Object.fromEntries(formData));
  if (!input.success) return { error: "Please check the form and try again.", saved: false };

  const result = await getContainer().identity.updatePreferences.execute({ learnerId: user.id, ...input.data });
  if (!result.ok) return { error: result.error.message, saved: false };

  revalidatePath("/", "layout");
  return { error: null, saved: true };
}
