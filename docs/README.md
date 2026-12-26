# Dokumentasjonsindeks

Les dokumentene etter spørsmålet du vil besvare. Gjeldende referanser står først;
daterte undersøkelser og tidligere løsningsspor står under historisk underlag.

## Start her

| Når du vil forstå | Les |
| --- | --- |
| Hva brukerne gjør og skal forstå gjennom en sak | [Brukerforløpene](domenetabell/brukerforlop/README.md) og [dekningsoversikten](domenetabell/brukerforlop/dekning.md) |
| Hvordan Varden skal utformes | [Designsystemet](../.interface-design/system.md) og [språkfila](sprak.md) |
| Systemets ansvar og grenser | [CLAUDE.md](../CLAUDE.md#domenekjernen), [TS-kjernen](../kjerne/), [serveren](../server/) og [dataflyten](datamodell/relasjoner.md) |
| Dataene som lagres og utveksles | [Tabeller](datamodell/tabeller.md), [kjernehendelser](datamodell/kjernehendelser.md) og [relasjoner og dataflyt](datamodell/relasjoner.md) |
| Vedtatt atferd og begrunnelsen for den | [Vedtaksfila](plans/vedtak.md), [vedtaksregisteret](vedtaksregister/README.md) og [domenetabellen](domenetabell/README.md) |
| Arbeidsrekkefølgen fram mot Første ekte sak | [#1065](https://github.com/khjohns/endringsmeldinger/issues/1065); [#1534](https://github.com/khjohns/endringsmeldinger/issues/1534) samler vedtaksoppryddingen |
| Plan, åpne beslutninger og funnstatus | [Hovedplanen](plans/2026-09-16-godkjenning-og-varig-levering.md); historiske og avsluttede funn, tidligere arbeidspakker og eldre leveransemerknader står i [arkivet](plans/arkiv.md) |

Arbeid som pågår eller venter, føres i GitHub-issues og
[milepælene](https://github.com/khjohns/endringsmeldinger/milestones).
Vedtaksfila er autoritativ for vedtakene og genereres fra vedtaksregisteret.
Hovedplanen og arkivet eier funnstatusen; denne indeksen beskriver bare leseveien.

## Domenet og målarkitekturen

| Referanse | Formål |
| --- | --- |
| [Domenetabellen](domenetabell/README.md) · [kontrakten for flyten](domenetabell/README.md#kontrakten-for-flyten) | Forventet atferd, begreper og kontrakter med kildehenvisninger |
| [Bevis-sakene for målmodellen](domenetabell/bevis-saker-maalmodell.json) · [TS-kjernen](../kjerne/) | Regelbevis og den delte domenekjernen. Python-bevisene er historisk arkiv |
| [Paragrafmatrisen](paragrafmatrise-koe-eo-forsering.md) | Bestemmelsene i NS 8407 knyttet til utsagn, predikater, vedtak og kjernen |
| [B-17](plans/vedtak.md#b-17) · [arbeidspakken FK](plans/2026-09-16-godkjenning-og-varig-levering.md#fk--koe--eo--og-forseringsdomenet-i-ts-b-17) | Vedtaket og planreferansen for KOE-, EO- og forseringsdomenet i TS |

Varden er dagens saksvisning. Python-backenden og Supabase-sporet ble slettet
08.11.2026 ([#49](https://github.com/khjohns/endringsmeldinger/issues/49)).
Eldre arkitekturskisser og overgangsplaner under gjelder derfor sitt daterte
utgangspunkt, og må leses mot gjeldende vedtak og referanser.

## Referanse — hvordan systemet virker

| Referanse | Formål |
| --- | --- |
| [Tabellregisteret](datamodell/tabeller.md) | Tabeller i SQL Server og data utenfor databasen. Kilde: [tabeller.toml](datamodell/tabeller.toml) |
| [Relasjoner og dataflyt](datamodell/relasjoner.md) | Koblinger, ER-diagrammer og utveksling med Catenda. Kilder: [relasjoner.toml](datamodell/relasjoner.toml), [dataflyt.toml](datamodell/dataflyt.toml) og [katalog.json](datamodell/katalog.json) |
| [Kjernehendelsene](datamodell/kjernehendelser.md) | Hendelsestyper og felt som TS-kjernen skriver. Kilde: [kjernehendelser.toml](datamodell/kjernehendelser.toml) |
| [Handlingene og tilstandene](datamodell/handlinger.md) | Hver handling og betegnelse med part, spor, kilde og status, etter OV-U97. Kilde: [handlinger.toml](datamodell/handlinger.toml) |
| [Særreglene i dagens kjerne](saerregler/README.md) | Hver regel i kjernen, serveren og basen, og om den gjenstår, er bygget eller faller når den nye kjernen bygges. En kartlegging, ikke en regelkilde |
| [Språkfila](sprak.md) · [designsystemet](../.interface-design/system.md) | Ord, brevtekst, tokens og mønstre i Varden |
| [Beslutningslogg](adr/README.md) | Juridiske drøftelser: [varsling og kontraktsforhold](adr/001-varsling-og-kontraktsforhold.md) og [særskilt krav og varsel etter § 34.1.2](adr/002-saerskilt-krav-og-varsel-etter-34-1-2.md). Vedtakene står i vedtaksfila |
| [Boardet i Catenda](catenda-board.md) | Oppskrift for drift: boardet for et prosjekt, typene, statusene og tilgangsstyringen |
| [Catendas API-spesifikasjoner](tredjepart-api/) | Uendrede kopier av tredjepartens OpenAPI-spesifikasjoner |
| [CLAUDE.md](../CLAUDE.md) · [reglene](../.claude/rules/) | Stabile arbeidsregler; egne regler for [database](../.claude/rules/database.md), [tester](../.claude/rules/tester.md), [tilgang](../.claude/rules/tilgang.md), [kjerne](../.claude/rules/kjerne.md) og [dokumentasjon](../.claude/rules/dokumentasjon.md) |

Markdown og Excel i datamodellen er genererte visninger. Rett kilderegistrene og
generer på nytt; se reglene for dokumentasjon.

## Datalag, tilgang og levering

| Referanse | Formål |
| --- | --- |
| [Transaksjonsplanen](plans/2026-09-17-atomisk-utstedelse-og-outbox.md) | Kontrakten for kommandoer, låser og worker |
| [Tilgangsmekanismen, design v2 (B-02)](design-b02-tilgangsmekanisme-v2-2026-09-23.md) | Kontrakten for tilgangskontekst og skrivevakt |

Disse er normative der de er mer presise enn hovedplanen, jf.
[hovedplanens kildehierarki](plans/2026-09-16-godkjenning-og-varig-levering.md#12-dokumentenes-rolle).
Plattformbeskrivelsene har historiske premisser; les kontraktene sammen med
[gjeldende vedtak](plans/vedtak.md).

## Historisk underlag

Auditer, reviewer, oppdrag, prøver og konsolideringer bevarer begrunnelsene og
undersøkelsene fra den angitte datoen. Påstander om status, alvorlighet og
kjøringer i disse dokumentene gjelder den undersøkte versjonen. Bruk
hovedplanen, arkivet og vedtaksfila for gjeldende status og vedtak.

Dokumentene ligger i [`historikk/`](historikk/). Tre grupper ligger igjen i
`docs/`: dokumentene hovedplanen gir en gjeldende rolle i
[avsnitt 1.2](plans/2026-09-16-godkjenning-og-varig-levering.md#12-dokumentenes-rolle),
dokumentene en flettet migrasjon eller kjernen viser til, og dokumentene som
teksten i en importert vedtakspost lenker til. Disse stedene kan ikke endres i en
ren dokumentendring (`vedtaksregister.py --sjekk` avviser endret vedtakstekst).

### Modell- og arkitekturvurderinger

- [design: lagringsformatet for hendelsene TS skriver (B-10)](design-hendelsesformat-2026-10-09.md)
- [forslag: målmodell](forslag-maalmodell-2026-10-09.md) · [kontrollskript](vedlegg/maalmodell-2026-10-09/kontroll.ts)
- [målbildet for kjernen og byggestegene](vedlegg/maalbilde-kjernen-2026-12/README.md) · [modellen i Lean](vedlegg/vernet-2026-12-25/modell/README.md)
- [vurdering: vedtakene mot NS 8407 og avtaleloven](historikk/vurdering-vedtak-mot-avtaleloven-2026-10-15.md)
- [vurdering: vedtakene 25.10](historikk/vurdering-vedtakene-2026-10-25.md)
- [vurdering: målbildet, arkitekturen og overgangen til TS](historikk/vurdering-maalbilde-og-ts-overgang-2026-10-20.md)
- [vurdering: behovet i første versjon](historikk/vurdering-behov-forste-versjon-2026-10-13.md) · [kartleggingene](vedlegg/kartlegging-forste-versjon-2026-10-13/premisser.md)
- [vurdering: begrunnelse per punkt og oversiktstabell](historikk/vurdering-begrunnelse-per-punkt-2026-10-31.md)
- [vurdering: kontraktskontroll av OV-U3–OV-U7 og VS-U17–VS-U21](vedlegg/review-kontraktskontroll-ov-vs-2026-10-13.md)
- [vurdering: hvor TS-kjernen kjører på serveren (B-18)](vurdering-b18-serverplassering-2026-10-10.md)
- [vurdering: rapportering på saksnivå og prosjektnivå](vurdering-rapportering-2026-12-02.md)
- [vurdering: målarkitekturen mot domenet](historikk/vurdering-maalarkitektur-mot-domenet-2026-10-20.md) · [prompten til sparring](vedlegg/vurdering-maalarkitektur-2026-10-20/prompt-sparring.md)
- [vurdering: JSON i Azure SQL Database (B-12)](vurdering-json-azure-sql-2026-10-11.md)
- [prøve: tilgangsmekanismen og lagringsformene i T-SQL (B-12)](prove-azuresql-2026-10-11.md)
- [forslag: målarkitektur og beslutningsprøve](forslag-maalarkitektur-og-beslutningsproeve-2026-10-07.md) · [opprinnelig forslag](vedlegg/arkitekturvalg-2026-10-07/README.md)
- [metodeprøve: fristkrav og tidsinnsigelser](vedlegg/metodeprove-frist-2026-10-08/README.md)
- [reviewoppfølging: målarkitektur og gjennomføring](review-oppfolging-arkitektur-2026-10-07.md)
- [vurdering: avhengigheter og arkitekturvalg](historikk/vurdering-avhengigheter-og-arkitekturvalg-2026-10-07.md) · [backend](vedlegg/avhengigheter-2026-10-07/backend.md), [frontend](vedlegg/avhengigheter-2026-10-07/frontend.md) og [arkitektur](vedlegg/avhengigheter-2026-10-07/arkitektur.md)

Daterte forslag, vurderinger og metodeprøver som begrunner modell- og arkitekturvalgene.

### Historisk underlag for datalag, tilgang og levering

Daterte prototyper, reviewer, design og oppdrag fra tidligere løsningsspor.

- [prototype v2 for B-02](vedlegg/b02-prototype-v2-2026-09-23/kjor.sh)
- [uavhengig review: tilgangsmekanisme (B-02)](historikk/review-b02-tilgangsmekanisme-2026-09-23.md) · [bevis og kjøreoppskrift](vedlegg/b02-prototype-2026-09-22/REVIEW.md)
- [arkitekturpresiseringer 21.09](arkitekturforinger-2026-09-21.md)
- [design: durable inbox og outbox](design-durable-inbox-outbox-2026-09-17.md)
- [design: målskjema for databasen](design-maalskjema-database-2026-09-20.md)
- [oppdrag: datamodell og funksjonskart (spor M)](historikk/prompt-datamodell-og-funksjonskart-2026-09-29.md)
- [oppdrag: repositoriene i F0b, fase 2](historikk/prompt-f0b-fase2-repositorier-2026-09-24.md) · gjennomføringene av [løp a](historikk/gjennomforing-f0b-lop-a-2026-09-24.md) og [løp b](historikk/gjennomforing-f0b-lop-b-2026-09-24.md)

## Oppdrag, kartlegginger og gjennomføringer 22.09–05.10 — historisk underlag

Daterte oppdrag, kartlegginger og gjennomføringsnotater, etterfulgt av konsolideringsrunden for hovedplanen.

- [kartlegging: strukturen i spor D](historikk/kartlegging-struktur-spor-d-2026-10-05.md) · [oppdrag](historikk/prompt-strukturkartlegging-spor-d-2026-10-05.md)
- [gjennomføring: nøytralt fristvarsel](historikk/gjennomforing-noytralt-fristvarsel-2026-10-04.md)
- [gjennomføring: tabellregisteret, første runde (spor M, 1a)](historikk/gjennomforing-spor-m-1a-2026-09-29.md)
- [gjennomføring: hendelseskatalogen, første runde (spor M, 1b)](historikk/gjennomforing-spor-m-1b-2026-09-29.md)
- [gjennomføring: relasjoner, ER-diagram og dataflyt (spor M, 1c)](historikk/gjennomforing-spor-m-1c-2026-09-29.md)
- [designnotat: B-13, hvem avgjør resultatet](design-b13-sannhetskilde-2026-09-23.md) · [oppdrag](historikk/prompt-b13-backend-eier-reglene-2026-09-23.md)
- [kartlegging: frontendens domeneregler](historikk/kartlegging-domeneregler-frontend-2026-09-23.md) · [oppdrag: BR-01 og spor D](historikk/prompt-spor-d-br01-2026-09-23.md)
- [gjennomføring: spor D](historikk/gjennomforing-spor-d-2026-09-23.md)
- [gjennomføring: kjernen i datalaget (F0b)](historikk/gjennomforing-f0b-kjernen-2026-09-23.md) · [mutasjoner](vedlegg/f0b-kjernen-2026-09-23/mutasjoner.py) · [oppdrag](historikk/prompt-f0b-kjernen-2026-09-23.md)
- [uavhengig review: kjernen i datalaget (F0b)](historikk/review-f0b-kjernen-2026-09-23.md) · [forsøk og mutasjoner](vedlegg/review-f0b-kjernen-2026-09-23/README.md) · [oppdrag](historikk/prompt-review-f0b-kjernen-2026-09-23.md)
- [oppdrag: PostgreSQL 17 i CI (F0)](historikk/prompt-f0-postgresql-i-ci-2026-09-22.md) · [gjennomføring](historikk/gjennomforing-f0-postgresql-ci-2026-09-22.md)
- [oppdrag: testvedlikehold i F0](historikk/prompt-f0-testvedlikehold-2026-09-22.md) · [gjennomføring](historikk/gjennomforing-f0-testvedlikehold-2026-09-22.md)
- [gjennomføring: TST-02/KR-15](historikk/gjennomforing-tst02-2026-09-22.md)
- [design: tilgangsmekanisme (B-02)](historikk/design-b02-tilgangsmekanisme-2026-09-22.md) · [oppdrag](historikk/prompt-b02-tilgangsmekanisme-2026-09-22.md) · [prototype](vedlegg/b02-prototype-2026-09-22/kjor.sh) · [oppdrag: uavhengig review](historikk/prompt-review-b02-tilgangsmekanisme-2026-09-22.md)
- [redaksjonsprotokoll for hovedplanen](historikk/sluttredigering-hovedplan-2026-09-22.md)

**Konsolideringsrunden 21.–22.09 — historisk underlag for hovedplanen.**

- [testrevisjon 22.09](historikk/audit-testbevis-2026-09-22.md) · [testinventar](vedlegg/testbevis-2026-09-22.csv)
- [review av testbevis og planstatus 22.09](historikk/review-testbevis-og-planstatus-2026-09-22.md)
- [konsolidert masterplan v2](historikk/konsolidering-masterplan-2026-09-22-v2.md) · [kildegrunnlag v2](historikk/konsolidering-kildegrunnlag-2026-09-22-v2.md)
- [review av v2](historikk/review-gemini-konsolidering-2026-09-22-v2.md) · [første review](historikk/review-gemini-konsolidering-2026-09-22.md)
- [konsolidert masterplan v1](historikk/konsolidering-masterplan-2026-09-21.md) · [kildegrunnlag v1](historikk/konsolidering-kildegrunnlag-2026-09-21.md)
- [oppdrag: sluttrediger hovedplanen](historikk/prompt-sluttredigering-hovedplan-2026-09-22.md) · [oppdrag: testverifikasjon](historikk/prompt-gemini-verifikasjon-tester-2026-09-22.md) · [oppdrag: konsolidering](historikk/prompt-gemini-konsolidering-2026-09-21.md)

## Runden 20.–21. september

Undersøkelser og gjennomføringsnotater fra arbeidet med det tidligere PostgreSQL-skjemaet.

- [audit: databasearkitektur](historikk/audit-databasearkitektur-2026-09-20.md)
- [design: målskjema for databasen](design-maalskjema-database-2026-09-20.md)
- [gjennomføring: MS-01, MS-04 og MS-10](historikk/gjennomforing-maalskjema-2026-09-20.md)
- [gjennomføring: MG-02](historikk/gjennomforing-mg02-2026-09-21.md)
- [gjennomføring: MS-05](historikk/gjennomforing-ms05-2026-09-21.md)
- [gjennomgang av målskjemarunden](historikk/audit-maalskjema-gjennomgang-2026-09-21.md)
- [audit: opprydding](historikk/audit-opprydding-2026-09-21.md)
- [audit: korrekthet i målskjemarunden](historikk/audit-korrekthet-2026-09-21.md)

## Runden 19. september

Arkitekturvurdering, etterprøving av auditfunn og faktagrunnlag for personvernvurderingen.

- [arkitekturvurderingen](historikk/arkitekturvurdering-2026-09-19.md)
- [sammenstillingen](historikk/sammenstilling-arkitektur-og-auditspor-2026-09-19.md)
- [vurdering av auditfunnene](historikk/vurdering-av-auditfunn-2026-09-19.md)
- [faktagrunnlag for DPIA](historikk/personopplysninger-faktagrunnlag-2026-09-19.md)

## Auditserien

Historiske undersøkelser av sikkerhet, korrekthet og integrasjoner i den daværende løsningen.

**18. september — datert auditspor.**

[database og RLS](historikk/audit-rls-database-2026-09-18.md) ·
[autorisasjon](historikk/audit-autorisasjon-2026-09-18.md) ·
[tilstand og forretningsregler](historikk/audit-tilstand-forretningsregler-2026-09-18.md) ·
[godkjenning og fullmakt](historikk/audit-godkjenning-fullmakt-2026-09-18.md) ·
[integrasjoner](historikk/audit-integrasjoner-2026-09-18.md) ·
[frontend](historikk/audit-frontend-2026-09-18.md) ·
[konfigurasjon](historikk/audit-konfigurasjon-2026-09-18.md) ·
[observability](historikk/audit-observability-2026-09-18.md) ·
[testsuite og blindsoner](historikk/audit-testsuite-blindsoner-2026-09-18.md)

**17. september — etterprøving og review.**

- [etterprøving av sikkerhetsarkitekturen](historikk/audit-sikkerhetsarkitektur-2026-09-17.md)
- [review av sikkerhetsrunden](historikk/audit-review-astra-2026-09-17.md)
- [vurdering: Power Platform](historikk/vurdering-power-platform-2026-09-17.md) — historisk vurdering av plattformalternativ

**16. september.**
[godkjenningspanel og varig levering](historikk/audit-godkjenningspanel-og-durable-levering-2026-09-16.md) ·
[utkast: gjenoppretting](historikk/audit-utkast-gjenoppretting-2026-09-16.md) ·
[vedleggsintegrasjon](historikk/audit-vedleggsintegrasjon-2026-09-16.md)

**15. september.**
[backend-hendelsesflyt](historikk/audit-backend-hendelsesflyt-2026-09-15.md) ·
[tilgangslaget](historikk/audit-tilgangslaget-opprydding-2026-09-15.md) ·
[utkast: samtidighet og Catenda](historikk/audit-utkast-samtidighet-og-catenda-2026-09-15.md) ·
[utkast: serverlagring](historikk/audit-utkast-serverlagring-2026-09-15.md) ·
[vedleggsflyt](historikk/audit-vedleggsflyt-2026-09-15.md)

**14. september — første runde.**
[autentisering](historikk/audit-autentisering-2026-09-14.md) ·
[godkjenning og event sourcing](historikk/audit-godkjenning-event-sourcing-2026-09-14.md) ·
[klient, prosjekt og sesjon](historikk/audit-klient-prosjekt-sesjon-2026-09-14.md) ·
[persistens og gjenoppretting](historikk/audit-persistens-gjenoppretting-2026-09-14.md) ·
[PDF og Catenda](historikk/audit-pdf-catenda-2026-09-14.md) ·
[utkast og samarbeid](historikk/audit-utkast-samarbeid-2026-09-14.md) ·
[begrunnelsestekst og død kode](historikk/audit-begrunnelsestekst-og-dodkode-2026-09-14.md) ·
[formatering](historikk/audit-formatering-2026-09-14.md)


## Historikk — bevart, ikke gjeldende

Tidligere systembeskrivelser, visninger, handoffer og designressurser.
De er underlag for å forstå historikken, ikke oppskrifter for dagens løsning.

- [arkitekturdiagrammer](historikk/arkitektur-diagrammer.md)
- [Catenda: dataflyt](catenda-dataflyt.md)
- [Catenda: innlogging](historikk/catenda-innlogging.md)
- [migrasjoner og testbase](historikk/migrasjoner-og-testbase.md)
- [brev og intern godkjenning](historikk/brev-og-godkjenning.md)
- [endringsordre](historikk/endringsordre.md)
- [Kontraktsbordet](historikk/frontend-kontraktsbord.md)
- [handoff 23.09](handoff-2026-09-23-datalag-postgresql.md)
- [handoff 21.09 (frister)](historikk/handoff-2026-09-21-frister.md)
- [handoff 21.09 (korrekthet)](historikk/handoff-2026-09-21-korrekthet.md) · [handoff 21.09](historikk/handoff-2026-09-21.md)
- [handoff 20.09](historikk/handoff-2026-09-20.md) · [handoff 19.09](historikk/handoff-2026-09-19.md)
- [handoff 15.09](historikk/handoff-2026-09-15.md)
- [handoff om Catenda-kallfrekvens](historikk/handoff-gpt-astra-2026-09-15.md)
- [prompt: svakhetsgjennomgang](historikk/prompt-svakhetsgjennomgang-2026-09-17.md)
- [design/](design/)
- [design/konsept-varden/](design/konsept-varden/)

## Konvensjoner for nye dokumenter

[Reglene for dokumentasjon](../.claude/rules/dokumentasjon.md) er den autoritative
skrivekonvensjonen. Språk og navngivning følger [CLAUDE.md](../CLAUDE.md#språk).
Vanlig implementering dokumenteres i PR-en; varige referanser oppdateres der
opplysningen hører hjemme. Daterte undersøkelser bevares. Når de bare er
historisk underlag, flyttes de til `historikk/` med lenkene inn.

Lenkekontrollen kontrollerer lokale mål og Markdown-ankre etter GitHubs regler:

```bash
python3 docs/verktoy/lenkekontroll.py            # sporede .md i docs/, .claude/ og CLAUDE.md
python3 docs/verktoy/lenkekontroll.py docs/x.md  # bare oppgitte filer
```

Forvent `brutte: 0`. HTTP(S)-, `mailto:`- og `file:`-lenker og lenker i kode
hoppes over. Linjeankre mot kildefiler telles, men kontrolleres ikke.
