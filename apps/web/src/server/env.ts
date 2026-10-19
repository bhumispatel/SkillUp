import { resolve } from "node:path";
import { z } from "zod";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.url(),
  ANTHROPIC_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  /** Defaults to Claude Haiku 5.5 (see packages/tutoring). */
  TUTOR_MODEL: z.preprocess(emptyToUndefined, z.string().optional()),
  /** AI calls per learner per UTC day. Cached answers and lesson hints don't count. */
  TUTOR_DAILY_HINT_LIMIT: z.coerce.number().int().nonnegative().default(20),
  /** AI calls across all learners per UTC day: a hard ceiling on daily spend. 0 turns AI off. */
  TUTOR_GLOBAL_DAILY_AI_LIMIT: z.coerce.number().int().nonnegative().default(1000),
  CONTENT_DIR: z.string().default(resolve(process.cwd(), "../../content")),
});

export type Env = z.infer<typeof envSchema>;

/** Every supported environment variable (kept in sync with docs/TECHNICAL_OVERVIEW.md by a test). */
export const ENV_VARIABLES = Object.keys(envSchema.shape);

let cached: Env | null = null;

/** Validated server configuration. Fails fast with a readable message when something is missing. */
export function getEnv(): Env {
  if (cached) return cached;
  const parsed = envSchema.safeParse(process.env);
  if (!parsed.success) {
    throw new Error(`Invalid environment configuration (see .env.example):\n${z.prettifyError(parsed.error)}`);
  }
  cached = parsed.data;
  return cached;
}
