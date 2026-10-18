"use client";

import { ByteMascot } from "@/components/byte-mascot";
import { RichText } from "@/components/rich-text";

export interface HintState {
  readonly level: number;
  readonly text: string;
  readonly loading: boolean;
  readonly source: "ai" | "authored" | null;
}

/** Byte's speech bubble. Text streams in as the tutor writes it. */
export function HintBubble({ hint, tutorName }: { hint: HintState; tutorName: string }) {
  return (
    <div className="flex animate-pop items-start gap-3" aria-live="polite">
      <ByteMascot mood={hint.loading ? "thinking" : "happy"} size={56} className="shrink-0" />
      <div className="flex-1 rounded-2xl border-2 border-brand/40 bg-brand-soft px-4 py-3">
        <p className="mb-1 text-xs font-black uppercase tracking-wide text-brand">
          {tutorName} · hint {hint.level} of 4{hint.source === "authored" ? " · from the lesson" : ""}
        </p>
        <p className="whitespace-pre-wrap">
          {hint.text ? <RichText text={hint.text} /> : <span className="text-ink-muted">Thinking…</span>}
        </p>
      </div>
    </div>
  );
}
