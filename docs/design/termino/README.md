# Termino 1.1

Start med Profilguide.pdf. Skjermene i eksempler er designforslag med fiktive prosjektdata.

**Profilguiden og skjermene i eksempler viser 1.0.** I 1.1 (oppdragsgiver 18.12) står
grensesnittet og navnet i logoen i Geist, flisen og navnet har blekkfargen `#162925` i stedet
for grønt, og topplinja har ingen grønn kant. Den gule stolpen, illustrasjonene og fargene i
løsningen er som i 1.0. Filene i logo, ikon og profil følger 1.1.

- logo inneholder SVG med bokstavkonturer og gjennomsiktige PNG-filer.
- ikon inneholder det frittstående symbolet, PNG fra 16 til 512 px og ICO.
- illustrasjon/innlogging.png er originalen uten Munchmuseet.
- illustrasjon/banner.png er klart til bruk i 5:1. Bruk fjord.png med CSS-klassen termino-banner for responsivt utsnitt.
- profil inneholder fargeverdier i JSON og CSS. Bruk klassen termino på rotcontaineren og te-brev kun på brevet fra TE.

Bruk løsningens eksisterende skriftfiler og rettigheter. Geist gjelder grensesnittet, også data, beløp og datoer, med like brede sifre. Oslo Sans gjelder kun BHs brev og IBM Plex Sans kun TEs brev. Skriftfiler for installasjon følger ikke med.

Bruk tom alt-tekst på dekorative bilder og «Termino» som alternativ tekst for logoen når navnet ikke allerede står ved siden av.

## Kombinasjonsmerket i topplinjen

![Termino](logo/topplinje.svg)

| Flate | Symbol og navn | Lyst tema | Mørkt tema |
| --- | --- | --- | --- |
| Stor skjerm | 26 og 20 px | [111 × 26](logo/topplinje.svg) | [111 × 26](logo/topplinje-mork.svg) |
| Mobil | 24 og 18 px | [102 × 24](logo/topplinje-mobil.svg) | [102 × 24](logo/topplinje-mobil-mork.svg) |

Topplinjevariantene følger målene i `src/lib/components/toppen/Topplinje.svelte`. Navnet inngår i SVG-en. Bruk én hjemlenke med tilgjengelig navn «Termino». Behold bredden proporsjonal med høyden. Dagens kvadratiske mobilregel gjelder kun symbolet.

Ved bruk av levende tekst som i Solfar kan dere sette [symbolet](ikon/favicon.svg) foran Termino i Geist Bold med 8 px avstand. Skjul da symbolet for skjermlesere.

## Forhåndsvisning

[Profilguide](Profilguide.pdf) · [Innlogging](eksempler/Innlogging.png) · [Prosjektvelger](eksempler/Prosjektvelger.png)

![Banner til prosjektvelgeren](illustrasjon/banner.png)
