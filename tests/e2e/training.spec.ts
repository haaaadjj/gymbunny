import { test, expect } from "@playwright/test";
test("username account plans, trains offline, reloads, syncs and edits history", async ({
  page,
  context,
  browser,
}) => {
  const username = "runner_" + crypto.randomUUID().slice(0, 8),
    pwd = crypto.randomUUID();
  await page.goto("/auth");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(pwd);
  await page.getByLabel("Confirm password").fill(pwd);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Training overview" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "New routine" }).click();
  await page.getByLabel("Routine name").fill("Strength A");
  await page.getByRole("button", { name: "Create routine" }).click();
  await page.getByRole("link", { name: "Add exercise" }).click();
  await page.getByLabel("Search exercises").fill("Ab Wheel Rollout");
  await page.getByRole("link", { name: /Ab Wheel Rollout/ }).click();
  await page.getByRole("button", { name: "Add favorite" }).click();
  await expect(
    page.getByRole("button", { name: "Remove favorite" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Add exercise", exact: true }).click();
  await page.getByLabel("Repetitions").fill("8");
  await page.getByRole("button", { name: "Duplicate" }).click();
  await expect(
    page.getByRole("heading", { name: "Strength A (copy)", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Workout plan" }).click();
  await page.getByRole("button", { name: "Schedule workout" }).click();
  await page
    .getByLabel("Routine", { exact: true })
    .selectOption({ label: "Strength A" });
  await page.getByRole("button", { name: "Save schedule" }).click();
  await page.getByRole("button", { name: "Start workout" }).click();
  await expect(page.getByText("Target · 8 reps")).toBeVisible();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.getByLabel("Workout name").fill("Offline strength");
  await page.getByLabel("Repetitions").fill("9");
  await page.getByRole("button", { name: "Complete set 1" }).click();
  await expect(page.getByRole("button", { name: "Pause" })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Workout name")).toHaveValue("Offline strength");
  await expect(page.getByLabel("Repetitions")).toHaveValue("9");
  await page.getByRole("button", { name: "Finish workout" }).click();
  await page.getByRole("link", { name: /Offline strength/ }).click();
  await page.getByLabel("Workout name").fill("Logged strength");
  await page.getByLabel("Repetitions").fill("10");
  await context.setOffline(false);
  await page.getByRole("link", { name: "Profile and settings" }).click();
  await page.getByLabel("Theme", { exact: true }).selectOption("dark");
  await page.getByRole("button", { name: "Red", exact: true }).click();
  await page.getByLabel("Weight unit").selectOption("lb");
  await expect(page.getByRole("status")).toContainText("Synced · 0 pending", {
    timeout: 45000,
  });
  await page.getByRole("button", { name: "Sign out" }).click();
  await expect(
    page.getByRole("heading", { name: "Training overview" }),
  ).toBeVisible();
  const fresh = await browser.newContext({
    baseURL: "http://127.0.0.1:4173",
    viewport: { width: 390, height: 844 },
  });
  const other = await fresh.newPage();
  await other.goto("/auth");
  await other.getByLabel("Username").fill(username.toUpperCase());
  await other.getByLabel("Password", { exact: true }).fill(pwd);
  await other.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    other.getByRole("heading", { name: "Training overview" }),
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
  await fresh.close();
});
