import assert from "node:assert/strict";
import { chromium } from "playwright";
import { install } from "../helpers/grid.js";
import { serve } from "../helpers/server.js";
import { report } from "../helpers/lab.js";

const duration = Number(process.env.CAPACITY_MS ?? 5000);
assert(Number.isSafeInteger(duration) && duration >= 2000);
const samples = [];
const browser = await chromium.launch();
const { base, server } = await serve();
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 1200 },
    reducedMotion: "reduce",
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(base + "/brand/");
  await page.waitForSelector("#examples button");
  await page.evaluate(install);
  const cdp = await page.context().newCDPSession(page);
  const throttle = (rate) =>
    cdp.send("Emulation.setCPUThrottlingRate", { rate });
  async function memory() {
    await cdp.send("HeapProfiler.collectGarbage");
    return cdp.send("Memory.getDOMCounters");
  }
  const before = await memory();
  async function measure(count, rate, hz = 120) {
    const visible = await page.evaluate(async (count) => {
      const grid = document.body.firstElementChild;
      const columns = Math.ceil(Math.sqrt(count * 1.6));
      grid.style.cssText =
        "display:grid;line-height:0;grid-template-columns:repeat(" +
        columns +
        ",1fr)";
      cached(true);
      await mount(count, 0);
      cached(false);
      return [...grid.querySelectorAll("svg")].filter((svg) => {
        const r = svg.getBoundingClientRect();
        return (
          r.width > 0 &&
          r.height > 0 &&
          r.left >= 0 &&
          r.top >= 0 &&
          r.right <= innerWidth &&
          r.bottom <= innerHeight
        );
      }).length;
    }, count);
    assert.equal(visible, count);
    await throttle(rate);
    try {
      await page.evaluate((hz) => drive({ hz, duration: 1000 }), hz);
      const data = await page.evaluate((options) => drive(options), {
        hz,
        duration,
      });
      assert.equal(data.count, count);
      const seconds = data.durationMs / 1000;
      const sample = {
        rate,
        visible,
        ...data,
        actualHz: data.rounds / seconds,
        callbacksPerSecond: data.frames / seconds,
      };
      console.log(JSON.stringify(sample));
      samples.push(sample);
    } finally {
      await throttle(1);
      await page.evaluate(() => clearHeads());
    }
    const after = await memory();
    assert(
      after.jsEventListeners <= before.jsEventListeners,
      "extra listeners",
    );
    assert.deepEqual(errors, []);
  }
  for (const rate of [1, 4, 6])
    for (const count of [20, 1000]) await measure(count, rate);
  for (const count of [2000, 5000, 10000]) await measure(count, 1);
  await measure(20, 1, 30);
  report("capacity", { browser: browser.version(), duration, samples });
} finally {
  await browser.close();
  server.close();
}
