// SPDX-License-Identifier: GPL-3.0-or-later
import type { Page } from "@playwright/test";

/**
 * Makes the page draw the same puzzles every time. A drawn seed can bring a twist that needs a bigger
 * board (boardSize in src/engine/rules.ts), and the tests count squares.
 */
export async function fixSeed(page: Page): Promise<void> {
  await page.addInitScript(() => {
    Math.random = () => 0.5;
  });
}
