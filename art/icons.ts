// SPDX-License-Identifier: GPL-3.0-or-later
// Draws the app icons into public/icons/, our dragon in gold on the night purple, and the link preview,
// public/og-image.jpg, a picture of the game itself (`just icons`). Chromium (Playwright's) renders them.
// The game must be running: `just build`, then `pnpm run preview` in another terminal.
import { chromium } from "@playwright/test";
import { SILHOUETTES } from "../src/assets/silhouettes.ts";

const GAME = "http://localhost:4173";

/** `inset` is the dragon's distance from the edge. A maskable icon keeps it in the safe circle. */
const icons = [
  { file: "favicon-64.png", size: 64, inset: 0.05, round: 0.2 },
  { file: "apple-touch-icon.png", size: 180, inset: 0.12, round: 0 },
  { file: "icon-192.png", size: 192, inset: 0.12, round: 0.2 },
  { file: "icon-512.png", size: 512, inset: 0.12, round: 0.2 },
  { file: "icon-maskable-512.png", size: 512, inset: 0.21, round: 0 },
] as const;

const executablePath = process.env.CHROMIUM;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const tab = await browser.newPage();
for (const { file, size, inset, round } of icons) {
  await tab.setViewportSize({ width: size, height: size });
  const scale = 1 - 2 * inset;
  await tab.setContent(`<style>body { margin: 0 } svg { display: block }</style>
    <svg width="${size}" height="${size}" viewBox="0 0 512 512">
      <defs>
        <radialGradient id="night" cy="0.3" r="0.85"><stop stop-color="#7b3f8f"/><stop offset="1" stop-color="#1f0f31"/></radialGradient>
        <linearGradient id="gold" x2="0" y2="1"><stop stop-color="#fff0b8"/><stop offset="1" stop-color="#f0a83c"/></linearGradient>
      </defs>
      <rect width="512" height="512" rx="${512 * round}" fill="url(#night)"/>
      <g transform="translate(${512 * inset} ${512 * inset}) scale(${scale})">
        <path d="${SILHOUETTES.dragon}" fill="url(#gold)"/>
      </g>
    </svg>`);
  await tab.screenshot({ path: `public/icons/${file}`, omitBackground: true });
}

// The gate and the first row of the board, 1200 × 630.
const clip = { x: 53, y: 4, width: 640, height: 336 };
const game = await browser.newPage({ viewport: { width: 1280, height: 860 }, deviceScaleFactor: 1200 / clip.width });
await game.goto(`${GAME}/play?level=apprentice&seed=12`);
await game.locator("[data-square]").first().waitFor();
// The sky, the ivy and the torches load after the board.
await game.waitForTimeout(2500);
await game.locator(".leaf").evaluateAll((panels) => {
  for (const panel of panels) panel.style.visibility = "hidden";
});
await game.screenshot({ path: "public/og-image.jpg", type: "jpeg", quality: 86, clip });
await browser.close();
