# Consumerproef

Voer na de [installatie](../README.md#onderhoud-in-de-repo) en `npm run build` het commando `node scripts/consumer.js` uit. Met `--release` installeert de proef eerst ook de bijbehorende GitHub-tag via npm. Hiervoor is netwerktoegang nodig.

- **Installatie** — Per variant krijgt een leeg tijdelijk project met alleen de library het eerste JavaScript-voorbeeld uit de README. Vite bouwt voor moderne browsers met `assetsInlineLimit: 0`. Het testscript gebruikt de Vite- en TypeScript-versies uit de lockfile.
- **Laden** — Chromium, Firefox en Playwright WebKit moeten na de update een wakkere, luisterende Tand tonen. Naast de pagina, JavaScript en CSS mag alleen één verzoek voor Tand verschijnen. Firefox kan het stylesheet opnieuw valideren met HTTP 304. Er is geen lopende tekst die een lettertype vereist.
- **Tokens** — De pakketbuild geeft voor `ink` de goedgekeurde waarde `#DDCFB9`. Een tweede build in een tijdelijke kopie wijzigt alleen de sRGB-componenten van `palette.parchment`. De berekende CSS-variabelen, JSON, `token()` en TypeScript-letterlijke typen moeten de nieuwe kleur `#123456` doorgeven. Een onbekende token moet bij compilatie falen.

Elke geslaagde browserproef meldt de variant, engine, verwachte kleur en het opgevraagde SVG-pad. Tijdelijke installaties en de gewijzigde bron worden na afloop verwijderd.
