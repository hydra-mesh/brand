import assert from "node:assert/strict";
import { lab, report } from "../helpers/lab.js";

await lab(async ({ open, engine, base, server }) => {
  const page = await open();
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  const tests = [];
  let disconnected = false;
  const [serveFile] = server.listeners("request");
  let drop = false;
  server.off("request", serveFile);
  server.on("request", (request, response) => {
    if (!drop || request.url !== "/brand/dist/heads/tand.svg")
      return serveFile(request, response);

    disconnected = true;
    response.writeHead(200, {
      "Content-Type": "image/svg+xml",
      "Content-Length": "5000",
    });
    response.write("<svg>");
    setTimeout(() => response.destroy(), 100);
  });

  try {
    await page.evaluate(async () => {
      const { renderHead } = await import("/brand/dist/index.js");
      const host = document.createElement("div");
      document.body.append(host);
      const state = { listening: true, computing: false };
      const good = async () => {
        const update = await renderHead(host, "flap", state);
        update({ ...state, computing: true });
        if (host.firstChild.dataset.computing !== "true")
          throw Error("recovery failed");
      };
      window.trial = { host, renderHead, state, good };
      await good();
    });
    const asset = base + "/brand/dist/heads/tand.svg";
    const faults = {
      disconnect: null,
      partial: (route) => route.fulfill({ body: "<svg>" }),
      html: (route) =>
        route.fulfill({
          body: "<html>fallback</html>",
          contentType: "text/html",
        }),
      missing: (route) => route.abort("failed"),
      offline: null,
      ...Object.fromEntries(
        [404, 429, 500, 503].map((status) => [
          status,
          (route) => route.fulfill({ status, body: "error" }),
        ]),
      ),
    };
    for (const [name, handler] of Object.entries(faults)) {
      if (handler) await page.route(asset, handler);
      else if (name === "disconnect") drop = true;
      else await page.context().setOffline(true);
      await page.evaluate(async (name) => {
        const { host, renderHead, state } = window.trial;
        const before = host.outerHTML;
        try {
          await renderHead(host, "tand", state);
          throw Error("accepted " + name);
        } catch (e) {
          if (!e.message.includes("renderHead()") || host.outerHTML !== before)
            throw e;
        }
      }, name);
      if (handler) await page.unroute(asset);
      else if (name === "disconnect") drop = false;
      else await page.context().setOffline(false);
      await page.evaluate(() => window.trial.good());
      tests.push(name);
    }
    assert(disconnected, "connection drop server was not reached");
    await page.route(asset, async (route) => {
      await new Promise((resolve) => setTimeout(resolve, 300));
      await route.continue();
    });
    await page.evaluate(async () => {
      const { host, renderHead, state } = window.trial;
      let returned = false;
      const slow = renderHead(host, "tand", state).then((update) => {
        returned = true;
        return update;
      });
      await renderHead(host, "snuf", state);
      if (returned) throw Error("slow render completed too early");
      (await slow)({ ...state, computing: true });
      if (host.firstChild.dataset.head !== "snuf") throw Error("late response");
      const old = renderHead(host, "tand", state);
      const next = document.createElement("div");
      host.replaceWith(next);
      await renderHead(next, "snuf", state);
      await old;
      if (
        next.firstChild.dataset.head !== "snuf" ||
        host.isConnected ||
        host.firstChild.dataset.head !== "tand"
      )
        throw Error("replaced target");
    });
    tests.push("slow", "replaced");
    await page.unroute(asset);
    await page.evaluate(async () => {
      const { renderHead, state } = window.trial;
      const hosts = Array.from({ length: 200 }, () =>
        document.createElement("div"),
      );
      const updates = await Promise.all(
        hosts.map((h) => renderHead(h, "tand", state)),
      );
      updates.forEach((update, i) =>
        update({ ...state, computing: i % 2 === 0 }),
      );
      hosts.forEach((h, i) => {
        if (
          h.firstChild.dataset.head !== "tand" ||
          h.firstChild.dataset.computing !== String(i % 2 === 0)
        )
          throw Error("parallel render " + i);
      });
    });
    assert.deepEqual(errors, []);
    tests.push("200 parallel");
    console.log(engine, tests);
  } finally {
    report("chaos-" + engine, { tests, errors });
  }
});
