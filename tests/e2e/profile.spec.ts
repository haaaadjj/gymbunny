import { expect, test } from "@playwright/test";
test.use({
  isMobile: true,
  hasTouch: true,
  viewport: { width: 390, height: 844 },
});
test("renames an account and restores private weight measurements and estimates offline", async ({
  page,
  context,
}) => {
  const suffix = crypto.randomUUID().slice(0, 8),
    pw = crypto.randomUUID(),
    next = "new_" + suffix;
  await page.goto("/auth");
  await page.getByRole("button", { name: "Create an Account" }).click();
  await page.getByLabel("Username", { exact: true }).fill("old_" + suffix);
  await page.getByLabel("Password", { exact: true }).fill(pw);
  await page.getByLabel("Confirm password").fill(pw);
  await page
    .getByRole("button", { name: "Create Account", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Today", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Profile and Settings" }).click();
  await page.getByRole("link", { name: "Edit Profile", exact: true }).click();
  await page.getByText("Change Username", { exact: true }).click();
  await page.getByLabel("New username").fill(next);
  await page.getByLabel("Current password").fill(pw);
  await page.getByRole("button", { name: "Save Username" }).click();
  await expect(
    page.getByText("Your login username is now " + next + "."),
  ).toBeVisible();
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.getByRole("link", { name: "Privacy" }).click();
  await expect(
    page.getByRole("switch", { name: /Share current weight/ }),
  ).not.toBeChecked();
  await page
    .getByRole("link", { name: "Profile and Settings", exact: true })
    .click();
  await page.evaluate(async () => {
    await navigator.serviceWorker.ready;
  });
  await page.reload();
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
  await context.setOffline(true);
  await page.getByRole("link", { name: "Record Weight", exact: true }).click();
  await expect(page.getByLabel("Body weight (kg)")).toHaveAttribute(
    "inputmode",
    "decimal",
  );
  const dateField = page.locator("input[type=date]");
  expect(
    await dateField.evaluate(
      (el) =>
        el.getBoundingClientRect().right <=
        el.closest("form")!.getBoundingClientRect().right,
    ),
  ).toBe(true);
  await page.getByLabel("Body weight (kg)").fill("70");
  await page.getByRole("button", { name: "Record Weight" }).click();
  await expect(page.getByText("70 kg", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Edit Profile", exact: true }).click();
  await page.getByLabel("Height (cm)").fill("170");
  await page.getByLabel("Height (cm)").blur();
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await page
    .getByRole("link", { name: "Set Up Calculator", exact: true })
    .click();
  await page.getByLabel("Calculation mode").selectOption("estimate");
  await page.getByLabel("Age (years)").fill("30");
  await page.getByLabel("Age (years)").blur();
  await page
    .getByLabel("Sex parameter for the equation")
    .selectOption("female");
  await page.getByLabel("Activity level").selectOption("moderate");
  await page.reload();
  await expect(page.getByText("2250 kcal/day")).toBeVisible();
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await page.getByRole("link", { name: "History", exact: true }).click();

  await page.getByRole("button", { name: "Edit", exact: true }).click();
  await page.getByLabel("Body weight (kg)").fill("75");
  await page.getByRole("button", { name: "Save Measurement" }).click();
  await expect(page.getByText("75 kg", { exact: true })).toBeVisible();
  await expect(page.getByText("2327 kcal/day")).toBeVisible();
  for (const colorScheme of ["dark", "light"] as const) {
    await page.emulateMedia({ colorScheme });
    await page.setViewportSize({ width: 375, height: 812 });
    await expect(
      page.getByRole("heading", { name: "Profile", exact: true }),
    ).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBe(true);
    await expect(
      page.getByText("Add another measurement", { exact: false }),
    ).toBeVisible();
    await expect(page.getByRole("spinbutton")).toHaveCount(0);
    await expect(page.locator("body")).toHaveCSS(
      "background-color",
      colorScheme === "dark" ? "rgb(0, 0, 0)" : "rgb(247, 247, 247)",
    );
    await page
      .getByRole("link", { name: "Settings", exact: true })
      .scrollIntoViewIfNeeded();
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    const entry = await page
        .getByRole("link", { name: "Settings", exact: true })
        .boundingBox(),
      tabs = await page.locator("nav.tabs").boundingBox();
    expect(entry!.y + entry!.height).toBeLessThanOrEqual(tabs!.y);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: test.info().outputPath("profile-" + colorScheme + ".png"),
    });
  }
  await page.getByRole("link", { name: "Record Weight", exact: true }).click();
  await page.locator("input[type=date]").fill("2020-01-02");
  await page.getByLabel("Body weight (kg)").fill("72");
  await page.getByRole("button", { name: "Record Weight" }).click();
  await expect(
    page.getByText("+3 kg since previous · +3 kg overall"),
  ).toBeVisible();
  await expect(page.locator(".recharts-line-dot")).toHaveCount(2);
  await page.getByRole("link", { name: "History", exact: true }).click();
  await page.getByRole("button", { name: "Edit", exact: true }).last().click();
  await page.getByLabel("Body weight (kg)").fill("73");
  await page.getByRole("button", { name: "Save Measurement" }).click();
  await expect(
    page.getByText("+2 kg since previous · +2 kg overall"),
  ).toBeVisible();
  await page.getByRole("link", { name: "History", exact: true }).click();
  await page
    .getByRole("button", { name: "Delete", exact: true })
    .last()
    .click();
  await page.getByRole("button", { name: "Delete Measurement" }).click();
  await page.getByRole("link", { name: "Profile", exact: true }).click();
  await expect(page.getByText(/Add another measurement/)).toBeVisible();
  await context.setOffline(false);
  await page.getByRole("link", { name: "Settings", exact: true }).click();
  await page.goto("/settings#sync");
  await expect(page.getByRole("status")).toContainText("Synced · 0 pending", {
    timeout: 45000,
  });
  await page
    .getByRole("link", { name: "Profile and Settings", exact: true })
    .click();
  await page.getByRole("link", { name: "History", exact: true }).click();
  await page.getByRole("button", { name: "Delete", exact: true }).click();
  await page.getByRole("button", { name: "Delete Measurement" }).click();
  await expect(page.getByText("No measurements yet.")).toBeVisible();
});
