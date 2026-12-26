import assert from "node:assert/strict";
import { setTimeout as sleep } from "node:timers/promises";
import { chromium } from "playwright";
import { serve } from "./server.js";
import { report } from "./lab.js";

const pause = Number(process.env.RESUME_MS ?? 3000);
assert(Number.isSafeInteger(pause) && pause >= 500 && pause <= 2147483647);

// Een gewone Playwright-pagina emuleert focus, ook op de achtergrond.
// Gebruik één echte Chromium-tab buiten Playwrights eigen paginabeheer.
async function tab(cdp, browserContextId, url) {
  const { targetId } = await cdp.send("Target.createTarget", {
    url,
    browserContextId,
  });
  const { sessionId } = await cdp.send("Target.attachToTarget", { targetId });
  let seq = 0;
  async function send(method, params = {}) {
    const id = ++seq;
    return new Promise((resolve, reject) => {
      function done(error, result) {
        clearTimeout(timeout);
        cdp.off("Target.receivedMessageFromTarget", receive);
        if (error) reject(error);
        else resolve(result);
      }
      function receive(event) {
        if (event.sessionId !== sessionId) return;
        const message = JSON.parse(event.message);
        if (message.id === id)
          done(
            message.error && new Error(message.error.message),
            message.result,
          );
      }
      const timeout = setTimeout(
        () => done(new Error("Timeout: " + method)),
        15000,
      );
      cdp.on("Target.receivedMessageFromTarget", receive);
      cdp
        .send("Target.sendMessageToTarget", {
          sessionId,
          message: JSON.stringify({ id, method, params }),
        })
        .catch(done);
    });
  }
  async function evaluate(expression) {
    const { result, exceptionDetails } = await send("Runtime.evaluate", {
      expression,
      awaitPromise: true,
      returnByValue: true,
    });
    if (exceptionDetails)
      throw Error(
        exceptionDetails.exception?.description ?? exceptionDetails.text,
      );
    return result.value;
  }
  return { targetId, send, evaluate };
}

async function setup() {
  const { heads, renderHead } = await import(
    new URL("./dist/index.js", document.baseURI)
  );
  const state = (n) => ({
    listening: Boolean(n & 1),
    computing: Boolean(n & 2),
  });
  const instances = await Promise.all(
    heads.map(async (id, i) => {
      const host = document.createElement("div");
      document.body.append(host);
      const update = await renderHead(host, id, state(i));
      return { host, id, update };
    }),
  );
  window.events = [];
  window.errors = [];
  addEventListener("error", (event) => errors.push(event.message));
  addEventListener("unhandledrejection", (event) =>
    errors.push(String(event.reason)),
  );
  let frames = 0;
  function tick() {
    frames++;
    requestAnimationFrame(tick);
  }
  tick();
  for (const name of ["visibilitychange", "freeze", "resume"]) {
    document.addEventListener(name, () =>
      events.push({
        name,
        hidden: document.hidden,
        frames,
        time: performance.now(),
      }),
    );
  }
  window.change = (offset) =>
    instances.forEach(({ update }, i) => update(state(i + offset)));
  window.check = async (offset) => {
    await new Promise(requestAnimationFrame);
    await Promise.all(
      instances.flatMap(({ host }) =>
        host.getAnimations({ subtree: true }).map((a) => a.finished),
      ),
    );
    for (const [i, { host, id }] of instances.entries()) {
      const { listening, computing } = state(i + offset);
      const svg = host.firstElementChild;
      const style = (part) =>
        getComputedStyle(svg.querySelector('[data-part="' + part + '"]'));
      if (
        svg.dataset.head !== id ||
        svg.dataset.listening !== String(listening) ||
        svg.dataset.computing !== String(computing) ||
        (style("ear").transform === "none") !== listening ||
        (style("awake").display !== "none") !== computing ||
        (style("sleep").display === "none") !== computing ||
        style("awake").opacity !== "1"
      )
        throw Error(JSON.stringify({ id, offset, listening, computing }));
    }
    return instances.length;
  };
  return check(0);
}

const browser = await chromium.launch({
  channel: "chromium",
  ignoreDefaultArgs: [
    "--disable-backgrounding-occluded-windows",
    "--disable-renderer-backgrounding",
    "--disable-background-timer-throttling",
  ],
});
const { base, server } = await serve();
try {
  const cdp = await browser.newBrowserCDPSession();
  const { browserContextId } = await cdp.send("Target.createBrowserContext");
  const { targetId, evaluate, send } = await tab(
    cdp,
    browserContextId,
    "about:blank",
  );
  await send("Page.navigate", { url: base + "/brand/" });
  async function until(expression) {
    for (let i = 0; i < 100; i++) {
      if (await evaluate(expression)) return;
      await sleep(100);
    }
    throw Error("Timeout: " + expression);
  }
  await until(
    '!!document.querySelector("#examples button") && document.readyState === "complete" && !document.hidden',
  );
  assert.equal(await evaluate("(" + setup + ")()"), 20);
  const { targetId: other } = await cdp.send("Target.createTarget", {
    url: "about:blank",
    browserContextId,
    background: true,
  });
  for (const offset of [1, 3]) {
    await evaluate("change(" + offset + ")");
    await cdp.send("Target.activateTarget", { targetId: other });
    await until("document.hidden");
    await evaluate("change(" + (offset + 1) + ")");
    if (offset === 3)
      await send("Page.setWebLifecycleState", { state: "frozen" });
    await sleep(pause);
    if (offset === 3)
      await send("Page.setWebLifecycleState", { state: "active" });
    await cdp.send("Target.activateTarget", { targetId });
    await until("!document.hidden");
    assert.equal(await evaluate("check(" + (offset + 1) + ")"), 20);
  }
  assert.equal(await evaluate("change(5);check(5)"), 20);
  const { events, errors } = await evaluate("({events,errors})");
  report("resume", { version: browser.version(), pause, events, errors });
  assert.deepEqual(errors, []);
  assert.deepEqual(
    events.map((e) =>
      e.name === "visibilitychange"
        ? e.hidden
          ? "hidden"
          : "visible"
        : e.name,
    ),
    ["hidden", "visible", "hidden", "freeze", "resume", "visible"],
  );
  assert(events[1].time - events[0].time >= pause * 0.9);
  assert(events[3].hidden && events[4].hidden);
  assert.equal(events[3].frames, events[4].frames);
  assert(events[4].time - events[3].time >= pause * 0.9);
  console.log("Chromium", browser.version(), events);
} finally {
  await browser.close();
  server.close();
}
