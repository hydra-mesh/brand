# Frameworks en bundlers

Draai `node scripts/integrations.js` na `npm ci`, de [browserinstallatie](../README.md#onderhoud-in-de-repo) en `npm run build`. Hiervoor zijn Git, tar en de lokale tag `v1.0.0` nodig. Haal de tag in een ondiepe checkout op met `git fetch origin tag v1.0.0`. Het rapport staat in `reports/integrations.json`.

## Wat de proef controleert

Eén [app](integrations/app.js) gebruikt vijf koppen naast elkaar. Elke instantie krijgt een eigen gebeurtenis voor de overgang van slapen naar luisteren en rekenen. De proef controleert de weergave van beide ooggroepen, de breedte van de kop, de onafhankelijkheid van de updates en het opruimen van de vijf instanties. Consolewaarschuwingen, scripts die falen en HTTP-fouten laten de test mislukken.

- **React 19** genereert op de server een leeg element met een tokenwaarde. Hydration moet hetzelfde element behouden. Alleen de browser roept `renderHead` aan. Strict Mode in de ontwikkelbuild start het effect tweemaal en ruimt het tussendoor op. De eerste Promise mag geen tweede listener achterlaten.
- **Vue 3 en Svelte 5** gebruiken hun eigen hooks voor montage en opruimen. De componenten beheren de container, de library beheert de inhoud.
- **Web Component** laadt het gebundelde stylesheet ook in de open shadow root. Het globale thema levert de overervende CSS-variabelen. Selectors voor de ogen en het oor werken alleen binnen dezelfde DOM-boom.
- **Twee revisies** delen één thema. De huidige build en de oorspronkelijke tag v1.0.0 hebben hetzelfde versienummer. Ze gebruiken afzonderlijke hosts. Bij esbuild gebruiken beide dezelfde huidige SVG-bestanden.

## Matrix

Chromium, Firefox en Playwright WebKit draaien elk drie builds met een reset voor marges, padding en SVG's. De twee profielen gebruiken `border-box` met 10 px basislettergrootte en `content-box` met 32 px. De knop moet zichtbare toetsenbordfocus krijgen, Nunito Sans moet laden en de schakelaar moet bedienbaar en 46 px breed blijven.

| Bundler | Benodigde configuratie |
| --- | --- |
| Vite | `base: "./"` en `assetsInlineLimit: 0` houden de SVG's apart. |
| Webpack 5 | `experiments.css` verwerkt het thema. Webpack verwerkt de URL's van de koppen. |
| esbuild | Stel `format: "esm"` en de loader `.woff2: "file"` in. Kopieer `dist/heads/` en `dist/logo.svg` naast de JavaScript-bundel. esbuild laat de relatieve URL's staan. |
