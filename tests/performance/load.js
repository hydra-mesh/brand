import { install } from "../helpers/grid.js";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync, appendFileSync, writeFileSync } from "node:fs";
import { cpus } from "node:os";
import { serve } from "../helpers/server.js";

const mode = process.argv[2] ?? "smoke";
assert(["smoke", "stress", "endurance"].includes(mode));
const quick = mode === "smoke";
const endurance = mode === "endurance";
const seconds = Number(
  process.env.LOAD_SECONDS ?? (endurance ? 28800 : quick ? 0.5 : 180),
);
const mounts = Number(process.env.MOUNTS ?? (quick ? 200 : 100000));
const switches = Number(process.env.SWITCHES ?? (quick ? 60 : 10000));
assert(Number.isFinite(seconds) && seconds > 0);
for (const value of [mounts, switches])
  assert(Number.isSafeInteger(value) && value > 0);

mkdirSync("reports", { recursive: true });
const log = "reports/" + mode + ".jsonl";
const browser = await chromium.launch();
const { base, server } = await serve();
writeFileSync(
  log,
  JSON.stringify({
    mode,
    seconds,
    mounts,
    switches,
    browser: browser.version(),
    cpu: cpus()[0].model,
    node: process.version,
    sha: process.env.GITHUB_SHA,
  }) + "\n",
);
function record(data) {
  appendFileSync(log, JSON.stringify(data) + "\n");
  console.log(JSON.stringify(data));
}

try {
  const errors = [];
  const page = await browser.newPage({ reducedMotion: "reduce" });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.goto(base + "/brand/");
  await page.waitForSelector("#examples button");
  const session = await page.context().newCDPSession(page);
  await session.send("Performance.enable");
  async function memory() {
    await session.send("HeapProfiler.collectGarbage");
    const { usedSize } = await session.send("Runtime.getHeapUsage");
    const { nodes, jsEventListeners, documents } = await session.send(
      "Memory.getDOMCounters",
    );
    return { usedSize, nodes, jsEventListeners, documents };
  }
  async function cpuTime() {
    const { metrics } = await session.send("Performance.getMetrics");
    return metrics.find((m) => m.name === "TaskDuration").value;
  }
  await page.evaluate(install);
  // Warm up all code paths, then compare the same empty grid before and after GC.
  await page.evaluate(async () => {
    cached(true);
    await mount(20, 0);
    await drive({ duration: 400, hz: 30 });
    clearHeads();
  });
  const before = await memory();
  record({ before });
  for (let offset = 0; offset < mounts; offset += 500) {
    await page.evaluate(
      async ({ offset, n }) => {
        await mount(n, offset);
        clearHeads();
      },
      { offset, n: Math.min(500, mounts - offset) },
    );
    if (offset % 10000 === 0)
      record({ mounted: Math.min(offset + 500, mounts), ...(await memory()) });
  }
  await page.evaluate(async (count) => {
    cached(false);
    const tabs = document.querySelectorAll(".tabs button");
    const panels = document.querySelectorAll("article");
    for (let i = 1; i <= count; i++) {
      const j = i % tabs.length;
      tabs[j].click();
      if (panels[j].hidden || tabs[j].getAttribute("aria-pressed") !== "true")
        throw Error("screen " + i);
      if (i % 100 === 0) await new Promise(requestAnimationFrame);
    }
    tabs[0].click();
  }, switches);
  record({ switches, mounts, ...(await memory()) });

  async function measure(hz, duration) {
    const start = await cpuTime();
    const data = await page.evaluate((opts) => drive(opts), { hz, duration });
    const taskSeconds = (await cpuTime()) - start;
    const sample = await memory();
    record({
      ...data,
      taskSeconds,
      ...sample,
      heapBytesPerHead: (sample.usedSize - empty.usedSize) / data.count,
      actualHz: (data.rounds * 1000) / data.durationMs,
    });
    assert(
      sample.jsEventListeners <= before.jsEventListeners,
      "Extra listeners under load",
    );
    assert.deepEqual(errors, []);
  }
  let empty;
  for (const count of endurance ? [20] : [1, 20, 100, 500, 1000]) {
    empty = await memory();
    await page.evaluate((n) => mount(n, 0), count);
    if (endurance) {
      const end = performance.now() + seconds * 1000;
      let i = 0;
      do {
        // Keep 20 heads alive while repeatedly replacing a separate portrait.
        await page.evaluate(async (index) => {
          const { renderHead, heads } = await import("./dist/index.js");
          await renderHead(
            document.querySelector("#portrait"),
            heads[index % 20],
            { listening: true, computing: false },
          );
        }, i);
        await measure(
          [10, 30, 60, 120][i++ % 4],
          Math.min(60000, Math.max(300, end - performance.now())),
        );
      } while (performance.now() < end);
    } else {
      for (const hz of [10, 30, 60, 120]) await measure(hz, seconds * 1000);
    }
    await page.evaluate(() => clearHeads());
  }
  empty = await memory();
  await page.evaluate(() => mount(20, 0));
  await measure(30, 1000);
  await page.evaluate(() => clearHeads());
  const after = await memory();
  record({ after, heapDelta: after.usedSize - before.usedSize });
  assert(
    after.jsEventListeners <= before.jsEventListeners,
    "retained listeners",
  );
  assert(after.documents <= before.documents + 1, "retained documents");
  assert(after.nodes <= before.nodes + 100, "retained DOM nodes");
  assert(
    after.usedSize - before.usedSize < 8 * 1024 * 1024,
    "Heap grew by at least 8 MiB after GC",
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
