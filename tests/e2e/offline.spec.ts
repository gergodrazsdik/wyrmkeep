// SPDX-License-Identifier: GPL-3.0-or-later
// Offline play and updates: the service worker (src/sw/) and ADR 0003.
import { expect, test, type Page } from "@playwright/test";
import { fixSeed } from "./helpers";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const squares = (page: Page) => page.locator("[data-square]");

/** Opens Home and waits until the game is stored and this page belongs to the worker. */
async function install(page: Page): Promise<void> {
  await fixSeed(page);
  await page.goto("/");
  await expect.poll(() => page.evaluate(() => navigator.serviceWorker.controller !== null)).toBe(true);
}

test("after one visit, the game loads and plays with the network off", async ({ page, context }) => {
  await install(page);
  await button(page, "Settings").click();
  await expect(page.getByText("Ready to play offline")).toBeVisible();
  await expect(page.getByText(/Version \S+ · up to date/)).toBeVisible();

  await context.setOffline(true);
  await page.goto("/play?level=novice");
  await expect(squares(page)).toHaveCount(49);
  await squares(page).first().click();
  await page.reload();
  await expect(squares(page).first()).toHaveAttribute("aria-label", /ruled out$/);
  await page.goto("/scores");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Best times");
});

test.describe("a new version", () => {
  let release = 0;

  test.beforeEach(async ({ page, context }) => {
    release = 0;
    // A release is the same worker with one more line, which the browser takes as a new version.
    await context.route("**/sw.js", async (route) => {
      const response = await route.fetch();
      const body = `${await response.text()}\n// release ${release}\n`;
      const headers = Object.fromEntries(
        Object.entries(response.headers()).filter(([name]) => !/^(content-encoding|content-length|etag)$/.test(name)),
      );
      await route.fulfill({ status: 200, headers, body });
    });
    await install(page);
  });

  const comeBack = (page: Page) => page.evaluate(() => document.dispatchEvent(new Event("visibilitychange")));

  /** Publishes a release, and brings the game back to the foreground, which looks for it. */
  async function publish(page: Page): Promise<void> {
    release += 1;
    await comeBack(page);
  }

  /** Marks this page, to tell it from a reloaded one. */
  const mark = (page: Page) => page.evaluate(() => void Object.assign(window, { marked: true }));
  const marked = (page: Page) => page.evaluate(() => "marked" in window);

  test("Settings offers it, and Update now reloads into it", async ({ page }) => {
    await button(page, "Settings").click();
    await expect(button(page, "Update now")).toHaveCount(0);
    await mark(page);
    await publish(page);
    await expect(page.getByText("new version ready")).toBeVisible();
    expect(await marked(page)).toBe(true);
    const reloaded = page.waitForEvent("load");
    await button(page, "Update now").click();
    await reloaded;
    await expect(page.getByText("up to date")).toBeVisible();
    expect(await marked(page)).toBe(false);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Settings");
  });

  test("it waits through a puzzle, and takes over on the way home", async ({ page }) => {
    await page.goto("/play?level=novice");
    await expect(squares(page)).toHaveCount(49);
    await squares(page).first().click();
    await mark(page);
    await publish(page);
    await expect
      .poll(() => page.evaluate(async () => (await navigator.serviceWorker.getRegistration())?.waiting !== null))
      .toBe(true);
    await comeBack(page);
    await expect(squares(page).first()).toHaveAttribute("aria-label", /ruled out$/);
    expect(await marked(page)).toBe(true);

    const reloaded = page.waitForEvent("load");
    await page.getByRole("link", { name: "Home" }).click();
    await reloaded;
    expect(await marked(page)).toBe(false);
    await expect(page.getByRole("link", { name: /^Continue/ })).toBeVisible();
  });
});
