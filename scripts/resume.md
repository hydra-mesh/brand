# Achtergrondtabblad en hervatten

Voer na de build `node scripts/resume.js` uit. Installeer de volledige Chromium-browser met `npx playwright install chromium`. De proef opent twee tabbladen in dezelfde Chromium-context via het Chrome DevTools Protocol. Daarmee vermijden we de permanente focusemulatie van gewone Playwright-pagina’s. De proef controleert de door de browser geleverde gebeurtenissen in `reports/resume.json`.

Twintig koppen krijgen verschillende toestanden. Bij elke wissel verandert hun toestand vlak voor en tijdens het verbergen. De eerste keer blijft de pagina op de achtergrond staan. De tweede keer vraagt de proef met `Page.setWebLifecycleState` expliciet om bevriezen en hervatten. Beide keren moet het document zichtbaar terugkeren met de juiste kop, attributen, oogstand en oorstand. Tijdens het bevriezen moet de animatieframeteller stilstaan. Ook een volgende update in het zichtbare tabblad moet werken.

De standaardwachttijd is tweemaal drie seconden. Gebruik bijvoorbeeld `RESUME_MS=1800000 node scripts/resume.js` voor tweemaal dertig minuten op een machine die actief blijft. De test simuleert geen geheugendruk of verwijdering van het tabblad. Hij bewijst geen automatisch bevriezen door het besturingssysteem. Firefox en WebKit vallen buiten deze Chromium-specifieke proef.
