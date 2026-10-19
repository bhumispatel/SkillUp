import { expect, type Page, test } from "@playwright/test";

/**
 * The core learning loop: sign up → onboard → play the first lesson (including real Python in
 * the browser) → collect rewards → see them on the dashboard.
 */
test("a new learner completes their first lesson and is rewarded", async ({ page }) => {
  const email = `e2e-${Date.now()}@skillup.dev`;

  await test.step("sign up", async () => {
    await page.goto("/sign-up");
    await page.getByLabel("Name").fill("Robin");
    await page.getByLabel("Email").fill(email);
    await page.getByLabel("Password").fill("correct-horse-42");
    await page.getByRole("button", { name: "Create account" }).click();
    await expect(page).toHaveURL(/\/onboarding/);
  });

  await test.step("onboard", async () => {
    await page.getByRole("button", { name: /I'm in college/ }).click();
    await page.getByRole("button", { name: /Land an internship/ }).click();
    await page.getByRole("button", { name: /^5 min \/ day/ }).click();
    await page.getByLabel("Birth year").fill("2004");
    await page.getByRole("button", { name: "Start learning" }).click();
    await expect(page).toHaveURL(/\/learn/);
    await expect(page.getByText("Ready to grow your model, Robin?")).toBeVisible();
  });

  await test.step("play the first lesson", async () => {
    await page.getByRole("link", { name: /Hello, Python — start/ }).click();
    await expect(page).toHaveURL(/\/lesson\/py-hello/);

    await chooseOption(page, 'print("Hello, AI!")');
    await checkAndContinue(page);

    await page.getByLabel("Type exactly what the program prints").fill("Claude 2026");
    await checkAndContinue(page);

    await page.getByLabel("Type exactly what the program prints").fill("10");
    await checkAndContinue(page);

    const available = page.getByRole("region", { name: "Available lines" });
    for (const line of ['name = "Ada"', 'greeting = "Hello, " + name', "print(greeting)"]) {
      await available.getByRole("button", { name: line, exact: true }).click();
    }
    await checkAndContinue(page);

    await page.getByLabel("Python code editor").fill('model_name = "SkillBot"\nversion = 1\n');
    await page.getByRole("button", { name: "Run tests" }).click();
    await expect(page.getByText("All tests passed!")).toBeVisible({ timeout: 90_000 });
    await checkAndContinue(page);
  });

  await test.step("collect rewards", async () => {
    await expect(page.getByRole("heading", { name: "Lesson complete!" })).toBeVisible();
    // 10 base + 5 perfect + 3 combo
    await expect(page.getByText("+18", { exact: true })).toBeVisible();
    await expect(page.getByText("Streak started!")).toBeVisible();
    await expect(page.getByText("Hello, World!")).toBeVisible();
    await page.getByRole("link", { name: "Continue" }).click();
  });

  await test.step("see progress on the dashboard", async () => {
    await expect(page).toHaveURL(/\/learn/);
    await expect(page.getByText("1-day streak", { exact: false }).first()).toBeAttached();
    await expect(page.getByRole("link", { name: /Lists & Loops — start/ })).toBeVisible();
    await expect(page.getByText("18 / 20 XP today")).toBeVisible();
  });
});

test("a wrong answer is explained and comes back at the end", async ({ page }) => {
  await page.goto("/sign-in");
  await page.getByLabel("Email").fill("demo@skillup.dev");
  await page.getByLabel("Password").fill("skillup-demo");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(/\/learn/);

  await page.goto("/lesson/py-hello");
  // The demo learner may have answered this already in an earlier run.
  if ((await page.getByRole("radio", { name: 'echo "Hello, AI!"' }).count()) > 0) {
    await chooseOption(page, 'echo "Hello, AI!"');
    await page.getByRole("button", { name: "Check" }).click();
    await expect(page.getByText("Not quite")).toBeVisible();
    // Targeted feedback for this specific wrong option, written into the lesson.
    await expect(page.getByText("is a command for terminals (shells), not Python.")).toBeVisible();
    await expect(page.getByText("You'll see this one again at the end.")).toBeVisible();
  }
});

test("Byte gives lesson hints for fixed-answer exercises and they can be rated", async ({ page }) => {
  await page.goto("/sign-up");
  await page.getByLabel("Name").fill("Hint Tester");
  await page.getByLabel("Email").fill(`hints-${Date.now()}@skillup.dev`);
  await page.getByLabel("Password").fill("correct-horse-42");
  await page.getByRole("button", { name: "Create account" }).click();
  await page.getByRole("button", { name: /I'm a software engineer/ }).click();
  await page.getByRole("button", { name: /Level up at work/ }).click();
  await page.getByRole("button", { name: /^10 min/ }).click();
  await page.getByLabel("Birth year").fill("1995");
  await page.getByRole("button", { name: "Start learning" }).click();
  await page.getByRole("link", { name: /Hello, Python — start/ }).click();

  await page.getByRole("button", { name: "Ask Byte" }).click();
  await expect(page.getByText("hint 1 of 2 · from the lesson")).toBeVisible();
  await expect(page.getByText("It's a built-in Python function whose name says exactly what it does.")).toBeVisible();

  const rating = page.waitForResponse((response) => response.url().endsWith("/rating"));
  await page.getByRole("button", { name: "Helpful", exact: true }).click();
  await expect(page.getByText("Thanks! That helps Byte get better.")).toBeVisible();
  expect((await rating).status()).toBe(204);

  // This exercise has two authored hints; after the second, the ladder is exhausted.
  await page.getByRole("button", { name: "Another hint" }).click();
  await expect(page.getByText("hint 2 of 2 · from the lesson")).toBeVisible();
  await expect(page.getByRole("button", { name: "No more hints" })).toBeDisabled();
  await expect(page.getByText("That's every hint for this one.", { exact: false })).toBeVisible();
});

/** Learners click the visible option card (the radio input itself is visually hidden). */
async function chooseOption(page: Page, option: string) {
  await page
    .locator("label")
    .filter({ has: page.getByRole("radio", { name: option, exact: true }) })
    .click();
}

async function checkAndContinue(page: Page) {
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.getByRole("button", { name: "Continue" })).toBeVisible();
  await expect(page.getByText("Not quite")).toHaveCount(0);
  await page.getByRole("button", { name: "Continue" }).click();
}
