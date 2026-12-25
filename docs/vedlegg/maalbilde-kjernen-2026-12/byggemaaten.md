# Hvordan den nye kjernen bygges

25.12.2026. En vurdering, ikke et vedtak. Kjernen er målt på `0002b1c`, radene er fra [lista over særreglene](https://github.com/khjohns/endringsmeldinger/blob/claude/saerregler-3498/docs/vedlegg/saerregler-kjernen-2026-12/README.md), og prøven er [prøven av kjernen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075340008).

**Anbefalingen: Bygg ved siden av, i en ny mappe, og flytt over én modul om gangen. Bytt samlet.** Det er en endring av å starte med en kopi av hele kjernen. En hel kopi virker bare til formatet endres. Da slutter 65 av de 101 modulene å kompilere samtidig, og kopien er like rød som dagens kjerne ville vært.

## Målingen

Jeg byttet typene for kravet, svaret og stillingen i saken i en kopi, og kjørte typesjekken.

| | Slutter å kompilere |
| --- | --- |
| Moduler i kjernen | 65 av 101 |
| Testfiler i kjernen | 69 |
| Filer i visningen | 49, og 36 testfiler |
| Filer i serveren | 1, og 2 testfiler |

Det er et minstetall, for en regel kan være feil selv om den kompilerer. Med radene i lista blir det slik:

<!-- sammendraget -->

| | Moduler | Linjer | Rader som er like | Rader som endres | Rader som faller |
| --- | --- | --- | --- | --- | --- |
| **Kopieres uendret** | 15 | 1 389 | 26 | 0 | 0 |
| **Kopieres og endres** | 67 | 29 760 | 652 | 374 | 224 |
| **Skrives på nytt** | 19 | 5 732 | 54 | 95 | 53 |
| **Til sammen** | 101 | 36 881 | 732 | 469 | 277 |

<!-- /sammendraget -->

- **En rad er talt i den første modulen den står i.** «Faller» i en modul som kopieres, er regler som slettes der.
- **89 % av reglene som er like, står i moduler som likevel må endres.** De må flyttes med omhu, og ikke skrives på nytt.
- **Bare 4 % av linjene kan kopieres uendret.** «Start med en kopi» betyr altså «endre nesten alt, med den gamle teksten foran seg».

## Måtene

| | A. Alt skrives på nytt | B. Hele kjernen kopieres først | **C. Modul for modul i en ny mappe (anbefalt)** | D. Dagens kjerne endres der den står | E. Som D, på en egen gren |
| --- | --- | --- | --- | --- | --- |
| **De 732 reglene i kjernen som er like** | Må skrives igjen. 294 av alle radene har ingen test som sier fra | Følger med | Følger med når modulen flyttes | Følger med | Følger med |
| **CI underveis** | Grønn | Kopien er rød fra formatet er byttet til alt er rettet | Grønn i hvert steg, for bare det som er flyttet, er der | `main` er rød, eller hver PR må ha begge formene. Prøven målte 653 røde tester for dokumentene og 45 filer for svaret | Rød i hele perioden. Nye feil vises ikke |
| **Hvor feilen vises** | Ved byttet | Ved byttet | I steget, mot modellen, lista og de samme forløpene | I hver PR | Ved flettingen |
| **Rettinger to steder** | Alle | Alle | Bare i moduler som er flyttet | Ingen | Git fletter, med konflikter |
| **Kan stoppes underveis** | Ja, men alt er bortkastet | Som A | Som A | Ja. Det som er gjort, virker | Som A |

**A faller** på de 732 reglene. **B faller** på målingen. **E faller** fordi ingen kan se om et steg er riktig når alt er rødt.

**C mot D er det egentlige valget.** I D får dere forbedringene etter hvert. Men formatet kan ikke byttes i deler uten å lagre begge formene i mellomtiden, og vedtakene om varslene, svaret og dokumentene henger sammen.

**Det sterkeste argumentet mot C:** Nesten alt må endres uansett, så gevinsten ved en egen mappe er bare grønn CI. Prisen er to kjerner i hele perioden, og ingen ser resultatet i den ekte saksruta før byttet. Vi anbefaler C likevel, fordi grønn CI er det som viser at en regel ikke er borte. For å dempe prisen vises den nye kjernen i demoruta fra steg 4.

## To kjerner side om side

Prøvd: Jeg kopierte `kjerne/` til `nykjerne/` og kjørte arkitekturtesten i kopien. 593 av 596 tester ble grønne uten endringer. De tre røde har mappenavnet i den forventede teksten. Kjernen har ingen importer gjennom `#kjerne`, så kopien leser aldri den gamle.

| Hva | Hvordan |
| --- | --- |
| **Mappa** | `nykjerne/`, med samme mapper som i dag. Den har ikke en modul før den er flyttet. Verken `kjerne/` eller `nykjerne/` importerer den andre |
| **Importene** | `#nykjerne/*` ved siden av `#kjerne/*` i `package.json`. Bare demoruta og testene leser den nye før byttet |
| **Flyttingen** | To commits i hver PR: først kopien uten endringer, så endringene. Da viser reviewet hva som er endret, også når modulen er lang |
| **Arkitekturtesten og `LESBART`** | Følger med i `nykjerne/tester/`. Radene i `LESBART` flyttes med modulen som leser feltet. De 6 400 linjene kopieres ikke samlet |
| **Feilinnføringene** | En feilinnføring flyttes med modulen den endrer. Faller regelen, sier lista hvorfor. En telling i CI viser hvor mange av de 1 254 som gjenstår |
| **CI** | `nykjerne/` legges til i typesjekken, `vite.config.ts`, `eslint.config.js`, feilinnføringene og de seks skriptene i `docs/verktoy/` som leser kjernen |
| **Versjonene** | Regelversjonsvakten gjelder `kjerne/` til byttet. Da økes begge versjonene én gang |
| **De faste journalene** | `nykjerne/` får sitt eget sett, laget av de samme handlingene |
| **Vakten for flyttede moduler** | En fil i `nykjerne/` sier for hver av de 101 modulene om den står for tur, er flyttet eller faller. Endres en modul i `kjerne/` som er flyttet, må PR-en også endre den nye, eller si hvorfor ikke. De 15 som er uendret, må være like i begge |
| **Rettinger** | Kjernen har fått om lag tre PR-er per dag de siste to dagene. Fra steg 1 rettes `kjerne/` bare når demoen eller en prøve stopper. Resten tas i steget som flytter modulen |
| **Byttet** | `kjerne/` slettes, `nykjerne/` får navnet, og `#nykjerne` blir `#kjerne` i visningen og serveren, i én PR |

## Modulene

«Typefeil» er fra målingen. Tabellen lages av `python3 proeven/moduler.py --skriv`. Skillet mellom «endres» og «skrives på nytt» er min vurdering: På nytt skrives formatet og det som er bygget rundt en regel som faller, som at innsigelsen følger varselet, eller at et dokument virker.

<!-- modulene -->

| Modulen | Linjer | Hvordan | Like | Endres | Faller | Typefeil |
| --- | --- | --- | --- | --- | --- | --- |
| `format/blanketten.ts` | 380 | Kopieres og endres | 10 | 1 | 0 | 3 |
| `format/brevet.ts` | 152 | Kopieres og endres | 3 | 2 | 0 | 1 |
| `format/format.ts` | 865 | Skrives på nytt | 16 | 26 | 4 | 2 |
| `format/koder.ts` | 72 | Kopieres og endres | 0 | 2 | 0 | 0 |
| `format/leser.ts` | 1201 | Kopieres og endres | 41 | 24 | 14 | 48 |
| `format/skjema.ts` | 259 | Kopieres uendret | 7 | 0 | 0 | 0 |
| `format/tegnsett.ts` | 159 | Kopieres uendret | 0 | 0 | 0 | 0 |
| `frosset/blankett.ts` | 319 | Kopieres og endres | 7 | 3 | 0 | 4 |
| `frosset/blankettdeler.ts` | 411 | Kopieres og endres | 1 | 4 | 0 | 7 |
| `frosset/brevdeler.ts` | 495 | Kopieres og endres | 8 | 6 | 3 | 30 |
| `frosset/brevhode.ts` | 170 | Kopieres og endres | 3 | 1 | 1 | 0 |
| `frosset/brevtekst.ts` | 956 | Kopieres og endres | 25 | 11 | 3 | 55 |
| `frosset/brevtittel.ts` | 234 | Kopieres og endres | 5 | 4 | 1 | 13 |
| `frosset/byggeklosser.ts` | 403 | Kopieres og endres | 9 | 3 | 1 | 16 |
| `frosset/frysing.ts` | 124 | Kopieres og endres | 2 | 2 | 1 | 1 |
| `frosset/linje.ts` | 138 | Kopieres og endres | 2 | 0 | 1 | 7 |
| `frosset/oppgjoerstekst.ts` | 117 | Kopieres uendret | 5 | 0 | 0 | 0 |
| `frosset/ordlyd.ts` | 612 | Kopieres og endres | 8 | 1 | 1 | 0 |
| `frosset/standpunkt.ts` | 253 | Skrives på nytt | 2 | 5 | 2 | 10 |
| `frosset/tekst.ts` | 167 | Kopieres og endres | 4 | 1 | 0 | 0 |
| `frosset/utregning.ts` | 118 | Kopieres og endres | 2 | 1 | 0 | 0 |
| `innganger/blankett.ts` | 13 | Kopieres uendret | 0 | 0 | 0 | 0 |
| `innganger/endringsordre.ts` | 21 | Kopieres uendret | 0 | 0 | 0 | 0 |
| `kommandoer/avvisning.ts` | 102 | Kopieres og endres | 1 | 0 | 1 | 2 |
| `kommandoer/bestridelse.ts` | 468 | Kopieres og endres | 21 | 6 | 2 | 3 |
| `kommandoer/endringsordre.ts` | 474 | Kopieres og endres | 16 | 4 | 0 | 0 |
| `kommandoer/forutsetninger.ts` | 384 | Kopieres og endres | 18 | 14 | 11 | 8 |
| `kommandoer/handlinger.ts` | 343 | Kopieres og endres | 9 | 7 | 9 | 28 |
| `kommandoer/henvisning.ts` | 57 | Kopieres og endres | 0 | 1 | 0 | 0 |
| `kommandoer/kommando.ts` | 1005 | Kopieres og endres | 19 | 9 | 14 | 0 |
| `kommandoer/lag.ts` | 258 | Kopieres og endres | 0 | 2 | 2 | 0 |
| `kommandoer/nyttelast.ts` | 1086 | Kopieres og endres | 44 | 14 | 27 | 37 |
| `kommandoer/opprettelse.ts` | 74 | Kopieres og endres | 2 | 1 | 0 | 0 |
| `kommandoer/poster.ts` | 486 | Kopieres og endres | 26 | 3 | 0 | 0 |
| `kommandoer/rettingen.ts` | 66 | Skrives på nytt | 0 | 2 | 0 | 2 |
| `kommandoer/skriving.ts` | 1505 | Kopieres og endres | 43 | 22 | 16 | 28 |
| `kommandoer/standpunkter.ts` | 105 | Kopieres uendret | 0 | 0 | 0 | 0 |
| `kommandoer/utkastlag.ts` | 185 | Kopieres og endres | 2 | 4 | 3 | 5 |
| `kommandoer/vedlegg.ts` | 101 | Kopieres og endres | 1 | 1 | 7 | 4 |
| `regler/akseptfrist.ts` | 43 | Kopieres og endres | 3 | 1 | 0 | 0 |
| `regler/beloep.ts` | 73 | Kopieres uendret | 2 | 0 | 0 | 0 |
| `regler/feil.ts` | 13 | Kopieres uendret | 0 | 0 | 0 | 0 |
| `regler/forhold.ts` | 98 | Kopieres og endres | 5 | 2 | 1 | 0 |
| `regler/frist.ts` | 170 | Kopieres og endres | 6 | 3 | 3 | 0 |
| `regler/hverdager.ts` | 100 | Kopieres uendret | 3 | 0 | 0 | 0 |
| `regler/regelsett.ts` | 38 | Kopieres uendret | 1 | 0 | 0 | 0 |
| `regler/svarkontroll.ts` | 91 | Kopieres og endres | 3 | 1 | 2 | 0 |
| `regler/typer.ts` | 46 | Kopieres uendret | 1 | 0 | 0 | 0 |
| `regler/vederlag.ts` | 831 | Kopieres og endres | 27 | 10 | 5 | 0 |
| `sakstyper/register.ts` | 45 | Kopieres og endres | 2 | 2 | 0 | 0 |
| `spor/forhold/format.ts` | 195 | Skrives på nytt | 2 | 3 | 0 | 8 |
| `spor/forhold/frysing.ts` | 160 | Kopieres og endres | 3 | 2 | 1 | 10 |
| `spor/forhold/kommando.ts` | 451 | Kopieres og endres | 14 | 7 | 9 | 6 |
| `spor/forhold/ordlyd.ts` | 219 | Kopieres uendret | 1 | 0 | 0 | 0 |
| `spor/forhold/tekst.ts` | 636 | Kopieres og endres | 8 | 7 | 2 | 18 |
| `spor/forhold/utledning.ts` | 285 | Kopieres og endres | 8 | 4 | 6 | 21 |
| `spor/forhold/visning.ts` | 63 | Kopieres og endres | 3 | 0 | 0 | 9 |
| `spor/frist/format.ts` | 487 | Skrives på nytt | 6 | 5 | 2 | 53 |
| `spor/frist/frysing.ts` | 466 | Kopieres og endres | 8 | 3 | 3 | 18 |
| `spor/frist/kommando.ts` | 698 | Kopieres og endres | 11 | 4 | 6 | 18 |
| `spor/frist/ordlyd.ts` | 204 | Kopieres og endres | 1 | 1 | 0 | 0 |
| `spor/frist/tekst.ts` | 797 | Kopieres og endres | 10 | 5 | 2 | 39 |
| `spor/frist/utledning.ts` | 458 | Kopieres og endres | 14 | 8 | 6 | 23 |
| `spor/frist/visning.ts` | 397 | Kopieres og endres | 5 | 6 | 1 | 13 |
| `spor/poster/format.ts` | 57 | Kopieres og endres | 0 | 1 | 0 | 0 |
| `spor/poster/kommando.ts` | 72 | Kopieres uendret | 0 | 0 | 0 | 0 |
| `spor/poster/utledning.ts` | 146 | Kopieres og endres | 5 | 1 | 1 | 0 |
| `spor/vederlag/format.ts` | 965 | Skrives på nytt | 11 | 7 | 0 | 101 |
| `spor/vederlag/frysing.ts` | 819 | Kopieres og endres | 22 | 11 | 3 | 56 |
| `spor/vederlag/kommando.ts` | 2007 | Kopieres og endres | 23 | 25 | 10 | 90 |
| `spor/vederlag/ordlyd.ts` | 416 | Kopieres og endres | 4 | 3 | 0 | 3 |
| `spor/vederlag/tekst.ts` | 1582 | Kopieres og endres | 30 | 17 | 7 | 116 |
| `spor/vederlag/utledning.ts` | 663 | Kopieres og endres | 10 | 13 | 8 | 50 |
| `spor/vederlag/visning.ts` | 301 | Kopieres og endres | 9 | 3 | 2 | 21 |
| `typer.ts` | 1061 | Kopieres og endres | 0 | 2 | 0 | 1 |
| `utledning/aksepten.ts` | 65 | Skrives på nytt | 2 | 2 | 0 | 7 |
| `utledning/bestridelsen.ts` | 110 | Kopieres og endres | 1 | 5 | 1 | 9 |
| `utledning/bortfallet.ts` | 301 | Skrives på nytt | 1 | 6 | 7 | 34 |
| `utledning/buffer.ts` | 128 | Kopieres uendret | 5 | 0 | 0 | 0 |
| `utledning/dagene.ts` | 57 | Skrives på nytt | 0 | 1 | 1 | 5 |
| `utledning/endringsordre.ts` | 146 | Kopieres og endres | 2 | 4 | 0 | 2 |
| `utledning/gjeldende.ts` | 273 | Skrives på nytt | 1 | 3 | 5 | 7 |
| `utledning/godtattavslag.ts` | 119 | Skrives på nytt | 2 | 2 | 0 | 3 |
| `utledning/innsigelser.ts` | 554 | Skrives på nytt | 0 | 10 | 11 | 25 |
| `utledning/kjedene.ts` | 279 | Kopieres og endres | 5 | 1 | 0 | 1 |
| `utledning/kontroller.ts` | 433 | Kopieres og endres | 9 | 12 | 7 | 72 |
| `utledning/oppgjoeret.ts` | 243 | Kopieres og endres | 8 | 3 | 0 | 0 |
| `utledning/predikater.ts` | 181 | Kopieres og endres | 13 | 4 | 3 | 10 |
| `utledning/rapport.ts` | 525 | Kopieres og endres | 8 | 2 | 1 | 6 |
| `utledning/registreringen.ts` | 421 | Skrives på nytt | 4 | 10 | 9 | 29 |
| `utledning/rettingen.ts` | 79 | Skrives på nytt | 1 | 1 | 1 | 1 |
| `utledning/slikdensto.ts` | 44 | Skrives på nytt | 0 | 0 | 1 | 11 |
| `utledning/slikdenvises.ts` | 67 | Kopieres og endres | 1 | 1 | 0 | 18 |
| `utledning/telling.ts` | 496 | Kopieres og endres | 19 | 6 | 0 | 1 |
| `utledning/typer.ts` | 449 | Skrives på nytt | 0 | 0 | 0 | 2 |
| `utledning/utfylling.ts` | 286 | Skrives på nytt | 6 | 8 | 1 | 32 |
| `utledning/utled.ts` | 661 | Kopieres og endres | 9 | 10 | 8 | 49 |
| `utledning/varselsdatoene.ts` | 88 | Skrives på nytt | 0 | 1 | 1 | 3 |
| `utledning/varslene.ts` | 165 | Skrives på nytt | 0 | 3 | 8 | 13 |
| `utledning/visning.ts` | 1194 | Kopieres og endres | 11 | 30 | 8 | 76 |
| `versjon.ts` | 26 | Kopieres uendret | 1 | 0 | 0 | 0 |

<!-- /modulene -->

## Ikke kontrollert

- C er ikke prøvd med en ekte flytting. Prøven av kjernen skrev alt på nytt, for en del av reglene.
- Typebyttet i målingen er grovt og ikke det ferdige formatet.
- Størrelsen på arbeidet i visningen er bare målt i typefeil.
