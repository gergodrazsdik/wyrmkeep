// SPDX-License-Identifier: GPL-3.0-or-later
// The browser smoke test, against the production build served with the Static Web App's headers.
import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

test("loads from its own origin only, in its own fonts, without errors", async ({ page, baseURL }) => {
  const foreign: string[] = [];
  page.on("request", (request) => {
    if (!baseURL || !request.url().startsWith(baseURL)) foreign.push(request.url());
  });
  // Content Security Policy violations are console errors too.
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  page.on("pageerror", (error) => errors.push(error.message));

  const response = await page.goto("/");
  expect(response?.headers()["content-security-policy"]).toContain("default-src 'self'");

  await expect(page.getByRole("heading", { level: 1 })).toHaveText("Wyrmkeep");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  const loaded = await page.evaluate(async () => {
    await document.fonts.ready;
    return [...document.fonts]
      .filter((font) => font.status === "loaded")
      .map((font) => font.family.replaceAll('"', ""));
  });
  expect(loaded).toContain("Grenze Gotisch");
  expect(loaded).toContain("Alegreya Sans");
  // The picture is drawn, not only requested.
  expect(await page.locator("img").evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);

  expect(foreign).toEqual([]);
  expect(errors).toEqual([]);
});

test("has no accessibility violations", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const { violations } = await new AxeBuilder({ page }).analyze();
  expect(violations.map((violation) => `${violation.id}: ${violation.help}`)).toEqual([]);
});

test.describe("in Hungarian", () => {
  test.use({ locale: "hu-HU" });

  test("follows the browser's language", async ({ page }) => {
    await page.goto("/");
    await expect(page.locator("html")).toHaveAttribute("lang", "hu");
    await expect(page.getByText("A vár még épül.")).toBeVisible();
  });
});
