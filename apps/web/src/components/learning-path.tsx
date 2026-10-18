import type { LearningPath, PathLesson } from "@skillup/learning";
import { Check, Lock, Star } from "lucide-react";
import Link from "next/link";
import { cn } from "@/lib/cn";

// Lesson nodes snake left and right, Duolingo-style.
const OFFSETS = [0, 44, 64, 44, 0, -44, -64, -44];

const UNIT_COLORS = ["bg-brand", "bg-xp", "bg-success", "bg-streak"];

export function LearningPathView({ path }: { path: LearningPath }) {
  let index = 0;
  return (
    <div className="flex flex-col gap-10">
      {path.units.map((unit, unitIndex) => (
        <section key={unit.id} aria-labelledby={`unit-${unit.id}`}>
          <header
            className={cn(
              "mb-8 rounded-3xl p-5 text-white shadow-[0_4px_0_rgba(0,0,0,0.15)]",
              UNIT_COLORS[unitIndex % UNIT_COLORS.length],
            )}
          >
            <p className="text-sm font-extrabold uppercase opacity-80">
              Unit {unitIndex + 1} · {unit.completedCount}/{unit.lessons.length} lessons
            </p>
            <h2 id={`unit-${unit.id}`} className="text-2xl font-black">
              {unit.title}
            </h2>
            <p className="opacity-90">{unit.description}</p>
          </header>
          <ol className="flex flex-col items-center gap-12">
            {unit.lessons.map((lesson) => {
              const offset = OFFSETS[index++ % OFFSETS.length] ?? 0;
              return (
                <li key={lesson.id} style={{ transform: `translateX(${offset}px)` }}>
                  <LessonNode lesson={lesson} isNext={lesson.id === path.nextLessonId} />
                </li>
              );
            })}
          </ol>
        </section>
      ))}
    </div>
  );
}

function LessonNode({ lesson, isNext }: { lesson: PathLesson; isNext: boolean }) {
  const circle = cn(
    "relative grid size-20 place-items-center rounded-full transition",
    lesson.state === "completed" && "bg-streak text-white shadow-[0_6px_0_#b45309]",
    lesson.state === "available" && "bg-brand text-white shadow-[0_6px_0_var(--brand-strong)]",
    lesson.state === "locked" && "bg-locked text-white/80 shadow-[0_6px_0_rgba(0,0,0,0.15)]",
    lesson.state !== "locked" && "hover:brightness-110 active:translate-y-1.5 active:shadow-none",
  );
  const icon =
    lesson.state === "completed" ? (
      <Check className="size-9" strokeWidth={4} />
    ) : lesson.state === "available" ? (
      <Star className="size-9 fill-white" />
    ) : (
      <Lock className="size-8" />
    );

  const body = (
    <>
      {isNext && (
        <span className="absolute -top-11 left-1/2 -translate-x-1/2 animate-float whitespace-nowrap rounded-xl border-2 border-line bg-surface px-3 py-1 text-sm font-extrabold uppercase text-brand">
          Start
        </span>
      )}
      <span className="relative">
        {isNext && <span className="absolute inset-0 animate-ping rounded-full bg-brand/25" aria-hidden="true" />}
        <span className={circle}>{icon}</span>
      </span>
      <span className="mt-3 block max-w-36 text-center text-sm font-bold leading-tight">{lesson.title}</span>
    </>
  );

  const label = `${lesson.title} — ${lesson.state === "locked" ? "locked" : lesson.state === "completed" ? "completed, practise again" : "start"} (${lesson.xp} XP)`;

  return lesson.state === "locked" ? (
    <div className="relative flex flex-col items-center opacity-80" title="Finish the earlier lessons to unlock">
      <span className="sr-only">{label}</span>
      {body}
    </div>
  ) : (
    <Link href={`/lesson/${lesson.id}`} className="relative flex flex-col items-center" aria-label={label}>
      {body}
    </Link>
  );
}
