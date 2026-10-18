/**
 * Creates a ready-to-use demo learner. Safe to run repeatedly.
 *   Email:    demo@skillup.dev
 *   Password: skillup-demo
 */
import { loadRootEnv } from "@skillup/db";

loadRootEnv();
const { getAuth, getContainer } = await import("../src/server/container");

const DEMO = { email: "demo@skillup.dev", password: "skillup-demo", name: "Demo Learner" };

async function main(): Promise<void> {
  const auth = getAuth();
  let userId: string;
  try {
    const created = await auth.api.signUpEmail({ body: DEMO });
    userId = created.user.id;
    console.log(`✔ Created user ${DEMO.email}`);
  } catch {
    const signedIn = await auth.api.signInEmail({ body: { email: DEMO.email, password: DEMO.password } });
    userId = signedIn.user.id;
    console.log(`• User ${DEMO.email} already exists`);
  }

  const result = await getContainer().identity.onboard.execute({
    learnerId: userId,
    displayName: "Demo",
    persona: "builder",
    careerGoal: "land_internship",
    birthYear: 2004,
    dailyGoalMinutes: 10,
    gamificationMode: "balanced",
    timeZone: Intl.DateTimeFormat().resolvedOptions().timeZone,
  });
  if (result.ok) console.log("✔ Onboarded demo learner");
  else if (result.error.code === "already_onboarded") console.log("• Demo learner already onboarded");
  else throw new Error(result.error.message);

  console.log(`\nSign in at ${process.env.BETTER_AUTH_URL} with ${DEMO.email} / ${DEMO.password}`);
}

main()
  .then(() => process.exit(0))
  .catch((error: unknown) => {
    console.error("✖ Seed failed:", error);
    process.exit(1);
  });
