# Kosten van een SVG-update

Draai na `npm run build` de opdracht `node scripts/render-cost.js`. De invoer is de gebouwde library met haar thema. De proef gebruikt Playwright Chromium op een lege pagina, met verminderde beweging en een raster van 40 kolommen. Alle 1.000 koppen passen in beeld op 1280 × 1080. Iedere kop staat in een vak van 32 × 40 CSS-pixels. Alle twintig ontwerpen en alle vier de eindposes worden gecontroleerd. De ingebouwde fetch-adapter levert bij de montage de originele SVG-tekst uit het geheugen. Ophalen, parsen en monteren vallen buiten de tijdmeting.

## Meetmethode

In [render-cost.js](render-cost.js) bepaalt `mask` welke toestand per ronde wisselt. De vier gevallen zijn gelijke invoer (0), alleen het oor (1), alleen de ogen (2) en beide tegelijk (3). Ook bij gelijke invoer roept de proef de publieke updater van iedere instantie aan. Per animatiecallback is er precies één ronde zonder inhalen. De [doorvoerproef](profile.md) kan meerdere ronden binnen een callback verwerken. Daarbij kan een tussenpose al vervangen zijn voordat de browser hem zou tekenen.

In `reports/render-cost.json` staan twee afzonderlijke metingen.

- **selectors** bevat per wisseltype de [selectorstatistieken van Chromium](https://developer.chrome.com/docs/devtools/performance/selector-stats). We verzamelen pogingen, treffers en microseconden per selector bij twintig koppen. Extra instrumentatie vertraagt deze meting. Gebruik haar om het werk van de selectoren te vergelijken.
- **samples** bevat de tijden in milliseconden per ronde bij 1.000 zichtbare koppen. Iedere proef start in een nieuwe browsercontext. Na vier opwarmronden volgen standaard twintig meetronden. De zeven gevallen draaien driemaal, met de tweede reeks in omgekeerde volgorde. `RENDER_CYCLES=40` verlengt de meting. Kies een veelvoud van vier vanaf vier.

`jsMs` meet de synchrone lus. `styleMs`, `layoutMs` en `taskMs` volgen uit de verschillen in de CDP-tellers voor stijlherberekening, layout en taken op de hoofdthread. `paintMs` meet de verenigde duur van Paint-events in de trace. Rasterisatie en presentatie door de GPU vallen buiten die meting. `elapsedMs` omvat ook wachten op de volgende callback. De tijden overlappen, tel ze dus niet op. Gebruik de mediaan van de drie reeksen en herhaal op een rustige machine voor een prestatiebeslissing.

## Experimentele varianten

Alleen de testpagina ontvangt de gewijzigde CSS via Playwright. De controles vergelijken de zichtbaarheid van de ogen en de eindstand van het oor voor elke variant. Dat bewijst geen volledige functionele of visuele gelijkwaardigheid.

| Variant | Proef | Risico bij toepassing |
| --- | --- | --- |
| baseline | Ongewijzigde CSS | Referentie |
| child | Directe kinderen selecteren met `>` | Een extra SVG-groep rond een onderdeel onderbreekt de selectie |
| contain | `contain: layout paint style` op de SVG | Kan uitstekende delen afsnijden of de stapelvolgorde veranderen |
| visibility | Ogen verbergen via `visibility` | Verborgen vormen kunnen bijdragen aan de geometrie en nakomelingen kunnen zelf weer zichtbaar worden |

Ook het overslaan van gelijke attributen wijzigt waarneembaar gedrag voor MutationObserver. De proef bewaart daarom de oorspronkelijke updatefunctie in alle varianten.

## Bevindingen op 0b0e7a4

Headless Chromium 141.0.7390.37 op gedeeld Linux, twintig meetronden per proef. Onderstaande waarden zijn medianen van drie gemiddelden in milliseconden per ronde. Andere browserproeven liepen tegelijkertijd. Bij een gecombineerde wissel liep de taaktijd van de referentie uiteen van 100,33 tot 142,24 ms. Gebruik de cijfers als indicatie van de kosten in deze geïsoleerde pagina met tracing, zonder er een grens voor CI of een beeldfrequentie uit af te leiden.

| Wissel | JavaScript | Stijl | Layout | Paint | Taken |
| --- | ---: | ---: | ---: | ---: | ---: |
| Gelijke invoer | 2,21 | 0,00 | 0,00 | 0,00 | 3,15 |
| Oor | 3,55 | 19,29 | 39,90 | 13,18 | 100,26 |
| Ogen | 3,05 | 29,18 | 45,98 | 13,91 | 117,72 |
| Beide | 3,34 | 29,10 | 43,58 | 12,44 | 112,89 |
| Beide met child | 3,82 | 35,68 | 48,27 | 17,52 | 151,74 |
| Beide met contain | 4,08 | 34,90 | 58,35 | 14,90 | 145,72 |
| Beide met visibility | 3,71 | 30,42 | 45,38 | 14,18 | 127,20 |

Ook als alleen het oor wisselt, evalueert Chromium de regels voor de ogen en omgekeerd. Voor ieder wisseltype telde de aparte trace met twintig koppen 8.000 pogingen en 1.400 treffers op de Hydra-regels. Daarvan kwamen 3.200 pogingen en 800 treffers van de basisselector voor het oor, die ook binnen de mediaquery voor verminderde beweging voorkomt. De overige drie selectoren hadden elk 1.600 pogingen en 200 treffers. Geen van de drie CSS-varianten gaf een consistente verbetering die een wijziging van het thema rechtvaardigt.
