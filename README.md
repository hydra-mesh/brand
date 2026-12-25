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

## Tien koppen op één lijf · ontwerpvoorstel

![Tien benoemde koppen met horizontale halzen die samenkomen op één vierpotig lijf](heads/ten-heads.svg)

[Bekijk de SVG](heads/ten-heads.svg) · [Zeven nieuwe kopschetsen](heads/seven-sketches.webp) · [Interactieve pasproef](heads/preview.html)

Open de HTML lokaal in een browser en schuif van één naar tien toestellen. De pagina werkt zonder installatie. Het is een compositieproef met vaste poses. De namen in de halzen zijn hier werknamen voor de silhouetten. In de app komt op die plaats de toestelnaam en activiteit.

- De oorspronkelijke drie vormen zijn Flap (hangtong), Tand (overbeet, tevens logo) en Loom (krom hoorntje). De tweede kop uit de goedgekeurde brandreferentie blijft de bron voor het logo.
- De zeven voorstellen zijn Snuf (lange neus), Prik (slagtandjes), Snor (hangsnor), Dop (stompe snuit), Kroon (drie hoorntjes), Spikkel (sproetenwang) en Haak (scheve hoektand).
- Elke hals begint horizontaal voor de toestelnaam. Voorbij het tekstvlak buigt hij in dezelfde volgorde naar een opening in de linkerflank. Zo kruisen de halzen elkaar niet. De openingen liggen bij tien koppen dichter bij elkaar; de romp, vier poten en staart komen één keer voor.
- Houd in de app een vaste kop per toestel. Sluit bij vertrek de lege rij en herverdeel de halzen. Houd de rijen leesbaar op smalle schermen door horizontaal of verticaal scrollen toe te laten. Het aantal koppen geeft het aantal verbonden toestellen aan. De oren en ogen volgen afzonderlijk de microfoon en rekentaak.

## Koppen 11–20

![Tien nieuwe koppen, in twee rijen van vijf](heads/11-20/koppen.webp)

De tabel volgt de schets van links naar rechts. Elk silhouet is beschikbaar als losse, statische SVG met transparante achtergrond en perkamentkleurige lijnen.

| Bovenste rij | Onderste rij |
| --- | --- |
| 11 · [Krul](heads/11-20/krul.svg) — spiraalhoorn | 16 · [Flits](heads/11-20/flits.svg) — bliksemhoorn |
| 12 · [Sik](heads/11-20/sik.svg) — puntig sikje | 17 · [Kieuw](heads/11-20/kieuw.svg) — waaiervin op de wang |
| 13 · [Knop](heads/11-20/knop.svg) — bolle knopneus | 18 · [Punt](heads/11-20/punt.svg) — driehoekige neushoorn |
| 14 · [Kam](heads/11-20/kam.svg) — golvende kuif | 19 · [Plooi](heads/11-20/plooi.svg) — dubbele kin met kuiltjes |
| 15 · [Schep](heads/11-20/schep.svg) — diepe, lepelvormige onderkaak | 20 · [Lok](heads/11-20/lok.svg) — voorlok over de snuit |
