# BF-55: Spørsmålene

Spørsmålene til bestillingen for [BF-55](BF-55.md), skrevet 22.12 for orkestratoren (#3155). De er
juridiske og stilles som nummerert liste i tekst. Oppdragsgiver valgte retningen 20.12 («Som anbefalt på
alle.»), men alternativene ble ikke skrevet i vedtaksform. Skissen er
[samlet-brev.html](../../design/prototyper/samlet-brev.html).

## S-1. Kan totalentreprenøren sende krav i samme brev som påberopelsen?

**Bakgrunn.** Når totalentreprenøren oppretter saken, kan varslene om vederlagsjustering og
fristforlengelse stå i samme brev som påberopelsen. Kravene sendes fra saken etterpå. Kjenner
totalentreprenøren beløpet og dagene, blir det tre brev om det samme forholdet.

**Eksempel.** Totalentreprenøren påberoper svikt i byggherrens prosjektering 1. oktober og vet alt at
omleggingen koster 240 000 kr og tar 10 dager. Med alternativ A står påberopelsen, kravet om 240 000 kr
og kravet om 10 dager i brev 1. Med alternativ B sendes de i brev 1, 2 og 3. Prøv det i `#te-forholdet`.

**Belegg.**

- LV-U87 punkt 2: «Punkt 5 første ledd krever at varsler, krav og svar fremsettes skriftlig, ikke at hvert
  av dem står i et eget brev.»
- VS-U123: «Når totalentreprenøren oppretter saken, kan totalentreprenøren sende varsler om
  vederlagsjustering og fristforlengelse i samme brev som påberopelsen.»
- VS-U124: «Avvises ett varsel, sendes ingenting.»
- LV-U84 punkt 5 sier at vederlagsjustering og fristforlengelse kreves i egne krav, ikke i påberopelsen.

**Alternativene.**

- **A:** «Når totalentreprenøren oppretter saken, kan totalentreprenøren sende krav om vederlagsjustering,
  krav om fristforlengelse eller begge deler i samme brev som påberopelsen, i tillegg til varslene. Hvert
  krav er et eget utsagn med sin egen del i brevet, og byggherren svarer på hvert krav for seg.
  Påberopelsen regnes som sendt før kravene i samme brev. Gjelder et krav også som varselet, står varselet
  i delen for kravet. Saken, påberopelsen, varslene og kravene lagres i én transaksjon. Avvises én del,
  sendes ingenting, og totalentreprenøren beholder utfyllingen.»
  *Forhold:* utvider VS-U123 og VS-U124. Presiserer LV-U84 punkt 5 (kravet er fortsatt et eget utsagn, men
  kan stå i samme brev) og HF-U35 punkt 6 (påberopelsen i samme brev kommer først). Følger LV-U87 punkt 1
  og VS-U96 punkt 22. Endrer M-5 i BF-05, som ikke er et vedtak.
- **B:** «Totalentreprenøren sender kravene fra saken etter at den er opprettet. Varslene kan stå i samme
  brev som påberopelsen.»
  *Forhold:* VS-U123 og VS-U124 står.

**Anbefaling: A.** Kontrakten krever ikke egne brev, og byggherren får forholdet, beløpet og dagene
samlet. Kravene er valgfrie, så den som bare vil påberope forholdet eller varsle, sender som før. At
mange kjenner beløpet eller dagene alt da, er en antakelse. **Valget styrer** skjemaet for ny sak, og
kommandoen i kjernen (G-1 og G-2 i BF-55).

## S-2. Kan vederlaget og fristen stå i samme brev i en sak som finnes?

**Bakgrunn.** I en sak som finnes, sendes varselet om fristforlengelse i et eget brev. Oppdragsgiver valgte
det 13.11 fordi et samlet brev kunne gjøre skjemaene vanskeligere. Skissen beholder skjemaene hver for seg
og samler bare brevet: «Ta med i samme brev» står nederst i skjemaet, og den som ikke velger noe, sender
som i dag. Vedtakene sier ikke om krav i vederlaget og fristen kan stå i samme brev.

**Eksempel.** Byggherren godkjenner 140 000 kr av 240 000 kr og 4 av 10 dager i brev 2. Med alternativ A
oppdaterer totalentreprenøren begge kravene i brev 3. Med alternativ B blir det brev 3 og brev 4. Prøv det
i `#te-side-vederlaget` og `#te-oppdatert-kontroll`.

**Belegg.**

- LV-U87 punkt 1: et brev kan «inneholde utsagn i flere spor», og «Hvilke utsagn løsningen setter i samme
  brev, følger VS-U87, beslutningsdelen.»
- VS-U96, beslutningsdelen: «Varselet om fristforlengelse sendes fra skjemaet for fristen, i et eget brev.»

**Alternativene.**

- **A:** «Et brev fra løsningen gjelder én sak. Totalentreprenøren kan sende krav, oppdaterte krav og
  varsler om vederlagsjustering og fristforlengelse i samme brev, eller hver for seg. Hvert krav og hvert
  varsel er et eget utsagn med sin egen del i brevet, og byggherren svarer på hvert av dem for seg. Et
  oppdatert krav erstatter bare det tidligere kravet om det samme. Avvises én del, sendes ingenting, og
  totalentreprenøren beholder utfyllingen.»
  *Forhold:* endrer beslutningsdelen i VS-U96 (setningen fra VS-U71 om et eget brev for varselet om
  fristforlengelse utgår). Utvider VS-U124 til en sak som finnes. Følger LV-U87 punkt 1. At et brev gjelder
  én sak, står (VS-U67).
- **B:** «Krav og varsler om vederlagsjustering og om fristforlengelse sendes i hvert sitt brev i en sak som
  finnes.»
  *Forhold:* beslutningsdelen i VS-U96 står, og presiseres til også å gjelde kravene.

**Anbefaling: A.** Byggherren kan alt svare på begge i samme brev, og partene får da samme mulighet.
**Valget styrer** kommandoen i kjernen (G-1) og valget nederst i kravskjemaene (U-1).

## Det som ikke er spørsmål

- **Byggherren svarer på forholdet, vederlaget og fristen i samme brev.** Det følger av LV-U87 punkt 1 og
  GR-U34 punkt 2 og 11, og kjernen har det (D-1–D-3).
- **Godkjenningen av et samlet brev.** Godkjenneren godkjenner brevet, og godkjenningen sender det med det
  samme (GFK-U34 punkt 1, GFK-U7). En del kan derfor ikke tas ut etter godkjenningen. Tas den ut før, er
  det et annet brev som må godkjennes, og verdien kan endre seg (LV-U87 punkt 3, MM-U58, GFK-U29 punkt 2).
  Ført som D-8.
- **Varselet når kravet tas ut av brevet.** Skissen lar varselet stå, og totalentreprenøren kan ta det ut.
  Forhåndsvalget er design (U-7) og prøves i brukerprøven.
