// SPDX-License-Identifier: GPL-3.0-or-later
// Screenshots for review at the design's viewports (docs/design.md), into artifacts/screens/.
// Run with `just screens`.
import { fileURLToPath } from "node:url";
import { test } from "@playwright/test";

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
    test(`play at ${name} in ${locale}`, async ({ browser }) => {
      const context = await browser.newContext({ viewport, locale, deviceScaleFactor: 2 });
      const page = await context.newPage();
      await page.goto("/");
      await page.locator("[data-square]").first().waitFor();
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({ path: `${out}/play-${name}-${locale.slice(0, 2)}.png`, fullPage: true });
      await context.close();
    });
  }
}
