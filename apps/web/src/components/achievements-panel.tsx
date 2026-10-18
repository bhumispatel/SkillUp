import type { PlayerStats } from "@skillup/gamification";
import { cn } from "@/lib/cn";

export function AchievementsPanel({ achievements }: { achievements: PlayerStats["achievements"] }) {
  const unlocked = achievements.filter((a) => a.unlockedAt).length;
  return (
    <section className="rounded-3xl border-2 border-line p-5" aria-labelledby="achievements-heading">
      <h2 id="achievements-heading" className="mb-3 flex items-baseline justify-between text-lg font-black">
        Achievements
        <span className="text-sm font-bold text-ink-muted">
          {unlocked}/{achievements.length}
        </span>
      </h2>
      <ul className="grid grid-cols-4 gap-2">
        {achievements.map((a) => (
          <li
            key={a.code}
            title={`${a.title} — ${a.description}${a.unlockedAt ? "" : " (locked)"}`}
            className={cn(
              "grid aspect-square place-items-center rounded-2xl text-2xl",
              a.unlockedAt ? "bg-brand-soft" : "bg-surface-sunken opacity-40 grayscale",
            )}
          >
            <span aria-hidden="true">{a.icon}</span>
            <span className="sr-only">
              {a.title}: {a.unlockedAt ? "unlocked" : "locked"}
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
