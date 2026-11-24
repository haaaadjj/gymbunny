import { test, expect } from "@playwright/test";
test("appearance, text-only catalog and mobile shell survive offline reopening", async ({
  page,
  context,
}) => {
  await page.goto("/settings");
  await page.getByLabel("Theme", { exact: true }).selectOption("light");
  await page.getByLabel("Custom hex color").fill("#c74750");
  await page.getByRole("button", { name: "Apply color" }).click();
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-mode", "light");
  await expect(page.getByLabel("Custom hex color")).toHaveValue("#c74750");
  await page.getByRole("link", { name: "Exercises", exact: true }).click();
  await page.getByLabel("Search exercises").fill("Romanian Deadlift");
  await page
    .getByRole("link", { name: /Romanian Deadlift/ })
    .first()
    .click();
  await expect(
    page.getByRole("heading", { name: "How to perform" }),
  ).toBeVisible();
  expect(await page.locator("main video, main img").count()).toBe(0);
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "How to perform" }),
  ).toBeVisible();
  expect(
    await page.evaluate(async () => {
      const c = await caches.keys();
      for (const k of c)
        if (
          (await (await caches.open(k)).keys()).some((r) =>
            new URL(r.url).pathname.startsWith("/exercise-media/"),
          )
        )
          return true;
      return false;
    }),
  ).toBe(false);
});
