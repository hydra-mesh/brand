import { exercise } from "../helpers/exercise.js";
import assert from "node:assert/strict";
import { chromium } from "playwright";
import { serve } from "../helpers/server.js";

const seeds =
  process.env.FUZZ_SEED === undefined
    ? [42, 0x48594452]
    : [Number(process.env.FUZZ_SEED)];
const steps = Number(process.env.FUZZ_STEPS ?? 200);
assert(Number.isSafeInteger(steps) && steps > 0, "FUZZ_STEPS > 0");
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const { server, base } = await serve();
try {
  for (const seed of seeds) {
    assert(seed === seed >>> 0, "FUZZ_SEED must be a uint32");
    console.log(`FUZZ_SEED=${seed} FUZZ_STEPS=${steps} node tests/api/fuzz.js`);
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.route(base + "/", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<link rel="icon" href="data:,"><body>',
      }),
    );
    await page.goto(base + "/");
    await page.evaluate(exercise, { seed, steps });
    await page.close();
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
  server.close();
}
