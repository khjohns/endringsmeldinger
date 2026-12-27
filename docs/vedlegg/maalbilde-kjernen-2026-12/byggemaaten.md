# Hvordan kjernen bygges om

> **Merknad 27.12.2026:** Byggemåten under er erstattet. Arbeidet bygges i faser på en egen gren, og de gamle testene, registrene og feilinnføringene rettes ikke i hver PR ([oppdragsgiver 26.12](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8100751584) og [27.12](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8113869190)). Reglene står i [orkestreringsskillen](../../../.claude/skills/orkestrering/SKILL.md#2-fordel-og-skriv-oppdragene), «Stort arbeid bygges i faser». Målingen gjelder fortsatt.

26.12.2026. TE er totalentreprenøren, BH er byggherren. Kjernen er målt på `0002b1c`, og radene er fra [registeret over særreglene](../../saerregler/README.md).

**Bestemt av oppdragsgiver 26.12** ([8090686451](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090686451)): **Dagens kode endres der den står, på `main`, ett helt forløp om gangen.** Det blir ingen ny mappe, ingen egen testbygging, ingen integrasjonsgren og ikke noe samlet bytte. Den første leveransen er en liten, ekte sak: TE oppretter, BH avslår forholdet, TE godtar, fra skjema til visning.

**Ett spor byttes om gangen** ([planen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8091221368), oppdragsgiver 26.12). Et spor byttes til det nye formatet i sitt steg, og de andre virker som i dag til steget sitt. Målingen bak står i [#3524](https://github.com/khjohns/endringsmeldinger/issues/3524).

Arbeidet deles etter forløp, og ikke etter hvor koden ligger. Lag for lag kan hvert steg bli grønt uten at en eneste sak virker.

## Slik endres koden på `main`

| Hva | Hvordan |
| --- | --- |
| **Sporene som ikke er byttet** | Virker som i dag til steget sitt |
| **Det nye formatet ikke kan ennå, i sporet som byttes** | Avvises med en tydelig melding og en egen kode. Skjemaet tilbyr det ikke |
| **En oversettelse mellom formatene** | Er midlertidig. Den har et issue med steget der den slettes |
| **Testene som strider mot de nye reglene** | Settes til side i en liste. Den gjelder bare sporet som byttes. Hver linje sier hvilken test det er, og hvilket steg som tar den tilbake, eller vedtaket som gjør at den faller. **Lista må være tom til slutt.** Ingen test settes til side for å få CI grønn |
| **CI** | Er grønn i hver PR. Det er bare én kjerne på `main`. Et felt har to former bare så lenge en oversettelse trengs |
| **Kjøringen** | Forløpet i hvert steg kjøres med `saksrute.ts` mot den vanlige løsningen og testbasen, med skjermbilder |
| **Feilinnføringene og `LESBART`** | Endres i den samme PR-en som modulen. Faller regelen, sier registeret hvorfor |
| **Registrene i dokumentasjonen** | `handlinger.toml`, `kjernehendelser.toml`, `relasjoner.toml` og `regler.json` følger hver PR |
| **Sammenligningen** | Resultatet sammenlignes med [grunnlaget fra steg 0](byggestegene.md), som er laget av `ed6dbfe55`. Hver forskjell har et vedtak |
| **Lagrede saker** | De lages på nytt når formatet endres. Testmiljøet får en ny base før den nye versjonen legges ut der, etter ja fra oppdragsgiver |

**Prisen:** Mens arbeidet pågår, har løsningen på `main` to formater, med oversettelser som må skrives og slettes igjen. I sporet som byttes, kan det mangle noe til et senere steg. Det er godtatt, for ingen bruker løsningen, og den har ingen reelle data. Dagens versjon kan fortsatt kjøres fra `ed6dbfe55`.

## Målingen

Typene for kravet, svaret og stillingen i saken ble byttet i en kopi, og typesjekken kjørt.

| | Slutter å kompilere |
| --- | --- |
| Moduler i kjernen | 65 av 101 |
| Testfiler i kjernen | 69 |
| Filer i visningen | 49, og 36 testfiler |
| Filer i serveren | 1, og 2 testfiler |

Det er et minstetall, for en regel kan være feil selv om den kompilerer. **For serveren sier tallet lite:** Arbeidet der er å kontrollere henvisninger til andre saker, og lagre nye hendelser og henvisninger. Etter 76 D trenger serveren ikke lenger låse de andre sakene når byggherren ber om dagene. Det gir ingen typefeil.

«Kopieres uendret» i tabellene betyr at modulen ikke endres, og «kopieres og endres» at den endres der den står.

<!-- sammendraget -->

| | Moduler | Linjer | Rader som er like | Rader som endres | Rader som faller |
| --- | --- | --- | --- | --- | --- |
| **Kopieres uendret** | 14 | 1 284 | 26 | 0 | 0 |
| **Kopieres og endres** | 68 | 29 865 | 648 | 378 | 224 |
| **Skrives på nytt** | 19 | 5 732 | 54 | 95 | 53 |
| **Til sammen** | 101 | 36 881 | 728 | 473 | 277 |

<!-- /sammendraget -->

- **En rad er talt i den første modulen den står i.** «Faller» i en modul som endres, er regler som slettes der.
- **89 % av reglene som er like, står i moduler som likevel må endres.** De må endres med omhu, og ikke skrives på nytt.
- **Bare 3 % av linjene står uendret,** og også de leses. `kommandoer/standpunkter.ts` hadde ingen rader og ingen typefeil, men lar BH svare på et varsel alene i tilfeller VS-U146 punkt 16 ikke tillater.

## Hva som er fasit

**Vedtaket gjelder til det er endret, men verken vedtaket eller modellen går automatisk foran** ([V37](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082)). Modellen er en uavhengig beskrivelse nummer to. Er kjernen og modellen uenige om et forløp, undersøkes avviket før PR-en merges:

1. Hvorfor ble vedtaket som det ble? Historikken står i vedtaksregisteret.
2. Viser modellen en enklere eller bedre løsning?

Er modellens løsning bedre, legges den fram for oppdragsgiver som en endring av vedtaket. Ellers rettes modellen eller kjernen. PR-en sier hva som ble valgt, og hvorfor. Moteksemplene fra kontrollene av modellen blir egne prøver mot vedtakene.

## En regel kan trenge flere prøver

Registeret sier i dag at en regel er bygget når testene i `bygget` finnes. En regel kan være riktig i kjernen og likevel mangle i serveren eller brevet.

**Den minste endringen er et valgfritt felt på raden:**

```toml
proeves = ["kjernen", "lagringen", "brevet", "visningen"]
bygget = { kjernen = ["…"], lagringen = ["…"], brevet = ["…"], visningen = ["…"] }
```

Står `proeves` der, er raden bygget når hvert av navnene har en test som finnes. Uten feltet virker registeret som i dag. Endringen er i `docs/verktoy/saerregler.py` og README, og hører til steg 0. Feltet settes på de fem eksemplene i [byggestegene](byggestegene.md#fem-regler-som-kan-gå-tapt) og på radene som er prøvd i flere lag i dag.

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
| `kommandoer/standpunkter.ts` | 105 | Kopieres og endres | 0 | 0 | 0 | 0 |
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
| `regler/vederlag.ts` | 831 | Kopieres og endres | 25 | 12 | 5 | 0 |
| `sakstyper/register.ts` | 45 | Kopieres og endres | 2 | 2 | 0 | 0 |
| `spor/forhold/format.ts` | 195 | Skrives på nytt | 2 | 3 | 0 | 8 |
| `spor/forhold/frysing.ts` | 160 | Kopieres og endres | 3 | 2 | 1 | 10 |
| `spor/forhold/kommando.ts` | 451 | Kopieres og endres | 13 | 8 | 9 | 6 |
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
| `spor/vederlag/frysing.ts` | 819 | Kopieres og endres | 21 | 12 | 3 | 56 |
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

- Hvor mye steg 1a trekker med seg, er ikke prøvd. Leseren, utledningen og skrivingen kjenner alle tre sporene.
- Typebyttet i målingen er grovt og ikke det ferdige formatet.
- Arbeidet i serveren og visningen er ikke målt, bare typefeilene.
