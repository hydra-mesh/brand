import assert from "node:assert/strict";
import { report } from "./lab.js";
import { chromium, firefox, webkit } from "playwright";
import { tokens } from "../dist/index.js";
import { serve } from "./server.js";

/** Berekent relatieve luminantie op basis van de opgeloste sRGB-waarden. */
function luminance(token) {
  const values = tokens[token]
    .slice(1)
    .match(/../g)
    .map((hex) => parseInt(hex, 16) / 255);
  return values.reduce(
    (sum, c, i) =>
      sum +
      [0.2126, 0.7152, 0.0722][i] *
        (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4),
    0,
  );
}

function contrasts() {
  const pairs = [];
  for (const bg of ["surface", "background"]) {
    for (const fg of ["ink", "ink-secondary", "active"])
      pairs.push([fg, bg, 4.5]);
    for (const fg of ["focus", "control", "dragon"]) pairs.push([fg, bg, 3]);
  }
  pairs.push(["on-control", "control", 4.5]);
  return pairs.map(([fg, bg, min]) => {
    const a = luminance(fg),
      b = luminance(bg);
    const ratio = (Math.max(a, b) + 0.05) / (Math.min(a, b) + 0.05);
    assert(ratio >= min, fg + " op " + bg);
    return { fg, bg, min, ratio };
  });
}

/** Bewaar ook handmatig te controleren regels, zonder ze als geslaagd te tellen. */
async function audit(page, name, results) {
  const report = await page.evaluate(async () => {
    const { testEngine, passes, violations, incomplete } =
      await axe.run(document);
    const summary = (rule) => ({
      id: rule.id,
      nodes: rule.nodes.map((n) => n.target),
    });
    return {
      testEngine,
      passed: passes.length,
      violations: violations.map(summary),
      incomplete: incomplete.map(summary),
    };
  });
  results[name] = report;
  assert.deepEqual(report.violations, [], name);
}

// Volg de echte tabvolgorde tot het laatste voorbeeld, inclusief links en kopieerknoppen.
async function keyboard(page, result) {
  const selectors = "a[href],button:enabled,input:enabled,textarea,summary";
  const order = await page
    .locator(selectors)
    .and(page.locator(":visible"))
    .elementHandles();
  for (const [index, control] of order.entries()) {
    await page.keyboard.press("Tab");
    const focus = await control.evaluate((el) => {
      const r = el.getBoundingClientRect();
      const style = getComputedStyle(el);
      const top = el.closest("header")
        ? 0
        : document.querySelector("header").offsetHeight;
      return {
        type: el.localName,
        label: el.id || el.textContent.trim().slice(0, 20),
        active: el === document.activeElement && el.matches(":focus-visible"),
        ring: style.outlineWidth,
        visible:
          r.bottom > top &&
          r.top < innerHeight &&
          r.left >= 0 &&
          r.right <= innerWidth,
      };
    });
    assert(
      focus.active && focus.visible && parseFloat(focus.ring) > 0,
      index + " " + JSON.stringify(focus),
    );
    if (focus.label === "mic" || focus.label === "task") {
      await page.keyboard.press("Space");
      const status =
        focus.label === "mic"
          ? "Microfoon uit · rekent"
          : "Microfoon uit · slaapt";
      assert.equal(await page.textContent("#status"), status);
    }
    if (focus.label === "Kopieer") {
      const name = await control.getAttribute("aria-label");
      assert(name?.startsWith("Kopieer "));
      await page.keyboard.press("Enter");
      assert.equal(
        await page.evaluate(() => window.copied),
        await control.evaluate((el) => el.previousElementSibling.textContent),
      );
      assert.equal(await page.textContent("#message"), "Gekopieerd");
    }
    if (focus.label === "Flap") {
      await page.keyboard.press("Enter");
      await page.waitForSelector("#portrait [data-head=flap]");
      assert.equal(
        await page.getByRole("button", { name: "Flap", pressed: true }).count(),
        1,
      );
    }
    if (focus.type === "summary") {
      await page.keyboard.press("Space");
      assert(await page.isVisible("details[open] p"));
    }
    if (focus.label === "Starten") {
      await page.keyboard.press("Enter");
      assert.equal(await control.textContent(), "Pauzeren");
    }
    if (focus.type === "textarea") {
      await page.keyboard.type("Hydra");
      assert((await page.inputValue("textarea")).includes("Hydra"));
    }
  }
  result.tabStops = order.length;
  assert(order.length >= 60);
  // Ook terug navigeren, zonder muis. De knoppen vormen een groep met aria-pressed.
  const key = (k) => page.keyboard.press(k);
  await page.getByRole("button", { name: "Sessie", pressed: true }).focus();
  await key("Tab");
  await key("Enter");
  await audit(page, "files", result);
  await page.getByRole("button", { name: "Bestanden", pressed: true }).focus();
  await key("Tab");
  await key("Tab");
  assert(
    await page.locator("#add").evaluate((el) => el === document.activeElement),
    await page.evaluate(() => document.activeElement.outerHTML.slice(0, 200)),
  );
  const [dialog] = await Promise.all([
    page.waitForEvent("filechooser"),
    key("Enter"),
  ]);
  await dialog.setFiles([]);
  await key("Shift+Tab");
  await key("Space");
  await page
    .getByRole("button", { name: "Toestellen", pressed: true })
    .waitFor();
  await audit(page, "devices", result);
  await page.getByRole("button", { name: "Toestellen", pressed: true }).focus();
  for (const [name, status] of [
    ["Microfoon delen", "Luistert · slaapt"],
    ["Rekenkracht delen", "Luistert · slaapt · beschikbaar"],
    ["Rekentaak uitvoeren", "Luistert · rekent"],
  ]) {
    await key("Tab");
    const toggle = page.getByRole("switch", { name, checked: false });
    assert(await toggle.evaluate((el) => el === document.activeElement));
    await key("Space");
    assert.equal(
      await page.getByRole("switch", { name, checked: true }).count(),
      1,
    );
    assert.equal(await page.textContent("#activity"), status);
  }
  assert(
    await page
      .locator("#mine [data-part=ear]")
      .evaluate((el) => getComputedStyle(el).transitionDuration === "0s"),
  );
  assert.equal(
    await page
      .getByRole("status")
      .filter({ hasText: "Luistert · rekent" })
      .count(),
    1,
  );
}

const { base, server } = await serve();
const results = { contrast: contrasts() };
try {
  for (const engine of [chromium, firefox, webkit]) {
    const browser = await engine.launch();
    try {
      const result = (results[engine.name()] = { version: browser.version() });
      const page = await browser.newPage({ reducedMotion: "reduce" });
      page.setDefaultTimeout(15000);
      // Schakel onderschepping in vóór de eerste toetsaanslag in Chromium.
      page.on("filechooser", () => {});
      await page.addInitScript(() => {
        Object.defineProperty(navigator, "clipboard", {
          value: {
            writeText: async (text) => {
              window.copied = text;
            },
          },
        });
      });
      await page.goto(process.argv[2] || base + "/brand/");
      await page.waitForSelector("#examples button");
      await page.addScriptTag({ path: "node_modules/axe-core/axe.min.js" });
      // Axe kan het patroon op de bovenliggende .paper niet altijd beoordelen.
      // Controleer ook de feitelijk toegepaste paren, inclusief de maatvoorbeelden.
      const wrongColors = await page.evaluate((tokens) => {
        const sample = document.createElement("span");
        const rgb = (key) => {
          sample.style.color = tokens[key];
          return sample.style.color;
        };
        const wrong = [];
        for (const [selector, foreground, background] of [
          ["#number", "ink-secondary", "#number"],
          ["#status", "active", "#status"],
          [".measures code, .measures span", "ink", ".measures"],
        ]) {
          const elements = document.querySelectorAll(selector);
          if (!elements.length) wrong.push(selector);
          for (const el of elements) {
            const panel = getComputedStyle(el.closest(background));
            if (
              getComputedStyle(el).color !== rgb(foreground) ||
              panel.backgroundColor !== rgb("surface") ||
              panel.backgroundImage !== "none"
            )
              wrong.push(el.outerHTML.slice(0, 100));
          }
        }
        return wrong;
      }, tokens);
      assert.deepEqual(wrongColors, []);
      await audit(page, "session", result);
      await keyboard(page, result);
      console.log(
        engine.name(),
        result.tabStops,
        "tabstops en drie axe-scans OK",
      );
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
  report("accessibility", results);
}
