# De library testen

Volg de [installatie](../README.md#onderhoud-in-de-repo) en voer `npm test` uit. De eerste fout beëindigt de run met een foutcode. Dezelfde opdracht draait in **Brand → Core** bij een push van commits naar een branch. Alleen een geslaagde controle op main kan de gids publiceren.

| Proef | Slaagcriterium |
| --- | --- |
| [Build](build.js) en [bestaande suite](test.js) | De gegenereerde bestanden zijn actueel, de ingepakte Vite-app compileert onder strikte TypeScript-controle en de gids, downloads en bediening werken in Chromium. |
| [Consumer](consumer.md) | Eén aangevraagde kop, juiste toestand en consistente exports na een geïsoleerde bronwijziging. |
| [Fuzztests](fuzz.md) | Het model en alle DOM-instanties blijven gelijk, inclusief na fouten en omgekeerde laadvolgorde. |
| [Hydra](hydra.js) | Twintig instanties doorlopen alle vier combinaties met en zonder beweging. Een luisterende slapende kop houdt het oor omhoog en de ogen dicht. Tand levert het logo. Eén bewerkbaar veld behoudt alinea’s, miniaturen laden en de twee deelschakelaars werken onafhankelijk van elkaar. Alleen een actieve taak opent de ogen. |
| [Layout](layout.md) | Beide pagina’s blijven bruikbaar in zeven contexten in elk van de drie browsers. |

Test na publicatie de downloads en daarna de schermen en poses in de drie browsers met onderstaande opdrachten vanuit dezelfde revisie.

```sh
node scripts/test.js https://hydra-mesh.github.io/brand/
node scripts/hydra.js https://hydra-mesh.github.io/brand/
```

Zie [vier testniveaus](qualification.md) voor de planning, meetmethode, prestatiegrenzen en rapporten.

Zie ook het [profiel van 1.000 koppen](profile.md) en de [aanvullende browserproeven](layout.md#bediening-en-herstel).

## Duurproef

Start na de build `npm run test:stress` of gebruik bijvoorbeeld `STRESS_SECONDS=120 npm run test:stress`. De workflow **Qualification** draait de standaardproef in de stap **Stress**.

[stress.js](stress.js) zet twintig koppen in Chromium met verminderde beweging. Elke batch voert vijftig rondes van twintig synchrone updates uit, rouleert de vier poses en forceert eenmaal layout. Na twintig opwarmbatches meet de proef standaard dertig seconden. Elke vijftig batches krijgt de eventloop ruimte. De test controleert de eindtoestand en na verwijderen van de koppen de verandering in het aantal JavaScript-listeners dat Chromium via CDP voor de pagina rapporteert. Een toename faalt de test. De tijden meten DOM-werk inclusief layout, zonder gegarandeerde paint per update.

Een proef per versie op de gedeelde Linux-machine (Debian 13, AMD EPYC 9V74, CPU-quotum 4, 16 GiB, Node 24.22.3, Playwright 1.56.1, Chromium 141.0.7390.37) gaf onderstaande indicatie. Er is geen prestatiedrempel. Andere activiteit op de machine kan de tijden beïnvloeden.

| Revisie | Batches | Updates/s | p95 per batch | Extra listeners |
| --- | ---: | ---: | ---: | ---: |
| e4fc9e4 | 10.710 | 356.967 | 4,7 ms | 0 |
| Met invoercontrole | 10.263 | 342.090 | 5,5 ms | 0 |
