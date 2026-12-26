# Geheugen bij het vervangen en verplaatsen van koppen

Gebruik na `npm ci`, `npx playwright install --with-deps chromium` en `npm run build` de opdracht `node scripts/retention.js`. De standaardproef draait minstens 30 seconden. Met `CHURN_SECONDS=300 node scripts/retention.js` duurt de belasting minstens vijf minuten. Geef een positief geheel aantal seconden. De tijd voor de opwarming en vier heap-snapshots komt hier nog bij.

## Wat de proef doet

[retention.js](retention.js) laadt het gebouwde thema en de JavaScript-module in een lege pagina in headless Chromium met verminderde beweging. Elke cyclus rendert alle twintig koppen naast elkaar. Na een animatieframe haalt het script de elementen uit de DOM, werkt het ze losgekoppeld bij en verplaatst het ze naar een andere container. Daarna vervangt het de twintig koppen in dezelfde elementen. Een update van de oude kop mag de nieuwe kop niet wijzigen. De proef controleert de identiteit en beide toestanden bij elke stap, doorloopt alle vier poses op de nieuwe kop en verwijdert na een volgend frame alle elementen. Eén cyclus telt twintig hosts, veertig renders en 140 aanroepen van de updatefunctie.

De positieve controle gebruikt HTTP en bewaart opzettelijk één losgekoppelde host met de oude en de nieuwe updatefunctie. De rest van de proef gebruikt de [fetch-adapter](grid.js) met vooraf opgehaalde SVG-tekst en telkens een nieuwe Response. Het parsen, renderen en wijzigen van de DOM gebeurt in de browser.

## Bewijs en grenzen

Het script markeert elke host, SVG-wortel en updatefunctie met een eigen object via een symbool. Het houdt geen verzameling van die objecten bij. Na garbage collection telt het de nog levende markers in [Chromium-heap-snapshots](https://chromedevtools.github.io/devtools-protocol/tot/HeapProfiler/#method-takeHeapSnapshot). De samenvatting per meetpunt staat in `reports/retention.json`. De ruwe snapshots blijven uitsluitend in het geheugen.

- De positieve controle moet exact één host, twee SVG’s en twee updatefuncties detecteren.
- Na het vrijgeven van de controle moeten bij de nulmeting, halverwege en aan het einde alle markertellingen nul zijn.
- Ten opzichte van de nulmeting gelden de grenzen van de [belastingproef](qualification.md). Geen extra listeners, maximaal honderd extra DOM-nodes en één extra document, minder dan 8 MiB JS-heapgroei. Consolefouten en onverwachte browserfouten laten de proef falen.
- `detachedNative` telt native objecten die Chromium in de snapshot als losgekoppeld markeert. Die diagnostische waarde kan ook browserinterne objecten omvatten. De proef meet geen GPU-geheugen en sluit lekken in andere browsers of in code die zelf updatefuncties bewaart niet uit.

## Eerste meting

Met de library van `0b0e7a4` op gedeeld Linux in Chromium 141.0.7390.37 duurden 7.998 cycli 300,03 seconden. Dat waren 319.920 renders en 1.119.720 updates. Na het vrijgeven van de controle telde elke snapshot nul markers en nul losgekoppelde native objecten. De pagina bleef op elf DOM-nodes en nul listeners. De JS-heap na garbage collection ging van 695.412 via 751.268 naar 751.568 bytes. In een aparte controle met een opzettelijk bewaarde host en beide updatefuncties tijdens de belasting faalde de proef halverwege op de verwachte één, twee en twee markers.
