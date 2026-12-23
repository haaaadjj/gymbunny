import { test, expect } from "@playwright/test";

test("Modern planning and Legacy editing share routines, schedules and favorites", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const checkWidth = async () => {
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
  };
  await page.emulateMedia({ colorScheme: "light" });
  const password = crypto.randomUUID();
  await page.goto("/auth");
  await button("Create an Account").click();
  await page.getByLabel("Username").fill("plan_" + password.slice(0, 8));
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await button("Create Account").click();
  await expect(
    page.getByRole("heading", { name: "Today", exact: true }),
  ).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Main" });
  await expect(nav.getByRole("link")).toHaveText([
    "Home",
    "Plan",
    "Routines",
    "Progress",
  ]);
  await nav.getByText("Routines").click();
  await page.getByRole("link", { name: "Create Routine" }).click();
  await button("Routine Appearance").click();
  await button("Bunny").click();
  await button("Red").click();
  await expect(button("Bunny")).toHaveAttribute("aria-pressed", "true");
  await button("Done").click();
  await page.getByLabel("Routine name").fill("Planning Test");
  await checkWidth();
  await button("Create Routine").click();
  await page.getByRole("button", { name: "Add Exercise" }).click();
  await page.getByRole("link", { name: "Open Exercise Library" }).click();
  await page.getByLabel("Search exercises").fill("Ab Wheel Rollout");
  await page.getByRole("link", { name: /Ab Wheel Rollout/ }).click();
  await button("Add Favorite").click();
  await button("Add Exercise").click();
  await button("Edit Ab Wheel Rollout").click();
  await page.getByLabel("Repetitions").fill("8");
  await button("Add Set").click();
  await page.getByLabel("Repetitions").last().fill("12");
  await button("Remove Set 2").click();
  await button("Done").click();
  await button("Save").click();
  await expect(page.getByText(/1 set · 8 reps/i)).toBeVisible();
  await button("Edit Routine").click();
  await expect(
    page.locator(".appearance-button .routine-icon"),
  ).toHaveAttribute("aria-label", "Bunny, Red");
  await button("Edit Ab Wheel Rollout").click();
  await expect(page.getByLabel("Repetitions")).toHaveValue("8");
  await checkWidth();
  await page.setViewportSize({ width: 320, height: 700 });
  await page.emulateMedia({ colorScheme: "dark" });
  await button("Done").click();
  await page.getByText("Routine Appearance", { exact: true }).click();
  await checkWidth();
  await page.context().setOffline(true);
  await button("Flame").click();
  await expect(button("Flame")).toHaveAttribute("aria-pressed", "true");
  await button("Done").click();
  await button("Save").click();
  await expect(page.locator(".routine-heading .routine-icon")).toHaveAttribute(
    "aria-label",
    "Flame, Red",
  );
  await page.context().setOffline(false);
  await page.reload();
  await expect(page.locator(".routine-heading .routine-icon")).toHaveAttribute(
    "aria-label",
    "Flame, Red",
  );
  await button("Edit Routine").click();
  await page.getByLabel("Routine name").fill("Discard this");
  await button("Cancel").click();
  await button("Discard Changes").click();
  await page.getByRole("heading", { name: "Planning Test" }).waitFor();
  await button("Routine Options").click();
  await button("Duplicate").click();
  await expect(
    page.getByRole("heading", { name: "Planning Test (copy)" }),
  ).toBeVisible();
  await expect(page.locator(".routine-heading .routine-icon")).toHaveAttribute(
    "aria-label",
    "Flame, Red",
  );
  await button("Routine Options").click();
  await button("Delete Routine").click();
  const confirmation = page.getByRole("dialog", { name: "Delete Routine" });
  await confirmation.getByRole("button", { name: "Cancel" }).click();
  await expect(
    page.getByRole("heading", { name: "Planning Test (copy)" }),
  ).toBeVisible();
  await button("Routine Options").click();
  await button("Delete Routine").click();
  await confirmation.getByRole("button", { name: "Delete Routine" }).click();
  await expect(page).toHaveURL(/\/routines$/);
  await expect(page.getByRole("link", { name: /Planning Test/ })).toBeVisible();
  await checkWidth();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.emulateMedia({ colorScheme: "light" });
  await checkWidth();
  await nav.getByText("Plan").click();
  await expect(page.getByText("Saved Routines")).toHaveCount(0);
  await button("Schedule Workout").click();
  const sheet = page.getByRole("dialog", { name: "Schedule Workout" });
  await sheet
    .getByLabel("Routine", { exact: true })
    .selectOption({ label: "Planning Test" });
  await sheet.getByRole("button", { name: "Save Schedule" }).click();
  await expect(sheet).toHaveCount(0);
  await expect(button("Start Workout")).toBeVisible();

  await checkWidth();
  await page.goto("/settings#appearance");
  await button("Legacy").click();
  await expect(button("Legacy")).toHaveAttribute("aria-pressed", "true");
  await expect(nav.getByRole("link")).toHaveText([
    "Home",
    "Plan",
    "Exercises",
    "Progress",
  ]);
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
