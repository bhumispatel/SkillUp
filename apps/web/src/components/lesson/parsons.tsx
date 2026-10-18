"use client";

import { useState } from "react";
import { cn } from "@/lib/cn";
import type { ExerciseProps } from "./types";

/** Tap lines to build the program; tap a placed line to send it back. Works with touch and keyboard. */
export function Parsons({ exercise, disabled, onChange }: ExerciseProps<"parsons">) {
  const [placed, setPlaced] = useState<string[]>([]);
  const textOf = (id: string) => exercise.items.find((item) => item.id === id)?.text ?? "";

  const update = (next: string[]) => {
    setPlaced(next);
    const complete = next.length === exercise.items.length;
    onChange({
      answer: complete ? { type: "parsons", order: next } : null,
      attempt: next.map(textOf).join("\n"),
    });
  };

  const available = exercise.items.filter((item) => !placed.includes(item.id));

  return (
    <div className="flex flex-col gap-5">
      <section aria-label="Your program">
        <ol className="flex min-h-40 flex-col gap-2 rounded-2xl border-2 border-dashed border-line bg-surface-muted p-3">
          {placed.length === 0 && (
            <li className="grid flex-1 place-items-center py-6 text-sm text-ink-muted">Tap the lines below in order</li>
          )}
          {placed.map((id, position) => (
            <li key={id} className="flex items-center gap-2">
              <span className="w-5 text-right font-mono text-xs text-ink-muted">{position + 1}</span>
              <LineButton
                text={textOf(id)}
                disabled={disabled}
                onClick={() => update(placed.filter((p) => p !== id))}
              />
            </li>
          ))}
        </ol>
      </section>
      <section aria-label="Available lines" className="flex flex-col gap-2">
        {available.map((item) => (
          <LineButton key={item.id} text={item.text} disabled={disabled} onClick={() => update([...placed, item.id])} />
        ))}
      </section>
    </div>
  );
}

function LineButton({ text, disabled, onClick }: { text: string; disabled: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      disabled={disabled}
      onClick={onClick}
      className={cn(
        "w-full rounded-xl border-2 border-line bg-surface px-3 py-2 text-left font-mono text-sm whitespace-pre",
        "shadow-[0_3px_0_var(--line)] transition hover:border-brand active:translate-y-0.5 active:shadow-none",
        "disabled:cursor-default",
      )}
    >
      {text}
    </button>
  );
}
