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

## Model, netwerk en mutaties

Bouw eerst met `npm run build`. Kies voor de model- en netwerkproef `BROWSER=chromium` (standaard), `firefox` of `webkit`. Rapporten staan in `reports/`.

```sh
BROWSER=firefox node scripts/chaos.js
MODEL_SEED=2763 MODEL_SHARD=0 MODEL_STEPS=100000 BROWSER=webkit node scripts/model.js
node scripts/mutations.js
```

**Referentiemodel.** De rooktest draait 100 stappen na het vaste [corpus](corpus.json). Tien shards met nummers 0 tot en met 9 en elk 100.000 stappen leveren een miljoen handelingen per engine. Iedere shard telt zijn nummer maal 1.000.003 op bij de basis-seed. Dezelfde opdracht met een andere browser genereert dezelfde invoer. Fast-check maakt onafhankelijke reeksen tot 500 stappen. Per stap bevat de tuple de actie, het doel (0–2), de index in `heads`, de pose (bit 0 luistert, bit 1 rekent) en een vertraging van 0–8 virtuele kloktikken.

Het model plant antwoorden met vooraf geladen echte bestanden, ordent ze op levertijd en onthoudt per element welke aanvraag nog mag plaatsen. Na iedere actie en ieder antwoord vergelijkt het kopnaam, toestandsattributen en label met de DOM. De acties omvatten ook het vervangen, losmaken en terugplaatsen van elementen en het aanroepen van oude updaters. Bij afwijking verkleint fast-check de reeks automatisch. Voeg de waarde van `actions` uit `reports/model-<browser>-<shard>.json` als nieuwe rij toe aan het corpus om dat voorbeeld permanent te herhalen.

**Netwerk.** De netwerkproef onderbreekt een lokale HTTP-respons tijdens het laden en simuleert onder meer offlinegebruik, ontbrekende assets, onvolledige SVG, HTML met status 200 en HTTP 404, 429, 500 en 503. Het verwachte resultaat is een afvangbare fout, dezelfde inhoud en daarna een werkende render. Daarnaast test de proef omgekeerde antwoordvolgorde, vervanging tijdens het wachten en 200 gelijktijdige renders van Tand. Dit zijn API-aanroepen. De browser mag netwerkverzoeken samenvoegen.

**Mutaties.** De Chromium-proef draait eerst de ongemodificeerde fuzztest met seed 42. Daarna vervangt hij uitsluitend in de browserrespons steeds één stukje van de gebouwde module. De zes gerichte fouten raken luisteren, rekenen, laadvolgorde, tokenwaarde, validatie en label. `reports/mutations.json` vermeldt de detectieredenen en overlevenden. Onder 95% detectie faalt de proef. Bij zes mutaties moeten dus alle zes worden ontdekt. Deze score geldt alleen voor deze foutenset.
