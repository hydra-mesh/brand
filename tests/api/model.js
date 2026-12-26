import fc from "fast-check";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { lab, report } from "../helpers/lab.js";

const shard = Number(process.env.MODEL_SHARD ?? 0);
const seed = Number(process.env.MODEL_SEED ?? 2763) + shard * 1000003;
const steps = Number(process.env.MODEL_STEPS ?? 100);
assert(Number.isSafeInteger(seed) && Number.isSafeInteger(steps) && steps > 0);
const corpus = JSON.parse(readFileSync("tests/fixtures/corpus.json"));
const command = fc.tuple(
  fc.constantFrom(
    "render",
    "update",
    "invalid",
    "stale",
    "detach",
    "replace",
    "attach",
    "tick",
    "render",
  ),
  fc.integer({ max: 2, min: 0 }),
  fc.integer({ max: 19, min: 0 }),
  fc.integer({ max: 3, min: 0 }),
  fc.integer({ max: 8, min: 0 }),
);

await lab(async ({ open, engine }) => {
  const page = await open();
  await page.evaluate(async () => {
    const api = await import("/brand/dist/index.js");
    const files = await Promise.all(api.heads.map((id) => api.loadSVG(id)));
    window.fixture = { api, files };
  });
  const name = `model-${engine}-${shard}`;
  for (const sequence of corpus) await page.evaluate(simulate, sequence);
  let count = 0,
    batch = 0;
  while (count < steps) {
    const limit = steps - count;
    const batchSeed = seed + batch++;
    const property = fc.asyncProperty(
      fc.array(command, {
        minLength: 1,
        maxLength: Math.min(500, limit),
        size: "max",
      }),
      (actions) =>
        page.evaluate(simulate, actions).then(() => {
          count += actions.length;
        }),
    );
    const result = await fc.check(property, {
      seed: batchSeed,
      numRuns: 1,
      unbiased: true,
    });
    if (result.failed) {
      report(name, {
        seed,
        batchSeed,
        path: result.counterexamplePath,
        actions: result.counterexample[0],
        error: result.errorInstance.message,
      });
      throw Error(
        `${name} seed=${seed} batchSeed=${batchSeed} see reports/${name}.json`,
        { cause: result.errorInstance },
      );
    }
  }
  report(name, { engine, seed, shard, count, batch });
  console.log({ engine, seed, shard, count, batch });
});

// Tuple: operation, slot, head index, pose bits, virtual network delay.
async function simulate(actions) {
  const { api, files } = window.fixture;
  const { renderHead, heads } = api;
  const state = (bits) => ({
    listening: !!(bits & 1),
    computing: !!(bits & 2),
  });
  const labels = [
    "microphone off, sleeping",
    "listening, sleeping",
    "microphone off, computing",
    "listening, computing",
  ];
  const slots = [];
  const queue = [];
  let clock = 0;
  function replace(i) {
    slots[i]?.host.remove();
    const host = document.createElement("div");
    document.body.append(host);
    slots[i] = { host };
  }
  function verify() {
    for (const { host, current } of slots) {
      const svg = host.firstChild;
      if (!current) {
        if (svg) throw Error("unexpected render");
        continue;
      }
      const { id, bits } = current;
      if (
        host.childNodes.length !== 1 ||
        svg.dataset.head !== heads[id] ||
        svg.dataset.listening !== String(!!(bits & 1)) ||
        svg.dataset.computing !== String(!!(bits & 2)) ||
        svg.getAttribute("aria-label") !== heads[id] + ", " + labels[bits]
      )
        throw Error(
          `expected ${heads[id]} ${labels[bits]}, got ${svg?.outerHTML.slice(0, 400)}`,
        );
    }
  }
  function start(slot, id, bits, delay) {
    let finish;
    window.fetch = (url) =>
      new Promise((resolve) => {
        const file = files.find(
          (_, i) => api.svgURL(heads[i]).href === url.href,
        );
        finish = () => resolve(new Response(file));
      });
    const promise = renderHead(slot.host, heads[id], state(bits));
    const request = { slot, id, bits, due: clock + delay, promise, finish };
    slot.latest = request;
    queue.push(request);
  }
  async function settle() {
    queue.sort((a, b) => a.due - b.due);
    while (queue.length && queue[0].due <= clock) {
      const request = queue.shift();
      const { slot } = request;
      request.finish();
      request.update = await request.promise;
      if (slot.latest === request) {
        slot.previous = slot.current;
        slot.current = request;
      } else slot.previous = request;
      verify();
    }
  }
  const realFetch = window.fetch;
  try {
    document.body.replaceChildren();
    for (let i = 0; i < 3; i++) {
      replace(i);
      start(slots[i], i, i, 0);
    }
    await settle();
    for (const [op, i, id, bits, delay] of actions) {
      const slot = slots[i];
      const current = slot.current;
      if (op === "render") start(slot, id, bits, delay);
      if (op === "replace") replace(i);
      if (op === "attach") document.body.append(slot.host);
      if (op === "detach") slot.host.remove();
      if (op === "tick") clock += delay;
      if (op === "stale") slot.previous?.update(state(bits));
      if (op === "update" && current) {
        current.update(state(bits));
        current.bits = bits;
      }
      if (op === "invalid" && current) {
        try {
          current.update({ listening: true, computing: bits });
          throw Error("accepted number");
        } catch (e) {
          if (!(e instanceof TypeError)) throw e;
        }
      }
      verify();
      clock++;
      await settle();
    }
    clock = Infinity;
    await settle();
  } finally {
    window.fetch = realFetch;
  }
}
