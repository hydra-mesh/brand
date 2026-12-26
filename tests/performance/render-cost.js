import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { chromium } from "playwright";
import { serve } from "../helpers/server.js";
import { report } from "../helpers/lab.js";

const theme = readFileSync("_site/brand/dist/theme.css", "utf8");
const variants = {
  baseline: theme,
  child: theme.replaceAll("] [data-part=", "] > [data-part="),
  contain: theme + "\n[data-head] { contain: layout paint style; }",
  visibility:
    theme
      .replace(
        '[data-part="awake"] {\n  display: none;',
        '[data-part="awake"] {\n  visibility: hidden;',
      )
      .replace(
        '[data-part="sleep"] {\n  display: inline;',
        '[data-part="sleep"] {\n  visibility: visible;',
      ) +
    '\n[data-head] [data-part="sleep"] {display:inline; visibility:hidden;}',
};
assert.equal(new Set(Object.values(variants)).size, 4);
const cycles = Number(process.env.RENDER_CYCLES ?? 20);
assert(Number.isSafeInteger(cycles) && cycles >= 4 && cycles % 4 === 0);

// Use each identifier in every starting pose on the 1,000-head grid.
async function install(count) {
  const { renderHead, heads, loadSVG, svgURL } = await import(
    "./dist/index.js"
  );
  const assets = new Map(
    await Promise.all(
      heads.map(async (id) => [svgURL(id).href, await loadSVG(id)]),
    ),
  );
  const fetch = window.fetch;
  window.fetch = async (url) => new Response(assets.get(url.href));
  const poses = Array.from({ length: 4 }, (_, i) => ({
    listening: !!(i & 1),
    computing: !!(i & 2),
  }));
  const initial = (i) => (i + Math.floor(i / heads.length)) % 4;
  const updates = [];
  for (let i = 0; i < count; i++) {
    const host = document.createElement("div");
    document.body.append(host);
    updates.push(await renderHead(host, heads[i % 20], poses[initial(i)]));
  }
  window.fetch = fetch;
  const frame = () => new Promise(requestAnimationFrame);
  await frame();
  await frame();
  const svgs = [...document.querySelectorAll("svg")];
  if (
    svgs.length !== count ||
    !svgs.every((svg) => {
      const box = svg.getBoundingClientRect();
      return (
        box.width > 0 &&
        box.height > 0 &&
        box.top >= 0 &&
        box.left >= 0 &&
        box.bottom <= innerHeight &&
        box.right <= innerWidth
      );
    })
  )
    throw Error("Not all heads fit in the viewport");
  window.run = async ({ mask, n }) => {
    await frame();
    const start = performance.now();
    let js = 0;
    for (let i = 1; i <= n; i++) {
      const t = performance.now();
      updates.forEach((update, j) =>
        update(poses[initial(j) ^ ((i % 2) * mask)]),
      );
      js += performance.now() - t;
      await frame();
    }
    const elapsed = performance.now() - start;
    return { jsMs: js / n, elapsedMs: elapsed / n };
  };
  window.check = (offset = 0) => {
    svgs.forEach((svg, i) => {
      const state = poses[initial(i) ^ offset];
      const part = (name) =>
        getComputedStyle(svg.querySelector('[data-part="' + name + '"]'));
      const shown = (name) =>
        part(name).display !== "none" && part(name).visibility === "visible";
      if (
        state.listening !== (part("ear").transform === "none") ||
        shown("sleep") === state.computing ||
        shown("awake") !== state.computing
      )
        throw Error("Wrong final pose " + i);
    });
  };
  for (const offset of [1, 2, 3, 0]) {
    updates.forEach((update, j) => update(poses[initial(j) ^ offset]));
    window.check(offset);
  }
}

const browser = await chromium.launch();
const { server, base } = await serve();
const result = {
  browser: browser.version(),
  cycles,
  samples: [],
  selectors: [],
};

async function measure(variant, mask, trace = false) {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 1080 },
    reducedMotion: "reduce",
  });
  try {
    await page.route(base + "/brand/", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><link rel="stylesheet" href="dist/theme.css"><style>body{display:grid;grid-template-columns:repeat(40,1fr);margin:0}svg{display:block;width:100%;height:40px}</style><body>',
      }),
    );
    await page.route(base + "/brand/dist/theme.css", (route) =>
      route.fulfill({ contentType: "text/css", body: variants[variant] }),
    );
    await page.goto(base + "/brand/");
    const count = trace ? 20 : 1000;
    await page.evaluate(install, count);
    await page.evaluate((mask) => run({ mask, n: 4 }), mask);
    const session = await page.context().newCDPSession(page);
    const timings = new Map();
    const paints = [];
    session.on("Tracing.dataCollected", ({ value }) => {
      for (const event of value) {
        if (event.name === "Paint" && event.ph === "X")
          paints.push([event.ts, event.ts + event.dur]);
        if (event.name !== "SelectorStats") continue;
        for (const row of event.args.selector_stats.selector_timings) {
          const key = row.selector;
          const item = timings.get(key) ?? {
            selector: key,
            microseconds: 0,
            attempts: 0,
            matches: 0,
          };
          item.microseconds += row["elapsed (us)"];
          item.attempts += row.match_attempts;
          item.matches += row.match_count;
          timings.set(key, item);
        }
      }
    });
    const metrics = async () =>
      Object.fromEntries(
        (await session.send("Performance.getMetrics")).metrics.map((m) => [
          m.name,
          m.value,
        ]),
      );
    await session.send("Performance.enable");
    await session.send("Tracing.start", {
      categories: trace
        ? "-*,devtools.timeline,disabled-by-default-blink.debug"
        : "-*,devtools.timeline",
    });
    const before = await metrics();
    const times = await page.evaluate((opts) => run(opts), { mask, n: cycles });
    const after = await metrics();
    const done = new Promise((resolve) =>
      session.once("Tracing.tracingComplete", resolve),
    );
    await session.send("Tracing.end");
    await done;
    await page.evaluate(() => check());
    if (trace) {
      assert([...timings.keys()].some((s) => s.includes("data-head")));
      result.selectors.push({
        mask,
        count,
        selectors: [...timings.values()].sort(
          (a, b) => b.microseconds - a.microseconds,
        ),
      });
      return;
    }
    // Count nested paint events only once.
    let end = 0,
      paint = 0;
    for (const [a, b] of paints.sort(([a], [b]) => a - b)) {
      paint += Math.max(0, b - Math.max(a, end));
      end = Math.max(end, b);
    }
    if (mask) assert(paints.length > 0, "Missing Paint events");
    const ms = (key) => ((after[key] - before[key]) * 1000) / cycles;
    const sample = {
      variant,
      mask,
      count,
      ...times,
      styleMs: ms("RecalcStyleDuration"),
      layoutMs: ms("LayoutDuration"),
      paintMs: paint / 1000 / cycles,
      taskMs: ms("TaskDuration"),
    };
    console.log(JSON.stringify(sample));
    result.samples.push(sample);
  } finally {
    await page.close();
  }
}
try {
  for (const mask of [1, 2, 3]) await measure("baseline", mask, true);
  const cases = [
    ["baseline", 0],
    ["baseline", 1],
    ["baseline", 2],
    ...Object.keys(variants).map((v) => [v, 3]),
  ];
  for (const order of [cases, [...cases].reverse(), cases])
    for (const [variant, mask] of order) await measure(variant, mask);
} finally {
  report("render-cost", result);
  await browser.close();
  server.close();
}
