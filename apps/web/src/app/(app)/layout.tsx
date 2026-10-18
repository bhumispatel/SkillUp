import { BookOpen, Settings } from "lucide-react";
import Link from "next/link";
import type { ReactNode } from "react";
import { StatsBar } from "@/components/stats-bar";
import { getPlayerStats } from "@/server/player-stats";
import { requireLearner } from "@/server/session";

/** Shell for signed-in, onboarded learners: top bar with the game stats. */
export default async function AppLayout({ children }: { children: ReactNode }) {
  const { profile } = await requireLearner();
  const stats = await getPlayerStats(profile);

  return (
    <div className="min-h-dvh">
      <header className="sticky top-0 z-10 border-b-2 border-line bg-surface/90 backdrop-blur">
        <div className="mx-auto flex h-16 max-w-5xl items-center justify-between gap-2 px-4">
          <nav className="flex items-center gap-1">
            <Link href="/learn" className="mr-2 text-xl font-black tracking-tight text-brand">
              skillup
            </Link>
            <Link href="/learn" className="rounded-xl p-2 text-ink-muted hover:bg-surface-muted" aria-label="Learn">
              <BookOpen className="size-5" />
            </Link>
            <Link
              href="/settings"
              className="rounded-xl p-2 text-ink-muted hover:bg-surface-muted"
              aria-label="Settings"
            >
              <Settings className="size-5" />
            </Link>
          </nav>
          <StatsBar stats={stats} />
        </div>
      </header>
      {children}
    </div>
  );
}
