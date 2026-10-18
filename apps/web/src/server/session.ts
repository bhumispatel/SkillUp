import type { LearnerProfile } from "@skillup/identity";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { cache } from "react";
import { getAuth, getContainer } from "./container";

export interface CurrentUser {
  readonly id: string;
  readonly email: string;
  readonly name: string;
}

/** The signed-in user, or null. Cached per request. */
export const getCurrentUser = cache(async (): Promise<CurrentUser | null> => {
  const session = await getAuth().api.getSession({ headers: await headers() });
  if (!session) return null;
  return { id: session.user.id, email: session.user.email, name: session.user.name };
});

export async function requireUser(): Promise<CurrentUser> {
  const user = await getCurrentUser();
  if (!user) redirect("/sign-in");
  return user;
}

export const getLearnerProfile = cache(
  async (learnerId: string): Promise<LearnerProfile | null> =>
    getContainer().identity.getProfile.execute({ learnerId }),
);

/** For pages that need an onboarded learner: redirects to sign-in or onboarding otherwise. */
export async function requireLearner(): Promise<{ user: CurrentUser; profile: LearnerProfile }> {
  const user = await requireUser();
  const profile = await getLearnerProfile(user.id);
  if (!profile) redirect("/onboarding");
  return { user, profile };
}
