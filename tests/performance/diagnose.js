import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { chromium } from "playwright";
import { serve } from "../helpers/server.js";
import { install } from "../helpers/grid.js";
import { report } from "../helpers/lab.js";

const baseline = "c9f92b88b07637e16685dc9c9f943505f96dd1e5";
const original = execFileSync("git", ["show", baseline + ":dist/index.js"]);
const duration = Number(process.env.PROFILE_MS ?? 5000);
assert(Number.isFinite(duration) && duration >= 1000);
const samples = [];
const browser = await chromium.launch();
const { server, base } = await serve();

/** Compare two versions on the same grid without touching dist. */
async function measure(version, columns) {
  const page = await browser.newPage({
    reducedMotion: "reduce",
    viewport: { width: 1280, height: columns === 40 ? 1080 : 720 },
  });
  try {
    await page.route(base + "/brand/dist/index.js", (route) =>
      version === "before"
        ? route.fulfill({ contentType: "text/javascript", body: original })
        : route.continue(),
    );
    await page.goto(base + "/brand/");
    await page.waitForSelector("#examples button");
    await page.evaluate(install);
    await page.evaluate(async (columns) => {
      document.body.firstElementChild.style.gridTemplateColumns =
        "repeat(" + columns + ",1fr)";
      cached(true);
      await mount(1000, 0);
      cached(false);
      await drive({ duration: 800, hz: 120 });
    }, columns);
    const session = await page.context().newCDPSession(page);
    await session.send("Performance.enable");
    async function metrics() {
      const { metrics } = await session.send("Performance.getMetrics");
      return Object.fromEntries(metrics.map((m) => [m.name, m.value]));
    }
    const before = await metrics();
    const data = await page.evaluate(
      (duration) => drive({ duration, hz: 120 }),
      duration,
    );
    const after = await metrics();
    const visible = await page.evaluate(
      () =>
        [...document.body.firstElementChild.querySelectorAll("svg")].filter(
          (el) => {
            const box = el.getBoundingClientRect();
            return (
              box.width > 0 &&
              box.height > 0 &&
              box.top >= 0 &&
              box.left >= 0 &&
              box.bottom <= innerHeight &&
              box.right <= innerWidth
            );
          },
        ).length,
    );
    if (columns === 40) assert.equal(visible, 1000);
    const perFrame = (key) => ((after[key] - before[key]) * 1000) / data.frames;
    const sample = {
      version,
      columns,
      visible,
      ...data,
      updatesPerSecond: (data.rounds * 1000) / data.durationMs,
      callbacksPerSecond: (data.frames * 1000) / data.durationMs,
      updateMsPerFrame: data.updateMs / data.frames,
      styleMsPerFrame: perFrame("RecalcStyleDuration"),
      layoutMsPerFrame: perFrame("LayoutDuration"),
      taskMsPerFrame: perFrame("TaskDuration"),
    };
    samples.push(sample);
    console.log(JSON.stringify(sample));
  } finally {
    await page.close();
  }
}
try {
  for (const columns of [20, 40])
    for (const version of [
      "before",
      "after",
      "after",
      "before",
      "before",
      "after",
    ])
      await measure(version, columns);
} finally {
  report("profile", {
    baseline,
    browser: browser.version(),
    duration,
    samples,
  });
  await browser.close();
  server.close();
}
