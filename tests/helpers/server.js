import { createServer } from "node:http";
import { readFileSync, statSync } from "node:fs";
import { extname, resolve } from "node:path";

/** Serve the built guide and consumer on a free loopback port. Close server after use. */
export async function serve() {
  const server = createServer((req, res) => {
    const file = resolve(
      "_site",
      "." + req.url.split("?")[0] + (req.url.endsWith("/") ? "index.html" : ""),
    );
    if (
      !file.startsWith(resolve("_site") + "/") ||
      !statSync(file, { throwIfNoEntry: false })?.isFile()
    ) {
      res.writeHead(404);
      res.end();
      return;
    }
    res.setHeader(
      "content-type",
      {
        ".html": "text/html",
        ".js": "text/javascript",
        ".css": "text/css",
        ".svg": "image/svg+xml",
        ".woff2": "font/woff2",
        ".json": "application/json",
        ".png": "image/png",
        ".webp": "image/webp",
      }[extname(file)] || "application/octet-stream",
    );
    res.end(readFileSync(file));
  });
  await new Promise((done, reject) => {
    server.once("error", reject);
    server.listen(0, "127.0.0.1", done);
  });
  return { server, base: "http://127.0.0.1:" + server.address().port };
}
