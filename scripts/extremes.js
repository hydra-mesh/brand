import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";
import { report } from "./lab.js";
import { serve } from "./server.js";

const scales = [1, 1.25, 1.5, 2, 3, 4];
const widths = [240, 320, 550, 768, 1360, 3840];
const ratios = [1, 1.25, 1.5, 2, 3];

/** Maak twintig onafhankelijke toestellen met zowel lange als bidirectionele namen. */
async function prepare() {
  const { heads, renderHead } = await import("./dist/index.js");
  const pane = document.createElement("section");
  pane.className = "wrap";
  document.body.append(pane);
  const names = [
    "Tafellaptop".repeat(12),
    "محمول عائشة",
    "龍🐉 東京",
    "אבג 1234",
    "é".repeat(36),
  ];
  const items = await Promise.all(
    heads.map(async (id, i) => {
      const row = document.querySelector(".device").cloneNode(true);
      const [host, label] = row.children;
      host.removeAttribute("id");
      host.style.cssText = "flex:none;width:min(36%,130px)";
      label.firstChild.data = names[i % names.length];
      label.dir = "auto";
      const status = label.querySelector("small");
      status.removeAttribute("id");
      pane.append(row);
      const update = await renderHead(host, id, {
        listening: false,
        computing: false,
      });
      return { id, row, label, svg: host.firstChild, status, update };
    }),
  );
  window.probe = { pane, items };
  await document.fonts.ready;
}

/** Schaal tekst op basis van de werkelijke groottes bij de huidige viewport. */
function measure({ scales, poseTest }) {
  const { pane, items } = window.probe;
  const nodes = [...document.querySelectorAll("body,body *:not(svg *)")];
  const sizes = nodes.map((el) => parseFloat(getComputedStyle(el).fontSize));
  const failures = new Set();
  let poses = 0;
  const overlaps = (a, b) =>
    a.left < b.right - 1 &&
    b.left < a.right - 1 &&
    a.top < b.bottom - 1 &&
    b.top < a.bottom - 1;
  const rect = (el) => el.getBoundingClientRect();
  for (const factor of scales) {
    nodes.forEach((el, i) => (el.style.fontSize = sizes[i] * factor + "px"));
    if (document.documentElement.scrollWidth > innerWidth + 1)
      failures.add(factor + " page");
    for (const el of document.querySelectorAll(
      "header,nav,.bar,.stage,.paper,.settings,.swatch,.box,.tabs,.device,label,button,.measures div,.brand,textarea,.links,pre",
    )) {
      if (el.scrollWidth > el.clientWidth + 1)
        failures.add(factor + " " + (el.className || el.id || el.localName));
    }
    const portrait = rect(document.querySelector("#portrait"));
    for (const status of document.querySelectorAll("#number,#status"))
      if (overlaps(portrait, rect(status)))
        failures.add(factor + " " + status.id);
    if (!poseTest) continue;
    for (const [step, width] of ["100%", "240px", "65%", "100%"].entries()) {
      pane.style.width = width;
      const listening = !!(step & 1),
        computing = !!(step & 2);
      for (const { status, update } of items) {
        update({ listening, computing });
        status.textContent =
          (listening ? "Luistert" : "Microfoon uit") +
          " · " +
          (computing ? "rekent" : "slaapt");
      }
      for (const { id, svg, label, row } of items) {
        const bounds = rect(svg);
        if (
          !bounds.width ||
          overlaps(bounds, rect(label)) ||
          row.scrollWidth > row.clientWidth + 1 ||
          svg.dataset.listening !== String(listening) ||
          svg.dataset.computing !== String(computing)
        )
          failures.add(factor + " " + id + " " + step);
        for (const shape of svg.querySelectorAll("path,circle")) {
          const r = rect(shape);
          if (!r.width && !r.height) continue;
          if (
            r.left < bounds.left - 1 ||
            r.top < bounds.top - 1 ||
            r.right > bounds.right + 1 ||
            r.bottom > bounds.bottom + 1
          )
            failures.add(factor + " cropped " + id + " " + step);
        }
        poses++;
      }
    }
  }
  nodes.forEach((el) => el.style.removeProperty("font-size"));
  return { poses, failures: [...failures] };
}

/** Pauzeer de echte CSS-transities en keer halverwege de richting om. */
async function reverse() {
  const { items } = window.probe;
  const set = (listening) => {
    for (const { update } of items) update({ listening, computing: false });
    document.body.getBoundingClientRect();
  };
  set(false);
  await Promise.all(
    items.flatMap(({ svg }) =>
      svg.getAnimations({ subtree: true }).map((a) => a.finished),
    ),
  );
  set(true);
  for (const { id, svg } of items) {
    const ear = svg.querySelector("[data-part=ear]");
    const [motion] = ear.getAnimations();
    if (!motion) throw Error("Geen oortransitie " + id);
    motion.pause();
    for (const fraction of [0.25, 0.5]) {
      motion.currentTime = motion.effect.getTiming().duration * fraction;
      const r = ear.getBoundingClientRect(),
        box = svg.getBoundingClientRect();
      if (
        getComputedStyle(ear).transform === "none" ||
        r.left < box.left - 1 ||
        r.top < box.top - 1 ||
        r.right > box.right + 1 ||
        r.bottom > box.bottom + 1
      )
        throw Error("Oor tijdens beweging " + id);
    }
  }
  set(false);
  await Promise.all(
    items.flatMap(({ svg }) =>
      svg.getAnimations({ subtree: true }).map((a) => a.finished),
    ),
  );
  for (const { id, svg } of items)
    if (
      svg.dataset.listening !== "false" ||
      getComputedStyle(svg.querySelector("[data-part=ear]")).transform ===
        "none"
    )
      throw Error("Onjuiste eindpose " + id);
  return items.length;
}

const { base, server } = await serve();
const results = { scales, widths, ratios, runs: [] };
try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch();
    try {
      for (const ratio of ratios) {
        const entry = {
          engine: engine.name(),
          version: browser.version(),
          ratio,
          poses: 0,
        };
        results.runs.push(entry);
        const page = await browser.newPage({
          deviceScaleFactor: ratio,
          reducedMotion: "reduce",
        });
        await page.goto(process.argv[2] || base + "/brand/");
        await page.waitForSelector("#examples button");
        await page.click(".tabs button:last-child");
        await page.evaluate(prepare);
        entry.actualDPR = await page.evaluate(() => devicePixelRatio);
        assert(Math.abs(entry.actualDPR - ratio) < 0.01);
        for (const width of widths) {
          await page.setViewportSize({ width, height: 900 });
          const { poses, failures } = await page.evaluate(measure, {
            scales,
            poseTest: width === 1360,
          });
          entry.poses += poses;
          assert.deepEqual(
            failures,
            [],
            engine.name() +
              " " +
              ratio +
              " " +
              width +
              " " +
              failures.join(", "),
          );
        }
        assert.equal(entry.poses, 480);
        await page.setViewportSize({ width: 980, height: 900 });
        await page.emulateMedia({ reducedMotion: "no-preference" });
        entry.reversals = await page.evaluate(reverse);
        await page.emulateMedia({
          forcedColors: "active",
          contrast: "more",
          reducedMotion: "reduce",
        });
        entry.contrast = await page.evaluate(() => ({
          forced: matchMedia("(forced-colors:active)").matches,
          more: matchMedia("(prefers-contrast:more)").matches,
          native:
            getComputedStyle(document.querySelector("#share")).appearance !==
            "none",
        }));
        assert.deepEqual(entry.contrast, {
          forced: true,
          more: true,
          native: true,
        });
        await page.close();
        console.log(engine.name(), ratio, entry.poses, "poses OK");
      }
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
  report("extremes", results);
}
