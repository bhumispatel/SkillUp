/**
 * Smoke test for the AI tutor: sends two real requests to Claude (a level-3 hint and an
 * "explain my error") and prints the answers, token usage and estimated cost.
 * Doesn't touch the database. Costs a fraction of a cent.
 *
 *   pnpm tutor:smoke
 */
import { loadRootEnv } from "@skillup/db";
import { HelpGenerationError, type HelpRequest } from "@skillup/tutoring";
import { ClaudeHelpGenerator, DEFAULT_TUTOR_MODEL } from "@skillup/tutoring/infrastructure";

loadRootEnv();

// USD per million tokens (prompts ≤100K tokens). Check current pricing before relying on it.
const PRICES: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
};

const exercise: HelpRequest["exercise"] = {
  id: "smoke-add",
  type: "code",
  prompt: "Write a function `add(a, b)` that returns the sum of a and b.",
  code: "def add(a, b):\n    pass",
  starter: "def add(a, b):\n    pass",
  referenceAnswer: "def add(a, b):\n    return a + b",
  authoredHints: ["Use return.", "Add the two parameters."],
};

const requests: Array<{ label: string; request: HelpRequest }> = [
  {
    label: "Hint (level 3)",
    request: {
      kind: "hint",
      learnerId: "smoke-test",
      sessionId: "smoke-test",
      ageBand: "teen",
      hintLevel: 3,
      lesson: { title: "Functions", objective: "Write functions that return values" },
      exercise,
      learnerAttempt: "def add(a, b):\n    print(a + b)",
    },
  },
  {
    label: "Explain my error",
    request: {
      kind: "explain_error",
      learnerId: "smoke-test",
      sessionId: "smoke-test",
      ageBand: "adult",
      hintLevel: 1,
      lesson: { title: "Functions", objective: "Write functions that return values" },
      exercise,
      learnerAttempt: "def add(a, b):\n    return a + c",
      errorOutput: "NameError: name 'c' is not defined",
    },
  },
];

async function main(): Promise<void> {
  const apiKey = process.env.ANTHROPIC_API_KEY;
  if (!apiKey) {
    console.error("✖ ANTHROPIC_API_KEY is empty. Add it to the .env file at the repo root, then run again.");
    process.exit(1);
  }
  const model = process.env.TUTOR_MODEL || DEFAULT_TUTOR_MODEL;
  const generator = new ClaudeHelpGenerator({ apiKey, model });
  const price = PRICES[model];
  let totalCost = 0;
  console.log(`Model: ${model}\n`);

  for (const { label, request } of requests) {
    console.log(`── ${label} ──`);
    let text = "";
    try {
      for await (const event of generator.generate(request)) {
        if (event.type === "text") {
          text += event.text;
          process.stdout.write(event.text);
        } else {
          const { inputTokens, outputTokens, latencyMs } = event.usage;
          const cost = price ? (inputTokens * price.input + outputTokens * price.output) / 1_000_000 : null;
          if (cost !== null) totalCost += cost;
          console.log(
            `\n\n   tokens in/out: ${inputTokens}/${outputTokens} · ${latencyMs} ms` +
              (cost !== null ? ` · ≈ $${cost.toFixed(5)}` : ""),
          );
        }
      }
    } catch (error) {
      const reason = error instanceof HelpGenerationError ? error.reason : "unknown";
      console.error(`\n✖ Failed (${reason}): ${error instanceof Error ? error.message : String(error)}`);
      if (reason === "misconfigured") console.error("  Check the API key and that your account can use this model.");
      process.exit(1);
    }
    if (!text.trim()) {
      console.error("✖ Empty answer");
      process.exit(1);
    }
    if (request.kind === "hint" && text.includes("return a + b")) {
      console.warn("⚠ The hint revealed the full solution; check the prompt rules.");
    }
    console.log("");
  }
  console.log(`✔ The AI tutor works.${totalCost ? ` Total ≈ $${totalCost.toFixed(5)}.` : ""}`);
}

main().catch((error: unknown) => {
  console.error("✖ Smoke test crashed:", error);
  process.exit(1);
});
