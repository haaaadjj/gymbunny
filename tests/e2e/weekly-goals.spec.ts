import { expect, test } from "@playwright/test";

test("personal goals persist offline and distinguish this week from next Monday", async ({
  page,
  context,
}) => {
  const password = crypto.randomUUID();
  await page.goto("/auth");
  await page.getByRole("button", { name: "Create an Account" }).click();
  await page.getByLabel("Username").fill("goal_" + password.slice(0, 8));
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page
    .getByRole("button", { name: "Create Account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Today", exact: true }),
  ).toBeVisible();
  await page.goto("/settings#weekly-goal");

  const goal = page.getByRole("combobox", {
    name: "Weekly Workout Goal",
    exact: true,
  });
  const timing = page.locator("#weekly-goal-timing");
  await expect(goal).toBeFocused();
  await expect(timing).toContainText("This week’s goal is 3 days.");
  await goal.selectOption("3");
  await expect(timing).toContainText("Changes start");
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await goal.selectOption("1");
  await expect(timing).toContainText("This week’s goal is 3 days.");
  await expect(timing).toContainText(/changes to 1 day on Monday/);
  await page.reload();
  await expect(goal).toHaveValue("1");
  await expect(timing).toContainText(/changes to 1 day on Monday/);

  await page.goto("/settings#appearance");
  await page.getByRole("button", { name: "Legacy", exact: true }).click();
  await expect(goal).toHaveValue("1");
  await goal.selectOption("7");
  await expect(timing).toContainText(/changes to 7 days on Monday/);
  await context.setOffline(false);
  await page.getByRole("button", { name: "Retry Synchronization" }).click();
  await expect(page.getByRole("status")).toContainText("Synced · 0 pending", {
    timeout: 45000,
  });
});
