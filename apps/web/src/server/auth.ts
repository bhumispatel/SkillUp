import type { Database } from "@skillup/db";
import { identityTables } from "@skillup/identity/infrastructure";
import { betterAuth } from "better-auth";
import { drizzleAdapter } from "better-auth/adapters/drizzle";

/** Better Auth handles credentials and sessions; SkillUp's Learner profile shares the user's id. */
export function createAuth(db: Database, options: { secret: string; baseURL: string }) {
  return betterAuth({
    appName: "SkillUp",
    secret: options.secret,
    baseURL: options.baseURL,
    database: drizzleAdapter(db, {
      provider: "pg",
      schema: {
        user: identityTables.user,
        session: identityTables.session,
        account: identityTables.account,
        verification: identityTables.verification,
      },
    }),
    emailAndPassword: { enabled: true, minPasswordLength: 8, autoSignIn: true },
    session: { expiresIn: 60 * 60 * 24 * 30 },
  });
}

export type Auth = ReturnType<typeof createAuth>;
