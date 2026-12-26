# Paragrafmatrisen for KOE-, endringsordre- og forseringssakene

**Formål.** Matrisen er arbeidsreferansen for å bygge ut TS-kjernen
([`kjerne/`](../kjerne/)) til hele domenet i KOE-, endringsordre- og
forseringssakene ([#309](https://github.com/khjohns/endringsmeldinger/issues/309),
[B-17](plans/vedtak.md#b-17)). For hver
bestemmelse i NS 8407 fører den:

- et kort ordrett utdrag;
- utsagnene: part, art og hva de gjelder (`gjelder`);
- predikatet som leses av utsagnene og relasjonene;
- det appen ikke avgjør;
- hva appen gjør med bestemmelsen (se «Tre måter» under);
- vedtakene i [hovedplanen, 3.1](plans/2026-09-16-godkjenning-og-varig-levering.md#31-vedtatte-premisser-og-beslutninger),
  med den merknaden som gjelder;
- hva kjernen har i dag, med fil og symbol.

**Hvordan den brukes.** Matrisen er levende. Hver byggedel av #309 oppdaterer
radene den bygger, i samme PR som koden. Forventet atferd per rad og
bevis-sakene står fortsatt i [domenetabellen](domenetabell/README.md), og
vedtakene står i hovedplanen. Matrisen gjentar dem ikke. Den viser til dem og
sier hvilken bestemmelse de hører til. Sier matrisen noe annet enn
hovedplanen, gjelder hovedplanen.

**Grunnlag.** Kartlagt 10.10 på `7460838`. Kjernens tilstand er lest i koden
(L), ikke kjørt, og `kjerne/` er uendret fram til `915ab32`. Utdragene er fra
NS 8407:2011. Vedtakene er lest i 3.1 på `915ab32`, med vedtakene fra runde 3. Vedtakene 11.10
(VS-U13, VS-U14, KA-U23, KA-U24 og KA-U25) er ført inn i radene de gjelder samme dag, og
vedtakene om brevteksten (LV-U4, GR-U14–GR-U16, KA-U31–KA-U33 og VS-U15) i «Brevteksten».
Vedtakene 12.10 om den senere begrunnelsen (KA-U34, KA-U35) er ført inn i § 32.3 tredje ledd.
Predikatene og vedtakene som
bygde på et opphevet vedtak, er rettet mot vedtaksregisteret 24.12 (#3493). **«Kjernen i dag» og
arbeidsvalgene er
kartleggingen fra oktober og er ikke ført videre.** Les koden for det kjernen gjør nå. En
eldre vedtaks-ID i matrisen kan være samlet i et nyere vedtak: slå opp med
`python3 docs/verktoy/vedtaksregister.py --gjeldende ID`.
Begrepene utsagn, standpunkt, relasjon og predikat står i
[modellforslaget, 2.2](forslag-maalmodell-2026-10-09.md#22-byggeklossene) og i
[domenetabellen](domenetabell/README.md). Navnene i formatet står i
[designnotatet, 4.5](design-hendelsesformat-2026-10-09.md#45-navn-fra-kontrakten).

## Tre måter appen behandler en bestemmelse på

Måtene og hva de betyr, står i [VS-U3](plans/vedtak.md#vs-u3), som også sier hvilke
bestemmelser som behandles på hvilken måte. Feltet «Appen» i hver rad viser til
det vedtaket.

| Måte | Eksempel |
| --- | --- |
| **Vurdere selv** | Om § 32.2 gjaldt for underkategorien ([GR-U11](plans/vedtak.md#gr-u11), [GR-U13](plans/vedtak.md#gr-u13)). Om byggherrens beløp er likt kravet («godkjent», B-13 og [KA-U9](plans/vedtak.md#ka-u9)). § 33.6.2 fjerde ledd ([KA-U4](plans/vedtak.md#ka-u4)) |
| **Utlede** | Byggherren påberoper at varselet etter § 33.4 kom for sent (B-13 om preklusjon) |
| **Registrere og vise** | Søksmålsfrist og svar etter § 33.7 annet ledd ([VS-U97](plans/vedtak.md#vs-u97) punkt 5) |

«Vurdere» er en vurdering etter appens regler, ikke en rettslig avgjørelse
([MM-U60](plans/vedtak.md#mm-u60) punkt 5).

## Prinsipper for detaljspørsmål

Prinsippene samler vedtakene som avgjør de fleste detaljspørsmål. De er et
utgangspunkt for en anbefaling til oppdragsgiver, ikke hjemmel for et
arbeidsvalg. Når et spørsmål trenger eget vedtak, og når et arbeidsvalg i
matrisen holder, står i [hovedplanen, avsnitt 8](plans/2026-09-16-godkjenning-og-varig-levering.md#8-vedlikehold-av-planen).
Sier et prinsipp noe annet enn vedtakene, gjelder vedtakene.

1. **Et brev og en enighet betyr det de sa da.** En senere avklaring er et nytt
   utsagn. Appens vurdering er ikke en rettslig avgjørelse, og appen avgjør ikke om
   en part er bundet. *Vedtak:* [MM-U60](plans/vedtak.md#mm-u60) punkt 1–8 og 13–14,
   [OV-U2](plans/vedtak.md#ov-u2).
2. **Appen utleder bare der et vedtak sier det.** Den avgjør ikke det
   kontrakten overlater til partene. Hvordan en bestemmelse VS-U3 ikke
   nevner, behandles, avgjøres med vedtak. At den har samme virkning som en
   bestemmelse VS-U3 nevner, er et utgangspunkt for anbefalingen.
   *Vedtak:* [VS-U97](plans/vedtak.md#vs-u97), [MM-U60](plans/vedtak.md#mm-u60),
   [FO-U10](plans/vedtak.md#fo-u10).
3. **Hvert utsagn viser til det det gjelder.** Reglene følger henvisningene,
   aldri rekkefølgen i journalen eller en status. En vurdering parten ikke
   har gjort, er ikke et standpunkt. Om tausheten likevel får virkning,
   følger av VS-U97, og hvordan et svar som tier, leses, følger av VS-U96 punkt 9 og 12.
   *Vedtak:* [HF-U1](plans/vedtak.md#hf-u1), [KA-U88](plans/vedtak.md#ka-u88),
   [KT-U1](plans/vedtak.md#kt-u1), [MM-U13](plans/vedtak.md#mm-u13),
   [VS-U97](plans/vedtak.md#vs-u97), [VS-U96](plans/vedtak.md#vs-u96).
4. **Hele brevet er autoritativt, men appen beregner av valgene.** Appen
   tolker ikke utdypningen. *Vedtak:* B-03, [KA-U87](plans/vedtak.md#ka-u87).
5. **Et trekk eller et avkall gir bare fra seg egne rettigheter**, også i et spor
   med enighet. Kan appen ikke gjennomføre det uten å gi det videre virkninger, for
   eksempel for motpartens rettigheter, sperres det. En enighet sperrer ikke en ny
   kravversjon eller et nytt svar, og appen avgjør ikke om den står.
   *Vedtak:* [KA-U51](plans/vedtak.md#ka-u51), [HF-U35](plans/vedtak.md#hf-u35),
   [KA-U52](plans/vedtak.md#ka-u52) punkt 5, [KA-U88](plans/vedtak.md#ka-u88).
6. **Det appen ennå ikke kan, avvises, og det den ikke kan uttrykke,
   bevares.** Et brev lagt til merkes ikke for et forbehold, og ingen handling
   sperres fordi brevet har et. *Vedtak:* [MM-U43](plans/vedtak.md#mm-u43),
   [KA-U87](plans/vedtak.md#ka-u87) punkt 10, [OV-U127](plans/vedtak.md#ov-u127),
   [OV-U2](plans/vedtak.md#ov-u2).
7. **Pålegget er skilt fra pris og tid.** Totalentreprenøren mottar endringsordren og
   godtar verken den eller et utsagn i den. Uenighet om et utsagn går i en ny KOE.
   *Vedtak:* [EO-U49](plans/vedtak.md#eo-u49) punkt 29–35.
8. **Formen kan være strengere enn kontrakten, innholdet ikke.** Et brev fra
   appen kan måtte ha mer enn kontrakten krever, som en begrunnelse eller en
   fast tekst. Det skjemaet ikke tillater, kan sendes utenfor appen, og hva
   som da registreres, følger OV-U123 og OV-U2. Et strengere
   formkrav krever vedtak. *Vedtak:* [KA-U46](plans/vedtak.md#ka-u46),
   [KA-U47](plans/vedtak.md#ka-u47), [HF-U35](plans/vedtak.md#hf-u35),
   [GR-U42](plans/vedtak.md#gr-u42), [OV-U123](plans/vedtak.md#ov-u123),
   [OV-U2](plans/vedtak.md#ov-u2).

## Status for kjernen

**Bygget** betyr at formatet, kommandoen og utledningen bærer utsagnet.
**Delvis** betyr at noe mangler, for eksempel at regelen finnes i
`kjerne/regler/`, men at kommandoen avviser verdien. **Ikke bygget** betyr at
verken formatet eller utledningen har det.

To trekk gjelder hele kjernen på `7460838`:

- Sakstypen er bare `standard` (KOE) ([`format.ts`](../kjerne/format/format.ts),
  `SAK_OPPRETTET`). Endringsordre- og forseringssaker finnes ikke.
- Frist- og vederlagsreglene i [`regler/frist.ts`](../kjerne/regler/frist.ts)
  og [`regler/vederlag.ts`](../kjerne/regler/vederlag.ts) er portert fra
  Python og har flere grener enn kjernen bruker. `regnUtSvar` i
  [`utregning.ts`](../kjerne/frosset/utregning.ts), med utregningen av vederlaget i
  [`spor/vederlag/frysing.ts`](../kjerne/spor/vederlag/frysing.ts), låser inndataene: alltid fastpris,
  alltid spesifisert fristkrav, ingen rigg, produktivitet eller forespørsel.
  `utenforOmfanget` avviser resten med `VURDERING_UTENFOR_KJERNEN`
  ([#341](https://github.com/khjohns/endringsmeldinger/issues/341)).

## Første versjon av TS-stien

Hva første versjon omfatter, står i [OV-U127](plans/vedtak.md#ov-u127), presisert av
[OV-U140](plans/vedtak.md#ov-u140). Tabellen fører
radene i matrisen etter det vedtaket. «Med» betyr at bestemmelsen hører til
første versjon. «Avvises» betyr at kommandoene avvises til den er bygget.

| Rad | Første versjon |
| --- | --- |
| § 32.1 og § 32.2, § 32.3 første ledd a–c, annet og tredje ledd, trekk og ny kravversjon | Med. Påberopt passivitet etter annet ledd og en senere begrunnelse etter tredje ledd sendes som innlegg ([VS-U90](plans/vedtak.md#vs-u90), [KA-U46](plans/vedtak.md#ka-u46) punkt 9). En endringsordre som svar på grunnlaget følger [OV-U2](plans/vedtak.md#ov-u2) |
| § 33.1, § 33.3, § 33.4, § 33.6.1, § 33.6.2 og § 33.7 | Med |
| § 33.8 | Avvises. Brev utenfor appen følger [OV-U2](plans/vedtak.md#ov-u2) |
| § 34.1.1, § 34.1.2, § 34.1.3 og § 34.2 | Med. § 34.1.3 slik Del II punkt B.2.16 endrer den ([OV-U89](plans/vedtak.md#ov-u89) punkt 1) |
| § 34.4 | Med, etter [OV-U115](plans/vedtak.md#ov-u115) og [VS-U96](plans/vedtak.md#vs-u96) |
| § 34.3 | § 34.3.1 er med. Totalentreprenørens krav om justerte enhetspriser etter § 34.3.2 og varsel etter § 34.3.3 er med. Et krav fra byggherren om justering etter § 34.3.3, og totalentreprenørens svar på det, avvises (OV-U127 punkt 3) |
| § 35.2 | Med, slik Del II punkt B.2.17 endrer den ([VS-U97](plans/vedtak.md#vs-u97) punkt 10) |
| § 5 tredje ledd | Med som standpunkt i et svar. Mot et annet brev sendes innsigelsen som innlegg eller under «Forbehold» ([VS-U89](plans/vedtak.md#vs-u89)) |
| § 31.3, og endringsordre som svar på grunnlaget og etter frafall | Med når EO-saken er bygget (OV-U140). Brev utenfor appen og endringsordre som svar på grunnlaget følger [OV-U2](plans/vedtak.md#ov-u2) |
| Kravversjon, aksept og enighet | Med, også for registrert korrespondanse |

Hvordan relasjoner mellom saker lagres (B-01 i 3.4), avgjøres i byggedelen for
endringsordre og forsering.

---

## § 32 Irregulær endring

### § 32.1 og § 32.2 — TEs varsel om endring og preklusjon

- **Utdrag:** § 32.2: «skal han uten ugrunnet opphold varsle byggherren dersom
  han vil påberope seg dette som en endring. Gjør han ikke det, taper han
  retten til å påberope seg at pålegget innebærer en endring.»
- **Utsagn:** TE: krav i grunnlagssporet (kategori og underkategori, med
  beskrivelsen av pålegget som utdypning i brevteksten, [GR-U15](plans/vedtak.md#gr-u15)), som
  kravversjon. BH: standpunkt `rettidighet` med hjemmel 32.2, `gjelder`
  grunnlagskravet, `i_tide` sann eller usann.
- **Predikat:** preklusjon er påberopt når BH har et standpunkt med `i_tide`
  usann og § 32.2 gjaldt for underkategorien da brevet ble sendt. Da er
  grunnlaget prinsipalt avslått, og et avslag i samme svar gjelder subsidiært.
- **Appen avgjør ikke:** om varselet faktisk kom «uten ugrunnet opphold», eller
  om forholdet er et pålegg etter § 32.1 a–c.
- **Appen:** *vurdere selv* om § 32.2 gjelder for underkategorien. *Utlede*
  virkningen av BHs standpunkt om rettidighet ([VS-U3](plans/vedtak.md#vs-u3)).
- **Vedtak:** [GR-U11](plans/vedtak.md#gr-u11)
  (09.10, uten merknad). B-13 om `grunnlag_varslet_i_tide` (24.09, merknaden
  05.10). Vedtakene 05.10 om svar når grunnlaget er avslått eller prekludert, og
  om avslag sammen med § 32.2. [GR-U12](plans/vedtak.md#gr-u12),
  endret av GR-U13. [GR-U13](plans/vedtak.md#gr-u13)
  (10.10): om § 32.2 gjaldt, fryses som appens vurdering, for registrerte brev etter reglene ved
  registreringen ([MM-U60](plans/vedtak.md#mm-u60) punkt 4 og 19).
  [VS-U9](plans/vedtak.md#vs-u9): påberopelsen i svaret er
  innsigelsen etter § 5.
- **Kjernen i dag:** bygget. `rettidighet` med hjemmel `32.2`
  ([`typer.ts`](../kjerne/typer.ts), `Standpunkt`); `preklusjonPaaberopt` og
  `virkninger` i [`standpunkt.ts`](../kjerne/frosset/standpunkt.ts);
  `erEndringMedVarslingsplikt` i [`regler/forhold.ts`](../kjerne/regler/forhold.ts);
  frosset som `varslingsplikt` i beslutningsgrunnlaget. Kategoriene er kodene i
  `KATEGORIER` ([`regler/typer.ts`](../kjerne/regler/typer.ts)), og formatet
  godtar bare dem og én underkategori per krav (`KRAVINNHOLD` i
  [`format.ts`](../kjerne/format/format.ts), [#335](https://github.com/khjohns/endringsmeldinger/issues/335)).

### § 32.3 første ledd a–c — byggherrens svar

- **Utdrag:** «skal han besvare det ved enten å a) utstede endringsordre i
  henhold til 31.3, eller b) avslå totalentreprenørens krav på endringsordre,
  eller c) frafalle pålegget mot å utstede endringsordre for allerede utført
  arbeid.»
- **Utsagn:** BH: svar som `gjelder` grunnlagskravets gjeldende versjon, med
  standpunkt `grunnlag` (godkjent, avslått, frafalt). Revisjon `erstatter`
  forrige svar. TE: aksept som `gjelder` svaret.
- **Predikat:**
  - Enighet ved sammenfall: grunnlaget godkjent uten påberopt preklusjon.
  - Endringsordre etter § 32.3 a: sammenfall, § 32.2 gjaldt, og § 31.3 er oppfylt
    ([GR-U42](plans/vedtak.md#gr-u42) punkt 1).
  - Frafall: avklart grunnlag uten enighet. TE kan ikke godta det, og BH kan
    revidere det.
  - Godtatt avslag: kravene faller bort, og saken vises som avsluttet. Det sperrer ikke for nye
    brev, og TE kan påberope forholdet på nytt
    ([OV-U144](plans/vedtak.md#ov-u144) punkt 2 og 3). Saken er også åpen igjen når byggherren
    godkjenner forholdet eller frafaller pålegget (OV-U146 punkt 2, OV-U147).
- **Appen avgjør ikke:** om et brev fra registrert korrespondanse oppfyller
  § 31.3. Det oppgir registratoren (GR-U13).
- **Appen:** *utlede* ([VS-U3](plans/vedtak.md#vs-u3)). For brev fra appen sørger appen
  for at § 31.3 er oppfylt (GR-U13).
- **Vedtak:** [GR-U10](plans/vedtak.md#gr-u10),
  endret av [GR-U13](plans/vedtak.md#gr-u13)
  (10.10). [GR-U12](plans/vedtak.md#gr-u12),
  endret av GR-U13. [GR-U9](plans/vedtak.md#gr-u9)
  (samlet i [GR-U41](plans/vedtak.md#gr-u41)). [GR-U3](plans/vedtak.md#gr-u3)
  (endret av [GR-U28](plans/vedtak.md#gr-u28)). [GR-U7](plans/vedtak.md#gr-u7)
  (merknaden 10.10: forbehold avgjort av KA-U16; «avklart» etter MM-U13).
  [KA-U16](plans/vedtak.md#ka-u16): forbehold i svaret. [EO-U12](plans/vedtak.md#eo-u12): godkjenningen av grunnlaget alene
  lukker ikke saken (raden for endringsordre som svar på grunnlaget).
  [GR-U8](plans/vedtak.md#gr-u8).
  B-13 «frafalt» (24.09, merknaden 04.10), med underkategoriene fra
  [GR-U18](plans/vedtak.md#gr-u18): der pålegget er
  byggherrens eget. Frafallet kan stå subsidiært til innsigelsen etter punkt 32.2, og byggherren
  kan også gjøre den i et nytt svar etter frafallet ([VS-U167](plans/vedtak.md#vs-u167), som endrer
  #235 og GR-U41 punkt 2). SK-01 og
  #213 (05.10). [MM-U13](plans/vedtak.md#mm-u13)
  (merknaden 10.10: bygget).
- **Kjernen i dag:** bygget. `GRUNNLAGSRESULTATER`, `gyldigeResultater` og `erByggherrensPaalegg` i
  [`regler/forhold.ts`](../kjerne/regler/forhold.ts); `sammenfall` i
  beslutningsgrunnlaget; `endringsordre` i `Utledning` i
  [`utledning/typer.ts`](../kjerne/utledning/typer.ts) med opplysningen `endringsordre`;
  `FRAFALL_KAN_IKKE_GODTAS` og `GRUNNLAG_AVVIST` i
  [`forutsetninger.ts`](../kjerne/kommandoer/forutsetninger.ts). KA-U16 og KA-U20 er
  bygget med merkingen `kan_ikke_uttrykkes` (se «Kravversjon, aksept og enighet»): en
  merking sperrer ikke trekket
  ([OV-U7](plans/vedtak.md#ov-u7), #587). En hendelse som strider mot enigheten, leses etter
  [MM-U18](plans/vedtak.md#mm-u18) (`strid` i
  [`registreringen.ts`](../kjerne/utledning/registreringen.ts), #326).

### § 32.3 annet ledd — passivitet

- **Utdrag:** «Dersom byggherren ikke uten ugrunnet opphold svarer i henhold
  til første ledd, anses pålegget å innebære en endring.»
- **Utsagn:** ingen fra BH. Opplysningen `mottatt` om TEs varsel gir datoen.
  TE påberoper passivitet i et innlegg som viser til varselet etter § 32.2 eller til byggherrens
  svar. Det er ikke en egen handling ([VS-U90](plans/vedtak.md#vs-u90)).
- **Predikat:** ingen. Appen trekker ingen konklusjon.
- **Appen avgjør ikke:** om BH svarte i tide, og om pålegget dermed anses som
  en endring.
- **Appen:** fristen og bestemmelsen vises som veiledning. Løsningen tolker ikke
  innlegget, og det sperrer ikke byggherrens svar (VS-U90).
- **Vedtak:** [VS-U90](plans/vedtak.md#vs-u90). [VS-U94](plans/vedtak.md#vs-u94).
  [VS-U97](plans/vedtak.md#vs-u97). [GR-U11](plans/vedtak.md#gr-u11):
  passivitetsregelen følger henvisningen til § 32.2.
- **Kjernen i dag:** ingen kommando. En lagret hendelse med påberopt passivitet gjør saken
  ikke forstått (VS-U94; rad VS-01 i [domenetabellen](domenetabell/README.md)).

### § 32.3 tredje ledd — begrunnelse av avslag

- **Utdrag:** «Byggherren skal uten ugrunnet opphold etter at han har avslått
  kravet begrunne sitt avslag.»
- **Utsagn:** BH: begrunnelse som `gjelder` avslaget, i samme svar. En senere begrunnelse er et
  innlegg som viser til brevet med svaret, ikke et eget utsagn ([KA-U46](plans/vedtak.md#ka-u46)
  punkt 9).
- **Predikat:** ingen virkning på utfallet.
- **Appen avgjør ikke:** om begrunnelsen er tilstrekkelig, eller kom i tide.
- **Appen:** *registrere og vise* ([VS-U3](plans/vedtak.md#vs-u3)). Når svaret må ha en
  begrunnelse, og hva den senere begrunnelsen er, står i [KA-U46](plans/vedtak.md#ka-u46).
- **Vedtak:** [KA-U46](plans/vedtak.md#ka-u46). [KA-U47](plans/vedtak.md#ka-u47).
  [KA-U48](plans/vedtak.md#ka-u48). B-13 begrunnelsestekst (T-a, 24.09).
  [MM-U60](plans/vedtak.md#mm-u60) punkt 6–8.
  [LV-U1](plans/vedtak.md#lv-u1).
- **Kjernen i dag:** bygget. Begrunnelsen i svaret på forholdet og vederlaget er utdypningen
  under punktet den gjelder i brevteksten ([KA-U43](plans/vedtak.md#ka-u43)). Den kreves bare når
  byggherren avslår kravet på endringsordre eller påberoper at varselet etter punkt 32.2 kom for
  sent ([KA-U46](plans/vedtak.md#ka-u46) punkt 1–3, [KA-U47](plans/vedtak.md#ka-u47)), og ellers avvises svaret
  (`BEGRUNNELSE_MANGLER`). Den senere begrunnelsen sendes som
  innlegg, og et brev med den legges til som dokumentasjon (rad KA-42–KA-45 i
  [domenetabellen](domenetabell/README.md)).

### § 32 — trekk av grunnlaget og ny kravversjon

- **Utdrag:** ingen egen bestemmelse. Vedtakene bygger på § 31.3 annet ledd og
  § 34.2.2 første ledd.
- **Utsagn:** TE: `trekk` som `gjelder` gjeldende kravversjon. TE: ny kravversjon
  som `erstatter` forrige.
- **Predikat:**
  - Trekket av grunnlaget trekker alle krav i saken.
  - Det er sperret når godkjenningen er en endringsordre, når trekket gir byggherren et fradrag,
    når en sendt endringsordre omfatter saken, og mens en forseringssak viser til avslaget
    ([KA-U51](plans/vedtak.md#ka-u51) punkt 7–9, slik [OV-U144](plans/vedtak.md#ov-u144) endrer
    punkt 9). At kravene er avgjort, sperrer ikke. Sperren etter en godkjenning som er en
    endringsordre, står også etter en ny
    kravversjon eller et nytt svar ([KA-U93](plans/vedtak.md#ka-u93)).
  - Etter et trekk av grunnlaget kan TE påberope forholdet på nytt i saken og deretter sende
    krav. Etter et trekk av hele vederlagskravet eller fristkravet holder det med et nytt krav
    (OV-U144 punkt 3).
  - En ny kravversjon åpner sporet, og svaret faller i tilstanden. Svar på
    vederlag og frist som var subsidiære, forblir det til sporet eller
    grunnlaget besvares igjen.
- **Appen avgjør ikke:** om pålegget, endringsordren eller utførelsesplikten
  består etter et trekk. Brev og visning sier ikke at de er bortfalt.
- **Appen:** *utlede.*
- **Vedtak:** [GR-U5](plans/vedtak.md#gr-u5)
  (merknaden 10.10: brevet sier tydelig at alle krav gis opp). [KA-U13](plans/vedtak.md#ka-u13)
  (merknaden 10.10: presisert av KA-U14). [KA-U14](plans/vedtak.md#ka-u14).
  [EO-U12](plans/vedtak.md#eo-u12). [GR-U1](plans/vedtak.md#gr-u1).
  [KA-U51](plans/vedtak.md#ka-u51). [OV-U144](plans/vedtak.md#ov-u144).
  [GR-U40](plans/vedtak.md#gr-u40) punkt 7: forholdet står når påberopelsen er sendt.
  [GR-U4](plans/vedtak.md#gr-u4).
  SD-02 (05.10).
- **Kjernen i dag:** bygget. `trekk` i `Utsagn`, `trekkAvPaaberopelsenErSperret`
  i [`utled.ts`](../kjerne/utledning/utled.ts), `Krav.erstatter`. Svarene på vederlag
  og frist viser til grunnlagsversjonen de ble regnet mot (`grunnlagskrav`, #342), og
  så lenge en nyere grunnlagsversjon venter på svar, leses subsidiariteten av
  grunnlagssvaret som sist gjaldt: gjeldende svar på den seneste besvarte versjonen i
  kravkjeden, fra og med versjonen svaret ble regnet mot, også ved flere svar på samme
  versjon. Sperren i
  [KA-U22](plans/vedtak.md#ka-u22) er ikke bygget. En
  merking av et registrert brev gir ingen sperre i første versjon
  ([OV-U7](plans/vedtak.md#ov-u7), #587). Et fradrag
  avvises fordi KA-U9 ikke er bygget, og sperren bygges med fradraget. Brevteksten står i «Brevteksten» under.
- **Arbeidsvalg 11.10 (#342, prinsipp 3, GR-U1, GR-U4):** relasjonen er
  grunnlagsversjonen svaret ble regnet mot, ikke grunnlagssvaret, så et nytt eller
  revidert svar på samme versjon gjelder uten at svaret på vederlag eller frist skrives
  om. Et svar gitt på en eldre grunnlagsversjon holdes subsidiært etter gjeldende svar
  på den versjonen til grunnlaget eller sporet besvares igjen (GR-U1). Er grunnlaget
  besvart igjen, følger svaret det grunnlagssvaret, også når TE sender enda en
  grunnlagsversjon; det går ikke tilbake til svaret på versjonen det ble regnet mot. Et svar byggherren
  gir eller reviderer mens den gjeldende grunnlagsversjonen venter på svar, viser til
  den og er prinsipalt (GR-U4). Skillet gjøres på grunnlagsversjonen svaret viser til,
  aldri på rekkefølgen i journalen, og at svaret er subsidiært, lagres ikke
  ([HF-U1](plans/vedtak.md#hf-u1)).
- **Arbeidsvalg 11.10 (VS-U9, VS-U11):** et svar fra appen etter byggherrens innsigelse
  mot varselet gjentar eller oppgir den uttrykkelig; kjernen krever standpunktet om
  rettidighet i grunnlaget der § 32.2 gjelder og i fristen. En innsigelse mot
  vederlagskravet er ingen påberopelse etter § 34.1.2 (VS-U24, #517), så et svar på
  vederlaget etter den godtas, og et registrert svar etter den er forstått.

---

## § 33 Fristforlengelse

### § 33.1 — fremdriftshindring

- **Utdrag:** «krav på fristforlengelse dersom fremdriften hindres som følge av
  a) endringer, […] b) forsinkelse eller svikt ved byggherrens ytelser […] eller
  c) andre forhold byggherren har risikoen for.»
- **Utsagn:** BH: standpunkt `hindring` (oppfylt eller ikke), `gjelder`
  fristkravet.
- **Predikat:** uten hindring er kravet prinsipalt avslått. Dagene BH har
  vurdert, står som et videre subsidiært standpunkt.
- **Appen avgjør ikke:** om fremdriften faktisk ble hindret.
- **Appen:** *utlede* ([VS-U3](plans/vedtak.md#vs-u3)).
- **Vedtak:** B-13 om frist uten fremdriftshindring (05.10, merknaden 09.10: om
  en innsigelse kom i tide, avgjør ikke appen).
- **Kjernen i dag:** bygget. `hindring` i `STANDPUNKT` i
  [`format.ts`](../kjerne/format/format.ts); `virkninger` i
  [`standpunkt.ts`](../kjerne/frosset/standpunkt.ts).

### § 33.3 — force majeure

- **Utdrag:** «Partene har krav på fristforlengelse dersom fremdriften av deres
  forpliktelser hindres av forhold utenfor deres kontroll […]» Femte ledd:
  «Partene har ikke krav på justering av vederlaget som følge av
  fristforlengelse etter denne bestemmelsen.»
- **Utsagn:** TE: krav i grunnlagssporet med hovedkategorien force majeure,
  krav i fristsporet og eventuelt vederlagskrav. Varselet følger § 33.4, som
  viser til § 33.3. BH: svar på grunnlaget, og `hindring` og dagene i
  fristsvaret.
- **Predikat:**
  - BHs standpunkt om at forholdet ikke var utenfor partens kontroll, at det
    burde vært tatt i betraktning, eller at parten kunne unngå eller overvinne
    følgene av det, er et avslag av grunnlaget. Svarene på frist og vederlag
    er da subsidiære.
  - Uten hindring er fristkravet prinsipalt avslått, og dagene står som et
    videre subsidiært standpunkt, som etter § 33.1. At parten kunne overvinne
    en del av følgene, er et standpunkt om dagene.
  - Et vederlagskrav avvises ikke. Et vederlagsspor som ikke er sendt, hindrer ikke at kravene
    er avgjort ([HF-U35](plans/vedtak.md#hf-u35) punkt 8).
- **Appen avgjør ikke:** om forholdet var utenfor partens kontroll, om parten
  burde ha tatt det i betraktning eller kunne unngå eller overvinne følgene
  (tredje ledd), eller om et vederlagskrav er en følge av fristforlengelsen
  (femte ledd).
- **Appen:** *utlede* for første og tredje ledd ([VS-U13](plans/vedtak.md#vs-u13)).
  *Registrere og vise* femte ledd som veiledning ([KA-U23](plans/vedtak.md#ka-u23)).
  Annet og fjerde ledd er ikke plassert ([#381](https://github.com/khjohns/endringsmeldinger/issues/381)).
- **Vedtak:** [VS-U13](plans/vedtak.md#vs-u13). [KA-U23](plans/vedtak.md#ka-u23).
  [KA-U46](plans/vedtak.md#ka-u46): begrunnelsen er valgfri, unntatt ved avslag av kravet på endringsordre.
  [KA-U13](plans/vedtak.md#ka-u13): trekket står i FORCE_MAJEURE.
  [GR-U11](plans/vedtak.md#gr-u11): § 32.2 gjelder ikke.
- **Kjernen i dag:** ikke bygget (lest på `d7f0740`). Hovedkategorien er en lukket liste
  (`KATEGORIER` i [`koder.ts`](../kjerne/format/koder.ts)), men formatet krever
  en underkategori, og force majeure har ingen. Et grunnlagskrav i force
  majeure kan derfor ikke uttrykkes
  ([#367](https://github.com/khjohns/endringsmeldinger/issues/367)). Ingen regel
  i kjernen skiller ut force majeure. Python har `er_force_majeure` i
  [`backend/constants/grunnlag_categories.py`](https://github.com/khjohns/endringsmeldinger/blob/ce87a30889200fdabff389e33c246a2b54e8a555/backend/constants/grunnlag_categories.py),
  men ingen kaller den.

### § 33.4 — varsel om fristforlengelse

- **Utdrag:** «skal han varsle den andre parten uten ugrunnet opphold, selv om
  han ennå ikke kan fremsette et spesifisert krav […] Krav på fristforlengelse
  tapes dersom det ikke varsles innen utløpet av fristen.»
- **Utsagn:** TE: `varsel` med hjemmel 33.4, med opplysningen `sendt`, eller
  sendt fra appen som et eget brev uten dager, med serverens dato
  ([VS-U15](plans/vedtak.md#vs-u15), kommandoen `send_varsel`). Er et fristkrav sendt, avvises et
  varsel fra appen (`FRISTKRAV_SENDT`; [VS-U16](plans/vedtak.md#vs-u16)); et varsel sendt
  tidligere utenfor appen registreres med sin dato (OV-U5). BH:
  `rettidighet` med hjemmel 33.4, som `gjelder` varselet, eller kravet når
  varselet er utledet av kravet. TE: «ingen krav» etter varselet.
- **Predikat:**
  - Preklusjon påberopt: BHs standpunkt med `i_tide` usann.
  - Registreres varselet etter at BH har påberopt preklusjon for det utledede
    varselet, står svaret med virkningen det hadde, og TE kan godta det. Løsningen gir ikke
    svaret virkning for det registrerte varselet ([MM-U60](plans/vedtak.md#mm-u60) punkt 21–23).
  - Datoen settes én gang og endres bare ved TEs retting av datoen for et varsel
    sendt utenfor løsningen ([MM-U63](plans/vedtak.md#mm-u63)).
- **Appen avgjør ikke:** om varselet kom i tide, eller om det ble sendt eller
  mottatt. Det kan bestrides.
- **Appen:** *utlede* ([VS-U3](plans/vedtak.md#vs-u3)).
- **Vedtak:** B-13 om preklusjon ut fra byggherrens egen vurdering (24.09).
  [MM-U1](plans/vedtak.md#mm-u1). [VS-U15](plans/vedtak.md#vs-u15).
  [MM-U60](plans/vedtak.md#mm-u60) punkt 21–24. SK-12 (05.10).
  [MM-U47](plans/vedtak.md#mm-u47) punkt 9: bestridelsen sendes som innlegg, også når saken ikke
  er forstått ([MM-U44](plans/vedtak.md#mm-u44)). [KA-U15](plans/vedtak.md#ka-u15)
  og [KA-U17](plans/vedtak.md#ka-u17): «ingen krav». [VS-U8](plans/vedtak.md#vs-u8): datoen for et varsel.
  [VS-U9](plans/vedtak.md#vs-u9): påberopelsen i svaret er innsigelsen etter § 5.
  [KA-U2](plans/vedtak.md#ka-u2): varselet er
  ikke en kravversjon.
- **Kjernen i dag:** bygget for varselet. `varsel` i `UTSAGN` og `sendt` i
  `OPPLYSNING` ([`format.ts`](../kjerne/format/format.ts)); `STANDPUNKT_UAVKLART` og
  `VARSEL_REGISTRERT` i [`forutsetninger.ts`](../kjerne/kommandoer/forutsetninger.ts).
  Bygget: et eget varsel fra appen uten dager
  ([VS-U15](plans/vedtak.md#vs-u15),
  [#411](https://github.com/khjohns/endringsmeldinger/issues/411)), med kommandoen
  `send_varsel`, handlingen `sende_varsel` og `FRISTKRAV_SENDT` i
  `forutsetninger.ts`. Delvis: `varsel_type` er låst til spesifisert krav, og
  `har_tidligere_varsel_i_tide` er alltid usann i `regnUtSvar`.

### § 33.6.1 — spesifisert krav

- **Utdrag:** «skal han uten ugrunnet opphold angi og begrunne det antall dager
  han krever […] Gjør han ikke dette, har han bare krav på slik
  fristforlengelse som den andre parten måtte forstå at han hadde krav på.»
- **Utsagn:** TE: krav med dager (minst 1). BH: standpunkt om rettidigheten av
  spesifiseringen, med hjemmel 33.6.1, og standpunktet `dager`.
- **Predikat:** etter [VS-U4](plans/vedtak.md#vs-u4): et prinsipalt og et subsidiært
  standpunkt om dagene.
- **Appen avgjør ikke:** hvor mange dager BH «måtte forstå», og om
  spesifiseringen kom i tide.
- **Appen:** *utlede* ([VS-U3](plans/vedtak.md#vs-u3)).
- **Vedtak:** [VS-U4](plans/vedtak.md#vs-u4). [VS-U9](plans/vedtak.md#vs-u9): påberopelsen er innsigelsen
  etter § 5. [KA-U8](plans/vedtak.md#ka-u8)
  (merknaden 09.10: presisert av KA-U12). [KA-U4](plans/vedtak.md#ka-u4)
  (merknaden 08.10). [MP-U4](plans/vedtak.md#mp-u4)
  og [MP-U5](plans/vedtak.md#mp-u5) (gjelder
  metodeprøven): påberopelsen er en innsigelse etter § 5, atskilt fra
  innsigelsen mot omfanget.
- **Kjernen i dag:** delvis. Spesifiseringen er et eget standpunkt, og når den kom for sent,
  står dagene byggherren måtte forstå i et eget lag (`regnUtFristen` i
  [`spor/frist/frysing.ts`](../kjerne/spor/frist/frysing.ts)). Dagene for hver frist er et eget
  standpunkt (KA-U74). Et fristkrav fra appen må ha en begrunnelse ([KA-U33](plans/vedtak.md#ka-u33),
  `BEGRUNNELSE_MANGLER`); appen vurderer ikke om den er tilstrekkelig. De leses fra `utregning`, med `utregning.resultat` som reserve
  i `leser.ts` (rettelsen 10.10 i #309).

### § 33.6.2 — byggherrens forespørsel og TEs svar

- **Utdrag:** «kan byggherren be om at totalentreprenøren gjør dette.
  Byggherrens forespørsel skal sendes per brev, gi beskjed om at manglende svar
  fører til at kravet om fristforlengelse tapes […]» Annet ledd: TE skal «enten
  a) angi og begrunne det antall dager […] eller b) begrunne hvorfor grunnlaget
  for å beregne kravet ikke foreligger.» Tredje ledd: «Gjør ikke
  totalentreprenøren noen av delene, tapes kravet.» Fjerde ledd: «Byggherren kan
  da ikke påberope at fristen i 33.6.1 er oversittet.»
- **Utsagn:** BH: `foresporsel` som `gjelder` varselet eller fristsporet, med
  valgfri svarfrist. TE: svar etter bokstav a (et krav med dager, som
  `gjelder` forespørselen) eller bokstav b (en begrunnelse, uten dager).
- **Predikat:**
  - Har TE svart med dager på forespørselen, gjelder ikke spørsmålet etter
    § 33.6.1, og en påberopelse avvises (KA-U4).
  - Påberoper BH uttrykkelig at TE svarte for sent, utledes virkningen etter
    [VS-U3](plans/vedtak.md#vs-u3). Svarer ikke TE, vises det bare.
  - Forespørselen gir ellers ingen virkning av seg selv.
- **Appen avgjør ikke:** om TE svarte i tide, og om kravet er tapt (tredje
  ledd).
- **Appen:** for tredje ledd *utlede* når BH påberoper at TE svarte for sent,
  ellers *registrere og vise*. *Vurdere selv* for fjerde ledd ([VS-U3](plans/vedtak.md#vs-u3)).
- **Vedtak:** [VS-U3](plans/vedtak.md#vs-u3) og [VS-U2](plans/vedtak.md#vs-u2)
  (§ 33.6.2 tredje ledd). [KA-U4](plans/vedtak.md#ka-u4)
  og rad KA-18a i [domenetabellen](domenetabell/README.md) (fjerde ledd). Nøytralt fristvarsel, TFR-06 og DRF-01 (23.09,
  merknaden 04.10: svarfristen er valgfri og går utenom intern godkjenning).
  [MP-U4](plans/vedtak.md#mp-u4) (gjelder
  metodeprøven). [VS-U95](plans/vedtak.md#vs-u95): at begrunnelsen ikke er et svar etter annet
  ledd, er et standpunkt i svaret på det første kravet med dager.
- **Kjernen i dag:** ikke bygget. Regelen har `er_svar_paa_foresporsel` og
  `foresporsel_svar_ok` i [`regler/frist.ts`](../kjerne/regler/frist.ts), men
  kjernen setter dem alltid usann, og usann `foresporsel_svar_ok` avvises.
  Python avviser påberopelsen etter fjerde ledd (`kontroller` i
  [`backend/regler/frist.py`](https://github.com/khjohns/endringsmeldinger/blob/ce87a30889200fdabff389e33c246a2b54e8a555/backend/regler/frist.py)).
  Ingen utsagnsart. Feltene fra DRF-02 og SD-04 (#64, #76) og `begrunnelse_utsatt`
  uten dager (#237) hører hit.

### § 33.7 — svarplikt

- **Utdrag:** «skal svare uten ugrunnet opphold etter å ha mottatt et begrunnet
  krav med angivelse av antallet dager […] Innsigelser mot kravet tapes dersom
  de ikke fremsettes innen fristen.»
- **Utsagn:** BH: svar med `dager`, `hindring` og `rettidighet`. At svaret kom for sent, gjør TE
  gjeldende i et innlegg eller under «Forbehold» ([VS-U89](plans/vedtak.md#vs-u89)).
- **Predikat:** et svar med dager avvises til TE har spesifisert kravet. At
  innsigelser tapes, gir ingen predikat.
- **Appen avgjør ikke:** om svaret kom i tide, og om en innsigelse er tapt.
- **Appen:** *registrere og vise* for annet ledd ([VS-U97](plans/vedtak.md#vs-u97) punkt 5,
  [HF-U36](plans/vedtak.md#hf-u36) punkt 8).
  *Utlede* for standpunktene i svaret.
- **Vedtak:** [VS-U2](plans/vedtak.md#vs-u2).
  Nøytralt fristvarsel (23.09). B-13 om frist uten fremdriftshindring (merknaden
  09.10). B-13 «godkjent» bare ved hele kravet (24.09, merknaden 04.10).
  [MP-U5](plans/vedtak.md#mp-u5) og
  [MP-U6](plans/vedtak.md#mp-u6) (gjelder
  metodeprøven). [KA-U46](plans/vedtak.md#ka-u46): begrunnelsen i svaret på fristen er
  valgfri.
- **Kjernen i dag:** bygget for svaret med dager og de subsidiære dagene
  (`UTREGNING.frist`, `regnUtFristen`). Ikke bygget: frist og passivitet i
  visningen.

### § 33.8 — forsering ved uberettiget avslag

- **Utdrag:** «Hvis byggherren helt eller delvis avslår et berettiget krav på
  fristforlengelse, kan totalentreprenøren velge å anse avslaget som et pålegg
  om forsering gitt ved endringsordre.» Valgretten bortfaller hvis vederlaget
  for forseringen «må antas å ville overstige den dagmulkten som ville ha
  påløpt […] tillagt 30 %». Annet ledd: «Før forsering etter første ledd
  iverksettes, skal byggherren varsles med angivelse av hva forseringen antas å
  ville koste.»
- **Utsagn:**
  - TE, etter [FO-U2](plans/vedtak.md#fo-u2): valget og varselet med antatt kostnad, i en
    forseringssak som `gjelder` BHs svar i fristsporet i KOE-saken; oppdatert
    kostnad og stopp; vederlagskrav for forseringen.
  - BH, etter [FO-U3](plans/vedtak.md#fo-u3) og [FO-U4](plans/vedtak.md#fo-u4): svar på forseringsvarselet,
    revidert fristsvar i KOE-saken og svar på vederlagskravet.
- **Predikat:** TE har valgrett når BH prinsipalt har avslått fristkravet helt
  eller delvis, også gjennom grunnlaget eller ved preklusjon, og TE ikke har
  godtatt avslaget. Valgretten gjelder de avslåtte dagene.
  TEs aksept av avslaget avvises etter [FO-U5](plans/vedtak.md#fo-u5).
- **Appen avgjør ikke:** om kravet var berettiget, og om 30 %-grensen er
  overskredet.
- **Appen:** *utlede* valgretten. *Registrere og vise* 30 %-grensen
  ([VS-U3](plans/vedtak.md#vs-u3), [FO-U3](plans/vedtak.md#fo-u3)).
- **Vedtak:** [FO-U1](plans/vedtak.md#fo-u1)
  (merknaden 10.10: presisert av FO-U5). [FO-U2](plans/vedtak.md#fo-u2)–[FO-U6](plans/vedtak.md#fo-u6).
  [KA-U25](plans/vedtak.md#ka-u25): «ingen krav» i KOE-saken omfatter ikke forseringsvederlaget.
  TFR-02 (23.09): forsering får aldri en lukket samlet status. «Forsering er
  utenfor godkjenningsflyten» (18.09, merknaden 10.10: endret av FO-U6).
  [OV-U2](plans/vedtak.md#ov-u2): første versjon.
  [B-17](plans/vedtak.md#b-17)
  (merknaden 09.10: forsering går til TS).
- **Kjernen i dag:** ikke bygget. Ingen sakstype, regel eller utsagn.

---

## § 34 Vederlagsjustering

§ 34 og § 35 leses i sin helhet før vederlagsdelen bygges (#309). Det gjelder
også § 30 om regningsarbeid, som § 34.4 viser til.

### § 34.1.1 — vederlag ved endring

- **Utdrag:** «Partene har krav på justering av vederlaget dersom det foreligger
  en endring etter punkt 31 eller 32.»
- **Utsagn:** TE: vederlagskrav (metode og beløp) som kravversjon. BH: svar med
  standpunktet `beloep`. Grunnlaget avgjør om svaret er prinsipalt eller
  subsidiært.
- **Predikat:** «godkjent» når beløpene er like i hele øre ([KA-U88](plans/vedtak.md#ka-u88)
  punkt 5), «delvis»
  når BHs beløp er mindre gunstig for TE. Svaret er subsidiært når grunnlaget
  er avslått eller prekludert.
- **Appen avgjør ikke:** om forholdet er en endring.
- **Appen:** *vurdere selv* sammenlikningen av beløpene ([VS-U3](plans/vedtak.md#vs-u3)). *Utlede*
  subsidiariteten.
- **Vedtak:** [KA-U9](plans/vedtak.md#ka-u9).
  [KA-U8](plans/vedtak.md#ka-u8). B-13 hovedvalg
  og «godkjent» (24.09, merknadene 04.10). B-13 om svar når grunnlaget er
  avslått (05.10). [GR-U4](plans/vedtak.md#gr-u4).
- **Kjernen i dag:** delvis. Ett hovedkrav med metoden `tilbud` og beløp over
  0 (`KRAVINNHOLD.vederlag` i [`format.ts`](../kjerne/format/format.ts)). Fortegn
  (fradrag) kan ikke uttrykkes, selv om [`regler/beloep.ts`](../kjerne/regler/beloep.ts)
  håndterer det. Standpunktet `beloep` har ikke eget felt; det leses fra
  `utregning`. Regelsettets kopier `grunnlag_resultat` og
  `grunnlag_varslet_i_tide` står i `KJENTE_AVVIK` i
  [`tester/arkitektur.test.ts`](../kjerne/tester/arkitektur.test.ts).

### § 34.1.2 — svikt i byggherrens ytelser og andre forhold

- **Utdrag:** «skal han uten ugrunnet opphold varsle byggherren når han blir
  eller burde ha blitt klar over forholdene […] Krav på vederlagsjustering
  tapes dersom det ikke varsles innen fristen.»
- **Utsagn:** TE: `varsel` med hjemmel 34.1.2 og datoen etter [VS-U6](plans/vedtak.md#vs-u6) og
  [VS-U8](plans/vedtak.md#vs-u8). BH: `rettidighet` med hjemmel 34.1.2.
- **Predikat:** preklusjon påberopt gir prinsipalt avslag med subsidiært beløp.
  Et varsel registrert etter svaret følger [MM-U60](plans/vedtak.md#mm-u60) punkt 21–24.
- **Appen avgjør ikke:** når TE ble eller burde ha blitt klar over forholdet.
- **Appen:** *utlede* ([VS-U3](plans/vedtak.md#vs-u3)).
- **Vedtak:** B-13 om preklusjon ut fra byggherrens egen vurdering (24.09,
  nevner § 34.1.2). [VS-U6](plans/vedtak.md#vs-u6) (utvider SK-12).
  [VS-U7](plans/vedtak.md#vs-u7) (utvider MM-U1). [VS-U8](plans/vedtak.md#vs-u8) (endrer DRF-03
  for registrerte brev).
  [VS-U9](plans/vedtak.md#vs-u9). [OV-U123](plans/vedtak.md#ov-u123) punkt 22: varselet kan
  sendes fra løsningen, til vederlagskravet er sendt.
- **Kjernen i dag:** delvis. `gjelderVarslingspliktenForVederlag` og
  `beregnPreklusjon` i [`regler/vederlag.ts`](../kjerne/regler/vederlag.ts).
  `hovedkrav_varslet_i_tide` er påkrevd for SVIKT og ANDRE, men usann avvises,
  og sann lagres ikke (#341).

### § 34.1.3 — særskilt varsel om rigg og drift og nedsatt produktivitet

- **Utdrag:** «må han varsle byggherren særskilt uten ugrunnet opphold etter at
  han blir eller burde ha blitt klar over at utgifter ville påløpe. Gir han
  ikke slikt varsel, taper han retten til å påberope seg påløpte utgifter som
  grunnlag for krav på vederlagsjustering.»
- **Del II:** punkt B.2.16 endrer § 34.1.3. Særskilt varsel og tap ved for sent varsel gjelder
  bare utgifter på grunn av nedsatt produktivitet og forstyrrelser på annet arbeid. Rigg og
  drift har ingen særskilt varslingsplikt ([OV-U89](plans/vedtak.md#ov-u89) punkt 1).
- **Utsagn:** TE: `varsel` med hjemmel 34.1.3 (produktivitet og forstyrrelser), med opplysningen
  `sendt`. TE: særskilt krav (beløp per post). BH:
  `rettidighet` med hjemmel 34.1.3 og `beloep` per post.
- **Predikat:** påberopt sent varsel etter [OV-U89](plans/vedtak.md#ov-u89): et prinsipalt og et
  subsidiært beløp. Datoen for et registrert varsel settes én gang (SK-12) og endres bare ved
  TEs retting ([MM-U63](plans/vedtak.md#mm-u63)). Et varsel registrert etter svaret følger
  [MM-U60](plans/vedtak.md#mm-u60) punkt 21–24.
- **Appen avgjør ikke:** hvilke utgifter som var påløpt før varselet.
- **Appen:** *utlede* ([VS-U3](plans/vedtak.md#vs-u3)).
- **Vedtak:** [OV-U89](plans/vedtak.md#ov-u89) (samler VS-U5).
  SK-12 (05.10). [MM-U1](plans/vedtak.md#mm-u1),
  utvidet til § 34.1 av [VS-U7](plans/vedtak.md#vs-u7). [VS-U8](plans/vedtak.md#vs-u8). [VS-U9](plans/vedtak.md#vs-u9).
- **Kjernen i dag:** ikke bygget. Reglene for `rigg_*` og `produktivitet_*`
  finnes i [`regler/vederlag.ts`](../kjerne/regler/vederlag.ts), men
  `regnUtSvar` setter dem til `null`, og en vurdering avvises. Varselet etter
  § 34.1.3 fra #264 og feltene i SK-11 (#262) hører hit.

### § 34.2.1 og § 34.2.2 — tilbud og aksept av tilbud

- **Utdrag:** § 34.2.1: «Totalentreprenøren kan gi eller byggherren kan kreve at
  totalentreprenøren gir et spesifisert tilbud […] Byggherren skal ta stilling
  til tilbudet innen rimelig tid.» § 34.2.2: «Justering av vederlaget skal skje
  etter bestemmelsene i 34.3 og 34.4, med mindre byggherren har akseptert et
  tilbud fra totalentreprenøren om slik justering.»
- **Utsagn:** TE: vederlagskrav med metoden tilbud. BH: standpunkt til metoden
  (godtar eller avslår tilbudet som metode) og `beloep`. BH: forespørsel om
  tilbud (ikke i formatet).
- **Predikat:**
  - BH godkjenner hele tilbudet: enighet ved sammenfall. Et akseptert tilbud er
    avtalt vederlag.
  - BH avslår metoden: vederlaget justeres etter § 34.3 eller § 34.4.
- **Appen avgjør ikke:** om BH tok stilling «innen rimelig tid».
- **Appen:** *utlede* for § 34.2.2. *Registrere og vise* for § 34.2.1
  ([VS-U3](plans/vedtak.md#vs-u3)).
- **Vedtak:** [VS-U3](plans/vedtak.md#vs-u3). [OV-U115](plans/vedtak.md#ov-u115).
  [KA-U88](plans/vedtak.md#ka-u88) om sammenfall. [KA-U87](plans/vedtak.md#ka-u87) punkt 8.
- **Kjernen i dag:** delvis. `tilbud` (§ 34.2.1) er eneste metode. `aksepterer_metode`
  er påkrevd, men usann avvises, og sann lagres ikke (#341).

### § 34.3 — enhetspriser og justerte enhetspriser

- **Utdrag:** § 34.3.1: «Gjelder kravet om vederlagsjustering forhold der
  kontraktens enhetspriser er anvendelige, skal disse benyttes.» § 34.3.3:
  «Unnlater han dette, har han bare krav på slik justering av enhetsprisen som
  den andre parten måtte forstå […] Dersom det ikke svares innen fristen,
  mister parten sine innsigelser mot kravet.»
- **Utsagn:** TE: vederlagskrav med metoden enhetspriser, eventuelt krav om
  justerte enhetspriser. Kravet om justering er varselet etter § 34.3.3, med
  datoen etter DRF-03 og [VS-U8](plans/vedtak.md#vs-u8). BH: `rettidighet` med hjemmel 34.3.3 og
  `beloep`.
- **Predikat:** for første ledd etter [VS-U4](plans/vedtak.md#vs-u4), som § 33.6.1. Annet ledd
  gir ingen predikat.
- **Appen avgjør ikke:** hva BH «måtte forstå», om svaret kom i tide, og om
  innsigelsene er tapt.
- **Appen:** *utlede* for første ledd. *Registrere og vise* for annet ledd
  ([VS-U3](plans/vedtak.md#vs-u3)).
- **Vedtak:** [VS-U4](plans/vedtak.md#vs-u4). DRF-03 (29.09, merknaden 10.10: endret av VS-U8).
  [VS-U2](plans/vedtak.md#vs-u2)
  (§ 34.3.3 annet ledd).
- **Kjernen i dag:** ikke bygget. Metoden kan ikke kreves, og `krever_justert_ep`
  er alltid usann. Regelen `reduksjon_ep_justering` finnes i
  [`regler/vederlag.ts`](../kjerne/regler/vederlag.ts). `ep_justering_varslet_i_tide`
  fra DRF-02 (#64) og `ep_justering_akseptert` fra SK-11 (#262) hører hit.

### § 34.4 — regningsarbeid og fradrag

- **Utdrag:** «Hvis det ikke foreligger anvendelige enhetspriser, skal
  vederlagsjusteringen skje i samsvar med bestemmelsene om regningsarbeid i
  punkt 30. Byggherren skal varsles før regningsarbeidet igangsettes.» Annet
  ledd: «For fradrag skal det gjøres en reduksjon i vederlaget som tilsvarer den
  besparelsen fradraget har ført til […]»
- **Utsagn:** TE: vederlagskrav med metoden regningsarbeid og
  kostnadsoverslag, eventuelt med negativt beløp (fradrag). TE: varsel før igangsetting. BH:
  standpunkt per kravpost, og eventuelt at varselet ikke ble gitt eller kom for sent.
- **Predikat:** standpunktet om beløp er et beløp med fortegn som ikke kan være
  gunstigere for TE enn kravet.
- **Appen avgjør ikke:** besparelsen ved et fradrag, og om regningsarbeidet ble
  varslet i tide.
- **Appen:** *vurdere selv* sammenlikningen med fortegn. *Registrere og vise* at varselet ikke
  ble gitt eller kom for sent, uten utledet virkning ([VS-U97](plans/vedtak.md#vs-u97) punkt 9).
- **Vedtak:** [KA-U9](plans/vedtak.md#ka-u9).
  [OV-U115](plans/vedtak.md#ov-u115). [VS-U96](plans/vedtak.md#vs-u96).
  [KA-U51](plans/vedtak.md#ka-u51) punkt 8: et trekk som gir BH et fradrag, avvises.
- **Kjernen i dag:** ikke bygget. Formatet krever beløp over 0, og
  `hold_tilbake` avvises i
  [`spor/vederlag/frysing.ts`](../kjerne/spor/vederlag/frysing.ts) (`utenforOmfanget`).

---

## § 35 Uenighet

### § 35.2 — totalentreprenørens søksmål

- **Del II:** punkt B.2.17 endrer § 35.2. Første ledd bokstav a om oppmann før
  overtakelsen gjelder ikke (VS-U97 punkt 10).
- **Utdrag:** TE må «a) kreve spørsmålet avgjort av en oppmann etter 50.3, før
  overtakelsen, eller b) ta de nødvendige skritt for å iverksette ordinær
  rettergang eller voldgift […] senest åtte måneder etter overtakelsen av hele
  kontraktsgjenstanden».
- **Utsagn:** ingen. Fristen regnes fra overtakelsen, som saken ikke kjenner.
- **Predikat:** ingen.
- **Appen avgjør ikke:** om fristen er overholdt, eller om kravet er tapt.
- **Appen:** *registrere og vise* bare fristen for å iverksette søksmål eller voldgift, uten
  dato ([VS-U97](plans/vedtak.md#vs-u97) punkt 5 og 10).
- **Vedtak:** [VS-U97](plans/vedtak.md#vs-u97), som samler VS-U42.
- **Kjernen i dag:** ikke bygget.

§ 35.1 (utførelsesplikt ved uenighet) er ikke i #309. KA-U14 sier at brev og
visning ikke fremstiller et trekk som at utførelsesplikten er bortfalt.

---

## § 5 Varsler og krav

### § 5 tredje ledd — innsigelse mot sent varsel eller svar

- **Utdrag:** «Hvis en part ønsker å gjøre gjeldende at den andre parten har
  varslet eller svart for sent, må han gjøre det skriftlig uten ugrunnet
  opphold etter å ha mottatt varsel eller svar. Gjør han ikke det, skal
  varselet eller svaret anses for å være gitt i tide.»
- **Utsagn:** begge parter: standpunkt i et svar om at et varsel, krav eller svar kom
  for sent. Mot et annet brev, og som protest mot en innsigelse: innlegg, eller tekst under
  «Forbehold» i et krav eller svar.
- **Predikat:** påberopelsen i et svar er innsigelsen etter § 5, og virkningen
  utledes der [VS-U97](plans/vedtak.md#vs-u97) punkt 2 sier det. Et innlegg gir ingen.
- **Appen avgjør ikke:** om innsigelsen kom i tide, og dermed om varselet eller
  svaret anses gitt i tide.
- **Appen:** *utlede* for standpunktet i svaret. Innlegget tolkes ikke.
- **Vedtak:** [VS-U89](plans/vedtak.md#vs-u89). [VS-U94](plans/vedtak.md#vs-u94).
  [VS-U96](plans/vedtak.md#vs-u96) punkt 1–14. [VS-U97](plans/vedtak.md#vs-u97) punkt 7.
  [MM-U47](plans/vedtak.md#mm-u47) (protest og bestridelse, og punkt 11 om MP-U4 og MP-U6). Nøytralt
  fristvarsel, TFR-06 (23.09).
- **Kjernen i dag:** standpunktet i svaret er bygget. Det finnes ingen egen kommando for
  innsigelse eller protest, og en lagret hendelse med dem gjør saken ikke forstått (rad VS-01 i
  [domenetabellen](domenetabell/README.md)).

---

## § 31.3 Endringsordre og endringsordresaken

### § 31.3 — endringsordren

- **Utdrag:** «En endringsordre skal være skriftlig og gi beskjed om at det
  kreves en endring, samt hva endringen går ut på. Endringsordren må være gitt
  av byggherrens representant […] eller av en person med skriftlig fullmakt til
  å utstede slike. Når totalentreprenøren mottar endringsordre i
  overensstemmelse med foregående ledd, blir han forpliktet til å utføre
  endringsarbeidet.»
- **Utsagn:** BH: endringsordre i en EO-sak, utstedt én gang, med pålegget og poster om vederlag
  og frist ([EO-U49](plans/vedtak.md#eo-u49) punkt 41). TE: ingen aksept. Uenighet om et utsagn
  går i en ny KOE som bestrider det (EO-U49 punkt 29–35). BH: hvilke KOE-saker endringsordren
  omfatter, før utstedelse.
- **Predikat:**
  - En endringsordre omfatter én eller flere hele KOE-saker. En KOE-sak kan
    inngå når grunnlaget er sendt, også uten registrert enighet
    ([MM-U34](plans/vedtak.md#mm-u34) punkt 20). Unntatt er en sak der TE har godtatt avslaget på
    grunnlaget eller trukket grunnlaget, til saken er åpen igjen
    ([OV-U146](plans/vedtak.md#ov-u146) punkt 3). Et frafall etter
    § 32.3 c hindrer ikke ([GR-U28](plans/vedtak.md#gr-u28)).
  - En KOE-sak inngår i høyst én endringsordre (EO-U49 punkt 7).
  - Endringsordren BH sender i EO-saken, lukker hver KOE-sak den omfatter, også
    når uenigheten består (EO-U49 punkt 9). Godkjenningen av grunnlaget
    alene lukker ikke saken ([EO-U12](plans/vedtak.md#eo-u12)).
  - Endringsordren revideres ikke. BH svarer på en bestridelse med en ny endringsordre
    (EO-U49 punkt 41). Bestridelsen følger posten ([EO-U76](plans/vedtak.md#eo-u76)).
- **Appen avgjør ikke:** om en endring er innenfor § 31.1 (sammenheng med
  kontrakten, 15 %-grensen). Om endringsordren endrer det som er avtalt
  ([MM-U60](plans/vedtak.md#mm-u60) punkt 8).
- **Appen:** *utlede.* For brev fra appen sørger appen for § 31.3 (fullmakt i
  godkjenningsflyten, GFK-06).
- **Vedtak:** [EO-U49](plans/vedtak.md#eo-u49), som tar over for de tidligere vedtakene om endringsordren.
  [EO-U73](plans/vedtak.md#eo-u73)–[EO-U76](plans/vedtak.md#eo-u76).
  [OV-U144](plans/vedtak.md#ov-u144). [OV-U146](plans/vedtak.md#ov-u146).
  [GR-U41](plans/vedtak.md#gr-u41) punkt 5. [GR-U42](plans/vedtak.md#gr-u42). Vedtaket 29.09 om
  at
  en EO-sak kan følge av en KOE-sak, men ikke erstatte den. B-02 punkt 3 (23.09).
  GFK-06 (23.09 og 24.09).
- **Kjernen i dag:** delvis. En godkjenning fra appen som er en endringsordre,
  sier at endringen kreves og hva den går ut på ([GR-U14](plans/vedtak.md#gr-u14)); et krav som følger
  av en endringsordre, identifiserer den ([GR-U16](plans/vedtak.md#gr-u16)). Kandidatkontrollen finnes som predikat
  (`kanInngaaIEo` i [`utledning.ts`](../kjerne/spor/forhold/utledning.ts)), men kalles ikke av
  kjernen: grunnlaget er sendt, TE har ikke godtatt avslaget på grunnlaget, og
  grunnlaget er ikke trukket. Ikke bygget: EO-saken, livsløpet, tilknytningen mellom
  saker, unntaket for en sak som alt er omfattet av en endringsordre (EO-U49 punkt 7) og
  lukkingen med endringsordren (#1378).

### Endringsordre som svar på grunnlaget og etter frafall

- **Utdrag:** § 32.3 a: «utstede endringsordre i henhold til 31.3». § 32.3 c:
  «mot å utstede endringsordre for allerede utført arbeid».
- **Utsagn:** BH: endringsordre i en EO-sak som *omfatter* KOE-saken, som svar
  på grunnlaget når BH ikke har svart (KA-U12). BH: endringsordre for utført
  arbeid etter frafall, i en EO-sak som omfatter KOE-saken ([GR-U28](plans/vedtak.md#gr-u28)).
- **Predikat:**
  - Endringsordren omfatter hele KOE-saken og lukker den, som andre endringsordrer (EO-U49 punkt
    9 og 15). Den revideres ikke (EO-U49 punkt 41).
  - Et frafall hindrer ikke at KOE-saken inngår i endringsordren. Krav knyttet til
    det utførte arbeidet og frist behandles i KOE-saken (GR-U28).
- **Appen avgjør ikke:** om endringsordren dekker det utførte arbeidet.
- **Appen:** *utlede* (§ 32.3 første ledd a og c, [VS-U3](plans/vedtak.md#vs-u3)).
- **Vedtak:** [OV-U140](plans/vedtak.md#ov-u140): første versjon.
  [EO-U49](plans/vedtak.md#eo-u49) punkt 1, 5, 9 og 15.
  [KA-U14](plans/vedtak.md#ka-u14).
  [GR-U41](plans/vedtak.md#gr-u41) punkt 5. EO-U49 punkt 1 og vedtaket 29.09: en
  endringsordrehendelse avvises i KOE-saken, så raden i KOE-saken kan
  bare være et grunnlagssvar. Lagringen av relasjoner mellom saker er B-01 i
  3.4 (se «Første versjon av TS-stien»).
- **Kjernen i dag:** `kanInngaaIEo` hindrer ikke en sak med frafall (GR-U28). Ikke
  bygget: EO-saken og lukkingen med endringsordren (#1378).

---

## Kravversjon, aksept og enighet

- **Utsagn:** TE: krav med `erstatter`, `aksept` som `gjelder` ett svar med
  regelversjonen TE fikk se, `trekk`, «ingen krav» i et spor som ikke er sendt.
  BH: svar med `erstatter` ved revisjon, og beslutningsgrunnlaget med
  standpunktene og sammenfallet.
- **Predikat:**
  - Enighet ved aksept eller sammenfall. Den er betinget til grunnlaget er
    avklart, og deretter virksom.
  - En ny kravversjon og et nytt svar godtas også i et spor med registrert enighet og når
    kravene er avgjort, fram til endringsordren ([KA-U52](plans/vedtak.md#ka-u52) punkt 5 og 6,
    [HF-U36](plans/vedtak.md#hf-u36) punkt 3). Løsningen avgjør ikke om enigheten står (MM-U60
    punkt 8).
  - Kravene er avgjort når grunnlaget er avklart, TE har sendt minst ett krav om vederlag eller
    frist, og hvert slikt krav er trukket eller har registrert enighet om byggherrens gjeldende
    svar ([MM-U62](plans/vedtak.md#mm-u62) punkt 4). Det sperrer ingen handling (punkt 5).
  - Et sendt brev beholder virkningen det hadde da det ble sendt. Utfallet
    utledes av de frosne standpunktene.
  - Et brev lagt til merkes ikke for et forbehold, og ingen handling sperres fordi det
    har et ([KA-U87](plans/vedtak.md#ka-u87) punkt 10).
  - En regelendring og registrert korrespondanse følger [B-10](plans/vedtak.md#b-10) og
    [MM-U60](plans/vedtak.md#mm-u60) punkt 9–20.
- **Appen avgjør ikke:** hva parten mener med et forbehold. Hva «ingen krav»
  gir avkall på, står i [HF-U35](plans/vedtak.md#hf-u35) punkt 7. Om et senere krav er avskåret, avgjør appen
  ikke.
- **Appen:** *utlede.*
- **Vedtak:**
  - [KA-U88](plans/vedtak.md#ka-u88) (byggherrens standpunkt, aksepten og enigheten), med
    [KA-U92](plans/vedtak.md#ka-u92);
  - [KA-U52](plans/vedtak.md#ka-u52) (kravversjonen) og [KA-U2](plans/vedtak.md#ka-u2);
  - [KA-U51](plans/vedtak.md#ka-u51) (trekket) og [HF-U35](plans/vedtak.md#hf-u35) («ingen
    krav», avkall og godtatt avslag);
  - [HF-U36](plans/vedtak.md#hf-u36) (byggherrens nye svar);
  - [KA-U87](plans/vedtak.md#ka-u87) (vilkår og forbehold);
  - [MM-U62](plans/vedtak.md#mm-u62) (kravene er avgjort);
  - [OV-U144](plans/vedtak.md#ov-u144), [OV-U146](plans/vedtak.md#ov-u146),
    [OV-U147](plans/vedtak.md#ov-u147) og [OV-U148](plans/vedtak.md#ov-u148) (sperret, avsluttet
    og åpen igjen);
  - [MM-U60](plans/vedtak.md#mm-u60) (det sendte brevet og regelendringer),
    [B-10](plans/vedtak.md#b-10) og [MM-U15](plans/vedtak.md#mm-u15);
  - [MM-U43](plans/vedtak.md#mm-u43) (saker løsningen ikke forstår) og [HF-U1](plans/vedtak.md#hf-u1);
  - [OV-U123](plans/vedtak.md#ov-u123) (brev sendt utenfor løsningen).
- **Kjernen i dag:** bygget for aksept, sammenfall, betinget og virksom enighet,
  «avklart», trekk, revisjon, kravene avgjort og saker som ikke er forstått
  (`Enighet` i [`utledning/typer.ts`](../kjerne/utledning/typer.ts), `enighetensVirkning` og `kraveneErAvgjort` i
  [`predikater.ts`](../kjerne/utledning/predikater.ts); `lesJournal` i [`leser.ts`](../kjerne/format/leser.ts)).
  Kommandoen `ingen_krav` avvises i første versjon (OV-U7). En hendelse som strider mot en
  enighet eller mot at et krav er falt bort, gjør saken ikke forstått når den ikke er et brev
  lagt til, og i et brev lagt til får elementet ingen virkning ([MM-U43](plans/vedtak.md#mm-u43) punkt 6–9).
  Radene KA-35–KA-41 i [domenetabellen](domenetabell/README.md) har tilfellene.

## Brevteksten

Teksten i et brev appen sender ([#369](https://github.com/khjohns/endringsmeldinger/issues/369)).
Ordlyden er [LV-U4](plans/vedtak.md#lv-u4) og [LV-U5](plans/vedtak.md#lv-u5), med [GR-U14](plans/vedtak.md#gr-u14) og [GR-U16](plans/vedtak.md#gr-u16); kravet til
begrunnelse og beskrivelse er [KA-U46](plans/vedtak.md#ka-u46),
[KA-U47](plans/vedtak.md#ka-u47), [KA-U33](plans/vedtak.md#ka-u33) og
[GR-U15](plans/vedtak.md#gr-u15). Den senere begrunnelsen er et innlegg. Arbeidsvalgene under
følger av vedtakene de viser til.

- **Kjernen i dag:** bygget. Generatoren er `lagBrevtekst` i
  [`frosset/brevtekst.ts`](../kjerne/frosset/brevtekst.ts), kontrollene av
  begrunnelsen og beskrivelsen er `avgrensninger` og `kravetsUtdypning` i
  [`nyttelast.ts`](../kjerne/kommandoer/nyttelast.ts), og kontrollen av teksten
  er `tekstavvik` i [`skriving.ts`](../kjerne/kommandoer/skriving.ts).
- **A1 (LV-U2, B-13 om regelversjon):** hver kommando som gir et brev fra appen,
  bærer de låste avsnittene klienten viste (`brevtekst`), laget med
  `forhaandsvis`. Serveren lager teksten selv og avviser en annen
  (`ANNEN_BREVTEKST`) og en kommando uten (`BREVTEKST_MANGLER`). Påkrevd nå,
  ikke fail-open. Registreringen `varsel` har ingen tekst.
- **A2 ([LV-U3](plans/vedtak.md#lv-u3), [VS-U11](plans/vedtak.md#vs-u11), [HF-U2](plans/vedtak.md#hf-u2), [HF-U1](plans/vedtak.md#hf-u1), B-13 05.10):** ett
  avsnitt for hvert krav, svar, utsagn og hver opplysning parten sier i brevet,
  og én setning per standpunkt, også de appen regner som uten virkning.
  «Prinsipalt» og «subsidiært» står slik brevet ordner standpunktene. Er svaret
  på vederlag eller frist subsidiært fordi grunnlaget er avslått eller prekludert,
  står byggherrens standpunkter til grunnlaget først, med henvisning til svaret på
  grunnlaget i samme brev eller til brevet det står i. Grunnlagssvaret er det i
  samme brev, ellers gjeldende svar før brevet. En revisjon viser til svaret den
  erstatter. Teksten fryses som den var ([MM-U9](plans/vedtak.md#mm-u9)).
- **A3 ([MM-U60](plans/vedtak.md#mm-u60) punkt 18 og 19):** et registrert brev får ingen tekst fra appen, og
  `brevtekst` i leveringsoppdraget er `null`.
- **A4 (LV-U2):** et brev med vedlegg får et avsnitt som lister dem. Det gjelder
  dokumentet, og leseren godtar et slikt avsnitt bare når brevet har vedlegg.
- **A5 (HF-U1):** et tidligere brev er «brev <n> av <dato>», der `<n>` er
  saksversjonen og datoen avsenderens dato for et registrert brev, ellers serverens
  tidsstempel som dato i Europe/Oslo. Saksnummeret er sak-ID-en; hva TS viser,
  avgjøres med opprettelsen (#370).
- **A6:** teksten lagres i dokumentet som avsnitt med `gjelder`, `laast` og
  `utdypning`, og kopieres til oppdraget (`OPPDRAGSFORMAT` 2). Ingen regel leser
  innholdet i teksten. Kontrollene leser bare om en begrunnelse eller en
  beskrivelse finnes, og GR-U14 setter TEs beskrivelse inn i byggherrens låste
  tekst uten å tolke den ([KA-U19](plans/vedtak.md#ka-u19)). Grunnlagssvaret og om sporet er
  subsidiært, kommer som argumenter fra skrivingen, så `frosset/` ikke når
  utledningen. Feltene er klassifisert i `LESBART`.
- **A7:** TEs vederlagskrav kan ha en valgfri utdypning under den låste teksten.
- **A8:** TEs beskrivelse av forholdet er utdypningen under grunnlagskravet og står
  bare i brevteksten. Grunnlagskravet har ikke lenger `beskrivelse`; kommandoen har
  `utdypning`.
- **Arbeidsvalg 11.10 (GR-U16):** endringsordrens dato eller nummer er feltet
  `endringsordre` i grunnlagskravet, et lagret navn ført i
  [registeret](datamodell/kjernehendelser.toml). Det er påkrevd i underkategorien
  endringsordre og ikke tillatt ellers, i hver rad, så også en registrering av et
  slikt krav avvises uten det (oppdragsgiver 11.10, svaret i #369). Teksten sier
  «TE viser til endringsordren «<verdi>».» etter setningen i LV-U4 punkt 1.
- **Arbeidsvalg 11.10 (LV-U4 punkt 2, [KA-U9](plans/vedtak.md#ka-u9), B-13):**
  «eks. mva.» står ved hvert beløp i teksten: i kravet, i svaret og i trekket.
- **Oppdragsgiver 11.10 (GR-U13, GR-U14, svaret i #369):** er TEs krav registrert
  korrespondanse, siterer ikke godkjenningen noen beskrivelse, men viser til
  pålegget i det registrerte brevet: «… slik pålegget er beskrevet i TEs krav i
  brev <n> av <dato>.» Et krav fra appen uten beskrivelse, som bare kan finnes
  etter en regelendring mellom kravet og svaret, gir ingen godkjenning som
  endringsordre fra appen (`PAALEGGET_IKKE_BESKREVET`).
- **Oppdragsgiver 12.10 ([LV-U5](plans/vedtak.md#lv-u5), svaret i
  [#414](https://github.com/khjohns/endringsmeldinger/issues/414)):** standpunktet
  om at varselet kom i tide, også etter en innsigelse som gis opp, nevner varselet
  det gjelder. Teksten lages i `standpunkttekst`, og navnene på varslene står i
  `VARSELET`.
- **Arbeidsvalg 12.10 ([GR-U1](plans/vedtak.md#gr-u1), LV-U4 punkt 6, svaret i
  [#369](https://github.com/khjohns/endringsmeldinger/issues/369#issuecomment-6117469247)):**
  aksepten leser saken når den sendes, ikke svaret slik det var da det ble sendt.
  Har byggherren godkjent grunnlaget etter et subsidiært svar på vederlag eller
  frist, er svaret ikke lenger subsidiært, og aksepten sier bare at TE godtar
  byggherrens svar i brevet det står i, uten «men ikke i byggherrens standpunkt
  til grunnlaget». Det sendte svarbrevet står som det ble sendt (MM-U9).
- **VS-U15 ([#411](https://github.com/khjohns/endringsmeldinger/issues/411)):** TEs
  eget varsel etter § 33.4 uten dager har ordlyden i [VS-U15](plans/vedtak.md#vs-u15). Et brev fra appen
  der varselet er det eneste elementet og ikke har en opplysning om datoen, er
  varselet, og datoen er serverens. I et fristkrav med varselet står setningen i
  LV-U4 punkt 3 som før; et varsel uten dato i et annet brev kan ikke uttrykkes.
- **Arbeidsvalg 12.10 ([VS-U15](plans/vedtak.md#vs-u15), [MM-U1](plans/vedtak.md#mm-u1), SK-12,
  [#411](https://github.com/khjohns/endringsmeldinger/issues/411)):** et senere
  fristkrav viser til varselet fra appen gjennom sporet, som til et registrert
  varsel: byggherrens standpunkt om rettidighet gjelder det. Teksten i fristkravet
  endres ikke. Et fristkrav som oppgir en dato for varselet etter et varsel fra
  appen, avvises (`VARSEL_REGISTRERT`), fordi datoen er satt (SK-12).
- **Arbeidsvalg 12.10 ([VS-U16](plans/vedtak.md#vs-u16),
  [#411](https://github.com/khjohns/endringsmeldinger/issues/411)):** et trukket fristkrav
  lukker ikke sporet, og et nytt krav kan sendes (OV-U144 punkt 3). Registreringen av et varsel
  sendt
  utenfor appen er uendret, også etter kravet: appen kontrollerer ikke datoen mot
  kravet, fordi datoen er partens opplysning og kan bestrides
  ([MM-U1](plans/vedtak.md#mm-u1), MM-U7), og et
  varsel registrert etter et svar følger MM-U60 punkt 21–24.

---

## Hvor oppfølgingen hører til

| Issue eller punkt | Bestemmelse |
| --- | --- |
| [#341](https://github.com/khjohns/endringsmeldinger/issues/341): vurderingene som godtas, men ikke lagres | `spesifisert_krav_ok`: § 33.6.1. `aksepterer_metode`: § 34.2.2. `hovedkrav_varslet_i_tide`: § 34.1.2 |
| Grunnlagsfeltene i regelsettet (tillegget 10.10 i #309) | `Fristkrav`: § 33.7. `Vederlagskrav` og `GrunnlagForStandpunkt`: § 34.1 |
| Standpunktene `beloep` og `dager` uten egne felt (rettelsen 10.10 i #309) | § 33.6.1 og § 33.7, § 34.1.1 |
| Kodene ([#335](https://github.com/khjohns/endringsmeldinger/issues/335)) | § 32.1 og § 32.2 (kategoriene), § 34.2 (metodene), resultatverdiene |
| DRF-02 (#64), SD-04 (#76), #237 | § 33.6.2, § 34.3.3, § 32.3 annet ledd |
| SD-02 (#231), GR-17 (#235), KA-14, DT-02, GR-04 og GR-05 (#256) | § 32, trekk og ny kravversjon; § 32.3 c |
| SK-11 (#262), SK-12 for § 34.1.3 (#264) | § 34.1.3, § 34.2, § 34.3 |
