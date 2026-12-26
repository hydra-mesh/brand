# Compatibility and test matrix

Use [the development setup](../CONTRIBUTING.md) and run commands at the repository root. CI uses Ubuntu 24.04. A full checkout with tags is required for the v1.0.0 integration and the historical motion baseline.

## Supported environments

| Target | Coverage |
| --- | --- |
| Node 22.12+ on 22.x | Core on the current 22.x release. Build, pack, strict TypeScript consumer, API, distribution, budgets, fuzzing and browser tests. |
| Node 24.x | Extended on the current 24.x release. Build, API, distribution, consumer, framework integration, browser model and optional load tests. |
| Chromium, Firefox, WebKit | The Playwright versions in the lockfile. Test the built guide and real consumer in each engine. Exact browser versions are printed in the logs. |
| Modern browsers | Requires native ES modules, fetch, SVG, CSS custom properties and transforms. The guide also uses container queries and ResizeObserver. |

Node versions describe the development toolchain. A browser app does not need Node at runtime. Engine coverage is not a guarantee for every device or Safari version. Device, screen reader and display testing belongs to the consuming application's integration plan.

## Four levels

The [Brand workflow](../.github/workflows/brand.yml) runs only for branch pushes with a head commit. No scheduled, manual, pull request or tag triggers are configured. The final commit message in a push selects additional load tests.

| Level | Trigger | Local command |
| --- | --- | --- |
| Core | Every branch push | `npm test` |
| Extended | Every branch push | `npm run test:extended` and `npm run test:models` |
| Stress | Include `[stress]` | `npm run test:stress-full` |
| Endurance | Include `[endurance]` | `npm run test:endurance` |

Run Core first to build the consumer. Use one load flag at a time. Endurance wins if both are present. Core and Extended gate publication. The two optional load levels are independent. See [performance](performance.md) for their costs and limits.

### Distribution and API

`npm run test:api` checks the package name, exports, type signatures, CSS classes, version references and dependency policy. [Distribution tests](../tests/package/distribution.js) compare every ZIP and tarball member with its source. They rebuild with a different time zone, check the approved tokens, verify that the standalone CSS variables match the theme, and reject eight invalid DTCG edits.

`npm run test:consumer` installs the tarball in a fresh project and runs the first README example. All three engines must fetch only Tand among SVGs. A temporary palette edit changes the expected value to `#123456` across CSS, JSON, JavaScript and TypeScript. The test also checks an invalid token at compile time. The larger [example app](../examples/consumer/) additionally loads the logo.

The [framework test](../tests/package/integrations.js) combines React hydration and Strict Mode, Vue, Svelte, a custom element in a shadow root and the original v1.0.0 package. Each engine runs Vite, Webpack and esbuild with both border-box and content-box resets, different base font sizes, instance updates and cleanup.

### Functional and model testing

```sh
FUZZ_SEED=763442 FUZZ_STEPS=5000 npm run test:fuzz
BROWSER=firefox node tests/api/chaos.js
MODEL_SEED=2763 MODEL_SHARD=0 MODEL_STEPS=100000 BROWSER=webkit node tests/api/model.js
node tests/api/mutations.js
```

Core runs JavaScript against the built package with seeds 42 and 1213809746 and 200 steps each. The oracle checks independent DOM targets, invalid updates between valid ones, detached hosts, out-of-order responses and bursts. A seed is an unsigned 32-bit integer. Replay the printed seed and reduce the step count to isolate the first failing action.

The model runs a fixed [regression corpus](../tests/fixtures/corpus.json) and 100 steps in Core. Extended uses the run number as the base seed with ten shards of 100,000 actions per engine. Shard n adds 1,000,003 × n. Fast-check shrinks failures. Save the minimal actions from `reports/model-<engine>-<shard>.json` in the corpus. Each tuple contains operation, host index, head index, pose bits and virtual delay. Bit 0 selects listening and bit 1 computing.

Network tests include dropped connections, partial SVG, HTML fallback, offline use, HTTP 404, 429, 500 and 503, reordered requests and 200 concurrent render calls. Check that callers can recover and prior content survives. Six injected defects cover both flags, races, token lookup, validation and accessible names. All six must be detected to reach the 95% threshold.

### Layout, accessibility and lifecycle

- `npm run test:layout` checks overflow, overlap, focus, clipping and target spacing on both pages in three engines. Cases cover desktop, 320 px with reduced motion, double text size, [text spacing](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html), a narrow container, delayed fonts and failed fonts. The GitHub link must remain at least 24 × 24 CSS pixels. Other small targets are checked for [clearance](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html).
- Compare screenshots within each engine. The mobile crops allow up to two pixels of dimension variance and one shared pixel of alignment adjustment. Fewer than 2% of pixels may differ by more than 50 in any RGB channel. Review `layout-results/` before using `node tests/browser/layout.js --update` for approved design changes.
- [Extreme layouts](../tests/browser/extremes.js) combine widths from 240 to 3840 px, text scaling up to 400%, five device pixel ratios, mixed scripts and long names. [Motion comparison](../tests/browser/motion-diff.js) samples four transitions at 0, 55, 110, 210 and 280 ms. It compares all twenty heads against commit `c9f92b8`. English accessible names are asserted separately. Computed styles are frozen on copies to compare exact images without compositor timing noise.
- [Accessibility](../tests/browser/accessibility.js) tests keyboard traversal, focus visibility, activation, screen state, accessible labels, contrast and axe scans on three example panels. Assess incomplete axe findings separately. These checks do not certify WCAG compliance.
- [Navigation](../tests/browser/navigation.js) tests touch, resource failure and back navigation. Only `pageshow.persisted === true` confirms back/forward cache use. Chromium's [resume test](../tests/browser/resume.js) uses real tab visibility changes and an explicit freeze. Use `RESUME_MS=1800000 node tests/browser/resume.js` for two 30-minute periods.

Reports go to `reports/`. Inspect the matching Core, Extended, layout or load artifacts in Actions. Check the first failing step if a run ended before creating its reports.
