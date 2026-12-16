# Termino 1.0

Start med Profilguide.pdf. Skjermene i eksempler er designforslag med fiktive prosjektdata.

- logo inneholder SVG med bokstavkonturer og gjennomsiktige PNG-filer.
- ikon inneholder det frittstående symbolet, PNG fra 16 til 512 px og ICO.
- illustrasjon/innlogging.png er originalen uten Munchmuseet.
- illustrasjon/banner.png er klart til bruk i 5:1. Bruk fjord.png med CSS-klassen termino-banner for responsivt utsnitt.
- profil inneholder fargeverdier i JSON og CSS. Bruk klassen termino på rotcontaineren og te-brev kun på brevet fra TE.

Bruk løsningens eksisterende skriftfiler og rettigheter. Oslo Sans gjelder også data, beløp og datoer. IBM Plex Sans gjelder kun TEs brev. Skriftfiler for installasjon følger ikke med.

Bruk tom alt-tekst på dekorative bilder og «Termino» som alternativ tekst for logoen når navnet ikke allerede står ved siden av.

## Kombinasjonsmerket i topplinjen

![Termino](logo/topplinje.svg)

| Flate | Symbol og navn | Lyst tema | Mørkt tema |
| --- | --- | --- | --- |
| Stor skjerm | 26 og 20 px | [118 × 26](logo/topplinje.svg) | [118 × 26](logo/topplinje-mork.svg) |
| Mobil | 24 og 18 px | [108 × 24](logo/topplinje-mobil.svg) | [108 × 24](logo/topplinje-mobil-mork.svg) |

Topplinjevariantene følger målene i `src/lib/components/toppen/Topplinje.svelte`. Navnet inngår i SVG-en. Bruk én hjemlenke med tilgjengelig navn «Termino». Behold bredden proporsjonal med høyden. Dagens kvadratiske mobilregel gjelder kun symbolet.

Ved bruk av levende tekst som i Solfar kan dere sette [symbolet](ikon/favicon.svg) foran Termino i Oslo Sans Bold med 8 px avstand. Skjul da symbolet for skjermlesere.

## Forhåndsvisning

[Profilguide](Profilguide.pdf) · [Innlogging](eksempler/Innlogging.png) · [Prosjektvelger](eksempler/Prosjektvelger.png)

![Banner til prosjektvelgeren](illustrasjon/banner.png)
