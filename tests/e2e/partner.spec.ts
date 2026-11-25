import { test, expect, type Page } from "@playwright/test";
async function register(page: Page) {
  const username = "gym_" + crypto.randomUUID().slice(0, 8),
    password = crypto.randomUUID();
  await page.goto("/auth");
  await page.getByRole("button", { name: "Create an account" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await page.getByRole("link", { name: "Gym Partner" }).click();
}
test("partners share a synced completion and an offline notification until disconnect", async ({
  page,
  browser,
  context,
}) => {
  const other = await browser.newContext({ baseURL: "http://127.0.0.1:4173" });
  const peer = await other.newPage();
  try {
    await register(page);
    await page.getByRole("button", { name: "Create invite code" }).click();
    const code = await page.locator("code").innerText();
    await register(peer);
    await peer.getByRole("button", { name: "Connect", exact: true }).click();
    await expect(peer.getByLabel("Partner’s invite code")).toBeFocused();
    await expect(
      peer.getByText("Enter the invite code your partner shared with you."),
    ).toBeVisible();
    await peer.getByLabel("Partner’s invite code").fill(code);
    await peer.getByRole("button", { name: "Connect", exact: true }).click();
    await expect(
      peer.getByText("Shared streak", { exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByText("Shared streak", { exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Home", exact: true }).click();
    await page
      .getByRole("button", { name: "Start workout", exact: true })
      .click();
    await page.getByLabel("Workout name").fill("Partner test workout");
    await page.getByLabel("Workout notes").fill("Personal note");
    await page.getByRole("link", { name: "Add exercise" }).click();
    await page.getByLabel("Search exercises").fill("Ab Wheel Rollout");
    await page.getByRole("link", { name: /Ab Wheel Rollout/ }).click();
    await page
      .getByRole("button", { name: "Add exercise", exact: true })
      .click();
    await page.getByLabel("Repetitions").fill("8");
    await page.getByRole("button", { name: "Complete set 1" }).click();
    await context.setOffline(true);
    await page.getByRole("button", { name: "Finish workout" }).click();
    await page.getByRole("button", { name: "Notify partner" }).click();
    await expect(
      page.getByRole("button", { name: "Notification requested" }),
    ).toBeDisabled();
    await context.setOffline(false);
    await expect(async () => {
      await peer.reload();
      await expect(
        peer.getByRole("button", { name: "Mark all as read" }),
      ).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 40000 });
    await peer
      .locator("summary")
      .filter({ hasText: "Partner test workout" })
      .click();
    await expect(peer.getByText("8 reps")).toBeVisible();
    await expect(peer.getByText("Personal note")).toHaveCount(0);
    await peer.getByRole("button", { name: "Mark all as read" }).click();
    await expect(peer.getByText("Unread ·")).toHaveCount(0);
    await page.goto("/partner");
    page.once("dialog", (d) => d.accept());
    await page.getByRole("button", { name: "Disconnect partner" }).click();
    await expect(
      page.getByRole("button", { name: "Create invite code" }),
    ).toBeVisible();
    await expect(
      peer.getByRole("button", { name: "Create invite code" }),
    ).toBeVisible({ timeout: 22000 });
    await expect(
      peer.getByText("Partner test workout", { exact: false }),
    ).toHaveCount(0);
  } finally {
    await other.close();
  }
});
