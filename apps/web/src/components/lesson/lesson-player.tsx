"use client";

import type { GamificationMode } from "@skillup/identity";
import type { AnswerResultView, ExerciseView, SessionView } from "@skillup/learning";
import { Lightbulb, X } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState, useTransition } from "react";
import { type RewardView, submitAnswer } from "@/app/lesson/actions";
import { ByteMascot } from "@/components/byte-mascot";
import { CodeBlock, RichText } from "@/components/rich-text";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { cn } from "@/lib/cn";
import { CodeExercise } from "./code-exercise";
import { HintBubble, type HintState } from "./hint-bubble";
import { LessonComplete } from "./lesson-complete";
import { MultipleChoice } from "./multiple-choice";
import { Parsons } from "./parsons";
import { PredictOutput } from "./predict-output";
import type { ExerciseDraft } from "./types";

type Phase =
  | { readonly kind: "answering" }
  | { readonly kind: "feedback"; readonly result: AnswerResultView; readonly reward: RewardView | null }
  | { readonly kind: "complete"; readonly reward: RewardView | null };

const PRAISE = ["Nice one!", "Great job!", "You got it!", "Brilliant!", "Excellent!"];
const EMPTY_DRAFT: ExerciseDraft = { answer: null, attempt: "" };

/**
 * Plays a lesson: one exercise at a time, check → feedback → continue, until the lesson is complete.
 * All grading happens on the server; this component only drives the experience.
 */
export function LessonPlayer({
  initial,
  gamificationMode,
  tutorName,
}: {
  initial: SessionView;
  gamificationMode: GamificationMode;
  tutorName: string;
}) {
  const [exercise, setExercise] = useState<ExerciseView | null>(initial.exercise);
  const [turn, setTurn] = useState(0);
  const [progress, setProgress] = useState(initial.progress);
  const [combo, setCombo] = useState(initial.combo);
  const [phase, setPhase] = useState<Phase>(
    initial.status === "completed" ? { kind: "complete", reward: null } : { kind: "answering" },
  );
  const [draft, setDraft] = useState<ExerciseDraft>(EMPTY_DRAFT);
  const [hint, setHint] = useState<HintState | null>(null);
  // Rung reached on the hint ladder for this exercise ("explain my error" doesn't climb it).
  const [ladderLevel, setLadderLevel] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const [checking, startChecking] = useTransition();
  const continueRef = useRef<HTMLButtonElement>(null);

  const showGameEffects = gamificationMode !== "zen";

  const check = useCallback(() => {
    if (!exercise || !draft.answer || phase.kind !== "answering") return;
    const answer = draft.answer;
    setError(null);
    startChecking(async () => {
      const response = await submitAnswer({ sessionId: initial.sessionId, exerciseId: exercise.id, answer });
      if (!response.ok) {
        setError(response.error);
        return;
      }
      setCombo(response.result.combo);
      setProgress(response.result.progress);
      setPhase({ kind: "feedback", result: response.result, reward: response.reward });
    });
  }, [draft.answer, exercise, initial.sessionId, phase.kind]);

  const next = useCallback(() => {
    if (phase.kind !== "feedback") return;
    if (phase.result.lessonCompleted) {
      setPhase({ kind: "complete", reward: phase.reward });
      return;
    }
    setExercise(phase.result.nextExercise);
    setTurn((t) => t + 1);
    setDraft(EMPTY_DRAFT);
    helpRequest.current?.abort();
    setHint(null);
    setLadderLevel(0);
    setPhase({ kind: "answering" });
  }, [phase]);

  // Enter checks the answer, then continues — so the whole lesson can be played from the keyboard.
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Enter" || event.shiftKey || event.ctrlKey || event.metaKey) return;
      if (event.target instanceof HTMLTextAreaElement || event.target instanceof HTMLButtonElement) return;
      if (phase.kind === "answering") check();
      if (phase.kind === "feedback") next();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [phase.kind, check, next]);

  useEffect(() => {
    if (phase.kind === "feedback") continueRef.current?.focus();
  }, [phase.kind]);

  // Cancel an in-flight hint when the learner moves on, so we never pay for text nobody reads.
  const helpRequest = useRef<AbortController | null>(null);
  useEffect(() => () => helpRequest.current?.abort(), []);

  async function requestHelp(kind: HintState["kind"]) {
    if (!exercise || hint?.loading) return;
    helpRequest.current?.abort();
    const controller = new AbortController();
    helpRequest.current = controller;
    const pending = { id: null, kind, text: "", loading: true, source: null, hasMore: true } as const;
    const knownMax = hint?.maxLevel ?? 4;
    setHint({
      ...pending,
      level: kind === "hint" ? ladderLevel + 1 : Math.max(ladderLevel, 1),
      maxLevel: knownMax,
    });
    try {
      const response = await fetch("/api/hints", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          kind,
          sessionId: initial.sessionId,
          exerciseId: exercise.id,
          attempt: draft.attempt || undefined,
          errorOutput: draft.errorOutput,
        }),
      });
      if (!response.ok || !response.body) throw new Error(`Help request failed (${response.status})`);
      const meta = {
        id: response.headers.get("X-Hint-Id"),
        kind,
        level: Number(response.headers.get("X-Hint-Level") ?? 1),
        maxLevel: Number(response.headers.get("X-Hint-Max-Level") ?? 4),
        source: response.headers.get("X-Hint-Source") === "ai" ? ("ai" as const) : ("authored" as const),
        hasMore: response.headers.get("X-Hint-Has-More") !== "false",
      };
      if (kind === "hint") setLadderLevel(meta.level);
      const reader = response.body.pipeThrough(new TextDecoderStream()).getReader();
      let text = "";
      for (;;) {
        const { done, value } = await reader.read();
        if (done) break;
        text += value;
        setHint({ ...meta, text, loading: true });
      }
      setHint({ ...meta, text, loading: false });
    } catch {
      if (controller.signal.aborted) return;
      setHint((h) => ({
        id: null,
        kind,
        level: h?.level ?? 1,
        maxLevel: h?.maxLevel ?? 4,
        text: "I couldn't think of a hint just now. Try again in a moment.",
        loading: false,
        source: null,
        hasMore: true,
      }));
    }
  }

  const outOfHints = hint?.kind === "hint" && !hint.loading && !hint.hasMore;

  if (phase.kind === "complete") return <LessonComplete reward={phase.reward} celebrate={showGameEffects} />;

  const feedback = phase.kind === "feedback" ? phase.result : null;

  return (
    <div className="flex min-h-dvh flex-col">
      <header className="mx-auto flex w-full max-w-3xl items-center gap-4 px-4 pt-6">
        <Link href="/learn" aria-label="Exit lesson" className="rounded-xl p-1 text-ink-muted hover:bg-surface-muted">
          <X className="size-7" />
        </Link>
        <ProgressBar value={progress.completed} max={progress.total} label="Lesson progress" />
        {showGameEffects && combo >= 2 && (
          <span className="animate-pop whitespace-nowrap font-black text-streak" aria-live="polite">
            🔥 {combo}
          </span>
        )}
      </header>

      <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-8">
        <p className="text-sm font-extrabold uppercase tracking-wide text-ink-muted">{initial.lesson.title}</p>
        {exercise && (
          <>
            <h1 className="text-2xl font-black leading-snug">
              <RichText text={exercise.prompt} />
            </h1>
            <ExerciseInput
              key={`${exercise.id}-${turn}`}
              exercise={exercise}
              disabled={phase.kind !== "answering" || checking}
              onChange={setDraft}
              onExplainError={() => requestHelp("explain_error")}
            />
          </>
        )}
        {hint && <HintBubble hint={hint} tutorName={tutorName} />}
        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 font-semibold text-danger">
            {error}
          </p>
        )}
      </main>

      <footer
        className={cn(
          "border-t-2 border-line",
          feedback && (feedback.correct ? "bg-success-soft" : "bg-danger-soft"),
          feedback && "animate-slide-up",
        )}
      >
        <div className="mx-auto flex w-full max-w-3xl flex-col gap-4 px-4 py-5 sm:flex-row sm:items-end sm:justify-between">
          {feedback ? (
            <FeedbackMessage result={feedback} praise={PRAISE[turn % PRAISE.length] ?? "Nice!"} />
          ) : (
            <Button
              variant="secondary"
              onClick={() => requestHelp("hint")}
              disabled={!exercise || hint?.loading === true || outOfHints}
            >
              <Lightbulb className="size-4" />{" "}
              {outOfHints ? "No more hints" : ladderLevel > 0 ? "Another hint" : `Ask ${tutorName}`}
            </Button>
          )}
          {feedback ? (
            <Button ref={continueRef} variant={feedback.correct ? "success" : "danger"} size="lg" onClick={next}>
              Continue
            </Button>
          ) : (
            <Button variant="success" size="lg" onClick={check} disabled={!draft.answer || checking}>
              {checking ? "Checking…" : "Check"}
            </Button>
          )}
        </div>
      </footer>
    </div>
  );
}

function ExerciseInput(props: {
  exercise: ExerciseView;
  disabled: boolean;
  onChange: (draft: ExerciseDraft) => void;
  onExplainError: () => void;
}) {
  const { exercise, disabled, onChange, onExplainError } = props;
  switch (exercise.type) {
    case "multiple_choice":
      return <MultipleChoice exercise={exercise} disabled={disabled} onChange={onChange} />;
    case "predict_output":
      return <PredictOutput exercise={exercise} disabled={disabled} onChange={onChange} />;
    case "parsons":
      return <Parsons exercise={exercise} disabled={disabled} onChange={onChange} />;
    case "code":
      return (
        <CodeExercise exercise={exercise} disabled={disabled} onChange={onChange} onExplainError={onExplainError} />
      );
  }
}

function FeedbackMessage({ result, praise }: { result: AnswerResultView; praise: string }) {
  return (
    <div className="flex flex-1 items-start gap-3" role="status" aria-live="assertive">
      <ByteMascot mood={result.correct ? "celebrating" : "sad"} size={56} className="hidden shrink-0 sm:block" />
      <div className={cn("flex-1", result.correct ? "text-success" : "text-danger")}>
        <p className="text-2xl font-black">{result.correct ? praise : "Not quite"}</p>
        {!result.correct && result.feedback && (
          <p className="mt-1 font-bold">
            <RichText text={result.feedback} />
          </p>
        )}
        {!result.correct && (
          <div className="mt-1">
            <p className="font-bold">Correct answer:</p>
            {result.correctAnswer.includes("\n") ? (
              <CodeBlock code={result.correctAnswer} className="mt-1 text-ink" />
            ) : (
              <p className="font-mono">{result.correctAnswer}</p>
            )}
          </div>
        )}
        <p className="mt-1 text-ink">
          <RichText text={result.explanation} />
        </p>
        {result.requeued && <p className="mt-1 text-sm text-ink-muted">You'll see this one again at the end.</p>}
      </div>
    </div>
  );
}
