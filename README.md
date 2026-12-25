# Hydra Mesh · Visuele identiteit

<img src="assets/hydra-head.png" alt="Hydra-logo met opkijkende ogen, een hoorn en één tand" width="72">

Het logo is de **tweede kop van de Hydra**, die van de tafellaptop. Gebruik [de losse kop met transparante achtergrond](assets/hydra-head.png) als beeldmerk en plaats de naam Hydra ernaast wanneer er ruimte is.

## Goedgekeurde schermschets

![Drie aanzichten van Hydra: een bewerkbaar sessieverslag, gedeelde bestanden en een meerkoppige draak als toesteloverzicht.](references/three-screens.png)

[Open de oorspronkelijke schets op volle grootte](references/three-screens.png). De drie panelen tonen afzonderlijke schermen. In de app krijgt het gekozen scherm de beschikbare breedte.

| Scherm | Wat Codex moet bouwen |
| --- | --- |
| Sessie | Eén doorlopend bewerkbaar tekstveld. Hydra vult het verslag onderaan aan en bewaart de bewerkingen, selectie en cursor van de gebruiker. Laat tijdstempels en een tijdlijn weg. Toon bovenaan de sessienaam en de bediening voor starten, pauzeren en hervatten. |
| Bestanden | Gedeelde bestanden, afbeeldingen en links. Gebruik de inhoud van een afbeelding als miniatuur en eenvoudige lijniconen voor documenten en links. Ondersteun toevoegen via de knop, slepen en plakken. |
| Toestellen | Elk verbonden toestel krijgt een eigen kop en een lange hals met ruimte voor naam en activiteit. De halzen komen samen in één lijf met vier korte poten en een taps toelopende drakenstaart. Onder de tekening staan bij ‘Mijn toestel’ twee onafhankelijke schakelaars voor microfoon en rekenkracht. |

## Stijl en gedrag

- Teken met eenvoudige, licht onregelmatige perkamentkleurige lijnen op warm houtskool. Gebruik handgeschreven letters voor het woordmerk en de titels, en een helder leeslettertype voor notities, bestandsnamen en bediening.
- Gebruik een mosgroene potloodstreep onder het actieve tabblad. Houd status ook herkenbaar via tekst of vorm.
- Geef elk toestel een blijvend karakter, bijvoorbeeld de loshangende tong, de opvallende tand of de slaperige blik. Activiteit verandert de expressie: het oor spitst bij luisteren en de ogen kijken op bij denken. Laat deze gebaren onafhankelijk werken en respecteer verminderde beweging.
- Bouw de tekst, navigatie, editor en schakelaars als interactieve elementen. Gebruik de schets als visuele referentie en geef de drakentekening ruimte om mee te groeien met het aantal toestellen.

## Donkere brandkleuren

De app gebruikt één donker thema. De eerdere schermschets blijft de referentie voor compositie en koppen. Gebruik in de app het [CSS-palet](assets/colors.css), ook voor de lijnkleur van het logo.

| Rol | Kleur | Contrast op paneel |
| --- | --- | --- |
| Achtergrond | `#262421` | — |
| Paneel en tekstveld | `#302D2A` | — |
| Sessietekst en drakenlijnen | `#DDCFB9` | 8,93:1 |
| Secundaire tekst | `#B6ABA0` | 6,07:1 |
| Actief tabblad en luisterstatus | `#A6BC91` | 6,66:1 |

## Beweging voor de SVG-uitwerking

De GIF’s zijn herhalende bewegingsstudies. Behoud in de app de vaste kop van elk toestel. Animeer oor, ogen en kaak afzonderlijk zodat luisteren en denken tegelijk kunnen worden weergegeven. Houd tekstlabels zichtbaar. Toon bij verminderde beweging direct de bijbehorende stilstaande pose.

| Toestand | Referentie | Gedrag in de app |
| --- | --- | --- |
| Luistert · goedgekeurd | [Luisteranimatie](motion/listening.gif) | Spits het oor eenmaal wanneer de microfoon begint te luisteren. Houd het rechtop zolang die luistert en leg het daarna plat langs de hals. |
| Transcribeert · voorstel | [Transcriptieanimatie](motion/transcribing.gif) | Een kleine kaakbeweging bij het bevestigen van een tekstsegment. |
| Denkt · voorstel | [Denkanimatie](motion/thinking.gif) | De pupillen kijken even omhoog wanneer het denkwerk begint. |
| Stand-by · voorstel | [Rustanimatie](motion/standby.gif) | De oogleden zakken loom bij het inslapen. Zonder actieve rekentaak blijven ze dicht. |

### Oren en ogen werken onafhankelijk

De oren tonen of de microfoon **daadwerkelijk luistert**. De ogen tonen of er een **actieve rekentaak** draait. Een toestel dat rekenkracht aanbiedt maar nog geen taak kreeg, slaapt. De hoorn is een vast onderdeel van de kop.

| Microfoon | Rekentaak | Pose |
| --- | --- | --- |
| Uit | Geen | Oren plat, ogen dicht |
| Luistert | Geen | Oren omhoog, ogen dicht |
| Uit | Actief | Oren plat, ogen wakker |
| Luistert | Actief | Oren omhoog, ogen wakker |

[Bewegingsstudie: de slapende kop begint te luisteren](motion/sleep-listening.gif). In de app blijft de eindpose staan tot de microfoonstatus verandert.
