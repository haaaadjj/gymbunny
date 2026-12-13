import { test, expect } from "@playwright/test";
test("compact targets and corrections fit 320px", async ({ page }) => {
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
  await page.setViewportSize({ width: 320, height: 700 });
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  await page.getByRole("link", { name: "New Routine" }).click();
  await page.getByLabel("Routine name").fill("Push Day");
  await button("Create Routine").click();
  for (const name of ["Barbell Bench Press", "Assisted Dip", "Chin-Up"]) {
    await page.getByRole("link", { name: "Add Exercise" }).click();
    await page.getByLabel("Search exercises").fill(name);
    await page
      .getByRole("link", { name: new RegExp("^" + name) })
      .first()
      .click();
    await button("Add Exercise").click();
  }
  await page.getByRole("button", { name: /^Edit Barbell Bench Press/ }).click();
  const bench = page.getByRole("dialog");
  await bench.getByLabel("Weight (kg)", { exact: true }).fill("40");
  await bench.getByLabel("Repetitions").fill("12");
  await button("Done").click();
  await button("Save").click();
  await button("Start Workout").click();
  await expect(page.getByRole("progressbar")).toHaveJSProperty("value", 0);
  await expect(button("Previous Exercise")).toHaveCount(0);
  await button("Workout Menu").click();
  await page.screenshot({ path: test.info().outputPath("menu.png") });
  for (const title of [
    "Rest Duration",
    "Exercise Notes",
    "Workout Details",
    "Reorder Exercise",
    "Substitute Exercise",
  ]) {
    if (["Rest Duration", "Exercise Notes", "Reorder Exercise"].includes(title))
      await button("Exercise Options").click();
    await button(title).click();
    await expect(page.getByRole("dialog", { name: title })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(title + ".png") });
    await button("Close").click();
    await button("Workout Menu").click();
  }
  await button("Close").click();
  await button("Add Set").click();
  await button("Add Set").click();
  await button("Skip Set 2").click();
  await expect(button("Skip Set 1")).toBeVisible();
  await button("Complete Set 1").click();
  await button("Pause").click();
  await button("Partial Set 1").click();
  await button("Save Changes").click();
  await expect(button("Resume")).toBeVisible();
  await button("Skip Set 1").click();
  await expect(page.getByText("2 of 5 sets logged")).toBeVisible();
  await button("Skip Set 1").click();
  await expect(page.getByText("1 of 5 sets logged")).toBeVisible();
  await button("Complete Set 1").click();
  await button("Edit Set 1 Values").click();
  await page.getByLabel("Weight (kg)", { exact: true }).fill("37.5");
  await page.screenshot({ path: test.info().outputPath("edit.png") });
  await button("Save Changes").click();
  await expect(
    button("Edit Set 1 Values").filter({ hasText: "37.5" }),
  ).toBeVisible();
  for (const colorScheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await page.screenshot({
      path: test.info().outputPath("weighted-" + colorScheme + ".png"),
      fullPage: true,
    });
  }
  await button("Timer Settings").click();
  await expect(page.getByLabel("Rest duration (s)")).toBeVisible();
  await button("Close").click();
  await button("Edit Set 2 Values").click();
  await button("Remove Set").click();
  await expect(button("Edit Set 3 Values")).toHaveCount(0);
  await button("Next Exercise").click();
  await expect(page.locator(".focus-target")).toContainText("Assistance");
  await button("Next Exercise").click();
  await expect(page.locator(".focus-target")).toContainText("Added Weight");
  await button("Previous Exercise").click();
  await expect(
    page.getByRole("heading", { name: "Assisted Dip" }),
  ).toBeVisible();
});
