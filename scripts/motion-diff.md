# Beweging vergelijken

Voer na de build `node scripts/motion-diff.js` uit met Chromium, Firefox en WebKit uit Playwright. Git moet [c9f92b8](https://github.com/hydra-mesh/brand/commit/c9f92b88b07637e16685dc9c9f943505f96dd1e5) lokaal kennen. De proef leest de hele referentiemap `dist` met `git archive`. Elke engine opent de referentie en de kandidaat uit de lokale build in aparte browsercontexten met hetzelfde raster van twintig koppen en toegestane beweging.

De reeks begint slapend met de microfoon uit. Daarna volgen rekenen met de microfoon aan, slapen met de microfoon uit, slapen met de microfoon aan en rekenen met de microfoon uit. Beide richtingen van de oorbeweging en het verschijnen van de ogen komen zo aan bod. De proef controleert DOM, aantal effecten en duur. Ze pauzeert de echte CSS-effecten via de Web Animations API op 0, 55, 110, 210 en 280 ms. Kortere effecten blijven na afloop in hun eindpose.

Op elk meetpunt vergelijkt de proef de berekende transformatie, dekking en zichtbaarheid van elk onderdeel. Ze legt die waarden vast op een kopie van het raster die zelf geen nieuwe animaties start. Zo kan ze de PNG’s binnen één engine byte voor byte vergelijken zonder variatie door tijdelijke compositorlagen in Chromium. Ook moeten opeenvolgende beelden van één overgang verschillen. Dit onderzoekt de tussenposes. Het meet geen vloeiendheid, schermfrequentie of gedrag van de GPU bij doorlopend afspelen.

Het verslag `reports/motion-diff.json` bevat bij succes 60 rastervergelijkingen, samen 1.200 koppen op vaste meetpunten. Een afwijkend PNG-paar wordt als `reports/<engine>-<toestand>-<milliseconden>-before.png` en `-after.png` bewaard. Een bewuste visuele wijziging vraagt beoordeling van de referentie.
