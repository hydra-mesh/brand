import { unzipSync } from "fflate";
import { svgURL } from "../dist/index.js";
import { execSync } from "node:child_process";
import { createServer } from "node:http";
import { readFileSync, existsSync, cpSync } from "node:fs";
import { extname, resolve } from "node:path";
import { chromium } from "playwright";
import assert from "node:assert/strict";
import { heads, tokens } from "../dist/index.js";
const live = process.argv[2];
const { version } = JSON.parse(readFileSync("package.json"));
const bundle = "hydra-mesh-brand-" + version;
assert.throws(() => svgURL("../unknown"), RangeError);
const server = createServer((req, res) => {
  const file = resolve(
    "_site",
    "." + req.url.split("?")[0] + (req.url.endsWith("/") ? "index.html" : ""),
  );
  if (!file.startsWith(resolve("_site") + "/") || !existsSync(file)) {
    res.writeHead(404);
    res.end();
    return;
  }
  res.setHeader(
    "content-type",
    {
      ".html": "text/html",
      ".js": "text/javascript",
      ".css": "text/css",
      ".svg": "image/svg+xml",
      ".woff2": "font/woff2",
      ".json": "application/json",
      ".png": "image/png",
      ".webp": "image/webp",
    }[extname(file)] || "application/octet-stream",
  );
  res.end(readFileSync(file));
});
if (!live) {
  execSync(
    `npm install --prefix consumer --no-save --no-package-lock --no-audit --ignore-scripts ./_site/brand/${bundle}.tgz && npm run build --prefix consumer`,
    { stdio: "inherit" },
  );
  cpSync("consumer/dist", "_site/consumer", { recursive: true });
}
const browser = await chromium.launch({
  executablePath: process.env.CHROME || undefined,
});
try {
  await new Promise((done) => server.listen(0, "127.0.0.1", done));
  const base = "http://127.0.0.1:" + server.address().port;
  const errors = [];
  const page = await browser.newPage({});
  page.setDefaultTimeout(12000);
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  if (!live) {
    const requests = [];
    page.on("request", (req) => {
      if (req.url().endsWith(".svg")) requests.push(req.url());
    });
    await page.goto(base + "/consumer/");
    await page.waitForSelector("aside svg");
    assert.equal(requests.length, 2, requests.join(","));
    assert(await page.isVisible("main [data-part=sleep]"));
    assert.equal(
      await page.locator("main svg").getAttribute("data-listening"),
      "true",
    );
  }
  for (const width of [1360, 375]) {
    await page.setViewportSize({ width, height: 900 });
    await page.emulateMedia({
      reducedMotion: width === 375 ? "reduce" : "no-preference",
    });
    await page.goto(live || base + "/brand/");
    await page.waitForSelector("#examples button");
    assert.equal(await page.locator("#gallery button").count(), 20);
    assert.equal(
      await page.evaluate(() => document.documentElement.scrollWidth),
      width,
    );
    assert.equal(
      await page.evaluate(
        () => [...document.images].filter((el) => !el.naturalWidth).length,
      ),
      0,
    );
    assert.equal(
      await page.evaluate(async () => {
        await Promise.all([...document.fonts].map((f) => f.load()));
        return document.fonts.size;
      }),
      3,
    );
    for (const [key, value] of Object.entries(tokens)) {
      if (key.startsWith("font-")) continue;
      assert.equal(
        await page.evaluate(
          (k) =>
            getComputedStyle(document.documentElement)
              .getPropertyValue("--hydra-" + k)
              .trim(),
          key,
        ),
        value,
      );
    }
    await page.click("#task");
    assert(await page.isVisible("#portrait [data-part=sleep]"));
    assert.equal(
      await page.locator("#portrait svg").getAttribute("data-listening"),
      "true",
    );
    await page.click("#mic");
    await page.click("#gallery button:last-child");
    await page.waitForSelector("#portrait [data-head=lok]");
    const [file] = await Promise.all([
      page.waitForEvent("download"),
      page.click("#download"),
    ]);
    assert.equal(file.suggestedFilename(), "lok.svg");
    assert.match(readFileSync(await file.path(), "utf8"), /data-head="lok"/);
    await page.click('nav a[href="#typografie"]');
    const family = (selector) =>
      page.locator(selector).evaluate((el) => getComputedStyle(el).fontFamily);
    assert.match(await family(".sample h3"), /Patrick Hand/);
    assert.match(await family(".sample .notes"), /Source Serif 4/);
    assert.match(await family("textarea"), /Source Serif 4/);
    assert.match(await family(".sample button"), /Nunito Sans/);
    await page.click('nav a[href="#app"]');
    await page.fill("textarea", "Een avond");
    await page.click(".tabs button:nth-child(2)");
    assert(await page.isVisible("#list img"));
    await page.click(".tabs button:last-child");
    await page.click("#share");
    await page.click("#power");
    assert(await page.isVisible("#mine [data-part=sleep]"));
    await page.click("#job");
    assert(await page.isVisible("#mine [data-part=awake]"));
    await page.click(".tabs button:first-child");
    assert.equal(await page.inputValue("textarea"), "Een avond");
    await page.click('nav a[href="#code"]');
    assert(page.url().endsWith("/brand/#code"));
    await page.waitForSelector('nav a[href="#code"][aria-current="location"]');
    assert.doesNotMatch(
      await page.locator("main").textContent(),
      /voorlopig|experiment|voorstel|caveat|pasproef/i,
    );
    const [download] = await Promise.all([
      page.waitForEvent("download"),
      page.click('.downloads a[href$=".zip"]'),
    ]);
    assert.equal(download.suggestedFilename(), bundle + ".zip");
    const files = unzipSync(readFileSync(await download.path()));
    assert.equal(
      Object.keys(files).filter((path) => path.endsWith(".woff2")).length,
      3,
    );
    for (const path of [
      "dist/index.js",
      "dist/index.d.ts",
      "dist/theme.css",
      "dist/logo.svg",
      "src/brand.tokens.json",
      ...heads.map((id) => "dist/heads/" + id + ".svg"),
    ]) {
      assert(Buffer.from(files[path]).equals(readFileSync(path)), path);
    }
    console.log(width, "px OK", page.url());
  }
  for (const link of await page.locator("a[download]").all()) {
    const href = await link.getAttribute("href");
    const result = await page.evaluate(async (url) => {
      const response = await fetch(url);
      return response.ok && (await response.arrayBuffer()).byteLength > 0;
    }, href);
    assert(result, href);
  }
  await page.emulateMedia({ reducedMotion: "reduce" });
  for (const id of heads) {
    const valid = await page.evaluate(async (id) => {
      const { renderHead } = await import("./dist/index.js");
      const host = document.querySelector("#portrait");
      const set = await renderHead(host, id, {
        listening: false,
        computing: false,
      });
      const style = (part) =>
        getComputedStyle(host.querySelector("[data-part=" + part + "]"));
      for (const listening of [false, true])
        for (const computing of [false, true]) {
          set({ listening, computing });
          if (
            (style("ear").transform === "none") !== listening ||
            style("ear").transitionDuration !== "0s" ||
            (style("sleep").display === "none") !== computing ||
            (style("awake").display !== "none") !== computing
          )
            return false;
        }
      return true;
    }, id);
    assert(valid, id);
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
