import assert from "node:assert/strict";
import { chromium, firefox, webkit } from "playwright";
import { serve } from "./server.js";

/** Controleert de drie voorbeelden via de bediening van de stijlgids. */
async function examples(page) {
  const notes = page.locator("article textarea");
  assert.equal(await notes.count(), 1);
  assert(await notes.isEditable());
  const text = "Eerste regel\n\nTweede alinea 🐉";
  await notes.fill(text);
  await page.click(".tabs button:nth-child(2)");
  const preview = page.locator("#list a img");
  assert(await preview.isVisible());
  assert(
    await preview.evaluate(async (img) => {
      await img.decode();
      return img.naturalWidth > 0 && img.src === img.closest("a").href;
    }),
  );
  await page.setInputFiles("#files", "guide/haven.svg");
  const upload = page.locator("#list > div:first-child img");
  await upload.waitFor({ state: "visible", timeout: 3000 });
  assert(
    await upload.evaluate(async (img) => {
      await img.decode();
      return img.src.startsWith("blob:") && img.naturalWidth > 0;
    }),
  );
  await page.click(".tabs button:last-child");
  const device = page.locator("#mine svg");
  for (const [control, mic, power, job] of [
    ["power", false, true, false],
    ["share", true, true, false],
    ["job", true, true, true],
    ["share", false, true, true],
    ["power", false, false, false],
    ["share", true, false, false],
  ]) {
    await page.click("#" + control);
    assert.equal(await page.isChecked("#share"), mic);
    assert.equal(await page.isChecked("#power"), power);
    assert.equal(await page.isEnabled("#job"), power);
    assert.equal(await page.isChecked("#job"), job);
    assert.equal(await device.getAttribute("data-listening"), String(mic));
    assert.equal(await device.getAttribute("data-computing"), String(job));
    assert(
      await device
        .locator(job ? "[data-part=awake]" : "[data-part=sleep]")
        .isVisible(),
    );
  }
  await page.click(".tabs button:first-child");
  assert.equal(await notes.inputValue(), text);
}

/** Draait in de browser. Naburige koppen staan steeds in verschillende poses. */
async function poses() {
  const { heads, renderHead, loadSVG } = await import("./dist/index.js");
  const logo = new DOMParser().parseFromString(
    await loadSVG("logo"),
    "image/svg+xml",
  );
  if (
    heads.length !== 20 ||
    heads[1] !== "tand" ||
    logo.documentElement.getAttribute("data-head") !== heads[1] ||
    logo.querySelector("[data-part=ear]")
  )
    throw Error("Logo moet Tand zijn");
  const state = (n) => ({
    listening: Boolean(n & 1),
    computing: Boolean(n & 2),
  });
  const instances = await Promise.all(
    heads.map(async (id, index) => {
      const host = document.createElement("div");
      document.body.append(host);
      const update = await renderHead(host, id, state(index));
      return { host, id, update };
    }),
  );
  for (let step = 1; step <= 4; step++) {
    instances.forEach(({ update }, i) => update(state(i + step)));
    // Forceer stijlberekening vóór het wachten op echte transities.
    document.body.getBoundingClientRect();
    await Promise.all(
      instances.flatMap(({ host }) =>
        host
          .getAnimations({ subtree: true })
          .map((animation) => animation.finished),
      ),
    );
    instances.forEach(({ host, id }, i) => {
      const { listening, computing } = state(i + step);
      const style = (part) =>
        getComputedStyle(host.querySelector('[data-part="' + part + '"]'));
      const ear = style("ear");
      const svg = host.firstElementChild;
      const bounds = svg.getBoundingClientRect();
      // Firefox verwerkt de fill-box-oorsprong wel in de schermrechthoek
      // maar niet altijd in getScreenCTM() van een getransformeerde groep.
      for (const shape of svg.querySelectorAll("path, circle")) {
        const rect = shape.getBoundingClientRect();
        if (!rect.width && !rect.height) continue;
        if (
          rect.left < bounds.left - 1 ||
          rect.top < bounds.top - 1 ||
          rect.right > bounds.right + 1 ||
          rect.bottom > bounds.bottom + 1
        )
          throw Error(
            "Afgesneden kop " +
              JSON.stringify({ id, listening, computing, rect, bounds }),
          );
      }
      if (
        svg.dataset.head !== id ||
        (ear.transform === "none") !== listening ||
        (style("awake").display !== "none") !== computing ||
        (style("sleep").display === "none") !== computing ||
        (matchMedia("(prefers-reduced-motion: reduce)").matches &&
          (ear.transitionDuration !== "0s" ||
            style("awake").animationName !== "none"))
      )
        throw Error(JSON.stringify({ id, listening, computing, step }));
    });
  }
  instances.forEach(({ host }) => host.remove());
}

const { base, server } = await serve();
try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch();
    try {
      const errors = [];
      const page = await browser.newPage();
      page.on("pageerror", (e) => errors.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await page.goto(process.argv[2] || base + "/brand/");
      await page.waitForSelector("#examples button");
      await examples(page);
      for (const reducedMotion of ["no-preference", "reduce"]) {
        await page.emulateMedia({ reducedMotion });
        await page.evaluate(poses);
      }
      assert.deepEqual(errors, []);
      console.log(
        engine.name(),
        browser.version(),
        "voorbeelden, Tand en 20 × 4 × 2 poses OK",
      );
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}
