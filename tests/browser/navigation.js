import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";
import { serve } from "../helpers/server.js";
import { report } from "../helpers/lab.js";

/** Check form state even if the browser restored it. */
function consistent() {
  const checked = (id) => document.getElementById(id).checked;
  const check = (host, mic, task, output, available = false) => {
    const svg = document.querySelector(host + " svg");
    const text =
      (mic ? "Listening" : "Microphone off") +
      " · " +
      (task ? "computing" : "sleeping") +
      (available && !task ? " · available" : "");
    if (
      svg.dataset.listening !== String(mic) ||
      svg.dataset.computing !== String(task) ||
      document.querySelector(output).textContent !== text
    )
      throw Error([host, svg.getAttribute("aria-label"), text].join(" / "));
  };
  check("#portrait", checked("mic"), checked("task"), "#status");
  check(
    "#mine",
    checked("share"),
    checked("job"),
    "#activity",
    checked("power"),
  );
  if (
    document.querySelector("#job").disabled === checked("power") ||
    (!checked("power") && checked("job"))
  )
    throw Error("Task and compute availability disagree");
  return window.restored;
}

/** A partial startup failure must leave the other examples usable. */
async function recovery(page, url) {
  const block = async (route) =>
    route.request().resourceType() === "fetch"
      ? route.fulfill({
          contentType: "text/html",
          body: "<html>fallback</html>",
        })
      : route.continue();
  await page.route("**/heads/tand.svg", block);
  await page.route("**/roles.json", (route) =>
    route.fulfill({ json: { unknown: "?" } }),
  );
  await page.goto(url);
  await page.waitForSelector("#examples button");
  assert(await page.isVisible("#head-error"));
  assert(!(await page.isVisible("#download")));
  await page.unroute("**/heads/tand.svg");
  await page.unroute("**/roles.json");
  await page.tap("#gallery button:nth-child(2)");
  await page.waitForSelector("#portrait [data-head=tand]");
  assert(!(await page.isVisible("#head-error")));
  await page.tap("#colors button");
  await page.waitForSelector(".swatch");
  await page.tap(".tabs button:last-child");
  await page.tap("#share");
  await page.tap("#mine button");
  await page.waitForSelector("#mine svg");
  await page.evaluate(consistent);
  await page.route("**/heads/flap.svg", block);
  await page.tap("#gallery button:first-child");
  await page.waitForSelector("#head-error");
  assert(await page.isVisible("#portrait [data-head=tand]"));
  assert.match(await page.getAttribute("#download", "href"), /tand.svg$/);
  await page.unroute("**/heads/flap.svg");
  await page.tap("#gallery button:first-child");
  await page.waitForSelector("#portrait [data-head=flap]");
  assert(!(await page.isVisible("#head-error")));
  await page.evaluate(consistent);
}

const { base, server } = await serve();
const results = [];
try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch(
      engine === chromium
        ? { ignoreDefaultArgs: ["--disable-back-forward-cache"] }
        : {},
    );
    try {
      const page = await browser.newPage({
        viewport: { width: 375, height: 800 },
        hasTouch: true,
      });
      const errors = [];
      page.on("pageerror", (error) => errors.push(error.message));
      await page.addInitScript(() =>
        addEventListener("pageshow", (e) => (window.restored = e.persisted)),
      );
      await page.goto(base + "/brand/");
      await page.waitForSelector("#examples button");
      for (const selector of [
        "#mic",
        "#task",
        ".tabs button:last-child",
        "#share",
        "#power",
        "#job",
      ])
        await page.tap(selector);
      await page.evaluate(consistent);
      await page.goto(base + "/brand/harbor.svg");
      await page.goBack({ waitUntil: "commit" });
      await page.waitForSelector("#examples button");
      await page.waitForFunction(() => typeof window.restored === "boolean");
      const persisted = await page.evaluate(consistent);
      results.push({ engine: engine.name(), persisted });
      if (persisted) assert(await page.isChecked("#job"));
      await page.tap("#mic");
      await page.evaluate(consistent);
      await recovery(page, base + "/brand/");
      assert.deepEqual(errors, []);
      console.log(engine.name(), "pageshow.persisted", persisted);
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
  report("navigation", results);
}
