import { Bot, Code2, Flame, Sparkles } from "lucide-react";
import { redirect } from "next/navigation";
import { ByteMascot } from "@/components/byte-mascot";
import { ButtonLink } from "@/components/ui/button";
import { getCurrentUser } from "@/server/session";

const features = [
  {
    icon: Sparkles,
    title: "5-minute lessons",
    text: "Bite-sized lessons that fit between classes, meetings and life.",
  },
  {
    icon: Code2,
    title: "Real Python, in your browser",
    text: "Write and run real code from day one. Nothing to install.",
  },
  { icon: Bot, title: "Byte, your AI tutor", text: "Stuck? Byte gives hints that teach — never just the answer." },
  { icon: Flame, title: "Streaks & levels", text: "Grow your model from 1M to 1T parameters as you learn." },
];

export default async function LandingPage() {
  if (await getCurrentUser()) redirect("/learn");

  return (
    <main className="mx-auto flex min-h-dvh max-w-5xl flex-col px-6">
      <header className="flex items-center justify-between py-6">
        <span className="text-2xl font-black tracking-tight text-brand">skillup</span>
        <ButtonLink href="/sign-in" variant="ghost">
          Sign in
        </ButtonLink>
      </header>

      <section className="grid flex-1 items-center gap-12 py-10 md:grid-cols-2">
        <div className="flex justify-center">
          <ByteMascot mood="celebrating" size={260} />
        </div>
        <div className="flex flex-col gap-6 text-center md:text-left">
          <h1 className="text-4xl font-black leading-tight md:text-5xl">
            Become an <span className="text-brand">AI engineer</span>, 10 minutes a day.
          </h1>
          <p className="text-lg text-ink-muted">
            The fun, free way for students and developers to go from first line of Python to building with LLMs.
          </p>
          <div className="flex flex-col gap-3 sm:flex-row md:justify-start">
            <ButtonLink href="/sign-up" size="lg">
              Get started — it&apos;s free
            </ButtonLink>
            <ButtonLink href="/sign-in" size="lg" variant="secondary">
              I have an account
            </ButtonLink>
          </div>
        </div>
      </section>

      <section className="grid gap-4 pb-16 sm:grid-cols-2 lg:grid-cols-4">
        {features.map(({ icon: Icon, title, text }) => (
          <article key={title} className="rounded-3xl border-2 border-line p-5">
            <Icon className="mb-3 size-8 text-brand" aria-hidden="true" />
            <h2 className="font-extrabold">{title}</h2>
            <p className="text-sm text-ink-muted">{text}</p>
          </article>
        ))}
      </section>
    </main>
  );
}
