# Toegankelijkheid

Draai na de [installatie](../README.md#onderhoud-in-de-repo) en `npm run build` de opdracht `node scripts/accessibility.js`. Voeg eventueel de volledige URL van de gepubliceerde gids toe als argument. De tokencontrole gebruikt steeds de lokale build.

[accessibility.js](accessibility.js) gebruikt Chromium, Firefox en WebKit met verminderde beweging. Op elk van de drie voorbeeldschermen onderzoekt axe-core de hele pagina. Een overtreding laat de proef falen. Bekijk in `reports/accessibility.json` ook **incomplete** per engine. Axe kan bijvoorbeeld contrast op een achtergrondpatroon niet altijd bepalen. Controleer die elementen afzonderlijk.

- **Toetsenbord**. De proef volgt alle zichtbare tabstops in de sessieweergave in DOM-volgorde en controleert focus, rand en zichtbaarheid. Enter en spatie kiezen een kop, openen uitleg, bedienen de sessie en kopiëren voorbeelden naar een testklembord. De proef typt in het sessieveld, opent de bestandskiezer, keert met Shift+Tab terug en bedient de drie toestelschakelaars.
- **Betekenis**. Rol, naam en ingedrukte of aangevinkte toestand moeten met de gekozen bediening overeenkomen. Een zichtbare status meldt luisteren, beschikbaarheid en rekenen onafhankelijk van kleur en animatie.
- **Contrast**. Voorgrond, secundaire tekst en actieve tekst tegen paneel en achtergrond moeten ten minste 4,5 op 1 halen, evenals de knoptekst tegen de knop. Voor focusrand, bediening en drakenlijn geldt 3 op 1. Het rapport bevat alle dertien ongeronde sRGB-verhoudingen. Bij het kopnummer, de status en de maatvoorbeelden controleert de proef bovendien de berekende tekstkleur en de effen paneelachtergrond. Zo blijven ook de letters boven het stippatroon leesbaar. Het onderscheid tussen paneel en pagina dient niet als herkenning van een bediening.

## Handmatig met een schermlezer

De automatische proeven controleren geen daadwerkelijke gesproken uitvoer. Noteer bij deze proef datum, URL, revisie, besturingssysteem, browser en schermlezerversie, de gehoorde tekst en eventuele afwijkingen.

1. Open de [stijlgids](https://hydra-mesh.github.io/brand/) in Firefox op Windows met NVDA of in Safari op macOS met VoiceOver (Command+F5). Schakel in Safari volledige toetsenbordnavigatie in. Gebruik bij NVDA de koppenlijst met NVDA+F7, bij VoiceOver de rotor met Control+Option+U. Controleer of de onderdelen in dezelfde volgorde staan als op het scherm.
2. Ga met Tab naar **Microfoon** en **Rekentaak**. Schakel met spatie, of Control+Option+spatie bij VoiceOver. Controleer bij elke stap de uitgesproken naam en aan/uit-toestand. Luisteren met rekenen uit moet ook als *Luistert · slaapt* te horen zijn. Kies een andere kop. De selectie moet hoorbaar veranderen zonder focusverlies.
3. Ga naar **Sessie**. Controleer dat **Sessieverslag** één bewerkbaar veld is en voeg twee regels toe. Kies **Bestanden**, laat de bestandslink voorlezen en open en annuleer de bestandskiezer. De focus moet terugkomen bij **Toevoegen**.
4. Kies **Toestellen**. Controleer of **Rekentaak uitvoeren** aanvankelijk uitgeschakeld is. Zet eerst **Microfoon delen** aan en dan **Rekenkracht delen**. Controleer de aangekondigde beschikbaarheid. Start een taak en luister naar *Luistert · rekent*. Zet de microfoon uit zonder de taak te onderbreken. Controleer dat de wijzigingen één keer worden aangekondigd.
5. Keer terug naar **Sessie** en controleer de toegevoegde regels. Navigeer naar **Library** en controleer of de zes kopieerknoppen hun verschillende doelen aankondigen.
