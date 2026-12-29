// SPDX-License-Identifier: GPL-3.0-or-later
// Around the game: the screens, the addresses, and the game that waits.
import { expect, test, type Page } from "@playwright/test";
import { fixSeed, violations } from "./helpers";

const button = (page: Page, name: string) => page.getByRole("button", { name, exact: true });
const squares = (page: Page) => page.locator("[data-square]");

test.beforeEach(async ({ page }) => {
  await fixSeed(page);
});

/** Starts a novice puzzle from Home and rules out one square. Returns that square's label. */
async function play(page: Page): Promise<string> {
  await page.goto("/");
  await button(page, "New game").click();
  await page.getByRole("button", { name: /^Novice/ }).click();
  await expect(squares(page)).toHaveCount(49);
  const cell = page.locator('[data-square][aria-label$=", empty"]').first();
  const label = (await cell.getAttribute("aria-label")) ?? "";
  await cell.click();
  return label.replace(/empty$/, "ruled out");
}

test("a game waits on Home after a reload", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Continue" })).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
  const marked = await play(page);
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Continue" })).toContainText("Novice");
  await page.getByRole("link", { name: "Continue" }).click();
  await expect(page.getByLabel(marked, { exact: true })).toBeVisible();
  await button(page, "Undo").click();
  await expect(page.getByLabel(marked, { exact: true })).toHaveCount(0);
});

test("the address is the puzzle's link", async ({ page }) => {
  await play(page);
  expect(new URL(page.url()).search).toMatch(/^\?p=2[0-9a-z]+$/);
  const labels = () => squares(page).evaluateAll((all) => all.map((one) => one.ariaLabel?.replace(/, [^,]*$/, "")));
  const before = await labels();
  await page.evaluate(() => {
    localStorage.clear();
  });
  await page.goto(page.url());
  await expect(squares(page)).toHaveCount(49);
  expect(await labels()).toEqual(before);
});

test("a link from another version of the generator says so", async ({ page }) => {
  await page.goto("/play?p=30");
  await expect(page.getByText("This link is from another version")).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.getByRole("link", { name: "New puzzle of this level" }).click();
  await expect(squares(page)).toHaveCount(49);
});

test("a game begun before the generator changed goes on, also after a reload", async ({ page }) => {
  const label = await play(page);
  await page.goto("/");
  await page.evaluate(() => {
    const [key, game] = Object.entries(localStorage).find(([, value]) => String(value).includes('"chambers"')) ?? [];
    if (key) localStorage.setItem(key, String(game).replace(/"version":\d+/, '"version":1'));
  });
  await page.goto("/play");
  await expect(page.getByRole("gridcell", { name: label, exact: true })).toBeVisible();
  expect(new URL(page.url()).search).toMatch(/^\?p=1[0-9a-z]+$/);
  await page.reload();
  await expect(page.getByRole("gridcell", { name: label, exact: true })).toBeVisible();
});

test("an address without a puzzle or a saved game asks for the level", async ({ page }) => {
  await page.goto("/play");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("New game");
  expect(await violations(page)).toEqual([]);
  await page.getByRole("button", { name: /^Apprentice/ }).click();
  await expect(squares(page)).toHaveCount(64, { timeout: 15_000 });
  await expect(page).toHaveTitle("Apprentice puzzle · Wyrmkeep");
});

test("a pause hides the board and stops the clock", async ({ page }) => {
  await play(page);
  await button(page, "Pause").click();
  await expect(squares(page)).toHaveCount(0);
  await expect(button(page, "Resume")).toBeFocused();
  expect(await violations(page)).toEqual([]);
  const time = await page.getByRole("timer").textContent();
  await page.waitForTimeout(1500);
  await expect(page.getByRole("timer")).toHaveText(time ?? "");
  await page.keyboard.press("p");
  await expect(squares(page)).toHaveCount(49);
  await expect(button(page, "Pause")).toBeFocused();
});

test("the solution can be shown, which ends the game", async ({ page }) => {
  await play(page);
  await button(page, "Pause").click();
  await button(page, "Show the solution").click();
  await expect(page.getByText("7 of 7 dragons placed")).toBeVisible();
  await expect(page.getByText("The game ended without a score.")).toBeVisible();
  await page.goto("/");
  await expect(page.getByRole("link", { name: "Continue" })).toHaveCount(0);
});

test("settings are kept, and the back button closes them", async ({ page }) => {
  await play(page);
  await button(page, "Pause").click();
  await button(page, "Settings").click();
  await expect(page.getByRole("heading", { level: 1 })).toBeFocused();
  expect(await violations(page)).toEqual([]);
  await page.getByLabel("Mark guarded squares with a dot").uncheck();
  await button(page, "Magyar").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Beállítások");
  await expect(page.locator("html")).toHaveAttribute("lang", "hu");
  await page.goBack();
  await expect(squares(page)).toHaveCount(49);
  await expect(button(page, "Tipp")).toBeVisible();
  await page.goto("/");
  await button(page, "Beállítások").click();
  await expect(page.getByLabel("Az őrzött mezők jelölése ponttal")).not.toBeChecked();
});

test("the best times can be reset, after a question", async ({ page }) => {
  await page.goto("/scores");
  await expect(page.getByText("Nothing yet.")).toBeVisible();
  expect(await violations(page)).toEqual([]);
  await page.evaluate(() => {
    const best = { time: 95, hints: 0 };
    const scores = {
      schema: 1,
      levels: { adept: { solved: 1, clean: 1, totalTime: 95, best } },
      recent: [{ level: "adept", seed: 1, ...best, day: "2026-12-01", best: true }],
      streak: { days: 1, last: "2026-12-01" },
    };
    localStorage.setItem("wyrmkeep.scores", JSON.stringify(scores));
  });
  await page.reload();
  await expect(page.getByText("Dec 1")).toBeVisible();
  await button(page, "Reset").click();
  expect(await violations(page)).toEqual([]);
  await button(page, "Keep them").click();
  await expect(page.getByText("Dec 1")).toBeVisible();
  await button(page, "Reset").click();
  await button(page, "Forget them").click();
  await expect(page.getByText("Nothing yet.")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Nothing yet.")).toBeVisible();
});

test("how to play has every twist", async ({ page }) => {
  await page.goto("/");
  await button(page, "How to play").click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText("How to play");
  await expect(page.getByRole("listitem")).toHaveCount(8);
  expect(await violations(page)).toEqual([]);
  await button(page, "Back").click();
  await expect(button(page, "New game")).toBeVisible();
});

test("on a phone, how to play has its picture under the text", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/");
  await button(page, "How to play").click();
  const text = await page.locator(".goal div").boundingBox();
  const picture = await page.locator(".goal svg").boundingBox();
  expect(text?.width).toBeGreaterThan(270);
  expect(picture?.y).toBeGreaterThanOrEqual((text?.y ?? 0) + (text?.height ?? 0));
});

test("a puzzle's link can be copied where there is nothing to share it with", async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, "share", { value: undefined });
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: (text: string) => {
          document.documentElement.dataset.copied = text;
          return Promise.resolve();
        },
      },
    });
  });
  await play(page);
  await button(page, "Pause").click();
  await button(page, "Share puzzle").click();
  await expect(button(page, "Link copied")).toBeVisible();
  await expect(page.locator("html")).toHaveAttribute("data-copied", page.url());
});

test("every screen has the sound button, which mutes and turns down", async ({ page }) => {
  const button = page.getByRole("button", { name: "Sound", exact: true });
  for (const address of ["/scores", "/play?level=novice&seed=7", "/"]) {
    await page.goto(address);
    await expect(button).toBeVisible();
  }
  await button.click();
  const mute = page.getByRole("button", { name: "Mute" });
  await mute.click();
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  expect(await violations(page)).toEqual([]);
  await page.keyboard.press("Escape");
  await expect(mute).toBeHidden();
  await expect(button).toBeFocused();

  await page.reload();
  await button.click();
  await expect(mute).toHaveAttribute("aria-pressed", "true");
  // The master volume turns the sound on again.
  await page.getByLabel("Master volume").fill("0.5");
  await expect(mute).toHaveAttribute("aria-pressed", "false");
});

test("the window is lit while a puzzle is made", async ({ page }) => {
  // The engine never answers, so the wait lasts.
  await page.addInitScript(() => {
    Worker.prototype.postMessage = () => undefined;
  });
  await page.goto("/play?level=novice&seed=7");
  await expect(page.locator(".window i")).toHaveCount(49);
  await expect(page.getByText("Casting a new puzzle.")).toBeVisible();
  await expect(page.locator("[data-square]")).toHaveCount(0);
  expect(await violations(page)).toEqual([]);
});

test("the parchments fit a narrow phone", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 640 });
  for (const level of ["apprentice", "sorcerer", "archmage"]) {
    await page.goto(`/play?level=${level}&seed=5`);
    await page.locator("[data-square]").first().waitFor();
    const right = await page.locator(".book *").evaluateAll((all) => {
      return Math.max(...all.map((one) => one.getBoundingClientRect().right));
    });
    expect(right).toBeLessThanOrEqual(320 - 16);
  }
});

test.describe("in Hungarian, on a narrow phone", () => {
  test.use({ locale: "hu-HU", viewport: { width: 320, height: 640 } });

  test("no page is wider than the screen", async ({ page }) => {
    await page.goto("/");
    for (const name of ["Új játék", "Beállítások", "Legjobb idők", "Játékszabály"]) {
      await page.getByRole("button", { name }).or(page.getByRole("link", { name })).first().click();
      await expect(page.getByRole("heading", { level: 1 })).toHaveText(name);
      const right = await page.locator("main *").evaluateAll((all) => {
        return Math.max(...all.map((one) => one.getBoundingClientRect().right));
      });
      expect(right, name).toBeLessThanOrEqual(320 - 16);
      await button(page, "Vissza").click();
    }
  });
});
