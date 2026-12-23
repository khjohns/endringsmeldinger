# 6. Fristen

Til [#3414](https://github.com/khjohns/endringsmeldinger/issues/3414), 23.12.2026, etter [malen](mal.md). `main` er `5e55263`, og
grenen er `claude/sperren-3324` på `7a8135a` (#3331, utkast). Dette er en vurdering og ikke et vedtak. NS 8407 og
kontraktsgrunnlaget del II er lest og står med egne ord.

**Kort sagt:** Varselet om fristen (33.4) følger samme mønster som varselet om vederlagsjustering (34.1.2). Fristen har i
tillegg regler vederlaget ikke har: en egen frist for å oppgi dagene, en forespørsel fra byggherren og en svarplikt med følge.

**Ett sted er fristen ulik uten grunn i kontrakten:** Innsigelsen mot dagene (33.6.1) faller bort når kravet kommer i ny versjon.
Innsigelsen etter forespørselen (33.6.2) falt bort på grenen når fristkravet ble trukket og sendt på nytt. Det er rettet i
`7a8135a`.

![Varselet om fristen](6a-varselet-om-fristen.png)

![Dagene](6b-dagene.png)

![Byggherrens svarplikt](6c-byggherrens-svarplikt.png)

Trekket 7. desember og det nye kravet samme dag er to varianter jeg har lagt til i eksempelet. Svaret 14. desember er
varianten i malen.

## Tabellen

*Kjørt* er prøvd i kjernen ([prøvene](proever-fristen.txt)), og *lest* er lest i kontrakten, vedtaket eller koden. Varselet er
punkt 33.4, dagene er punkt 33.6.1, og forespørselen er punkt 33.6.2.

| ID | Kontrakten | Vedtaket | Koden | Kontroll |
| --- | --- | --- | --- | --- |
| VM-FR-01 varselet | Uten ugrunnet opphold. Bestemmelsen sier ikke fra når. Vår tolkning er fra forholdet er, eller burde vært, kjent, som i 34.1.2 | VS-U86 punkt 1 og 16: totalentreprenøren oppgir når forholdet ble kjent, og løsningen avgjør ikke når fristen begynte | Datoen står i påberopelsen, men ikke for en endringsordre. Varselet etter 33.4 har ingen egen | Lest |
| VM-FR-01 dagene | Når parten har grunnlag for å beregne omfanget | Fant ingen regel om en dato | Ingen dato | Lest |
| VM-FR-01 forespørselen | Når totalentreprenøren mottar den | VS-U97, designdelen: datoen og antall dager siden vises | Lik | Lest |
| VM-FR-02 | 33.4 gjelder fristforlengelse for forholdet, også ved endringer. 33.6 gjelder antall dager og begrunnelsen | VS-U88 punkt 2 og 12: to standpunkter, og dagene oppgis for hver frist | Lik | Lest |
| VM-FR-03 varselet | Fristkravet tapes | VS-U88 punkt 16 | 0 dager, subsidiært dagene byggherren godtar | Kjørt (FR1) |
| VM-FR-03 dagene | Bare det den andre parten måtte forstå | VS-U88 punkt 1 | 4 dager, subsidiært 10. Løsningen regner ikke ut de 4 | Kjørt (FR2) |
| VM-FR-03 forespørselen | Fristkravet tapes når totalentreprenøren verken oppgir dagene eller begrunner. Oppgis dagene, kan byggherren ikke bruke 33.6.1 | VS-U88 punkt 4, 6 og 8, og VS-U95 | Påberopelsen gir 0 dager. 33.6.1 avvises når kravet svarer på forespørselen | Kjørt (FR4). Avvisningen er kjørt, men ikke tatt vare på |
| VM-FR-04 varselet | Punkt 5 tredje ledd. Ny versjon er ikke nevnt | VS-U96 punkt 7, 9, 10 og 34 | Står i ny versjon, også når et svar som legges til, ikke nevner den | Kjørt (FR1b) |
| VM-FR-04 dagene | Punkt 5 nevner varsel og svar, ikke krav. 33.7 dekker innsigelser mot kravet | Ikke avgjort, se under | Borte i ny versjon. Et svar som legges til uten å nevne den, gir enighet om 10 dager | Kjørt (FR2b) |
| VM-FR-04 forespørselen | Som dagene | VS-U88 punkt 9 for begrunnelsen etter bokstav b. At det samme gjelder et krav som svarte for sent, er en lesning som orkestratoren er spurt om | Står i ny versjon. På grenen står den også etter et trekk og et nytt krav | Kjørt (FR4b for trekket). Var borte på `55604ea`, rettet i `7a8135a` |
| VM-FR-05 varselet | Ingen svarplikt. Byggherren må likevel si fra uten ugrunnet opphold hvis det kom for sent (punkt 5) | VS-U96 punkt 31 og 39 | Byggherren kan svare bare på varselet | Lest |
| VM-FR-05 kravet | Svar uten ugrunnet opphold etter et begrunnet krav med antall dager. Ellers tapes innsigelsene (33.7) | VS-U97 punkt 5: vises, og ingen følge utledes. VS-U89: totalentreprenøren bruker et innlegg | Innlegget viser til svaret og endrer det ikke | Kjørt (FR5) |
| VM-FR-06 samme brev | Varslene kan stå i samme brev | VS-U123 og VS-U127: samme brev er tillatt, både når saken opprettes og senere. De er nyere enn VS-U96, beslutningsdelen | Varsler om frist og vederlag i samme brev fra løsningen avvises. Vedtatt å endre | Kjørt, ikke tatt vare på |
| VM-FR-06 kravet som varsel | Ikke sagt | VS-U86 punkt 4 og 7: påberopelsen er ikke varselet, men det første fristkravet er det når det ikke finnes et annet. VS-U16: et nytt varsel fra løsningen etter kravet avvises | Lik | Kjørt, ikke tatt vare på |
| VM-FR-06 andre punkter | 33.8: byggherren varsles om kostnaden før forsering. 33.3: fristforlengelse ved force majeure gir ikke vederlag. Del II B.2.16: rigg og drift regnes av forlengelsen | FO-U10, KA-U23 og OV-U89 punkt 17 | Forsering er ikke bygget | Lest |
| VM-FR-07 byggherrens krav | 33.2 og 33.3: også byggherren kan kreve fristforlengelse, og må da varsle | Fant ikke noe vedtak. BF-20 holder det utenfor | Avvises. Bare totalentreprenøren kan gjøre det | Kjørt, ikke tatt vare på |
| VM-FR-07 ny forespørsel | Byggherren kan be om dagene så lenge de ikke er krevd | VS-U88, beslutningsdelen: høyst én fra løsningen, og ingen etter begrunnelsen. En ny sendes på annen måte | Lik vedtaket | Kjørt, ikke tatt vare på |
| VM-FR-07 trekket | Et nytt krav etter et trekk er ikke nevnt | OV-U144 punkt 3: det er nok å sende et nytt krav | `main` avviser et nytt fristkrav. Grenen godtar det | Kjørt (FR3) |

## Hvor lenge innsigelsen mot dagene står (33.6.1)

**Svaret på punkt 1 i [overleveringen](https://github.com/khjohns/endringsmeldinger/issues/3414#issuecomment-8007627337):** Det koden
gjør, følger verken av VS-U96 punkt 6 og 9 eller av punkt 33.7. Det strider heller ikke uttrykkelig mot et vedtak, så jeg har
ikke ført det som en feil. Oppdragsgiver må avgjøre det.

- **VS-U96 punkt 6 og 9** sier at den første innsigelsen og datoen bevares, og at et senere svar som ikke nevner varselet, leses
  med den. De begrenser den ikke til én versjon. Punkt 7 sier at innsigelsen står i nye versjoner, men nevner 33.4 og
  34.3.3, ikke 33.6.1.
- **Koden er bygget slik med vilje.** `innsigelseneFoer` og `tausOmVarselet` knytter innsigelsen til kravversjonen, og
  `taustomvarselet.test.ts` prøver det. #3222 gjaldt bare et nytt svar på den samme versjonen.
- **Punkt 33.7 kan tale for koden.** Et nytt begrunnet krav gir en ny svarplikt, og innsigelser som ikke fremsettes da, tapes.
  Men det samme kan sies om innsigelsen etter 33.4, og den står. Etter 34.3.3 er følgene de samme som etter 33.6.1 og 33.7, og
  der står innsigelsen også. Punkt 33.7 forklarer derfor ikke forskjellen.
- **En forskjell finnes:** Den nye versjonen kan ha flere dager, og de nye dagene kan være oppgitt i tide.

I et svar fra løsningen må byggherren alltid ta stilling til 33.6.1. Spørsmålet gjelder derfor bare et svar som legges til.

**Erstattet:** Spørsmålet er tatt inn i spørsmål 1 og 2 i [framleggingen](framlegging.md). Anbefalingen der er at byggherren tar stilling på nytt, ikke at
innsigelsen står av seg selv, fordi hvert nytt begrunnet krav gir en ny svarplikt (33.7).

**Spørsmålet slik det først var formulert:**

> Totalentreprenøren krever 10 dager 23. november. Byggherren svarer 30. november at dagene kom for sent: 4 dager, ellers 10.
> 7. desember sender totalentreprenøren kravet på nytt, med 10 dager og bedre begrunnelse. Byggherren godkjenner så 10 dager i
> en e-post som ikke nevner at dagene kom for sent. E-posten legges til. Hva gjelder?
>
> - **A (anbefalt).** Innsigelsen står til byggherren gir den opp, som for varselet. De 4 dagene gjentas ikke, for de gjaldt det
>   forrige kravet. Partene er ikke enige om 10 dager. Koster: Innsigelsen står også når det nye kravet har flere dager, som
>   kan være oppgitt i tide.
> - **B.** Innsigelsen står når dagene er de samme eller færre. Er de flere, må byggherren ta stilling. Koster: en egen regel
>   for fristen.
> - **C, som i dag.** Innsigelsen gjelder bare kravet den ble gjort mot. Koster: Totalentreprenøren kan få bort innsigelsen
>   ved å sende det samme kravet på nytt, hvis byggherren ikke gjentar den.

## Når byggherren svarer for sent (33.7)

**Anbefaling: Behold innlegget, og legg til veiledning ved svaret.** Oppdragsgiver har spurt om totalentreprenøren bør kunne
si det strukturert.

- **Innlegget holder etter kontrakten.** Punkt 5 krever at innsigelsen er skriftlig og kommer uten ugrunnet opphold. Innlegget
  er skriftlig og har dato. Skjemaet foreslår alt at det viser til byggherrens siste brev.
- **Risikoen er at totalentreprenøren ikke vet det.** Tekstene om forespørselen sier hva som skjer ved taushet. Ved byggherrens
  svar fant jeg ingen tekst om at svaret kan være for sent, eller at det må sies fra. Gjør ikke totalentreprenøren det, regnes
  svaret som gitt i tide.
- **Et strukturert utsagn gir lite mer.** Byggherrens innsigelse gir et tall i svaret, og derfor er den strukturert.
  Totalentreprenørens innsigelse endrer ikke byggherrens svar, og ingen regel i løsningen ville lest den (OV-U97).

| Alternativ | Får | Koster |
| --- | --- | --- |
| 1. Innlegget som i dag | Ingenting å bygge | Totalentreprenøren må selv kjenne punkt 5 og 33.7 |
| 2. Innlegget med veiledning (anbefalt) | Ved svaret står datoen for kravet og svaret, og at et sent svar må sies fra om. Knappen åpner innlegget | En ny tekst. Den kan ikke si at svaret kom for sent, for det avgjør ikke løsningen (VS-U97) |
| 3. Et strukturert utsagn | Kan vises for seg ved svaret | Et nytt utsagn uten virkning, og en endring av VS-U89 |

## Likt og ulikt med vederlaget

| | Fristen | Vederlaget | Grunn i kontrakten |
| --- | --- | --- | --- |
| **Likt:** sent varsel | Kravet tapes (33.4) | Kravet tapes (34.1.2) | Ja |
| **Likt:** sene dager, eller sent varsel om pris | Det byggherren måtte forstå (33.6.1) | Det byggherren måtte forstå (34.3.3) | Ja |
| **Likt:** sent svar | Innsigelsene tapes (33.7) | Innsigelsene tapes, men bare etter 34.3.3 | Ja |
| Når det trengs varsel | Også ved endringer | Ikke etter 34.1.2 ved endringer | Ja, 33.1 og 33.4 mot 34.1.1 og 34.1.2 |
| Når fristen for varselet begynner | Står ikke i 33.4 | Står i 34.1.2 og 34.1.3 | Ulik ordlyd. Vi leser dem likt |
| Hvem som kan varsle | Begge parter | Bare totalentreprenøren, unntatt etter 34.3.3 | Ja |
| Å oppgi omfanget | Egen frist for dagene (33.6.1) | Ingen alminnelig frist for beløpet | Ja |
| Byggherrens forespørsel | Taushet gir tap av kravet (33.6.2) | Byggherren kan kreve et tilbud (34.2.1), uten tap | Ja |
| Svarplikten på kravet | Når dagene er oppgitt og begrunnet (33.7) | Bare etter 34.3.3, og kontroll av oppgavene etter 30.3 | Ja |
| Datoen utgiftene eller dagene ble kjent | Finnes ikke | Valgfri for 34.1.3 | Nei, men løsningen avgjør uansett ikke om fristen er holdt |
| Innsigelsen i ny versjon | Står for 33.4 og 33.6.2. **Borte for 33.6.1** | Står (VS-U96 punkt 7 og VS-U130). For 34.1.2 og 34.1.3 er det bare bygget på grenen | **Nei** |
| Innsigelsen etter trekk og nytt krav, på grenen | 33.4: står når varselet var et eget brev. 33.6.2: står | Står når kravet viser til det samme varselet | Likt nå |
| Varsler i samme brev fra løsningen | Eget brev i dag. Skal kunne stå sammen med vederlaget (VS-U127) | Flere varsler i samme brev | Nei, og det er vedtatt å fjerne forskjellen |
| Et varsel som også teller som et annet | Aldri | 34.1.3, 34.3.3 og 34.4 teller som 34.1.2 (VS-U98) | Ja, etter vår tolkning. Et varsel om penger sier ikke noe om tid |

## Til helheten

1. **Innsigelsen mot dagene (33.6.1):** spørsmålet over.
2. **Byggherrens eget krav på fristforlengelse (33.2 og 33.3):** Bør det føres som en avgrensning av første versjon, som for
   byggherrens krav om enhetspriser (#2714)? Jeg fant ikke noe vedtak.
3. **Regelen i overleveringen**, at innsigelsen følger det fristen regnes fra, passer på 33.4 (forholdet) og 33.6.2
   (forespørselen). For 33.6.1 er det tidspunktet da dagene kunne beregnes. Det er det samme i en ny versjon med de samme
   dagene, men kan være et annet når dagene er flere. Regelen taler for B, og for A når dagene er de samme. Den taler ikke for C.

## Ikke kontrollert

- Ingen andre har kontrollert lesningen av NS 8407. Rettspraksis og juridisk teori er ikke lest.
- Visningen er lest i koden og ikke åpnet i nettleseren.
- Prøvene har én frist i kravet. Prøvene merket «ikke tatt vare på» er kjørt, men ligger ikke i prøvefila.
