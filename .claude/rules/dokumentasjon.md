---
paths:
  - "docs/**"
---

# Dokumentasjon

**Vanlig implementering dokumenteres i PR-en.** Opprett et eget dokument bare når
informasjonen skal brukes etter at PR-en er glemt: gjeldende systemgrenser,
varige beslutningsbegrunnelser, domenereferanse eller en prøvbar driftsoppskrift.
Et uttrykkelig bestilt audit- eller designgrunnlag er også en egen leveranse.
Oppdater en eksisterende referanse fremfor å lage en ny datert versjon av samme
forklaring. Ingen gjennomføringsrapport eller handoff kreves for hver PR.

## Ett hjem per opplysning

Én kilde per opplysning. Genererte og kontrollerte visninger er lov, men en fri
gjengivelse er aldri regelgrunnlag (`CLAUDE.md`, «Hvor hva står»).

- `docs/datamodell/` beskriver tabeller, hendelser, relasjoner og dataflyt, og
  `docs/domenetabell/` forventet atferd og bevis-saker. Rediger kilderegistrene,
  modellene eller JSON-filene og generer Markdown/Excel med
  `docs/verktoy/datamodell.py` og `docs/verktoy/domenetabell.py --skriv`; ikke
  rett eksportene for hånd. Kjør relevante vakttester. De kontrollerer struktur
  og samsvar, ikke at all prosa eller juridisk beskrivelse er riktig; les berørt
  tekst selv.
- Datamodellens kilderegistre er `tabeller.toml`, `kjernehendelser.toml` (typene
  TS-kjernen skriver), `relasjoner.toml` og `dataflyt.toml`, med skjemaet i SQL Server
  i `katalog.json`. Vakttestene i `verktoy/tester/test_datamodell/` feiler når et
  register mangler en tabell eller en fremmednøkkel, eller avviker fra koden eller
  migrasjonene, og når et kall til Catenda i `server/` mangler en pil i dataflyten.
- Vedtatt forventet atferd og bevis-saker holdes atskilt fra beskrivelse av dagens
  kode. Oppdater den eksisterende domenetabellen når oppgaven har en; ikke lag
  en ordliste eller regelbeskrivelse ved siden av med samme innhold.
- **Hovedplanen er autoritativ for funnstatus, sammen med arkivet for den daterte
  statusen til historiske funn, og vedtaksfila for vedtakene.** Sier et annet dokument
  noe annet, er det andre foreldet — rett det, ikke gjenopprett diskusjonen.
- Hovedplanen er autoritativ for de åpne beslutningene, føringene og
  funnstatusen. Arbeidsrekkefølge, bestilling og overlevering står i samleissuet
  for arbeidet, blant annet #1065 for første ekte sak og #1534 for oppryddingen i
  vedtaksregisteret. Planen viser dit uten å
  gjenta oppgavelistene. ADR-er og designnotater kan begrunne valg, men oppretter ikke et
  konkurrerende beslutningsregister. En flytting av autoriteten må være
  uttrykkelig, med lenker og markering av hva som er erstattet.
- **Vedtaksfila er autoritativ for vedtakene** (#1020):
  et vedtak er det som står i
  [`docs/plans/vedtak.md`](../../docs/plans/vedtak.md) på `main`. Fila var
  avsnitt 3.1 i hovedplanen, og en henvisning til «3.1» gjelder den. Den lages av
  [vedtaksregisteret](../../docs/vedtaksregister/README.md) (#413). Registeret er
  kilden raden lages av, og beviset for et nytt vedtak: spørsmålet,
  alternativene og svaret ordrett. Det fører ingen vedtak som ikke står i
  vedtaksfila. Rett i registeret og kjør `docs/verktoy/vedtaksregister.py`,
  ikke i vedtaksfila.
- **Arkivet** ([`docs/plans/arkiv.md`](../../docs/plans/arkiv.md)) har de
  historiske funn, arbeidspakker og leveransemerknader fra hovedplanen.
  Det er autoritativt for den daterte statusen til funnene det har. Flyttet tekst
  beholder dato, ID og belegg. Historisk funnstatus er ikke en vurdering av dagens
  kode. Åpnes et avsluttet funn igjen, flyttes raden tilbake til hovedplanen. Arkivering
  lukker ikke et krav som fortsatt gjelder: behold kravet eller en presis
  henvisning til det i hovedplanen. Skill funn i slettet kode fra krav til dagens kode.
  Nye merknader føres i hovedplanen. Gjør merknadene planen tung å lese, flyttes
  de som bare fører det som er levert, til arkivet med dato, og ID-er og ankre
  bevares.
- Gjeldende arkitektur beskrives kort med ansvar, grenser og lenker til detaljer.
  Oppstart, migrering, gjenoppretting og drift beskrives som prøvbare oppskrifter.
  Gjenbruk eksisterende dokumenter; ikke opprett en ny systemoversikt per oppgave.
- PR-en bærer endringsbegrunnelse, alternativer, review og kjørte testresultater.
  Kopier ikke dette til indeks eller referansedokumenter; arbeidsstatus står i
  issuene (`CLAUDE.md`, «Hvor hva står»). Historiske bevis i en audit beholder
  sin dato og commit.

## Form og vedlikehold

- **Referanse/oppskrift:** formål, nødvendig forklaring eller fremgangsmåte,
  forutsetninger og relevante begrensninger. Ingen funntabell, alvorlighet eller
  auditformat kreves. Oppdater berørt referanse i samme PR som atferden endres.
- **Audit/review/undersøkelse:** dato og kontrollert commit, kildegrunnlag og
  relevante lenker. Funn har ID, belegg merket etter
  [hovedplanen](../../docs/plans/2026-09-16-godkjenning-og-varig-levering.md#13-begreper-som-holdes-adskilt)
  og fil/symbol; alvorlighet der det er relevant. Avslutt med «Verifikasjon og
  grenser». Skill «Kjørt og observert» fra
  «Lest ut av koden» og historiske resultater. Skriv hva som ikke er kontrollert.
  Angis alvorlighet, skal dokumentet si at appen ikke er i produksjon og ikke har
  reelle data, ellers leses alvorlighet som observert hendelse. Navnet begynner
  med typen: `audit-*`, `vurdering-*`, `review-*`.
- **Historikk:** bevar daterte undersøkelser som bevis på hva som ble undersøkt.
  Ved erstattet konklusjon: legg en datert merknad ved den gamle konklusjonen
  eller øverst med lenke til gjeldende kilde. Ikke omskriv historiske kjøringer
  som om de gjelder dagens kode. Vanlig framdrift føres bare i sitt autoritative
  hjem; alle gamle auditer skal ikke vedlikeholdes som dagens systembeskrivelse.
- `docs/README.md` er en veiviser til gjeldende referanser og historisk underlag.
  Nye indeksrader beskriver dokumentets formål, ikke testantall eller åpne funn.
  Rydd slike gjentakelser når raden berøres.
- Gjeldende referanser ligger i `docs/`, og `plans/`, `adr/` og `datamodell/` har
  egne formål. Et dokument som bare er historisk underlag, ligger i
  `docs/historikk/` med samme filnavn. Det flyttes dit når det ikke lenger er
  gjeldende, og lenkene inn skrives om i samme PR. Innholdet og ankrene er
  uendret, så det trengs ingen viderehenvisning på den gamle stien. Unntatt er
  dokumenter hovedplanen gir en gjeldende rolle i avsnitt 1.2 (ikke dem den
  kaller historiske), dokumenter en flettet migrasjon eller kjernen viser til, og
  dokumenter som teksten i en importert vedtakspost lenker til. Disse stedene
  kan ikke endres i en ren dokumentendring.
- Lenk til fil og symbol heller enn skiftende linjenummer. Løs lenker fra
  dokumentets mappe: fra `docs/` til kode er det `../server/`, fra `docs/plans/`
  er det `../../server/`. Kjør `python3 docs/verktoy/lenkekontroll.py` med berørte
  Markdown-filer som argumenter; kontroller også nye kodehenvisninger selv.
  Ved flytting eller forkorting kontrolleres også dokumentene som lenker inn,
  og gamle ankre bevares med presise viderehenvisninger. Lenkekontrollen hopper
  over HTTP(S), også GitHub-lenker til dette repoet. Kontroller derfor berørte
  lenker fra issues og PR-er særskilt; en eksisterende fil eller et anker kan
  dessuten føre til feil innhold selv om kontrollen er grønn.

**En funn-ID i et avledet dokument er en påstand.** Slå ID-en opp i testens
`reason` eller modulheader og i kildens funntabell før den brukes. En referanse
til en audit er ikke i seg selv bevis på at funnet fortsatt er åpent.
