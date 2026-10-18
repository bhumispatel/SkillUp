"use client";

import { useId, useState } from "react";
import { CodeBlock } from "@/components/rich-text";
import type { ExerciseProps } from "./types";

export function PredictOutput({ exercise, disabled, onChange }: ExerciseProps<"predict_output">) {
  const [output, setOutput] = useState("");
  const inputId = useId();

  return (
    <div className="flex flex-col gap-4">
      <CodeBlock code={exercise.code} />
      <label htmlFor={inputId} className="text-sm font-bold text-ink-muted">
        Type exactly what the program prints
      </label>
      <textarea
        id={inputId}
        value={output}
        disabled={disabled}
        rows={2}
        spellCheck={false}
        autoComplete="off"
        placeholder="Output…"
        onChange={(event) => {
          const value = event.target.value;
          setOutput(value);
          onChange({
            answer: value.trim() ? { type: "predict_output", output: value } : null,
            attempt: value,
          });
        }}
        className="rounded-2xl border-2 border-line bg-surface-muted p-4 font-mono text-base outline-none focus:border-brand focus:bg-surface"
      />
    </div>
  );
}
