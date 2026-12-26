# Hydra Mesh · Brand library

`@hydra-mesh/brand` geeft webapps de huisstijl van Hydra Mesh. Het pakket bevat een donker CSS-thema, lokale lettertypen, ontwerptokens en twintig interactieve drakenkoppen. Je kunt het met gewoon JavaScript of TypeScript gebruiken, ook zonder framework.

Elke kop kan een toestel voorstellen. Aan het oor zie je of de microfoon luistert. De ogen gaan open zodra het toestel een rekentaak uitvoert. **Je app levert de toestand**, de library tekent de kop. De library schakelt zelf geen microfoon in en start geen rekentaken.

[Bekijk de stijlgids](https://hydra-mesh.github.io/brand/) · [Download het pakket](https://hydra-mesh.github.io/brand/#code) · [Open de voorbeeldapp](https://github.com/hydra-mesh/brand/tree/main/consumer)

## In een app

Installeer de versie van deze handleiding vanaf de hoofdbranch. Voor een reproduceerbare installatie kun je `main` vervangen door een volledige commit-hash. De tag `v1.0.0` bevat de oorspronkelijke release en mist latere runtimecontroles.

```sh
npm install github:hydra-mesh/brand#main
```

Zet een leeg element zoals `<div id="kop"></div>` op de pagina. Importeer het thema één keer in je app. Dit voorbeeld laadt Tand, leest de tekstkleur en laat zien hoe je dezelfde kop bijwerkt wanneer een taak begint.

```js
import '@hydra-mesh/brand/theme.css'
import { token, renderHead } from '@hydra-mesh/brand'

const kleur = token('ink')
const update = await renderHead(document.querySelector('#kop'), 'tand', {
  listening: true,
  computing: false
})

// Roep dit in je app aan zodra de rekentaak begint.
update({ listening: true, computing: true })
```

`renderHead` vervangt na het laden de inhoud van het element en geeft een synchrone functie terug voor die ene kop. Geef bij elke update beide booleans door. Vang laadfouten rond `await renderHead(...)` op met `try/catch`. Zie het [JavaScript-contract](https://github.com/hydra-mesh/brand/blob/main/scripts/fuzz.md) voor ongeldige invoer, herstel en gelijktijdige aanroepen.

| Microfoon | Rekentaak | Wat je ziet |
| --- | --- | --- |
| Uit | Geen | Oor plat, ogen dicht |
| Luistert | Geen | Oor omhoog, ogen dicht |
| Uit | Actief | Oor plat, ogen open |
| Luistert | Actief | Oor omhoog, ogen open |

Een toestel dat alleen rekenkracht aanbiedt, slaapt nog. Toon de status ook als tekst. Bij verminderde beweging verschijnt direct de eindhouding.

## Thema en losse onderdelen

| Nodig | Gebruik |
| --- | --- |
| Een kop of het logo | Kies een identifier uit `heads`. `svgURL('logo')` geeft een URL voor een afbeelding. `await loadSVG('loom')` geeft SVG-tekst. Beide accepteren de twintig identifiers en `'logo'`. Tand is de bron van het logo. |
| Kleuren en maten | Gebruik bijvoorbeeld `var(--hydra-ink)` in CSS of `token('ink')` in JavaScript. Alle opgeloste waarden staan in `tokens` en in `@hydra-mesh/brand/tokens.json`. |
| Typografie | Zet `.hydra` op de container voor Nunito Sans, `.hydra-title` op titels voor Patrick Hand en `.hydra-notes` op sessienotities voor Source Serif 4. |
| Bediening | Gebruik `.hydra-button` op een knop en `.hydra-switch` op een gelabelde checkbox met `role="switch"`. |
| TypeScript | Importeer de typen `Head`, `State` en `Token` uit `@hydra-mesh/brand`. |

Met Vite houdt `build.assetsInlineLimit: 0` de SVG’s buiten de JavaScript-bundel. Zo haalt de browser alleen de gebruikte koppen op.

## Zonder bundler

Zet `dist/` en `fonts/` uit de zip naast elkaar op je webserver. Plaats dit voorbeeld in een HTML-bestand naast die mappen.

```html
<link rel="stylesheet" href="./dist/theme.css">
<main class="hydra">
  <h1 class="hydra-title">Hydra</h1>
  <div id="kop"></div>
  <p>Microfoon uit · slaapt</p>
</main>
<script type="module">
  import { renderHead } from './dist/index.js'
  await renderHead(document.querySelector('#kop'), 'flap',
    { listening: false, computing: false })
</script>
```

## Wegwijs in de repository

| Map | Functie |
| --- | --- |
| [src](https://github.com/hydra-mesh/brand/tree/main/src) | Bewerk hier de library. De twintig interactieve koppen staan in `src/heads/`. Alle tokenwaarden komen uit `src/brand.tokens.json`. |
| [fonts](https://github.com/hydra-mesh/brand/tree/main/fonts) | De drie lettertypen van het thema met hun licenties. |
| [dist](https://github.com/hydra-mesh/brand/tree/main/dist) | Gegenereerde JavaScript, typen, CSS, JSON en SVG’s. Deze staan in Git zodat een installatie vanaf GitHub direct werkt. |
| [assets/colors.css](https://github.com/hydra-mesh/brand/blob/main/assets/colors.css) | Gegenereerde CSS-variabelen voor apps die alleen `@hydra-mesh/brand/assets/colors.css` importeren. Dezelfde variabelen zitten al in het thema. |
| [guide](https://github.com/hydra-mesh/brand/tree/main/guide) en [consumer](https://github.com/hydra-mesh/brand/tree/main/consumer) | De gepubliceerde stijlgids en een aparte voorbeeldapp die het pakket installeert. |
| [scripts](https://github.com/hydra-mesh/brand/tree/main/scripts) | Build, tests en meetmethoden. De vaste referentie `approved-tokens.json` bewaakt de goedgekeurde waarden onafhankelijk van de build. |
| [references](https://github.com/hydra-mesh/brand/tree/main/references) | Historische schetsen, studies en experimenten. Deze bestanden gaan niet mee in het pakket. |

## Onderhoud in de repo

Gebruik Node 22.12 of nieuwer. Bouw vanuit de hoofdmap en open [de lokale stijlgids](http://localhost:3000/brand/).

```sh
npm ci
npx playwright install --with-deps chromium firefox webkit
npm run build
python3 -m http.server 3000 --directory _site
```

- **Ontwerptokens** staan in [src/brand.tokens.json](src/brand.tokens.json), ook beschikbaar als `@hydra-mesh/brand/brand.tokens.json`. Rollen verwijzen naar het sRGB-palet volgens DTCG 2025.10 [Format](https://www.designtokens.org/tr/2025.10/format/) en [Color](https://www.designtokens.org/tr/2025.10/color/).
- **Illustraties en beweging** staan in [src/heads](https://github.com/hydra-mesh/brand/tree/main/src/heads), [src/motion.css](https://github.com/hydra-mesh/brand/blob/main/src/motion.css) en [src/components.css](https://github.com/hydra-mesh/brand/blob/main/src/components.css). Behoud per kop de identifier en de groepen `ear`, `awake`, `sleep` en `jaw`. Het [ontwerparchief](https://github.com/hydra-mesh/brand/blob/main/references/README.md) beschrijft de oorspronkelijke schetsen. De lokale WOFF2-bestanden komen van Fontsource. In [fonts](fonts) staat de SIL OFL 1.1 per familie.
- **Verificatie** begint met `npm test`. Neem wijzigingen aan de gegenereerde `dist/` en `assets/colors.css` mee in dezelfde commit. Zie de [testinstructies](https://github.com/hydra-mesh/brand/blob/main/scripts/README.md) en [vier CI-niveaus](https://github.com/hydra-mesh/brand/blob/main/scripts/qualification.md). Een geslaagde Core-run op een push naar main publiceert de gids via GitHub Pages.
