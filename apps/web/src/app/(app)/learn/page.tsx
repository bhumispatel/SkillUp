import type { Metadata } from "next";
import { AchievementsPanel } from "@/components/achievements-panel";
import { ByteMascot } from "@/components/byte-mascot";
import { LearningPathView } from "@/components/learning-path";
import { ButtonLink } from "@/components/ui/button";
import { ProgressBar, ProgressRing } from "@/components/ui/progress";
import { getContainer } from "@/server/container";
import { getPlayerStats } from "@/server/player-stats";
import { requireLearner } from "@/server/session";

export const metadata: Metadata = { title: "Learn" };

export default async function LearnPage() {
  const { profile } = await requireLearner();
  const [path, stats] = await Promise.all([
    getContainer().learning.getPath.execute({ learnerId: profile.id }),
    getPlayerStats(profile),
  ]);
  const { dailyGoal, level, streak } = stats;

  const greeting = streak.atRisk
    ? `Your ${streak.current}-day streak needs you today, ${profile.displayName}!`
    : dailyGoal.met
      ? `Daily goal done — amazing work, ${profile.displayName}!`
      : `Ready to grow your model, ${profile.displayName}?`;

  return (
    <main className="mx-auto grid max-w-5xl gap-8 px-4 py-8 lg:grid-cols-[1fr_320px]">
      <div className="flex flex-col gap-8">
        <section className="flex items-center gap-4 rounded-3xl border-2 border-line p-5">
          <ByteMascot mood={dailyGoal.met ? "celebrating" : "happy"} size={72} />
          <div className="flex-1">
            <p className="text-lg font-black">{greeting}</p>
            <p className="text-sm text-ink-muted">
              {path.track.title} · {path.completedCount}/{path.totalCount} lessons
            </p>
          </div>
          {path.nextLessonId && (
            <div className="hidden sm:block">
              <ButtonLink href={`/lesson/${path.nextLessonId}`}>Continue</ButtonLink>
            </div>
          )}
        </section>
        <LearningPathView path={path} />
        {!path.nextLessonId && (
          <p className="rounded-3xl bg-success-soft p-6 text-center font-bold text-success">
            You finished the track! 🎉 More units are on the way.
          </p>
        )}
      </div>

      <aside className="flex flex-col gap-4 lg:sticky lg:top-24 lg:self-start">
        <section className="flex items-center gap-4 rounded-3xl border-2 border-line p-5" aria-label="Daily goal">
          <ProgressRing value={dailyGoal.xp} max={dailyGoal.targetXp} label="Daily goal progress">
            <span className="text-lg" aria-hidden="true">
              {dailyGoal.met ? "🎯" : "⚡"}
            </span>
          </ProgressRing>
          <div>
            <h2 className="font-black">Daily goal</h2>
            <p className="text-sm text-ink-muted">
              {dailyGoal.xp} / {dailyGoal.targetXp} XP today
            </p>
          </div>
        </section>

        <section className="rounded-3xl border-2 border-line p-5" aria-label="Model size">
          <h2 className="font-black">Your model: {level.params} params</h2>
          <p className="mb-3 text-sm text-ink-muted">
            {level.nextLevelXp === null
              ? "Maximum size reached. Legendary!"
              : `${level.nextLevelXp - stats.totalXp} XP until your next upgrade`}
          </p>
          <ProgressBar
            value={Math.round(level.progress * 100)}
            max={100}
            label="Progress to next level"
            barClassName="bg-brand"
          />
        </section>

        <AchievementsPanel achievements={stats.achievements} />
      </aside>
    </main>
  );
}
