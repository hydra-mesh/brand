import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { chromium } from "playwright";
import { install } from "../helpers/grid.js";
import { serve } from "../helpers/server.js";

const seconds = Number(process.env.CHURN_SECONDS ?? 30);
assert(Number.isSafeInteger(seconds) && seconds > 0, "CHURN_SECONDS > 0");

// Runs in the page. A marker lives exactly as long as its owner. No registry
// keeps references to old hosts, SVG roots or their update functions.
async function setup() {
  const { renderHead, heads } = await import("./dist/index.js");
  class HydraHostMarker {}
  class HydraSvgMarker {}
  class HydraUpdateMarker {}
  const tag = Symbol();
  const poses = [0, 1, 2, 3].map((n) => ({
    listening: Boolean(n & 1),
    computing: Boolean(n & 2),
  }));
  function check(host, id, pose) {
    const { head, listening, computing } = host.firstChild.dataset;
    if (
      host.childNodes.length !== 1 ||
      head !== id ||
      listening !== String(pose.listening) ||
      computing !== String(pose.computing)
    )
      throw Error("Wrong head or state " + id);
  }
  async function render(host, id, pose) {
    const update = await renderHead(host, id, pose);
    host.firstChild[tag] = new HydraSvgMarker();
    update[tag] = new HydraUpdateMarker();
    check(host, id, pose);
    return update;
  }
  const [left, right] = document.querySelectorAll("section");
  window.cycle = async (keep) => {
    const entries = await Promise.all(
      heads.map(async (id, i) => {
        const host = document.createElement("div");
        host[tag] = new HydraHostMarker();
        left.append(host);
        const first = await render(host, id, poses[i % 4]);
        return { host, first, id };
      }),
    );
    await new Promise(requestAnimationFrame);
    await Promise.all(
      entries.map(async ({ host, first, id }, i) => {
        host.remove();
        first(poses[1]);
        check(host, id, poses[1]);
        right.prepend(host);
        first(poses[2]);
        check(host, id, poses[2]);
        const next = heads[(i + 1) % heads.length];
        const second = await render(host, next, poses[0]);
        first(poses[3]);
        check(host, next, poses[0]);
        for (const pose of poses) {
          second(pose);
          check(host, next, pose);
        }
        if (keep && i === 0) window.control = { host, first, second };
      }),
    );
    await new Promise(requestAnimationFrame);
    right.replaceChildren();
    if (left.childNodes.length || right.childNodes.length)
      throw Error("retained heads");
  };
}

function summarize({ snapshot, nodes, strings }) {
  const { node_fields: fields, node_types: types } = snapshot.meta;
  const markers = { HydraHostMarker: 0, HydraSvgMarker: 0, HydraUpdateMarker: 0 };
  const type = fields.indexOf("type");
  const name = fields.indexOf("name");
  const detached = fields.indexOf("detachedness");
  let detachedNative = 0;
  for (let i = 0; i < nodes.length; i += fields.length) {
    const kind = types[type][nodes[i + type]];
    const key = strings[nodes[i + name]];
    if (kind === "object" && Object.hasOwn(markers, key)) markers[key]++;
    if (kind === "native" && detached >= 0 && nodes[i + detached] === 2)
      detachedNative++;
  }
  return { markers, detachedNative };
}

const { server, base } = await serve();
let browser;
try {
  browser = await chromium.launch();
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const url = base + "/brand/retention.html";
  await page.route(url, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: '<!doctype html><link rel="stylesheet" href="./dist/theme.css"><style>section{display:flex}section div{width:50px}</style><section></section><section></section>',
    }),
  );
  await page.goto(url);
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("HeapProfiler.enable");
  await page.evaluate(install);
  await page.evaluate(setup);
  const report = { chromium: browser.version(), seconds, snapshots: [] };
  mkdirSync("reports", { recursive: true });
  let cycles = 0;
  let churnMs = 0;
  async function checkpoint(stage) {
    await cdp.send("HeapProfiler.collectGarbage");
    const { usedSize } = await cdp.send("Runtime.getHeapUsage");
    const dom = await cdp.send("Memory.getDOMCounters");
    const chunks = [];
    const collect = ({ chunk }) => chunks.push(chunk);
    cdp.on("HeapProfiler.addHeapSnapshotChunk", collect);
    await cdp.send("HeapProfiler.takeHeapSnapshot");
    cdp.off("HeapProfiler.addHeapSnapshotChunk", collect);
    const heap = summarize(JSON.parse(chunks.join("")));
    const sample = { stage, cycles, churnMs, usedSize, ...dom, ...heap };
    report.snapshots.push(sample);
    writeFileSync("reports/retention.json", JSON.stringify(report, null, 2));
    console.log(sample);
    assert.deepEqual(errors, []);
    assert.deepEqual(
      Object.values(heap.markers),
      stage === "control" ? [1, 2, 2] : [0, 0, 0],
    );
    return sample;
  }
  // Positive control with real HTTP. Keep both updaters of a removed host.
  await page.evaluate(() => cycle(true));
  await checkpoint("control");
  await page.evaluate(() => {
    delete window.control;
    cached(true);
  });
  await page.evaluate(() => cycle(false));
  const baseline = await checkpoint("baseline");
  for (const stage of ["half", "end"]) {
    const start = performance.now();
    do {
      await page.evaluate(() => cycle(false));
      cycles++;
    } while (performance.now() - start < seconds * 500);
    churnMs += performance.now() - start;
    const sample = await checkpoint(stage);
    assert(
      sample.jsEventListeners <= baseline.jsEventListeners,
      "extra listeners",
    );
    assert(sample.nodes <= baseline.nodes + 100, "DOM growth");
    assert(sample.documents <= baseline.documents + 1, "extra documents");
    assert(sample.usedSize - baseline.usedSize < 8 * 1024 ** 2, "heap growth");
  }
} finally {
  await browser?.close();
  server.close();
}
