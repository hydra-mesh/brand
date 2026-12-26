import { createHash } from "node:crypto";
import { execFileSync } from "node:child_process";
import { zipSync } from "fflate";
import {
  readFileSync as read,
  writeFileSync as write,
  cpSync as copy,
  mkdirSync,
  rmSync,
} from "node:fs";
import assert from "node:assert/strict";
import { DOMParser } from "@xmldom/xmldom";
import { visit } from "jsonc-parser";
const get = (f) => read(f, "utf8");

// Reject duplicate keys before JSON.parse discards earlier values.
const rawSource = get("src/brand.tokens.json");
const source = JSON.parse(rawSource);
const scopes = [];
visit(rawSource, {
  onObjectBegin: () => {
    scopes.push(new Set());
  },
  onObjectProperty(name) {
    const keys = scopes.at(-1);
    assert(!keys.has(name), "Duplicate key: " + name);
    keys.add(name);
  },
  onObjectEnd: () => {
    scopes.pop();
  },
});
const tokens = {},
  css = [],
  roles = {};
function walk(tree, prefix = "") {
  for (const [name, node] of Object.entries(tree)) {
    if (name.startsWith("$")) continue;
    const key = prefix + name;
    if (!("$value" in node)) {
      walk(node, key + "-");
      continue;
    }
    const v = node.$value,
      type = node.$type ?? tree.$type;
    let val, expression;
    if (type === "color") {
      if (typeof v === "string") {
        assert.match(v, /^\{palette\.\w+\}$/);
        const ref = v.slice(1, -1).replace(".", "-");
        val = tokens[ref];
        assert.ok(val, "Unknown or circular palette reference: " + v);
        expression = "var(--hydra-" + ref + ")";
        roles[key] = node.$description;
      } else {
        assert.equal(v.colorSpace, "srgb");
        assert(
          Array.isArray(v.components) && v.components.length === 3,
          "Expected three sRGB components",
        );
        val =
          "#" +
          v.components
            .map((c) => {
              assert(
                Number.isFinite(c) && c >= 0 && c <= 1,
                "Invalid sRGB component",
              );
              return Math.round(c * 255)
                .toString(16)
                .padStart(2, "0");
            })
            .join("")
            .toUpperCase();
      }
    } else if (type === "fontFamily") {
      assert.equal(typeof v, "string");
      val = v;
      expression = JSON.stringify(v);
    } else {
      assert(["dimension", "duration"].includes(type));
      assert.equal(
        v.unit,
        type === "duration" ? "ms" : "px",
        "Invalid unit: " + key,
      );
      assert(Number.isFinite(v.value) && v.value >= 0);
      val = v.value + v.unit;
    }
    assert(!(key in tokens), "Duplicate token name: " + key);
    tokens[key] = val;
    css.push("  --hydra-" + key + ": " + (expression ?? val) + ";");
  }
}
walk(source);
const json = (x) => JSON.stringify(x, null, 2) + "\n";
const root = ":root {\n  color-scheme: dark;\n" + css.join("\n") + "\n}\n";
mkdirSync("assets", { recursive: true });
write(
  "assets/colors.css",
  "/* Generated from src/brand.tokens.json by npm run build. */\n" + root,
);
for (const dir of ["dist", "_site"])
  rmSync(dir, { recursive: true, force: true });
mkdirSync("dist/heads", { recursive: true });
const fonts = ["title", "body", "notes"].map((key) => {
  const name = tokens["font-" + key],
    slug = name.toLowerCase().replaceAll(" ", "-");
  const fixed = key === "title";
  return `@font-face { font-family: "${name}"; src: url("../fonts/${slug}-latin-${fixed ? "400" : "wght"}-normal.woff2") format("woff2"); font-weight: ${fixed ? "400" : "400 700"}; font-display: swap; }`;
});
write(
  "dist/theme.css",
  fonts.join("\n") +
    "\n" +
    root +
    get("src/components.css") +
    get("src/motion.css"),
);
write("dist/tokens.json", json(tokens));
write(
  "dist/tokens.js",
  "export const tokens = Object.freeze(" + json(tokens) + ")\n",
);
copy("src/index.js", "dist/index.js");
const { heads } = await import("../dist/index.js");
assert.equal(new Set(heads).size, 20);
for (const id of heads) {
  const raw = get("src/heads/" + id + ".svg");
  const svg = new DOMParser({
    onError: (level, msg) => {
      throw Error(msg);
    },
  }).parseFromString(raw, "image/svg+xml").documentElement;
  assert.equal(svg.getAttribute("data-head"), id);
  assert(
    svg.hasAttribute("viewBox") && svg.getElementsByTagName("path").length,
  );
  assert(
    !/image|script|href=|foreignObject/i.test(raw.replace('role="img"', "")),
  );
  for (const part of ["ear", "jaw", "awake", "sleep"])
    assert(raw.includes('data-part="' + part + '"'));
  const file = raw.replace("<svg ", `<svg color="${tokens.dragon}" `);
  write(
    "dist/heads/" + id + ".svg",
    file.replace('data-device="" ', "").replace(' display="none"/>', "/>"),
  );
  if (id === "tand")
    write(
      "dist/logo.svg",
      file
        .replace(/viewBox="[^"]+"/, 'viewBox="-2 -2 91 80"')
        .replace(/<g data-part="ear".*?<\/g>/, ""),
    );
}
write(
  "dist/index.d.ts",
  `export declare const tokens: Readonly<${json(tokens)}>
export type Token = keyof typeof tokens
export declare function token<K extends Token>(key: K): typeof tokens[K]
export declare const heads: readonly ${JSON.stringify(heads)}
export type Head = typeof heads[number]
export type State = {listening:boolean, computing:boolean}
export declare function svgURL(id:Head|'logo'):URL
export declare function loadSVG(id:Head|'logo'):Promise<string>
export declare function renderHead(host:Element,id:Head,state:State):Promise<(next:State)=>void>
`,
);
copy("guide", "_site/brand", { recursive: true });
write("_site/brand/roles.json", json(roles));
// Use the package manifest for both downloads and the public asset tree.
const out = "_site/brand";
const [pkg] = JSON.parse(
  execFileSync(
    "npm",
    ["pack", "--json", "--ignore-scripts", "--pack-destination", out],
    { encoding: "utf8" },
  ),
);
const archive = {};
for (const { path } of pkg.files) {
  archive[path] = read(path);
  if (!["README.md", "package.json"].includes(path))
    copy(path, out + "/" + path);
}
write(
  out + "/" + pkg.filename.replace(/\.tgz$/, ".zip"),
  zipSync(archive, { mtime: new Date(2000, 0, 1) }),
);
for (const file of ["index.html", "app.js"]) {
  const built = get("guide/" + file).replaceAll("{{version}}", pkg.version);
  assert(
    !/proposal|provisional|experiment|fitting study|caveat|\{\{version/i.test(
      built,
    ),
  );
  write(out + "/" + file, built);
}

// Hash the exact downloads produced by this build, including npm metadata.
const downloads = [pkg.filename, pkg.filename.replace(/\.tgz$/, ".zip")];
write(
  out + "/SHA256SUMS",
  downloads
    .map(
      (file) =>
        createHash("sha256")
          .update(read(out + "/" + file))
          .digest("hex") +
        "  " +
        file +
        "\n",
    )
    .join(""),
);
