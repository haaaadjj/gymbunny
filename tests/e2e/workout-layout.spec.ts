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
  const bench = page.locator("article").first();
  await bench.getByLabel("Weight (kg)", { exact: true }).fill("40");
  await bench.getByLabel("Repetitions").fill("12");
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
    await button(title).click();
    await expect(page.getByRole("dialog", { name: title })).toBeVisible();
    await page.screenshot({ path: test.info().outputPath(title + ".png") });
    await button("Close").click();
    await button("Workout Menu").click();
  }
  await button("Close").click();
  await button("Complete Set 1").click();
  await button("Edit Set 1 Values").click();
  await page.getByLabel("Weight (kg)", { exact: true }).fill("37.5");
  await button("Done").click();
  await expect(page.getByText(/Actual · 37.5 kg/)).toBeVisible();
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
  await button("Add Set").click();
  await button("Next Exercise").click();
  await expect(page.locator(".focus-target")).toContainText("Assistance");
  await button("Next Exercise").click();
  await expect(page.locator(".focus-target")).toContainText("Added Weight");
  await button("Previous Exercise").click();
  await expect(
    page.getByRole("heading", { name: "Assisted Dip" }),
  ).toBeVisible();
});
