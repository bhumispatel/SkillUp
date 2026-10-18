"use client";

import { useEffect, useId, useState } from "react";
import { CodeBlock } from "@/components/rich-text";
import { cn } from "@/lib/cn";
import type { ExerciseProps } from "./types";

export function MultipleChoice({ exercise, disabled, onChange }: ExerciseProps<"multiple_choice">) {
  const [selected, setSelected] = useState<number | null>(null);
  const groupName = useId();

  // Number keys 1–4 pick an option, like Duolingo.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.target instanceof HTMLInputElement && event.target.type !== "radio") return;
      if (event.target instanceof HTMLTextAreaElement) return;
      const index = Number(event.key) - 1;
      if (index >= 0 && index < exercise.options.length && !disabled) {
        setSelected(index);
        onChange({ answer: { type: "multiple_choice", choiceIndex: index }, attempt: exercise.options[index] ?? "" });
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [exercise.options, disabled, onChange]);

  return (
    <div className="flex flex-col gap-4">
      {exercise.code && <CodeBlock code={exercise.code} />}
      <fieldset className="grid gap-3" disabled={disabled}>
        <legend className="sr-only">Answer options</legend>
        {exercise.options.map((option, index) => (
          <label
            key={option}
            className={cn(
              "flex cursor-pointer items-center gap-3 rounded-2xl border-2 px-4 py-3 font-semibold transition",
              "shadow-[0_3px_0_var(--line)] active:translate-y-0.5 active:shadow-none",
              "has-[:focus-visible]:ring-4 has-[:focus-visible]:ring-brand/40 has-[:disabled]:cursor-default",
              selected === index
                ? "border-brand bg-brand-soft text-brand-strong dark:text-brand"
                : "border-line hover:bg-surface-muted",
            )}
          >
            <input
              type="radio"
              name={groupName}
              className="sr-only"
              checked={selected === index}
              onChange={() => {
                setSelected(index);
                onChange({ answer: { type: "multiple_choice", choiceIndex: index }, attempt: option });
              }}
            />
            <span
              aria-hidden="true"
              className="grid size-7 shrink-0 place-items-center rounded-lg border-2 border-line text-xs font-black text-ink-muted"
            >
              {index + 1}
            </span>
            <span className="font-mono text-[0.95rem]">{option}</span>
          </label>
        ))}
      </fieldset>
    </div>
  );
}
