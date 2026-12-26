# Vier testniveaus

Installeer met `npm ci`, `npx playwright install --with-deps chromium firefox webkit` en `npm run build`. Gebruik Node 22.12 of nieuwer, Git en tar. Voor de integratieproef is de tag `v1.0.0` nodig. De bewegingsvergelijking gebruikt commit `c9f92b8`. Gebruik voor Extended een kloon met de volledige geschiedenis. Alleen pushes van commits naar branches starten CI. Er zijn geen tijdschema’s of aparte triggers voor pull requests en tags.

| Niveau | Wanneer | Lokaal na de build |
| --- | --- | --- |
| Core | Iedere commitpush | `npm test` |
| Extended | Iedere commitpush | `npm run test:extended` en `npm run test:models` |
| Stress | Met `[stress]` in het laatste commitbericht | `npm run test:stress-full` |
| Endurance | Met `[endurance]` in het laatste commitbericht | `npm run test:endurance` |

De [Qualification-workflow](https://github.com/hydra-mesh/brand/actions/workflows/qualification.yml) leest het laatste commitbericht van de push. Gebruik hoogstens één markering. Bij beide heeft Endurance voorrang. Alleen Core op een push naar main publiceert de gids. De andere runs bouwen zelf hun testmateriaal en hebben alleen leestoegang.

## Core en distributie

Zie het [overzicht van de bestaande tests](README.md). [publint](https://publint.dev/docs/) controleert in strikte modus het verpakte pakket op problemen met publicatie en module-resolutie. [distribution.js](distribution.js) vergelijkt de bestanden in npm en ZIP met de bron en bouwt in een tijdelijke map opnieuw met een andere tijdzone. Beide archieven moeten byte voor byte overeenkomen. De ZIP krijgt daarom een vaste datum. Acht ongeldige DTCG-varianten moeten gericht falen, waaronder een zelfverwijzing, dubbele JSON-sleutels en botsende afgeplatte namen. De bron verwacht het palet vóór de rollen.

[approved-tokens.json](approved-tokens.json) bevat de goedgekeurde waarden van 522157c. Pas deze onafhankelijke momentopname uitsluitend aan na goedkeuring van een bewuste merkwijziging. De build genereert haar nooit. De [consumerproef](consumer.md) controleert de doorwerking van een tijdelijke kleurwijziging afzonderlijk.

## Extended

- [Netwerk, mutaties en model](fuzz.md). Naast de vaste Core-seeds gebruikt de uitgebreide proef het runnummer als basis-seed voor tien reeksen van 100.000 acties per browser. Hiermee draaien dezelfde miljoen handelingen in drie engines. Herhaal met bijvoorbeeld `MODEL_SEED=1 node scripts/extended.js model firefox`. Gebruik `MODEL_STEPS=100` voor een korte lokale run van alle tien reeksen.
- [Frameworks en bundlers](integrations.md), [geometrie en beweging](layout.md) en [toegankelijkheid](accessibility.md). Controleer de open axe-bevindingen en voer de beschreven schermlezerproeven apart uit.

De [bewegingsproef](motion-diff.md) vergelijkt tussenbeelden in drie engines. De [tabproef](resume.md) controleert achtergrondgebruik en hervatten in Chromium. Met [heap-snapshots](retention.md) controleren we welke objecten blijven bestaan na herhaald verplaatsen en vervangen van koppen. Ook [terugnavigatie, aanraakbediening en herstel bij laadfouten](layout.md#bediening-en-herstel) draaien in Extended.

## Stress en Endurance

[load.js](load.js) gebruikt Playwright Chromium met verminderde beweging. De proef warmt op met twintig koppen en meet een leeg raster na garbage collection. Vervolgens plaatst en verwijdert hij 100.000 koppen in groepen van maximaal 500. Hiervoor levert een lokale fetch-adapter telkens een nieuw antwoord uit vooraf geladen SVG-tekst. XML-parsing en DOM-mutaties blijven echt. Daarna volgt herstel van de normale fetch en 10.000 wissels tussen de drie voorbeeldschermen met een controle na elke klik.

- **Stress** begint met de [batchmeting](README.md#batchmeting). Daarna staan 1, 20, 100, 500 en 1.000 koppen elk drie minuten per frequentie op de pagina met 10, 30, 60 en 120 beoogde updates per seconde per kop. De browser haalt maximaal vier ronden per animatieframe in. Vergelijk `actualHz` met `hz` om verzadiging te zien. De laatste meting van dit raster herhaalt twintig koppen bij 30 Hz na piekbelasting. Daarna volgen [CPU-vertraging en extreme aantallen](capacity.md) en de [analyse van SVG en CSS](render-cost.md).
- **Endurance** houdt twintig instanties in leven, varieert de belasting per minuut en vervangt daarnaast het portret. Lokaal loopt dit acht uur aaneengesloten. Vanwege de zesuursgrens per GitHub-hosted job gebruikt CI twee opeenvolgende blokken van vier uur op dezelfde revisie met elk een nieuwe browser. Alleen de lokale proef kan lekken over de volledige acht uur aantonen.
- **Korte controle** met `npm run test:load` of `MOUNTS=200 SWITCHES=60 LOAD_SECONDS=65 npm run test:endurance`. Bij Stress geldt LOAD_SECONDS per combinatie, bij Endurance voor de gehele meetfase. Voer tijdmetingen afzonderlijk uit op vergelijkbare machines.

### Een duurproef verifiëren

Bewaar de uitvoer van het proces samen met `reports/endurance.jsonl`. Een geslaagde run vereist een succesvolle afsluiting van het proces én een volledig rapport. `npm run test:endurance` voert de rapportcontrole automatisch uit. Gebruik achteraf `node scripts/check-endurance.js pad/naar/endurance.jsonl 28800` voor acht uur of geef per afzonderlijk CI-blok `14400` op.

De controle verwacht één start, de ingestelde montage- en schermwissels, herhaalde meetvensters met twintig koppen bij 10, 30, 60 en 120 Hz, een herstelmeting en de eindmeting na opruimen. Minimaal 99% van de gevraagde tijd moet in de meetvensters zitten. De rest is bestemd voor onder meer garbage collection en portretwissels. Een bestand dat voortijdig stopt of meerdere starts bevat, wordt afgekeurd. Het rapport alleen kan fouten na de laatste meting niet uitsluiten.

### Metingen en grenzen

In `reports/*.jsonl` staat één meetpunt per regel. De p50, p95 en p99 zijn milliseconden per synchrone updateronde over alle instanties. `taskSeconds` is de tijd besteed aan taken op de hoofdthread volgens Chromium. `missed` schat gemiste frames ten opzichte van 60 Hz. `longTasks` telt lange taken en `shifts` sommeert layoutverschuivingen zonder recente invoer per venster. Dit zijn geen metingen van fysieke beeldschermen of totale CPU-belasting.

CDP levert na geforceerde garbage collection de gebruikte JavaScript-heap, DOM-nodes, documenten en listeners. `heapBytesPerHead` deelt het verschil met het lege raster door het aantal koppen. Andere pagina-activiteit kan dit getal beïnvloeden. Het omvat geen totaal proces- of GPU-geheugen. Extra listeners, verkeerde eindposes, consolefouten of onbehandelde fouten breken de proef af. Na herstel zijn 8 MiB heapgroei, meer dan 100 extra nodes of meer dan één extra document ook redenen voor afkeuring. Dit zijn voorlopige vangnetten voor grote lekken.

[budgets.js](budgets.js) registreert vijf nieuwe Chromium-profielen met de gebouwde consumer. De huidige gzip-metingen van JavaScript en CSS zijn circa 2.005 en 1.314 bytes. Voorlopige bovengrenzen zijn 2.250 en 1.450 bytes. De consumer vraagt Tand en het logo op. De minimale consumer vraagt alleen Tand op. De mediaan van navigatie tot twee animatieframes na montage van de zichtbare slaaphouding mag op loopback maximaal 1.500 ms zijn. Dit is een ruime storingsgrens. Vergelijk voor kleinere regressies de vijf ruwe metingen van meerdere runs op dezelfde runnerklasse.

**Historie** staat per revisie in de Actions-samenvatting en de artifacts `core-reports`, `layout-results`, `extended-*`, `stress` en `endurance-*` gedurende de ingestelde bewaartermijn. Ook bij falen uploadt de workflow de beschikbare bestanden. Kijk bij een vroegtijdige fout in de bijbehorende staplog.
