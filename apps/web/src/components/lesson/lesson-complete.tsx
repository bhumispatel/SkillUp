"use client";

import { useEffect } from "react";
import type { RewardView } from "@/app/lesson/actions";
import { ByteMascot } from "@/components/byte-mascot";
import { ButtonLink } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";

const STREAK_MESSAGES: Record<RewardView["streak"]["change"], string> = {
  started: "Streak started!",
  extended: "Streak extended!",
  kept_by_freeze: "A freeze saved your streak!",
  already_counted: "Streak safe for today",
  reset: "New streak started!",
};

/** The celebration screen: XP, streak, daily goal, level-ups and new achievements. */
export function LessonComplete({ reward, celebrate }: { reward: RewardView | null; celebrate: boolean }) {
  useEffect(() => {
    if (!celebrate) return;
    let reset: (() => void) | undefined;
    void import("canvas-confetti").then(({ default: confetti }) => {
      reset = confetti.reset;
      confetti({ particleCount: 140, spread: 80, origin: { y: 0.6 } });
      if (reward?.leveledUp)
        setTimeout(() => confetti({ particleCount: 90, angle: 60, spread: 70, origin: { x: 0 } }), 400);
    });
    // Clear the canvas when leaving the screen so confetti doesn't rain on the dashboard.
    return () => reset?.();
  }, [celebrate, reward?.leveledUp]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col items-center justify-center gap-6 px-6 py-10 text-center">
      <ByteMascot mood="celebrating" size={140} />
      <h1 className="text-4xl font-black text-streak">Lesson complete!</h1>

      {reward ? (
        <>
          <div className="grid w-full grid-cols-3 gap-3">
            <Tile label="XP earned" value={`+${reward.xp.total}`} className="border-xp text-xp" />
            <Tile
              label={STREAK_MESSAGES[reward.streak.change]}
              value={`🔥 ${reward.streak.current}`}
              className="border-streak text-streak"
            />
            <Tile label="Model size" value={reward.level.params} className="border-brand text-brand" />
          </div>

          {(reward.xp.perfectBonus > 0 || reward.xp.comboBonus > 0) && (
            <ul className="flex flex-wrap justify-center gap-2 text-sm font-bold">
              <li className="rounded-full bg-surface-sunken px-3 py-1">+{reward.xp.base} lesson</li>
              {reward.xp.perfectBonus > 0 && (
                <li className="rounded-full bg-success-soft px-3 py-1 text-success">
                  +{reward.xp.perfectBonus} perfect 💎
                </li>
              )}
              {reward.xp.comboBonus > 0 && (
                <li className="rounded-full bg-danger-soft px-3 py-1 text-danger">+{reward.xp.comboBonus} combo 🔥</li>
              )}
            </ul>
          )}

          {reward.leveledUp && (
            <p className="w-full animate-pop rounded-2xl bg-brand p-4 font-black text-white">
              🧠 Level up! Your model grew to {reward.level.params} parameters.
            </p>
          )}

          <section className="w-full rounded-2xl border-2 border-line p-4 text-left" aria-label="Daily goal">
            <p className="mb-2 flex justify-between font-bold">
              <span>{reward.dailyGoal.justMet ? "🎯 Daily goal reached!" : "Daily goal"}</span>
              <span className="text-ink-muted">
                {reward.dailyGoal.xp}/{reward.dailyGoal.targetXp} XP
              </span>
            </p>
            <ProgressBar value={reward.dailyGoal.xp} max={reward.dailyGoal.targetXp} label="Daily goal progress" />
          </section>

          {reward.streak.freezeEarned && (
            <p className="font-bold text-xp">❄️ You earned a streak freeze for your 7-day streak!</p>
          )}

          {reward.achievements.length > 0 && (
            <section className="w-full" aria-label="New achievements">
              <h2 className="mb-2 font-black">New achievements</h2>
              <ul className="flex flex-col gap-2">
                {reward.achievements.map((a) => (
                  <li
                    key={a.code}
                    className="flex animate-pop items-center gap-3 rounded-2xl bg-brand-soft p-3 text-left"
                  >
                    <span className="text-3xl" aria-hidden="true">
                      {a.icon}
                    </span>
                    <span>
                      <span className="block font-black">{a.title}</span>
                      <span className="block text-sm text-ink-muted">{a.description}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      ) : (
        <p className="text-ink-muted">Great work! Your rewards are being added.</p>
      )}

      <ButtonLink href="/learn" size="lg" className="w-full" autoFocus>
        Continue
      </ButtonLink>
    </main>
  );
}

function Tile({ label, value, className }: { label: string; value: string; className: string }) {
  return (
    <div className={`flex flex-col items-center gap-1 rounded-2xl border-2 p-3 ${className}`}>
      <span className="text-2xl font-black">{value}</span>
      <span className="text-xs font-bold text-ink-muted">{label}</span>
    </div>
  );
}
