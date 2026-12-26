# Vier testniveaus

Installeer met `npm ci`, `npx playwright install --with-deps chromium firefox webkit` en `npm run build`. Gebruik Node 22.12 of nieuwer, Git en tar. Voor de integratieproef is de tag `v1.0.0` nodig. Alle tijdstippen hieronder zijn UTC.

| Niveau | Wanneer | Lokaal na de build |
| --- | --- | --- |
| Core | Iedere push, pull request en handmatig via **Brand** | `npm test` |
| Extended | Dagelijks 01.17 | `npm run test:extended` en `npm run test:models` |
| Stress | Zaterdag 03.23 | `npm run test:weekly` |
| Endurance | De eerste van elke maand 05.41 en handmatig vóór een grote release | `npm run test:endurance` |

Kies voor de laatste drie niveaus [Qualification → Run workflow](https://github.com/hydra-mesh/brand/actions/workflows/qualification.yml) en selecteer het niveau. Alleen Core op een push naar main publiceert de gids. De andere runs bouwen zelf hun testmateriaal en hebben alleen leestoegang.

## Core en distributie

Zie het [overzicht van de bestaande tests](README.md). [distribution.js](distribution.js) vergelijkt de bestanden in npm en ZIP met de bron en bouwt in een tijdelijke map opnieuw met een andere tijdzone. Beide archieven moeten byte voor byte overeenkomen. De ZIP krijgt daarom een vaste datum. Acht ongeldige DTCG-varianten moeten gericht falen, waaronder een zelfverwijzing, dubbele JSON-sleutels en botsende afgeplatte namen. De bron verwacht het palet vóór de rollen.

[approved-tokens.json](approved-tokens.json) bevat de goedgekeurde waarden van 522157c. Pas deze onafhankelijke momentopname uitsluitend aan na goedkeuring van een bewuste merkwijziging. De build genereert haar nooit. De [consumerproef](consumer.md) controleert de doorwerking van een tijdelijke kleurwijziging afzonderlijk.

## Extended

- [Netwerk, mutaties en model](fuzz.md). Naast de vaste Core-seeds gebruikt de nachtelijke proef het runnummer als basis-seed voor tien reeksen van 100.000 acties per browser. Hiermee draaien dezelfde miljoen handelingen in drie engines. Herhaal met bijvoorbeeld `MODEL_SEED=1 node scripts/extended.js model firefox`. Gebruik `MODEL_STEPS=100` voor een korte lokale run van alle tien reeksen.
- [Frameworks en bundlers](integrations.md), [geometrie en beweging](layout.md) en [toegankelijkheid](accessibility.md). Controleer de open axe-bevindingen en voer de beschreven schermlezerproeven apart uit.

## Stress en Endurance

[load.js](load.js) gebruikt Playwright Chromium met verminderde beweging. De proef warmt op met twintig koppen en meet een leeg raster na garbage collection. Vervolgens plaatst en verwijdert hij 100.000 koppen in groepen van maximaal 500. Hiervoor levert een lokale fetch-adapter telkens een nieuw antwoord uit vooraf geladen SVG-tekst. XML-parsing en DOM-mutaties blijven echt. Daarna volgt herstel van de normale fetch en 10.000 wissels tussen de drie voorbeeldschermen met een controle na elke klik.

- **Stress** begint met de [batchmeting](README.md#duurproef). Daarna staan 1, 20, 100, 500 en 1.000 koppen elk drie minuten per frequentie op de pagina met 10, 30, 60 en 120 beoogde updates per seconde per kop. De browser haalt maximaal vier ronden per animatieframe in. Vergelijk `actualHz` met `hz` om verzadiging te zien. De laatste meting herhaalt twintig koppen bij 30 Hz na piekbelasting.
- **Endurance** houdt twintig instanties in leven, varieert de belasting per minuut en vervangt daarnaast het portret. Lokaal loopt dit acht uur aaneengesloten. Vanwege de zesuursgrens per GitHub-hosted job gebruikt CI twee opeenvolgende blokken van vier uur op dezelfde revisie met elk een nieuwe browser. Alleen de lokale proef kan lekken over de volledige acht uur aantonen.
- **Korte controle** met `npm run test:load` of `MOUNTS=200 SWITCHES=60 LOAD_SECONDS=65 npm run test:endurance`. Bij Stress geldt LOAD_SECONDS per combinatie, bij Endurance voor de gehele meetfase. Voer tijdmetingen afzonderlijk uit op vergelijkbare machines.

### Metingen en grenzen

In `reports/*.jsonl` staat één meetpunt per regel. De p50, p95 en p99 zijn milliseconden per synchrone updateronde over alle instanties. `taskSeconds` is de tijd besteed aan taken op de hoofdthread volgens Chromium. `missed` schat gemiste frames ten opzichte van 60 Hz. `longTasks` telt lange taken en `shifts` sommeert layoutverschuivingen zonder recente invoer per venster. Dit zijn geen metingen van fysieke beeldschermen of totale CPU-belasting.

CDP levert na geforceerde garbage collection de gebruikte JavaScript-heap, DOM-nodes, documenten en listeners. `heapBytesPerHead` deelt het verschil met het lege raster door het aantal koppen. Andere pagina-activiteit kan dit getal beïnvloeden. Het omvat geen totaal proces- of GPU-geheugen. Extra listeners, verkeerde eindposes, consolefouten of onbehandelde fouten breken de proef af. Na herstel zijn 8 MiB heapgroei, meer dan 100 extra nodes of meer dan één extra document ook redenen voor afkeuring. Dit zijn voorlopige vangnetten voor grote lekken.

[budgets.js](budgets.js) registreert vijf nieuwe Chromium-profielen met de gebouwde consumer. De huidige gzip-metingen van JavaScript en CSS zijn circa 2.005 en 1.314 bytes. Voorlopige bovengrenzen zijn 2.250 en 1.450 bytes. De consumer vraagt Tand en het logo op. De minimale consumer vraagt alleen Tand op. De mediaan van navigatie tot twee animatieframes na montage van de zichtbare slaaphouding mag op loopback maximaal 1.500 ms zijn. Dit is een ruime storingsgrens. Vergelijk voor kleinere regressies de vijf ruwe metingen van meerdere runs op dezelfde runnerklasse.

**Historie** staat per revisie in de Actions-samenvatting en de artifacts `core-reports`, `layout-results`, `extended-*`, `stress` en `endurance-*` gedurende de ingestelde bewaartermijn. Ook bij falen uploadt de workflow de beschikbare bestanden. Kijk bij een vroegtijdige fout in de bijbehorende staplog.
