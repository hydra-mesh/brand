# Performance and memory

Build first with `npm run build`. Use the locked Chromium version, a quiet machine and repeated samples. Record commit, runtime, browser, viewport and concurrent work. The load tests use reduced motion. The grid caches source text during mount churn, but still parses a new response and creates a new SVG for each render.

## Commands

| Command | What it measures |
| --- | --- |
| `npm run test:stress` | 30 seconds of batches. Each batch executes fifty rounds over twenty heads and forces layout once. Override `STRESS_SECONDS` to change the duration. |
| `npm run test:load` | Short smoke test of the load matrix and final cleanup. |
| `npm run test:stress-full` | Batches, 100,000 mounts, 10,000 tab switches, then 1, 20, 100, 500 and 1,000 heads at 10, 30, 60 and 120 updates/s for three minutes each. Includes capacity and rendering experiments. |
| `npm run test:profile` | Alternate the historical `c9f92b8` module with the current one. Three five-second samples per version and grid. The 20-column viewport shows about 200 of 1,000 heads. The 40-column grid shows all 1,000. Override `PROFILE_MS`. |
| `npm run test:capacity` | Measure 20 and 1,000 heads with 1×, 4× and 6× CPU slowdown. Then show 2,000, 5,000 and 10,000 heads at full CPU speed, followed by recovery at 20 heads and 30 Hz. The 1600 × 1200 grid shrinks cells to keep every head in view. Default `CAPACITY_MS=5000`, minimum 2000. |
| `npm run test:render-cost` | Separate selector statistics for 20 heads and frame traces for 1,000 visible heads. Each callback performs one round. `RENDER_CYCLES` defaults to 20 and must be a positive multiple of four. |
| `CHURN_SECONDS=300 node tests/performance/retention.js` | Five minutes of moving, detaching, replacing and removing all twenty heads. Extended uses 30 seconds. |
| `npm run test:endurance` | Eight hours in one local browser. Twenty heads remain mounted. Frequency and a separate portrait change each minute. CI uses two independent four-hour jobs. |

## Read the measurements

A round updates every head once. The [grid](../tests/helpers/grid.js) can catch up by at most four rounds per animation callback. `actualHz` is the number of completed rounds per second. Dividing frames by elapsed seconds gives the callback rate. Neither measures presented frames. A physical 120 Hz display has an 8.33 ms frame budget. See [rendering performance](https://web.dev/articles/rendering-performance) and [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame).

The p50, p95 and p99 values measure synchronous JS rounds in milliseconds. Review round counts before interpreting short samples. Missed frames are estimates against 60 Hz. CDP style, layout, paint and task durations can overlap. Do not add them. The render-cost masks are 0 for repeated input, 1 for ear only, 2 for eyes only and 3 for both. Direct child selectors, containment and visibility are isolated CSS experiments. None is enabled in the distributed theme.

The [previous full stress run](https://github.com/hydra-mesh/brand/actions/runs/51950751144) measured about 120 rounds and 34 callbacks per second at 1,000 heads on the standard grid. Style recalculation and SVG layout dominated the separate rendering trace. This is a historical observation on shared hardware, not a throughput guarantee.

## Detect retained objects

The [retention test](../tests/performance/retention.js) tags hosts, SVG roots and update functions and counts markers in heap snapshots after garbage collection. A positive control retains one host, two SVGs and two updaters. The baseline, midpoint and final snapshots must contain zero markers. Native detached objects are recorded for diagnosis. Raw snapshots stay in memory.

The [load test](../tests/performance/load.js) checks for extra listeners, at most 100 additional DOM nodes, one additional document and less than 8 MiB JS heap growth after cleanup. The final measurement requests 30 rounds/s on twenty heads. These limits detect large regressions. They do not measure total process or GPU memory.

## Verify a report

Keep the process exit status and `reports/endurance.jsonl` together. The command checks the report after the process succeeds. To check a saved report use `node tests/performance/check-endurance.js path/to/endurance.jsonl 28800` or specify 14400 for one CI block. The validator requires one start, expected workload, at least 99% measured time, recovery and an ending sample. Leave time between samples for GC and portrait changes. Never concatenate jobs to claim a continuous run.

For a short check use `MOUNTS=200 SWITCHES=60 LOAD_SECONDS=65 npm run test:endurance`. For stress, `LOAD_SECONDS` sets the duration of each combination. The [consumer budget](../tests/performance/budgets.js) separately limits gzip JS to 2,250 bytes, CSS to 1,450 bytes, SVG requests to two and median time to a visible pose on loopback to 1,500 ms across five runs.
