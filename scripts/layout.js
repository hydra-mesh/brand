import assert from "node:assert/strict";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
import { chromium, firefox, webkit } from "playwright";
import { serve } from "./server.js";

const cases = [
  { name: "desktop" },
  { name: "mobile", width: 320, reducedMotion: "reduce" },
  { name: "text", enlarge: true },
  { name: "spacing", width: 320, spacing: true },
  { name: "container", container: 320 },
  { name: "delay", width: 375, fonts: "delay" },
  { name: "failure", width: 375, fonts: "failure" },
];

// Runs inside each browser. Check actual ink containers as well as page width.
function geometry() {
  const issues = new Set();
  const rect = (el) => el.getBoundingClientRect();
  const visible = (el) => rect(el).width > 0;
  const all = (selector) =>
    [...document.querySelectorAll(selector)].filter(visible);
  const name = (el) =>
    el.id || el.className || el.textContent.trim().slice(0, 25);
  const inside = (a, b, pad = 0) =>
    a.left - pad >= b.left - 1 &&
    a.right + pad <= b.right + 1 &&
    a.top - pad >= b.top - 1 &&
    a.bottom + pad <= b.bottom + 1;
  const overlap = (a, b) =>
    Math.min(a.right, b.right) - Math.max(a.left, b.left) > 1 &&
    Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 1;

  if (document.documentElement.scrollWidth > innerWidth)
    issues.add("page overflow");
  for (const el of all(
    "main, .box, .stage, .settings, .device, .swatch, textarea, button, label, .measures div, nav, .tabs, .bar",
  )) {
    if (el.scrollWidth > el.clientWidth + 1)
      issues.add("overflow: " + name(el));
  }
  for (const el of all(
    ".bar, nav, .row, .tabs, .downloads, .device, .measures div",
  )) {
    const children = [...el.children].filter(visible);
    for (const [i, child] of children.entries())
      for (const peer of children.slice(i + 1))
        if (overlap(rect(child), rect(peer)))
          issues.add("overlap: " + name(el));
  }
  for (const label of all("label")) {
    const text = document.createRange();
    text.selectNodeContents(label.firstChild);
    if (overlap(text.getBoundingClientRect(), rect(label.control)))
      issues.add("switch overlaps " + name(label));
  }
  for (const svg of document.querySelectorAll("svg[data-head]")) {
    if (svg.closest("[hidden]")) continue;
    if (rect(svg).width < 64 || !inside(rect(svg), rect(svg.parentElement)))
      issues.add("cropped " + svg.dataset.head);
    for (const status of all("#number, #status"))
      if (overlap(rect(svg), rect(status)))
        issues.add("head overlaps " + name(status));
  }
  for (const el of all(
    "button:enabled, a[href], input:enabled, textarea, summary",
  )) {
    el.focus({ preventScroll: true });
    const style = getComputedStyle(el);
    const ring =
      parseFloat(style.outlineWidth) + parseFloat(style.outlineOffset);
    const box = rect(el);
    if (document.activeElement !== el || ring < 1)
      issues.add("focus: " + name(el));
    if (box.left < ring || box.right + ring > innerWidth)
      issues.add("edge: " + name(el));
    for (let parent = el.parentElement; parent; parent = parent.parentElement)
      if (
        getComputedStyle(parent).overflow !== "visible" &&
        !inside(box, rect(parent), ring)
      )
        issues.add("cropped focus: " + name(el));
  }
  // WCAG 2.5.8: kleine doelen mogen elkaar ook via de vrije ruimte niet raken.
  const targets = all(
    "button:enabled, a[href], input:enabled, summary, textarea",
  ).map((el) => {
    const box = rect(el);
    if (el.matches(".repo") && (box.width < 24 || box.height < 24))
      issues.add("small header link: " + name(el));
    return {
      el,
      box,
      x: box.left + box.width / 2,
      y: box.top + box.height / 2,
      small: box.width < 24 || box.height < 24,
    };
  });
  for (const a of targets.filter((t) => t.small)) {
    for (const b of targets) {
      if (a === b) continue;
      const dx = Math.max(0, b.box.left - a.x, a.x - b.box.right);
      const dy = Math.max(0, b.box.top - a.y, a.y - b.box.bottom);
      if (
        Math.hypot(dx, dy) < 12 ||
        (b.small && Math.hypot(a.x - b.x, a.y - b.y) < 24)
      )
        issues.add("target: " + name(a.el) + " / " + name(b.el));
    }
  }
  document.activeElement.blur();
  return [...issues];
}

// Compare two screenshots in the same engine, allowing small rasterisation differences.
async function snapshot(page, target, id) {
  const path = "scripts/screenshots/" + id + ".png";
  const actual = await target.screenshot({
    path: "layout-results/" + id + ".png",
  });
  if (process.argv.includes("--update")) {
    mkdirSync("scripts/screenshots", { recursive: true });
    writeFileSync(path, actual);
    return;
  }
  const fraction = await page.evaluate(
    async (images) => {
      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d");
      const pixels = [];
      for (const image of images) {
        const img = new Image();
        img.src = "data:image/png;base64," + image;
        await img.decode();
        if (!pixels.length) {
          canvas.width = img.width;
          canvas.height = img.height;
        }
        if (
          Math.abs(canvas.height - img.height) > 2 ||
          Math.abs(canvas.width - img.width) > 2
        )
          return 1;
        context.drawImage(img, 0, 0);
        pixels.push(
          context.getImageData(0, 0, canvas.width, canvas.height).data,
        );
      }
      const [a, b] = pixels;
      // De uitsnede kan bij subpixels één pixel eerder of later beginnen.
      // Gebruik één verschuiving voor het hele beeld, nooit per element.
      const { width, height } = canvas;
      function difference(dx, dy) {
        let changed = 0;
        for (let y = Math.max(0, -dy); y < height - Math.max(0, dy); y++)
          for (let x = Math.max(0, -dx); x < width - Math.max(0, dx); x++) {
            const i = 4 * (y * width + x);
            const j = i + 4 * (dy * width + dx);
            if (
              Math.abs(a[i] - b[j]) > 50 ||
              Math.abs(a[i + 1] - b[j + 1]) > 50 ||
              Math.abs(a[i + 2] - b[j + 2]) > 50
            )
              changed++;
          }
        return changed / ((width - Math.abs(dx)) * (height - Math.abs(dy)));
      }
      let best = difference(0, 0);
      if (best >= 0.02)
        for (const dy of [-1, 0, 1])
          for (const dx of [-1, 0, 1])
            best = Math.min(best, difference(dx, dy));
      return best;
    },
    [readFileSync(path, "base64"), actual.toString("base64")],
  );
  assert(fraction < 0.02, id + " changed pixels: " + fraction);
}

async function check(browser, app, options) {
  const id = [browser.browserType().name(), app, options.name].join("-");
  const page = await browser.newPage({
    viewport: { width: options.width ?? 1360, height: 900 },
    reducedMotion: options.reducedMotion,
  });
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const { promise, resolve } = Promise.withResolvers();
  let requests = 0;
  if (options.fonts)
    await page.route(/\.woff2$/, async (route) => {
      requests++;
      if (options.fonts === "failure") return route.abort();
      await promise;
      return route.continue();
    });
  const guide = app === "brand";
  async function measure() {
    await page.keyboard.press("Tab");
    assert.deepEqual(await page.evaluate(geometry), []);
  }
  try {
    await page.goto(base + "/" + app + "/", { waitUntil: "commit" });
    await page.waitForSelector(guide ? "#examples button" : "aside svg");
    if (options.spacing)
      await page.addStyleTag({
        content: `
      body, body * {line-height:1.5 !important;letter-spacing:0.12em !important;word-spacing:0.16em !important}
      p {margin-bottom:2em !important}
    `,
      });
    await page.evaluate(({ container, enlarge, fonts }) => {
      if (container)
        document.querySelector("main.wrap, body.hydra").style.width =
          container + "px";
      if (enlarge) {
        const elements = [...document.body.querySelectorAll("*")];
        const sizes = elements.map((el) =>
          parseFloat(getComputedStyle(el).fontSize),
        );
        elements.forEach((el, i) => (el.style.fontSize = sizes[i] * 2 + "px"));
      }
      const device = document.querySelector(".device div + div");
      if (device) device.firstChild.data = "Keukentafel".repeat(12) + "-龍🐉";
      if (fonts !== "delay") return document.fonts.ready.then(() => {});
    }, options);
    if (options.fonts) {
      // WebKit can report "error" on individual faces until the response arrives.
      if (options.fonts === "delay")
        await page.waitForFunction(() => document.fonts.status === "loading");
      else
        assert(
          await page.evaluate(() =>
            [...document.fonts].every((f) => f.status === "error"),
          ),
        );
    }
    await measure();
    if (options.fonts === "delay") {
      resolve();
      await page.evaluate(() => document.fonts.ready.then(() => {}));
      await measure();
    }
    if (options.fonts !== "failure")
      assert.deepEqual(
        await page.evaluate(() => [...document.fonts].map((f) => f.status)),
        ["loaded", "loaded", "loaded"],
      );
    if (options.fonts) assert.equal(requests, 3);
    if (options.name === "mobile")
      await snapshot(
        page,
        page.locator(guide ? "#gallery" : "main"),
        id + "-reference",
      );
    if (guide) {
      await page.click('nav a[href="#app"]');
      await page.waitForFunction(
        () =>
          document.querySelector("#app").getBoundingClientRect().top >=
            document.querySelector("header").getBoundingClientRect().bottom &&
          document.querySelector("#app h2").getBoundingClientRect().bottom <
            innerHeight,
      );
      for (const tab of ["Bestanden", "Toestellen"]) {
        await page.locator(".tabs button", { hasText: tab }).click();
        await measure();
      }
      await page
        .locator(".device")
        .evaluate((el) => el.scrollIntoView({ block: "center" }));
      await page.focus("#share");
      assert(
        await page.evaluate(() => {
          const input = document.activeElement;
          const { top, bottom, left, right } = input.getBoundingClientRect();
          return (
            input.matches("#share:focus-visible") &&
            top - 7 > document.querySelector("header").offsetHeight &&
            bottom + 7 <= innerHeight &&
            document.elementFromPoint(
              (left + right) / 2,
              (top + bottom) / 2,
            ) === input
          );
        }),
      );
    }
    await page.screenshot({ path: "layout-results/" + id + ".png" });
    assert.deepEqual(errors, []);
    console.log(id, "OK");
  } catch (error) {
    await page
      .screenshot({
        path: "layout-results/" + id + "-failure.png",
        timeout: 3000,
      })
      .catch(() => {});
    throw new Error(id, { cause: error });
  } finally {
    resolve();
    await page.close();
  }
}

const { base, server } = await serve();
try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch();
    try {
      console.log(engine.name(), browser.version());
      for (const app of ["brand", "consumer"])
        for (const options of cases) await check(browser, app, options);
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}
