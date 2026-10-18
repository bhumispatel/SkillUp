import { resolve } from "node:path";
import { z } from "zod";

const emptyToUndefined = (value: unknown) => (value === "" ? undefined : value);

const envSchema = z.object({
  NODE_ENV: z.enum(["development", "test", "production"]).default("development"),
  DATABASE_URL: z.url(),
  BETTER_AUTH_SECRET: z.string().min(32, "BETTER_AUTH_SECRET must be at least 32 characters"),
  BETTER_AUTH_URL: z.url(),
  ANTHROPIC_API_KEY: z.preprocess(emptyToUndefined, z.string().optional()),
  TUTOR_MODEL: z.preprocess(emptyToUndefined, z.string().optional()),
  TUTOR_DAILY_HINT_LIMIT: z.coerce.number().int().positive().default(50),
  CONTENT_DIR: z.string().default(resolve(process.cwd(), "../../content")),
});

export type Env = z.infer<typeof envSchema>;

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
