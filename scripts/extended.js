import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

/** Dezelfde tien reeksen per engine. Een lokale proef kan minder stappen per reeks vragen. */
function run(script, env = {}) {
  execFileSync(process.execPath, ["scripts/" + script + ".js"], {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
}

const engines = ["chromium", "firefox", "webkit"];
if (process.argv[2] === "model") {
  const BROWSER = process.argv[3];
  assert(engines.includes(BROWSER));
  for (let shard = 0; shard < 10; shard++)
    run("model", {
      BROWSER,
      MODEL_STEPS: process.env.MODEL_STEPS ?? "100000",
      MODEL_SHARD: String(shard),
    });
} else {
  assert(!process.argv[2]);
  for (const BROWSER of engines) run("chaos", { BROWSER });
  for (const script of [
    "navigation",
    "resume",
    "motion-diff",
    "retention",
    "mutations",
    "integrations",
    "accessibility",
    "extremes",
  ])
    run(script);
}
