# Hydra Mesh · brand

[Interactieve stijlgids](https://hydra-mesh.github.io/brand/) · [Goedgekeurde schermschets](references/three-screens.png) · [Oorspronkelijke ontwerpnotities en GIF’s](ONTWERPNOTITIES.md)

Eén donker thema. Tand, de tweede kop, is het logo. De twintig SVG-koppen, de bediening en het luistergebaar zijn goedgekeurd. Gebruik Patrick Hand voor het woordmerk en titels, Source Serif 4 voor sessienotities en Nunito Sans voor bediening. Maatvoering en bewegingstiming blijven voorstellen. De [pasproef](heads/preview.html) blijft een experiment.

## In een app

Installeer met `npm install github:hydra-mesh/brand`. Gebruik voor reproduceerbare builds een commit achter `#`. Het [consumerproject](consumer/) gebruikt Vite met `build.assetsInlineLimit: 0` om SVG’s apart te houden. Gebruik in de app een leeg element met id `kop`.

```js
import '@hydra-mesh/brand/theme.css'
import { heads, token, loadSVG, renderHead } from '@hydra-mesh/brand'

const kleur = token('ink') // ook var(--hydra-ink)
const logo = await loadSVG('logo') // SVG-tekst, net als loadSVG('loom')
const update = await renderHead(document.querySelector('#kop'), heads[1],
  { listening: true, computing: false })
update({ listening: true, computing: true })
```

Geef bij elke wijziging beide actuele toestanden door. Een gedeelde microfoon luistert pas bij opname. Aangeboden rekenkracht zonder taak betekent slapen. Houd de status ook als tekst zichtbaar.

Zonder bundler zet je `dist/` en `fonts/` naast elkaar op je webserver. Dezelfde mapstructuur werkt onder een projectpad.

```html
<link rel="stylesheet" href="./dist/theme.css">
<style>body { background:var(--hydra-background); color:var(--hydra-ink) }</style>
<div id="kop"></div>
<script type="module">
  import { renderHead } from './dist/index.js'
  await renderHead(document.querySelector('#kop'), 'flap',
    { listening: false, computing: false })
</script>
```

## Aanpassen

Gebruik Node 22+, `npm ci`, `npx playwright install chromium` en `npm run build`. Start `python3 -m http.server 3000 --directory _site` en open [de lokale gids](http://localhost:3000/brand/).

- Bewerk [brand.tokens.json](src/brand.tokens.json) volgens DTCG 2025.10 [Format](https://www.designtokens.org/tr/2025.10/format/) en [Color](https://www.designtokens.org/tr/2025.10/color/). Alleen het palet bevat sRGB-waarden. Rollen verwijzen ernaar. De build ondersteunt de hier gebruikte typen en maakt CSS, opgeloste JSON, JS en TypeScript-declaraties. De oude README en pasproef verwijzen naar de compatibiliteitsexport `assets/colors.css`. De hoofdapp bevatte bij inventarisatie alleen een README.
- Bewerk per karakter één SVG in [src/heads](src/heads/). Behoud de id en groepen ear, awake, sleep en jaw. Tand levert ook het logo zonder oor. Vergelijk met de [PNG](assets/hydra-head.png), de [zeven schetsen](heads/seven-sketches.webp) en de [tien oorspronkelijke vectoren](heads/11-20/). Controleer de kleine galerij en alle poses.
- Bewerk [motion.css](src/motion.css) voor beweging en de stilstaande eindposes. Wijzig de API in [index.js](src/index.js) en de declaraties in [build.js](scripts/build.js). Lokale Latijnse WOFF2-bestanden komen van Fontsource, met [OFL 1.1 per familie](fonts/).
- Bouw opnieuw en stage ook `dist/` en `assets/colors.css`. Draai `npm test` voor de controle op afwijkingen, het ingepakte pakket, TypeScript, de Vite-build en de browsertests. De workflow publiceert op main naar Pages. Test daarna met `node scripts/test.js https://hydra-mesh.github.io/brand/`.
