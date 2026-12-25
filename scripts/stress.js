import assert from "node:assert/strict";
import { chromium } from "playwright";
import { serve } from "./server.js";

const seconds = Number(process.env.STRESS_SECONDS ?? 30);
assert(Number.isFinite(seconds) && seconds > 0);
const { base, server } = await serve();
const browser = await chromium.launch();
try {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  await page.goto(base + "/brand/");
  await page.waitForSelector("#examples button");
  const session = await page.context().newCDPSession(page);
  const counters = () => session.send("Memory.getDOMCounters");
  const before = await counters();
  const result = await page.evaluate(async (seconds) => {
    const { heads, renderHead } = await import("./dist/index.js");
    const poses = Array.from({ length: 4 }, (_, n) => ({
      listening: Boolean(n & 1),
      computing: Boolean(n & 2),
    }));
    const group = document.createElement("section");
    document.body.append(group);
    const updates = await Promise.all(
      heads.map((id) => {
        const host = document.createElement("div");
        group.append(host);
        return renderHead(host, id, poses[0]);
      }),
    );
    let step = 0;
    // Eén batch eindigt met een synchrone layoutberekening, zonder paint.
    function batch() {
      for (let i = 0; i < 50; i++, step++)
        updates.forEach((update, j) => update(poses[(step + j) % 4]));
      group.getBoundingClientRect();
    }
    for (let i = 0; i < 20; i++) batch();
    const latencies = [];
    const start = performance.now();
    do {
      const time = performance.now();
      batch();
      latencies.push(performance.now() - time);
      if (latencies.length % 50 === 0)
        await new Promise((resolve) => setTimeout(resolve, 0));
    } while (performance.now() - start < seconds * 1000);
    const elapsed = (performance.now() - start) / 1000;
    [...group.children].forEach((host, j) => {
      const state = poses[(step - 1 + j) % 4];
      const data = host.firstChild.dataset;
      if (
        data.head !== heads[j] ||
        data.computing !== String(state.computing) ||
        data.listening !== String(state.listening)
      )
        throw Error(heads[j]);
    });
    group.remove();
    latencies.sort((a, b) => a - b);
    return {
      elapsed,
      batches: latencies.length,
      updatesPerSecond: Math.round((latencies.length * 1000) / elapsed),
      p95ms: latencies[Math.ceil(latencies.length * 0.95) - 1],
    };
  }, seconds);
  const delta = (await counters()).jsEventListeners - before.jsEventListeners;
  console.log(browser.version(), { ...result, listenerDelta: delta });
  assert(delta <= 0);
} finally {
  await browser.close();
  server.close();
}
