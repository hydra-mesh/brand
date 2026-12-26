import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { resolve } from "node:path";
import * as brand from "@hydra-mesh/brand";

const read = (path) => readFileSync(path, "utf8");
const manifest = JSON.parse(read("package.json"));
const lock = JSON.parse(read("package-lock.json"));
const { version, name } = manifest;
assert.equal(lock.version, version);
assert.equal(lock.packages[""].version, version);
assert.equal(name, "@hydra-mesh/brand");
assert.equal(manifest.license, "MIT");
assert.equal(manifest.dependencies, undefined);
assert.match(version, /^\d+\.\d+\.\d+$/);
assert(
  read("README.md").includes("github:hydra-mesh/brand#v" + version + "\n"),
);
assert(read("CHANGELOG.md").includes("## " + version + "\n"));

const expected = {
  ".": { types: "./dist/index.d.ts", default: "./dist/index.js" },
  "./theme.css": "./dist/theme.css",
  "./tokens.json": "./dist/tokens.json",
  "./heads/*.svg": "./dist/heads/*.svg",
  "./logo.svg": "./dist/logo.svg",
  "./brand.tokens.json": "./src/brand.tokens.json",
  "./assets/colors.css": "./assets/colors.css",
};
assert.deepEqual(manifest.exports, expected);
assert.deepEqual(Object.keys(brand).sort(), [
  "heads",
  "loadSVG",
  "renderHead",
  "svgURL",
  "token",
  "tokens",
]);
for (const [key, path] of Object.entries(expected)) {
  for (const id of key.includes("*") ? brand.heads : [""]) {
    const specifier = (name + key.slice(1)).replace("*", id);
    const target = resolve((path.default ?? path).replace("*", id));
    assert.equal(fileURLToPath(import.meta.resolve(specifier)), target);
    assert(read(target).length > 0);
  }
}
// Token values have their own approval fixture. Guard the remaining declarations independently.
const declarations = read("dist/index.d.ts");
const signature = read("tests/fixtures/public-api.txt");
assert.equal(
  declarations.slice(declarations.indexOf("export type Token")),
  signature,
);
for (const selector of [
  "hydra",
  "hydra-title",
  "hydra-notes",
  "hydra-switch",
  "hydra-button",
])
  assert.match(
    read("dist/theme.css"),
    new RegExp("\\." + selector + "\\s*\\{"),
  );
console.log("Public API and release metadata OK", version);
