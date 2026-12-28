// SPDX-License-Identifier: GPL-3.0-or-later
// Screenshots for review at the design's viewports (docs/design.md), into artifacts/screens/.
// Run with `just screens`.
import { fileURLToPath } from "node:url";
import { test } from "@playwright/test";
import { fixSeed } from "./helpers";

const out = fileURLToPath(new URL("../../artifacts/screens", import.meta.url));

const viewports = [
  { name: "phone", width: 390, height: 844 },
  { name: "landscape", width: 844, height: 390 },
  { name: "desktop", width: 1280, height: 800 },
  { name: "tablet", width: 820, height: 1180 },
  { name: "tablet-landscape", width: 960, height: 600 },
] as const;

for (const locale of ["en-US", "hu-HU"]) {
  for (const { name, ...viewport } of viewports) {
    test(`the screens at ${name} in ${locale}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport, locale, deviceScaleFactor: 2 });
      const page = await context.newPage();
      await fixSeed(page);
      const shoot = async (screen: string) => {
        await page.evaluate(() => document.fonts.ready);
        await page.screenshot({ path: `${out}/${screen}-${name}-${locale.slice(0, 2)}.png`, fullPage: true });
      };
      await page.goto("/play?level=apprentice");
      await page.locator("[data-square]").first().click();
      await shoot("play");
      await page.keyboard.press("p");
      await shoot("paused");
      await page.goto("/");
      await page.locator("a[href='/play']").waitFor();
      await shoot("home");
      await page.locator(".pane button").first().click();
      await shoot("new");
      // Going to the same address again would keep the sheet, as a reload does.
      await page.goBack();
      await page.locator(".pane button").last().click();
      await shoot("settings");
      await page.goto("/scores");
      await page.locator(".level").first().waitFor();
      await shoot("scores");
      await page.goto("/");
      await page.locator(".pane .pair button").click();
      await shoot("help");
      await context.close();
    });
  }
}
