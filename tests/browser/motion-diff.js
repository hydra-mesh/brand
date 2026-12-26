import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { writeFileSync } from "node:fs";
import { unzipSync } from "fflate";
import { chromium, firefox, webkit } from "playwright";
import { report } from "../helpers/lab.js";
import { serve } from "../helpers/server.js";

const baseline = "c9f92b88b07637e16685dc9c9f943505f96dd1e5";
const original = unzipSync(
  execFileSync("git", ["archive", "--format=zip", baseline, "dist"]),
);
const samples = [0, 55, 110, 210, 280];
const results = [];
const { base, server } = await serve();

async function grid(browser, reference, errors) {
  const page = await browser.newPage({
    viewport: { width: 900, height: 600 },
    reducedMotion: "no-preference",
  });
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await page.route(base + "/brand/", (route) =>
    route.fulfill({
      contentType: "text/html",
      body: `<!doctype html><link rel="icon" href="data:,">
      <link rel="stylesheet" href="dist/theme.css">
      <style>body{margin:0}.grid{display:grid;grid-template-columns:repeat(5,180px);background:var(--hydra-background)}svg{display:block;width:180px;height:150px}#still{position:fixed;inset:0}#still *{animation:none!important;transition:none!important}</style>
      <body><main class="grid"></main>`,
    }),
  );
  if (reference)
    await page.route(base + "/brand/dist/**", (route) => {
      const name = new URL(route.request().url()).pathname.slice(
        "/brand/".length,
      );
      const contentType = {
        js: "text/javascript",
        svg: "image/svg+xml",
        css: "text/css",
      }[name.split(".").at(-1)];
      return original[name]
        ? route.fulfill({ contentType, body: Buffer.from(original[name]) })
        : route.abort();
    });
  await page.goto(base + "/brand/");
  await page.evaluate(async () => {
    const { heads, renderHead } = await import("./dist/index.js");
    window.updates = await Promise.all(
      heads.map((id) => {
        const host = document.createElement("div");
        document.querySelector("main").append(host);
        return renderHead(host, id, { listening: false, computing: false });
      }),
    );
    document.body.getBoundingClientRect();
    await new Promise((resolve) =>
      requestAnimationFrame(() => requestAnimationFrame(resolve)),
    );
  });
  return page;
}

async function compare(engine) {
  const browser = await engine.launch();
  const errors = [];
  try {
    const pages = await Promise.all(
      [true, false].map((reference) => grid(browser, reference, errors)),
    );
    // Every transition moves the ear. Waking also changes eye opacity.
    for (const state of [3, 0, 1, 2]) {
      const pairs = await Promise.all(
        pages.map((page) =>
          page.evaluate(async (state) => {
            document.getElementById("still")?.remove();
            for (const update of updates)
              update({
                listening: Boolean(state & 1),
                computing: Boolean(state & 2),
              });
            window.effects = document.getAnimations();
            for (const effect of effects) effect.pause();
            await Promise.all(effects.map((effect) => effect.ready));
            // The historical build used a different language for accessible names.
            // Compare all other markup and verify the current labels separately.
            const copy = document.body.cloneNode(true);
            const labels = [...copy.querySelectorAll("svg[data-head]")].map(
              (svg) => {
                const label = svg.getAttribute("aria-label");
                svg.removeAttribute("aria-label");
                return [svg.dataset.head, label];
              },
            );
            return {
              labels,
              dom: copy.innerHTML,
              durations: effects
                .map((a) => a.effect.getTiming().duration)
                .sort(),
            };
          }, state),
        ),
      );
      const label = engine.name() + " state=" + state;
      assert(pairs[0].dom === pairs[1].dom, label + " DOM");
      assert.equal(pairs[1].labels.length, 20);
      for (const [head, name] of pairs[1].labels)
        assert.equal(
          name,
          [
            head,
            state & 1 ? "listening" : "microphone off",
            state & 2 ? "computing" : "sleeping",
          ].join(", "),
        );
      assert.deepEqual(pairs[0].durations, pairs[1].durations, label);
      assert.equal(pairs[0].durations.length, state & 2 ? 40 : 20, label);
      let previous;
      for (const ms of samples) {
        const [before, after] = await Promise.all(
          pages.map(async (page) => {
            const styles = await page.evaluate(async (ms) => {
              for (const a of effects)
                a.currentTime = Math.min(ms, a.effect.getTiming().duration);
              await new Promise((resolve) =>
                requestAnimationFrame(() => requestAnimationFrame(resolve)),
              );
              document.getElementById("still")?.remove();
              const grid = document.querySelector("main");
              // Capture the current pose without compositor layer noise.
              // Keep the original transition on the browser timeline.
              const copy = grid.cloneNode(true);
              copy.id = "still";
              const clones = copy.querySelectorAll("[data-part]");
              const styles = [...grid.querySelectorAll("[data-part]")].map(
                (part, i) => {
                  const { transform, opacity, display } =
                    getComputedStyle(part);
                  Object.assign(clones[i].style, {
                    transform,
                    opacity,
                    display,
                  });
                  return [transform, opacity, display];
                },
              );
              document.body.append(copy);
              return styles;
            }, ms);
            return { styles, png: await page.screenshot() };
          }),
        );
        const id = engine.name() + "-" + state + "-" + ms;

        if (!before.png.equals(after.png)) {
          writeFileSync("reports/" + id + "-before.png", before.png);
          writeFileSync("reports/" + id + "-after.png", after.png);
          assert.fail(id + " PNG");
        }
        assert.deepEqual(before.styles, after.styles, id);
        assert(!previous?.equals(before.png), id + " no movement");
        previous = before.png;
        results.push(id);
      }
      await Promise.all(
        pages.map((page) =>
          page.evaluate(async () => {
            for (const a of effects) a.finish();
            await new Promise((resolve) =>
              requestAnimationFrame(() => requestAnimationFrame(resolve)),
            );
          }),
        ),
      );
      console.log(label, samples, "20 heads OK");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}

try {
  report("motion-diff", { baseline, results });
  for (const engine of [chromium, firefox, webkit]) await compare(engine);
} finally {
  server.close();
  report("motion-diff", { baseline, results });
}
