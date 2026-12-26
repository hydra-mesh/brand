import { execFileSync } from "node:child_process";

const url = "https://hydra-mesh.github.io/brand/";
for (const test of ["guide", "hydra", "accessibility"]) {
  execFileSync(
    process.execPath,
    [...process.execArgv, "tests/browser/" + test + ".js", url],
    { stdio: "inherit" },
  );
}
