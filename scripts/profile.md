# Duizend interactieve koppen

Draai `npm run build` en `npm run test:profile` met Playwright Chromium en met commit `c9f92b8` lokaal beschikbaar. [diagnose.js](diagnose.js) wisselt de toenmalige JavaScript-module en de huidige build af op dezelfde testpagina. De SVG’s, CSS, kleuren en invoer zijn gelijk. Elke proef gebruikt een nieuw browserprofiel, verminderde beweging en een opwarming van 800 ms. Per raster zijn er drie metingen per versie van standaard vijf seconden. Gebruik bijvoorbeeld `PROFILE_MS=15000 npm run test:profile` voor langere metingen.

Het oorspronkelijke raster van twintig kolommen op 1280 × 720 bevat 1.000 instanties. Ongeveer 200 koppen passen volledig in het venster. Een tweede raster op 1280 × 1080 heeft veertig kolommen en vereist dat alle 1.000 SVG-rechthoeken in beeld passen. Het rapport staat in `reports/profile.json`.

## Wat wordt gemeten?

- Een ronde roept 1.000 synchrone updaters aan. De vier poses wisselen voortdurend. p50 en p95 meten alleen de tijd van zo’n ronde in milliseconden.
- De test gebruikt dezelfde [meetlus](grid.js) als de belastingproef. Deze vraagt 120 ronden per seconde, met maximaal vier inhaalronden per [requestAnimationFrame](https://developer.mozilla.org/en-US/docs/Web/API/Window/requestAnimationFrame). Elke ronde werkt alle instanties bij. Bij minder dan 30 callbacks per seconde kan dit model de gevraagde snelheid niet volhouden.
- De rapportage onderscheidt ronden, framecallbacks, stijlherberekening, layout en totale taaktijd op de hoofdthread. CDP meet de laatste drie over het meetvenster. Ze mogen niet als onafhankelijke kosten bij elkaar worden opgeteld. Zie ook [Rendering performance](https://web.dev/articles/rendering-performance).
- Een callback garandeert geen gepresenteerd frame. Voor 120 zichtbare frames per seconde is 8,33 ms per frame beschikbaar. Test dit op een fysiek 120Hz-scherm met de echte GPU en controleer gepresenteerde frames in een browsertrace.

## Eerste meting

Mediaan van drie proeven op gedeeld Linux x86-64, Node 24.22.3 en headless Chromium 141.0.7390.37. De machine had ook een afzonderlijke duurproef met twintig koppen actief. Gebruik deze cijfers als indicatie.

| Volledig in beeld | Versie | p50 ronde | p95 ronde | Ronden/s | Callbacks/s | Stijl per callback |
| ---: | --- | ---: | ---: | ---: | ---: | ---: |
| 200 | c9f92b8 | 3,0 ms | 6,0 ms | 115,3 | 29,0 | 18,2 ms |
| 200 | aangepaste updater | 1,5 ms | 3,2 ms | 118,2 | 30,7 | 17,6 ms |
| 1.000 | c9f92b8 | 3,3 ms | 5,3 ms | 112,6 | 28,6 | 19,1 ms |
| 1.000 | aangepaste updater | 1,6 ms | 3,0 ms | 118,7 | 30,8 | 17,6 ms |

De updater maakt de vier toegankelijke namen bij het renderen en schrijft de drie attributen rechtstreeks in dezelfde volgorde. De regressieproef controleert met MutationObserver ook herhaalde gelijke invoer. De duurste stap blijft stijlherberekening. Uitstel van updates, minder getekende paden of gewijzigde oog- en ooranimaties vallen buiten het contract. De meting biedt geen garantie op 120 Hz.
