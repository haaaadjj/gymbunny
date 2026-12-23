import { test, expect } from "@playwright/test";
import { preview } from "vite";
import { cp, mkdtemp, readFile, writeFile, rm } from "node:fs/promises";
import { join } from "node:path";
import { tmpdir } from "node:os";
import { createHash } from "node:crypto";

// Serve an isolated release so that concurrent users of the normal preview are unaffected.
test("a waiting release preserves a draft, pending changes and stored preferences", async ({
  page,
  context,
  browser,
}) => {
  const directory = await mkdtemp(join(tmpdir(), "gymbunny-release-"));
  await cp("dist", directory, { recursive: true });
  const server = await preview({
    build: { outDir: directory },
    preview: { host: "127.0.0.1", port: 4174, strictPort: true },
    logLevel: "error",
  });
  try {
    await page.goto("http://127.0.0.1:4174/auth");
    await page.getByRole("button", { name: "Create an Account" }).click();
    const pass = crypto.randomUUID();
    await page.getByLabel("Username").fill("upgrade_" + pass.slice(0, 8));
    await page.getByLabel("Password", { exact: true }).fill(pass);
    await page.getByLabel("Confirm password").fill(pass);
    await page
      .getByRole("button", { name: "Create Account", exact: true })
      .click();
    await expect(
      page.getByRole("heading", { name: "Today", exact: true }),
    ).toBeVisible();
    await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await page.reload();
    await page.waitForFunction(() => !!navigator.serviceWorker.controller);
    await page
      .getByRole("button", { name: "Start Workout", exact: true })
      .click();
    await page
      .getByRole("button", { name: "Quick Workout", exact: true })
      .click();
    await page.getByRole("button", { name: "Workout Menu" }).click();
    await page.getByText("Workout Details", { exact: true }).click();
    await page.getByLabel("Workout name").fill("Upgrade draft");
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

    const completed = page.getByRole("button", { name: "Complete Set 1" });
    await completed.click();
    await expect(completed).toHaveAttribute("aria-pressed", "true");
    const activeURL = page.url();
    await context.setOffline(true);
    await page.getByRole("button", { name: "Workout Menu" }).click();
    await page.getByRole("button", { name: "Workout Settings" }).click();
    await page.getByRole("button", { name: "Close", exact: true }).click();
    await page.goto("/settings#appearance");
    await page.getByRole("button", { name: "Legacy", exact: true }).click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-interface-style",
      "legacy",
    );
    await page.reload();
    await expect(
      page.getByRole("button", { name: "Legacy", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: "Home", exact: true }).click();
    await expect(
      page.getByRole("heading", { name: "Training Overview" }),
    ).toBeVisible();
    await page.getByRole("button", { name: "Resume Workout" }).click();
    await expect(page).toHaveURL(activeURL);
    await expect(
      page.getByRole("button", { name: "Complete Set 1" }),
    ).toHaveAttribute("aria-pressed", "true");
    await expect(
      page.getByRole("button", { name: "Pause", exact: true }),
    ).toBeVisible();
    await context.setOffline(false);
    const html = join(directory, "index.html"),
      sw = join(directory, "sw.js");
    const next = (await readFile(html, "utf8")).replace(
      "<html ",
      '<html data-test-release="next" ',
    );
    await writeFile(html, next);
    const rev = createHash("md5").update(next).digest("hex");
    const worker = await readFile(sw, "utf8");
    const nextWorker = worker.replace(
      /(url:"index.html",revision:")[^"]+/,
      "$1" + rev,
    );
    expect(nextWorker).not.toBe(worker);
    await writeFile(sw, nextWorker);
    await page.evaluate(async () => {
      await (await navigator.serviceWorker.ready).update();
    });
    await page.waitForFunction(
      async () => !!(await navigator.serviceWorker.ready).waiting,
    );
    const update = page.getByRole("button", {
      name: "Update available · Reload",
    });
    await expect(update).toHaveCount(0);
    await expect(page.getByLabel("Workout name")).toHaveValue("Upgrade draft");
    await context.setOffline(true);
    await page.getByRole("button", { name: "Finish Workout" }).click();
    await page.getByRole("button", { name: "Save as Routine" }).click();
    await expect(
      page.locator('a[href^="/workout/"]').filter({ hasText: "Upgrade draft" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Home", exact: true }).click();
    await page.getByRole("link", { name: "New Routine" }).click();
    await page.getByLabel("Routine name").fill("Retained routine");
    await page.getByRole("button", { name: "Create Routine" }).click();
    await expect(
      page.getByRole("heading", { name: "Retained routine" }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Profile and Settings" }).click();
    await page.getByRole("link", { name: "Settings", exact: true }).click();
    await page.getByRole("button", { name: "Red", exact: true }).click();
    await expect(update).toHaveCount(0);
    await context.setOffline(false);
    await page.getByRole("button", { name: "Retry Synchronization" }).click();
    await expect(page.getByRole("status")).toContainText("Synced · 0 pending", {
      timeout: 45000,
    });
    await update.click();
    await expect(page.locator("html")).toHaveAttribute(
      "data-test-release",
      "next",
    );
    await expect(
      page.getByRole("button", { name: "Red", exact: true }),
    ).toHaveAttribute("aria-pressed", "true");
    await page.getByRole("link", { name: "Home", exact: true }).click();
    await expect(
      page.getByRole("link", { name: /Retained routine/ }),
    ).toBeVisible();
    await page.getByRole("link", { name: "Progress", exact: true }).click();
    await expect(
      page.locator('a[href^="/workout/"]').filter({ hasText: "Upgrade draft" }),
    ).toBeVisible();
    const fresh = await browser.newContext();
    try {
      const other = await fresh.newPage();
      await other.goto("http://127.0.0.1:4174/auth");
      await other.getByLabel("Username").fill("upgrade_" + pass.slice(0, 8));
      await other.getByLabel("Password", { exact: true }).fill(pass);
      await other.getByRole("button", { name: "Sign In", exact: true }).click();
      await expect(
        other.getByRole("heading", { name: "Training Overview", exact: true }),
      ).toBeVisible();
      await other.getByRole("link", { name: "Progress", exact: true }).click();
      await expect(
        other
          .locator('a[href^="/workout/"]')
          .filter({ hasText: "Upgrade draft" }),
      ).toBeVisible();
    } finally {
      await fresh.close();
    }
  } finally {
    await server.close();
    await rm(directory, { recursive: true, force: true });
  }
});
