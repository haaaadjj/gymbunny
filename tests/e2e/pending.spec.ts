import { test, expect } from "@playwright/test";
test("pending offline draft stays isolated across sign-out and comes back for its owner", async ({
  page,
  context,
}) => {
  const owner = "draft_" + crypto.randomUUID().slice(0, 8),
    pw = crypto.randomUUID();
  async function register(name: string) {
    await page.goto("/auth");
    await page.getByRole("button", { name: "Create an account" }).click();
    await page.getByLabel("Username").fill(name);
    await page.getByLabel("Password", { exact: true }).fill(pw);
    await page.getByLabel("Confirm password").fill(pw);
    await page
      .getByRole("button", { name: "Create account", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Training overview" }),
    ).toBeVisible();
  }
  async function logout() {
    await page.getByRole("link", { name: "Profile and settings" }).click();
    await page.getByRole("button", { name: "Sign out", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Training overview" }),
    ).toBeVisible();
  }
  await register(owner);
  await page.getByRole("button", { name: "Start workout", exact: true }).click();
  await page.getByLabel("Workout name").fill("Training draft");
  await context.setOffline(true);
  await page.getByLabel("Workout name").fill("Private offline draft");
  const warning = page.waitForEvent("dialog").then(async (d) => {
    expect(d.message()).toContain("Changes are pending");
    await d.accept();
  });
  await logout();
  await warning;
  await expect(page.getByText("Private offline draft")).toHaveCount(0);
  await context.setOffline(false);
  await register("next_" + crypto.randomUUID().slice(0, 8));
  await expect(
    page.getByRole("button", { name: "Start workout", exact: true }),
  ).toBeVisible();
  await logout();
  await page.goto("/auth");
  await page.getByLabel("Username").fill(owner);
  await page.getByLabel("Password", { exact: true }).fill(pw);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Private offline draft" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Resume workout" }).click();
  await expect(page.getByLabel("Workout name")).toHaveValue(
    "Private offline draft",
  );
});
