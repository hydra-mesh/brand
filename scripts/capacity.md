# Capaciteit en herstel

Draai na de build `npm run test:capacity` met Playwright Chromium. In `reports/capacity.json` staat één meetreeks. Kies bijvoorbeeld `CAPACITY_MS=15000 npm run test:capacity` voor langere vensters. De standaardduur is vijf seconden per geval, het minimum twee seconden. Vergelijk bij voorkeur meerdere reeksen op dezelfde rustige machine.

De proef laadt het gebouwde thema met verminderde beweging op 1600 × 1200 CSS-pixels. De kolommen schalen met het aantal koppen. Het script controleert van elke SVG dat haar rechthoek volledig binnen het venster ligt. De koppen worden dus kleiner bij hogere aantallen. De browser parseert elke SVG opnieuw uit vooraf geladen tekst. De montagetijd en de eerste seconde opwarming tellen niet mee.

1. Bij 20 en 1.000 koppen vraagt de proef 120 updates per seconde per kop. De [CPU-vertraging van Chromium](https://chromedevtools.github.io/devtools-protocol/tot/Emulation/#method-setCPUThrottlingRate) staat achtereenvolgens op 1×, 4× en 6×. Dit simuleert tragere uitvoering op de hoofdthread. Het is geen model van specifieke mobiele hardware.
2. Zonder vertraging volgen 2.000, 5.000 en 10.000 gelijktijdige koppen.
3. Na het opruimen volgt in dezelfde pagina een herstelmeting bij 20 koppen en 30 Hz.

De [meetlus](grid.js) wisselt de vier poses en voert hoogstens vier ronden per animatiecallback uit. `actualHz` telt uitgevoerde ronden per seconde, `callbacksPerSecond` telt callbacks. De p50, p95 en p99 zijn milliseconden per synchrone ronde. Bij overbelasting kunnen er weinig waarnemingen zijn. Controleer daarom ook `rounds`. Het aantal gepresenteerde beelden vereist een aparte meting op een scherm.

Een verkeerde eindpose, extra listeners na opruimen, een consolefout of een onvolledig raster laat de proef falen. De snelheid zelf is een meetresultaat, zonder vaste ondergrens op gedeelde machines.
