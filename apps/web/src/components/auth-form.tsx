"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { type FormEvent, useState } from "react";
import { ByteMascot } from "@/components/byte-mascot";
import { Button } from "@/components/ui/button";
import { authClient } from "@/lib/auth-client";

const inputClass =
  "h-12 w-full rounded-2xl border-2 border-line bg-surface-muted px-4 text-base outline-none transition " +
  "focus:border-brand focus:bg-surface";

export function AuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, setPending] = useState(false);
  const isSignUp = mode === "sign-up";

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const form = new FormData(event.currentTarget);
    const email = String(form.get("email") ?? "");
    const password = String(form.get("password") ?? "");
    setPending(true);
    setError(null);

    const { error: authError } = isSignUp
      ? await authClient.signUp.email({ email, password, name: String(form.get("name") ?? "") })
      : await authClient.signIn.email({ email, password });

    if (authError) {
      setPending(false);
      setError(authError.message ?? "Something went wrong. Please try again.");
      return;
    }
    router.push(isSignUp ? "/onboarding" : "/learn");
    router.refresh();
  }

  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center gap-6 px-6 py-12">
      <div className="flex flex-col items-center gap-3 text-center">
        <ByteMascot mood={isSignUp ? "celebrating" : "happy"} size={88} />
        <h1 className="text-3xl font-black">{isSignUp ? "Create your profile" : "Welcome back!"}</h1>
        <p className="text-ink-muted">
          {isSignUp ? "Start your journey to becoming an AI engineer." : "Your streak is waiting for you."}
        </p>
      </div>

      <form onSubmit={onSubmit} className="flex flex-col gap-3">
        {isSignUp && (
          <label className="flex flex-col gap-1.5">
            <span className="text-sm font-bold">Name</span>
            <input name="name" required maxLength={40} autoComplete="given-name" className={inputClass} />
          </label>
        )}
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">Email</span>
          <input name="email" type="email" required autoComplete="email" className={inputClass} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="text-sm font-bold">Password</span>
          <input
            name="password"
            type="password"
            required
            minLength={8}
            autoComplete={isSignUp ? "new-password" : "current-password"}
            className={inputClass}
          />
        </label>

        {error && (
          <p role="alert" className="rounded-xl bg-danger-soft px-4 py-3 text-sm font-semibold text-danger">
            {error}
          </p>
        )}

        <Button type="submit" size="lg" disabled={pending} className="mt-2">
          {pending ? "One moment…" : isSignUp ? "Create account" : "Sign in"}
        </Button>
      </form>

      <p className="text-center text-sm text-ink-muted">
        {isSignUp ? "Already have an account? " : "New to SkillUp? "}
        <Link href={isSignUp ? "/sign-in" : "/sign-up"} className="font-bold text-brand hover:underline">
          {isSignUp ? "Sign in" : "Create an account"}
        </Link>
      </p>
    </main>
  );
}
