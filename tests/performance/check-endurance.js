import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Read one log, never concatenate jobs that launched separate browsers.
const path = process.argv[2] ?? "reports/endurance.jsonl";
const seconds = Number(process.argv[3] ?? process.env.LOAD_SECONDS ?? 28800);
assert(Number.isFinite(seconds) && seconds > 0);
const rows = readFileSync(path, "utf8")
  .trim()
  .split("\n")
  .map((line) => JSON.parse(line));
const [config, { before }] = rows;
assert.equal(config.mode, "endurance");
assert.equal(config.seconds, seconds, "unexpected duration");
assert.equal(rows.filter((row) => row.mode).length, 1, "multiple runs");
const { after, heapDelta } = rows.at(-1);
assert(after, "incomplete report, missing final sample");
const load = rows.findIndex((row) => row.switches && !row.mode);
assert(
  load >= 2 &&
    rows[load].switches === config.switches &&
    rows[load].mounts === config.mounts,
);
const samples = rows.slice(load + 1, -2);
const recovery = rows.at(-2);
assert.equal(recovery.hz, 30);
assert.equal(recovery.count, 20);
assert(recovery.durationMs >= 1000 && recovery.rounds > 0);
let measuredMs = 0;
for (const [i, sample] of samples.entries()) {
  assert.equal(sample.hz, [10, 30, 60, 120][i % 4]);
  assert.equal(sample.count, 20);
  assert(sample.durationMs > 0 && sample.rounds > 0);
  assert(sample.jsEventListeners <= before.jsEventListeners);
  measuredMs += sample.durationMs;
}
// GC and changing the portrait happen between the timed samples.
assert(measuredMs >= seconds * 990, "less than 99% of requested duration measured");
assert.equal(heapDelta, after.usedSize - before.usedSize);
assert(heapDelta < 8 * 1024 ** 2);
assert(
  after.nodes <= before.nodes + 100 && after.documents <= before.documents + 1,
);
assert(after.jsEventListeners <= before.jsEventListeners);
assert(recovery.jsEventListeners <= before.jsEventListeners);
console.log({
  seconds,
  measuredMs,
  windows: samples.length,
  heapDelta,
  extraNodes: after.nodes - before.nodes,
  extraListeners: after.jsEventListeners - before.jsEventListeners,
  worstP95: Math.max(...samples.map((s) => s.p95)),
  longTasks: samples.reduce((n, s) => n + s.longTasks, 0),
  recoveryHz: recovery.actualHz,
});
