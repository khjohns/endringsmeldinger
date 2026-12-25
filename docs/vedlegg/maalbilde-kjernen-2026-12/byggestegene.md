# Byggestegene, som utkast til issues

25.12.2026. TE er totalentreprenøren, BH er byggherren. **Issuene opprettes ikke før oppdragsgiver har godkjent målbildet.** Måten er [hele forløp i en ny mappe](byggemaaten.md). Radene hvert steg dekker, står i [stegene-radene.md](stegene-radene.md).

**Hvert steg har et forløp som virker fra skjema til visning:** skjema, sending, lagring, ny lesing, brev og visning, i [testbyggingen](byggemaaten.md#testbyggingen). Et steg er ikke ferdig fordi kjernen er grønn.

## Oversikten

| Steget | Forløpet som virker | Etter | Rader |
| --- | --- | --- | --- |
| 0. Forarbeidet | Sammenligningsgrunnlaget er lagret, og registeret kan ha flere prøver | Kan starte nå | – |
| **1. Den første hele saken** | TE oppretter saken, BH svarer på forholdet, TE godtar. **Avgjør byggemåten** | Målbildet og navnene er godkjent | 452 |
| 2. Dokumentene, datoene og den avsluttede saken | TE legger til en e-post, viser til den som varsel, og retter datoen | 1 | 201 |
| 3. Vederlaget | TE krever, BH svarer med to innsigelser, TE godtar | 2 | 352 |
| 4. Fristen | BH ber om dagene, TE krever dem, BH svarer | 2, og fellesdelen i 3 | 126 |
| 5. Flere saker | TE avslutter en sak og tar forholdet opp igjen i en ny, med varselet og forespørselen | 3 og 4 | 34 |
| 6. Endringsordren, fristdatoen og fullmakten | BH godkjenner og sender en endringsordre, og fristen flyttes | 3 og 4 | 122 |
| 7. Endringsordren på papir | BH legger inn en endringsordre på papir, også for en avsluttet sak | 5 og 6 | 52 |
| 8. Bestridelsen, fradragene og rapporten | TE bestrider en post i en ny sak, og BH erstatter den | 6 | 237 |
| 9. Sluttkontrollen, og prøven av byttet | Alle forløpene i én base, byttet og tatt tilbake på en kopi | 7 og 8 | Alle |
| 10. Byttet | De samme forløpene i den vanlige løsningen | 9, og ja fra oppdragsgiver | – |

- **3 og 4 kan gå samtidig** når det felles er på plass: kravversjonen, varselet med ID, kravposten, svaret i ledd og godtakelsen. Det bygges først i steg 3.
- **6 kan starte før 5 er ferdig.** 7 trenger begge.
- **330 rader i serveren og basen endres ikke,** og 66 er forseringen og godkjenningen, utenfor stegene.
- **Godkjenningen (#818)** er et eget arbeid. Grensen mot den er med fra steg 1: Hvem som kan sette stempelet, hva som ble godkjent, og hva som kontrolleres på nytt når brevet sendes.

## Felles for alle issuene

Milepæl «Første ekte sak». Hver PR i steg 1–8:

1. har én commit med modulene flyttet uendret, og så endringene
2. flytter testene, feilinnføringene og radene i `LESBART` for modulene
3. fører `bygget` i registeret, med en prøve for hvert lag i `proeves`
4. kjører forløpene fra modellen, og de lagrede sakene steget kan lese
5. har skjermbilder av forløpet i testbyggingen, og `uu.mjs` er grønn
6. avviser det som ikke er bygget ennå, med en egen kode

**En prøve av en avvisning har alltid et par:** Den samme handlingen godtas når bare én ting er ulik. Ellers kan den være grønn fordi sporet ikke er bygget.

## Fem regler som kan gå tapt

Alle radene kan være krysset av, og regelen likevel være borte. Disse fem har en navngitt prøve.

| Regelen | Hvordan den kan forsvinne | Prøven | Steg |
| --- | --- | --- | --- |
| **Et dokument har alltid en fil** (OV-U153) | Dokumentet endrer ikke utfallet, og ingen merker at filen mangler | Skjemaet, serveren og leseren avviser hver for seg et dokument uten fil. Det samme med et notat godtas (N66) | 2 |
| **BH svarer på varselet i svaret på kravet** (VS-U146 punkt 16) | `standpunkter.ts` er merket uendret, uten rader, og lar BH svare på varselet alene | BH svarer på varselet alene før kravet, og det godtas. Etter kravet avvises det. Fila leses, og kopieres ikke uendret | 3 |
| **Avslag på justeringen, og et sent varsel** (VS-U158) | De to virker hver for seg, men sammen blir de avvist, står i feil rekkefølge eller blir et beløp | N65, RS-46 og CF-21: kjernen, det lagrede svaret og brevet sier det samme, uten beløp | 3 |
| **BH kan alltid vise til forespørselen** (VS-U157) | En kontroll som bare følger varslene i kravet, skjuler innsigelsen | N64: BH spør om varsel A, TE krever på B. Skjemaet tilbyr innsigelsen, og begge ser hva BH spurte om | 4 |
| **Dagene i en post som er erstattet** (SU-54 og EO-U77) | Prøvene bruker kroner, og skjemaet eller fullmakten regner på sin egen måte | 10 dager i en sendt endringsordre, bestridt, og 14 godkjent, men ikke sendt. Skjemaet, fullmakten og brevet sier 10 til den nye er sendt, og så 14. Prøves med dager, igjen på papir med en avsluttet sak | 6 og 7 |

---

### Steg 0: Lagre sammenligningsgrunnlaget, og la registeret ha flere prøver

**Hva:** Journalene, brevteksten og rapporttallene slik dagens kjerne lager dem, lagret før noe lages på nytt. `proeves` i registeret. [Resten som kan starte nå](#kan-starte-før-målbildet-er-godkjent).
**Forventede resultater:** 1. Hvert av de 194 lagrede forløpene har beløpene, dagene og brevteksten med. 2. En rad med `proeves` og én manglende prøve gjenstår. 3. Et forløp som ikke kan uttrykkes i det nye formatet, står i en liste med regelen det prøvde.

### Steg 1: Bygg den første hele saken i den nye kjernen, og avgjør byggemåten

**Forløpet:** TE oppretter en sak om et pålegg, og viser til et varsel i en e-post (N24). BH godkjenner forholdet, men mener at varselet mangler. BH svarer på nytt, og mener nå at det kom for sent. TE godtar det siste svaret.
**Hva:** Typene, leseren, utfallsdelen, sendingen, brevet, opprettelsen i serveren og basen, og skjemaene og visningen for forholdet. Bare det forløpet trenger.
**Fasit:** VS-U146 punkt 12, 17 og 19, SU-31 til SU-38 og SU-45, og [formatet](formatet.md).
**Forventede resultater:**
1. Forløpet går igjennom i testbyggingen, med innlogging, base, PDF og ny lesing.
2. E-posten, fila, punktet i den og påberopelsen lagres i én transaksjon. En feil underveis etterlater ingenting.
3. Å godta det første svaret avvises etter at det siste er sendt. Det siste kan godtas i samme prøve.
4. Utfallet er likt modellen i alle de korte forløpene om forholdet.
5. Et dokument kan ikke nå utfallsdelen. En test viser at det gir en typefeil.
6. Brevet med to underskrivere har begge, og `godkjenning` i en kommando avvises.
7. **Resultatet sier hvilke filer i `server/` og `src/` som måtte kopieres, hvor mange moduler som fulgte med, og om mappa beholdes.** Orkestratoren avgjør før steg 2.

**Prøves senere:** SU-41 trenger endringsordren (6), SU-46 til SU-48 dokumentene (2), SU-49 til SU-50c flere saker (5 og 7), og SU-51 til SU-54 kravene (3, 4 og 6).

### Steg 2: Bygg dokumentene, datoene og den avsluttede saken

**Forløpet:** TE legger til en e-post i saken. BH ber i et innlegg om å få den som brev. TE bytter varselet til e-posten, og retter så datoen. TE trekker påberopelsen, og saken tar bare imot det punkt 20 tillater.
**Fasit:** OV-U150 punkt 1–6, OV-U153, VS-U146 punkt 10, 11, 17 og 20, MM-U68, SU-46 til SU-48.
**Forventede resultater:** 1. Ingen dokumenter endrer utfallet, prøvd ved å sette inn et dokument mellom hver hendelse i de korte forløpene. 2. Et dokument uten fil avvises i skjemaet, serveren og leseren. 3. Et dokument sendes ikke til Catenda som et brev. 4. Rettingen gjelder varselet i hele saken, og brevene som er sendt, står uendret. 5. Lista viser punktene ingen brev viser til. 6. Datoen kan korrigeres etter et godtatt avslag, men ikke etter et trekk. 7. #3481, #3490 og #3492 kan ikke gjenskapes.

### Steg 3: Bygg vederlaget, med svaret i ledd

**Forløpet:** TE krever for nedsatt produktivitet. BH mener at begge varslene kom for sent, og oppgir tre beløp. TE ser «Krevd» og «Godtatt» og godtar.
**Hva:** Det felles for kravene først. Så oppgjørsformene, enhetsprisene, regningsarbeid, rigg og drift, tilbudet og akseptfristen.
**Fasit:** VS-U146 punkt 8–16, VS-U158, RS-radene for vederlaget, OV-U115, #3413 og #3432.
**Venter på:** [Skissene](skjemaene-som-maa-skisseres.md) av kravet, svaret og godtakelsen.
**Forventede resultater:** 1. RS-radene for vederlaget er prøvd i kjernen, og ett forløp for hver form også i brevet. 2. Godtakelsen har alle innsigelsene i svaret (CF-1). 3. N65, RS-46 og CF-21 går igjennom, uten beløp. 4. Svaret på varselet alene avvises etter at et krav bygger på det. 5. Et svar som verken er ja eller nei, avvises (#3507). 6. En kravpost kan ikke forsvinne uten å trekkes. 7. To ulike utfall får aldri det samme brevet.

### Steg 4: Bygg fristen, med forespørselen i den samme saken

**Forløpet:** TE varsler om stein og vinterarbeid. BH ber om dagene for stein. TE oppgir når de mottok forespørselen, og krever 11 dager. BH fordeler dagene på varslene. TE godtar.
**Fasit:** «V4 og V3», VS-U149, VS-U154 til VS-U157, RS-radene for fristen, og [arbeidsvalget om når forespørselen er mottatt](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8077280382).
**Venter på:** Skissen av fristskjemaet.
**Forventede resultater:** 1. N64 går igjennom fra skjema til visning. 2. Innsigelsene etter 33.6.1 og 33.6.2 hindres aldri når forespørselen er i et brev. 3. Oppgir ikke TE når de mottok forespørselen, står det når den ble sendt, og at det er sendedatoen. 4. En begrunnelse med bare mellomrom avvises, og dagene legges ikke til to ganger (#3513). 5. −3 og 2,5 dager avvises.

### Steg 5: Bygg den nye saken og varselet som brukes i flere saker

**Forløpet:** BH ber om dagene for stein. TE svarer ikke, og trekker påberopelsen. TE tar forholdet opp igjen i en ny sak, med varselet og forespørselen (N49).
**Fasit:** VS-U146 punkt 10 og 20, VS-U151, GR-U40 punkt 9, SU-49 til SU-50b.
**Forventede resultater:** 1. N48, N49, N53 og N58 går igjennom gjennom serveren. 2. Serveren finner og låser alle sakene som bruker varselet, ikke bare dem saken selv viser til. TEs krav i én sak og BHs forespørsel i en annen sendes samtidig, i begge rekkefølger, og bare ett utfall er mulig (N53d). 3. Svaret på forespørselen følger med også når det står i en tredje sak (CF-4). 4. Et varsel fra et annet prosjekt avvises, og svaret røper ikke om saken finnes. 5. Det samme dokumentet i to saker har de samme varslene (CF-7).

### Steg 6: Bygg endringsordren, fristdatoen og fullmakten

**Forløpet:** BH godkjenner kravene i to saker, og sender én endringsordre etter godkjenning. Sakene stenges, og fristdatoen flyttes.
**Fasit:** EO-U49, EO-U71, EO-U77, GFK-U34 til GFK-U38, SU-41 og SU-51 til SU-54.
**Forventede resultater:** 1. **10 dager, bestridt og erstattet med 14:** Skjemaet, fullmakten og brevet bruker 10 til den nye er sendt, og så 14. Bestridelsen legges inn direkte i prøven til steg 8 er bygget. 2. Dagene for to frister med samme navn havner på riktig frist (CF-12). 3. En delvis godkjenning uten svar på forholdet flytter ikke fristen i andre saker (#3496). 4. Dagene i en erstattet post telles én gang (#3505). 5. Et fradrag uten beløp bruker ikke av fullmakten, og en post uten beløp gjør det (CF-10). 6. Hvert krav inngår i en post eller avslås. 7. Kodene til kravene står ved hver sak (#3509).

### Steg 7: Bygg endringsordren på papir

**Forløpet:** BH legger inn en endringsordre på papir med vedlegget. En annen person godkjenner registreringen. Den stenger én sak, og gjelder også en som er avsluttet.
**Fasit:** OV-U150 punkt 7, EO-U49 punkt 51–58, EO-U77, EO-U78, #3000.
**Forventede resultater:** 1. Uten vedlegg eller godkjenning avvises den. 2. Dagene gjelder fra datoen den ble sendt, også for en avsluttet sak, og prøven med 10 og 14 dager i steg 6 går igjennom på papir. 3. En sak som bestrider en post den ikke sier noe om, står åpen. 4. Den blir ikke sendt på nytt til Catenda. 5. Den samme kommandoen to ganger gir én endringsordre.

### Steg 8: Bygg bestridelsen, fradragene og rapporten

**Forløpet:** BH trekker fra 100 000 kr. TE krever at det skal være 60 000 kr. BH avslår. TE bestrider avslaget i en ny sak, og BH sender en endringsordre som erstatter posten.
**Fasit:** EO-U54, EO-U58, EO-U72 til EO-U76, regnetabellen BP, SL-22 og SL-23, OV-U33, #3325.
**Hva:** Her mangler mest: 224 av 237 rader er ikke i modellen eller prøven, eller bare delvis.
**Forventede resultater:** 1. BP-01–BP-10, SL-22 og SL-23 er prøvd. 2. Bestridelsen sier hvilken post som står bak avslaget (#3506). 3. Rapportprosjektet gir de samme tallene som i steg 0, eller hver forskjell har et vedtak. 4. En delvis godkjenning vises med forutsetningen om forholdet. 5. Ingen regel leser visningen.
**Merk:** Kan deles i to PR-er: bestridelsen med fradragene, og rapporten med sakslisten.

### Steg 9: Kontroller alt, og prøv byttet og veien tilbake

**Forløpet:** Alle forløpene i stegene kjøres etter hverandre i én base. Så prøves byttet på en kopi av løsningen med egen base, og tas tilbake.
**Forventede resultater:** 1. Ingen rad i registeret gjenstår, og ingen er et spørsmål. 2. Ingen modul og ingen feilinnføring står for tur. 3. Grunnlaget fra steg 0 er sammenlignet, og hver forskjell har et vedtak. 4. En annen språkmodell har prøvd reglene i kjernen som ikke hadde noen test. 5. **Byttet er tatt tilbake på kopien, før noe brev er levert:** koden, basen og leveringsoppdragene. En `git revert` tar bare tilbake koden. 6. Rekkefølgen for byttet og for å gå tilbake er skrevet ned, etter skillen `utrulling`.

### Steg 10: Bytt til den nye kjernen

**Hva:** `nykjerne/` blir `kjerne/`, dagens kjerne slettes, og de lagrede sakene lages på nytt. Testmiljøet får en ny base, etter ja fra oppdragsgiver.
**Forventede resultater:** 1. De samme forløpene går igjennom i den vanlige løsningen, med skjermbilder. 2. Alle feilinnføringene er kjørt. 3. Ingen brev leveres før kontrollen er ferdig, så byttet kan tas tilbake slik det er prøvd i steg 9. 4. Registeret over særreglene slettes.

## Kan starte før målbildet er godkjent

Ingenting her kastes hvis målbildet endres.

| Arbeidet | Omfang |
| --- | --- |
| **#3506:** Lagringen av en henvisning mellom saker mangler opplysninger bestridelsen trenger | Serveren og en migrasjon. Én PR |
| **#3508 og #3512:** Lesingen av tallet i kroppen, og topictypen | Serveren. En liten PR for hver |
| **Skissene** av de sju skjemaene | En økt for hver, etter [lista](skjemaene-som-maa-skisseres.md). Kravet, svaret og godtakelsen først |
| **Sammenligningsgrunnlaget:** journalene, brevene og rapporttallene slik de er i dag | Et skript og de lagrede filene. Én PR |
| **Prøver av skriveveien i basen:** opprettelse, filer, gjentatt og samtidig sending, og levering | Tester mot testbasen, uten ny kode. Én eller to PR-er |
| **Tester for radene uten test** som er med videre | 239 i kjernen og 81 i serveren og basen. Begynn med serveren og basen, og med reglene i kjernen som er like. En regel som endres, prøves i steget sitt |

**Venter på godkjenningen:** formatet, navnene, migrasjonen for de nye hendelsestypene og alt i `nykjerne/`.

## Issuene som finnes

| Issuet | Hva med det |
| --- | --- |
| #3413 og #3432 | **Steg 3 og 4** |
| #3481, #3490 og #3492 | **Steg 2.** Alle tre skyldes at et dokument virker fra datoen det har. Med OV-U150 punkt 1 finnes ikke feilen |
| #3496, #3505 og #3509 | **Steg 6.** Visningen av #3496 i steg 8 |
| #3507 | **Steg 3** |
| #3511 | **Steg 1** |
| #3513 | **Steg 4** (tom begrunnelse, og dagene to ganger) og **6** («avslått» for 0 kr) |
| #3506, #3508 og #3512 | **Rettes nå** |

**Ingen av kjernefeilene rettes i dagens kjerne.** De ville blitt rettet to ganger, og ingen bruker løsningen. Skal den vises fram før byttet, bør #3509 og #3513 vurderes på nytt.

**Bør gjennomgås når målbildet er godkjent** (bare titlene er lest): #3293, #3294, #3347, #3370, #3448 og #3449 bygger på regler som er endret av OV-U150 og VS-U146.
