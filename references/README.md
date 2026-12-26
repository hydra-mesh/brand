# Ontwerparchief van Hydra Mesh

Deze schetsen laten zien hoe de huisstijl is ontstaan. Voor de actuele koppen, kleuren, lettertypen en bediening gebruik je de [stijlgids](https://hydra-mesh.github.io/brand/). De [handleiding](../README.md) beschrijft wat je app van de library kan verwachten.

## Van schets naar scherm

[![Drie schetsen van het sessieverslag, de bestanden en het toesteloverzicht](three-screens.png)](three-screens.png)

De drie panelen in de goedgekeurde schets stellen afzonderlijke schermen voor. De stijlgids demonstreert één doorlopend bewerkbaar sessieveld, een afbeelding als bestandsminiatuur en onafhankelijke schakelaars voor microfoon en rekenkracht. De app beheert de inhoud, de bestanden en de verbonden toestellen.

## Koppen en logo

De eerste drie silhouetten zijn Flap met de hangtong, Tand met de overbeet en Loom met het kromme hoorntje. De tweede kop werd het [logo](../dist/logo.svg). Gebruik de versie uit het pakket voor nieuwe toepassingen.

- [Zeven aanvullende schetsen](../heads/seven-sketches.webp) en [de eerste tien koppen op één lijf](../heads/ten-heads.svg) verkennen het verschil tussen de silhouetten. De [pasproef voor de halzen](../heads/preview.html) is een los experiment.
- [Koppen 11 tot en met 20](../heads/11-20/koppen.webp) hebben ook [statische studies](../heads/11-20/). De twintig interactieve bronbestanden staan in [src/heads](../src/heads/).

## Bewegingsstudies

De studies van [luisteren](../motion/listening.gif) en [luisteren tijdens slaap](../motion/sleep-listening.gif) laten zien waarom het oor onafhankelijk van de ogen beweegt. De library houdt de pose vast zolang de toestand gelijk blijft.

De filmpjes voor [transcriptie](../motion/transcribing.gif), [denken](../motion/thinking.gif) en [stand-by](../motion/standby.gif) waren voorstellen. De publieke API kent twee toestandsvelden, `listening` en `computing`. De actuele beweging en de variant voor verminderde beweging staan in [src/motion.css](../src/motion.css).
