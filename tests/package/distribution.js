import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { resolve, join, basename } from "node:path";
import { unzipSync } from "fflate";
import { tokens, token, heads } from "../../dist/index.js";

const read = (file) => readFileSync(file, "utf8");
const variables = read("assets/colors.css").replace(/^\/\*.*?\*\/\n/, "");
assert.equal(
  variables,
  read("dist/theme.css").match(/:root \{[^}]+\}\n/)[0],
  "CSS variables differ between the theme and standalone export",
);
assert.deepEqual(
  readdirSync("src/heads")
    .filter((file) => file.endsWith(".svg"))
    .sort(),
  heads.map((id) => id + ".svg").sort(),
  "The source directory must match the public head list",
);
const approved = JSON.parse(read("tests/fixtures/approved-tokens.json"));
assert.deepEqual(tokens, approved);
assert.deepEqual(JSON.parse(read("dist/tokens.json")), approved);
assert(read("dist/index.d.ts").includes(JSON.stringify(approved, null, 2)));
for (const [key, value] of Object.entries(approved))
  assert.equal(token(key), value);
const cwd = mkdtempSync(join(tmpdir(), "brand-distribution-"));
const source = "src/brand.tokens.json";
const original = read(source);
const path = join(cwd, source);
const build = ["scripts/build.js"];
const pkg =
  "_site/brand/hydra-mesh-brand-" + JSON.parse(read("package.json")).version;

/** Compare both archives with the expected sources. */
function verifyArchives() {
  const checksums = [".tgz", ".zip"].map((ext) => {
    const file = pkg + ext;
    const hash = createHash("sha256").update(readFileSync(file)).digest("hex");
    return hash + "  " + basename(file) + "\n";
  });
  assert.equal(read("_site/brand/SHA256SUMS"), checksums.join(""));
  const zip = unzipSync(readFileSync(pkg + ".zip"));
  const expected = [
    "package.json",
    "README.md",
    "LICENSE",
    source,
    "assets/colors.css",
    "dist/theme.css",
    "dist/tokens.js",
    "dist/tokens.json",
    "dist/index.js",
    "dist/index.d.ts",
    "dist/logo.svg",
    ...heads.map((id) => "dist/heads/" + id + ".svg"),
    ...readdirSync("fonts")
      .filter((f) => /^(source-serif-4|patrick-hand|nunito-sans)-/.test(f))
      .map((f) => "fonts/" + f),
  ].sort();
  const tar = execFileSync("tar", ["-tzf", pkg + ".tgz"], { encoding: "utf8" })
    .trim()
    .split("\n");
  assert.deepEqual(
    tar.sort(),
    expected.map((f) => "package/" + f),
  );
  assert.deepEqual(Object.keys(zip).sort(), expected);
  execFileSync("tar", ["-xzf", resolve(pkg + ".tgz")], { cwd });
  for (const file of expected) {
    const bytes = readFileSync(file);
    assert(bytes.equals(zip[file]), "ZIP: " + file);
    assert(
      bytes.equals(readFileSync(join(cwd, "package", file))),
      "npm: " + file,
    );
  }
  console.log(expected.length, "files per archive");
}

try {
  verifyArchives();
  for (const file of [
    "package.json",
    "README.md",
    "LICENSE",
    "src",
    "guide",
    "fonts",
    ...build,
  ])
    cpSync(file, join(cwd, file), { recursive: true });
  symlinkSync(resolve("node_modules"), join(cwd, "node_modules"), "junction");
  // Rebuild in another process and time zone.
  execFileSync(process.execPath, build, {
    cwd,
    env: { ...process.env, TZ: "Pacific/Auckland" },
  });
  for (const ext of [".zip", ".tgz"])
    assert(
      readFileSync(pkg + ext).equals(readFileSync(join(cwd, pkg + ext))),
      "not reproducible: " + ext,
    );
  const cases = [
    ["circular", (s) => (s.palette.wood.$value = "{palette.wood}"), /circular/],
    ["missing", (s) => (s.ink.$value = "{palette.unknown}"), /Unknown/],
    [
      "negative",
      (s) => (s.palette.wood.$value.components[1] = -0.1),
      /sRGB component/,
    ],
    [
      "too large",
      (s) => (s.palette.wood.$value.components[2] = 1.01),
      /sRGB component/,
    ],
    [
      "wrong type",
      (s) => (s.palette.wood.$value.components[0] = null),
      /sRGB component/,
    ],
    ["unit", (s) => (s.motion.ear.$value.unit = "px"), /Invalid unit/],
    ["name collision", (s) => (s["space-xs"] = s.ink), /Duplicate token name/],
    ["duplicate key", null, /Duplicate key/],
  ];
  for (const [name, mutate, reason] of cases) {
    const tree = JSON.parse(original);
    mutate?.(tree);
    writeFileSync(
      path,
      mutate ? JSON.stringify(tree) : original.replace("{", '{"ink":null,'),
    );
    const result = spawnSync(process.execPath, build, {
      cwd,
      encoding: "utf8",
    });
    assert.equal(result.status, 1, name);
    assert.match(
      result.stderr,
      reason,
      name + " " + result.stderr.slice(0, 200),
    );
  }
  console.log(
    "Reproducible archives and",
    cases.length,
    "rejected DTCG mutations",
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
