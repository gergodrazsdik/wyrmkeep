// SPDX-License-Identifier: GPL-3.0-or-later
import AxeBuilder from "@axe-core/playwright";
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

/** Opens the page with these settings saved. */
export async function settle(page: Page, settings: Record<string, unknown>): Promise<void> {
  await page.addInitScript(
    (saved) => {
      localStorage.setItem("wyrmkeep.settings", saved);
    },
    JSON.stringify({ schema: 1, ...settings }),
  );
}

/** What an accessibility scan finds on the page. */
export async function violations(page: Page): Promise<string[]> {
  const { violations } = await new AxeBuilder({ page }).analyze();
  return violations.map((violation) => `${violation.id}: ${violation.help}`);
}
