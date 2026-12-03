import { test, expect } from "@playwright/test";
test("pending offline draft stays isolated across sign-out and comes back for its owner", async ({
  page,
  context,
}) => {
  const owner = "draft_" + crypto.randomUUID().slice(0, 8),
    pw = crypto.randomUUID();
  async function register(name: string) {
    await page.goto("/auth");
    await page.getByRole("button", { name: "Create an Account" }).click();
    await page.getByLabel("Username").fill(name);
    await page.getByLabel("Password", { exact: true }).fill(pw);
    await page.getByLabel("Confirm password").fill(pw);
    await page
      .getByRole("button", { name: "Create Account", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Today", exact: true }),
    ).toBeVisible();
  }
  async function logout() {
    await page.getByRole("link", { name: "Profile and Settings" }).click();
    await page.getByRole("link", { name: "Settings", exact: true }).click();
    await page.getByRole("button", { name: "Sign Out", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Today", exact: true }),
    ).toBeVisible();
  }
  await register(owner);
  await page
    .getByRole("button", { name: "Start Workout", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Quick Workout", exact: true })
    .click();
  await page.getByRole("button", { name: "Workout Menu" }).click();
  await page.getByText("Workout Details", { exact: true }).click();
  await page.getByLabel("Workout name").fill("Training draft");
  await context.setOffline(true);
  await page.getByLabel("Workout name").fill("Private offline draft");
  await page.getByRole("button", { name: "Close", exact: true }).click();
  await page.getByRole("link", { name: "Back to Home" }).click();
  await page.goto("/settings");
  await page.getByRole("button", { name: "Sign Out", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText("Changes are pending");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Sign Out" })
    .click();
  await expect(page.getByText("Private offline draft")).toHaveCount(0);
  await context.setOffline(false);
  await register("next_" + crypto.randomUUID().slice(0, 8));
  await expect(
    page.getByRole("button", { name: "Start Workout", exact: true }),
  ).toBeVisible();
  await logout();
  await page.goto("/auth");
  await page.getByLabel("Username").fill(owner);
  await page.getByLabel("Password", { exact: true }).fill(pw);
  await page.getByRole("button", { name: "Sign In", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Private offline draft" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume Workout" }).click();
  await expect(page.locator(".focus-bar strong")).toHaveText(
    "Private offline draft",
  );
});
