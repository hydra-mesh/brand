import { execFileSync } from "node:child_process";
import assert from "node:assert/strict";

/** Use ten shards per engine. Local runs may override the step count. */
function run(script, env = {}) {
  execFileSync(process.execPath, ["tests/" + script + ".js"], {
    stdio: "inherit",
    env: { ...process.env, ...env },
  });
}

const engines = ["chromium", "firefox", "webkit"];
if (process.argv[2] === "model") {
  const BROWSER = process.argv[3];
  assert(engines.includes(BROWSER));
  for (let shard = 0; shard < 10; shard++)
    run("api/model", {
      BROWSER,
      MODEL_STEPS: process.env.MODEL_STEPS ?? "100000",
      MODEL_SHARD: String(shard),
    });
} else {
  assert(!process.argv[2]);
  for (const BROWSER of engines) run("api/chaos", { BROWSER });
  for (const script of [
    "browser/navigation",
    "browser/resume",
    "browser/motion-diff",
    "performance/retention",
    "api/mutations",
    "package/integrations",
    "browser/accessibility",
    "browser/extremes",
  ])
    run(script);
}
