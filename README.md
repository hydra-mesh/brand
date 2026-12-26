# Hydra Mesh Brand

Hydra Mesh Brand gives web apps a shared visual language for connected devices. Each device has a dragon head. Its ear shows whether the microphone is listening, and its eyes show whether a task is running. Your app supplies both states.

The package includes a dark theme, three local fonts, design tokens, the Tand logo and twenty interactive SVG heads. It works with JavaScript and TypeScript and has no runtime dependencies.

[Explore the style guide](https://hydra-mesh.github.io/brand/) · [Download a release](https://github.com/hydra-mesh/brand/releases) · [API reference](https://github.com/hydra-mesh/brand/blob/main/docs/api.md)

## Add a head

```sh
npm install github:hydra-mesh/brand#v1.1.0
```

Add `<div id="head"></div>` to your page. Import the theme once. This example loads Tand with the microphone on, then updates the same head when a task starts.

```js
import '@hydra-mesh/brand/theme.css'
import { renderHead, token } from '@hydra-mesh/brand'

const ink = token('ink')
const update = await renderHead(document.querySelector('#head'), 'tand', {
  listening: true,
  computing: false
})

// Call this when the task starts.
update({ listening: true, computing: true })
```

Pass both flags on every update. Catch loading failures with `try/catch` around `await renderHead(...)`. The library only displays state. It never switches on the microphone or starts a task.

| Listening | Computing | Pose |
| --- | --- | --- |
| No | No | Ear down, eyes closed |
| Yes | No | Ear up, eyes closed |
| No | Yes | Ear down, eyes open |
| Yes | Yes | Ear up, eyes open |

A device that offers computing power but has no active task stays asleep. Display a text status alongside the head. With reduced motion enabled, the final pose appears immediately.

For Vite, set `build.assetsInlineLimit: 0` to keep SVGs separate so the browser fetches only the heads you use. See the [TypeScript example](https://github.com/hydra-mesh/brand/tree/main/examples/consumer).

## Use the ZIP without a bundler

Place `dist/` and `fonts/` next to each other on your web server. Serve this HTML alongside them over HTTP or HTTPS.

```html
<link rel="stylesheet" href="./dist/theme.css">
<main class="hydra">
  <h1 class="hydra-title">Hydra</h1>
  <div id="head"></div>
  <p>Microphone off · sleeping</p>
</main>
<script type="module">
  import { renderHead } from './dist/index.js'
  await renderHead(document.querySelector('#head'), 'flap',
    { listening: false, computing: false })
</script>
```

## Repository guide

| Location | Purpose |
| --- | --- |
| [src](https://github.com/hydra-mesh/brand/tree/main/src) | Edit the library, theme, twenty heads and DTCG token source here. |
| [fonts](https://github.com/hydra-mesh/brand/tree/main/fonts) | Patrick Hand, Nunito Sans and Source Serif 4 with their individual licenses. |
| [dist](https://github.com/hydra-mesh/brand/tree/main/dist) and [assets/colors.css](https://github.com/hydra-mesh/brand/blob/main/assets/colors.css) | Generated outputs committed for direct GitHub installs and the standalone CSS import. |
| [guide](https://github.com/hydra-mesh/brand/tree/main/guide) and [examples](https://github.com/hydra-mesh/brand/tree/main/examples) | Published style guide and a separate consumer app. |
| [scripts](https://github.com/hydra-mesh/brand/tree/main/scripts) and [tests](https://github.com/hydra-mesh/brand/tree/main/tests) | Build and verification commands, test suites and independent reference data. |
| [docs](https://github.com/hydra-mesh/brand/tree/main/docs) | API, development, compatibility, testing, performance and release instructions. |

Start with [Contributing](https://github.com/hydra-mesh/brand/blob/main/CONTRIBUTING.md) to build the guide or change the library. See the [changelog](https://github.com/hydra-mesh/brand/blob/main/CHANGELOG.md), [security policy](https://github.com/hydra-mesh/brand/blob/main/SECURITY.md) and [original design archive](https://github.com/hydra-mesh/brand/tree/b229e93b1b0d4abc189ca8d7bb0b669104193e28/references).

## License

[MIT](LICENSE) © 2026 Sander van Damme. The bundled fonts retain their [SIL Open Font Licenses](https://github.com/hydra-mesh/brand/tree/main/fonts).
