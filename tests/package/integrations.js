import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { basename, join } from "node:path";
import { renderToString } from "react-dom/server";
import { compile } from "svelte/compiler";
import { build } from "vite";
import webpack from "webpack";
import { build as bundle } from "esbuild";
import { chromium, firefox, webkit } from "playwright";
import { serve } from "../helpers/server.js";
import { report } from "../helpers/lab.js";

const define = {
  __VUE_OPTIONS_API__: "true",
  __VUE_PROD_DEVTOOLS__: "false",
  __VUE_PROD_HYDRATION_MISMATCH_DETAILS__: "false",
  "process.env.NODE_ENV": JSON.stringify("development"),
};
const root = mkdtempSync(join(process.cwd(), "_site/apps-"));
const write = (file, content) => writeFileSync(join(root, file), content);
const read = (file) => readFileSync(join(root, file), "utf8");
const { version } = JSON.parse(readFileSync("package.json"));
const pkg = join(root, "node_modules/@hydra-mesh/brand");
const html = (
  markup,
) => `<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,">
<style>
* { margin: 0; padding: 0; box-sizing: inherit }
svg { display: block; max-width: 100% }
section { width: 140px }
</style>
<section id="react">${markup}</section>
<section id="vue"></section>
<section id="svelte"></section>
<section id="shadow"></section>
<section id="tag"></section>
<div class="hydra">
  <button class="hydra-button">Record</button>
  <input type="checkbox" class="hydra-switch" role="switch" aria-label="Share">
</div>
`;

/** Install both versions and compile the Svelte component. */
function prepare() {
  cpSync("tests/fixtures/integrations", root, { recursive: true });
  mkdirSync(pkg, { recursive: true });
  execFileSync("tar", [
    "-xzf",
    `_site/brand/hydra-mesh-brand-${version}.tgz`,
    "--strip-components=1",
    "-C",
    pkg,
  ]);
  const tag = join(root, "node_modules/brand-tag");
  mkdirSync(tag);
  const archive = execFileSync("git", [
    "archive",
    "v1.0.0",
    "package.json",
    "dist",
  ]);
  execFileSync("tar", ["-xf", "-", "-C", tag], { input: archive });
  write(
    "Head.js",
    compile(read("Head.svelte"), { filename: "Head.svelte" }).js.code,
  );
}

/** Webpack handles URLs and CSS relative to the test server. */
async function webpackBuild() {
  const compiler = webpack({
    context: root,
    mode: "development",
    entry: "./app.js",
    devtool: false,
    plugins: [new webpack.DefinePlugin(define)],
    experiments: { css: true },
    output: {
      path: join(root, "webpack"),
      filename: "app.js",
      cssFilename: "app.css",
      publicPath: "./",
    },
  });
  const result = await new Promise((resolve, reject) =>
    compiler.run((err, stats) =>
      compiler.close(() => (err ? reject(err) : resolve(stats))),
    ),
  );
  assert(!result.hasErrors(), result.toString({ all: false, errors: true }));
}

/** esbuild preserves import.meta.url. Ship the SVGs next to app.js. */
async function esbuildBuild() {
  const outdir = join(root, "esbuild");
  await bundle({
    absWorkingDir: root,
    entryPoints: ["app.js"],
    outdir,
    bundle: true,
    format: "esm",
    loader: { ".woff2": "file" },
    define,
  });
  for (const asset of ["heads", "logo.svg"])
    cpSync(join(pkg, "dist", asset), join(outdir, asset), { recursive: true });
}

async function buildApps() {
  prepare();
  const { tree } = await import(join(root, "react.js"));
  const page = html(renderToString(tree()));
  write("index.html", page + '<script type="module" src="./app.js"></script>');
  await webpackBuild();
  await esbuildBuild();
  for (const name of ["webpack", "esbuild"])
    write(
      name + "/index.html",
      page +
        '<link rel="stylesheet" href="./app.css"><script type="module" src="./app.js"></script>',
    );
  await build({
    root,
    configFile: false,
    base: "./",
    logLevel: "error",
    define,
    build: { outDir: "vite", minify: false, assetsInlineLimit: 0 },
  });
}

/** Check instance isolation across frameworks and shadow roots. */
async function exercise(page) {
  const heads = page.locator("section svg");
  await page.waitForFunction(() => window.report?.active === 5, null, {
    timeout: 10000,
  });
  assert.equal(await heads.count(), 5);
  for (const [id, head] of Object.entries({
    react: "tand",
    vue: "snuf",
    svelte: "loom",
    shadow: "flap",
    tag: "prik",
  })) {
    const svg = page.locator(`#${id} svg`);
    assert.equal(await svg.getAttribute("data-head"), head);
    const shown = (part) =>
      svg
        .locator("[data-part=" + part + "]")
        .evaluate((el) => getComputedStyle(el).display !== "none");
    assert(await shown("sleep"), id);
    assert(!(await shown("awake")), id);
    const box = await svg.boundingBox();
    assert(box.width > 0 && box.height > 0 && box.width <= 140, id);
    await svg.evaluate((el) =>
      el.parentNode.dispatchEvent(
        new CustomEvent("pose", {
          detail: { listening: true, computing: true },
        }),
      ),
    );
    assert(await shown("awake"), id);
    assert.equal(await svg.getAttribute("data-listening"), "true");
  }
  assert.equal(
    await page.locator('section svg[data-computing="true"]').count(),
    5,
  );
  await page.evaluate(() => window.stopFixture());
  assert.equal(await heads.count(), 0);
  const report = await page.evaluate(() => window.report);
  assert.deepEqual(report, {
    setups: 6,
    cleanups: 6,
    active: 0,
    hydrated: true,
  });
  return report;
}

async function check(browser, url, profile) {
  const page = await browser.newPage({ reducedMotion: "reduce" });
  const errors = [],
    requests = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (["warning", "error"].includes(m.type())) errors.push(m.text());
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  page.on("request", (r) => {
    if (r.url().endsWith(".svg")) requests.push(r.url());
  });
  try {
    await page.goto(url);
    await page.addStyleTag({
      content: `html{box-sizing:${profile.box};font-size:${profile.size}px}`,
    });
    const result = await exercise(page);
    const button = page.getByRole("button");
    await page.keyboard.press("Tab");
    assert(
      await button.evaluate(
        (el) =>
          el.matches(":focus-visible") &&
          getComputedStyle(el).outlineStyle === "solid",
      ),
    );
    const control = page.getByRole("switch");
    await control.check();
    // Playwright may subtract two fractional screen positions (45.999992 px).
    assert.equal(
      await control.evaluate((el) => getComputedStyle(el).width),
      "46px",
    );
    assert(Math.abs((await control.boundingBox()).width - 46) < 0.001);
    assert(
      await page.evaluate(async () => {
        await document.fonts.ready;
        return [...document.fonts].some(
          (font) =>
            font.family.includes("Nunito Sans") && font.status === "loaded",
        );
      }),
    );
    assert.deepEqual(errors, []);
    assert.equal(new Set(requests).size, 5);
    return { ...result, requests: requests.length };
  } catch (e) {
    console.error(url, errors);
    throw e;
  } finally {
    await page.close();
  }
}

await buildApps();
const { server, base } = await serve();
const results = [];
try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch();
    try {
      for (const bundler of ["webpack", "esbuild", "vite"]) {
        for (const profile of [
          { box: "border-box", size: 10 },
          { box: "content-box", size: 32 },
        ]) {
          const outcome = await check(
            browser,
            base + "/" + basename(root) + "/" + bundler + "/",
            profile,
          );
          results.push({
            engine: engine.name(),
            version: browser.version(),
            bundler,
            ...profile,
            ...outcome,
          });
          console.log(engine.name(), bundler, profile, "OK");
        }
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
  report("integrations", results);
  rmSync(root, { recursive: true, force: true });
}
