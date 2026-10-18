"use client";

import type { LearnerProfile } from "@skillup/identity";
import { useRouter } from "next/navigation";
import { useActionState, useEffect, useState } from "react";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";
import { type SettingsState, saveSettings } from "./actions";

const field = "h-12 w-full rounded-2xl border-2 border-line bg-surface-muted px-4 outline-none focus:border-brand";

export function SettingsForm({ profile, email }: { profile: LearnerProfile; email: string }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<SettingsState, FormData>(saveSettings, {
    error: null,
    saved: false,
  });
  // The browser's zone list can differ from the server's, so load it after hydration.
  const [timeZones, setTimeZones] = useState<string[]>([profile.timeZone]);
  useEffect(() => {
    const zones = Intl.supportedValuesOf("timeZone");
    setTimeZones(zones.includes(profile.timeZone) ? zones : [profile.timeZone, ...zones]);
  }, [profile.timeZone]);

  async function signOut() {
    await authClient.signOut();
    router.push("/");
    router.refresh();
  }

  return (
    <div className="flex flex-col gap-8">
      <form action={formAction} className="flex flex-col gap-5 rounded-3xl border-2 border-line p-6">
        <h2 className="text-lg font-black">Learning preferences</h2>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">Display name</span>
          <input name="displayName" defaultValue={profile.displayName} required maxLength={40} className={field} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">Daily goal</span>
          <select name="dailyGoalMinutes" defaultValue={profile.dailyGoalMinutes} className={field}>
            <option value={5}>5 min / day — Casual</option>
            <option value={10}>10 min / day — Regular</option>
            <option value={15}>15 min / day — Serious</option>
            <option value={20}>20 min / day — Intense</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">Game mode</span>
          <select name="gamificationMode" defaultValue={profile.gamificationMode} className={field}>
            <option value="zen">🧘 Zen — calm, minimal game effects</option>
            <option value="balanced">⚖️ Balanced — streaks, XP and celebrations</option>
            <option value="competitive">🏆 Competitive — everything on</option>
          </select>
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">Time zone</span>
          <select name="timeZone" defaultValue={profile.timeZone} className={field}>
            {timeZones.map((tz) => (
              <option key={tz} value={tz}>
                {tz}
              </option>
            ))}
          </select>
          <span className="text-xs text-ink-muted">Your streak and daily goal reset at midnight here.</span>
        </label>

        <div aria-live="polite">
          {state.error && (
            <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
              {state.error}
            </p>
          )}
          {state.saved && !pending && (
            <p className="rounded-xl bg-success-soft px-4 py-3 text-sm font-semibold text-success">Saved!</p>
          )}
        </div>
        <Button type="submit" disabled={pending}>
          {pending ? "Saving…" : "Save changes"}
        </Button>
      </form>

      <section className="flex items-center justify-between rounded-3xl border-2 border-line p-6">
        <div>
          <h2 className="font-black">Account</h2>
          <p className="text-sm text-ink-muted">{email}</p>
        </div>
        <Button variant="secondary" onClick={signOut}>
          Sign out
        </Button>
      </section>
    </div>
  );
}
