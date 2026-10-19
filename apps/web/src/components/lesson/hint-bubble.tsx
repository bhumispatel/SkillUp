"use client";

import { ThumbsDown, ThumbsUp } from "lucide-react";
import { useState } from "react";
import { ByteMascot } from "@/components/byte-mascot";
import { RichText } from "@/components/rich-text";
import { cn } from "@/lib/cn";

export interface HintState {
  readonly id: string | null;
  readonly kind: "hint" | "explain_error";
  readonly level: number;
  readonly maxLevel: number;
  readonly text: string;
  readonly loading: boolean;
  readonly source: "ai" | "authored" | null;
  readonly hasMore: boolean;
}

/** Byte's speech bubble. Text streams in as the tutor writes it; learners can rate each hint. */
export function HintBubble({ hint, tutorName }: { hint: HintState; tutorName: string }) {
  const title =
    hint.kind === "explain_error"
      ? `${tutorName} explains the error`
      : `${tutorName} · hint ${hint.level} of ${hint.maxLevel}`;
  const lastHint = hint.kind === "hint" && !hint.loading && !hint.hasMore;
  return (
    <div className="flex animate-pop items-start gap-3" aria-live="polite">
      <ByteMascot mood={hint.loading ? "thinking" : "happy"} size={56} className="shrink-0" />
      <div className="flex-1 rounded-2xl border-2 border-brand/40 bg-brand-soft px-4 py-3">
        <p className="mb-1 text-xs font-black uppercase tracking-wide text-brand">
          {title}
          {hint.source === "authored" ? " · from the lesson" : ""}
        </p>
        <p className="whitespace-pre-wrap">
          {hint.text ? <RichText text={hint.text} /> : <span className="text-ink-muted">Thinking…</span>}
        </p>
        {lastHint && (
          <p className="mt-2 text-sm font-semibold text-ink-muted">
            That's every hint for this one. Give it your best guess: if it's wrong, I'll show you the answer and explain
            it.
          </p>
        )}
        {!hint.loading && hint.id && <HintRating key={hint.id} hintId={hint.id} />}
      </div>
    </div>
  );
}

function HintRating({ hintId }: { hintId: string }) {
  const [rating, setRating] = useState<boolean | null>(null);

  async function rate(helpful: boolean) {
    setRating(helpful);
    await fetch(`/api/hints/${encodeURIComponent(hintId)}/rating`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ helpful }),
    }).catch(() => undefined); // A lost rating isn't worth bothering the learner about.
  }

  if (rating !== null) {
    return <p className="mt-2 text-xs font-bold text-ink-muted">Thanks! That helps Byte get better.</p>;
  }
  return (
    <div className="mt-2 flex items-center gap-1 text-xs font-bold text-ink-muted">
      <span className="mr-1">Was this helpful?</span>
      {[
        { helpful: true, label: "Helpful", Icon: ThumbsUp },
        { helpful: false, label: "Not helpful", Icon: ThumbsDown },
      ].map(({ helpful, label, Icon }) => (
        <button
          key={label}
          type="button"
          aria-label={label}
          onClick={() => rate(helpful)}
          className={cn("rounded-lg p-1.5 transition hover:bg-surface hover:text-brand")}
        >
          <Icon className="size-4" />
        </button>
      ))}
    </div>
  );
}
