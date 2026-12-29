// SPDX-License-Identifier: GPL-3.0-or-later
// What search engines and link previews read (T-0024).
import { expect, test } from "@playwright/test";

const SITE = "https://wyrmkeep.gergodrazsdik.com";

test("search engines may list the game, and find what they read", async ({ page, request }) => {
  const errors: string[] = [];
  page.on("console", (message) => {
    if (message.type() === "error") errors.push(message.text());
  });
  await page.goto("/");
  await expect(page.locator('meta[name="robots"]')).toHaveCount(0);
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", `${SITE}/`);
  const data = JSON.parse((await page.locator('script[type="application/ld+json"]').textContent()) ?? "") as unknown;
  expect(data).toMatchObject({ "@type": "WebApplication", name: "Wyrmkeep", url: `${SITE}/` });
  // The structured data is a block no browser runs, so the Content Security Policy has nothing to refuse.
  expect(errors).toEqual([]);

  for (const [path, type, text] of [
    ["/robots.txt", "text/plain; charset=utf-8", `Sitemap: ${SITE}/sitemap.xml`],
    ["/sitemap.xml", "application/xml; charset=utf-8", `<loc>${SITE}/</loc>`],
    ["/llms.txt", "text/plain; charset=utf-8", "# Wyrmkeep"],
  ] as const) {
    const response = await request.get(path);
    expect(response.ok()).toBe(true);
    expect(response.headers()["content-type"]).toBe(type);
    expect(await response.text()).toContain(text);
  }
  expect((await request.get("/og-image.jpg")).headers()["content-type"]).toBe("image/jpeg");
});
