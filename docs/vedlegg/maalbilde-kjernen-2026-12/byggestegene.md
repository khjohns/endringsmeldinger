# Byggestegene, som utkast til issues

25.12.2026. **Issuene opprettes ikke før oppdragsgiver har godkjent målbildet.** Måten er [modul for modul i en ny mappe](byggemaaten.md). Hvilke rader i [lista](https://github.com/khjohns/endringsmeldinger/blob/claude/saerregler-3498/docs/vedlegg/saerregler-kjernen-2026-12/README.md) hvert steg dekker, står i [stegene-radene.md](stegene-radene.md).

## Oversikten

| Steget | Etter | Kan gå samtidig med | Filene som deles |
| --- | --- | --- | --- |
| 1. Formatet og utfallet | Målbildet og navnene er godkjent, modellen er ferdig, og lista står på `main` | 9a | `typer.ts`, `format/` |
| 2. Rammen for brevene | 1 | 9a | `kommandoer/skriving.ts`, `frosset/` |
| 3. Forholdet | 2 | 9a | `spor/forhold/` |
| 4. Vederlaget | 3 | 5, 6 | `spor/vederlag/`, `regler/vederlag.ts` |
| 5. Fristen | 3 | 4, 6 | `spor/frist/`, `regler/frist.ts` |
| 6. Dokumentene, datoene og den nye saken | 3 | 4, 5 | `format/leser.ts`, `utledning/` |
| 7. Endringsordren og bestridelsen | 4 og 5 | 8, 9b, 10 | `kommandoer/poster.ts`, `spor/frist/utledning.ts` |
| 8. Visningen, sakslisten og rapporten | 4, 5 og 6 | 7, 9b, 10 | `utledning/visning.ts` |
| 9a. Basen | Målbildet er godkjent | 1–6 | `database/` |
| 9b. Serveren | 6 og 9a | 7, 8, 10 | `server/saker.ts`, `server/kommandoer.ts` |
| 10. Skjemaene | Skissene, 4, 5 og 6 | 7, 8, 9b | `src/lib/components/varden/` |
| 11. Avkryssingen | 1–10 | – | Lista |
| 12. Byttet | 11 | Ingenting | Alt |

- **4, 5 og 6 deler tabellene som slår opp i sporet,** og `LESBART`. Den som merges sist, fletter.
- **Skissene kan starte med en gang.** De er det som avgjør hvor lang tid steg 10 tar.
- **Godkjenningen (#818) og forseringen** er utenfor, men må være klare før den første ekte saken når milepælen sier det. Formatet har plass til godkjenningen fra steg 1.

## Felles for alle issuene

Milepæl «Første ekte sak». Steg 1–8 og 11 har laget `kjerne`, 9 har `server-og-levering` og `database`, 10 har `skjema-og-visning`, og 12 har alle. Alle unntatt 1 og 9a får `venter-på-rekkefølge`. Hver PR i steg 1–8:

1. har én commit med modulene flyttet uendret, og så endringene
2. flytter testene, feilinnføringene og radene i `LESBART` for modulene
3. krysser av radene i lista, med testen eller grunnen
4. kjører forløpene fra modellen, og de lagrede sakene steget kan lese

---

### Steg 1: Skriv formatet og utfallsdelen i den nye kjernen, prøvd mot modellen

**Hva:** `nykjerne/` med typene, leseren og ett format, og utfallsdelen. Vakten for flyttede moduler og oppsettet i CI.
**Fasit:** [formatet](formatet.md), OV-U150, VS-U146, og [modellen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8076666543).
**Forventede resultater:** 1. Alle forløpene i `proeven/formatforloepene.ts` leses av den ekte leseren. 2. Utfallet er likt modellen i alle de korte forløpene, i CI. 3. Et dokument kan ikke nå utfallsdelen, og en test viser at det gir typefeil. 4. Hver feil i leseren har en feilinnføring. 5. Kopien i CI er grønn, og `kjerne/` er uendret.
**Merk:** Prøven av kjernen er ikke utgangspunktet for kontrollene. Tolv avvik i den står i lista. Oversettelsen fra modellen til formatet (114 linjer) er et eget ledd som kan ta feil, og trenger egne feilinnføringer.

### Steg 2: Flytt rammen for brevene til den nye kjernen

**Hva:** Sendingen, kontrollen av samtidige svar, brevhodet med to underskrivere, blanketten, tråden og tekstdelene sporene deler. Størst risiko, for alle sporene bygger på den.
**Fasit:** LV-U88, LV-U100, GFK-U34 punkt 5 og 6, og radene fra KO, SK og TK.
**Forventede resultater:** 1. Et brev med to underskrivere har navn og stilling, og et brev uten godkjenning har bare avsenderen. 2. Den som svarer på et gammelt svar, stoppes (KO-48). 3. Et tegn PDF-en ikke kan vise i brevhodet, avvises før brevet sendes (#3511). 4. En handling for et spor som ikke er flyttet, avvises med en egen kode.

### Steg 3: Flytt forholdet, trekket og den avsluttede saken

**Hva:** Påberopelsen med varselet etter 32.2 og datoen, svaret, godtakelsen og trekket, og at saken er avsluttet. Første hele forløp i den nye kjernen.
**Fasit:** VS-U146 punkt 12, 17, 19 og 20, tabellene SU-31 til SU-54 og GP-21 til GP-30.
**Forventede resultater:** 1. Alle radene over er tester. 2. To ulike utfall får aldri det samme brevet, prøvd i CI for forholdet. 3. Etter et trekk eller et godtatt avslag tar saken bare imot det punkt 20 tillater.

### Steg 4: Flytt vederlaget, med varslene for hver kravpost og svaret i ledd

**Hva:** Kravet, svaret, innsigelsene, enhetsprisene, regningsarbeid, akseptfristen og brevene. Vises i demoruta.
**Fasit:** VS-U146 punkt 8–16, 72 B, RS-tabellene, #3413 og #3432.
**Forventede resultater:** 1. RS-radene for vederlaget er tester. 2. Et svar som verken er ja eller nei, avvises (#3507). 3. En kravpost kan ikke forsvinne uten å trekkes. 4. Brevet sier det samme som det som er lagret, i alle tilfellene.

### Steg 5: Flytt fristen, med forespørselen og opplysningen om den

**Hva:** Kravet, varslene etter 33.4 og 33.6.1, forespørselen, svaret, fordelingen av dagene, og det løsningen viser om forespørselen.
**Fasit:** «V4 og V3», VS-U151, VS-U154 til VS-U156, 71 B.
**Forventede resultater:** 1. Innsigelsene etter 33.6.1 og 33.6.2 hindres aldri når kravet står og forespørselen er i et brev. 2. N46–N63 og NY-4 til NY-9 er tester. 3. En begrunnelse med bare mellomrom avvises (#3513). 4. −3 og 2,5 dager avvises.

### Steg 6: Flytt dokumentene og datoene, og bygg den nye saken om det samme forholdet

**Hva:** Dokumentet uten virkning, punktene i det, lista over det som ikke er sendt, varselbyttet i et kort brev, innlegg, vedlegg, korrigeringer, og den nye saken med varslene og forespørselen fra den gamle.
**Fasit:** OV-U150 punkt 1–6, VS-U146 punkt 10, 11, 17 og 20, 73 B.
**Forventede resultater:** 1. Ingen dokumenter endrer utfallet, prøvd ved å sette inn dokumenter mellom hver hendelse i de korte forløpene. 2. Et dokument kan legges til også når saken ikke er forstått. 3. N48, N49, N53 og N58 går igjennom med to saker. 4. Lista viser punktene ingen brev viser til.

### Steg 7: Flytt endringsordren, også på papir, bestridelsen, fristdatoen og fullmakten

**Hva:** Det steget der mest mangler: 197 av 210 rader er ikke i modellen eller prøven.
**Fasit:** EO-U49, EO-U73 til EO-U78, regnetabellen BP, #3000, #3325.
**Forventede resultater:** 1. BP-01–BP-10, SL-22 og SL-23 er tester. 2. En endringsordre på papir gir dagene fra datoen den ble sendt, også for en avsluttet sak. 3. Dagene i en erstattet post telles én gang (#3505), og en delvis godkjenning uten svar på forholdet flytter ikke fristen i andre saker (#3496). 4. Kodene til kravene står ved hver sak (#3509). 5. Hvert krav inngår i en post eller avslås (EB-19).
**Merk:** Kan deles i to PR-er: endringsordren med fristen, og bestridelsen med fradragene.

### Steg 8: Flytt visningen, sakslisten, rapporten og forholdslista

**Fasit:** OV-U33, radene i lista, #3496.
**Forventede resultater:** 1. Rapportprosjektet gir de samme tallene som før, eller hver forskjell har et vedtak. 2. En delvis godkjenning vises med forutsetningen om forholdet. 3. Ingen regel leser visningen (arkitekturtesten).

### Steg 9: Gjør basen og serveren klare

**9a, basen:** Hendelsestypene for dokumentet og papirordren, artene `tatt_opp_i_ny_sak` og bestridelsen (#3506, D1-108) i én migrasjon, og `skriv_hendelse`. Endrer ikke det dagens kjerne gjør.
**9b, serveren:** Henter forespørselen og kravene på varselet fra de andre sakene, stempler godkjenningen, og leverer de nye hendelsestypene.
**Forventede resultater:** 1. En sak i den nye formen lagres og leses gjennom `skriv_hendelse`, ikke rett i tabellen. 2. Et varsel fra en sak i et annet prosjekt avvises, og svaret røper ikke om saken finnes. 3. `godkjenning` i en kommando avvises. 4. Byggherren kan ikke be om dager som er krevd i en annen sak (N53d). 5. PDF-en og Catenda får brevet, prøvd i `saksrute.ts` ved byttet.

### Steg 10: Bygg skjemaene på den nye kjernen

**Hva:** Kravskjemaene, svarskjemaene, dokumentet, det korte brevet og endringsordren på papir, i demoruta.
**Venter på:** [Skissene](skjemaene-som-maa-skisseres.md), godkjent av oppdragsgiver.
**Forventede resultater:** 1. Forløpet i hver skisse går igjennom i demoruta. 2. De 54 radene, og reglene som bare finnes i skjemaene, er krysset av. 3. Fristskjemaet legger ikke dager til to ganger (#3513). 4. `uu.mjs` er grønn.

### Steg 11: Kryss av hver rad i lista før byttet

**Hva:** Tellingen kjøres på nyeste `main`. Ingen ny kode, bare det som mangler.
**Forventede resultater:** 1. Hver av radene har testen i den nye kjernen, eller grunnen til at den er borte. 2. Ingen modul og ingen feilinnføring står for tur. 3. De 342 lagrede sakene og bevis-sakene er kjørt i begge kjernene, og hver forskjell har et vedtak. 4. En annen språkmodell har prøvd de 294 radene i kjernen som ikke hadde noen test.

### Steg 12: Bytt til den nye kjernen

**Hva:** `nykjerne/` blir `kjerne/`, visningen og serveren følger med, og de lagrede sakene lages på nytt.
**Forventede resultater:** 1. Forløpene går igjennom i den ekte saksruta med innlogging, base og levering, med skjermbilder. 2. Alle feilinnføringene er kjørt. 3. Byttet kan tas tilbake med én revert. 4. Testmiljøet får en ny base, etter ja fra oppdragsgiver.

## Issuene som finnes

| Issuet | Hva med det |
| --- | --- |
| #3413 | **Steg 4 og 10** |
| #3432 | **Steg 1, 4 og 5** |
| #3481, #3490 og #3492 | **Steg 6.** Alle tre skyldes at et dokument virker fra datoen det har. Med OV-U150 punkt 1 finnes ikke feilen |
| #3496 | **Steg 7 og 8** |
| #3505 og #3509 | **Steg 7** |
| #3507 | **Steg 4** |
| #3511 | **Steg 2** |
| #3513 | **Steg 5** (tom begrunnelse), **7** («avslått» for 0 kr) og **10** (dagene to ganger) |
| #3506 | **Rettes nå,** med migrasjonen i 9a. Feilen er i serveren og basen, og de står |
| #3508 og #3512 | **Uavhengige. Rettes nå.** Lesingen av tallet i kroppen og topictypen har ikke noe med kjernen å gjøre |

**Ingen av kjernefeilene rettes i dagens kjerne.** De ville blitt rettet to ganger, og ingen bruker løsningen. Skal den vises fram før byttet, bør #3509 og #3513 vurderes på nytt.

**Bør gjennomgås når målbildet er godkjent** (bare titlene er lest): #3293, #3294, #3347, #3370, #3448 og #3449 bygger på regler som er endret av OV-U150 og VS-U146.
