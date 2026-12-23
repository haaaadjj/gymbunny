import { test, expect, type Page } from "@playwright/test";
async function register(page: Page) {
  const username = "gym_" + crypto.randomUUID().slice(0, 8),
    password = crypto.randomUUID();
  await page.goto("/auth");
  await page.getByRole("button", { name: "Create an Account" }).click();
  await page.getByLabel("Username").fill(username);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page
    .getByRole("button", { name: "Create Account", exact: true })
    .click();
  await page.getByRole("link", { name: /Gym Partner/ }).click();
}
test("partners share a synced completion and an offline notification until disconnect", async ({
  page,
  browser,
  baseURL,
  context,
}) => {
  const other = await browser.newContext({ baseURL });
  const peer = await other.newPage();
  try {
    await register(page);
    await page.getByRole("button", { name: "Create Invite Code" }).click();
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
      peer.getByText("Shared Streak", { exact: true }),
    ).toBeVisible();
    await page.reload();
    await expect(
      page.getByText("Shared Streak", { exact: true }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Home", exact: true }).click();
    await expect(page.locator(".avatar-pair > span")).toHaveCount(2);
    await page
      .locator(".partner-summary")
      .screenshot({ path: test.info().outputPath("partner-card.png") });
    for (const style of ["Legacy", "Modern"]) {
      for (const theme of ["light", "dark"]) {
        await page.goto("/settings#appearance");
        await page.getByRole("button", { name: style, exact: true }).click();
        await page.getByLabel("Theme", { exact: true }).selectOption(theme);
        await page.getByRole("link", { name: "Home", exact: true }).click();
        const avatars = page.locator(".avatar-pair > span");
        await expect(avatars).toHaveCount(2);
        await expect(avatars.first()).toHaveCSS("width", "30px");
        const left = await avatars.first().boundingBox(),
          right = await avatars.last().boundingBox();
        expect(right!.x).toBeLessThan(left!.x + left!.width);
      }
    }
    await page
      .getByRole("button", { name: "Start Workout", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Quick Workout", exact: true })
      .click();
    await page.getByRole("button", { name: "Workout Menu" }).click();
    await page.getByText("Workout Details", { exact: true }).click();
    await page.getByLabel("Workout name").fill("Partner test workout");
    await page.getByLabel("Workout notes").fill("Personal note");
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.getByRole("button", { name: "Workout Menu" }).click();
    await page
      .getByRole("button", { name: "Manage Exercises", exact: true })
      .click();
    await page.getByRole("button", { name: "Add Exercise" }).click();
    await page.getByLabel("Search exercises").fill("Ab Wheel Rollout");
    await page.getByRole("button", { name: /Ab Wheel Rollout/ }).click();
    await page
      .getByRole("button", { name: "Add Exercise", exact: true })
      .click();

    await page.getByRole("button", { name: "Complete Set 1" }).click();
    await context.setOffline(true);
    await page.getByRole("button", { name: "Finish Workout" }).click();
    await page.getByRole("button", { name: "Notify Partner" }).click();
    await expect(
      page.getByRole("button", { name: "Notification requested" }),
    ).toBeDisabled();
    await page.getByRole("button", { name: "Save as Routine" }).click();
    await context.setOffline(false);
    await expect(async () => {
      await peer.reload();
      await peer.getByRole("button", { name: /Notifications.*unread/ }).click();
      await expect(
        peer.getByRole("button", { name: "Mark workouts as read" }),
      ).toBeVisible({ timeout: 2000 });
    }).toPass({ timeout: 40000 });
    const done = async (p: typeof page) =>
      p.getByRole("button", { name: "Done", exact: true }).click();
    await done(peer);
    await peer.setViewportSize({ width: 320, height: 700 });
    await expect(peer.getByText("8 reps")).toBeHidden();
    for (const colorScheme of ["light", "dark"] as const) {
      await peer.emulateMedia({ colorScheme });
      const feed = peer
        .locator("section")
        .filter({
          has: peer.getByRole("heading", { name: "Recent Activity" }),
        })
        .last();
      await feed.screenshot({
        path: test.info().outputPath("feed-" + colorScheme + ".png"),
      });
      expect(
        await peer.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
    await peer
      .locator("summary")
      .filter({ hasText: "Partner test workout" })
      .click();
    await expect(peer.getByText("8 reps")).toBeVisible();
    await expect(peer.getByText("Personal note")).toHaveCount(0);
    const react = peer.getByRole("button", {
      name: /React to Partner test workout/,
    });
    for (const choice of ["heart", "fire", "fire", "heart"]) {
      await react.click();
      await peer.getByRole("button", { name: choice, exact: true }).click();
      await expect(react).toHaveAttribute("aria-expanded", "false");
    }
    await peer.getByRole("button", { name: /Notifications.*unread/ }).click();
    await peer.getByRole("button", { name: "Mark workouts as read" }).click();
    await expect(peer.getByLabel("Unread", { exact: true })).toHaveCount(0);
    await page.goto("/partner");
    await page.getByRole("button", { name: /Notifications.*unread/ }).click();
    await expect(
      page.getByText(/reacted ❤️ to Partner test workout/),
    ).toBeVisible();
    await done(page);
    await page.getByRole("button", { name: "Share a Routine" }).click();
    await page
      .getByLabel("Saved routine")
      .selectOption({ label: "Partner test workout" });
    expect(
      await page.getByLabel("Saved routine").evaluate((el) => {
        const bounds = el.getBoundingClientRect(),
          label = el.closest("label")!.getBoundingClientRect();
        return (
          bounds.top > label.top &&
          bounds.right <= label.right + 1 &&
          bounds.right <= innerWidth
        );
      }),
    ).toBe(true);
    await page.getByRole("button", { name: "Send Routine" }).click();
    await expect(page.getByText("Routine sent.")).toBeVisible();
    await page.getByRole("button", { name: "Edit Goal" }).click();
    await page.getByRole("button", { name: "Propose Goal" }).click();
    await expect(
      page.getByText(/Waiting for your partner to agree/),
    ).toBeVisible();
    await peer.reload();
    await peer.getByRole("button", { name: "Agree to Goal" }).click();
    await expect(
      peer.getByText(/Goal achieved together|needs .*more day/),
    ).toBeVisible();
    await expect(peer.getByRole("progressbar")).toHaveCount(2);
    await expect(peer.getByText("1 / 3 days")).toBeVisible();
    await peer.getByRole("button", { name: /Notifications.*unread/ }).click();
    await peer.getByRole("button", { name: "Accept Routine" }).click();
    await expect(peer.getByText("Accepted", { exact: true })).toBeVisible();
    await done(peer);
    await peer.getByRole("button", { name: "Share a Routine" }).click();
    await expect(
      peer
        .getByLabel("Saved routine")
        .locator("option", { hasText: "Partner test workout" }),
    ).toBeAttached();
    await done(peer);
    await page.getByRole("button", { name: "Partner Settings" }).click();
    await page.getByRole("button", { name: "Disconnect Partner" }).click();
    await page
      .getByRole("dialog")
      .getByRole("button", { name: "Disconnect Partner" })
      .click();
    await expect(
      page.getByRole("button", { name: "Create Invite Code" }),
    ).toBeVisible();
    await expect(
      peer.getByRole("button", { name: "Create Invite Code" }),
    ).toBeVisible({ timeout: 22000 });
    await expect(
      peer.getByText("Partner test workout", { exact: false }),
    ).toHaveCount(0);
  } finally {
    await other.close();
  }
});
