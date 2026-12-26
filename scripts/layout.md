# Layout van stijlgids en consumer

Draai na `npm ci` en `npx playwright install --with-deps chromium firefox webkit` de volledige suite met `npm test`. Voor een losse herhaling bouwen `npm run build` en `node scripts/test.js` eerst de gids en de Vite-consumer uit het npm-archief. Draai daarna `npm run test:layout`.

[layout.js](layout.js) start voor iedere combinatie een nieuw browserprofiel. De 42 proeven gebruiken Playwright Chromium, Firefox en WebKit in headless modus. WebKit op Linux is geen test op een iPhone of in Safari.

| Context per browser en pagina | Wat moet blijven werken |
| --- | --- |
| 1360 × 900 CSS-pixels | De bediening krijgt zichtbare focus. De kop past in zijn vak. |
| 320 × 900 met verminderde beweging | De navigatie, de galerij en de bediening blijven binnen beeld. |
| 1360 × 900 met dubbele tekstgrootte | De test verdubbelt alle berekende lettergroottes ineens. De navigatie mag omlopen en moet de aangeklikte sectie vrijlaten. |
| 320 × 900 met extra tekstafstand | De pagina blijft bedienbaar bij regelhoogte 1,5, alinea-afstand 2 em, letterafstand 0,12 em en woordafstand 0,16 em. |
| 320 px brede inhoud op een pagina van 1360 px | De stijlgids past de kolommen aan de inhoudsbreedte aan. De consumer past in zijn eigen smalle body. |
| 375 × 900 met vertraagde fonts | Playwright houdt alle WOFF2-antwoorden vast tot de eerste meting. Dezelfde controles slagen na het laden van de drie fonts. |
| 375 × 900 zonder fonts | Alle drie de aanvragen mislukken. Systeemfonts moeten ook passen. |

Elke gidsproef doorloopt de drie schermvoorbeelden met een lange toestelnaam zonder spaties en met Unicode. De test vergelijkt rechthoeken van labels, schakelaars, tekst en koppen. Hij controleert horizontale overflow, ruimte voor de focusrand binnen afsnijdende ouders en de bereikbaarheid van de microfoonschakelaar via een hit-test. De browser mag tot één CSS-pixel afronden. [hydra.js](hydra.js) controleert daarnaast de schermrechthoeken van de SVG-paden en cirkels in alle poses.

Firefox verwerkt bij een getransformeerd oor de oorsprong van de fill-box anders in `getScreenCTM()` dan in de zichtbare tekening. Daarom meten we de schermrechthoeken met `getBoundingClientRect()`.

## Visuele controle

In `layout-results/` staan de opnamen per context en de uitsneden voor de pixelcontrole. Actions bewaart de map als artifact **layout-results**. Vergelijk bij een fout de PNG met dezelfde bestandsnaam in [screenshots](screenshots/). De geautomatiseerde vergelijking gebruikt de smalle galerij met twintig koppen en de luisterende, slapende kop van de consumer. De overige opnamen zijn bedoeld voor inspectie.

Iedere browser heeft een eigen referentie vanwege verschillen in letterweergave en anti-aliasing. Binnen één engine mag de afmeting twee pixels verschillen. De uitsnede kan op een fractie van een pixel beginnen. De vergelijking mag het hele beeld maximaal één pixel per as verschuiven en meet dan het overlappende oppervlak. De test faalt wanneer minstens 2% van de pixels in een RGB-kanaal meer dan 50 van de 255 niveaus afwijkt. Bij vertraagde fonts kan WebKit tijdelijk al een fout per font melden. De proef controleert daarom de laadstatus van de hele fontset en eist na vrijgave drie geladen fonts.

Vernieuw na een bewuste visuele wijziging de zes Linux-referenties met `npm run test:layout -- --update`. Inspecteer de gewijzigde PNG’s en herhaal de proef zonder die optie.

## Extreme afmetingen en beweging

Draai na de build `node scripts/extremes.js`. Een volledige URL als eerste argument selecteert de gepubliceerde gids. De resultaten staan in `reports/extremes.json`.

- [extremes.js](extremes.js) combineert de drie engines met DPR 1, 1,25, 1,5, 2 en 3. Iedere combinatie doorloopt 240, 320, 550, 768, 1360 en 3840 CSS-pixels breed met 100, 125, 150, 200, 300 en 400% tekst. De 540 combinaties controleren paginabreedte, overlopende bediening en botsingen met de status en het kopnummer.
- Bij 1360 px doorlopen twintig gelijktijdige instanties de vier poses terwijl het toestelvak krimpt en groeit. De labels bevatten lange woorden, samengestelde tekens, emoji en teksten van rechts naar links. Voor elke tekstgrootte, DPR en browser controleert de proef de paden, cirkels, labels en toestand. Dit geeft 7.200 posecontroles met verminderde beweging.
- Met beweging aan pauzeert de proef de echte CSS-overgang op een kwart en halverwege, meet het oor en keert de richting om. Alle twintig koppen moeten weer in de ruststand komen. De proef emuleert ook verhoogd contrast en geforceerde systeemkleuren en controleert dat de systeemeigen schakelaar actief is.

DPR en mediavoorkeuren zijn geëmuleerd. Tekstvergroting gebruikt berekende CSS-lettergroottes. Deze controles meten geen fysieke beeldschermen of zoom van het besturingssysteem.

## Bediening en herstel

Core controleert de [W3C-tekstafstanden](https://www.w3.org/WAI/WCAG22/Understanding/text-spacing.html) en de afmetingen en tussenruimte van [aanraakdoelen](https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html). Bij zichtbare knoppen, links, invoervelden en uitklapelementen kleiner dan 24 × 24 CSS-pixels controleert het script de vrije ruimte rond het middelpunt. Voor de GitHub-link in de vaste kopbalk eisen we ook met vervangende lettertypen minimaal 24 × 24 CSS-pixels, omdat andere knoppen er bij het scrollen onderdoor schuiven. Dit is een geometrische controle, geen volledige WCAG-beoordeling.

Voer na de build `node scripts/navigation.js` uit. De proef gebruikt touch-emulatie in drie engines en vergelijkt na terugnavigatie de schakelaars, zichtbare status en SVG. [pageshow.persisted](https://web.dev/articles/bfcache) staat in `reports/navigation.json`. Alleen bij `true` is de pagina uit de back/forward-cache hersteld. Bij een herladen document mag de browser de invoer opnieuw initialiseren.

Dezelfde proef simuleert [mislukte downloads](https://web.dev/articles/fetch-api-error-handling) bij de start en tijdens gebruik. Bij een onbruikbare kop of kleurentabel moeten de onafhankelijke schermen en voorbeelden blijven werken. De gids toont een nieuwe laadmogelijkheid en houdt bij een mislukte wissel de vorige kop en download bij elkaar.
