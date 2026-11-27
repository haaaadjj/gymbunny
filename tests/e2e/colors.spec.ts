import { test, expect } from "@playwright/test";

test("neutral surfaces and readable accents follow appearance independently", async ({
  page,
}) => {
  await page.goto("/settings");
  await page.getByRole("button", { name: "Legacy", exact: true }).click();
  for (const [mode, background, card, meta] of [
    ["dark", "rgb(0, 0, 0)", "rgb(20, 20, 20)", "#000000"],
    ["light", "rgb(247, 247, 247)", "rgb(255, 255, 255)", "#f7f7f7"],
  ]) {
    await page.getByLabel("Theme", { exact: true }).selectOption(mode);
    for (const [hex, fill, foreground] of [
      ["#C74750", "rgb(199, 71, 80)", "rgb(255, 255, 255)"],
      ["#ffffff", "rgb(255, 255, 255)", "rgb(0, 0, 0)"],
      ["#000000", "rgb(0, 0, 0)", "rgb(255, 255, 255)"],
    ]) {
      if (hex === "#C74750")
        await page.getByRole("button", { name: "Red", exact: true }).click();
      else {
        await page.getByLabel("Custom hex color").fill(hex);
        await page.getByRole("button", { name: "Apply Color" }).click();
      }
      await expect(page.locator("body")).toHaveCSS(
        "background-color",
        background,
      );
      await expect(page.locator(".panel").first()).toHaveCSS(
        "background-color",
        card,
      );
      await expect(page.locator('meta[name="theme-color"]')).toHaveAttribute(
        "content",
        meta,
      );
      await page.getByRole("link", { name: "Home", exact: true }).click();
      const start = page.getByRole("button", {
        name: "Start Workout",
        exact: true,
      });
      await expect(start).toHaveCSS("background-color", fill);
      await expect(start).toHaveCSS("color", foreground);
      await page.getByRole("link", { name: "Profile and Settings" }).click();
      await page.getByRole("link", { name: "Settings", exact: true }).click();
    }
  }
  await page.getByLabel("Theme", { exact: true }).selectOption("system");
  await page.emulateMedia({ colorScheme: "dark" });
  await expect(page.locator("body")).toHaveCSS(
    "background-color",
    "rgb(0, 0, 0)",
  );
});
