import type { PlayerStats } from "@skillup/gamification";
import { Brain, Flame, Snowflake, Zap } from "lucide-react";
import { cn } from "@/lib/cn";

/** Streak, XP, level and freezes — the always-visible game layer. */
export function StatsBar({ stats }: { stats: PlayerStats }) {
  const { streak, level } = stats;
  return (
    <ul className="flex items-center gap-1 sm:gap-3" aria-label="Your stats">
      <Stat
        icon={<Flame className={cn("size-6", streak.current > 0 ? "fill-streak text-streak" : "text-locked")} />}
        value={streak.current}
        label={`${streak.current}-day streak${streak.atRisk ? " — practise today to keep it!" : ""}`}
        className={streak.current > 0 ? "text-streak" : "text-ink-muted"}
        pulse={streak.atRisk}
      />
      <Stat
        icon={<Snowflake className="size-5 text-xp" />}
        value={streak.freezes}
        label={`${streak.freezes} streak freeze${streak.freezes === 1 ? "" : "s"}`}
        className="text-xp"
        hideOnMobile
      />
      <Stat
        icon={<Zap className="size-6 fill-xp text-xp" />}
        value={stats.totalXp}
        label={`${stats.totalXp} total XP`}
        className="text-xp"
      />
      <Stat
        icon={<Brain className="size-6 text-brand" />}
        value={level.params}
        label={`Level ${level.number}: your model has ${level.params} parameters`}
        className="text-brand"
        hideOnMobile
      />
    </ul>
  );
}

function Stat({
  icon,
  value,
  label,
  className,
  pulse,
  hideOnMobile,
}: {
  icon: React.ReactNode;
  value: number | string;
  label: string;
  className?: string;
  pulse?: boolean;
  hideOnMobile?: boolean;
}) {
  return (
    <li
      title={label}
      className={cn(
        "items-center gap-1 rounded-xl px-2 py-1 font-extrabold",
        hideOnMobile ? "hidden sm:flex" : "flex",
        pulse && "animate-pulse",
        className,
      )}
    >
      {icon}
      <span aria-hidden="true">{value}</span>
      <span className="sr-only">{label}</span>
    </li>
  );
}
