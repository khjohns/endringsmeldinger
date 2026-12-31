# Prøvene i kjernen for #3661

> **31.12.2026 · [VS-U180](../../plans/vedtak.md#vs-u180)** erstatter avkryssingen med vanlig tekst i begrunnelsen. Oversikten nedenfor dokumenterer den tidligere kandidaten. Se [endringene etter vedtaket](proever.md#vs-u180).

[Oversikt, vedtak og telling](proever.md) · [Visning og server](visningsproever.md)

Hver fil har lenke til før- og etterversjonen. Linjene gjelder starten på prøveuttrykket i disse versjonene. Navnene er hentet fra koden. En gammel vedtakshenvisning i et prøvenavn beskriver hva prøven vernet da.

Filene ligger under `kjerne/tester/`. VS-U178 gjelder endringene av tidligere innsigelser. For 34.4 gjelder også VS-U179. MM-U50 verner det sendte brevet og MM-U60 punkt 7 skiller mellom meddelte svar og interne valg. HF-U36 punkt 5 gjelder henvisningen til brevet som rettes. Andre grunner står ved filene.

## Prøvefilene

### `barevarselet.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/barevarselet.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/barevarselet.test.ts)

Eget svar etter 33.4, revisjon og senere krav. Et nytt standpunkt uttrykkes uten påstand om oppgivelse og uten automatisk kilde.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Omdøpt | 104 · VS-U110, kontrollsak: «i tide» som gir opp påberopelsen før, kan sendes | 99 · et svar uten innsigelse kan sendes etter et med innsigelse (VS-U178) |
| Endret | 118 · et nytt svar bare på varselet erstatter det forrige og gir opp innsigelsen uttrykkelig (VS-U146 punkt 16) | 113 · et nytt svar bare på varselet erstatter det forrige og meddeler ingen innsigelse (VS-U178) |
| Endret | 166 · svaret på kravet viser til innsigelsen i svaret på varselet og gjentar den (VS-U146 punkt 13) | 159 · svaret på kravet gjentar innsigelsen uten automatisk henvisning (VS-U178) |

### `blankettforhold.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/blankettforhold.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/blankettforhold.test.ts)

Brevet identifiserer det forrige svaret ved revisjon (HF-U36 punkt 5). Gjengivelse av et tidligere standpunkt krever valg. Det tomme grunnlaget har egne lister for tidligere svar, henvisninger og vederlagsvarsler. Sammendraget beholder én kolonne for totalentreprenøren og én overskrift for forholdet (BL-25).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 269 · et nytt svar viser til det forrige, og gir opp innsigelsen med det første brevet som kilde (LV-U73, #3168) | 269 · et nytt svar viser til det forrige uten å vise automatisk til innsigelsen (VS-U178, #3168) |
| Endret | 690 · har sammendraget med bare totalentreprenørens kolonne, og «Forholdet» én gang | 686 · Samme navn |

### `blankettfrist.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/blankettfrist.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/blankettfrist.test.ts)

Blanketten bevarer revisjonskilden og vilkårene for dager. Nytt standpunkt etter 33.4 og 33.6.1 meddeles uten første dato og uten frafallstekst.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 452 · en innsigelse byggherren gir opp, står uten forutsetning med brevet den sto i (LV-U107, BL-20) | 452 · nytt svar uten innsigelse står uten forutsetning med henvisning til forrige svar (LV-U107, BL-20, VS-U178) |
| Endret | 509 · et nytt svar på samme krav viser til svaret innsigelsen etter punkt 33.6.1 først sto i, når den gjentas og når den gis opp, og et svar på en ny kravversjon gjør det ikke (VS-U96 punkt 6, 9 og 10, VS-U108, #3207) | 507 · punkt 33.6.1 ved flere revisjoner og en ny kravversjon gir ingen automatisk henvisning (VS-U178, #3207) |
| Endret | 649 · gir byggherren opp innsigelsen etter å ha avslått forholdet, står det uten forutsetning (LV-U107) | 647 · Samme navn |

### `blankettvederlag.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/blankettvederlag.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/blankettvederlag.test.ts)

Sammendraget må også vise et uttrykkelig svar uten innsigelse i et eget svar etter 34.3.3. Etter 34.4 prøves hele setningen både ved endret og uendret grunn, uten valgt henvisning (VS-U178 og VS-U179).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 420 · sammendraget har standpunktet til hvert varsel og det justeringen forutsetter (BL-1, LV-U107) | 420 · Samme navn |
| Endret | 528 · gikk innsigelsen først ut på «%s» og nå på «%s», sier brevet hva den gikk ut på (VS-U146 punkt 13) | 528 · etter «%s» og nå «%s» står bare nåværende standpunkt i brevet uten valgt henvisning (VS-U179) |

### `bortfallet.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/bortfallet.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/bortfallet.test.ts)

Trekk og bortfall fjerner gjeldende krav når vilkårene er oppfylt. Tidligere brev beholder opprinnelig varsel og post når saken endres.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 342 · innsigelsen mot varselet etter punkt 33.4 står når bare fristkravet er trukket (VS-U96 punkt 6 og 7) | 342 · Samme navn |
| Omdøpt | 416 · IV-31, punkt %s: den står når posten viser til det samme varselet, også i en ny versjon | 424 · IV-31, punkt %s: historikken bevares når posten viser til det samme varselet, også i en ny versjon |
| Endret | 431 · IV-32, SL-49, punkt %s: den står ikke når kravet selv er varselet | 439 · IV-32, SL-49, punkt %s: det opprinnelige svaret bevares når kravet selv er varselet |
| Endret | 440 · SL-49: den står ikke når posten viser til et annet varsel | 451 · SL-49: det opprinnelige svaret bevares når posten viser til et annet varsel |

### `brevtekst.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/brevtekst.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/brevtekst.test.ts)

Felles oppsett for «vedleggene står i teksten (A4)» har tomme lister for tidligere svar, henvisninger og vederlagsvarsler. Kravene til tekst og vedlegg er uendret.

### `deresref.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/deresref.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/deresref.test.ts)

Felles oppsett `SAKEN` har de tre tomme listene. Brevmerking og feltet «Deres ref.» prøves som før.

### `fasitenmedtovarsler.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/fasitenmedtovarsler.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/fasitenmedtovarsler.test.ts)

Fasiten tar utgangspunkt i de sendte svarene. Bytte mellom to varsler kan ikke flytte et tidligere svar til et annet brev.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 49 · kjernen viser innsigelsen mot det ene varselet | 49 · Samme navn |
| Endret | 63 · fasiten gir det samme med uttalelsene i rekkefølgen %s, %s | 62 · Samme navn |

### `flereforesporsler.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/flereforesporsler.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/flereforesporsler.test.ts)

Valgte forespørsler og dagtall vernes fortsatt. Ingen automatisk henvisning til innsigelsen i tidligere brev.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 54 · innsigelsen mot svaret om %s gjentas etter en ny kravversjon | 54 · Samme navn |

### `foerstGitt.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/foerstGitt.test.ts)

Den lagrede første datoen og avvisning ved brudd på kronologien for frafall er utgått. Tilsvarende leserkontroll gjelder nå valgt brev og punkt. Der bare første dato ble kontrollert er prøven slettet. Bevarte kontrollpar er oppgitt per rad.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Slettet | 73 · 32.2 samlet beholder 6. oktober bare for B (#3631, VS-U166) | Ulike første datoer ved 32.2 utgår. Svar om A og B bevares i omlegging3631 og innsigelsenmotvarselet. |
| Erstattet | 81 · 34.1.2 samlet skiller eget varsel fra kravet som varsler om noe nytt (VS-U164) | `svarhenvisninger.test.ts` · 136 · 34.1.2 samlet skiller eget varsel fra kravet som varsler om noe nytt (VS-U164) |
| Erstattet | 93 · 34.1.3 frafall gjelder bare den ene posten på samme varsel | `svarhenvisninger.test.ts` · 151 · 34.1.3 begge poster beholder sine egne standpunkter til samme varsel |
| Erstattet | 104 · 34.3.3 avgrensning frafaller bare innsigelsen mot B | `svarhenvisninger.test.ts` · 170 · 34.3.3 et svar om bare A beholdes mellom to svar om A og B |
| Erstattet | 116 · %s før svar uten innsigelse beholder sendt dato ved gjentakelse | `svarhenvisninger.test.ts` · 183 · %s før svar uten innsigelse beholder sendt dato ved gjentakelse |
| Erstattet | 178 · TK-57: ved bytte fra A til B og C viser utkastet og brevet frafallet mot C (VS-U146 punkt 12 og 16) | `svarhenvisninger.test.ts` · 233 · TK-57: ved bytte fra A til B og C samsvarer utkast og brev uten innsigelse (VS-U179) |
| Slettet | 212 · TK-57: innsigelsen først gitt i eget svar på A og gjentatt for P1 omtales ved bytte til B (VS-U146 punkt 13) | Automatisk omtale av A etter bytte til B utgår. Bytte prøves under TK-57 og IM-76. |
| Slettet | 231 · TK-57: innsigelsen fra eget svar som er gjentatt for P1, kan avgrenses mot P2 (VS-U146 punkt 12 og 13) | Ingen beregnet videreføring til P2. Ulikt omfang for P1 og P2 prøves i innsigelsesavgrensningen. |
| Slettet | 254 · TK-57: P2 avgrenser A og frafaller C med %s varslet først (VS-U146 punkt 12 og 16) | Frafall og første varsel etter rekkefølge utgår. Avgrensning til ett av to varsler prøves i innsigelsesavgrensningen. |
| Slettet | 305 · TK-54: P2 omtaler A fra første kravsvar for P1 etter bytte til B (VS-U146 punkt 13) | Overføring av P1s første kilde til P2 utgår. Separat historikk i innsigelsesregelen for P2 som bytter til B. |
| Slettet | 339 · TK-57: etter bytte tilbake gir byggherren opp en ny innsigelse fra eget varselsvar for P1 (VS-U146 punkt 12 og 16) | Ny første innsigelse etter bytte tilbake utgår. Historikk etter bytte tilbake prøves i trekkogsend. |
| Slettet | 376 · 34.4 beholder første dato per varsel ved retting, bytte tilbake og nytt krav | Første dato etter 34.4 utgår. Bytte og retting vernes i varselbyttev6 og varselendringen. |
| Slettet | 399 · 34.1.3 svar på varselet før kravet følger med, men ikke etter frafall | Sletting ved påstått frafall utgår. Svar på 34.1.3 ved trekk prøves i trekkogsend. |
| Slettet | 420 · 32.2 beholder A separat når ny påberopelse selv er varsel B (#3462 JA C punkt 3) | Beregnet første dato på A utgår. 32.2 med flere varsler prøves i innsigelsenmotvarselet. |
| Slettet | 438 · 34.1.2 samlet har egen historikk per kravpost etter delvis frafall (VS-U165) | Delvis frafall beregnes ikke. Identitet og unntak for P2 prøves i nyStillingTilVarslene. |
| Slettet | 463 · %s har to første datoer på samme post, også ved gjentakelse | To første datoer på samme post utgår. 34.3.3 med A og B prøves i svarhenvisninger. |
| Erstattet | 491 · %s skiller grunnlaget i kravet fra innsigelse mot selve varselet (VS-U146 punkt 16, VS-U167) | `svarhenvisninger.test.ts` · 265 · %s skiller grunnlaget i kravet fra innsigelse mot selve varselet (VS-U146 punkt 16, VS-U167) |
| Erstattet | 555 · 32.2 uten varsel gjentas uten å få en oppdiktet varsel-ID (VS-U167) | `svarhenvisninger.test.ts` · 325 · 32.2 uten varsel gjentas uten å få en oppdiktet varsel-ID (VS-U167) |
| Erstattet | 568 · JA C punkt 3 (#3462) gir B 10. oktober og A 6. oktober, utpekt %s | `svarhenvisninger.test.ts` · 337 · JA C punkt 3 (#3462) gir B 10. oktober og A 6. oktober, utpekt %s |
| Erstattet | 627 · 34.1.2 samles fra siste svar også når en post er trukket, i tide %s (VS-U146 punkt 12, VS-U164–165) | `svarhenvisninger.test.ts` · 390 · 34.1.2 samles fra siste svar også når en post er trukket, i tide %s (VS-U146 punkt 12, VS-U164–165) |
| Slettet | 651 · 34.3.3 med to varsler holder første dato i %s for A adskilt fra B (#3462 JA C punkt 3) | Beregnet første dato per varsel utgår. Flere varsler og svar prøves i svarhenvisninger og innsigelsesdatoene. |
| Slettet | 693 · 34.1.2 med to krav som selv er varsler skiller A og B (#3462 JA C punkt 3) | Første dato for hvert krav utgår. Kravet som nytt varsel prøves i svarhenvisninger og varsel3412. |
| Slettet | 717 · 34.1.3 samlet tekst krever samme kilder og avgrensning per post (%s, VS-U146 nr. 13 og 15) | Felles tekst ut fra like første datoer utgår. Forskjellige standpunkter og avgrensning til ett varsel prøves i innsigelseskilder og innsigelsesavgrensningen. |
| Slettet | 776 · 32.2 uten varsel avviser kilden fra før frafall ved %s (#3634, VS-U146 nr. 13, VS-U167) | Forbud mot eldre kilde etter frafall utgår. Svarhenvisninger prøver valgfri tidligere kilde, innlegg, feil punkt og tidspunkt. |
| Erstattet | 842 · 34.1.2 frafall på B etter trekk, tidligere varsel A %s (#3634, VS-U146 nr. 12 og 16, VS-U164) | `svarhenvisninger.test.ts` · 424 · 34.1.2 nytt svar om B etter trekk, tidligere varsel A %s (#3634, VS-U146 nr. 12 og 16, VS-U164) |
| Erstattet | 879 · 34.1.2 innsigelse bare mot A gir ikke grunnlag for frafall mot B etter trekk (#3634, VS-U146 nr. 16) | `svarhenvisninger.test.ts` · 450 · 34.1.2 etter innsigelse mot A meddeles også standpunkt uten innsigelse mot B (VS-U178) |
| Erstattet | 894 · %s avviser eldre %s etter ny innsigelse, ny kilde tilgjengelig %s (VS-U146 nr. 13) | `svarhenvisninger.test.ts` · 468 · %s tillater eldre %s også etter nytt svar, ny kilde tilgjengelig %s (VS-U178) |
| Erstattet | 995 · 34.1.2 samlet innsigelse etter trekk, %s, frafall på %s (VS-U146 nr. 12 og 16, VS-U164, VS-U167) | `svarhenvisninger.test.ts` · 544 · 34.1.2 samlet innsigelse etter trekk, %s, nytt svar om %s (VS-U146 nr. 12 og 16, VS-U164, VS-U167) |
| Erstattet | 1061 · 34.1.2 eget frafall viser til den første innsigelsen på varselet (VS-U146 nr. 12 og 16) | `svarhenvisninger.test.ts` · 593 · 34.1.2 nytt svar på varselet uten innsigelse meddeles (VS-U178) |
| Slettet | 1073 · 34.1.2 ett frafall på B for to poster, fra %s til %s beholder første dato og innhold (VS-U146 nr. 12–13 og 16, VS-U164) | Antallet beregnede frafall utgår. Felles varsel for to poster prøves i nyStillingTilVarslene og svarhenvisninger. |

### `foresporselen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/foresporselen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/foresporselen.test.ts)

Nytt eller gjentatt standpunkt om 33.4 og 33.6.2 følger hvert brev. Forespørselen har fortsatt egne regler.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 189 · brevet med svaret på det nye kravet viser til brevet innsigelsen først sto i | 186 · nytt krav og gjentatt innsigelse etter 33.6.2 gir ingen automatisk henvisning |
| Endret | 199 · byggherren kan gi opp innsigelsen, og brevet viser til brevet den sto i | 196 · brev med nytt standpunkt etter 33.6.2 viser ikke automatisk til tidligere svar |
| Endret | 792 · VS-U88 punkt 9, LV-U4 punkt 5: svaret på en senere kravversjon gjentar påberopelsen etter § 33.6.2 og § 33.4 med brevet den står i, eller gir den opp | 791 · VS-U178: senere svar meddeler gjentatt innsigelse eller nytt standpunkt etter § 33.6.2 og § 33.4 |

### `foresporselskilder.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/foresporselskilder.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/foresporselskilder.test.ts)

Forespørselens identitet og dato, uforanderlige tidligere svar og kontroll av forfalsket kilde ved lesing. Ingen automatisk henvisning ved revisjon.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 81 · RS-44: en innsigelse mot manglende svar kan gjentas og gis opp i en revisjon | 81 · RS-44: en innsigelse mot manglende svar kan gjentas og etterfølges av svar uten innsigelse |
| Endret | 228 · en innsigelse mot en e-post står ved ny kravversjon med %s | 233 · Samme navn |
| Endret | 268 · samme svar på begge forespørsler gir ikke samme innsigelse ved bytte av utvalg | 271 · Samme navn |
| Endret | 291 · retting alene flytter ikke innsigelsen eller endrer den tidligere e-posten i et nytt svar | 295 · Samme navn |
| Endret | 330 · et felles standpunkt viser til det første brevet for hver forespørsel | 334 · et felles standpunkt viser ikke automatisk til tidligere svar på forespørslene |

### `foresporsleroginnsigelser.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/foresporsleroginnsigelser.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/foresporsleroginnsigelser.test.ts)

Brevet identifiserer forespørslene, også når to er valgt i motsatt rekkefølge. Ved gjentatt innsigelse nevnes forespørselen i brev 2 av 3. oktober. Brev 4 av 5. oktober er ikke valgt og skal utelates. Etter innsigelse mot én forespørsel krever også den andre et nytt standpunkt. Fristvirkningen på 0 eller 20 dager og de sendte brevene kontrolleres fortsatt.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 73 · en innsigelse mot det første svaret kan gjentas når et nytt krav svarer på en annen forespørsel | 73 · Samme navn |
| Endret | 84 · innsigelsen mot første forespørsel er ikke en innsigelse mot den andre, uttrykkelig valg = %s | 85 · Samme navn |
| Endret | 104 · to innsigelser med hver sin første dato gjentas i svaret på tredje kravversjon, motsatt rekkefølge = %s | 106 · begge forespørslene vises uten automatisk henvisning til innsigelsene, motsatt rekkefølge = %s |
| Endret | 211 · kravsvaret omtaler 33.6.2 når BH gjør innsigelsen gjeldende og når BH gir den opp | 209 · kravsvaret omtaler 33.6.2 når BH gjør innsigelsen gjeldende og når BH deretter ikke har noen innsigelse |
| Endret | 264 · skiller et valgt svar fra et krav uten uttrykkelig kobling, omvendt rekkefølge %s | 262 · Samme navn |

### `forholdskilden.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/forholdskilden.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/forholdskilden.test.ts)

32.2 krever nytt standpunkt også uten pålegg når byggherren har hatt innsigelse. Kontroll uten innsigelse, tidligere brev og sammenfall er beholdt.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 87 · brevet som gir opp innsigelsen viser til riktig svar ved %s (VS-U146 nr. 12, VS-U167, LV-U73) | 87 · brev med nytt standpunkt ved %s (VS-U178, VS-U167, LV-U73) |

### `frafalletetterendring.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/frafalletetterendring.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/frafalletetterendring.test.ts)

Bytte av varsel, endret krav og delvis protest avgjør hva svaret gjelder. Hvert brev beholder begrunnelsen, beløpene og postene. Ingen automatisk beregning av frafall.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 34 · «Ingen innsigelse» mot B: brevet sier ikke at innsigelsen mot A er frafalt (VS-U146 punkt 12) | 34 · Samme navn |
| Endret | 55 · kravet er trukket og sendt på nytt med en ny post | 56 · Samme navn |
| Endret | 61 · posten er byttet ut i en ny versjon av kravet | 62 · Samme navn |
| Endret | 67 · gjentas innsigelsen mot den nye posten, er den ikke også gitt opp | 68 · gjentatt innsigelse mot den nye posten omtales uten påstand om frafall |
| Endret | 82 · er innsigelsen gitt opp, sier ikke det neste brevet det igjen (VS-U146 punkt 12) | 83 · etter en tidligere innsigelse er valget uttrykkelig i alle nye svar (VS-U178) |
| Omdøpt | 89 · er innsigelsen gitt opp før posten er med igjen, regnes en ny fra det nye brevet (VS-U146 punkt 13) | 90 · etter endret svar og nytt krav viser brevet bare til valgte svar (VS-U178) |
| Endret | 105 · en innsigelse gitt i svaret på kravet og i et eget svar står én gang for hver kravpost (VS-U146 punkt 12 og 16) | 106 · Samme navn |
| Endret | 129 · opplysningen fra kjernen har det første brevet med innsigelsen, uansett rekkefølgen på kravpostene (ikke for %s) | 131 · begge brev beholdes uansett rekkefølgen på kravpostene (ikke for %s) |
| Endret | 147 · kontroll: den samme posten er med | 150 · Samme navn |
| Endret | 158 · %s: for P1 regnes bare det som er gitt etter frafallet | 161 · %s: opplysningen om P1 følger det opprinnelige svaret |
| Endret | 192 · står én gang og viser til innsigelsen for posten: %s | 198 · Samme navn |
| Endret | 239 · %s | 245 · Samme navn |
| Endret | 282 · %s, %s med igjen | 285 · Samme navn |

### `fristskjemaEtterRevisjon.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/fristskjemaEtterRevisjon.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/fristskjemaEtterRevisjon.test.ts)

33.6.1 med tidligere innsigelse krever nytt standpunkt. Et betinget tall som ikke etterspørres gir fortsatt ingen feil.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 71 · 33.6.1. En ubesvart spesifisering gjør ikke et tall som ikke er etterspurt, ugyldig | 71 · Samme navn |

### `fristvarselkjeder.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/fristvarselkjeder.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/fristvarselkjeder.test.ts)

Selvstendige varsler og forespørsler etter trekk kan besvares og revideres hver for seg. Samme bestemmelse utløser uttrykkelig standpunkt. Feil svarreferanse, dager og lesing prøves fortsatt.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 55 · tre varsler i samme trukne krav har egne handlinger, svar, revisjoner og frafall | 55 · tre varsler i samme trukne krav har egne handlinger, svar og revisjoner |
| Endret | 108 · to forespørsler i samme begrunnelse, én i e-post, kan besvares samlet og skilles fra en annen begrunnelse | 115 · Samme navn |
| Endret | 208 · en revisjon til «ikke et svar» erstatter innsigelsen bare mot samme begrunnelse | 215 · Samme navn |
| Endret | 236 · et frafall gjelder bare forespørselen BH har uttalt seg om | 244 · innsigelse etter 33.6.2 medfører nytt standpunkt også om annen forespørsel |
| Endret | 250 · et nytt krav besvares samlet også etter egen innsigelse mot spesifiseringen | 259 · Samme navn |
| Endret | 279 · en gjentatt innsigelse viser til det første brevet også når kravet kommer og trekkes | 290 · etter at kravet kommer og trekkes bevares alle svarene uten automatisk henvisning |

### `fristvarselsvar.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/fristvarselsvar.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/fristvarselsvar.test.ts)

Svaret på et fritt varsel er fortsatt adskilt fra kravsvaret. Tidligere svar har egne datoer, varselkoblinger og grunner. Bevarer gyldighet, revisjonskilde og virkningen for dager.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 201 · svaret på det eldre kravet gjelder ikke et senere fritt varsel (i tide: %s) | 197 · Samme navn |
| Endret | 226 · kravsvaret oppgir den faktiske innsigelsen som gis opp | 224 · kravsvaret meddeler nytt standpunkt, tidligere grunn beholdes i historikken |
| Endret | 236 · frafallet omfatter begge grunnene og viser til det første brevet (først mangler: %s, VS-U146 nr. 12–14) | 234 · begge grunnene bevares i tidligere svar (først mangler: %s, VS-U178) |
| Endret | 262 · frafallet gjelder siste standpunkt etter endringen fra $fra til $til (VS-U146 nr. 12–14) | 263 · svarene beholder hver sin grunn ved endring fra $fra til $til (VS-U178) |
| Endret | 299 · innsigelsen mot det $mot varselet beholder første dato ved revisjon (i tide: $iTide) | 295 · innsigelsen mot det $mot varselet har egen dato også ved revisjon (i tide: $iTide) |
| Endret | 345 · etter frafall på det andre varselet begynner en ny innsigelse med kravsvaret (VS-U146 nr. 13) | 339 · svaret på kravet gjelder begge varsler etter revisjon av det andre svaret |
| Endret | 369 · to svar i fristen i ett brev må gjelde to frie varsler (VS-U146 nr. 16, #2451) | 365 · Samme navn |
| Endret | 402 · innsigelsen «%s» gjelder bare varselet og kan gis opp i neste brev | 397 · innsigelsen «%s» gjelder bare varselet, neste brev meddeler ingen innsigelse |
| Endret | 511 · et svar på ett av to frie varsler kan bare erstatte svaret på det samme varselet | 505 · Samme navn |
| Endret | 623 · et nytt svar på varselet erstatter det forrige og gir opp innsigelsen uttrykkelig (punkt 32 og 33) | 617 · et nytt svar på varselet erstatter det forrige og sier uttrykkelig at byggherren ikke har noen innsigelse |
| Endret | 737 · svaret på kravet viser til innsigelsen i svaret på varselet og gjentar den (punkt 9 og 34) | 730 · svaret på kravet gjentar innsigelsen uten automatisk henvisning |
| Endret | 745 · svaret på kravet gir opp innsigelsen i svaret på varselet uttrykkelig (punkt 10 og 34) | 736 · svaret på kravet meddeler uttrykkelig ingen innsigelse |
| Endret | 753 · VS-U108: etter at svaret på varselet ga opp innsigelsen, står varselet i tide ikke i svaret på kravet, og svaret viser ikke til noen innsigelse (kontrollsak, punkt 8) | 742 · også etter et svar uten innsigelse kreves nytt standpunkt på grunn av en eldre innsigelse |
| Endret | 776 · skjemaet viser brevet der byggherren gjorde innsigelsen mot varselet | 766 · Samme navn |
| Endret | 824 · innsigelsen som er gitt opp i et nytt svar på varselet, står ikke (punkt 10 og 33) | 817 · etter revisjon uten innsigelse finnes fortsatt begge svarene |
| Omdøpt | 855 · en innsigelse byggherren har gitt opp, fastholdes ikke (kontrollsak) | 852 · etter nytt svar uten innsigelse fastholder forespørselen ingen innsigelse (kontrollsak) |

### `godtakelseavkrav.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/godtakelseavkrav.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/godtakelseavkrav.test.ts)

Enighet på 140 etter innsigelse for én av to poster kan bli 180 etter nytt svar og ny aksept. Manglende valg skal avvises. Forrige prøve tillot utelatelsen (VS-U165 og VS-U178).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 275 · innsigelsen gjelder bare én av to poster, og bortfaller ved nytt svar (VS-U165, VS-U146 punkt 12) | 275 · innsigelsen gjelder bare én av to poster, og et nytt svar gir fullt beløp (VS-U165, VS-U178) |

### `henvisningen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/henvisningen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/henvisningen.test.ts)

Den historiske prøven leser en egen, uforandret kopi av F-1306a etter omstarten av journalsettet. Den tidligere prøveteksten og alle kontrollene består. Se avsnittet om historisk kommunikasjon i [oversikten](proever.md).

### `innsamlingen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/innsamlingen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/innsamlingen.test.ts)

Tar med hvert meddelt svar med egen kilde, uansett om et senere svar endret standpunktet.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 53 · påberopelse, oppgivelse og ny påberopelse mot varselet etter punkt %s: det fjerde svaret leser den nye påberopelsen | 53 · punkt %s: tre ulike svar på samme varsel er meddelt før det fjerde svaret |

### `innsigelsenetter322.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/innsigelsenetter322.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/innsigelsenetter322.test.ts)

Etter «mangler» kunne byggherren tidligere la spørsmålet stå ubesvart ved svikt. Nå avvises utelatelsen ved pålegg, myndighetskrav og svikt. Først etter et uttrykkelig nytt svar er forholdet avklart. Spørsmålet kan fortsatt være valgfritt uten en tidligere innsigelse (VS-U178).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 156 · for %s med %o | 156 · Samme navn |

### `innsigelsenmotvarselet.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/innsigelsenmotvarselet.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/innsigelsenmotvarselet.test.ts)

Eget svar, trukket krav, bytte og retting. Henvisningen må gjelde et meddelt punkt og historisk brev skal være uendret.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 38 · 34.1.2 mot et trukket krav som selv varslet (uttrykkelig valg $eget, tidligere svar på $tidligere) | 30 · Samme navn |
| Endret | 70 · 34.1.2 mot varsel nummer %i frafalles når byggherren godkjenner hele beløpet uten innsigelse | 58 · 34.1.2 etter innsigelse mot varsel nummer %i kreves uttrykkelig valg også når hele beløpet godkjennes |
| Endret | 95 · 32.2 mot B frafalles ved godkjenning av A og B, også etter frafall mot A (tidligere frafall %s) | 87 · 32.2 etter innsigelse mot B meddeles nytt standpunkt for A og B, også etter endret svar om A (%s) |
| Endret | 177 · 32.2 beholder første dato ved senere retting av dokumentet (fjernet %s) | 166 · 32.2 beholder henvisningen ved senere retting av dokumentet (fjernet %s) |
| Endret | 194 · 34.1.2 svar på første kravversjon følger den selv når den neste viser til et tidligere varsel | 181 · Samme navn |

### `innsigelsesavgrensningen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/innsigelsesavgrensningen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/innsigelsesavgrensningen.test.ts)

Omfanget for P1 og P2, enkeltvarselet og historiske brev bevares. Nytt brev har ingen automatisk omtale av tidligere innsigelse.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 82 · gjelder den nye innsigelsen bare P1, står den bare ved P1 i brevet | 82 · Samme navn |
| Endret | 90 · gjelder den nye innsigelsen også P2, viser brevet til den første datoen for begge | 90 · ny innsigelse for begge poster omtales uten automatisk henvisning |
| Endret | 108 · et brev som er sendt med setningen, leses og vises uendret | 111 · Samme navn |

### `innsigelsesdatoene.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/innsigelsesdatoene.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/innsigelsesdatoene.test.ts)

Hvert sendt svar har sin egen dato. Ingen automatisk historikk i teksten. Varseldatoer, kravversjoner og rekkefølge kontrolleres fortsatt.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 116 · punkt %s: gjentatt to ganger, frafalt og gitt på nytt | 113 · punkt %s: to gjentakelser, nytt standpunkt og to nye innsigelser |
| Slettet | 160 · alle senere svar viser til den første innsigelsen og kravet den gjaldt | Automatisk henvisning etter 33.6.1 utgår. Seks svar med hver sin dato vernes i samme fil. |
| Slettet | 173 · når de nye dagene kom i tide, sier brevet ikke at den første innsigelsen er gitt opp | Beregnet frafall for første krav utgår. Se taustomvarselet for nytt standpunkt etter 33.6.1. |
| Slettet | 179 · en ny innsigelse etter at dagene i forrige versjon kom i tide, viser til den første (VS-U176) | VS-U176 er opphevet. Gjentakelse etter nytt standpunkt vernes i samme fil og i blankettfrist. |
| Slettet | 190 · frafallet nevner bare innsigelsen mot det samme kravet | Beregnet frafall på samme krav utgår. Se blankettfrist for revisjon av samme krav. |
| Slettet | 199 · skjemaet for det nye kravet viser den første innsigelsen, med kravet den gjaldt | Utpeking av første svar i skjemaet utgår. Hele historikken kontrolleres ved seks svar i samme fil. |
| Endret | 226 · brevet sier hvilket varsel den første innsigelsen gjaldt, også når svaret gjentas | 148 · to varsler omtales med riktige datoer også ved gjentakelse |
| Slettet | 240 · frafallet nevner hver innsigelse med varselet den gjaldt | Omtale av beregnet frafall for hvert varsel utgår. Datoer kontrolleres fortsatt for to varsler. |
| Endret | 250 · et varsel kravet ikke bygger på nå, nevnes med datoen totalentreprenøren oppga | 161 · varselet i et tidligere dokument beholder datoen selv når nytt krav viser til et annet |
| Endret | 265 · punkt 33.6.2: innsigelsen mot svaret på hver forespørsel har sin egen dato | 175 · Samme navn |
| Endret | 295 · punkt %s: skjemaet viser innsigelsene mot begge varslene som innsigelser mot varslene i svaret (VS-U146 punkt 12) | 206 · Samme navn |
| Endret | 317 · punkt 34.3.3: frafallet står én gang når innsigelsen er gitt både for posten og i et eget svar på varselet (%s) | 226 · punkt 34.3.3: nytt standpunkt står én gang når innsigelsen er gitt både for posten og i et eget svar på varselet (%s) |
| Endret | 363 · punkt 34.1.3: skjemaet viser det samme uansett rekkefølgen på kravpostene | 272 · Samme navn |

### `innsigelseskilder.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/innsigelseskilder.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/innsigelseskilder.test.ts)

Hvert brev beholder sin egen begrunnelse og avgrensning. To poster på samme varsel kan ha ulike standpunkter.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 18 · frafall etter punkt ' + hjemmel + ' gjengir %s (#3628 funn 15, VS-U146 punkt 12–14) | 19 · punkt ' + hjemmel + ' skiller tidligere «%s» fra dagens svar uten innsigelse (VS-U178 og VS-U179) |
| Endret | 75 · 32.2 frafaller bare innsigelsen mot B, uten å hente «Mangler» fra A (VS-U166, #3631) | 79 · 32.2 svar uten innsigelse etter B gjengir ikke «Mangler» fra A (VS-U166, #3631) |
| Endret | 88 · 34.3.3 avgrensning frafaller bare innsigelsen mot B (VS-U146 punkt 12) | 96 · 34.3.3 avgrensning til A er et nytt standpunkt |
| Endret | 98 · nytt varsel uten innsigelse frafaller ikke «Mangler» mot det første (VS-U146 punkt 12) | 106 · nytt varsel uten innsigelse gjengir ikke «Mangler» mot det første (VS-U178) |
| Endret | 116 · 34.1.3 innsigelsen i svaret på selve varselet gis opp én gang | 125 · 34.1.3 etter innsigelse i svaret på selve varselet er også nye svar uttrykkelige |
| Endret | 141 · 34.1.3 samme varsel kan ha ulike innsigelser for to poster i samme brev | 150 · Samme navn |
| Endret | 154 · 34.1.3 lik gjentakelse gjengir det som ble sagt om hver post | 166 · Samme navn |

### `innsigelsesregelen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/innsigelsesregelen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/innsigelsesregelen.test.ts)

IM-forløpene beholder samme hendelser, standpunkter, beløp og dagtall der dette fortsatt er relevant. Kontrollerer hva som faktisk ble sagt og nye krav til stillingtaking, uten å klassifisere gamle innsigelser som stående eller oppgitt.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 65 · IM-01: byggherren har gitt opp innsigelsen etter § %s, og den kommer ikke tilbake i en ny versjon | 47 · IM-01: begge svarene etter § %s er meddelt ved ny versjon |
| Endret | 76 · IM-06, IM-10 og IM-13: innsigelsen etter § %s står når kravet kommer i ny versjon, og beholder datoen når den gjentas | 58 · IM-06, IM-10 og IM-13: hvert svar etter § %s har egen dato og ingen automatisk henvisning |
| Endret | 88 · IM-02: byggherren har svart ja for P3, og innsigelsen står i neste versjon | 73 · IM-02: begge svarene bevares i neste versjon |
| Endret | 98 · IM-03: byggherren har avgrenset innsigelsen til P1, og svarer på P2 i hver versjon (VS-U146 punkt 12) | 83 · Samme navn |
| Endret | 108 · IM-04: etter § 34.4 sto P2 i kravet, og byggherren gjorde bare innsigelse for P1 | 93 · Samme navn |
| Endret | 118 · IM-76: frafall for B etter § %s lar innsigelsen mot A stå (#3631 resultat 3, VS-U146 punkt 12–13) | 103 · IM-76: begge svar om B etter § %s og svaret om A bevares ved varselbytte |
| Endret | 139 · byggherren gjorde innsigelse mot to varsler i samme brev, og ingen av dem gjelder P3 (VS-U146 punkt 12) | 122 · Samme navn |
| Endret | 149 · P2 med varsel B får den første datoen for B når innsigelsen gjentas (#3462 JA C punkt 3, VS-U146 punkt 13) | 135 · svarene for P1 og P2 har hvert sitt varsel (#3462) |
| Endret | 162 · P1 bytter til B etter § %s som allerede er besvart for P2 (#3462 JA C punkt 3) | 151 · Samme navn |
| Endret | 179 · byggherren har sagt i et svar bare på varselet at det kom i tide, og standpunktet vises for kravposten (VS-U96 punkt 8) | 167 · Samme navn |
| Endret | 189 · byggherren ga opp innsigelsen mot varselet etter § %s, og gjorde så en ny for P1. Kravet trekkes, og den siste innsigelsen kan gis opp i et svar bare på varselet (VS-U146 punkt 12 og 16) | 176 · innsigelse og revisjon etter § %s om både varsel og krav kan leses etter trekk |
| Endret | 216 · IM-07: etter § 34.4 er P2 en ny kravpost med det samme varselet, og byggherren må svare for den | 200 · Samme navn |
| Endret | 227 · IM-08 og IM-42: P1 viser til et annet varsel etter § %s, og byggherren må svare på nytt. B får egen dato (#3462 JA C punkt 3) | 211 · Samme navn |
| Endret | 244 · #3462 JA C punkt 3: P1 viser til et varsel etter § %s sendt etter innsigelsen, og et ja får datoen for det nye svaret | 225 · Samme navn |
| Endret | 259 · IM-09 og IM-50: P2 er en ny kravpost med et nytt varsel etter § %s, og innsigelsen bare vises | 239 · Samme navn |
| Endret | 276 · IM-10: innsigelsen mot varselet i første krav står etter trekk, også nytt varsel = %s (OV-U148 nr. 46, VS-U163 nr. 2) | 255 · IM-10: innsigelsen mot varselet i første krav bevares etter trekk, også nytt varsel = %s (OV-U148 nr. 46, VS-U163 nr. 2) |
| Endret | 296 · IM-10: etter trekk viser ikke det nye kravet til dokumentet igjen. Innsigelsen gjelder ikke det nye varselet etter § 33.4 | 275 · Samme navn |
| Endret | 304 · IM-10: innsigelsen mot varselet etter § 34.1.2 i det første kravet står etter trekk, også nytt varsel = %s (VS-U173) | 283 · IM-10: innsigelsen mot varselet etter § 34.1.2 i det første kravet bevares etter trekk, også nytt varsel = %s (VS-U173) |
| Endret | 320 · IM-10, IM-11 og IM-49: det nye kravet viser ikke til dokumentet igjen, og er selv varselet etter § 34.1.2. Innsigelsen gjelder ikke det | 299 · Samme navn |
| Endret | 325 · IM-10 og IM-49: en ny særskilt kravpost som selv er et nytt varsel har ingen stående innsigelse (VS-U146 punkt 8, 9 og 13) | 304 · IM-10 og IM-49: et nytt krav med særskilt post endrer ikke tidligere svar |
| Endret | 332 · IM-10 og IM-49: svaret om B etter § 34.1.2 frafaller ikke innsigelsen mot A (#3631 resultat 3, VS-U146 punkt 12–13) | 311 · IM-10 og IM-49: begge svar om A og B etter § 34.1.2 kan leses (#3631) |
| Endret | 354 · %s: et nytt krav på %i dager er et nytt varsel etter § 33.6.1. Innsigelsen gjelder det først når byggherren gjentar den, og brevet viser til den første (VS-U171) | 333 · %s: et nytt krav på %i dager er et nytt varsel etter § 33.6.1 uten automatisk henvisning (VS-U178) |
| Endret | 376 · IM-47: er svaret sendt fra løsningen samme dag som det nye kravet, gjelder innsigelsen likevel ikke det (VS-U146 punkt 12 og VS-U171) | 354 · IM-47: svarene på to krav om dager kan skilles også når nytt krav sendes samme dag |
| Endret | 388 · IM-47: sier byggherren at det nye kravet kom i tide, er 10 dager godkjent | 366 · Samme navn |
| Endret | 399 · IM-13 og IM-52 (lesning 5): %s som svarte på forespørselen, kom for sent, og innsigelsen står også når kravet trekkes og sendes på nytt (VS-U140) | 377 · IM-13 og IM-52 (lesning 5): %s som svarte på forespørselen, kom for sent, og innsigelsen bevares også når kravet trekkes og sendes på nytt (VS-U140) |
| Endret | 432 · IM-14: grunnen etter § 34.3.3 er ikke oppgitt. Innsigelsen gjelder P1 med det samme varselet, og ikke P2 | 413 · Samme navn |
| Endret | 440 · IM-15: arbeidet etter § 34.4 er det samme for P1, men innsigelsen gjelder verken et annet varsel eller P2 (VS-U146 punkt 12) | 421 · Samme navn |
| Endret | 460 · IM-23 og IM-24: innsigelsen gis opp i et nytt svar, og partene er enige om 80 000 kr | 440 · IM-23 og IM-24: svar uten innsigelse gir enighet om 80 000 kr |
| Endret | 477 · IM-40: kravet økes til 90 000 kr. Godkjennes det, er 0 kr godkjent prinsipalt og 90 000 kr subsidiært | 457 · Samme navn |
| Endret | 490 · IM-45 (lesning 3): innsigelsen sto i et svar bare på varselet etter § 34.4. Byggherren svarer for P1 og P2, og kan svare ulikt | 470 · Samme navn |
| Endret | 501 · IM-46: innsigelsen sto i svaret på kravet for P1, og felt 2 kommer som P2 i neste versjon | 481 · Samme navn |
| Endret | 509 · IM-51: påberopelsen kommer i ny versjon, og innsigelsen etter § 32.2 står | 489 · IM-51: påberopelsen kommer i ny versjon, og innsigelsen etter § 32.2 bevares |
| Endret | 515 · IM-52: kravet på dager kommer i ny versjon, og innsigelsen etter § 33.6.2 står (VS-U140) | 495 · IM-52: kravet på dager kommer i ny versjon, og innsigelsen etter § 33.6.2 bevares (VS-U140) |
| Endret | 521 · IM-53: kravet om nedsatt produktivitet økes fra 40 000 til 60 000 kr, og innsigelsen etter § 34.1.3 står | 501 · IM-53: kravet om nedsatt produktivitet økes fra 40 000 til 60 000 kr, og innsigelsen etter § 34.1.3 bevares |
| Endret | 527 · IM-54: det samme forholdet gir et nytt hinder, og innsigelsen etter § 33.4 står | 507 · IM-54: det samme forholdet gir et nytt hinder, og innsigelsen etter § 33.4 bevares |
| Endret | 533 · IM-59: P1 viser til et nytt varsel etter § 34.3.3 uten at grunnen er oppgitt, og innsigelsen gjelder ikke det | 513 · Samme navn |
| Endret | 543 · IM-75: byggherren svarte nei for P3, og en senere innsigelse for P3 er ny | 523 · Samme navn |
| Endret | 553 · IM-76: P1 viser til et annet varsel etter § %s, byggherren svarer nei, og P1 viser så til det forrige varselet igjen | 533 · Samme navn |
| Endret | 576 · IM-72: totalentreprenøren godtar svaret, og enigheten er med innsigelsen for P1 og uten for P2 | 556 · Samme navn |
| Endret | 588 · etter varselbyttet gjelder innsigelsen ikke det nye varselet, og svaret kan godtas (VS-U146 punkt 11 og 12) | 568 · Samme navn |
| Endret | 601 · IM-73: P3 kommer etter at P2 er besvart, og innsigelsen gjelder ikke P3 (VS-U146 punkt 12) | 581 · Samme navn |
| Endret | 611 · forløp C: innsigelsen for P1 gis opp i et svar bare på varselet etter § %s etter at kravet er trukket. Brevet sier det, og den står ikke når P1 sendes på nytt | 591 · forløp C: byggherren svarer bare på varselet etter § %s uten innsigelse etter trekk |
| Endret | 627 · TK-57: P1 viser til et annet varsel etter punkt %s i et nytt krav. Uten innsigelse mot det utelates varselet (VS-U146 punkt 12 og 16) | 607 · TK-57: P1 viser til et annet varsel etter punkt %s. Brevet sier uttrykkelig at det ikke er noen innsigelse |
| Endret | 640 · forløp E: byggherren svarer på nytt på det samme kravet etter et nei for P2, og svarer på nytt for P2 (VS-U146 punkt 12) | 620 · Samme navn |
| Endret | 651 · forløp F: byggherren svarte ja for P2 etter § %s, og P3 kommer. Det første brevet vises bare med P1, som sto i det (MM-U50) | 631 · Samme navn |
| Slettet | 674 · § $hjemmel, $tilfelle: brevet og dagen | Tabell med utfallene står og vises utgår. Svar og dato per bestemmelse prøves i innsigelsesdatoene. |
| Slettet | 679 · § %s: den står for P1, vises for den nye kravposten P2 med det samme varselet, og vises ikke for P3 med et annet | Tilstand per ny post utgår. Kravet om nytt valg for P1, P2 og P3 prøves i IV-34 og IV-39. |
| Slettet | 693 · § %s: innsigelsen som ikke gjelder kravposten, vises også når en annen står eller vises | Rangering og sortering av står og vises utgår. Post og varsel etter bytte prøves i samme fil. |
| Endret | 717 · § %s: A og B har hvert sitt svar og varselbrev (#3462 JA C punkt 3) | 650 · Samme navn |
| Endret | 733 · § %s: P2 bytter til B mens P1 beholder A (#3462 JA C punkt 3) | 666 · Samme navn |
| Slettet | 759 · § %s: en innsigelse byggherren har gjentatt, vises med brevet og dagen den først ble gjort gjeldende | Utpeking av første svar ved gjentakelse utgår. Se IM-06, IM-10 og IM-13. |
| Slettet | 769 · § %s: en innsigelse som er gitt opp, vises ikke | Skjuling av tidligere brev utgår. Begge svarene vernes i IM-01. |
| Endret | 775 · § %s: en innsigelse som er gitt opp for en kravpost, vises ikke når kravposten er trukket | 694 · § %s: tidligere svar, med og uten nytt standpunkt, vises også etter trekk |
| Endret | 791 · § %s: «i tide» i svaret på den nye versjonen gir opp innsigelsen | 710 · § %s: et nytt svar uten innsigelse etter ny versjon meddeles uttrykkelig |
| Endret | 803 · punkt %s gir ikke vilkår for dagene før byggherren velger innsigelsen på nytt (VS-U146 punkt 12) | 723 · Samme navn |
| Endret | 832 · innsigelsen for P1 står ikke mot en ny kravpost med det samme varselet, og byggherren må svare for den (VS-U146 punkt 12) | 752 · Samme navn |

### `innsigelsestabellen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/innsigelsestabellen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/innsigelsestabellen.test.ts)

IV-forløpene kontrollerer alle meddelte standpunkter mot uavhengig fasit. Nye og tidligere poster etter samme bestemmelse krever uttrykkelige valg. Enighet, avvisning og aksept prøves separat.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 31 · IV-34: P1 og P2 er tatt med, og en ny kravpost er kommet til | 22 · Samme navn |
| Endret | 40 · IV-35: bare spuntingen er sendt, som ny kravpost | 31 · Samme navn |
| Endret | 48 · IV-36 og IV-40: bare P2 er tatt med | 38 · Samme navn |
| Endret | 57 · IV-37 og IV-38: P2 er tatt med, og fyllingen er ny. P1 kommer i neste versjon | 46 · Samme navn |
| Endret | 65 · IV-39: P1 viser til et annet varsel, og byggherren må svare på nytt (IM-08) | 54 · Samme navn |
| Endret | 74 · IV-41 og IV-45: byggherren svarer nei for spuntingen, og P1 tas med igjen | 62 · Samme navn |
| Endret | 84 · IV-43: innsigelsen sto i et svar bare på varselet, og den gjelder hver kravpost som bygger på det (IM-07, VS-U146 punkt 16) | 71 · IV-43: svaret bare på varselet utløser krav om uttrykkelig stillingtaking for alle postene |
| Endret | 95 · IV-44: gravingen og spuntingen er nye kravposter, og byggherren svarer ulikt | 82 · Samme navn |
| Endret | 105 · IV-46 og IV-47: byggherren svarer ja for P3, og kravet kommer i ny versjon | 91 · Samme navn |
| Endret | 114 · IV-48 og IV-49: byggherren svarer nei for P3, og gjør så innsigelse mot P3 | 100 · Samme navn |
| Endret | 125 · IV-50 og IV-51: byggherren svarer nei for P3 i svaret, og partene er enige | 110 · Samme navn |
| Endret | 133 · IV-51: med innsigelse for P3 kreves aksept ved punkt 34.3.3, og innsigelsen er ikke gitt opp (VS-U146 punkt 12 og V8) | 118 · IV-51: med innsigelse for P3 kreves aksept ved punkt 34.3.3, og svaret er fortsatt meddelt (V8) |
| Endret | 143 · IV-52 og IV-75: byggherren svarte %s for P3 i svaret, og blir ikke spurt igjen (godtatt av totalentreprenøren: %s) | 128 · IV-52 og IV-75: byggherren svarte %s for P3 i svaret, og kravet kommer i ny versjon (godtatt av totalentreprenøren: %s) |
| Endret | 159 · IV-53: svaret gjentar innsigelsen for P1 og svarer nei for P3 | 144 · Samme navn |
| Endret | 167 · IV-56 og IV-57: bare P1 er trukket. P3 er ny, og P1 tas med igjen etter et nei for P3 | 152 · Samme navn |
| Endret | 176 · IV-58: ingenting er trukket, og P3 er ny | 161 · Samme navn |
| Endret | 182 · IV-59: bare P1 er trukket, og tre kravposter er nye | 167 · Samme navn |
| Endret | 190 · IV-60 og IV-61: kravet falt bort etter en aksept, og sendes på nytt med det samme varselet | 175 · Samme navn |
| Endret | 205 · IV-63: kravet av 16. oktober var selv varselet, og P1 og fyllingen viser til det | 190 · Samme navn |
| Endret | 213 · IV-64 og IV-73: det samme når byggherren har svart at innsigelsen ikke gjelder P2, og P2 tas med igjen (VS-U146 punkt 12) | 198 · Samme navn |
| Endret | 223 · IV-65: kravet av 16. oktober var selv varselet, og det nye kravet er selv varselet for P1 og fyllingen | 208 · Samme navn |
| Endret | 232 · IV-65 når varselet var et eget brev: det nye kravet er selv varselet | 216 · Samme navn |
| Endret | 240 · IV-66 og IV-67: kravet trekkes to ganger, uten og med et ja for P3 mellom trekkene | 223 · Samme navn |
| Endret | 251 · IV-68: P2 viste til et annet varsel, og viser nå til varselet av 12. oktober | 234 · Samme navn |
| Endret | 261 · IV-70: innsigelsen er gitt opp for P1 | 243 · IV-70: byggherren endret svaret for P1 |
| Endret | 270 · IV-74: innsigelsen er gitt opp for P1, og byggherren har svart ja for P3 | 251 · IV-74: byggherren endret svaret for P1, og byggherren har svart ja for P3 |
| Endret | 279 · IV-76: P3 viser til et annet varsel i én versjon og tilbake i den neste | 260 · Samme navn |
| Endret | 288 · IV-77: byggherren gjorde innsigelse mot P3 etter et nei, og P4 er ny | 269 · Samme navn |
| Endret | 298 · IV-78: P1 tas med igjen og trekkes uten at byggherren har svart | 279 · Samme navn |
| Endret | 307 · IV-83: byggherren svarer også bare på varselet etter trekket. Innsigelsen har den første datoen for spuntingen og den nye for P2 | 287 · IV-83: byggherren svarer også bare på varselet etter trekket. Hvert brev beholder dato og omfang |
| Endret | 318 · IV-79: byggherren svarer nei for alle kravpostene, og den tidligere innsigelsen står ikke mot P4 (VS-U146 punkt 12) | 298 · IV-79: byggherren svarer nei for alle kravpostene, og P4 kommer til |
| Endret | 327 · IV-80: innsigelsen i svaret bare på varselet er erstattet av svaret på kravet, og gjelder ikke P4 (VS-U146 punkt 12) | 307 · IV-80: svaret på varselet og svaret på kravet kan leses hver for seg når P4 kommer til |
| Endret | 343 · innsigelsen gjelder ikke P2 når den hadde fast sum da innsigelsen ble gjort gjeldende, og nå viser til varselet (som IV-68) | 318 · Samme navn |
| Endret | 353 · er innsigelsen gitt opp for P1, og P1 trekkes for seg før hele kravet, kommer den ikke tilbake (VS-U146 punkt 12) | 327 · begge svarene om P1 bevares når P1 trekkes for seg før hele kravet |
| Endret | 365 · er innsigelsen gitt opp mellom to trekk, kommer den ikke tilbake (VS-U146 punkt 12) | 339 · begge svarene bevares når byggherren endrer standpunkt mellom to trekk |
| Endret | 378 · IV-42: byggherren sa i svaret at varselet etter § 34.3.3 kom i tide for P2 | 352 · IV-42: byggherren valgte ingen innsigelse etter § 34.3.3 for P2 |
| Endret | 388 · svaret «%s» for P2 står, også når innsigelsen for P1 ble gjort gjeldende samme dag (VS-U146 punkt 12) | 362 · svaret «%s» for P2 og innsigelsen for P1 kan skilles samme dag |

### `koder.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/koder.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/koder.test.ts)

Argumentet `INGEN_INNSIGELSER` er fjernet i to direkte kall og i hjelpefunksjonen for «%s/%s, %s, varslet i tide: %s» og «kontrollsak: begge utfallene sammenliknes med et brev som godtas». Predikatet for endringsordre skal fortsatt stemme med et godtatt brev. Begge utfall og avvisningsgrunn består (GR-U12).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 324 · predikatet kontrollerer ikke vurderingene: uten svar om § 32.2 gir godkjenningen varselet | 322 · Samme navn |
| Endret | 336 · et ukjent resultat (%s) er ingen endringsordre | 333 · Samme navn |

### `kravendring.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/kravendring.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/kravendring.test.ts)

Et utelatt valg og `null` etter en innsigelse etter 34.1.2 avvises også etter korrigering. Forrige svar består. Uttrykkelig valg og ny vurdering ved endret dato prøves fortsatt (VS-U178 og MM-U59 punkt 10).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 526 · revisjon etter innsigelse, valg %s (#3631, VS-U146 punkt 12) | 526 · revisjon etter innsigelse, valg %s (#3631, VS-U178) |

### `kravpostene.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/kravpostene.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/kravpostene.test.ts)

Kravpost, justering, tidligere brev og enighet kontrolleres videre. Revisjon og svar på andre poster må ta stilling der historikken krever det, også etter 34.4.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 1017 · VS-U63: har byggherren gjort gjeldende at varselet etter punkt 34.4 kom for sent, er «i tide» at innsigelsen gis opp, og brevet sier det | 1017 · VS-U179: etter en innsigelse etter punkt 34.4 meddeler brevet uttrykkelig ingen innsigelse |
| Endret | 1034 · oppgivelsen viser til innsigelsen i brevet, også når beskrivelsen av kravposten har ordene «ikke ble gitt eller kom for sent» (MM-U50, LV-U109) | 1034 · svaret meddeler ingen innsigelse, også når beskrivelsen av kravposten har ordene «ikke ble gitt eller kom for sent» (MM-U50, LV-U109) |
| Endret | 1357 · innsigelsen hindrer sammenfall til den er gitt opp (OV-U115 punkt 25, #2316) | 1355 · siste svar uten innsigelse gir sammenfall (OV-U115 punkt 25, #2316) |
| Endret | 1404 · innsigelsen etter punkt 34.3.3 står ikke mot en kravpost som ikke lenger har justerte enhetspriser (VS-U137 punkt 1, KA-U64) | 1404 · Samme navn |
| Endret | 1418 · «i tide» etter punkt 34.3.3 må også besvares i revisjonen (VS-U146 punkt 12) | 1420 · Samme navn |
| Endret | 1435 · byggherren kan si at varselet etter punkt 34.3.3 kom i tide etter innsigelsen, og senere påberope det på nytt (VS-U77 punkt 10, 13 og 30) | 1435 · Samme navn |
| Endret | 1452 · brevet som gir opp innsigelsen mot varselet etter punkt 34.3.3, sier hvilken innsigelse det gir opp (VS-U77 punkt 10 og 30) | 1452 · brevet sier uttrykkelig at byggherren ikke lenger har innsigelse etter punkt 34.3.3 (VS-U178) |
| Endret | 1468 · brevet som gjentar innsigelsen mot varselet for kravposten, viser til brevet med den første innsigelsen (VS-U77 punkt 6 og 9) | 1468 · brevet som gjentar innsigelsene om kravpostene, viser bare til valgte svar (VS-U178) |
| Endret | 1487 · standpunktet til varselet etter punkt 34.3.3 for én kravpost gjelder ikke varselet etter punkt 34.4 for en annen (VS-U77 punkt 14 og 34, OV-U117) | 1486 · Samme navn |

### `kunnskapsdatoen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/kunnskapsdatoen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/kunnskapsdatoen.test.ts)

Begge variantene bruker det felles oppslaget for varslene på tvers av bestemmelsene. Kontrollen av datoen for kunnskap etter 34.1.3 er uendret (VS-U85).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 482 · variant B og D: kravet uten dato, byggherrens svar og to egne brev | 483 · Samme navn |
| Endret | 509 · variant A: varselet med datoen | 510 · Samme navn |

### `lesningpaadagen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/lesningpaadagen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/lesningpaadagen.test.ts)

Flere brev samme dag sammenlignes med uavhengig forventning etter rekkefølgen de ble sendt i. Historikken avhenger ikke av dag alene.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 438 · står innsigelsen om at %s som svarte på forespørselen, kom for sent, også mot et nytt krav (VS-U140, IM-52) | 428 · bevares innsigelsen mot %s som svarte på forespørselen, og svaret på et nytt krav (VS-U178, IM-52) |

### `motproever336.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/motproever336.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/motproever336.test.ts)

Svarene på forespørslene etter 33.6.2 beholdes hver for seg. Etter innsigelse mot A kan byggherren velge ingen innsigelse for A, B eller begge. Teksten skal identifisere begge forespørslene i brev 2 av 3. oktober og brev 3 av 4. oktober når begge er valgt (VS-U178).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 83 · Bare gjentatt innsigelse står. Eget svar før = $tidligere, mellomliggende kravsvar = $mellom | 83 · Svarene om forespørslene beholdes hver for seg. Eget svar før = $tidligere, mellomliggende kravsvar = $mellom |
| Endret | 125 · BH kan ikke gi opp en innsigelse mot B ved å sende den sammen med frafallet for A | 125 · etter innsigelse mot A kan BH uttrykkelig velge uten innsigelse for A, B og begge |

### `nyStillingTilVarslene.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/nyStillingTilVarslene.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/nyStillingTilVarslene.test.ts)

Særskilt valg for hver post etter 34.4, avvisning ved utelatelse og endret grunnlag ved retting. Kontrollerer unntak for P2 og historiske poster etter 34.1.2.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 17 · VS-U146 nr. 12–13 og 16. Etter svar på fritt varsel krever 34.4 et valg for hver post, også ved revisjon | 18 · VS-U178 og VS-U179. Etter svar på fritt varsel krever 34.4 et valg for hver post, også ved revisjon |
| Endret | 55 · VS-U164, VS-U146 nr. 11–13 og GFK-U53. Retting bytter første varsel, begge inngår fortsatt og bare P2 har frafalt innsigelse | 58 · VS-U164, VS-U178 og GFK-U53. Retting bytter første varsel, begge inngår fortsatt og bare P2 er unntatt innsigelsen |

### `nyttformat.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/nyttformat.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/nyttformat.test.ts)

Kontrollerer journalens nåværende felter og historikk uten første dato. Innsigelse uten varslingsplikt og varsel i dokument kan fortsatt identifiseres.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 79 · %s | 79 · Samme navn |
| Endret | 502 · et eget varsel i et dokument følger innsigelsen gjennom revisjonen | 486 · Samme navn |
| Endret | 552 · VS-U167. Innsigelse uten varslingsplikt er lovlig og faller ved nytt svar | 537 · VS-U167. Innsigelse uten varslingsplikt er lovlig og bevares ved nytt svar |

### `omlegging3631.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/omlegging3631.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/omlegging3631.test.ts)

Godtakelse, beløp, bytte, trekk og flere varsler beholder riktige koblinger. Svar på samme bestemmelse skilles fra valgte kilder.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 321 · godtakelsen knytter første innsigelse til rett kravpost og varsel (VS-U146 punkt 13) | 321 · godtakelsen knytter innsigelsen til rett kravpost og varsel (VS-U178) |
| Endret | 329 · gjentatt innsigelse for P1 beholder første dato, frafall endrer bare P1 (VS-U146 punkt 12 og 13, VS-U165) | 329 · etter gjentatt innsigelse for P1 kan partene enes om beløpet (VS-U165, VS-U178) |
| Endret | 344 · gjentatt innsigelse mot B beholder første dato når påberopelsen bygger på A og B (VS-U146 punkt 12 og 13, VS-U166) | 344 · ved gjentatt innsigelse mot B bevares begge svarene når påberopelsen bygger på A og B (VS-U166, VS-U178) |
| Endret | 569 · bytte til B uten ny innsigelse frafaller ikke innsigelsen mot A (VS-U146 punkt 12) | 568 · bytte til B krever nytt standpunkt uten påstand om frafall (VS-U178) |
| Endret | 1222 · «i tide» i svaret på det nye kravet gir opp innsigelsen mot varselet i det trukne (VS-U173, VS-U146 punkt 12) | 1222 · innsigelse mot varselet i et trukket krav krever uttrykkelig nytt standpunkt (VS-U173, VS-U178) |
| Endret | 1332 · uttrykkelig henvisning %s, frafall %s | 1335 · uttrykkelig henvisning %s, uten innsigelse %s |

### `oppgittpaaberopelse.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/oppgittpaaberopelse.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/oppgittpaaberopelse.test.ts)

Et nytt svar uten innsigelse uttrykkes direkte. Gjentatt innsigelse gir ingen automatisk henvisning, med og uten mellomliggende svar.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 56 · %s (punkt 12) | 56 · Samme navn |
| Omdøpt | 67 · neste svar fra løsningen gjentar ikke påberopelsen som er gitt opp, og en ny påberopelse viser ikke til brev 4 (punkt 6 og 12) | 67 · etter et svar uten innsigelse henviser ikke en ny innsigelse automatisk til brev 4 (VS-U178) |
| Endret | 76 · kontrollsak: uten det nye svaret viser neste svar til påberopelsen i brev 4 (punkt 9) | 76 · kontrollsak: uten nytt svar vises det heller ikke automatisk til brev 4 |
| Endret | 99 · et nytt svar som sier at varselet kom i tide, gir opp innsigelsen | 97 · nytt svar uten innsigelse endrer ikke tidligere svar |

### `oppgjoersformene.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/oppgjoersformene.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/oppgjoersformene.test.ts)

Et ellers valgfritt spørsmål blir ubesvart etter en tidligere innsigelse, også ved endring, ordinære regningsposter og ujusterte enhetspriser. Utkastet og kommandoen skal kreve det samme valget. Oppgjørsformen og ordlyden ved endret grunn prøves fortsatt (VS-U167 og VS-U178).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 497 · et nytt svar uten innsigelsen etter punkt %s frafaller den, og brevet sier det (VS-U146 punkt 12) | 497 · nytt svar etter innsigelse etter punkt %s krever uttrykkelig standpunkt (VS-U178) |
| Endret | 519 · endres innsigelsen etter punkt %s fra at varselet kom for sent, til at det mangler, sier brevet hva den første gjaldt (VS-U146 punkt 13) | 535 · endret innsigelse etter punkt %s omtales uten tidligere grunn (VS-U178) |
| Endret | 546 · endres innsigelsen etter punkt 34.1.2, sier brevet hva den første gjaldt (VS-U146 punkt 13) | 560 · endret innsigelse etter punkt 34.1.2 omtales uten tidligere grunn (VS-U178) |
| Endret | 559 · et nytt svar uten innsigelsen etter punkt 34.1.2 frafaller den når saken gjelder en endring | 574 · nytt svar etter innsigelse etter punkt 34.1.2 krever uttrykkelig standpunkt også ved en endring |

### `oppslag.test.ts`

[Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/oppslag.test.ts)

Arkitekturvakten i #3661 punkt 11 kontrollerer faktiske lesesteder og øvre grenser for tillatt bruk. Fem ulovlige oppslag med andre navn og ett lovlig kontrollpar skiller bruk av kildene fra visning av resultatet. Filene med feil skal være gyldig TypeScript.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Ny | – | 251 · ingen nye lesere av kildene utenfor oppslagene |
| Ny | – | 254 · feilinnføringene og kontrollen er gyldig TypeScript |
| Ny | – | 261 · eget oppslag i %s blir avvist selv med andre navn |
| Ny | – | 270 · brevet kan velge og vise opplysninger fra begge oppslagene |

### `reviewfase2.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/reviewfase2.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/reviewfase2.test.ts)

Oppslaget skiller historisk og nytt varsel ved bytte, flere poster og samtidige frie varsler. Ved 34.1.2 omtaler brevet varselet 10. september. Begge svar beholder sitt grunnlag uten at det nye brevet automatisk henviser til det gamle standpunktet (VS-U164 og VS-U178).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 137 · mot et senere varsel står når kravet besvares uten innsigelse (VS-U164, VS-U146 punkt 12) | 137 · mot et senere varsel kan leses når kravet besvares uten innsigelse (VS-U164, VS-U178) |
| Endret | 154 · mot det andre varselet for kravposten er frafalt når svaret er uten den (VS-U146 punkt 12) | 155 · mot det andre varselet for kravposten vises sammen med nytt standpunkt (VS-U178) |
| Endret | 174 · har datoen fra det første svaret, også når en annen kravpost er uten innsigelse (VS-U146 punkt 13) | 179 · beholder egen dato når en annen kravpost er uten innsigelse (VS-U178) |
| Endret | 195 · gjelder det nye varselet etter et bytte, også når kravposten ikke trenger det (VS-U167) | 204 · Samme navn |
| Endret | 367 · sier ikke at en ny innsigelse ble gjort før (VS-U146 punkt 13) | 380 · sier ikke at en ny innsigelse ble gjort før (VS-U178) |
| Endret | 389 · TK-57: etter et bytte i et kort brev utelates varselet uten innsigelse: %# (VS-U146 punkt 11, 12 og 16) | 403 · TK-57: etter bytte i et kort brev meddeles ingen innsigelse, tilfelle %# (VS-U178) |
| Omdøpt | 455 · svaret gir opp innsigelsen mot kravet, og ikke mot varselet et kort brev viser til (VS-U146 punkt 12) | 470 · svaret endrer standpunkt uten å vise til varselet i et kort brev (VS-U178) |
| Endret | 505 · sier hvilket varsel den først gjaldt etter punkt 34.1.2 | 520 · viser bare til varslene i det nye grunnlaget etter punkt 34.1.2 |
| Endret | 516 · bytte fra Venting til Rigging og frafall bare for Rigging (#3462 JA C punkt 3): %# | 545 · bytte fra Venting til Rigging og nytt standpunkt for Rigging (#3462): %# |

### `revisjonen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/revisjonen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/revisjonen.test.ts)

Frafall av pålegg er fortsatt eget utfall. Brevet skal uttrykkelig meddele ingen innsigelse etter 32.2.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 806 · VS-U108: revisjonen til frafall med «i tide» gir opp innsigelsen mot varselet etter § 32.2 i brevet | 806 · VS-U178: revisjonen til frafall av pålegget meddeler ingen innsigelse etter § 32.2 |

### `saerskilt.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/saerskilt.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/saerskilt.test.ts)

Ingen post og intet varsel etter 34.1.3 gir fortsatt tomt oppslag (OV-U24). Fra kontrollen av lagret standpunkt er bare forventningen til første dato fjernet. Beløp per post, totaler og vilkår prøves fortsatt (VS-U178).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 282 · uten krav med posten og uten varsel finnes det ikke noe varsel etter § 34.1.3 (OV-U24) | 283 · Samme navn |
| Endret | 515 · beløpet for hver post og beløpet etter begrensningen står på standpunktene, og utregningen har totalene og beløpet per post og vilkår (OV-U26, OV-U155) | 514 · Samme navn |

### `svarbrevetomforholdet.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/svarbrevetomforholdet.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/svarbrevetomforholdet.test.ts)

Etter 32.2 identifiserer revisjonen brevet som rettes (HF-U36 punkt 5). Uten valgt henvisning gjentas ingen tidligere grunn. Med valg skal brevet gjengi hva byggherren faktisk meddelte 3. oktober, selv når de mener noe annet nå. Fire varianter krever «ingen innsigelse» uten påstand om frafall eller rettidighet. Endringsordren beholder begge utfall (GR-U46).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 184 · viser til brevet den først ble gjort i | 192 · gjentar ikke en henvisning uten et valg selv ved samme innsigelse |
| Endret | 190 · sier hva den først gikk ut på når byggherren nå mener noe annet | 201 · sier hva det valgte brevet meddelte når byggherren nå mener noe annet |
| Endret | 198 · gis opp med alt byggherren har ment: %s | 210 · uttrykker ingen innsigelse etter %s uten å beskrive et frafall |
| Endret | 335 · varsler skjemaet bare før endringsordren er gitt | 344 · Samme navn |

### `svarhenvisninger.test.ts`

[Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/svarhenvisninger.test.ts)

Fjorten prøver fra `foerstGitt.test.ts` er ført ved den tidligere prøven. Fire nye prøver følger her. Riktig sendt brev, meddelt punkt og bestemmelse må høre sammen. Feil avsender, duplikat, ukjent brev, usendt valg, falsk dato, samme eller senere brev og bytte til et ellers gyldig svar avvises. Revisjonens henvisning til brevet 10. oktober gir ingen automatisk gjengivelse av innsigelsen 6. oktober (HF-U36 punkt 5 og MM-U50).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Ny | – | 58 · 32.2 bare et meddelt punkt fra riktig brev kan velges og leses, også samme dag |
| Ny | – | 98 · 32.2 et meddelt svar uten innsigelse kan velges uten å påvirke nytt standpunkt |
| Ny | – | 110 · leseren avviser at et lagret valg er slettet eller flyttet mens brevet er uendret |
| Ny | – | 125 · leseren avviser å bytte til et annet gyldig svar enn det sendte brevet viser til |

### `sviktUtenVarsel.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/sviktUtenVarsel.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/sviktUtenVarsel.test.ts)

En svikt uten varsel kan fortsatt besvares. Nytt standpunkt og en ny innsigelse endrer ikke historikken.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 11 · uten varsel kan byggherren gi opp innsigelsen ved neste sviktversjon og senere fremsette den på nytt | 11 · uten varsel kan byggherren endre standpunkt ved neste sviktversjon og senere fremsette den på nytt |

### `taustomvarselet.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/taustomvarselet.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/taustomvarselet.test.ts)

Taushet skilles fra uttrykkelig ingen innsigelse etter tidligere svar om spesifisering av dager.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 86 · gir opp innsigelsen etter punkt 33.6.1 når det nye svaret sier at kravet kom i tide, og brevet sier det | 86 · svar uten innsigelse etter 33.6.1 uttrykkes i det nye brevet |
| Endret | 104 · har ingen innsigelse etter punkt 33.6.1 når kravet kommer i en ny versjon, og skjemaet opplyser om den første (VS-U171) | 106 · nytt krav etter punkt 33.6.1 beholder det tidligere svaret som historikk (VS-U178) |

### `tidligereSvarForloep.test.ts`

[Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/tidligereSvarForloep.test.ts)

De åtte forløpene bygger på [#3659](https://github.com/khjohns/endringsmeldinger/issues/3659). De to siste prøvene verner 34.4 og en rettet kilde fra en annen sak. Se [forventningene i oversikten](proever.md).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Ny | – | 108 · F1 · 8. oktober viser brevet til %i valgte svar om når dagene ble krevd |
| Ny | – | 137 · F2 · to revisjoner samme dag skiller standpunktene kl. 9 og kl. 14 |
| Ny | – | 166 · F3 · innsigelse mot e-post A = %s, 6. oktober svarer byggherren om B |
| Ny | – | 205 · F4 · kravet gjelder %s, ny post P2 krever et uttrykkelig standpunkt etter 34.1.2 |
| Ny | – | 227 · F5 · 34.3.3 skiller for sent for P2 fra mangler i eget svar, henvisninger = %s |
| Ny | – | 286 · F6 · når P1 kommer tilbake, har brevet %i valgte henvisninger og samme beløp |
| Ny | – | 334 · F7 · begge fristvarsler følger neste krav, henvisning til 5. oktober = %s (VS-U163 punkt 2) |
| Ny | – | 367 · F8 · 15. november viser byggherren til %s (MM-U50, MM-U60 punkt 7) |
| Ny | – | 422 · VS-U179 · etter innsigelse 5. oktober om regningsarbeid sier brevet 7. oktober uttrykkelig at byggherren ikke har noen innsigelse |
| Ny | – | 448 · en kopi av et svar i en annen sak kan velges som dokumentpunkt, med versjonen da brevet ble sendt |

### `tilbudet.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/tilbudet.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/tilbudet.test.ts)

Manglende stillingtaking avvises, uttrykkelig nytt svar bevarer kravet om spesifisert tilbud og kontrollen av lagret oppgjørsform.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 277 · nytt svar uten den valgfrie innsigelsen frafaller den og beholder kravet om tilbud | 277 · nytt svar krever nytt standpunkt og beholder kravet om tilbud |

### `trekkogsend.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/trekkogsend.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/trekkogsend.test.ts)

Trekk, ny versjon og bytte skal bevare hvert faktisk svar. Kontrollerer også enighet, kontrollpar for manglende standpunkt, samme dag og flere kravposter.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 53 · i svaret bare på varselet står i en ny versjon når byggherren har gjentatt den for kravposten (VS-U146 punkt 12 og 16, IV-43) | 38 · i svar på varselet og på kravposten bevares hver for seg (IV-43) |
| Endret | 63 · sto den i svaret bare på varselet, gjelder den ikke P1 når P1 viser til et annet varsel før byggherren har svart på kravet (IV-25, IM-09) | 51 · i svar på varselet følger det opprinnelige varselet når P1 bytter (IV-25, IM-09) |
| Endret | 71 · kommer ikke tilbake etter et trekk når byggherren har gitt den opp, heller ikke i en ny versjon (VS-U146 punkt 12) | 59 · og det nye standpunktet bevares etter trekk og ny versjon |
| Endret | 83 · er gitt opp i det siste av to svar samme dag, også etter et trekk (OV-U104) | 71 · og siste svar uten innsigelse samme dag bevares etter trekk (OV-U104) |
| Endret | 94 · regnes mot kravversjonen svaret gjelder, også når den neste versjonen viser til et annet varsel (OV-U123 punkt 16) | 82 · Samme navn |
| Endret | 109 · står når den siste versjonen før trekket viste til et annet varsel, og det nye kravet viser til det første (VS-U146 punkt 12) | 96 · beholder brev og post ved bytte tilbake til første varsel |
| Endret | 128 · er den gitt opp for bare én av kravpostene, gjelder den ikke en ny kravpost etter et trekk (IV-80, VS-U146 punkt 12) | 115 · begge svarene har riktig kravpost etter trekk (IV-80) |
| Endret | 140 · svarer byggherren nei for den eneste kravposten, er innsigelsen fra varselet gitt opp også for en ny (VS-U146 punkt 12, IV-79) | 132 · ingen automatisk uttalelse om ny post (IV-79) |
| Endret | 148 · er den gitt opp for en ny kravpost, står den fortsatt mot P1, som ikke er tatt med (VS-U146 punkt 12) | 140 · tre forskjellige standpunkter om to kravposter og varselet for seg |
| Slettet | 162 · innsigelsen mot et nytt varsel gitt i kravet regnes fra svaret etter varselet, også samme dag (VS-U146 punkt 13, #3610) | Første dato ved nytt varsel i kravet utgår. Varselbytte i #3610 og samme dag under OV-U104 prøves fortsatt. |
| Endret | 190 · innsigelsen etter § 34.3.3 gjelder ikke når kravposten igjen viser til et varsel besvart i tide før innsigelsen (VS-U146 punkt 12 og 13, #3610) | 158 · to varsler etter § 34.3.3 har hver sitt svar, selv når P1 bytter tilbake (#3610) |
| Endret | 203 · skjemaet opplyser om innsigelsen etter § 34.3.3 for en ny kravpost, også når P1 er blitt regningsarbeid før trekket (VS-U146 punkt 12, IV-29) | 170 · innsigelsen etter 34.3.3 og den etter 34.4 gjelder forskjellige poster (IV-29) |
| Endret | 232 · et svar om et annet varsel og en annen bestemmelse frafaller ikke innsigelsen mot P1, og den gjelder ikke den nye kravposten (IV-29, IV-69) | 191 · innsigelsene beholder bestemmelse og post etter trekk (IV-29, IV-69) |
| Endret | 247 · IV-42: «i tide» etter § 34.3.3 følger P2 når den tas med igjen (VS-U146 punkt 12) | 209 · Samme navn |
| Endret | 261 · innsigelsen etter § 34.3.3 som er gitt opp i svaret bare på varselet etter trekket, kommer ikke tilbake i en ny versjon (VS-U146 punkt 12) | 227 · svar på varselet etter trekk og svaret på P1 er forskjellige (34.3.3) |
| Endret | 275 · innsigelsen etter § 33.4 er gitt opp i det siste av to svar samme dag, også når fristkravet trekkes og sendes på nytt (OV-U104) | 241 · de to svarene etter § 33.4 samme dag kan skilles etter trekk (OV-U104) |
| Endret | 298 · innsigelsen mot varselet etter § %s som er gitt opp i svaret på et krav med en særskilt kravpost, kommer ikke tilbake når kravet trekkes og sendes på nytt (VS-U146 punkt 12) | 267 · svar på varselet etter § %s og svar på krav med særskilt post er begge meddelt etter trekk |
| Endret | 386 · den gjelder ikke kravposten ved %s, men den vises | 352 · opprinnelig svar vises ved %s |
| Endret | 397 · det samme når kravposten fortsatt trenger varselet, og kravet selv er varselet | 362 · Samme navn |
| Endret | 405 · uten det gamle varselet omtales den tidligere innsigelsen separat (VS-U146 punkt 13) | 370 · ingen automatisk omtale når det gamle varselet mangler |
| Endret | 865 · innsigelsene etter %s følger vedtakene | 801 · Samme navn |
| Endret | 903 · vises når kravposten viser til et annet varsel i en ny versjon (IM-42, IM-59) | 833 · Samme navn |
| Endret | 914 · vises når kravet er trukket, og det nye har en ny kravpost og selv er varselet (IM-50) | 848 · Samme navn |
| Endret | 925 · vises når P1 er tatt med igjen, og det nye kravet selv er varselet (IV-32) | 860 · Samme navn |
| Endret | 935 · vises for kravposten med et nytt varsel, også når den står mot en annen kravpost og det nye varselet er besvart (VS-U146 punkt 13) | 870 · før og etter at P1 får et nytt varsel, mens P2 beholder sitt |
| Endret | 953 · vises ikke når byggherren har gitt den opp (VS-U146 punkt 12) | 896 · bevares med og uten innsigelse ved bytte av varsel |

### `tresvarisammebrev.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/tresvarisammebrev.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/tresvarisammebrev.test.ts)

TEs godtakelse og frafall av pålegget har samme virkning. Ordlyden om varselet følger det nye standpunktet.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 21 · TE godtar bare svaret på %s. Etter frafall og to nye svar er det bare dette kravet som må godtas på nytt | 21 · Samme navn |

### `varsel3412.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varsel3412.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varsel3412.test.ts)

34.1.2 i et tidligere trukket krav eller fritt varsel har identifiserbar historikk og krever uttrykkelig standpunkt på nytt.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 221 · innsigelsen står når kravet sendes på nytt %s og viser til det første kravet (VS-U163 punkt 2, VS-U164, #3600) | 221 · innsigelsen kan leses når kravet sendes på nytt %s og viser til det første kravet (VS-U163 punkt 2, VS-U164, #3600) |
| Endret | 231 · innsigelsen gjelder varselet i det trukne kravet når totalentreprenøren sender kravet på nytt $dagen og $valget (VS-U173) | 231 · Samme navn |
| Endret | 497 · svaret på hele kravet viser til innsigelsen fra varselet og kan gi den opp | 497 · svaret på hele kravet uttrykker nytt standpunkt etter innsigelse mot varselet |

### `varselbyttev6.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varselbyttev6.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varselbyttev6.test.ts)

Ved bytte, retting og bytte tilbake beholder begge meddelte svar dokument, dato og standpunkt slik de var før rettingen. Tidligere ble bare innsigelsen mot A kontrollert ved bytte tilbake (VS-U179 og MM-U50).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 21 · bytter og retter varselet uten å endre det sendte svaret (VS-U146 punkt 11 og 17) | 21 · Samme navn |

### `varseldatoogdokument.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varseldatoogdokument.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varseldatoogdokument.test.ts)

Bevarer historisk varsel og dokument ved lesing av svar sendt før VS-U173.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 174 · et svar sendt før VS-U173 leses med varselet det gjaldt (MM-U50) | 174 · Samme navn |
| Endret | 199 · et svar sendt før VS-U173 leses med varslene det gjaldt, også når det første varselet er det samme (MM-U50) | 198 · Samme navn |

### `varselendringen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varselendringen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varselendringen.test.ts)

Den opprinnelige varselkoblingen bevares også etter bytte. Svaret 4. oktober og det nye 6. oktober leses med hvert sitt grunnlag. Markering av retting og virkninger kontrolleres fortsatt (MM-U50 og VS-U178).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 228 · et nytt svar gjelder det nye varselet, sier hva innsigelsen gjaldt før, og er ikke merket | 228 · nytt svar gjelder nytt varsel uten automatisk historikk og er ikke merket |
| Endret | 260 · en rettet dato er merket, og innsigelsen mot varselet er den samme | 253 · Samme navn |
| Endret | 520 · av et nytt svar uten den, når %s | 513 · når %s |

### `varseletipaaberopelsen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varseletipaaberopelsen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varseletipaaberopelsen.test.ts)

Innsigelsen gjelder fortsatt varselet i dokumentet 20. september. Det nye brevet sier uttrykkelig at byggherren ikke har noen innsigelse. Det skal verken gjenta «for sent», hevde «i tide» eller si at innsigelsen er oppgitt (VS-U146 punkt 10 og VS-U178).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 89 · står foran innsigelsen, som gjelder det, og ikke påberopelsen | 89 · Samme navn |

### `varseletstaar.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varseletstaar.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varseletstaar.test.ts)

Varselet kan bestå etter trekk eller bortfall. Hvert nytt svar bruker rett varsel og omtaler ikke automatisk tidligere innsigelse.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 108 · innsigelsen mot det er den samme når kravet trekkes mellom to svar, og kan gis opp | 108 · etter trekk kan byggherren gjenta innsigelsen og senere svare uten innsigelse |
| Endret | 121 · varselet står når kravet faller bort fordi innsigelsen godtas | 121 · Samme navn |
| Endret | 181 · er innsigelsen gitt opp i mellomtiden, regnes bare den som er gjort etterpå | 177 · ny innsigelse etter endret svar utløser ingen automatisk henvisning |
| Endret | 263 · i et dokument, og svarbrevet nevner det: %s | 257 · Samme navn |
| Endret | 312 · kan gjøres i en ny versjon, og svaret sier hva innsigelsen gikk ut på før | 306 · kan gjøres i en ny versjon uten automatisk omtale av tidligere svar |

### `varselforkravposten.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varselforkravposten.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varselforkravposten.test.ts)

Svar på annen bestemmelse kopierer verken standpunkt eller henvisning fra det tidligere svaret.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 186 · viser byggherrens innsigelse etter punkt $til ikke til varselet etter punkt $fra som var «$valg» | 186 · Samme navn |

### `varselgrunnlag3661.test.ts`

[Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varselgrunnlag3661.test.ts)

Sju selvstendige prøver for varseloppslaget og ett kontrollpar med lik dato og likt filnavn. Se [forventninger og vedtak](proever.md).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Ny | – | 65 · D-F1: 34.1.2 i dokument, et lagret krav tåler samme dag, men ikke et senere varsel |
| Ny | – | 81 · V trekk: det nye kravet bygger både på det trukne kravet og på varselet etterpå |
| Ny | – | 94 · V feil fil: uttrykkelig valg av det opprinnelige varselet bruker den rettede fila bare i det nye brevet |
| Ny | – | 106 · V6: varselet som følger med uten nytt valg har samme fil i vedlegg og brev etter retting |
| Ny | – | 117 · V7: et kort brev om flere varsler kan ikke legge til et varsel sendt etter kravet |
| Ny | – | 138 · V8: ved endring kan det trukne kravet ikke skjule et senere fritt varsel |
| Ny | – | 153 · R2: svaret 5. oktober bruker e-posten som lå til grunn 4. oktober. Kravet 2. oktober beholder brevet |
| Ny | – | 187 · to dokumenter med samme dato og filnavn følger hver sin henvisning, også etter retting |

### `varselsvar.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varselsvar.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varselsvar.test.ts)

Eget svar etter 34.3.3 kan meddele ingen innsigelse også uten en tidligere protest. Eget svar uten innsigelse etter 34.4 krever en tidligere protest etter den bestemmelsen. Et internt ja uten meddelelse skal ikke dukke opp i historikken (VS-U178, VS-U179 og MM-U60 punkt 7). Oppsettet ved 34.1.3 har uttrykkelig valg også for ordinær post.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 246 · byggherren kan gjøre gjeldende at varselet kom for sent, men ikke si at det kom i tide uten en innsigelse å gi opp | 250 · et eget svar uten innsigelse krever en tidligere innsigelse etter 34.4 (VS-U179) |
| Omdøpt | 267 · et nytt svar på varselet erstatter det forrige og kan gi opp innsigelsen (punkt 31 og 33) | 271 · et nytt svar på varselet erstatter det forrige og kan meddele ingen innsigelse (punkt 31 og 33) |
| Endret | 296 · innsigelsen i svaret på varselet %s (punkt 34) | 300 · Samme navn |
| Endret | 387 · etter punkt 34.3.3 kan et nytt svar gi opp innsigelsen og godta justeringen, uten vilkår (punkt 30, 33 og svar 3 A) | 395 · etter punkt 34.3.3 kan et nytt svar meddele ingen innsigelse og godta justeringen, uten vilkår (punkt 30, 33 og svar 3 A) |
| Endret | 402 · etter punkt 34.3.3 sier brevet ikke noe om varselet når byggherren aldri har hatt en innsigelse mot det, med godtar_justering %s (VS-U146 punkt 16) | 410 · eget svar etter punkt 34.3.3 meddeler også ingen innsigelse med godtar_justering %s (VS-U178) |
| Endret | 440 · etter punkt 34.4 sier brevet at totalentreprenøren ikke varslet før arbeidet ble igangsatt, uten følge, og et nytt svar gir opp innsigelsen uttrykkelig (LV-U109, punkt 31 og 33) | 446 · etter punkt 34.4 sier brevet at totalentreprenøren ikke varslet før arbeidet ble igangsatt, uten følge, og et nytt svar meddeler uttrykkelig ingen innsigelse (LV-U109, punkt 31 og 33) |
| Endret | 461 · svaret på kravposten som gjentar innsigelsen etter punkt 34.3.3, %s (punkt 34) | 467 · Samme navn |
| Endret | 504 · svaret på kravposten etter punkt 34.4 frafaller innsigelsen i svaret på varselet (VS-U146 punkt 12) | 508 · kravposten etter punkt 34.4 kan besvares uten innsigelse etter et tidligere svar med innsigelse (VS-U179) |
| Endret | 719 · byggherren kan si at varselet etter punkt %s kom for sent, og et nytt svar gir opp innsigelsen uttrykkelig (punkt 32 og 33) | 723 · byggherren kan si at varselet etter punkt %s kom for sent, og et nytt svar meddeler uttrykkelig ingen innsigelse (punkt 32 og 33) |
| Endret | 924 · etter punkt %s viser svaret på kravet til innsigelsen i svaret på varselet og gjentar den (punkt 9 og 34) | 928 · etter punkt %s gjentar svaret på kravet innsigelsen uten automatisk henvisning |
| Endret | 935 · etter punkt %s gir svaret på kravet opp innsigelsen i svaret på varselet uttrykkelig (punkt 10 og 12, %s, kontrollsak uten innsigelse, der varselet i tide ikke står i brevet etter VS-U108) | 939 · etter punkt %s meddeles ingen innsigelse bare etter en tidligere innsigelse (%s) |
| Omdøpt | 957 · etter at svaret på kravet har gitt opp innsigelsen, viser svaret på neste kravversjon ikke til den (punkt 10 og 12) | 961 · et nytt krav etter et svar uten innsigelse gir ikke automatisk henvisning |
| Endret | 968 · en gjentakelse i svaret på kravet står mot neste kravversjon med brevet innsigelsen først ble gjort gjeldende i (punkt 6 og 34) | 972 · heller ikke gjentatte innsigelser gir automatisk henvisning ved neste kravversjon |
| Endret | 976 · svaret på kravet gir opp innsigelsen i svaret på varselet (punkt 10, VS-U89) | 981 · svaret på kravet kan meddele ingen innsigelse etter innsigelse mot varselet (VS-U89 og VS-U178) |
| Endret | 1000 · etter punkt %s viser et nytt svar på samme krav til svaret innsigelsen først sto i, når den gjentas og når den gis opp (VS-U96 punkt 6, 9 og 10, VS-U108, #3207) | 1003 · etter punkt %s kan flere revisjoner gjenta innsigelsen eller meddele ingen innsigelse (VS-U178, #3207) |
| Endret | 1021 · en innsigelse som først står i svaret på kravet, gis opp i svaret på den neste versjonen, og brevet sier det (VS-U137 punkt 3, VS-U108) | 1023 · en innsigelse mot kravet krever uttrykkelig standpunkt også på den neste versjonen |

### `varselsvar336.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varselsvar336.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varselsvar336.test.ts)

Svar etter 33.6.2 om for sent eller manglende svar åpner for nytt uttrykkelig standpunkt uten tap av de 20 dagene.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 62 · BH svarer på begrunnelsen før TE kan kreve dager (%s) | 62 · Samme navn |

### `varselsvarv6.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varselsvarv6.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varselsvarv6.test.ts)

Før en innsigelse kan bare justeringen av enhetsprisene være meddelt. Etter protest kreves uttrykkelig valg også etter et mellomliggende svar uten innsigelse. Kontrollen av lagrede standpunkter er beholdt og utelatelsen avvises (VS-U167, VS-U178 og VE-17).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 89 · tar imot nytt svar uten innsigelse også etter at den er frafalt | 89 · tar imot to påfølgende svar uten innsigelse etter en tidligere innsigelse |
| Endret | 221 · avviser svar på begge varslene kravposten bygger på og tar imot svar på et tredje (VS-U146 punkt 16) | 219 · Samme navn |
| Endret | 308 · lagrer bare standpunktene som er gitt om enhetsprisene (VS-U167, VE-17) | 309 · Samme navn |

### `varselvalgetogkommandoen.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varselvalgetogkommandoen.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varselvalgetogkommandoen.test.ts)

Det felles oppslaget avgrenses til 34.1.2. Varselidentitet, dato og virkning av henvisningen prøves fortsatt med og uten uttrykkelig valg (VS-U163 punkt 2 og VS-U164).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 206 · er brukt av kravet bare når det ikke er eldre enn varselet innsigelsen etter punkt 34.1.2 gjelder (VS-U164, #3603) | 205 · Samme navn |
| Endret | 257 · sier hvilke varsler etter punkt 34.1.2 et nytt krav bygger på uten å vise til dem (VS-U163 punkt 2, VS-U164) | 258 · Samme navn |

### `varslene.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/varslene.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/varslene.test.ts)

Svarene beholder egne varselkoblinger ved versjonsskifte. Ingen automatisk første dato. I «varselet etter § 33.4 sendt fra appen» har oppsettet tom liste med vederlagsvarsler. Eget varsel sammen med annet innhold avvises fortsatt (VS-U15).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 610 · et varsel uten dato i et brev med krav er ikke brevet selv, og kan ikke uttrykkes | 610 · Samme navn |
| Endret | 1372 · viser kravposten i en ny versjon til %s, viser brevet første dato for hvert varsel (VS-U146 punkt 13, #3631) | 1372 · viser kravposten i en ny versjon til %s, har hvert svar eget varsel (VS-U178, #3631) |

### `vederlagsbrev-v8.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/vederlagsbrev-v8.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/vederlagsbrev-v8.test.ts)

Gjentatte og endrede valg på to varsler gir ingen automatisk henvisning. Etter tidligere innsigelse meddeles uttrykkelig ingen innsigelse for riktig post.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 176 · første innsigelse følger det valgte varselet når kravposten bygger på to varsler | 176 · ingen automatisk henvisning ved bytte eller gjentakelse når kravposten bygger på to varsler |
| Endret | 282 · frafaller byggherren innsigelsen etter punkt %s fra et svar for seg, sier svaret på kravet det (VS-U146 punkt 12) | 284 · etter innsigelse i eget svar etter punkt %s meddeler svaret på kravet ingen innsigelse (VS-U178 og VS-U179) |
| Omdøpt | 336 · gjaldt innsigelsen bare en annen kravpost, er den ikke frafalt (kontrollsak til VS-U146 punkt 12) | 330 · standpunktet for en ny kravpost medfører ingen påstand om frafall (VS-U179) |

### `vederlagsleddene.test.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/vederlagsleddene.test.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/vederlagsleddene.test.ts)

Siste svar og beløpsvilkår kontrolleres separat fra tidligere meddelte innsigelser etter 34.1.3 og 34.4.

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Endret | 284 · brevet sier at innsigelsen etter punkt 34.4 er gitt opp bare når byggherren har hatt den | 284 · brevet sier at byggherren ikke har innsigelse etter punkt 34.4 bare når de har hatt den (VS-U179) |
| Endret | 440 · et nytt svar gjentar innsigelsen etter punkt 34.1.3 mot en vanlig kravpost (VS-U146 punkt 13) | 442 · Samme navn |

## Felles prøve for flere lagringsmåter

Denne malen i en støttefil er holdt utenfor tellingen av `.test.ts`.

### `regelendring.ts`

[Før](https://github.com/khjohns/endringsmeldinger/blob/4631475c2345327deace6c512aeec67ac1eb538f/kjerne/tester/regelendring.ts) · [Etter](https://github.com/khjohns/endringsmeldinger/blob/ef86e0c4208c9c1c52bbade005d13ee1cee378ab/kjerne/tester/regelendring.ts)

Et nytt standpunkt etter regelendringen og enighet om 60 000 kr prøves som før. Navnet omtaler det nye svaret uten å konkludere med frafall (VS-U167, MM-U9 og VS-U178).

| Status | Før, linje og prøvenavn | Etter, linje og prøvenavn eller grunn til sletting |
| --- | --- | --- |
| Omdøpt | 135 · godtar revisjonen som frafaller innsigelsen etter regelendringen (VS-U167, MM-U9) | 135 · godtar et nytt svar uten innsigelse etter regelendringen (VS-U167, MM-U9) |
