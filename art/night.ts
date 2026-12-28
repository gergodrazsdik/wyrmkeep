// SPDX-License-Identifier: GPL-3.0-or-later
// Paints the night behind the pages into src/assets/night/ (`just night`). Chromium (Playwright's) runs
// art/night/paint.ts, because the castle is built by the game's own code for the canvas.
import { writeFile } from "node:fs/promises";
import { chromium } from "@playwright/test";
import { createServer } from "vite";

const server = await createServer({ server: { port: 5199 }, logLevel: "warn" });
await server.listen();
const executablePath = process.env.CHROMIUM;
const browser = await chromium.launch(executablePath ? { executablePath } : {});
const page = await browser.newPage();
await page.goto("http://localhost:5199/robots.txt");
const files = await page.evaluate<Record<string, string>>(`import("/art/night/paint.ts").then((m) => m.paint())`);
for (const [name, content] of Object.entries(files)) {
  const picture = content.startsWith("data:") ? Buffer.from(content.split(",")[1] ?? "", "base64") : content;
  await writeFile(`src/assets/night/${name}`, picture);
}
await browser.close();
await server.close();
