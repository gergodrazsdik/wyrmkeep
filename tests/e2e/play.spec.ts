// SPDX-License-Identifier: GPL-3.0-or-later
// Playing in the browser: by touch or mouse, by keyboard, and with hints to the end.
import { expect, test, type Locator, type Page } from "@playwright/test";
import { fixSeed, settle, violations } from "./helpers";

/** Opens the page and waits for its first puzzle. */
async function open(page: Page): Promise<void> {
  await fixSeed(page);
  await page.goto("/play?level=novice");
  await expect(page.locator("[data-square]")).toHaveCount(49);
}

const square = (page: Page, name: string): Locator => page.getByRole("gridcell", { name: new RegExp(`^${name}, `) });

/** Three neighbouring squares of a row with nothing on them. */
async function freeRun(page: Page): Promise<number> {
  const labels = await page.locator("[data-square]").evaluateAll((all) => all.map((one) => one.ariaLabel ?? ""));
  const free = labels.map((label) => /, empty$/.test(label) && !label.includes("portal"));
  return free.findIndex((_, cell) => cell % 7 < 5 && free[cell] && free[cell + 1] && free[cell + 2]);
}

test("a tap rules a square out, a second places a dragon, a third clears it", async ({ page }) => {
  await open(page);
  const cell = page.locator(`[data-square="${await freeRun(page)}"]`);
  for (const content of ["ruled out", "dragon", "empty"]) {
    await cell.click();
    await expect(cell).toHaveAccessibleName(new RegExp(`, ${content}$`));
  }
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(cell).toHaveAccessibleName(/, dragon$/);
  await expect(page.getByText("1 of 7 dragons placed")).toBeVisible();
});

test("a stroke rules out the squares it crosses, as one move", async ({ page }) => {
  await open(page);
  const first = await freeRun(page);
  const run = [first, first + 1, first + 2].map((cell) => page.locator(`[data-square="${cell}"]`));
  for (const [i, cell] of run.entries()) {
    const box = await cell.boundingBox();
    if (!box) throw new Error("the square isn't on screen");
    await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2, { steps: 4 });
    if (i === 0) await page.mouse.down();
  }
  await page.mouse.up();
  for (const cell of run) await expect(cell).toHaveAccessibleName(/, ruled out$/);
  await page.getByRole("button", { name: "Undo" }).click();
  for (const cell of run) await expect(cell).toHaveAccessibleName(/, empty$/);
});

test("the keyboard moves, marks and undoes", async ({ page }) => {
  await open(page);
  const cell = await freeRun(page);
  const here = page.locator(`[data-square="${cell}"]`);
  await here.focus();
  await page.keyboard.press("x");
  await expect(here).toHaveAccessibleName(/, ruled out$/);
  await page.keyboard.press("d");
  await expect(here).toHaveAccessibleName(/, dragon$/);
  await page.keyboard.press("z");
  await expect(here).toHaveAccessibleName(/, ruled out$/);
  await page.keyboard.press("Enter");
  await expect(here).toHaveAccessibleName(/, dragon$/);
  await page.keyboard.press("ArrowRight");
  await expect(page.locator(`[data-square="${cell + 1}"]`)).toBeFocused();
  // One tab stop for the whole board.
  await expect(page.locator('[data-square][tabindex="0"]')).toHaveCount(1);
  await square(page, "A1").focus();
  await page.keyboard.press("ArrowUp");
  await expect(square(page, "A7")).toBeFocused();
});

test("hints lead to the end, and the next puzzle follows", async ({ page }) => {
  await open(page);
  const doIt = page.getByRole("button", { name: /^(Place the dragon|Mark the squares)$/ });
  const next = page.getByRole("button", { name: "Next puzzle" });
  await page.getByRole("button", { name: "Hint", exact: true }).click();
  await expect(doIt).toBeVisible();
  expect(await violations(page)).toEqual([]);
  for (let i = 0; i < 60 && !(await next.isVisible()); i++) {
    if (await doIt.isVisible()) await doIt.click();
    else {
      await page.keyboard.press("h");
      await doIt.waitFor();
    }
  }
  await expect(page.getByText("The keep is safe.")).toBeVisible();
  expect(await violations(page)).toEqual([]);
  // The time counts, and it's there after a reload.
  await expect(page.getByText("Playing time")).toBeVisible();
  const time = (await page.locator(".total dd").textContent()) ?? "";
  await next.click();
  await expect(page.getByText("0 of 7 dragons placed")).toBeVisible();
  await page.goto("/scores");
  await expect(page.getByRole("listitem").filter({ hasText: "1 solved" })).toContainText(time);
  expect(await violations(page)).toEqual([]);
  await page.reload();
  await expect(page.getByText("new record")).toBeVisible();
});

test("Check marks a mistake, and a hint says so for free", async ({ page }) => {
  await open(page);
  // Two dragons side by side: at least one is wrong.
  const cell = await freeRun(page);
  for (const each of [cell, cell + 1]) {
    await page.locator(`[data-square="${each}"]`).focus();
    await page.keyboard.press("d");
  }
  await expect(page.locator(`[data-square="${cell}"]`)).toHaveAccessibleName(/breaks a rule$/);
  await page.getByRole("button", { name: "Check" }).click();
  await expect(page.locator("[data-square].wrong")).not.toHaveCount(0);
  await page.getByRole("button", { name: "Hint", exact: true }).click();
  await expect(page.getByText("This one was free.")).toBeVisible();
  await expect(page.getByRole("timer")).toHaveText(/^00:/);
});

test("a dragon comes alive on the canvas", async ({ page }) => {
  await open(page);
  const over = page.locator(".stage canvas.over");
  await expect(over).toBeAttached();
  await page.locator(`[data-square="${await freeRun(page)}"]`).focus();
  await page.keyboard.press("d");
  await expect(page.locator("[data-square] .dragon")).toHaveCount(0);
  // Something is drawn: the canvas was empty but for a stray ember.
  await expect
    .poll(() =>
      over.evaluate((canvas: HTMLCanvasElement) => {
        const pixels = canvas.getContext("2d")?.getImageData(0, 0, canvas.width, canvas.height).data ?? [];
        return pixels.filter((value, i) => i % 4 === 3 && value > 200).length;
      }),
    )
    .toBeGreaterThan(500);
  // Turned off, the still picture takes its place.
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("Fire, smoke and movement").uncheck();
  await page.getByRole("button", { name: "Back" }).click();
  await expect(over).toHaveCount(0);
  await expect(page.locator("[data-square] .dragon")).toHaveCount(1);
});

test("with reduced motion the effects stay off and don't load", async ({ page }) => {
  const loaded: string[] = [];
  page.on("request", (request) => loaded.push(new URL(request.url()).pathname));
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  await page.locator(`[data-square="${await freeRun(page)}"]`).focus();
  await page.keyboard.press("d");
  await expect(page.locator("[data-square] .dragon")).toHaveCount(1);
  expect(loaded.filter((path) => path.includes("/board-"))).toEqual([]);
});

test("the sky is painted, and stands still with reduced motion", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await open(page);
  // The simpler picture gives way to the painted one.
  await expect(page.locator(".keep image")).toHaveCount(0);
  const frame = () =>
    page.locator(".keep canvas.over").evaluate((canvas: HTMLCanvasElement) => canvas.toDataURL().length);
  const before = await frame();
  expect(before).toBeGreaterThan(50_000);
  await page.waitForTimeout(300);
  expect(await frame()).toBe(before);
});

test("sound waits for the first press, then loads", async ({ page }) => {
  const loaded: string[] = [];
  const errors: string[] = [];
  page.on("response", (response) => {
    if (response.ok() && response.url().endsWith(".mp3")) loaded.push(new URL(response.url()).pathname);
  });
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));
  // With the background off, only the effects load.
  await settle(page, { ambienceVolume: 0, fireVolume: 0 });
  await open(page);
  expect(loaded).toEqual([]);
  await page.locator(`[data-square="${await freeRun(page)}"]`).click();
  await expect.poll(() => loaded.length).toBe(11);
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Settings" }).click();
  await page.getByLabel("Night sounds").fill("0.5");
  await expect.poll(() => loaded.length).toBe(16);
  await page.getByLabel("Crackling fire").fill("0.5");
  await expect.poll(() => loaded.length).toBe(17);
  expect(errors).toEqual([]);
});

/** Writes down each sound that begins: its length, and in how many seconds it is heard. */
async function listen(page: Page): Promise<() => Promise<{ lasts: number; wait: number }[]>> {
  await page.addInitScript(() => {
    const begun: { lasts: number; wait: number }[] = [];
    Object.assign(window, { begun });
    const real = Reflect.get(AudioBufferSourceNode.prototype, "start") as () => void;
    AudioBufferSourceNode.prototype.start = new Proxy(real, {
      apply(start, node: AudioBufferSourceNode, args: [number?, number?, number?]) {
        begun.push({ lasts: node.buffer?.duration ?? 0, wait: (args[0] ?? 0) - node.context.currentTime });
        Reflect.apply(start, node, args);
      },
    });
  });
  return () => page.evaluate(() => (window as unknown as { begun: { lasts: number; wait: number }[] }).begun);
}

test("the lute begins soon after the first press", async ({ page }) => {
  const begun = await listen(page);
  await settle(page, { effectsVolume: 0, ambienceVolume: 0, fireVolume: 0 });
  await open(page);
  await page.locator(`[data-square="${await freeRun(page)}"]`).click();
  await expect.poll(async () => (await begun()).length).toBeGreaterThan(0);
  expect((await begun())[0]?.wait).toBeLessThan(2);
});

test("a new game has its sound, also as the first one after a reload", async ({ page }) => {
  const begun = await listen(page);
  await fixSeed(page);
  await settle(page, { musicVolume: 0, ambienceVolume: 0, fireVolume: 0 });
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await page.getByRole("button", { name: /^Novice/ }).click();
  await expect(page.locator("[data-square]")).toHaveCount(49);
  await expect.poll(async () => (await begun()).length).toBe(1);
  // The list of levels is open again after a reload, so the first press begins a game at once.
  await page.goto("/");
  await page.getByRole("button", { name: "New game" }).click();
  await page.reload();
  await page.getByRole("button", { name: /^Novice/ }).click();
  await expect(page.locator("[data-square]")).toHaveCount(49);
  await expect.poll(async () => (await begun()).length).toBe(1);
});

test("the board is a grid that says what a key did", async ({ page }) => {
  await open(page);
  await expect(page.getByRole("grid", { name: "Castle board" }).getByRole("row")).toHaveCount(7);
  const cell = page.getByRole("gridcell").first();
  await cell.focus();
  await page.keyboard.press("End");
  await expect(page.getByRole("gridcell").nth(6)).toBeFocused();
  await page.keyboard.press("Home");
  await expect(cell).toBeFocused();
  await page.keyboard.press("x");
  await expect(page.getByRole("status").filter({ hasText: /^A1, .*ruled out$/ })).toHaveCount(1);
});

test("the arrow keys find the board by themselves", async ({ page }) => {
  await open(page);
  const cells = page.getByRole("gridcell");
  await page.keyboard.press("ArrowDown");
  await expect(cells.first()).toBeFocused();
  await page.keyboard.press("ArrowRight");
  await expect(cells.nth(1)).toBeFocused();
  // From a button too, back to the same square, but not from the volumes.
  await page.getByRole("button", { name: "Restart" }).click();
  await page.keyboard.press("ArrowLeft");
  await expect(cells.nth(1)).toBeFocused();
  await page.getByRole("button", { name: "Sound", exact: true }).click();
  await page.getByLabel("Music").focus();
  await page.keyboard.press("ArrowLeft");
  await expect(page.getByLabel("Music")).toBeFocused();
});

test("a new game's twists show their emblems, which leave at the first move", async ({ page }) => {
  await page.clock.install();
  await page.goto("/play?p=2v");
  await expect(page.getByText("0 of 8 dragons placed · Dragonfire")).toBeVisible();
  const over = page.locator(".stage canvas.over");
  await expect(over).toBeAttached();
  /** How much of the canvas's middle is covered: the emblem is there, or only a stray ember. */
  const covered = () =>
    over.evaluate((canvas: HTMLCanvasElement) => {
      const side = Math.round(canvas.width * 0.1);
      const from = Math.round(canvas.width * 0.45);
      const pixels = canvas.getContext("2d")?.getImageData(from, from, side, side).data ?? [];
      return pixels.filter((value, i) => i % 4 === 3 && value > 250).length / (side * side);
    });
  await page.clock.runFor(1500);
  expect(await covered()).toBe(1);
  await page.locator("[data-square]").first().click();
  await page.clock.runFor(2500);
  expect(await covered()).toBeLessThan(0.05);
  // Once for each game: not again after a pause.
  await page.getByRole("button", { name: "Undo" }).click();
  await page.getByRole("button", { name: "Pause" }).click();
  await page.getByRole("button", { name: "Resume" }).click();
  await page.clock.runFor(1500);
  expect(await covered()).toBeLessThan(0.05);
});
