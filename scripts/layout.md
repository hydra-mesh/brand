# Layout van stijlgids en consumer

Draai na `npm ci` en `npx playwright install --with-deps chromium firefox webkit` de volledige suite met `npm test`. Voor een losse herhaling bouwen `npm run build` en `node scripts/test.js` eerst de gids en de Vite-consumer uit het npm-archief. Draai daarna `npm run test:layout`.

[layout.js](layout.js) start voor iedere combinatie een nieuw browserprofiel. De 36 proeven gebruiken Playwright Chromium, Firefox en WebKit in headless modus. WebKit op Linux is geen test op een iPhone of in Safari.

| Context per browser en pagina | Wat moet blijven werken |
| --- | --- |
| 1360 × 900 CSS-pixels | De bediening krijgt zichtbare focus. De kop past in zijn vak. |
| 320 × 900 met verminderde beweging | De navigatie, de galerij en de bediening blijven binnen beeld. |
| 1360 × 900 met dubbele tekstgrootte | De test verdubbelt alle berekende lettergroottes ineens. De navigatie mag omlopen en moet de aangeklikte sectie vrijlaten. |
| 320 px brede inhoud op een pagina van 1360 px | De stijlgids past de kolommen aan de inhoudsbreedte aan. De consumer past in zijn eigen smalle body. |
| 375 × 900 met vertraagde fonts | Playwright houdt alle WOFF2-antwoorden vast tot de eerste meting. Dezelfde controles slagen na het laden van de drie fonts. |
| 375 × 900 zonder fonts | Alle drie de aanvragen mislukken. Systeemfonts moeten ook passen. |

Elke gidsproef doorloopt de drie schermvoorbeelden met een lange toestelnaam zonder spaties en met Unicode. De test vergelijkt rechthoeken van labels, schakelaars, tekst en koppen. Hij controleert horizontale overflow, ruimte voor de focusrand binnen afsnijdende ouders en de bereikbaarheid van de microfoonschakelaar via een hit-test. De browser mag tot één CSS-pixel afronden. [hydra.js](hydra.js) controleert daarnaast de schermrechthoeken van de SVG-paden en cirkels in alle poses.

Firefox verwerkt bij een getransformeerd oor de oorsprong van de fill-box anders in `getScreenCTM()` dan in de zichtbare tekening. Daarom meten we de schermrechthoeken met `getBoundingClientRect()`.

## Visuele controle

In `layout-results/` staan de opnamen per context en de uitsneden voor de pixelcontrole. Actions bewaart de map als artifact **layout-results**. Vergelijk bij een fout de PNG met dezelfde bestandsnaam in [screenshots](screenshots/). De geautomatiseerde vergelijking gebruikt de smalle galerij met twintig koppen en de luisterende, slapende kop van de consumer. De overige opnamen zijn bedoeld voor inspectie.

Iedere browser heeft een eigen referentie vanwege verschillen in letterweergave en anti-aliasing. Binnen één engine mag de afmeting twee pixels verschillen. De uitsnede kan op een fractie van een pixel beginnen. De vergelijking mag het hele beeld maximaal één pixel per as verschuiven en meet dan het overlappende oppervlak. De test faalt wanneer minstens 2% van de pixels in een RGB-kanaal meer dan 50 van de 255 niveaus afwijkt. Bij vertraagde fonts kan WebKit tijdelijk al een fout per font melden. De proef controleert daarom de laadstatus van de hele fontset en eist na vrijgave drie geladen fonts.

Vernieuw na een bewuste visuele wijziging de zes Linux-referenties met `npm run test:layout -- --update`. Inspecteer de gewijzigde PNG’s en herhaal de proef zonder die optie.
