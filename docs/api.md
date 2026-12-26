# API and integration

Import the ES module from `@hydra-mesh/brand` and load `@hydra-mesh/brand/theme.css` once. The CSS controls the pose, animation and fonts. Keep styles in scope, including inside shadow roots.

## Tokens and theme

`tokens` is a frozen map of resolved values. `token("ink")` returns `"#DDCFB9"`. The same color is available as `var(--hydra-ink)`. Unknown keys, inherited properties and non-string values return `undefined` without coercion. In TypeScript, `Token` restricts the key and the return type preserves the value literal.

| Package subpath | Contents |
| --- | --- |
| `./theme.css` | Theme, variables, font faces, component classes and motion |
| `./assets/colors.css` | Standalone variables for existing consumers |
| `./tokens.json` | Resolved values |
| `./brand.tokens.json` | DTCG source with palette references |
| `./heads/*.svg` | One file per head identifier |
| `./logo.svg` | Static Tand logo |

Use `.hydra` for the dark container with Nunito Sans, `.hydra-title` for Patrick Hand headings and `.hydra-notes` for Source Serif 4 notes. Apply `.hydra-button` to buttons and `.hydra-switch` to labeled checkboxes with `role="switch"`.

## SVG assets

`heads` lists the twenty identifiers in display order. `Head` is their TypeScript union. The logo uses Tand without a device's ear or state.

- `svgURL(id)` returns a URL without fetching anything. It accepts a head or `"logo"` and throws a synchronous `RangeError` for any other identifier.
- `await loadSVG(id)` returns one SVG as text. It rejects invalid names with `RangeError`. Network, HTTP and incomplete asset failures reject with `Error` and preserve the original error in `cause`. In a browser the loader also checks SVG structure, identity and the distinction between Tand and the logo. Use trusted assets. See [security](../SECURITY.md).

## Interactive heads

`await renderHead(host, id, state)` replaces the contents of a DOM element after loading one head. Detached elements work. Use a `Head` identifier, excluding `"logo"`. Both fields in `State` must be booleans. Extra fields are ignored. State is read once at call time.

```js
import { renderHead } from '@hydra-mesh/brand'

async function connectDevice(host, state) {
  try {
    return await renderHead(host, 'loom', state)
  } catch (error) {
    console.error('Device portrait unavailable', error)
    return null
  }
}
```

Bad hosts or states reject with `TypeError`. Bad identifiers reject with `RangeError`. Loading failures follow the same rules as `loadSVG`. Failure leaves the previous content intact. Match error types instead of message text.

The returned `update({ listening, computing })` function synchronously updates the two data attributes and accessible name of that SVG. It returns `undefined`. An invalid update throws `TypeError` without a partial change. The same updater remains usable. Listening raises the ear. Computing opens the eyes. They are independent. Keep text status visible and respect reduced motion.

When requests overlap on one host, only the last request started with valid arguments can mount. If that request fails, an older response still cannot take its place. An old updater always targets its original SVG. Release references when unmounting. The library registers no listeners.

## Integration notes

| Environment | Setup |
| --- | --- |
| Vite | Use a relative base when deploying below a path and `build.assetsInlineLimit: 0` for individually requested heads. |
| Webpack 5 | The integration fixture uses `experiments.css` and lets Webpack resolve asset URLs. |
| esbuild | Use ESM and the file loader for WOFF2. Place the heads directory and logo next to the bundle because relative URLs are preserved. |
| React, Vue and Svelte | Render after mount. Ignore late responses after cleanup and release the updater on unmount. See [the fixtures](../tests/fixtures/integrations/). |

For server rendering, use tokens in server markup and mount interactive heads on the client. A non-browser caller of `loadSVG` needs a fetch adapter for file URLs. The library does not request device permissions.
