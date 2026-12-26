---
name: vedtak
description: Spørsmålene til oppdragsgiver om domenet og vedtakene som føres av svarene, i endringsmeldinger. Hvordan spørsmålene stilles, kontrolleres og lagres, og hvordan vedtaks-PR-en føres i vedtaksregisteret. Brukes når domenespørsmål skal stilles til oppdragsgiver, eller når svar skal føres som vedtak.
---

# Spørsmål og vedtak

Episodene bak reglene står i [episodefila](episoder.md).

Domenespørsmålene fra øktene går gjennom orkestratoren, ikke rett til
oppdragsgiver.

## Hva som er et vedtak

- **Hva et vedtak er.** Et vedtak sier hva som binder partene, hvilken virkning en handling
  har, hvordan NS 8407 tolkes, og hva løsningen teller eller regner. Hvordan skjemaet,
  visningen og arbeidsflyten er bygget opp, står i brukerforløpet og endres av brukerprøven
  uten nytt vedtak (#1534). «Hva løsningen teller eller regner» leses
  som det som regnes med etter kontrakten. Hva oversiktene summerer, er beslutning eller
  design. Klassen avgjøres av testen under, i denne rekkefølgen (#1534):
  1. Har raden en setning om hva som binder partene, hvilken virkning en handling har,
     hvordan kontrakten tolkes (NS 8407 og kontraktsgrunnlaget), hva som regnes med etter
     kontrakten (frist, beløp, enighet, «i tide»), eller hvem som har tilgang, og står
     setningen ikke i et annet gjeldende vedtak? Da er raden *vedtak*, og resten av teksten er design- eller beslutningsdel.
  2. Sier raden hvordan løsningen er bygget, lagrer, leverer eller drives, eller hva som
     venter til en senere versjon? Da er raden *beslutning*. Den avgjøres av
     oppdragsgiver og endres med en ny beslutning.
  3. Ellers sier raden hvordan skjemaet, visningen og arbeidsflyten er bygget opp. Da er
     den *design*, og står i brukerforløpet eller `system.md`. Brukerprøven endrer den uten
     vedtak, men en endring som ville endre noe et vedtak sier, krever nytt vedtak.

  En *post* er en rad i [vedtaksregisteret](../../../docs/vedtaksregister/README.md), og
  *vedtak* er klassen. Hver post har en klasse, og feltene for delene og det andre hjemmet
  står i [registeret](../../../docs/vedtaksregister/README.md#klassen).
- **Ordlyden i visningen og brevene.** Et vedtak angir budskapet, ikke den konkrete
  ordlyden. Det gjelder all synlig tekst i visningen og brevene: brevtekstene, overskriftene,
  knappene, etikettene og meldingene. Den konkrete ordlyden er design eller beslutning, for
  eksempel om det første laget i et brev har lagslinjen «Prinsipalt», eller hva en knapp
  heter. Den står i brukerforløpet, [systemfila](../../../.interface-design/system.md) eller
  [språkfila](../../../docs/sprak.md). Et spørsmål om ordlyden stilles derfor ikke som et
  juridisk spørsmål og føres ikke som vedtak. Oppdragsgiver 13.11, ordrett: «det prinsipielle
  budskapet fremgår av vedtak. Konkret ordlyd er derimot design eller beslutning, feks om
  prinsipalt skrives eller ikke.» (#1433) Oppdragsgiver 14.11, ordrett: «flere vedtak angir
  ordlyd for frontend. Det mener jeg blir feil - det er design eller beslutninger. Vedtak må
  angi budskapet - men ikke konkret ordlyd.» (#1534)

  Et sendt brev betyr det det sa da ([MM-U50](../../../docs/plans/vedtak.md#mm-u50)), så
  prinsippet endrer aldri et brev som er sendt. En post som i dag fastsetter ordlyd, får
  ordlyden som designdel eller beslutningsdel når den klassifiseres på nytt etter #1534. Til
  da endres den ordlyden gjennom vedtaksregisteret, som en omklassifisering og ikke som et
  nytt juridisk spørsmål.

  Er ordlyden det som gjør brevet til en bestemt rettslig handling eller avgrenser den,
  gjelder svaret 1 A i
  [vurderingen av ordlyd](../../../docs/vedtaksregister/vurdering-ordlyd-2026-11-14.md#svaret)
  (oppdragsgiver 14.11, ordrett: «Ja»): «Vedtaket sier hva brevet skal meddele: handlingen,
  virkningen og avgrensningen, for eksempel at byggherren bekrefter et svar byggherren alt har
  gitt, og ikke utsteder en endringsordre nå. Den konkrete ordlyden er design eller
  beslutning, som i LV-U73. En ny ordlyd må meddele det samme, og en ordlyd som ville endre
  handlingen, virkningen eller avgrensningen, krever nytt vedtak. En ny ordlyd for en slik
  setning tas i bruk først når en uavhengig kontroll har prøvd den mot budskapet i vedtaket.
  Kontrollen føres i issuet, og er det tvil om budskapet er det samme, stilles det som
  spørsmål. En ny ordlyd gjelder bare nye brev. Et sendt brev står slik det ble sendt
  (MM-U50).»
- **Hvem som retter klassen.** Klassen er en arbeidsvurdering. Orkestratoren kan rette den,
  men bare etter at en subagent eller en egen økt har kontrollert rettingen uavhengig,
  etter testen over. Rettingen føres i issuet med resultatet av kontrollen. Det samme
  gjelder klassen for en ny post (#1534).
- **Vedtak ved behov.** Nye domenevedtak stilles bare når et issue i den
  kritiske stien trenger dem.
  Den kritiske stien er milepælen «Første ekte sak». Unntakene er samlevedtakene: for alle
  temaene i steg 4 i #1534 (svar 21 B i [PR #1537](https://github.com/khjohns/endringsmeldinger/pull/1537)),
  og når et samlevedtak trengs etter
  [punkt 3 i kriteriene i #2726](https://github.com/khjohns/endringsmeldinger/issues/2726#issuecomment-7462800128)
  (oppdragsgiver 11.12): ved motstrid, etter størrelsen eller når oppdragsgiver ber om det.
  Antallet endringer utløser det ikke alene.
  - **Størrelsen** telles av `vedtaksregister.py` med den
    [smale tellingen](https://github.com/khjohns/endringsmeldinger/issues/2726#issuecomment-7463488385),
    og verktøyet varsler for hvert samlevedtak over grensen.
  - **Motstrid** kan ikke telles. Den oppdages på to måter. Kommer et nytt tillegg på et
    samlevedtak som har andre tillegg, varsler verktøyet, og vedtaks-PR-en leser tilleggene
    mot hverandre ([vedtaks-PR-en](vedtaks-pr.md)). Finner en økt ellers motstrid mellom to
    gjeldende tillegg, føres den i et issue med lenke til #2726, med de to postene og
    punktet de sier ulike ting om.
- **Prinsipp før enkeltvedtak.** Følger svaret av et vedtatt prinsipp, trengs
  ikke et eget vedtak. Valget føres da som arbeidsvalg i paragrafmatrisen,
  domenetabellen eller issuet, med henvisning til prinsippet, og står til
  review. Et eget vedtak trengs når valget ikke følger av et prinsipp, endrer et
  vedtak eller blir en kontrakt. Et valg om skjemaet, visningen eller arbeidsflyten føres i
  brukerforløpet og ikke som en post i registeret. Er spørsmålene mange og detaljerte, gå rett til én
  samlet tilslutning: ett helhetlig forslag, eventuelt prøvd i juridisk
  sparring, som oppdragsgiver kan svare «ja» på med rettelser per punkt.
- **Prøv hver ny setning før den føres** (oppdragsgiver 26.12, #3498). Endrer den utfallet i
  et forløp? Følger den av en regel eller et prinsipp som alt står? Følger den, skrives den
  ikke i vedtaket. Trenger koden eller modellen den, står den der, med henvisning til
  prinsippet. Er det et ventet utfall, blir den en test.

## Innholdet i et spørsmål

- **Det prinsipielle først.** Still først spørsmålene som avgjør retningen. Et
  eksempel er om appen skal vurdere selv eller bare registrere, eller hva et
  sendt brev binder. Detaljene venter til retningen er avgjort: for
  kjerne-oppgaver stilles de i kartleggingen (punkt 1 i
  [orkestreringsskillen](../orkestrering/SKILL.md#1-kartlegg-før-du-fordeler)), ellers i byggeøkta for
  bestemmelsen.
- **Ett spørsmål, én beslutning.** Alternativene svarer på samme spørsmål. Blander et
  spørsmål det som følger av et vedtak med et nytt produktvalg, deles det: det som følger
  av vedtaket, skrives som avgrensning med vedtaket som belegg, og det nye valget blir et
  eget spørsmål, gjerne utenfor oppgaven (#1336).
- **Skriv alternativene i vedtaksform.** Det valgte alternativet blir
  vedtaksteksten ordrett, og et alternativ oppdragsgiver forkaster, blir
  «Forkastet» ordrett ([vedtaksregisteret](../../../docs/vedtaksregister/README.md)).
  Skriv dem derfor i kontraktens begreper og uten kodenavn (avsnitt 8 i
  hovedplanen), og så fullstendige at de kan stå alene i vedtaksfila.
- **En virkning gjengis med alle vilkårene.** Sier et alternativ, en anbefaling eller en
  tekst i en skisse hvor lenge noe binder eller gjelder, tas hvert vilkår i vedtaket med,
  også de som ikke virker aktuelle i saken (#1336).
- **En ny handling eller tilstand prøves mot portene.** Et spørsmål om en handling utover
  grunnsettet, eller en ny betegnelse, stilles med portene i
  [vurderingsfila](../../../docs/vurdering-handlinger-og-tilstander-2026-11-15.md#skjemaet) som
  mal og viser til [OV-U97](../../../docs/plans/vedtak.md#ov-u97). Svaret føres som rad i
  [handlingsregisteret](../../../docs/datamodell/handlinger.toml) i samme PR som vedtaket.
- **Skill belegg fra antakelse i anbefalingen.** Bygger en anbefaling på hva brukere
  gjør eller trenger, som «den vanligste veien», sier den at det er en antakelse, eller
  viser til prøven som fant det (#1336).

## Kontrollene før spørsmålene stilles

Les [kontroller.md](kontroller.md) før et spørsmål stilles.

## Når spørsmålene stilles

- **Samle før du spør.** Still spørsmålene fra øktene samlet. Hvert spørsmål
  har alternativer, belegg i kontraktsteksten eller vedtaket, en anbefaling og
  hva valget styrer. Kommer spørsmål fra flere økter omtrent samtidig, vent på
  dem. En økt som venter, tar bare det som ikke avhenger av svaret
  ([arbeidsøkt-skillen](../arbeidsokt/SKILL.md#tid-og-kontekst)).
- **Still dem slik oppdragsgiver kan svare.** Skill de juridiske spørsmålene fra
  de tekniske. Har et spørsmål både en juridisk og en teknisk side, regnes det som
  juridisk. Spørsmål som berører rettsregler (NS 8407, kontraktens bestemmelser,
  preklusjon, varsling og lignende) stilles aldri med spørsmålsverktøyet
  (`AskUserQuestion`): «Ønsker fremover at alle domenespørsmål som berører
  rettsregler ikke bruker spørsmålsverktøyet». De legges
  fram som en nummerert liste i tekst, med bakgrunn, belegg i kontraktsteksten
  eller vedtaket, alternativene i vedtaksform, anbefalt svar og hva valget styrer,
  så oppdragsgiver kan svare «ja» eller rette enkeltpunkter. Still de juridiske i
  kontraktens språk, uten kodenavn. Tekniske spørsmål og spørsmål om prioritering
  kan fortsatt stilles med spørsmålsverktøyet, med en anbefaling som kan godtas
  samlet. Spørsmålsverktøyet tar høyst fire spørsmål per kall. Er
  det flere tekniske spørsmål, eller vil oppdragsgiver det, legg dem fram som en
  nummerert liste i tekst med anbefalt svar.
- **Hvert spørsmål står på egne bein i verktøyet.** Tekst du skriver før et
  kall til spørsmålsverktøyet, vises ikke for oppdragsgiver i appen. Bakgrunnen,
  alternativene og anbefalingen skal derfor stå i selve spørsmålet og i
  beskrivelsene av alternativene. Trengs mer tekst, avslutt turen med listen i
  stedet for å kalle verktøyet (FK runde 5).
- **Lagre spørsmålene ordrett før du stiller dem.** Skriv hvert spørsmål med
  alle alternativene, etikett og beskrivelse slik de vises i verktøyet eller
  står i listen, til en fil før spørsmålet stilles. Før svarene inn i samme fil. Vedtaket føres fra den fila,
  også de forkastede alternativene, av orkestratoren eller en subagent. Venter et issue på
  svaret, står spørsmålet også der, med etiketten `venter-på-svar`
  ([GitHub-skillen](../github/SKILL.md#etikettene)).

## Når svaret kommer

- **Passer svaret ikke på et alternativ, still et oppfølgingsspørsmål** med
  lesningene du ser. Velg ikke selv.
- **Send svaret ordrett** til hver økt det berører, også til økter som ikke
  stilte spørsmålet. Retter et senere svar et tidligere, si uttrykkelig hvilken
  tekst som ikke lenger gjelder.

## Vedtaks-PR-en

Vedtakene føres i [vedtaksfila](../../../docs/plans/vedtak.md), som er
autoritativ for dem og var avsnitt 3.1 i hovedplanen (#1020), gjennom
[vedtaksregisteret](../../../docs/vedtaksregister/README.md). Arbeidsøktene
skriver ikke der.

Les [vedtaks-pr.md](vedtaks-pr.md) før en vedtaks-PR føres.
