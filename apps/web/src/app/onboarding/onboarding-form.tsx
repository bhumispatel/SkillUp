"use client";

import { useActionState, useEffect, useState } from "react";
import { ByteMascot } from "@/components/byte-mascot";
import { Button } from "@/components/ui/button";
import { ProgressBar } from "@/components/ui/progress";
import { cn } from "@/lib/cn";
import { completeOnboarding, type OnboardingState } from "./actions";

interface Choice {
  readonly value: string;
  readonly emoji: string;
  readonly title: string;
  readonly text: string;
}

const personas: Choice[] = [
  { value: "explorer", emoji: "🎒", title: "I'm in high school", text: "Curious about AI and want to start early." },
  { value: "builder", emoji: "🎓", title: "I'm in college", text: "Building skills and projects for internships." },
  { value: "switcher", emoji: "💼", title: "I'm a software engineer", text: "Moving into AI engineering." },
];

const goals: Choice[] = [
  { value: "explore_ai", emoji: "🔭", title: "Explore AI", text: "See what AI engineering is all about." },
  { value: "land_internship", emoji: "🚀", title: "Land an internship", text: "Get job-ready skills and a portfolio." },
  { value: "switch_to_ai", emoji: "🔁", title: "Switch to an AI role", text: "Make the jump into AI engineering." },
  { value: "level_up_at_work", emoji: "📈", title: "Level up at work", text: "Ship AI features in my current job." },
];

const dailyGoals: Choice[] = [
  { value: "5", emoji: "🌱", title: "5 min / day", text: "Casual" },
  { value: "10", emoji: "🌿", title: "10 min / day", text: "Regular" },
  { value: "15", emoji: "🌳", title: "15 min / day", text: "Serious" },
  { value: "20", emoji: "🔥", title: "20 min / day", text: "Intense" },
];

const modes: Choice[] = [
  { value: "zen", emoji: "🧘", title: "Zen", text: "Calm learning, minimal game effects." },
  { value: "balanced", emoji: "⚖️", title: "Balanced", text: "Streaks, XP and celebrations." },
  { value: "competitive", emoji: "🏆", title: "Competitive", text: "Everything on — bring the hype!" },
];

const STEPS = ["persona", "careerGoal", "dailyGoalMinutes", "about"] as const;
type Step = (typeof STEPS)[number];

const prompts: Record<Step, string> = {
  persona: "Hi, I'm Byte! Which of these sounds like you?",
  careerGoal: "What brings you to SkillUp?",
  dailyGoalMinutes: "How much time can you practise each day?",
  about: "Almost done! A little about you.",
};

export function OnboardingForm({ defaultName }: { defaultName: string }) {
  const [state, formAction, pending] = useActionState<OnboardingState, FormData>(completeOnboarding, { error: null });
  const [stepIndex, setStepIndex] = useState(0);
  const [answers, setAnswers] = useState<Record<string, string>>({ gamificationMode: "balanced" });
  const [timeZone, setTimeZone] = useState("UTC");

  useEffect(() => setTimeZone(Intl.DateTimeFormat().resolvedOptions().timeZone), []);

  const step = STEPS[stepIndex] ?? "about";
  const choose = (field: string, value: string) => {
    setAnswers((current) => ({ ...current, [field]: value }));
    setStepIndex((i) => Math.min(i + 1, STEPS.length - 1));
  };

  return (
    <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-8 px-6 py-8">
      <div className="flex items-center gap-4">
        <Button
          variant="ghost"
          aria-label="Back"
          disabled={stepIndex === 0}
          onClick={() => setStepIndex((i) => Math.max(0, i - 1))}
        >
          ←
        </Button>
        <ProgressBar value={stepIndex + 1} max={STEPS.length} label="Onboarding progress" />
      </div>

      <div className="flex items-end gap-4">
        <ByteMascot mood={step === "about" ? "celebrating" : "happy"} size={80} />
        <p className="relative mb-4 rounded-2xl border-2 border-line px-4 py-3 text-lg font-bold">{prompts[step]}</p>
      </div>

      {step === "persona" && (
        <ChoiceList choices={personas} selected={answers.persona} onChoose={(v) => choose("persona", v)} />
      )}
      {step === "careerGoal" && (
        <ChoiceList choices={goals} selected={answers.careerGoal} onChoose={(v) => choose("careerGoal", v)} />
      )}
      {step === "dailyGoalMinutes" && (
        <ChoiceList
          choices={dailyGoals}
          selected={answers.dailyGoalMinutes}
          onChoose={(v) => choose("dailyGoalMinutes", v)}
        />
      )}

      {step === "about" && (
        <form action={formAction} className="flex flex-col gap-5">
          {Object.entries({ ...answers, timeZone })
            .filter(([name]) => name !== "gamificationMode")
            .map(([name, value]) => (
              <input key={name} type="hidden" name={name} value={value} />
            ))}
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold">What should Byte call you?</span>
            <input
              name="displayName"
              defaultValue={defaultName}
              required
              maxLength={40}
              className="h-12 rounded-2xl border-2 border-line bg-surface-muted px-4 outline-none focus:border-brand"
            />
          </label>
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold">Birth year</span>
            <input
              name="birthYear"
              type="number"
              inputMode="numeric"
              required
              min={1900}
              max={new Date().getFullYear()}
              placeholder="e.g. 2008"
              className="h-12 rounded-2xl border-2 border-line bg-surface-muted px-4 outline-none focus:border-brand"
            />
            <span className="text-xs text-ink-muted">
              SkillUp is for ages 13+. Byte uses your age to pitch explanations at the right level.
            </span>
          </label>
          <fieldset className="flex flex-col gap-2">
            <legend className="mb-1.5 text-sm font-bold">How game-like should it feel?</legend>
            <div className="grid gap-2 sm:grid-cols-3">
              {modes.map((mode) => (
                <label
                  key={mode.value}
                  className={cn(
                    "cursor-pointer rounded-2xl border-2 p-3 text-center transition has-[:checked]:border-brand has-[:checked]:bg-brand-soft",
                    "border-line hover:bg-surface-muted",
                  )}
                >
                  <input
                    type="radio"
                    name="gamificationMode"
                    value={mode.value}
                    className="sr-only"
                    checked={answers.gamificationMode === mode.value}
                    onChange={() => setAnswers((a) => ({ ...a, gamificationMode: mode.value }))}
                  />
                  <span className="text-2xl" aria-hidden="true">
                    {mode.emoji}
                  </span>
                  <span className="block font-extrabold">{mode.title}</span>
                  <span className="block text-xs text-ink-muted">{mode.text}</span>
                </label>
              ))}
            </div>
          </fieldset>

          {state.error && (
            <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
              {state.error}
            </p>
          )}
          <Button type="submit" size="lg" disabled={pending}>
            {pending ? "Setting things up…" : "Start learning"}
          </Button>
        </form>
      )}
    </main>
  );
}

function ChoiceList({
  choices,
  selected,
  onChoose,
}: {
  choices: Choice[];
  selected: string | undefined;
  onChoose: (value: string) => void;
}) {
  return (
    <div className="flex flex-col gap-3">
      {choices.map((choice) => (
        <button
          key={choice.value}
          type="button"
          onClick={() => onChoose(choice.value)}
          className={cn(
            "flex items-center gap-4 rounded-2xl border-2 p-4 text-left transition hover:bg-surface-muted",
            "shadow-[0_3px_0_var(--line)] active:translate-y-0.5 active:shadow-none",
            selected === choice.value ? "border-brand bg-brand-soft" : "border-line",
          )}
        >
          <span className="text-3xl" aria-hidden="true">
            {choice.emoji}
          </span>
          <span>
            <span className="block font-extrabold">{choice.title}</span>
            <span className="block text-sm text-ink-muted">{choice.text}</span>
          </span>
        </button>
      ))}
    </div>
  );
}
