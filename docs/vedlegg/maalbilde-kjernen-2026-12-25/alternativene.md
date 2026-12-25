# Alternativene

Linjetallene for sletting er talt i [kartet](kartet.md), tabell 4: hele funksjoner som mister oppgaven sin. **De er ikke slettet i en kopi.** Forrige runde anslo 300–500 linjer og fikk 144, så les dem som et øvre tall.

I dag avgjøres utfallet av 128 funksjoner på til sammen 2 480 linjer.

| | 1. Et steg foran | 2. Rettet på stedet | 3. Tilstand fra brev til brev | 4. Siste ord | 5. Partenes oversikt |
| --- | --- | --- | --- | --- | --- |
| **I én setning** | Dagens regler, med et steg som holder registrerte dokumenter utenfor til et brev viser til dem | Dagens regler, der hvert sted med virkning rettes | Ny del, der hvert brev endrer en tilstand, og registrerte dokumenter slås opp | Ny del, der det siste hver part har sagt i et brev, gjelder, og brevet bærer det det tar opp | Løsningen regner ikke ut utfallet. Hvert brev lagrer hele stillingen slik parten ser den |
| **Kan slettes** | 0 før reglene ryddes, så inntil 326 linjer i 19 funksjoner | Inntil 326 linjer i 19 funksjoner | Inntil 1 245 linjer i 84 funksjoner | Som 3 | Mer enn 3, men også summen og sammenfallet brukerne trenger |
| **Må skrives** | Steget (42 linjer i prøven), og alt som gjelder den enkelte kravposten | 151 steder i kartet rettes eller fjernes | 311 linjer i prøven, og det felles | 251 linjer i prøven, og det felles | Et nytt skjema i hvert brev |
| **Det felles for 3 og 4** | | | Beløpene (56), merkene (132), kontrollen før sending (330) og typene (196) | Det samme | |
| **Lagrede navn og hendelser** | En henvisning i brevet | Det samme, og svar og krav for den enkelte kravposten | Se [formatet](formatet.md), uten `tar_opp` | Hele [formatet](formatet.md) | Et nytt format for alt |
| **Hvordan typene hindrer at noe annet enn et brev avgjør** | Ikke. Begge er `Dokument`, og et dokument det er vist til, slipper helt inn | Ikke. Hver ny regel må huske det | Delvis. Funksjonen tar `Brev[]`, men også journalen | Helt. Funksjonen tar bare `SendtBrev[]`. Typen har et merke bare kontrollen før sending kan sette | Helt, men det er ikke noe utfall |
| **Kan gå galt** | Kommandoen ser ikke dokumentet, så brevet som skal ta det opp, blir avvist. Svaret gjelder fortsatt hele kravet | Ett glemt sted gir en stille feil | Et oppslag for mye. Rettes dokumentet, kan utfallet endre seg uten et brev | Kopien i brevet må kontrolleres mot dokumentet. En ting som deles feil, gir en stille feil | Like tall ser ut som enighet, også når de gjelder hver sin versjon |
| **Prøvd** | Kjernetestene: 442 av 4 610 røde | Ikke kjørt. Bare kartet | Fasiten, 56 557 saker og tilfeldige forløp | Det samme | Bare på papiret |

De første fire deler antakelsen at løsningen regner ut utfallet. Alternativ 5 har den ikke. Det faller fordi reglene krever sum, «ubesvart» og sammenfall, og fordi brevet da sier noe om ting det ikke gjelder (punkt 4).

## Hvorfor 1 ikke holder lenger

I forrige runde ga et steg foran 65 røde tester. Da avgjorde datoen rekkefølgen, så et registrert dokument kunne fortsatt virke. Med den nye regelen er 442 røde ([lista](resultater/alternativ-1-roede.txt)). De er ikke sortert. Minst 80 av dem er krasj, fordi kommandoer og visninger venter et krav som ikke er der. Og steget løser ikke det andre problemet: Forløpene der én kravpost skal leses for seg (blant annet F14, F20, F24, F28, F41, F43 og F50), krever at reglene bak endres uansett. Det siste er lest og ikke kjørt.

## Hvorfor 4 og ikke 3

| | 3. Tilstand | 4. Siste ord |
| --- | --- | --- |
| Den viktigste regelen, punkt 3 | En regel i koden | Følger av typen |
| Hva som står bak et svar | Må huskes i tilstanden | Brevet og utsagnet, direkte |
| Oppsummeringer | Tilstanden er «trukket», «godtatt» og «frafalt» | Ingen, bare utsagn og hva de viser til (`CLAUDE.md`, «Domenekjernen») |
| Likhet med modellen i Lean | Samme oppbygning, lettere å sammenligne ved lesing | Må sammenlignes ved kjøring |
| Feil de tilfeldige forløpene fant | Om lag fem, også i kontrollen før sending | Om lag like mange |

**Det sterkeste argumentet mot 4** er fra den uavhengige prøvingen: «Siste ord» er ikke nok alene. Et bytte av varsel, en innsigelse for bare én av kravpostene og et frafalt pålegg krever at funksjonen leser lenger tilbake. Glemmes ett av dem, er feilen stille. Prøven bekrefter det. Derfor må sammenligningen med modellen stå i CI før kjernen bytter.

Den som prøvde alternativene uten anbefalingen, satte 4 først og 3 svært nær, og mener at 3 med det samme lagret i brevet er minst like god.
