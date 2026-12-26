import { chromium, firefox, webkit } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { serve } from "./server.js";

export function report(name, data) {
  mkdirSync("reports", { recursive: true });
  writeFileSync(
    "reports/" + name + ".json",
    JSON.stringify(data, null, 2) + "\n",
  );
}

/** Serve a blank page next to the built assets, without the guide's listeners. */
export async function lab(run, engine = process.env.BROWSER || "chromium") {
  const browser = await { chromium, firefox, webkit }[engine].launch();
  const { base, server } = await serve();
  try {
    async function open() {
      const page = await browser.newPage({ reducedMotion: "reduce" });
      await page.route(base + "/", (route) =>
        route.fulfill({
          contentType: "text/html",
          body: '<link rel="icon" href="data:,"><link rel="stylesheet" href="/brand/dist/theme.css"><body>',
        }),
      );
      await page.goto(base + "/");
      return page;
    }
    await run({ open, base, engine, server });
  } finally {
    await browser.close();
    server.close();
  }
}
