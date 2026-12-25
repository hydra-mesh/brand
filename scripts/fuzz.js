import assert from "node:assert/strict";
import { chromium } from "playwright";
import { serve } from "./server.js";

const seeds =
  process.env.FUZZ_SEED === undefined
    ? [42, 0x48594452]
    : [Number(process.env.FUZZ_SEED)];
const steps = Number(process.env.FUZZ_STEPS ?? 200);
assert(Number.isSafeInteger(steps) && steps > 0, "FUZZ_STEPS > 0");
const browser = await chromium.launch({ executablePath: process.env.CHROME });
const { server, base } = await serve();
try {
  for (const seed of seeds) {
    assert(seed === seed >>> 0, "FUZZ_SEED must be a uint32");
    console.log(`FUZZ_SEED=${seed} FUZZ_STEPS=${steps} node scripts/fuzz.js`);
    const page = await browser.newPage();
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await page.route(base + "/", (route) =>
      route.fulfill({
        contentType: "text/html",
        body: '<link rel="icon" href="data:,"><body>',
      }),
    );
    await page.goto(base + "/");
    await page.evaluate(exercise, { seed, steps });
    await page.close();
    assert.deepEqual(errors, []);
  }
} finally {
  await browser.close();
  server.close();
}

/** Exercise the built ES module as plain JavaScript with actual DOM nodes. */
async function exercise({ seed, steps }) {
  const { token, tokens, heads, loadSVG, svgURL, renderHead } = await import(
    "/brand/dist/index.js"
  );
  let n = seed;
  const pick = (values) => {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    return values[Math.floor((n / 2 ** 32) * values.length)];
  };
  const yes = () => pick([false, true]);
  const aliens = [
    "",
    "🐲",
    "constructor",
    "__proto__",
    "../",
    "a".repeat(8192),
    null,
    undefined,
    [],
    ["ink"],
    {},
    1,
    true,
    Symbol("head"),
  ];
  const unknown = () =>
    yes()
      ? pick(aliens)
      : pick(heads) + pick([" ", "ü", "🌊", "/"]) + pick(heads);
  const good = () => ({ listening: yes(), computing: yes() });
  const bad = () =>
    pick([
      null,
      undefined,
      {},
      { listening: true },
      { computing: false },
      { listening: unknown(), computing: 1 },
      { listening: 0, computing: yes() },
      [],
      12,
      { listening: yes(), computing: "" },
    ]);
  const trace = [];
  function check(ok, message) {
    if (!ok) throw Error(message);
  }
  function expectError(error, name, Type) {
    check(
      error instanceof Type &&
        error.message.startsWith(name + "(): ") &&
        error.message.length > name.length + 10,
      `${name} expected ${Type.name}, got ${error}`,
    );
  }
  function throws(fn, name, Type) {
    try {
      fn();
    } catch (e) {
      return expectError(e, name, Type);
    }
    throw Error(name + " should throw");
  }
  async function rejects(promise, name, Type) {
    check(promise instanceof Promise, name + " must return a promise");
    try {
      await promise;
    } catch (e) {
      return expectError(e, name, Type);
    }
    throw Error(name + " should reject");
  }

  const hosts = ["div", "aside", "span"].map((tag) =>
    document.createElement(tag),
  );
  document.body.append(hosts[0], hosts[1]); // Third host starts detached.
  const model = [];
  async function render(i, id, state) {
    const update = await renderHead(hosts[i], id, state);
    model[i] = { id, state, update, svg: hosts[i].firstChild };
  }
  function verify() {
    model.forEach(({ id, state, svg }, i) => {
      const { listening, computing } = state;
      const label = [
        id,
        listening ? "luistert" : "microfoon uit",
        computing ? "rekent" : "slaapt",
      ].join(", ");
      check(
        hosts[i].childNodes.length === 1 &&
          hosts[i].firstChild === svg &&
          svg.dataset.head === id &&
          svg.dataset.listening === String(listening) &&
          svg.dataset.computing === String(computing) &&
          svg.getAttribute("aria-label") === label,
        "wrong DOM for host " + i,
      );
    });
  }
  const snapshot = () => hosts.map((h) => h.outerHTML).join("");
  const listeners = [];
  const add = EventTarget.prototype.addEventListener;
  EventTarget.prototype.addEventListener = function (...args) {
    listeners.push(args[0]);
    return add.apply(this, args);
  };

  try {
    trace.push("token/identifier regressions");
    for (const key of aliens) {
      trace.push({ key });
      check(token(key) === undefined, "token accepted " + String(key));
      throws(() => svgURL(key), "svgURL", RangeError);
      await rejects(loadSVG(key), "loadSVG", RangeError);
    }
    for (const [key, val] of Object.entries(tokens))
      check(token(key) === val, key);
    for (const id of [...heads, "logo"]) {
      const path = id === "logo" ? "logo.svg" : "heads/" + id + ".svg";
      check(svgURL(id).href === location.origin + "/brand/dist/" + path, path);
      check(
        (await loadSVG(id)).includes(
          `data-head="${id === "logo" ? "tand" : id}"`,
        ),
        id,
      );
    }

    trace.push("render → invalid update → valid update");
    const off = { listening: false, computing: false };
    const on = { listening: true, computing: true };
    for (const target of [
      null,
      undefined,
      {},
      document,
      document.createTextNode(""),
    ])
      await rejects(renderHead(target, "tand", off), "renderHead", TypeError);
    for (const i of hosts.keys()) await render(i, "tand", off);
    verify();
    for (const state of [null, { listening: true, computing: 0 }]) {
      const before = snapshot();
      throws(() => model[0].update(state), "update", TypeError);
      check(snapshot() === before, "partial update");
      model[0].state = state ? off : on;
      model[0].update(model[0].state);
      verify();
    }

    trace.push(
      "invalid render must not cancel pending render or read mutated state",
    );
    const mutable = { ...on };
    const pending = renderHead(hosts[0], "flap", mutable);
    mutable.listening = false;
    await rejects(renderHead(hosts[0], "tand", null), "renderHead", TypeError);
    model[0] = {
      id: "flap",
      state: on,
      update: await pending,
      svg: hosts[0].firstChild,
    };
    verify();

    const realFetch = window.fetch;
    try {
      trace.push("reverse completion order, stale updater");
      let resume;
      window.fetch = () =>
        new Promise((resolve) => {
          resume = resolve;
        });
      const stale = renderHead(hosts[0], "tand", on);
      window.fetch = realFetch;
      await render(0, "snuf", off);
      resume(realFetch(svgURL("tand")));
      (await stale)(on);
      verify();

      for (const fault of [
        () => Promise.reject(new TypeError("offline")),
        () => new Response(null, { status: 503 }),
        () => new Response("<svg>"),
        () => realFetch(svgURL("tand")),
      ]) {
        trace.push(fault.toString());
        const before = snapshot();
        window.fetch = fault;
        await rejects(loadSVG("flap"), "loadSVG", Error);
        await rejects(renderHead(hosts[0], "flap", on), "renderHead", Error);
        check(snapshot() === before, "partial render");
        window.fetch = realFetch;
        await render(0, "flap", off);
        verify();
      }
    } finally {
      window.fetch = realFetch;
    }

    for (let step = 0; step < steps; step++) {
      const i = pick([0, 1, 2]);
      const op = pick([
        "token",
        "asset",
        "render",
        "update",
        "burst",
        "toggle",
      ]);
      const state = yes() ? good() : bad();
      const id = yes() ? pick(heads) : pick(["logo", unknown()]);
      const action = { op, i, state, id };
      trace.push(action);
      const before = snapshot();
      const valid =
        typeof state?.listening === "boolean" &&
        typeof state?.computing === "boolean";
      if (op === "token") {
        const key = (action.key = yes()
          ? pick(Object.keys(tokens))
          : unknown());
        const expected =
          typeof key === "string" && Object.hasOwn(tokens, key)
            ? tokens[key]
            : undefined;
        check(token(key) === expected, "wrong token");
      } else if (op === "asset") {
        if (heads.includes(id) || id === "logo") {
          check((await loadSVG(id)).startsWith("<svg"), "bad SVG");
        } else {
          throws(() => svgURL(id), "svgURL", RangeError);
          await rejects(loadSVG(id), "loadSVG", RangeError);
        }
      } else if (op === "render") {
        const target = (action.target = pick([
          "host",
          "host",
          "host",
          "text",
          "document",
          "other",
        ]));
        const host =
          target === "host"
            ? hosts[i]
            : target === "document"
              ? document
              : target === "text"
                ? document.createTextNode("")
                : (action.value = pick(aliens));
        if (host === hosts[i] && heads.includes(id) && valid) {
          await render(i, id, state);
        } else {
          const Type =
            host === hosts[i] && !heads.includes(id) ? RangeError : TypeError;
          await rejects(renderHead(host, id, state), "renderHead", Type);
          check(snapshot() === before, "partial render");
        }
      } else if (op === "toggle") {
        if (hosts[i].isConnected) hosts[i].remove();
        else document.body.append(hosts[i]);
      } else if (op === "burst") {
        action.states = Array.from({ length: 16 }, good);
        for (const next of action.states) {
          model[i].update(next);
          model[i].state = next;
          verify();
        }
      } else if (valid) {
        model[i].update(state);
        model[i].state = state;
      } else {
        throws(() => model[i].update(state), "update", TypeError);
        check(snapshot() === before, "partial update");
      }
      verify();
    }
    check(!listeners.length, "unexpected listener(s): " + listeners);
  } catch (error) {
    const log = JSON.stringify(trace, (_, v) => {
      if (v === undefined || typeof v === "symbol") return String(v);
      return typeof v === "string" && v.length === 8192 ? "a × 8192" : v;
    });
    throw Error(`seed=${seed}: ${error.stack}\n${log}`);
  } finally {
    EventTarget.prototype.addEventListener = add;
  }
}
