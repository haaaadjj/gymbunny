import { test, expect } from "@playwright/test";

test("completed routine colors identify one workout day on Home and Plan in both interfaces", async ({
  page,
}) => {
  const button = (name: string) =>
    page.getByRole("button", { name, exact: true });
  const pwd = crypto.randomUUID();
  await page.goto("/auth");
  await button("Create an Account").click();
  await page.getByLabel("Username").fill("days_" + pwd.slice(0, 8));
  await page.getByLabel("Password", { exact: true }).fill(pwd);
  await page.getByLabel("Confirm password").fill(pwd);
  await button("Create Account").click();
  await expect(
    page.getByRole("heading", { name: "Today", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Edit Weekly Workout Goal" }).click();
  await page
    .getByRole("combobox", { name: "Weekly Workout Goal", exact: true })
    .selectOption("1");
  await expect(page.locator("#weekly-goal-timing")).toContainText(
    "This week’s goal is 1 day.",
  );

  for (const color of ["Blue", "Red"]) {
    await page.goto("/routine/new");
    await page.getByLabel("Routine name").fill(color + " Day");
    await button("Routine Appearance").click();
    await button(color).click();
    await button("Done").click();
    await button("Create Routine").click();
    await page.getByRole("button", { name: "Add Exercise" }).click();
    await page.getByRole("link", { name: "Open Exercise Library" }).click();
    await page.getByLabel("Search exercises").fill("Ab Wheel Rollout");
    await page.getByRole("link", { name: /Ab Wheel Rollout/ }).click();
    await button("Add Exercise").click();
    await button("Save").click();
    await button("Start Workout").click();
    await button("Complete Set 1").click();
    await expect(button("Complete Set 1")).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    await button("Finish Workout").click();
    await button("Keep Current Routine").click();
    await expect(page.getByRole("heading", { name: "Progress" })).toBeVisible();
  }
  await page.setViewportSize({ width: 320, height: 700 });
  for (const style of ["Modern", "Legacy"]) {
    await page.goto("/settings");
    await expect(button("Sign Out")).toBeVisible();
    await page.goto("/settings#appearance");
    await button(style).click();
    await expect(button(style)).toHaveAttribute("aria-pressed", "true");
    for (const theme of ["light", "dark"]) {
      await page.getByLabel("Theme", { exact: true }).selectOption(theme);
      await expect(page.locator("html")).toHaveAttribute("data-mode", theme);
      await page.getByRole("link", { name: "Home", exact: true }).click();
      await expect(
        page.getByText(
          style === "Modern" ? "1 week in a row" : "1-Week Streak",
          { exact: true },
        ),
      ).toBeVisible();
      await expect(
        page.getByText(style === "Modern" ? "1/1 day" : "Goal achieved", {
          exact: true,
        }),
      ).toBeVisible();
      const trained = page.getByRole("link", { name: /completed:.*Day/ });
      await expect(trained).toHaveAttribute("aria-current", "date");
      const marker = trained.locator(".activity-date");
      await expect(marker).toHaveText(
        String(Number((await trained.getAttribute("href"))!.slice(-2))),
      );
      expect(
        await marker.evaluate(
          (el) => getComputedStyle(el, "::before").backgroundImage,
        ),
      ).toContain("conic-gradient");
      const bounds = await marker.boundingBox();
      expect(bounds?.width).toBe(bounds?.height);
      await page.screenshot({
        path: test.info().outputPath(style + "-" + theme + "-home.png"),
        fullPage: true,
      });
      await trained.click();
      await expect(page).toHaveURL(/\/plan\?day=/);
      await expect(
        page.getByRole("button", { name: /completed:.*Blue Day/ }),
      ).toHaveAttribute("aria-pressed", "true");
      await expect(
        page.getByRole("link", { name: "Completed · Red Day" }),
      ).toBeVisible();
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
      await page.screenshot({
        path: test.info().outputPath(style + "-" + theme + "-plan.png"),
        fullPage: true,
      });
      await page.goto("/settings#appearance");
    }
  }
});
