import assert from "node:assert/strict";
import { appendFileSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";
import { chromium } from "playwright";
import { report } from "../helpers/lab.js";
import { serve } from "../helpers/server.js";

const gzip = (...files) =>
  gzipSync(Buffer.concat(files.map((file) => readFileSync("dist/" + file))))
    .length;
const sizes = { js: gzip("index.js", "tokens.js"), css: gzip("theme.css") };
const limits = { js: 2250, css: 1450, svg: 2, medianPoseMs: 1500 };
const samples = [];
const browser = await chromium.launch();
const { base, server } = await serve();
try {
  for (let n = 0; n < 5; n++) {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    await page.addInitScript(() => {
      let shifts = 0;
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries())
          if (!entry.hadRecentInput) shifts += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
      const observer = new MutationObserver(() => {
        const svg = document.querySelector(
          'main svg[data-listening="true"][data-computing="false"]',
        );
        if (!svg) return;
        observer.disconnect();
        const mountedMs = performance.now();
        requestAnimationFrame(() =>
          requestAnimationFrame(() => {
            if (
              svg.getBoundingClientRect().width &&
              getComputedStyle(svg.querySelector("[data-part=sleep]"))
                .display !== "none"
            )
              window.pose = { mountedMs, poseMs: performance.now() };
          }),
        );
      });
      observer.observe(document, {
        subtree: true,
        childList: true,
        attributes: true,
      });
      window.getShifts = () => shifts;
    });
    let requests = 0;
    page.on("request", () => requests++);
    await page.goto(base + "/consumer/");
    await page.waitForSelector("aside svg");
    await page.waitForFunction(() => window.pose);
    const sample = await page.evaluate(async () => {
      await document.fonts.ready;
      await new Promise((resolve) =>
        requestAnimationFrame(() => requestAnimationFrame(resolve)),
      );
      const svg = performance
        .getEntriesByType("resource")
        .filter((r) => r.name.endsWith(".svg"));
      return {
        ...window.pose,
        shiftSum: window.getShifts(),
        svg: svg.length,
        headMs: svg.find((r) => r.name.includes("/tand-")).duration,
      };
    });
    samples.push({ ...sample, requests });
    await page.close();
  }
  const medianPoseMs = samples.map((s) => s.poseMs).sort((a, b) => a - b)[2];
  const metrics = {
    ...sizes,
    medianPoseMs,
    svg: Math.max(...samples.map((s) => s.svg)),
  };
  report("budgets", {
    sha: process.env.GITHUB_SHA,
    node: process.version,
    browser: browser.version(),
    metrics,
    limits,
    samples,
  });
  console.log({ metrics, limits });
  if (process.env.GITHUB_STEP_SUMMARY)
    appendFileSync(
      process.env.GITHUB_STEP_SUMMARY,
      [
        "| Metric | Value | Limit |",
        "| --- | ---: | ---: |",
        ...Object.entries(metrics).map(
          ([k, v]) =>
            "| " + k + " | " + v.toFixed(2) + " | " + limits[k] + " |",
        ),
        "",
      ].join("\n"),
    );
  for (const [key, value] of Object.entries(metrics))
    assert(value <= limits[key], key + " over budget: " + value);
} finally {
  await browser.close();
  server.close();
}
