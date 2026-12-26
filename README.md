# Hydra Mesh · Brand library

[Stijlgids](https://hydra-mesh.github.io/brand/) · [Downloads](https://hydra-mesh.github.io/brand/#code) · [Broncode](https://github.com/hydra-mesh/brand)

Tand, de tweede van twintig koppen, is het logo. Het donkere thema gebruikt Patrick Hand voor het woordmerk en de titels, Source Serif 4 voor sessienotities en Nunito Sans voor de bediening.

## In een app

Installeer met `npm install github:hydra-mesh/brand#v1.0.0`. Importeer het thema één keer. In [Vite](https://github.com/hydra-mesh/brand/tree/main/consumer) houdt `build.assetsInlineLimit: 0` de SVG’s buiten de JavaScript-bundel. De browser haalt dan alleen gebruikte koppen op.

```js
import '@hydra-mesh/brand/theme.css'
import { heads, token, renderHead } from '@hydra-mesh/brand'

const kleur = token('ink') // ook var(--hydra-ink)
const update = await renderHead(document.querySelector('#kop'), heads[1],
  { listening: true, computing: false })
update({ listening: true, computing: true })
```

De tag hierboven is de oorspronkelijke release. Voor de runtimecontroles op de huidige hoofdbranch gebruik je `npm install github:hydra-mesh/brand#main`. Zie het [JavaScript-contract](scripts/fuzz.md) voor fouten, herstel en gelijktijdige aanroepen.

Gebruik een leeg element met id `kop`. Geef beide actuele toestanden door. Het oor staat omhoog tijdens opname. De ogen blijven dicht tot een rekentaak start, ook als het toestel rekenkracht aanbiedt. Toon de status ook als tekst. Bij verminderde beweging verschijnt direct de eindhouding.

- `heads` bevat de vaste identifiers. `svgURL('logo')` geeft een URL voor een afbeelding. `await loadSVG('loom')` geeft SVG-tekst. Beide accepteren ook elke andere kop.
- De TypeScript-typen zijn `Head`, `State` en `Token`. De opgeloste waarden staan in `@hydra-mesh/brand/tokens.json`, de DTCG-bron in `@hydra-mesh/brand/brand.tokens.json`.
- De CSS-klassen zijn optioneel. Gebruik `.hydra` op de container, `.hydra-title` voor titels, `.hydra-notes` voor notities, `.hydra-button` op knoppen en `.hydra-switch` op een gelabelde checkbox met `role="switch"`.

Zonder bundler zet je `dist/` en `fonts/` uit de zip naast elkaar op je webserver.

```html
<link rel="stylesheet" href="./dist/theme.css">
<main class="hydra">
  <h1 class="hydra-title">Hydra</h1>
  <div id="kop"></div>
</main>
<script type="module">
  import { renderHead } from './dist/index.js'
  await renderHead(document.querySelector('#kop'), 'flap',
    { listening: false, computing: false })
</script>
```

## Onderhoud in de repo

Gebruik Node 22.12+ en voer `npm ci`, `npx playwright install --with-deps chromium firefox webkit` en `npm run build` uit. Start `python3 -m http.server 3000 --directory _site` en open [de lokale gids](http://localhost:3000/brand/).

- Bewerk [brand.tokens.json](src/brand.tokens.json) volgens DTCG 2025.10 [Format](https://www.designtokens.org/tr/2025.10/format/) en [Color](https://www.designtokens.org/tr/2025.10/color/). Rollen verwijzen naar het sRGB-palet. De build maakt ook de compatibiliteitsexport `assets/colors.css`.
- Bewerk één SVG per karakter in `src/heads/`. Behoud de id en groepen ear, awake, sleep en jaw. Tand levert ook het logo. Controleer de galerij en alle poses naast het [ontwerparchief](https://github.com/hydra-mesh/brand/blob/main/ONTWERPNOTITIES.md).
- Pas `src/components.css` en `src/motion.css` aan voor bediening, beweging en stilstaande poses. De lokale WOFF2-bestanden komen van Fontsource. De map `fonts/` bevat de SIL OFL 1.1 per familie.
- Bouw opnieuw en stage ook `dist/` en `assets/colors.css`. Draai `npm test` voor de controle op afwijkingen, het ingepakte pakket, TypeScript, de Vite-build en de browsertests. Zie de [testinstructies](scripts/README.md) voor de consumerproef, fuzztests, layoutmatrix en duurproef. De [vier CI-niveaus](scripts/qualification.md) bewaken ook integraties, toegankelijkheid, netwerkherstel, geheugen en prestatiegrenzen. Na een geslaagde Core-run op een push naar main publiceert de workflow de gids naar Pages. Test daarna met `node scripts/test.js https://hydra-mesh.github.io/brand/`.
