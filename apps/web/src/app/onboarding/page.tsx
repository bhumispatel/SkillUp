import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getLearnerProfile, requireUser } from "@/server/session";
import { OnboardingForm } from "./onboarding-form";

export const metadata: Metadata = { title: "Welcome" };

export default async function OnboardingPage() {
  const user = await requireUser();
  if (await getLearnerProfile(user.id)) redirect("/learn");
  return <OnboardingForm defaultName={user.name} />;
}
