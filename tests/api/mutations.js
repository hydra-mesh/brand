import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { exercise } from "../helpers/exercise.js";
import { lab, report } from "../helpers/lab.js";

const mutants = [
  ["listening", "String(listening)", "String(!listening)"],
  ["computing", "String(computing)", '"false"'],
  ["race", "if (pending.get(host) === request)", ""],
  ["token", "? tokens[key]", '? tokens["ink"]'],
  ["validation", 'typeof computing !== "boolean"', "false"],
  ["label", '"aria-label"', '"data-label"'],
];

await lab(async ({ open, base }) => {
  const path = "/brand/dist/index.js";
  const source = readFileSync("_site" + path, "utf8");
  async function run(body) {
    const page = await open();
    try {
      await page.route(base + path, (route) =>
        route.fulfill({ contentType: "text/javascript", body }),
      );
      await page.evaluate(() =>
        import("/brand/dist/index.js").then(() => true),
      );
      await page.evaluate(exercise, { seed: 42, steps: 200 });
      return null;
    } catch (e) {
      if (!e.message.includes("seed=42:")) throw e;
      return e.message.split("\n")[0];
    } finally {
      await page.close();
    }
  }
  assert.equal(await run(source), null);
  const killed = {},
    survivors = [];
  for (const [name, from, to] of mutants) {
    assert.equal(source.split(from).length, 2, "refresh mutation: " + name);
    const reason = await run(source.replace(from, to));
    if (reason) killed[name] = reason;
    else survivors.push(name);
  }
  const score = (100 * Object.keys(killed).length) / mutants.length;
  console.log({ score, killed, survivors });
  report("mutations", { score, killed, survivors });
  assert(score >= 95, "mutation score below 95%");
}, "chromium");
