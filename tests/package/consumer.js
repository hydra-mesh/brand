import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import {
  cpSync,
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { chromium, firefox, webkit } from "playwright";
import { build, preview } from "vite";

const read = (file) => readFileSync(file, "utf8");
const { version } = JSON.parse(read("package.json"));
const tarball = `_site/brand/hydra-mesh-brand-${version}.tgz`;
const example = read("README.md").match(/```js\n([\s\S]*?)```/)[1];
const tmp = mkdtempSync(join(tmpdir(), "hydra-brand-"));

/** Build mutated tokens in isolation. */
function mutatedPackage() {
  const cwd = join(tmp, "library");
  mkdirSync(cwd);
  for (const path of [
    "package.json",
    "README.md",
    "LICENSE",
    "src",
    "scripts/build.js",
    "guide",
    "fonts",
  ])
    cpSync(path, join(cwd, path), { recursive: true });
  symlinkSync(resolve("node_modules"), join(cwd, "node_modules"), "junction");
  const source = join(cwd, "src/brand.tokens.json");
  const tree = JSON.parse(read(source));
  tree.palette.parchment.$value.components = [0x12, 0x34, 0x56].map(
    (c) => c / 255,
  );
  writeFileSync(source, JSON.stringify(tree));
  execFileSync(process.execPath, ["scripts/build.js"], {
    cwd,
    stdio: "inherit",
  });
  return join(cwd, tarball);
}

/** Install into a clean project with no inherited dependencies. */
async function consumer(name, pkg, color) {
  const root = join(tmp, name);
  mkdirSync(root);
  const write = (file, content) => writeFileSync(join(root, file), content);
  write("package.json", JSON.stringify({ private: true, type: "module" }));
  const options = { cwd: root, stdio: "inherit" };
  execFileSync("npm", ["install", pkg, "--no-audit", "--no-fund"], options);
  const installed = JSON.parse(
    read(join(root, "node_modules/@hydra-mesh/brand/package.json")),
  );
  assert.equal(installed.version, version);
  assert.equal(installed.license, "MIT");
  write(
    "check.ts",
    `
    import { token, tokens, type Token } from "@hydra-mesh/brand";
    const key: Token = "ink";
    const value: "${color}" = token(key);
    const dragon: "${color}" = tokens.dragon;
    // @ts-expect-error Unknown token names must fail compilation.
    token("typo");
  `,
  );
  execFileSync(
    process.execPath,
    [
      resolve("node_modules/typescript/bin/tsc"),
      "--noEmit",
      "--strict",
      "--module",
      "nodenext",
      "--target",
      "es2022",
      "check.ts",
    ],
    options,
  );
  write(
    "index.html",
    `<!doctype html><link rel="icon" href="data:,">
    <div id="head"></div><script type="module" src="./main.js"></script>`,
  );
  write(
    "main.js",
    `${example}
    import json from "@hydra-mesh/brand/tokens.json";
    window.result = [ink, json.ink, json.dragon, json["palette-parchment"]];
  `,
  );
  const config = { root, configFile: false, logLevel: "warn", base: "./" };
  await build({ ...config, build: { target: "esnext", assetsInlineLimit: 0 } });
  const server = await preview({
    ...config,
    preview: { host: "127.0.0.1", port: 0 },
  });
  try {
    for (const engine of [chromium, firefox, webkit])
      await checkBrowser(engine, server.resolvedUrls.local[0], name, color);
  } finally {
    await server.close();
  }
}

/** Inspect the requested assets and rendered state. */
async function checkBrowser(engine, url, name, color) {
  const browser = await engine.launch();
  try {
    const page = await browser.newPage({ reducedMotion: "reduce" });
    const requests = [],
      errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("request", (req) => requests.push(new URL(req.url()).pathname));
    page.on("response", (res) => {
      if (!res.ok() && res.status() !== 304)
        errors.push(res.status() + " " + res.url());
    });
    await page.goto(url);
    await page.waitForFunction(() => window.result, null, { timeout: 8000 });
    const values = await page.evaluate(() => {
      const css = getComputedStyle(document.documentElement);
      return [
        ...window.result,
        ...["ink", "dragon", "palette-parchment"].map((key) =>
          css
            .getPropertyValue("--hydra-" + key)
            .trim()
            .toUpperCase(),
        ),
      ];
    });
    assert.deepEqual(values, Array(7).fill(color));
    assert(
      await page.isVisible(
        '#head svg[data-head="tand"][data-listening="true"][data-computing="true"] [data-part="awake"]',
      ),
    );
    assert.deepEqual(errors, []);
    // Firefox may revalidate the stylesheet (304).
    const assets = requests.filter(
      (path) => !/^(?:\/|\/assets\/index-[\w-]+\.(?:css|js))$/.test(path),
    );
    assert.equal(assets.length, 1, JSON.stringify(requests));
    assert.match(assets[0], /^\/assets\/tand-[\w-]+\.svg$/);
    console.log(name, engine.name(), color, assets[0]);
  } finally {
    await browser.close();
  }
}

try {
  if (process.argv.includes("--release"))
    await consumer("tag", `github:hydra-mesh/brand#v${version}`, "#DDCFB9");
  await consumer("build", resolve(tarball), "#DDCFB9");
  await consumer("mutation", mutatedPackage(), "#123456");
} finally {
  rmSync(tmp, { recursive: true, force: true });
}
