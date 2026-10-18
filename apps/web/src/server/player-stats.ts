import type { PlayerStats } from "@skillup/gamification";
import type { LearnerProfile } from "@skillup/identity";
import { cache } from "react";
import { getContainer } from "./container";

/**
 * The learner's game stats. If the player is missing (e.g. the onboarding event handler failed),
 * it is recreated from the profile so the app heals itself instead of erroring.
 */
export const getPlayerStats = cache(async (profile: LearnerProfile): Promise<PlayerStats> => {
  const { gamification } = getContainer();
  const stats = await gamification.getStats.execute({ learnerId: profile.id });
  if (stats) return stats;

  const created = await gamification.setUpPlayer.execute({
    learnerId: profile.id,
    timeZone: profile.timeZone,
    dailyGoalMinutes: profile.dailyGoalMinutes,
  });
  if (!created.ok) throw new Error(created.error.message);
  const healed = await gamification.getStats.execute({ learnerId: profile.id });
  if (!healed) throw new Error("Could not create the learner's player");
  return healed;
});
