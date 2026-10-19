"use client";

import { CheckCircle2, Loader2, MessageCircleQuestion, Play, XCircle } from "lucide-react";
import { type KeyboardEvent, useEffect, useId, useState } from "react";
import { Button } from "@/components/ui/button";
import { getPythonRunner, type PythonRunResult } from "@/lib/python-runner";
import type { ExerciseProps } from "./types";

const INDENT = "    ";

/** A small Python editor. Learners run the tests in the browser, then check their answer. */
export function CodeExercise({ exercise, disabled, onChange, onExplainError }: ExerciseProps<"code">) {
  const [code, setCode] = useState(exercise.starter);
  const [running, setRunning] = useState(false);
  const [result, setResult] = useState<PythonRunResult | null>(null);
  const [pythonReady, setPythonReady] = useState(false);
  const editorId = useId();

  useEffect(() => {
    getPythonRunner()
      .warmUp()
      .then(() => setPythonReady(true))
      .catch(() => setPythonReady(false));
  }, []);

  const edit = (next: string) => {
    setCode(next);
    setResult(null);
    // Code changed since the last run: the learner has to run the tests again before checking.
    onChange({ answer: null, attempt: next });
  };

  async function runTests() {
    setRunning(true);
    const program = [exercise.setup, code, exercise.tests].filter(Boolean).join("\n\n");
    const run = await getPythonRunner().run(program);
    setRunning(false);
    setResult(run);
    onChange({
      answer: { type: "code", code, testsPassed: run.ok },
      attempt: code,
      ...(run.error ? { errorOutput: run.error } : {}),
    });
  }

  // Tab indents and Enter keeps the current indentation (plus one level after a colon).
  function onKeyDown(event: KeyboardEvent<HTMLTextAreaElement>) {
    const target = event.currentTarget;
    const { selectionStart: start, selectionEnd: end, value } = target;
    const insert = (text: string) => {
      event.preventDefault();
      const next = value.slice(0, start) + text + value.slice(end);
      edit(next);
      requestAnimationFrame(() => target.setSelectionRange(start + text.length, start + text.length));
    };
    if (event.key === "Tab" && !event.shiftKey) insert(INDENT);
    if (event.key === "Enter" && !event.ctrlKey && !event.metaKey) {
      const line = value.slice(value.lastIndexOf("\n", start - 1) + 1, start);
      const indent = line.match(/^\s*/)?.[0] ?? "";
      insert(`\n${indent}${line.trimEnd().endsWith(":") ? INDENT : ""}`);
    }
    if ((event.ctrlKey || event.metaKey) && event.key === "Enter") {
      event.preventDefault();
      if (!running && !disabled) void runTests();
    }
  }

  return (
    <div className="flex flex-col gap-3">
      <label htmlFor={editorId} className="sr-only">
        Python code editor
      </label>
      <textarea
        id={editorId}
        value={code}
        disabled={disabled}
        onChange={(event) => edit(event.target.value)}
        onKeyDown={onKeyDown}
        spellCheck={false}
        autoCapitalize="off"
        autoComplete="off"
        rows={Math.max(6, code.split("\n").length + 1)}
        className="rounded-2xl border-2 border-line bg-[#1e1b2e] p-4 font-mono text-sm leading-relaxed text-[#ede9fe] caret-[#a3e635] outline-none focus:border-brand"
      />

      <details className="rounded-2xl border-2 border-line px-4 py-2 text-sm">
        <summary className="cursor-pointer font-bold text-ink-muted">Tests your code must pass</summary>
        <pre className="mt-2 overflow-x-auto font-mono text-xs">{exercise.tests}</pre>
      </details>

      <div className="flex flex-wrap items-center gap-3">
        <Button variant="secondary" onClick={runTests} disabled={disabled || running}>
          {running ? <Loader2 className="size-4 animate-spin" /> : <Play className="size-4" />}
          {running && !pythonReady ? "Starting Python…" : running ? "Running…" : "Run tests"}
        </Button>
        <span className="text-xs text-ink-muted">
          {pythonReady ? "Ctrl + Enter to run" : "Loading Python (first time takes a few seconds)…"}
        </span>
      </div>

      <div aria-live="polite">
        {result && (
          <div
            className={
              result.ok ? "rounded-2xl bg-success-soft p-4 text-success" : "rounded-2xl bg-danger-soft p-4 text-danger"
            }
          >
            <p className="flex items-center gap-2 font-extrabold">
              {result.ok ? <CheckCircle2 className="size-5" /> : <XCircle className="size-5" />}
              {result.ok ? "All tests passed! Press Check." : "Not passing yet"}
            </p>
            {result.error && <p className="mt-1 font-mono text-sm">{result.error}</p>}
            {result.output && (
              <pre className="mt-2 max-h-40 overflow-auto font-mono text-xs text-ink">{result.output}</pre>
            )}
            {!result.ok && result.error && onExplainError && !disabled && (
              <Button variant="secondary" className="mt-3" onClick={onExplainError}>
                <MessageCircleQuestion className="size-4" /> Explain my error
              </Button>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
