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
import { resolve, join } from "node:path";
import { unzipSync } from "fflate";
import { tokens, token, heads } from "../dist/index.js";

const read = (file) => readFileSync(file, "utf8");
const variables = read("assets/colors.css").replace(/^\/\*.*?\*\/\n/, "");
assert.equal(
  variables,
  read("dist/theme.css").match(/:root \{[^}]+\}\n/)[0],
  "CSS-variabelen verschillen tussen het thema en de losse export",
);
assert.deepEqual(
  readdirSync("src/heads")
    .filter((file) => file.endsWith(".svg"))
    .sort(),
  heads.map((id) => id + ".svg").sort(),
  "De bronmap moet precies de publieke koppen bevatten",
);
const approved = JSON.parse(read("scripts/approved-tokens.json"));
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

/** Vergelijk de inhoud van beide distributies met de verwachte bronnen. */
function verifyArchives() {
  const zip = unzipSync(readFileSync(pkg + ".zip"));
  const expected = [
    "package.json",
    "README.md",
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
  console.log(expected.length, "bestanden per archief");
}

try {
  verifyArchives();
  for (const file of [
    "package.json",
    "README.md",
    "src",
    "guide",
    "fonts",
    ...build,
  ])
    cpSync(file, join(cwd, file), { recursive: true });
  symlinkSync(resolve("node_modules"), join(cwd, "node_modules"), "junction");
  // Forceer een nieuw proces en een andere tijdzone voor de tweede build.
  execFileSync(process.execPath, build, {
    cwd,
    env: { ...process.env, TZ: "Pacific/Auckland" },
  });
  for (const ext of [".zip", ".tgz"])
    assert(
      readFileSync(pkg + ext).equals(readFileSync(join(cwd, pkg + ext))),
      "niet reproduceerbaar: " + ext,
    );
  const cases = [
    [
      "cyclisch",
      (s) => (s.palette.wood.$value = "{palette.wood}"),
      /cyclische/,
    ],
    ["ontbrekend", (s) => (s.ink.$value = "{palette.unknown}"), /Onbekende/],
    [
      "negatief",
      (s) => (s.palette.wood.$value.components[1] = -0.1),
      /sRGB-component/,
    ],
    [
      "te groot",
      (s) => (s.palette.wood.$value.components[2] = 1.01),
      /sRGB-component/,
    ],
    [
      "verkeerd type",
      (s) => (s.palette.wood.$value.components[0] = null),
      /sRGB-component/,
    ],
    ["eenheid", (s) => (s.motion.ear.$value.unit = "px"), /Ongeldige eenheid/],
    ["naamconflict", (s) => (s["space-xs"] = s.ink), /Dubbele tokennaam/],
    ["dubbele sleutel", null, /Dubbele sleutel/],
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
    "Reproduceerbare archieven en",
    cases.length,
    "afgewezen DTCG-mutaties",
  );
} finally {
  rmSync(cwd, { recursive: true, force: true });
}
