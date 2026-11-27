import { test, expect } from "@playwright/test";

test("Modern planning and Legacy editing share routines, schedules and favorites", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const password = crypto.randomUUID();
  await page.goto("/auth");
  await button("Create an Account").click();
  await page.getByLabel("Username").fill("plan_" + password.slice(0, 8));
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await button("Create Account").click();
  await page.getByRole("link", { name: "New Routine" }).click();
  await page.getByLabel("Routine name").fill("Planning Test");
  await button("Create Routine").click();
  await page.getByRole("link", { name: "Add Exercise" }).click();
  await page.getByLabel("Search exercises").fill("Ab Wheel Rollout");
  await page.getByRole("link", { name: /Ab Wheel Rollout/ }).click();
  await button("Add Favorite").click();
  await button("Add Exercise").click();
  await page.getByLabel("Repetitions").fill("8");
  await button("Done Editing").click();
  await expect(page.getByText(/1 set · 8 reps/i)).toBeVisible();
  await button("Edit Routine").click();
  await expect(page.getByLabel("Repetitions")).toHaveValue("8");
  await button("Duplicate").click();
  await expect(
    page.getByRole("heading", { name: "Planning Test (copy)" }),
  ).toBeVisible();
  await button("Delete Routine").click();
  const confirmation = page.getByRole("dialog", { name: "Delete Routine" });
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("heading", { name: "Planning Test (copy)" }),
  ).toBeVisible();
  await button("Delete Routine").click();
  await confirmation.getByRole("button", { name: "Delete Routine" }).click();
  await expect(page).toHaveURL(/\/plan$/);
  await button("Schedule Workout").click();
  const sheet = page.getByRole("dialog", { name: "Schedule Workout" });
  await sheet
    .getByLabel("Routine", { exact: true })
    .selectOption({ label: "Planning Test" });
  await sheet.getByRole("button", { name: "Save Schedule" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(button("Start Workout")).toBeVisible();

  await page.goto("/settings");
  await button("Legacy").click();
  await expect(button("Legacy")).toHaveAttribute("aria-pressed", "true");
  await page.goto("/plan");
  await button("Schedule Workout").click();
  await expect(page.getByLabel("Routine", { exact: true })).toBeVisible();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await button("Close").click();
  await page
    .getByRole("link", { name: /Planning Test/ })
    .first()
    .click();
  await expect(page.getByLabel("Repetitions")).toHaveValue("8");
  await page.goto("/exercises");
  await button("Favorites").click();
  await expect(
    page.getByRole("link", { name: /Ab Wheel Rollout/ }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Custom Exercise" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Test Lift");
  await button("Save Exercise").click();
  await expect(page.getByRole("heading", { name: "Test Lift" })).toBeVisible();
  await page.goto("/exercises");
  await button("Custom").click();
  await expect(page.getByRole("link", { name: /Test Lift/ })).toBeVisible();
});
