import { execFileSync } from "node:child_process";

// guide builds the consumer used by the budget and layout tests.
for (const test of [
  "package/api",
  "package/distribution",
  "browser/guide",
  "performance/budgets",
  "package/consumer",
  "api/fuzz",
  "api/model",
  "browser/hydra",
  "browser/layout",
]) {
  console.log("Core ·", test);
  execFileSync(process.execPath, ["tests/" + test + ".js"], {
    stdio: "inherit",
  });
}
