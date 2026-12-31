# Hva som må endres i kjernen etter vedtakene om varslene

> **Merknad 31.12.2026.** Tema 8 og 15 og punkt 4 under det som må være med før første ekte sak er historiske for byggherrens innsigelser. Etter [VS-U178 og VS-U179](formatet.md#tidligere-svar-om-et-varsel) utgår beregningen av første dato og frafall. Kartleggingen av opphavet til andre utsagn i dokumenter står.

25.12.2026, del 1 av [bestillingen i #3498](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8072579501). Kjernen er lest på `d981b8d`, vedtakene på `633c43e` (VS-U146, OV-U150, EO-U77, KA-U94–KA-U96, VS-U147 og VS-U148) og modellen på `40e0833`, og sjekket mot `c59effc`. Rettet 25.12 etter 59 B, 60 A og 61 A (`b984de4`), [prøven av brevene](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074012320) og [funnene fra Codex](proeving-av-codex-g3.md). Ingen kode er endret.

> **Merknad 25.12:** Tema 11 og radene om vernet (FR-10 til FR-12, FR-30, FR-31, FR-40 og SV-23) er erstattet av 67 B, 68 A og 71 B: Løsningen hindrer ikke innsigelsene etter punkt 33.6.1 og 33.6.2. PR-numrene i kartleggingen er erstattet av [byggestegene](byggestegene.md). Det som gjelder for formatet, står i [formatet](formatet.md).

## Kort

- **Grunnmuren står.** Krav, svar og godtakelse gjelder alt hele kravet, det nyeste erstatter det forrige, og tallene regnes i rekkefølgen i punkt 15. For brev sendt fra løsningen er utfallet feil i seks tilfeller (tema 2 under).
- **Det store arbeidet er varslene og dokumentene.** Løsningen velger selv varselet etter datoene, og et dokument med en dato virker som et brev. Begge deler faller.
- **En innsigelse følger i dag varselet fra svar til svar.** Nå er den en del av hvert svar.
- **Formatet har ikke plass til det vedtakene krever:** varslene hver kravpost og frist bygger på, innsigelsen for hver av dem, og hvor et standpunkt først ble gitt. Det må være på plass før den første ekte saken.

| | Faller | Endres | Mangler | Står | Til sammen |
| --- | --- | --- | --- | --- | --- |
| [1. Forholdet, endringsordren og forseringen](kartlegging-1-forholdet.md) (FO) | 12 | 13 | 9 | 16 | 50 |
| [2. Vederlaget](kartlegging-2-vederlaget.md) (VE) | 6 | 22 | 7 | 21 | 56 |
| [3. Fristen og datoene](kartlegging-3-fristen.md) (FR) | 7 | 26 | 9 | 13 | 55 |
| [4. Dokumentene, varslene og innsigelsene](kartlegging-4-dokumentene.md) (DO) | 20 | 20 | 13 | 19 | 72 |
| [5. Brevene](kartlegging-5-brevene.md) (BR) | 9 | 20 | 11 | 18 | 58 |
| [6. Serveren og visningen](kartlegging-6-serveren-og-visningen.md) (SV) | 11 | 25 | 20 | 18 | 74 |
| [Formatet](formatet.md) (FM) | 11 | 32 | 23 | 13 | 79 |
| **Rader** | **76** | **158** | **92** | **118** | **444** |

**«Står» betyr at vedtakene om varslene ikke endrer regelen,** ikke at koden er riktig. 16 av radene er merket «Feil i dag» eller «Mangler i dag». De samles under [Feil i dagens kjerne](#feil-i-dagens-kjerne-som-ikke-kommer-av-vedtakene-om-varslene).

**Rader er ikke regler.** Den samme regelen står ofte i flere filer, fordi den virker flere steder. Temaene under samler dem.

**Omfanget:** Om lag 3 000 av 37 000 linjer i kjernen (uten testene) og om lag 2 000 linjer i `src/` mister oppgaven sin. Det er anslag av lesing, og ingenting er slettet i en kopi. Målt i en kopi av kjernen: **653 av 4 610 kjernetester blir røde** når dokumentene slutter å virke, og **11** når tre av de fem utfallene i tema 2 rettes, med en grov retting. Byttet av varsel og det nye formatet er ikke målt.

## Temaene

### Det som avgjør utfallet

| Nr. | Regelen | Utfallet | I dag og nå, med et forløp | Radene |
| --- | --- | --- | --- | --- |
| 1 | **Bare et brev endrer utfallet** (OV-U150 punkt 1) | Faller | Et krav, svar, varsel eller en godtakelse i et dokument virker i dag fra datoen parten oppgir. *E-post der totalentreprenøren godtar avslaget 6.10, legges til. I dag er saken avsluttet. Nå er alt uendret* | DO-01 til DO-05, DO-14, DO-15, DO-17, DO-20, FO-03, FO-07, FO-08, FO-14, FR-01, FR-08, FR-09, FR-17, VE-02, SV-01 til SV-04, FM-01, FM-02 |
| 2a | **Har totalentreprenøren godtatt før, må de godta på nytt** (punkt 12, SU-10) | Endres | *Krav 100. Byggherren godkjenner 60, som godtas, og så 100. I dag sammenfall med en gang. Nå først når totalentreprenøren godtar* | VE-13, DO-37, FR-18, FR-19, BR-20, SV-20, FM-61 |
| 2b | **V8 hindrer ikke sammenfall** (SU-04) | Endres | *Regningsarbeid godkjennes med merknaden om at varselet etter 34.4 kom for sent. I dag ikke sammenfall. Nå sammenfall* | VE-12, BR-19, FM-59 |
| 2c | **Godtas innsigelsen etter 32.2, faller kravene bort** (SU-34) | Endres | *Byggherren sier at varselet kom for sent, og godkjenner ellers. Totalentreprenøren godtar. I dag står kravene, og sammenfallet virker igjen når byggherren svarer på nytt. Nå er kravene falt bort, og saken er åpen* | FO-10, SV-52, FO-12 (S2), K-19 og K-20 (S3) i [kontrollen](kontroll-av-kartleggingen.md) |
| 2d | **Et svar med krav om tilbud gir ikke sammenfall for kravposten** (OV-U115 punkt 5a) | Endres | *Byggherren ber om tilbud, og totalentreprenøren godtar svaret. I dag er kravet avgjort. Nå venter posten.* En feil fra før vedtakene om varslene | VE-14 |
| 2e | **Endringsordren fra løsningen er svaret på forholdet** (EO-U49 punkt 15 og 19) | Endres | *Byggherren har avslått forholdet, og det er betinget sammenfall om 100 000 kr. De sender endringsordren. I dag er sammenfallet fortsatt betinget. Nå er det ikke det* | FO-44 |
| 2f | **En endringsordre som godkjenner kravet, frafaller innsigelsen** (punkt 12) | Endres | *Innsigelse, og ellers 100. Endringsordren gir 100. I dag står innsigelsen. Nå er den frafalt* | VE-60, K-22 |
| 3 | **Påberopelsen kan trekkes også etter en godkjenning** (punkt 19) | Faller | *Byggherren godkjenner 5.10, og totalentreprenøren vil trekke 6.10. I dag avvises det* | FO-01, DO-19 |
| 3a | **Et trekk av påberopelsen eller et godtatt avslag avslutter saken for godt** (punkt 20, 59 B) | Endres | *Avslaget godtas 6.10. Byggherren godkjenner 8.10. I dag er saken åpen igjen. Nå avvises svaret* | FO-12, FO-35, FO-36, FO-38, DO-22, SV-72 |
| 4 | **Fristen endres bare av en endringsordre som er sendt** (EO-U77) | Endres | *Fristen er 30.6.2027. Sammenfall om 20 dager: i dag 20.7, nå 30.6 til endringsordren er sendt. En endringsordre på 20 dager uten sammenfall: i dag 30.6, nå 20.7.* Fullmakten skal fortsatt telle de godkjente dagene | FO-17, FO-18, FO-29, FR-07, FR-21, FR-22, SV-08, SV-12, SV-19 |

### Det som avgjør hva partene kan sende

| Nr. | Regelen | Utfallet | I dag og nå, med et forløp | Radene |
| --- | --- | --- | --- | --- |
| 5 | **Totalentreprenøren sier hvilke varsler hver kravpost, frist og påberopelse bygger på** (punkt 8–10) | Faller og mangler | Løsningen velger i dag det tidligste. Bare justerte enhetspriser og regningsarbeid har et valg. *Varsel 28.9, krav 3.10. Totalentreprenøren viser bare til kravet. I dag gjelder innsigelsen varselet 28.9. Nå kravet 3.10* | DO-07, DO-08, DO-13, DO-23 til DO-26, DO-54, DO-58, FO-15, FO-22, FR-14, FR-15, FR-25, FR-29, VE-01, VE-10, VE-18 til VE-20, VE-22, VE-30, VE-32, SV-24 til SV-27, SV-43, FM-16 til FM-25 |
| 6 | **Forholdet tas opp igjen i en ny sak, med varslene og forespørselen** (punkt 10 og 20) | Endres og mangler | *Varsel 3.10, trekk 6.10, ny sak 8.10. I dag må det nye kravet ha et nytt varsel. Nå kan det vise til 3.10, og forespørselen om varselet følger med* | FO-11, FO-50, DO-21, DO-91, FR-26, FR-55, VE-21, BR-44, SV-18, SV-73, FM-21, FM-74 til FM-76 |
| 7 | **Kort brev som bytter varsel eller retter datoen** (punkt 11) | Mangler | *Svaret 10.10 gjaldt varselet 3.10. Totalentreprenøren bytter til 28.9 i et kort brev. Svaret står og kan godtas.* En rettet dato etter kravet må avvises. Det gjør den ikke i dag | DO-55, DO-56, FO-23, FR-24, FR-32, FR-35, VE-31, VE-57, BR-43, SV-39, FM-28 |
| 8 | **Innsigelsen er en del av svaret** (punkt 12–14) | Faller og endres | *5.10: varselet kom for sent. 7.10: nytt svar uten innsigelsen. I dag avvises svaret. Nå er innsigelsen frafalt.* Byggherren må svare for hvert varsel, og kan si at det mangler | DO-09, DO-10, DO-27 til DO-29, DO-57, FO-24, VE-03 til VE-05, VE-15, VE-36, FR-05, BR-01, BR-11, BR-12, SV-21, SV-22, SV-40, SV-44, FM-44, FM-45, FM-48, FM-63 |
| 9 | **Innsigelsen gjelder kravpostene som bygger på varselet, eller noen av dem** (punkt 15) | Endres | *14 dager for overtakelsen og 5 for en delfrist, innsigelse bare for overtakelsen. I dag 0 / 6 / 14 og 0 / 5 / 5. Nå 0 / 6 / 14 og 5.* Regnestykket tåler alt tre, fire og fem tall. Det mangler ulikt antall for hver post | VE-11, VE-30, FR-13, FR-33, BR-16, BR-17, SV-41, VE-64, VE-65, FM-46, FM-47, FM-49 til FM-51, FM-64 |
| 10 | **Svar bare på varselet, så lenge ikke noe krav bygger på det** (punkt 16) | Faller og endres | *Varsel 3.10, krav 4.10. Svar bare på varselet 5.10 tas imot i dag. Nå avvises det* | DO-11, DO-30, DO-31, VE-06, VE-16, VE-17, FR-06, FR-16, FR-34, BR-05, SV-05, FM-43, K-21 |
| 10a | **Forespørselen gjelder ett varsel** («Forespørselen i V4») | Endres | *Forespørsel om stein, som begrunnes. Så varsles vinterarbeid. I dag kan byggherren ikke spørre om det. Nå kan de. Uten et varsel kan de ikke spørre* | FR-08, FR-38, FR-39, DO-75, FM-41 |
| 10b | **Kravet kan deles i flere kravposter for nedsatt produktivitet** (punkt 9, 61 A) | Mangler | *120 for betong og 80 for armering, hver med sitt varsel. I dag er det én post* | VE-33, FM-23 |
| 11 | **Vernet og følgen av et sent svar gjelder bare dagene som bygger på varselet det ble spurt om** («V4 og V3», VS-U147, 60 A) | Endres | *10 dager i svaret og 14 i neste krav. I dag kan byggherren ikke si at de fire nye kom for sent. Nå svarer de 10 / 14* | FR-10 til FR-12, FR-30, FR-31, FR-36, FR-40, SV-23, SV-42, FM-22, FM-26 |
| 12 | **Datoene kontrolleres, men avvises ikke** (punkt 17) | Faller | *Varselet er fra 20.9, og pålegget ble mottatt 25.9. I dag avvises det. Nå ber skjemaet om en kontroll* | DO-12, DO-60, FO-04, FO-05, FO-16, FO-20, FR-03, FR-04, FR-20, SV-47 |
| 13 | **Nye utgifter etter 34.1.3 kan varsles for seg, med hver sin dato** (V6, M1) | Endres | *Nedsatt produktivitet varsles 2.10 og nye utgifter 20.10. I dag avvises det andre varselet* | VE-22, VE-23, VE-35, DO-35, FR-28, FM-18, FM-31, FM-32 |

### Dokumentene, brevene og endringsordren

| Nr. | Regelen | Utfallet | Radene |
| --- | --- | --- | --- |
| 14 | **Lista over det som ikke er sendt som brev,** hva dokumentet gjelder, og å be om at det sendes (OV-U150 punkt 2–6) | Mangler | DO-38, DO-51 til DO-53, SV-35 til SV-38, FM-03, FM-15 |
| 15 | **Brevet sier hvor og når et standpunkt først ble gitt,** og hva dokumentet svarte på (punkt 3 og 13) | Mangler | DO-50, BR-41, BR-45, FO-21, SV-40, FM-10, FM-11 |
| 16 | **Endringsordren på papir** bare i skjemaet for ny endringsordre (punkt 7) | Faller som svar, og mangler i skjemaet | FO-02, DO-14, FO-25, SV-45, FM-06, FM-68. EO-U51 |
| 17 | **Flere utsagn i ett brev** fra totalentreprenøren (M5) | Mangler | DO-36, DO-59 |
| 18 | **Forseringssaken** viser trekket eller godtakelsen (KA-U95 og KA-U96) | Mangler. Sakstypen finnes ikke | FO-27, FO-28, FR-37, SV-46 |
| 19 | **Teksten sier ikke at partene er enige,** og ikke «ikke varslet» når et dokument sier noe annet | Endres | DO-38, SV-20, BR-19, FM-69 |

| 20 | **Godtakelsen og trekket sier hva de fører til,** og brevet lagrer det som data (prøven av brevene, F1, F2 og F4–F8) | Mangler | BR-20, BR-61, BR-71, FM-77, FM-78 |

**Uten egen rad:** To følger ble funnet av [kontrollen](kontroll-av-kartleggingen.md) og må tas med: sakslisten når kravene er falt bort og saken er åpen (K-19), og svaret bare på varselet i et trukket fristkrav (K-21).

## Feil i dagens kjerne som ikke kommer av vedtakene om varslene

Funnet av Codex og kjørt eller lest på nytt ([prøvingen](proeving-av-codex-g3.md)). De skal rettes uansett hvilken rekkefølge målbildet får.

| Rotårsaken | Eksempelet | Radene | Issuet |
| --- | --- | --- | --- |
| Bestridelsen, uenigheten og fristoppgjøret følger gruppen, ikke posten i endringsordren | Poster på 100 000 og 50 000 kr, krav på 130 000 mot den første. Uenigheten blir −20 000 kr, ikke +30 000 | FO-19, FO-49, DO-88, FM-79 | #3325 |
| Serveren leser ikke endringsordren for kjernen | En sak som bestrider en endringsordre, kan ikke opprettes | SV-67, SV-74 | #3506 |
| Sammenfall regnes som godtatt avslag når forsering kan velges | 14 av 14 dager godkjent subsidiært: ikke valget. 13 av 14: valget | FO-48, SV-64 | #3504 |
| Dager i en erstattet post telles i fullmakten | 10 dager erstattes av 14. Løsningen regner 24 | FR-53, SV-58 | #3505 |
| Et krav uten fast beløp er 0 kr i fullmakten | Regningsarbeid, og bare forholdet godkjennes: 0 kr | SV-59 | #818 |
| Svaret på varselet kontrolleres ikke som ja eller nei | «nei» som tekst gir full godkjenning | VE-49 | #3507 |
| Beløpet leses som et flyttall før kontrollen | 100.000000000000001 blir 100 kr | VE-62 | #3508 |
| Brevet med endringsordren følger ikke de siste vedtakene | Alltid pålegg. Kodene til kravene mangler. Et nytt svar gjentar ordren | BR-70, FO-41 | #3288, #3211 og #3509 |
| Ikke bygget ennå | Sak uten påberopelse, godtakelse av det siste avslaget, og godkjenningsflyten | FO-47, SV-56, SV-60, BR-69 | #1499, #3305, #818 og #3038 |

## Formatet og de lagrede sakene

**Må være inne før den første ekte saken,** fordi et sendt brev ikke kan få det etterpå ([formatet](formatet.md)):

1. Dokumentet som en egen art, så det ikke kan nå reglene (FM-01).
2. Varslene hver kravpost, frist og påberopelse bygger på, med bestemmelsen, stedet og den frosne datoen (FM-18 til FM-26).
3. Innsigelsen og tallene for hver kravpost og frist (FM-44 til FM-51, FM-57, FM-58 og FM-64).
4. Hvor og når et standpunkt først ble gitt, og hva dokumentet svarte på (FM-10 og FM-11).
5. Det brevet ikke skal fryse: sammenfallet, linjen og innsigelsene svaret ble lest med (FM-52, FM-61 til FM-63).
6. Alt en ny sak viser til i en avsluttet: saken, varselet, forespørselen, standpunktet og kravposten (FM-10, FM-21 og FM-74 til FM-76).
7. Hva godtakelsen og trekket fører til, som data (FM-77).

**Kan komme senere uten migrering:** det korte brevet, papirordren, forespørselen om et brev, og byggherrens egne varsler og krav (#2714).

**Ingen lagret sak må migreres.** Startjournalene, rapportprosjektet og de faste journalene lages på nytt av to skript. Handlingene i bevis-sakene, brukerforløpene og testradene må endres for hånd. Testmiljøet i Azure kan kastes etter ja fra oppdragsgiver. Basen kontrollerer ikke feltene, og bare `koe_api.skriv_hendelse` må endres, for den nye arten.

## Der kjernen har rett, og modellen ikke

Alle er kjørt i kjernen og lest i modellen på `40e0833`. Et trekk etter et godtatt avslag sto her, men etter 59 B har modellen rett: Saken er avsluttet, og trekket avvises. En annen økt retter dem i modellen, sammen med kravet om tilbud og V8.

| Forløpet | Kjernen | Modellen | Kilden |
| --- | --- | --- | --- |
| Byggherren godkjenner med innsigelsen etter 32.2. Totalentreprenøren sender en ny versjon, og vil så godta det gamle svaret | Avviser | Tar imot | Punkt 12 har bare unntak for det siste **avslaget** |
| En ny versjon av påberopelsen har en annen dato for pålegget | Avviser | Tar imot | Punkt 17 og MM-U59 |
| Totalentreprenøren retter en dato i en stengt sak | Tar imot | Avviser | OV-U150 punkt 7 |

**Modellen mangler,** og kjernen har: kravet om tilbud, V8, forholdet «endringsordre», «0» som nytt oppgjør (EO-U73) og datoen for utgiftene. For kravet om tilbud og V8 er utfallet i kjernen feil i dag (2b og 2d).

## Spørsmål om reglene

Besvart av orkestratoren som arbeidsvalg, og ikke av oppdragsgiver ([svarene med grunnene](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073002137)). Radene er rettet etter dem.

| Nr. | Svaret | Raden |
| --- | --- | --- |
| S1 | Frafaller byggherren pålegget og så godkjenner forholdet, er en ny versjon av påberopelsen ubesvart. Kjernen har rett | FO-37 |
| S2 | **Erstattet av [59 B](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074296313):** Saken er avsluttet når avslaget er godtatt, og et varsel tas ikke imot | FO-12, DO-22 |
| S3 | De kan ikke sende et nytt krav rett etter at innsigelsen etter 32.2 er godtatt. Modellen har rett | FO-10 |
| S4 | Endringsordren fra løsningen er svaret på forholdet. Modellen har rett | FO-44 |
| S5 | **Erstattet av [svaret på 58](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8073696661):** Forespørselen etter 33.6.2 gjelder ett varsel etter 33.4. Byggherren kan sende én for hvert varsel, så lenge totalentreprenøren ikke har krevd dager som bygger på det. Etter 59 B følger forespørselen og svaret varselet til den nye saken. Der kan de spørre om et nytt varsel, men ikke om det samme | FR-55 |
| S6 | Byggherren kan ikke si at varselet etter 34.3.3 kom for sent, og ellers avslå justeringen. Modellen har rett | VE-64 |
| S7 | Byggherren kan avslå en oppgjørsform uten å mene en annen. Modellen har rett | VE-65 |
| S8 | Beskrivelsen av justeringen får ikke noe felt nå | FM-58, BR-58 |
| S9 | En sak endringsordren omfatter, viser bare fristen etter endringsordrene | SV-19 |

De små spørsmålene om skjemaene og brevet står i [målbildet](spoersmaal-til-oppdragsgiver.md). SK-12 og VS-U93 punkt 5 strider mot de nye vedtakene og tas i vedtaks-PR-en (#3501).

## Hvordan det er gjort

- Sju lesere tok hvert sitt område og kjørte forløp i kjernen der de var usikre. En åttende leser [kontrollerte skjøtene](kontroll-av-kartleggingen.md): 36 av radene med «Står» ble prøvd, og 33 holdt. Alle de ti påstandene om kjørte forløp holdt. Rettingene er ført inn i filene.
- **Ikke kontrollert:** Ingenting er prøvd i nettleseren, basen eller testmiljøet i Azure. De store komponentene i Varden er lest i utdrag. Linjetallene for det som faller, er anslag, og kolonnen «Tester» sier hvilke filer som treffes, ikke hvilke tester som blir røde.
