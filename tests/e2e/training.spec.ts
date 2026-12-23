import { test, expect } from "@playwright/test";
test("username account plans, trains offline, reloads, syncs and edits history", async ({
  page,
  context,
  browser,
  baseURL,
}) => {
  const username = "runner_" + crypto.randomUUID().slice(0, 8),
    pwd = crypto.randomUUID();
  await page.goto("/auth");
  await page.getByRole("button", { name: "Create an Account" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(pwd);
  await page.getByLabel("Confirm password").fill(pwd);
  await page
    .getByRole("button", { name: "Create Account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Today", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "New Routine" }).click();
  await page.getByLabel("Routine name").fill("Strength A");
  await page.getByRole("button", { name: "Create Routine" }).click();
  await page.getByRole("button", { name: "Add Exercise" }).click();
  await page.getByRole("link", { name: "Open Exercise Library" }).click();
  await page.getByLabel("Search exercises").fill("Ab Wheel Rollout");
  await page.getByRole("link", { name: /Ab Wheel Rollout/ }).click();
  await page.getByRole("button", { name: "Add Favorite" }).click();
  await expect(
    page.getByRole("button", { name: "Remove Favorite" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add Exercise", exact: true }).click();
  const planButton = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await planButton("Edit Ab Wheel Rollout").click();
  await page.getByLabel("Repetitions").fill("8");
  await planButton("Done").click();
  await planButton("Save").click();
  await planButton("Routine Options").click();
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(
    page.getByRole("heading", { name: "Strength A (copy)", exact: true }),
  ).toBeVisible();
  await page.goto("/");
  await page.getByRole("button", { name: "Start Workout" }).click();
  await page.getByRole("dialog").getByRole("button", { name: "Done" }).click();
  await page.getByRole("button", { name: "Start Workout" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: /Strength A \(copy\)/ })
    .click();
  await expect(page.locator(".focus-bar strong")).toHaveText(
    "Strength A (copy)",
  );
  await page.goto("/");
  await page.getByRole("link", { name: /Strength A \(copy\)/ }).click();
  await planButton("Routine Options").click();
  await page.getByRole("button", { name: "Delete Routine" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Delete Routine" })
    .click();
  await expect(page).toHaveURL(/\/routines$/);
  await page.goto("/");
  await page.getByRole("button", { name: "Resume Workout" }).click();
  await expect(page.locator(".focus-bar strong")).toHaveText(
    "Strength A (copy)",
  );
  await page.getByRole("button", { name: "Workout Menu" }).click();
  await page.getByRole("button", { name: "Discard Workout" }).click();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Discard Workout" })
    .click();
  await expect(
    page.getByRole("heading", { name: "Today", exact: true }),
  ).toBeVisible();
  await page.goto("/plan");

  await page.getByRole("button", { name: "Schedule Workout" }).click();
  await page
    .getByLabel("Routine", { exact: true })
    .selectOption({ label: "Strength A" });
  await page.getByRole("button", { name: "Save Schedule" }).click();
  await page.getByRole("button", { name: "Start Workout" }).click();
  await expect(
    page.getByRole("button", { name: "Edit Set 1 Values" }),
  ).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.getByRole("button", { name: "Workout Menu" }).click();
  await page.getByText("Workout Details", { exact: true }).click();
  await page.getByLabel("Workout name").fill("Offline strength");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("button", { name: "Skip Set 1" }).click();
  await expect(
    page.getByRole("button", { name: "Skip Set 1", pressed: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Skip Set 1", pressed: true }).click();
  await page.getByRole("button", { name: "Complete Set 1" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.reload();
  await expect(page.locator(".focus-bar strong")).toHaveText(
    "Offline strength",
  );
  await expect(
    page.getByRole("button", { name: "Complete Set 1", pressed: true }),
  ).toBeVisible();
  await page.setViewportSize({ width: 320, height: 700 });
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    await expect(page.getByRole("navigation", { name: "Main" })).toBeHidden();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: test.info().outputPath("active-" + colorScheme + ".png"),
    });
  }
  await page.getByRole("button", { name: "Partial Set 1" }).click();
  await page.getByRole("button", { name: "Decrease reps" }).click();
  await page.getByRole("button", { name: "Save Changes", exact: true }).click();
  await expect(
    page
      .getByRole("button", { name: "Edit Set 1 Values" })
      .filter({ hasText: "6" })
      .first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add Set" }).click();
  await page.getByRole("button", { name: "Workout Menu" }).click();
  await page.getByText("Substitute Exercise", { exact: true }).click();
  await page.getByLabel("Search exercises").fill("Battle Ropes");
  await page.getByRole("button", { name: /Battle Ropes/ }).click();
  await page.getByRole("button", { name: "Replace Remaining Sets" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(
    page
      .getByRole("button", { name: "Edit Set 1 Values" })
      .filter({ hasText: "6" })
      .first(),
  ).toBeVisible();
  await page.getByRole("button", { name: "Next Exercise" }).click();
  await expect(
    page.getByRole("heading", { name: "Battle Ropes" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Battle Ropes" }),
  ).toBeVisible();
  await expect(page.getByText("Exercise 2 of 2")).toBeVisible();
  await page
    .getByRole("heading", { name: "Battle Ropes" })
    .locator("xpath=ancestor::article")
    .getByRole("button", { name: "Complete Set 1" })
    .click();
  await expect(
    page.getByRole("button", { name: "Complete Set 1", pressed: true }),
  ).toBeVisible();
  await page.screenshot({
    path: test.info().outputPath("timed-rest.png"),
    fullPage: true,
  });
  await page
    .getByRole("button", { name: "Finish Workout", exact: true })
    .click();
  await page.getByLabel("Use This Replacement in My Routine").check();
  await page
    .getByRole("button", { name: /Edit next target/ })
    .first()
    .click();
  await page.getByRole("button", { name: "Increase reps" }).click();
  await planButton("Done").click();
  await page.getByRole("button", { name: "Save & Update Routine" }).click();
  await page.getByRole("link", { name: /Offline strength/ }).click();
  await expect(page.getByLabel("Workout name")).toHaveCount(0);
  await page.getByRole("button", { name: "Edit Workout" }).click();
  await page.getByLabel("Workout name").fill("Logged strength");
  await page.getByLabel("Repetitions").fill("10");
  await context.setOffline(false);
  await page.getByRole("link", { name: "Profile and Settings" }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByRole("link", { name: /Appearance/ }).click();
  await page.getByLabel("Theme", { exact: true }).selectOption("dark");
  await page.getByRole("button", { name: "Red", exact: true }).click();
  await page.goto("/settings#training");
  await page.getByLabel("Weight unit").selectOption("lb");
  await page.goto("/settings#sync");
  await expect(page.getByRole("status")).toContainText("Synced · 0 pending", {
    timeout: 45000,
  });
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign Out" }).click();
  await expect(
    page.getByRole("heading", { name: "Today", exact: true }),
  ).toBeVisible();
  const fresh = await browser.newContext({
    baseURL,
    viewport: { width: 390, height: 844 },
  });
  const other = await fresh.newPage();
  await other.goto("/auth");
  await other.getByLabel("Username").fill(username.toUpperCase());
  await other.getByLabel("Password", { exact: true }).fill(pwd);
  await other.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(
    other.getByRole("heading", { name: "Today", exact: true }),
  ).toBeVisible();
  await other.getByRole("link", { name: "Progress", exact: true }).click();
  await expect(
    other.getByRole("link", { name: /Logged strength/ }),
  ).toBeVisible();
  expect(
    await other.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await other.getByRole("button", { name: "Chart Settings" }).click();
  await expect(other.getByLabel("Measurement")).toBeVisible();
  await other.goto("/settings");
  await expect(other.getByRole("button", { name: "Sign Out" })).toBeVisible();
  await other.getByRole("link", { name: /Appearance/ }).click();
  const legacy = other.getByRole("button", { name: "Legacy", exact: true });
  await legacy.click();
  await expect(legacy).toHaveAttribute("aria-pressed", "true");
  await other.getByRole("link", { name: "Progress", exact: true }).click();
  await expect(other.getByLabel("Measurement")).toBeVisible();
  await other.getByRole("link", { name: /Logged strength/ }).click();
  await expect(other.getByLabel("Workout name")).toHaveValue("Logged strength");
  await other.goto("/");
  await other.getByRole("link", { name: /Strength A/ }).click();
  other.once("dialog", async (d) => {
    expect(d.message()).toContain("1 linked schedule");
    await d.accept();
  });
  await other.getByRole("button", { name: "Delete Routine" }).click();
  await expect(other).toHaveURL(/plan$/);
  await other.getByRole("link", { name: "Progress", exact: true }).click();
  await expect(
    other.getByRole("link", { name: /Logged strength/ }),
  ).toBeVisible();
  await fresh.close();
});
