# JavaScript-contract en fuzztests

## Publieke functies

- **`token(key)`** geeft de opgeloste waarde voor een eigen stringsleutel van `tokens`. Iedere andere invoer geeft `undefined`, ook `"constructor"` en `["ink"]`. Er vindt geen typeconversie plaats.
- **`svgURL(id)`** geeft een URL voor een naam uit `heads` of `"logo"`. Deze functie haalt niets op en gooit bij een onbekende naam een `RangeError`.
- **`await loadSVG(id)`** geeft de tekst van dat ene bestand. Een verkeerde naam geeft een afgewezen promise met `RangeError`. Bij netwerkproblemen, een HTTP-fout of een afgebroken SVG volgt een `Error` met de oorspronkelijke fout in `cause`. In de browser controleert de parser ook het SVG-element, de kopnaam en het onderscheid tussen Tand en het logo. Gebruik de eigen vertrouwde assets. De parser is geen sanitizer.
- **`await renderHead(host, id, state)`** vervangt de inhoud van een DOM-element door één kop. Een losgekoppeld element werkt ook. Gebruik een naam uit `heads` zonder `"logo"` en geef twee booleans mee in `state`, te weten `listening` en `computing`. Extra velden worden genegeerd. De functie leest de toestand bij aanroep. Een verkeerd doel of verkeerde toestand geeft een afgewezen promise met `TypeError`, een ongeldige naam een met `RangeError`. Vang die fouten en laadfouten op met `try` rond `await`. Bij fouten blijft de vorige inhoud staan.
- **`update(state)`** is de teruggegeven functie. Die wijzigt synchroon beide data-attributen en het toegankelijke label van precies die SVG en geeft `undefined` terug. Dezelfde toestandsregels gelden. Een `TypeError` verandert niets. Na die fout blijft dezelfde functie bruikbaar.

Bij overlappende renders in hetzelfde element mag alleen de laatst gestarte render met geldige argumenten zijn SVG plaatsen. Ook als die mislukt, kan een ouder antwoord het element niet alsnog overschrijven. Elke updater blijft gekoppeld aan de eigen SVG, ook na vervanging. Laat de updater los als je klaar bent. De library registreert geen listeners.

## Reproduceren

Voer na de installatie en `npm run build` het volgende uit met Playwright Chromium.

```sh
node scripts/fuzz.js
FUZZ_SEED=763442 FUZZ_STEPS=5000 node scripts/fuzz.js
```

Standaard test het script de seeds 42 en 1213809746 met elk 200 stappen. Gebruik als seed een geheel getal van 0 tot en met 4294967295. De test laadt de gebouwde module vanuit gewone JavaScript. Een kleine referentietoestand per element voorspelt de kop, beide data-attributen en het label. De test vergelijkt na iedere handeling alle drie de instanties, ook bij reeksen van zestien directe updates. Bij afgewezen handelingen vergelijkt hij ook de volledige HTML. Een listenerregistratie, consolefout of onbehandelde browserfout laat de test falen.

De vaste regressies vóór de gegenereerde reeks testen onder meer ongeldige sleutels, een mislukte update tussen twee geldige toestanden, omgekeerde laadvolgorde en herstel na offline, HTTP 503, afgebroken of verwisselde SVG. Het script simuleert deze storingen met een tijdelijke vervanging van `fetch`.

Bij een mislukte modelcontrole staan de seed, invoer en handelingen in de foutmelding. Herhaal met het afgedrukte commando. Verlaag `FUZZ_STEPS` tot de eerste fout, verwijder niet-noodzakelijke handelingen en bewaar het kleinste voorbeeld als vaste regressie in `exercise`.
