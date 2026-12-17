# Brevtråden i Termino – grunnlag for designgjennomgang

Åpne [den klikkbare skissen](brevtraaden-v4.html) lokalt fra grenen. Du kan også kjøre
`python3 -m http.server 8080 --bind 127.0.0.1` i rotmappen og åpne
[prototypen i nettleseren](http://127.0.0.1:8080/docs/design/prototyper/brevtraaden-v4.html).
Valgene øverst tilhører skissen. Bytt én innstilling om gangen med samme brev åpent.
Start med B, Fjord, dobbel ring og venstrestrek.

## Hva må leseren kunne gjøre?

Leseren skal finne riktig brev, se sammenhengen med de andre brevene og oppdage hva som
krever oppfølging. «Kravet og svaret» gir oversikten over partenes standpunkter. Brevet
gir ordlyden. Beløp, oppgjørsformer, begrunnelser og faste utdrag fra krav eller svar kan
gi et ufullstendig bilde av et sammensatt standpunkt og er derfor utelatt fra raden.
Søket viser et kort utdrag ved treff i teksten.

## Retningen vi ønsker å prøve

- **Datolinja** samler brevnummer, dato og relasjon. Henvisninger til brev i tråden kan
  åpnes direkte. Behold kilden til datoen når registreringsdato og sendedato avviker.
  Gjeldende brev har uthevet nummer og tekst om hva som gjelder.
- **Tittelen** identifiserer varselet uten punktnummer eller ekstra linje. I BF-37 gjelder
  brev 3 både regningsarbeid og justering av enhetspriser. Brev 2 beholder den generelle
  tittelen. Vurder regelen for sammensatte varsler opp mot #2500 før bygging.
- **Rytmen** bygger på en tynn forbindelsesstrek mellom avsenderne og 16 px luft over
  og under hver rad. Horisontale skiller mellom brev er fjernet. Unngå flere venstrerammer
  inne i en oppføring. Den mørke 3 px streken i venstre marg følger hele det åpne brevet.
- **Avsender og sammenfall** deler plass. TE er åpen, BH fylt og felles registrering
  halvfylt. Den ytre ringen er 2 px med 3 px luft rundt symbolet. Den erstatter haken
  til høyre på de oppføringene som viser virksom enighet. Kjernen avgjør hvilke brev det
  gjelder. Rekkefølge og naboskap alene sier ingenting om sammenfall. Relasjonen må også
  være forståelig i tekst. Enighet kan opphøre.
- **Fjord** markerer gjeldende brev, også ved avslag. Fargen er 20 % av profilens
  #498876 mot hvitt, avrundet til #DBE7E4. Skillet mot valgt flate #EFF6F2 er omtrent
  1,155:1. Den lyse varianten #EFF3F2 ligger under prosjektets grense på 1,15:1
  (#2912). Sammenlign med opprinnelig #D6E8DF. Behold dyp grønn til avsender og handling.
- **Handlinger** følger oppgaven. B beholder «Oppdater kravet», «Godta svaret» og
  «Oppdater påberopelse» ved brevet i tråden. Datolenken står i verktøylinjen ved det
  åpne brevet. Ingen egen boks gjentar opplysningen fra brevet. Akseptfrist og beskjed
  om manglende dato står synlig selv når et annet brev er åpent. «Rett datoen» for
  registrert korrespondanse finnes allerede i høyrepanelet. «Korriger datoen» og
  «Oppgi datoen» gjelder andre opplysninger og må beholde hver sine vilkår.

## Oppgaver for den som vurderer

1. **BF-52** – Åpne brev 5. Finn fristen og hvor du kan godta svaret i brev 4.
   Bytt fra B til C mens brev 5 står åpent. C samler handlingene ved det åpne brevet.
   Hva blir vanskeligere å oppdage? Kan den fylte knappen tolkes som en anbefaling om
   å oppdatere kravet? Vurder to likeverdige knapper.
2. **BF-37** – Finn brevet om regningsarbeid. Korriger så datoen for når forholdet
   ble kjent. Sammenlign B med A, som legger datolenken i tråden. Kan lenken ved
   sendetidspunktet misforstås som en endring av selve brevets dato? Prøv eventuelt
   «Korriger når forholdet ble kjent». Vurder om «Svar ikke registrert» trenger egen rad.
3. **Korrespondanse** – Åpne brev 4 og deretter brev 2. Forklar hvilke brev som hører
   sammen, hvem som har registrert referatet, og hvilken dato som ble rettet.
   Sammenlign ren ring, integrert hake og hake til høyre. Bytt mellom prikk og
   venstrestrek. Kan prikken forveksles med ulest? Søk etter «fundament» og følg
   henvisningen i innlegget. Vurder luft, treffutdrag og lesbarhet på lange rader.
4. **Utenfor skissen** – Prøv også flere samtidige sammenfall, brutt enighet,
   ulike datoer oppgitt av partene, stanset levering og lange titler i demoruta.
   Kontroller mørk modus, tastatur, skjermleser, fokus, kontraster og åpning i raden
   på smal skjerm før en eventuell innføring.

Gi gjerne innspill med forløp, brevnummer, hva du forsøkte å gjøre, hva som var uklart
og den minste endringen som ville hjulpet.

## Andre alternativer og avgrensning

Vi vurderte større hake, et eget segl, gul detalj, ramme rundt valgt rad og dobbel ring
som lesemarkør. De kan gi mer visuell vekt eller konkurrere med avsendersymbolene.
Skissen prioriterer den doble ringen til sammenfall. Tidligere forslag om mer
kravinnhold i tråden og eget kort med datotekst over brevet er lagt bort.

Brevtekstene og utgangspunktet for de sju radene i BF-37 og BF-52 er hentet fra
demoruta ved `93acff449`. Korrespondanse er et fiktivt eksempel med seks oppføringer.
Alle tilstander er statiske. Skjemaer stopper ved valg av handling. Skissen viser
bare utsnitt av saken, forenkler søk og brevoppsett og prøver ingen rettsvirkninger.
Dette er et designforslag til vurdering. Det endrer ingen vedtak eller produktkode.

Se [designsystemet](../../../.interface-design/system.md) under «Brevtråden, versjon 3»
og «Farge som betyr noe», [Terminos profilguide](../termino/Profilguide.pdf),
[forrige skisse](brevtraaden-registrert.html), [BF-49](../../domenetabell/brukerforlop/BF-49.md)
og [BF-50](../../domenetabell/brukerforlop/BF-50.md).
