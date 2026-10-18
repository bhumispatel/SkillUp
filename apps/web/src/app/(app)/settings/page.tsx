import type { Metadata } from "next";
import { requireLearner } from "@/server/session";
import { SettingsForm } from "./settings-form";

export const metadata: Metadata = { title: "Settings" };

export default async function SettingsPage() {
  const { user, profile } = await requireLearner();
  return (
    <main className="mx-auto flex max-w-xl flex-col gap-6 px-4 py-8">
      <h1 className="text-3xl font-black">Settings</h1>
      <SettingsForm profile={profile} email={user.email} />
    </main>
  );
}
