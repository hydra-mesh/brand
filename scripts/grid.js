// Run inside Chromium. Only keep timings from the current window.
export async function install() {
  const { renderHead, heads, loadSVG, svgURL } = await import(
    "./dist/index.js"
  );
  // Isolate mount churn from transport costs. Still parse a fresh Response and SVG.
  const fetchAsset = window.fetch;
  const cache = new Map(
    await Promise.all(
      heads.map(async (id) => [svgURL(id).href, await loadSVG(id)]),
    ),
  );
  window.cached = (enabled) => {
    window.fetch = enabled
      ? async (url) => new Response(cache.get(url.href))
      : fetchAsset;
  };
  const poses = Array.from({ length: 4 }, (_, i) => ({
    listening: !!(i & 1),
    computing: !!(i & 2),
  }));
  const root = document.createElement("div");
  root.style.cssText = "display:grid;grid-template-columns:repeat(20,1fr)";
  document.body.prepend(root);
  let entries = [];
  let longTasks = 0,
    shifts = 0;
  new PerformanceObserver((list) => {
    for (const e of list.getEntries()) {
      if (e.entryType === "longtask") longTasks++;
      else if (!e.hadRecentInput) shifts += e.value;
    }
  }).observe({ entryTypes: ["longtask", "layout-shift"] });
  window.mount = async (count, offset) => {
    for (let i = 0; i < count; i += 50) {
      const chunk = Array.from(
        { length: Math.min(50, count - i) },
        async (_, j) => {
          const id = heads[(offset + i + j) % heads.length];
          const host = document.createElement("div");
          root.append(host);
          const update = await renderHead(host, id, poses[0]);
          if (host.firstChild.dataset.head !== id) throw Error(id);
          return { update, host, id };
        },
      );
      entries.push(...(await Promise.all(chunk)));
    }
  };
  window.clearHeads = () => {
    root.replaceChildren();
    entries = [];
    performance.clearResourceTimings();
  };
  window.drive = async ({ hz, duration }) => {
    longTasks = shifts = 0;
    const latencies = [];
    let last = performance.now(),
      frames = 0,
      missed = 0,
      step = 0;
    const start = last;
    while (last - start < duration) {
      await new Promise(requestAnimationFrame);
      const now = performance.now();
      missed += Math.max(0, Math.round((now - last) / (1000 / 60)) - 1);
      last = now;
      frames++;
      // Bounded catch-up avoids queuing unbounded work on a saturated CPU.
      const due = Math.floor(((now - start) * hz) / 1000);
      for (let burst = 0; step < due && burst < 4; burst++) {
        const t = performance.now();
        entries.forEach(({ update }, j) => update(poses[(step + j) % 4]));
        latencies.push(performance.now() - t);
        step++;
      }
    }
    entries.forEach(({ host, id }, j) => {
      const actual = host.firstChild.dataset;
      const expected = poses[(step - 1 + j) % 4];
      if (
        !step ||
        actual.head !== id ||
        String(expected.computing) !== actual.computing ||
        String(expected.listening) !== actual.listening
      )
        throw Error("verkeerde eindpose " + id);
    });
    latencies.sort((a, b) => a - b);
    const p = (n) => latencies[Math.ceil((n * step) / 100) - 1];
    return {
      durationMs: performance.now() - start,
      count: entries.length,
      hz,
      rounds: step,
      p50: p(50),
      p95: p(95),
      p99: p(99),
      updateMs: latencies.reduce((a, b) => a + b, 0),
      frames,
      missed,
      longTasks,
      shifts,
    };
  };
}
