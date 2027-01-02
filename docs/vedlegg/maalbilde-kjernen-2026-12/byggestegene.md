# Byggestegene, som utkast til issues

26.12.2026. TE er totalentreprenøren, BH er byggherren. Oppdragsgiver sa ja til å bygge 26.12 ([8090686451](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090686451)). Måten er [å endre dagens kode der den står, på `main`](byggemaaten.md), ett helt forløp og ett spor om gangen. [Planen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8091221368) sier hvordan stegene deles i issues. Radene hvert steg dekker, står i [stegene-radene.md](stegene-radene.md).

**Hvert steg har et forløp som virker fra skjema til visning:** skjema, sending, lagring, ny lesing, brev og visning, i den vanlige løsningen. Et steg er ikke ferdig fordi kjernen er grønn.

## Oversikten

| Steget | Forløpet som virker | Etter | Rader |
| --- | --- | --- | --- |
| 0. Forarbeidet | Sammenligningsgrunnlaget er lagret, og registeret kan ha flere prøver | Kan starte nå | – |
| **1a. Den første hele saken** | TE varsler og oppretter saken, BH avslår forholdet, TE godtar, og saken er avsluttet | 0, og [godkjenningen av ett svar](#godkjenningen-818) | 458 for 1a og 1b |
| 1b. Grensene i den første saken | Varselet står i en e-post, BH svarer to ganger, og TE godtar det siste svaret | 1a | Som 1a |
| 2. Dokumentene, datoene og den avsluttede saken | TE legger til en e-post, viser til den som varsel, og retter datoen | 1b | 201 |
| 3. Vederlaget | TE krever, BH svarer med to innsigelser, TE godtar | 2 | 353 |
| 4. Fristen | BH ber om dagene, TE krever dem, BH svarer. TE kan velge forsering | 2, og fellesdelen i 3 | 129 |
| 5. Flere saker | TE avslutter en sak og tar forholdet opp igjen i en ny, med varselet. Begge viser til forespørselen i den gamle | 3 og 4 | 34 |
| 6. Endringsordren, fristdatoen og fullmakten | BH godkjenner og sender en endringsordre, og fristen flyttes | 3 og 4 | 123 |
| 7. Endringsordren på papir | BH legger inn en endringsordre på papir, også for en avsluttet sak | 5 og 6 | 52 |
| 8. Bestridelsen, fradragene og rapporten | TE bestrider en post i en ny sak, og BH erstatter den | 6 | 237 |
| 9. Sluttkontrollen | Alle forløpene i én base, og ingen test står til side | 7 og 8 | Alle |

- **3 og 4 kan gå samtidig** når det felles er på plass: kravversjonen, varselet med ID, kravposten, svaret med leddene, og godtakelsen. Det bygges først i steg 3.
- **6 kan starte før 5 er ferdig.** 7 trenger begge.
- **330 rader i serveren og basen endres ikke,** og 55 gjelder godkjenningen og forseringssaken. [Hver av dem har en ansvarlig og et tidspunkt](stegene-radene.md#radene-uten-et-steg).
- **Et avvik mellom kjernen og modellen vurderes konkret,** og vedtaket gjelder til det er endret ([byggemåten](byggemaaten.md#hva-som-er-fasit)). Moteksemplene fra kontrollene av modellen er egne prøver i steget de gjelder. **Prøvene fra kontroll nr. 2** står i stegene med nummeret fra [utfallet](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090661433). C er Codex, og G er Gemini. Modellen og prøvene i `proeven/` rettes ikke.
- **Force majeure (punkt 33.3) er ikke med i noe steg.** Oppdragsgiver vil ha reglene vurdert uavhengig av språkmodeller først. Til da sender TE kravet utenfor løsningen, og en påberopelse av punkt 33.3 avvises med en egen kode.

## Godkjenningen (#818)

Et svar fra BH som går gjennom fullmakten, også et avslag, sendes først når en annen person har godkjent det (GFK-U34 punkt 1). **Uten del A kan ikke et svar fra BH prøves fra skjema til visning,** så den må være ferdig før forløpet i steg 1a.

| Delen av #818 | Hva den har | Trengs først i |
| --- | --- | --- |
| **A. Godkjenningen av ett svar** | Saksbehandleren legger fram svaret og velger godkjenneren. Serveren kontrollerer at de er to personer, og at godkjenneren er i et team hos BH, og ikke hos TE, både når det legges fram og når det godkjennes. Godkjenneren bekrefter fullmakten, og godkjenner eller returnerer. Teamet kan trekke det. Svaret sendes ved godkjenningen, med begge underskriverne, og kan ikke sendes utenom | **1a.** BH avslår forholdet, og verdien er 0 kr |
| B. Endret mens det venter | Et nytt nummer, en ny tekst eller en ny verdi (GFK-U31, GFK-U40, GFK-U43). Verdien er ukjent når BH godkjenner forholdet og kravet ikke er sendt (GFK-U29 punkt 2) | **1b.** To svar etter hverandre |
| C. Verdien av vederlaget | Beløpene, og anslaget når oppgjørsformen ikke har noe beløp (GFK-U36) | 3 |
| D. Verdien av fristen | Dagene ganget med satsen. Grunnlaget leses når svaret legges fram (SR-65) | 4 for den samme saken. 6 for dagene i andre saker |
| E. Endringsordren | Godkjennes for seg, eller samlet med svaret på forholdet (SR-192 og SR-193) | 6 |
| F. Registreringen av en endringsordre på papir | EO-U49 punkt 52 | 7 |
| G. E-posten til godkjenneren, og påminnelsen | SR-194, GFK-U46 | Ingen av stegene. Ferdig før 9 |
| H. TE sin egen godkjenning | SR-195 til SR-197, GFK-U45 og GFK-U47 | Ingen av stegene |

I dag finnes tabellene og prosedyrene, men ingen serverinngang lager en pakke (SR-199).

## Felles for alle issuene

Milepæl «Første ekte sak». Hver PR i steg 1a–8:

1. endrer koden der den står, med grønn CI
2. endrer testene, feilinnføringene og radene i `LESBART` for modulene, og tar testene steget dekker, ut av [lista over dem som står til side](byggemaaten.md#slik-endres-koden-på-main). Bare tester som strider mot de nye reglene for sporet som byttes, står der
3. fører `bygget` i registeret, med en prøve for hvert lag i `proeves`
4. kjører forløpene fra modellen, og de lagrede sakene steget kan lese, og sammenligner med grunnlaget fra steg 0. En forskjell er avgjort før PR-en merges
5. har skjermbilder av forløpet, og `uu.mjs` er grønn
6. lar sporene som ikke er byttet, virke som i dag. I sporet som byttes, avvises det som ikke er bygget ennå, med en tydelig melding og en egen kode. En oversettelse mellom formatene har et issue med steget der den slettes

**Et steg kan ikke prøve det et senere steg bygger.** Da prøves det på nytt der:

| Prøves først i | Med det som mangler | Prøves på nytt i |
| --- | --- | --- |
| 2: Et nytt krav avvises når saken er avsluttet | Kravene finnes ikke | 3 og 4, med et krav som ellers ville blitt godtatt |
| 5: Varselet og forespørselen fra en sak en endringsordre har stengt (SU-50a) | Endringsordren finnes ikke. Prøves med en åpen og en avsluttet sak | 6 |
| 6: 10 dager bestrides, og 14 godkjennes | Bestridelsen legges inn direkte | 8, der TE bestrider i skjemaet |
| 6: Et fradrag i endringsordren | Skjemaet for fradrag finnes ikke | 8 |
| 7: En papirordre om en bestridt post | Som for 6 | 8 |

**En prøve av en avvisning har alltid et par:** Den samme handlingen godtas når bare én ting er ulik. Ellers kan den være grønn fordi sporet ikke er bygget.

## Fem regler som kan gå tapt

Alle radene kan være krysset av, og regelen likevel være borte. Disse fem har en navngitt prøve.

| Regelen | Hvordan den kan forsvinne | Prøven | Steg |
| --- | --- | --- | --- |
| **Et dokument har alltid en fil** (OV-U153) | Dokumentet endrer ikke utfallet, og ingen merker at filen mangler | Skjemaet, serveren og leseren avviser hver for seg et dokument uten fil. Det samme med et notat godtas (N66) | 2 |
| **BH svarer på varselet i svaret på kravet** (VS-U146 punkt 16) | `standpunkter.ts` er merket uendret, uten rader, og lar BH svare på varselet alene | BH svarer på varselet alene før kravet, og det godtas. Etter kravet avvises det. Fila må leses og endres | 3 |
| **Avslag på justeringen, og et sent varsel** (VS-U158) | De to virker hver for seg, men sammen blir de avvist, står i feil rekkefølge eller blir et beløp | N65, RS-46 og CF-21: kjernen, det lagrede svaret og brevet sier det samme, uten beløp | 3 |
| **BH kan alltid vise til forespørselen** (76 D punkt 4 og 5) | Skjemaet viser bare forespørselen kravet sier at det svarer på | N64 og D-9: Skjemaet tilbyr alle forespørslene BH har sendt, også i en annen sak når den er lagt til som dokument i saken ([VS-U183](../../plans/vedtak.md#vs-u183), 1.1.2027), og også når TE ikke sier at kravet svarer. Begge ser når BH spurte, og hva forespørselen gjelder | 4 |
| **Dagene i en post som er erstattet** (SU-54 og EO-U77) | Prøvene bruker kroner, og skjemaet eller fullmakten regner på sin egen måte | 10 dager i en sendt endringsordre, bestridt, og 14 godkjent, men ikke sendt. **Fristen bygger på 10, og fullmakten i andre saker på 14.** Når den nye er sendt, bygger begge på 14, og aldri på 24 (CF-30). Igjen på papir med en avsluttet sak | 6, 7 og 8 |

---

### Steg 0: Lagre sammenligningsgrunnlaget, og la registeret ha flere prøver

**Hva:** Journalene, brevteksten og rapporttallene slik kjernen på `ed6dbfe55` lager dem, lagret før noe lages på nytt. `proeves` i registeret. [Resten som kan starte nå](#kan-starte-nå).
**Forventede resultater:** 1. Hvert av de 194 lagrede forløpene har beløpene, dagene og brevteksten med. 2. En rad med `proeves` og én manglende prøve gjenstår. 3. Et forløp som ikke kan uttrykkes i det nye formatet, står i en liste med regelen det prøvde.

### Steg 1a: Bygg den første hele saken

**Forløpet:** TE oppretter en sak om et irregulært pålegg, og påberopelsen er selv varselet. BH avslår forholdet, og en annen person godkjenner svaret. TE godtar avslaget, og saken er avsluttet.
**Hva:** Forholdet byttes til det nye formatet. Vederlaget, fristen og endringsordren virker som i dag. Det bygges i fire deler: den avsluttede saken i dagens format, kjernen, serveren og visningen. [#3524](https://github.com/khjohns/endringsmeldinger/issues/3524) har innholdet i delene, målingene og de forventede resultatene, og gjelder foran dette avsnittet.
**Fasit:** VS-U146 punkt 12, 17 og 20, SU-36, HF-U37, GFK-U34, og [formatet](formatet.md).
**Venter på:** Del 1 venter ikke på noe. Resten venter på del A av [godkjenningen](#godkjenningen-818).
**Forventede resultater:**
1. Forløpet går igjennom med vanlig innlogging, saksruta, godkjenningen, basen, PDF, ny lesing og visning.
2. Brevet har begge underskriverne. En kommando med `godkjenning` avvises, og svaret kan ikke sendes uten godkjenningen.
3. BH kan ikke svare på nytt etterpå. Før TE godtar, kan de det.
4. Vederlaget, fristen og endringsordren virker som før. I forholdet avvises det som hører til et senere steg, med en tydelig melding og en egen kode.
5. **Forløpene fra modellen prøves mot den ekte kjernen fra dette steget,** og testen utvides i hvert steg. De ligger i [`resultater/`](../vernet-2026-12-25/modell/resultater/), og reglene for testen står i [kommentaren i #3498](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090822117).
6. **G7 c:** BH avslår forholdet 5.3, godkjenner det 6.3, og TE påberoper på nytt 8.3. TE kan ikke godta avslaget fra 5.3 etterpå, og saken er ikke avsluttet.

### Steg 1b: Prøv grensene i den første saken

**Forløpet:** TE oppretter en sak om et pålegg, og viser til et varsel i en e-post (N24). BH godkjenner forholdet, men mener at varselet mangler. BH svarer på nytt, og mener nå at det kom for sent. TE godtar det siste svaret.
**Fasit:** VS-U146 punkt 12, 17, 19 og 20, SU-31 til SU-38 og SU-45.
**Venter på:** Del B av godkjenningen.
**Forventede resultater:**
1. E-posten, fila, punktet i den og påberopelsen lagres i én transaksjon. En feil underveis etterlater ingenting.
2. Å godta det første svaret avvises etter at det siste er sendt. Det siste kan godtas i samme prøve.
3. Godtar TE innsigelsen, er saken fortsatt åpen. Godtar de avslaget i steg 1a, er den avsluttet. Begge prøves med det neste brevet: Bare den åpne tar imot et nytt svar.
4. Utfallet er likt vedtakene i alle de korte forløpene om forholdet, og en forskjell fra modellen er avgjort.
5. Et dokument kan ikke nå utfallsdelen. En test viser at det gir en typefeil.
6. **C1, for forholdet:** BH frafaller pålegget subsidiært, med innsigelsen etter punkt 32.2. Godtar TE svaret, er retten til å påberope endringen tapt, også når BH godkjenner forholdet i et senere svar (SU-38b). Kravene prøves i 4.

**Prøves senere:** SU-41 trenger endringsordren (6), SU-46 til SU-48 dokumentene (2), SU-49 til SU-50c flere saker (5, 6 og 7), og SU-51 til SU-54 kravene (3, 4 og 6).

### Steg 2: Bygg dokumentene, datoene og den avsluttede saken

**Steget går på tvers av sporene,** for dokumentene virker i alle tre i dag. Det får sin egen forkontroll og deles etter den, før det bygges ([planen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8091221368)).
**Forløpet:** TE legger til en e-post i saken. BH ber i et innlegg om å få den som brev. TE bytter varselet til e-posten, og retter så datoen. TE trekker påberopelsen, og saken tar bare imot det punkt 20 tillater.
**Fasit:** OV-U150 punkt 1–6, OV-U153, VS-U146 punkt 10, 11, 17 og 20, MM-U68, SU-46 til SU-48.
**Forventede resultater:** 1. Ingen dokumenter endrer utfallet, prøvd ved å sette inn et dokument mellom hver hendelse i de korte forløpene. 2. Et dokument uten fil avvises i skjemaet, serveren og leseren. 3. Et dokument sendes ikke til Catenda som et brev. 4. Rettingen gjelder varselet i hele saken, og brevene som er sendt, står uendret. 5. Lista viser punktene ingen brev viser til. 6. Datoen kan korrigeres etter et godtatt avslag, men ikke etter et trekk. 7. Et nytt varsel avvises når saken er avsluttet. Et nytt krav prøves i 3 og 4. 8. #3481, #3490 og #3492 kan ikke gjenskapes.

### Steg 3: Bygg vederlaget, med leddene i svaret

**Forløpet:** TE krever 120 000 kr for betongen og 80 000 kr for armeringen, som to kravposter. BH mener at varselet etter punkt 34.1.3 om betongen kom for sent, og at 40 000 kr står igjen. De mener også at varselet etter punkt 34.1.2 kom for sent for armeringen, og at den innsigelsen ikke gjelder betongen. TE ser «Krevd» og «Godtatt» og godtar 40 000 kr (LD-2).
**Hva:** Det felles for kravene først. Så oppgjørsformene, enhetsprisene, regningsarbeid, rigg og drift, tilbudet og akseptfristen.
**Fasit:** VS-U146 punkt 8–16, VS-U158, RS-radene for vederlaget, OV-U115, #3413 og #3432.
**Venter på:** Del C av godkjenningen. Steget venter ikke på egne skisser: [Planen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8091221368) sier hvordan de nye delene av skjemaene vises for oppdragsgiver.
**Forventede resultater:** 1. RS-radene for vederlaget er prøvd i kjernen, og ett forløp for hver form også i brevet. 2. Godtakelsen har alle innsigelsene i svaret (CF-1). 3. N65, RS-46 og CF-21 går igjennom, uten beløp. 4. Svaret på varselet alene avvises etter at et krav bygger på det. 5. Et svar som verken er ja eller nei, avvises (#3507). 6. En kravpost kan ikke forsvinne uten å trekkes. 7. To ulike utfall får aldri det samme brevet. 8. Mener BH at regningsarbeid gjelder, og avslår de justeringen hvis enhetsprisene likevel gjelder, gir godtakelsen regningsarbeid (CF-31). Avslår de bare justeringen, gir den enhetspriser uten justering (N65). 9. Krever BH et tilbud, er det ikke noe sammenfall om posten når TE godtar (CF-28). 10. PNS står i brevet, også for rigg og drift. 11. BH skriver hvert tall selv. Sier de ikke noe om en kravpost for innsigelsen etter punkt 34.1.2, er tallet 0. De ser det før de sender, og brevet skiller det fra at innsigelsen ikke gjelder posten ([78 C](formatet.md#leddene-i-svaret), LD-2 og LD-2-ikke-skrevet). 12. Kom varselet etter punkt 34.1.2 for sent, skriver BH hva de godkjenner, eller med ord hva som står igjen, også når de mener at en kravpost med fast sum er regningsarbeid (77 D, D-12, D-15 og LD-3). Et nytt slikt varsel etter kravet endrer ikke utfallet. 13. BH avslår en kravpost som samler flere ting, og TE sender et nytt krav med to (LD-2-avslag). 14. Krever BH et tilbud og avslår justeringen, sier ingen av tallene eller formene at prisene justeres (OV-U115 punkt 5a, D-17).
**Prøver fra kontroll nr. 2:**
- **C4:** TE krever enhetspriser uten å oppgi justeringen. BH mener at regningsarbeid gjelder, krever et tilbud og gjør innsigelsen etter punkt 34.3.3. De kan også si om prisene justeres hvis kravets form likevel gjelder ([81 A og arbeidsvalg 1](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089715637)).
- **C6 og G6:** TE varsler etter punkt 34.1.2 om et pålegg, og krever så 300 000 kr. Kravet viser til varselet, og BH svarer på det i svaret på kravet. Et svar på varselet alene avvises etter kravet (VS-U163 punkt 2 og VS-U164). FM-43 i formatet og formatkontrollen sier det motsatte, og er feil.
- **C7:** TE krever justering 26.10 og bytter 10.11 varselet til en e-post fra 9.10. BH kan gjøre innsigelsen mot det opprinnelige varselet alene 11.11 (VS-U146 punkt 11 og 16).
- **C8:** Den samme innsigelsen lagres ikke to ganger, som både varselet og bestemmelsen (D-17, FM-46). Med bare den ene godtas svaret.
- **C9:** En merknad etter punkt 34.4 til en fast sum på 100 000 kr avvises. Til et krav om regningsarbeid godtas den.
- **G5 a:** TE krever regningsarbeid uten et varsel etter punkt 34.4. BH kan si at det mangler, også når det ikke finnes et varsel å vise til (VS-U167).
- **G7 a:** TE krever justerte enhetspriser. BH svarer enhetspriser uten justering, og sier det samme for det tilfellet at kravets form gjelder. Modellen godtar det, og formatkontrollen avviser det. Etter utfallet av kontrollen følges modellen.
- **G7 b:** TE krever en fast sum på 300 000 kr. BH kan ikke både svare at regningsarbeid gjelder, og kreve et tilbud. Tilbudet gjelder en kravpost TE krever etter enhetspriser eller som regningsarbeid (OV-U115 punkt 5a), og der godtas det.
- **G4, et valg:** TE krever enhetspriser uten justering, og BH gjør innsigelsen etter punkt 34.3.3. Får innsigelsen ingen følge i brevet, bygges den ikke.

### Steg 4: Bygg fristen, med forespørselen i den samme saken

**Forløpet:** Begge varslene kreves, så saken gjelder en svikt hos BH og ikke et pålegg: Tegningene er forsinket. TE varsler én gang. BH ber om dagene for fasaden. TE krever 14 dager. BH mener at 4 av dem skyldes et annet forhold, og at svaret om 6 andre kom for sent. De skriver 4, 8 og 14. TE godtar (D-5).
**Fasit:** [76 D](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088068658), «V4 og V3», VS-U154, VS-U156, RS-radene for fristen, og [75 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086917752).
**Venter på:** Del D av godkjenningen. Som steg 3 venter det ikke på en egen skisse.
**Forventede resultater:** 1. Ett varsel dekker to hindringer fra samme årsak (D-1). Er TE i tvil, varsler de igjen, og skjemaet spør om årsaken er den samme (D-2). 2. Et nytt varsel etter at kravet er besvart, endrer ikke kravet, svaret eller retten til å godta svaret (D-3). 3. BH kan be om dagene så lenge saken er åpen. Er de alt krevd, sier brevet det (D-7). 4. TE sier i skjemaet om kravet svarer på en forespørsel. Sier de det ikke, viser løsningen kravet, og ikke at svaret mangler (D-8). 5. Innsigelsene etter 33.6.1 og 33.6.2 hindres aldri når forespørselen er i et brev. 6. Begge ser når forespørselen ble sendt, og når den ble levert til prosjekthotellet. Er den ikke levert, vises bare det første. 7. Et tall som er bedre enn det neste, avvises. Skriver BH ikke noe tall for en frist, er det 0, og de ser det før de sender. Sier de at innsigelsen ikke gjelder fristen, står dagene de ellers godkjenner (D-16). 8. En begrunnelse med bare mellomrom avvises, og dagene legges ikke til to ganger (#3513). 9. −3 og 2,5 dager avvises. 10. TE kan velge forsering når BH bare subsidiært godkjenner dagene (#3504, VF-01 til VF-08). 11. Det samme gjelder når kravet bestrider en endringsordre (LD-9). 12. BH kan mene både at varselet kom for sent og at det mangler, med ett tall (D-14).
**Prøver fra kontroll nr. 2:**
- **C1, for dagene:** TE krever 14 dager 10.10. BH godkjenner dagene 11.10, med innsigelsen etter punkt 32.2 og et subsidiært frafall. TE godtar 12.10, og BH godkjenner forholdet 13.10. Dagene kommer ikke tilbake, heller ikke i fullmakten (SU-38b, SU-53 og GP-27a).
- **C5:** BH ber om dagene i en e-post 5.10. TE krever 14 dager 20.10 uten å vise til den. BH legger til og viser til e-posten 25.10. Begge ser kravet ved forespørselen (VS-U163 punkt 4 og 5, N23 e).

### Steg 5: Bygg den nye saken og varselet som brukes i flere saker

> **Merknad 1.1.2027.** [VS-U183](../../plans/vedtak.md#vs-u183) endrer hva steget krever. Parten legger varselet eller forespørselen fra en annen sak til som dokument i den nye saken og oppgir datoen. Resultat 2 og 6 bygges derfor ikke, og resultat 5 gjelder ikke på tvers av saker: Dokumentet legges til i hver sak. I resultat 4 gjelder avvisningen henvisningen til saken den nye kommer fra, og en henvisning til et dokument i en annen sak. Det samme gjelder resultat 8 i steg 6.

**Forløpet:** BH ber om dagene for stein. TE svarer ikke, og trekker påberopelsen. TE tar forholdet opp igjen i en ny sak med varselet, og sier at kravet svarer på forespørselen i den gamle (N49).
**Fasit:** VS-U146 punkt 10 og 20, 76 D punkt 2, 4 og 5, GR-U40 punkt 9, SU-49 til SU-50b slik 76 D endrer dem.
**Forventede resultater:** 1. N48, N49, N53, N53d og N58 går igjennom gjennom serveren. 2. TE og BH finner og velger en forespørsel fra en annen sak i prosjektet. 3. En forespørsel sendes uten at serveren leser eller låser andre saker. 4. Et varsel eller en forespørsel fra et annet prosjekt avvises, og svaret røper ikke om saken finnes. 5. Det samme dokumentet i to saker har de samme varslene (CF-7). 6. En forespørsel i en annen sak vises med når den ble sendt og levert ([75 A](formatet.md#når-forespørselen-ble-levert)).
**Prøves senere:** en sak en endringsordre har stengt (6).

### Steg 6: Bygg endringsordren, fristdatoen og fullmakten

**Forløpet:** BH godkjenner kravene i to saker, og sender én endringsordre etter godkjenning. Sakene stenges, og fristdatoen flyttes.
**Fasit:** EO-U49, EO-U71, EO-U77, GFK-U34 til GFK-U38, SU-41 og SU-51 til SU-54.
**Venter på:** Del D for dagene i andre saker, og del E av godkjenningen.
**Forventede resultater:** 1. **10 dager, bestridt og erstattet med 14 (CF-30),** med bestridelsen lagt inn direkte:

| Tidspunktet | Fristen bygger på | Fullmakten i andre saker bygger på |
| --- | --- | --- |
| Før BH har godkjent 14 | 10 dager | 10 dager |
| 14 er godkjent, og den nye endringsordren er ikke sendt | 10 dager, med de 14 vist for seg | **14 dager** |
| Den nye er sendt, og oppgir 14 | 14 dager | 14 dager |

2. Fristen kjennes igjen på ID-en, ikke på navnet. To frister med samme navn (CF-12) prøves bare i kjernen, for en kontrakt kan ikke ha det (D1-91). 3. En delvis godkjenning uten svar på forholdet flytter ikke fristen i andre saker (#3496). 4. Dagene i en erstattet post telles én gang (#3505). 5. Et fradrag uten beløp bruker ikke av fullmakten, og en post uten beløp gjør det (CF-10). 6. Hvert krav inngår i en post eller avslås. 7. Kodene til kravene står ved hver sak (#3509). 8. Et varsel fra en stengt sak kan brukes i en ny, og partene kan vise til en forespørsel derfra (SU-50a).
**Prøves senere:** bestridelsen og fradragene i skjemaet (8).

### Steg 7: Bygg endringsordren på papir

**Forløpet:** BH legger inn en endringsordre på papir med vedlegget. En annen person godkjenner registreringen. Den stenger én sak, og gjelder også en som er avsluttet.
**Fasit:** OV-U150 punkt 7, EO-U49 punkt 51–58, EO-U77, EO-U78, #3000.
**Venter på:** Del F av godkjenningen.
**Forventede resultater:** 1. Uten vedlegg eller godkjenning avvises den. 2. Brevet beholder datoen det ble sendt. Dagene teller når registreringen er godkjent, og ikke før (EO-U49 punkt 52), også for en avsluttet sak (EO-U78). Tabellen i steg 6 går igjennom på papir (CF-30-papir). 3. En sak som bestrider en post den ikke sier noe om, står åpen. 4. Den blir ikke sendt på nytt til Catenda. 5. Den samme kommandoen to ganger gir én endringsordre.
**Prøves senere:** en post som er bestridt i skjemaet (8).

### Steg 8: Bygg bestridelsen, fradragene og rapporten

**Forløpet:** BH trekker fra 100 000 kr. TE krever at det skal være 60 000 kr. BH avslår. TE bestrider avslaget i en ny sak, og BH sender en endringsordre som erstatter posten.
**Fasit:** EO-U54, EO-U58, EO-U72 til EO-U76, regnetabellen BP, og radene SL-22 og SL-23 i [tabellene 23.12](../../vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md) (ikke radene med de samme ID-ene i registeret over særreglene), OV-U33, #3325.
**Hva:** Her mangler mest: 224 av 237 rader er ikke i modellen eller prøven, eller bare delvis.
**Forventede resultater:** 1. BP-01–BP-10, SL-22 og SL-23 er prøvd. 2. Bestridelsen sier hvilken post som står bak avslaget (#3506). 3. Rapportprosjektet gir de samme tallene som i steg 0, eller hver forskjell har et vedtak. 4. En delvis godkjenning vises med forutsetningen om forholdet. 5. Ingen regel leser visningen. 6. Forløpene fra 6 og 7 kjøres på nytt, der TE bestrider de 10 dagene i skjemaet, og med et fradrag.
**Merk:** Kan deles i to PR-er: bestridelsen med fradragene, og rapporten med sakslisten.

> **Merknad 1.1.2027.** [EO-U81](../../plans/vedtak.md#eo-u81)–[EO-U84](../../plans/vedtak.md#eo-u84) endrer hva steget bygger: Kravet og svaret sier hva fradraget skal bli, et fradrag kan bestrides sammen med andre poster, alle former kan erstatte det når byggherren bekrefter, og skjemaet fyller ut alle fristene i posten. [EO-U85](../../plans/vedtak.md#eo-u85) endrer verdien fullmakten regnes av i steg 6, også for resultat 5: Et fradrag som blir mindre, har en verdi. [EO-U88](../../plans/vedtak.md#eo-u88) sier hva verdien er når en ny endringsordre erstatter noe, og i svaret i KOE-en. [EO-U89](../../plans/vedtak.md#eo-u89) lar byggherren svare noe lavere enn det som står, når de bekrefter det. De forventede resultatene står i [regnetabellen](../../vedtaksregister/vurdering-tabeller-til-vedtakene-2027-01-01.md), og BP-10 følger KF-01 der.
>
> **Merknad 2.1.2027.** [EO-U99](../../plans/vedtak.md#eo-u99) og [EO-U100](../../plans/vedtak.md#eo-u100) endrer steget igjen: En post det ikke er krevd noe for, er ikke bestridt, og byggherren kan ikke lenger svare noe lavere enn det som står, slik EO-U89 sa. De forventede resultatene står i [regnetabellen](../../vedtaksregister/vurdering-tabeller-til-vedtakene-2027-01-02.md#ikke-krevd).

### Steg 9: Kontroller alt

**Forløpet:** Alle forløpene i stegene kjøres etter hverandre i én base, i den vanlige løsningen.
**Forventede resultater:** 1. Ingen rad i registeret gjenstår, og ingen er et spørsmål. Det gjelder også [radene uten et steg](stegene-radene.md#radene-uten-et-steg). En regel dagens løsning heller ikke har, kan i stedet være ført til et åpent issue. 2. **Lista over testene som står til side, er tom,** ingenting avvises fordi det ikke er bygget om, og alle oversettelsene mellom formatene er borte. Force majeure er unntatt. Del G av godkjenningen er ferdig. 3. Grunnlaget fra steg 0 er sammenlignet, og hver forskjell har et vedtak. 4. En annen språkmodell har prøvd reglene i kjernen som ikke hadde noen test. 5. Alle feilinnføringene er kjørt. 6. Registeret over særreglene slettes **bare når sammenhengen mellom hver regel og prøven av den finnes et annet sted**, og README sier hvor. Fram til da står det.

## Kan starte nå

Ingenting her venter på et steg.

| Arbeidet | Omfang |
| --- | --- |
| **#3506:** Lagringen av en henvisning mellom saker mangler opplysninger bestridelsen trenger | Serveren og en migrasjon. Én PR |
| **#3508 og #3512:** Lesingen av tallet i kroppen, og topictypen | Serveren. En liten PR for hver |
| **Del A av godkjenningen (#818)** | Serveren, basen og skjemaene for ett svar |
| **Skjemaene i steg 3 og 4** | Ingen egne skisser ([planen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8091221368)). [Lista](skjemaene-som-maa-skisseres.md) har spørsmålene byggeøkta må svare på |
| **Sammenligningsgrunnlaget:** journalene, brevene og rapporttallene slik de er i dag | Et skript og de lagrede filene. Én PR |
| **Prøver av skriveveien i basen:** opprettelse, filer, gjentatt og samtidig sending, og levering | Tester mot testbasen, uten ny kode. Én eller to PR-er |
| **Tester for radene uten test** som er med videre | 239 i kjernen og 81 i serveren og basen. Begynn med serveren og basen, og med reglene i kjernen som er like. En regel som endres, prøves i steget sitt |

## Issuene som finnes

| Issuet | Hva med det |
| --- | --- |
| #3413 og #3432 | **Steg 3 og 4** |
| #3504 | **Steg 4** |
| #3481, #3490 og #3492 | **Steg 2.** Alle tre skyldes at et dokument virker fra datoen det har. Med OV-U150 punkt 1 finnes ikke feilen |
| #3496, #3505 og #3509 | **Steg 6.** Visningen av #3496 i steg 8 |
| #3507 | **Steg 3** |
| #3511 | **Steg 1a** |
| #3513 | **Steg 4** (tom begrunnelse, og dagene to ganger) og **6** («avslått» for 0 kr) |
| #3506, #3508 og #3512 | **Rettes nå** |

**Kjernefeilene rettes i steget de hører til.** Regelen bygges om der, og ingen bruker løsningen i mellomtiden.

**Bør gjennomgås** (bare titlene er lest): #3293, #3294, #3347, #3370, #3448 og #3449 bygger på regler som er endret av OV-U150 og VS-U146.
