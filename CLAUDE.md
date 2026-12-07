# Arbeidsinstruksjoner for agenter

Kontraktsadministrasjon etter NS 8407: formelle varsler mellom totalentreprenør og
byggherre, lagret som en hendelseslogg. Hendelsene har juridisk vekt — de avgjør om
et krav er bevart eller prekludert.

**Denne fila inneholder bare det som er stabilt.** Plan, funnstatus og
beslutninger står i `docs/plans/2026-09-16-godkjenning-og-varig-levering.md`
(hovedplanen), vedtakene i `docs/plans/vedtak.md` (vedtaksfila) og historiske
funn, arbeidspakker og leveransemerknader i `docs/plans/arkiv.md` (arkivet), og bare der. Arbeidsrekkefølge og arbeid som pågår eller venter, står i GitHub-issues
(se «Hvor hva står»). Handoffene er historiske. Ikke før slikt inn hit — det blir
foreldet, og fila lastes automatisk og blir trodd. Regler for kode som skal
erstattes, står i `.claude/rules/` og sier når de slutter å gjelde.

**En skyøkt som bygger, reviewer eller retter, leser
[arbeidsøkt-skillen](.claude/skills/arbeidsokt/SKILL.md) (`arbeidsokt`) før arbeidet
starter**, også en direkte økt og en reviewøkt. Den har hurtigbufferen,
kontekstgrensene, reviewet og reglene for PR-en og CI. En subagent leser den ikke; den
følger bestillingen.

## Språk

Norsk bokmål i brukergrensesnitt, kommentarer, dokumentasjon, PR-er,
commit-meldinger, testnavn og testbeskrivelser. Domenebegrepene er norske og
presise etter NS 8407 og vedtatt produktatferd. Samme begrep skal ha samme
betydning i kode, tester og dokumentasjon. Ikke oversett domenet bare for å
tilpasse det til en LLM. Tekst i grensesnittet har setningsstil («Send til
byggherren»). **All synlig tekst i visningen og brevene følger
[språkfila](docs/sprak.md)**: klarspråk, og ordene i brevene og skjemaene. Der står
blant annet at partene skrives fullt ut, og hvordan en bestemmelse i NS 8407 vises.
Les den før du skriver eller endrer synlig tekst.

**Tilpass betegnelsen til teksten.** I vedtak og produktbeskrivelser brukes normalt
«løsningen». I tekniske beskrivelser navngis den aktuelle delen, for eksempel kjernen,
visningen eller registreringen. I brukerrettet tekst foretrekkes konkrete beskrivelser
av handlingen. Partenes brev omtaler normalt partene, handlingene og dokumentene, ikke
programvaren. Ikke endre sitater, lagrede navn, et sendt brev eller ordlyd som står i
en post i vedtaksregisteret, som en ren språkretting. Et vedtak angir budskapet, ikke
ordlyden (vedtaksskillen). Begrunnelsen og eksemplene står i
[språkfila](docs/sprak.md#hva-løsningen-kalles).

Egne funksjoner, klasser, variabler og regel- og feilkoder har norske navn:
`hent_saker`, ikke `fetch_cases`; `SAK_AVSLUTTET`, ikke `CASE_CLOSED`. Engelsk
brukes bare for navn utenfra (biblioteker, protokollfelt, eksterne API-er) og
etablerte tekniske begreper som `Request`, `retry` og `commit`. Python i
verktøyene bruker `snake_case`. TypeScript bruker `camelCase`, `PascalCase` for typer og
Svelte-komponenter, `STORE_BOKSTAVER` bare for koder og faste konstanter på
modulnivå, og union av strenger i stedet for `enum`. Data over grensen
(hendelsestyper, felt og verdier i journal, API og database) er `snake_case` med
små bokstaver. I kjernen skrives æ, ø og å som ae, oe og aa (`kanInngaaIEo`);
ellers følger du modulens skrivemåte uten å blande. Commit-meldinger begynner med liten forbokstav og et verb i imperativ.

**Eksisterende navn er utgangspunkt, ikke fasit.** Forbedre upresise navn innenfor
oppgaven, og før gamle og nye navn i [domenetabellen](docs/domenetabell/README.md) eller
oppgavens begrepsavklaring, ikke i en parallell ordliste. Skill navneendring fra endret
atferd, og oppdater kallere, tester og referanser samlet.

**Lagrede navn er kontrakter.** Hendelsestyper, felt og verdier i journalen, API-et og
databasen endres bare med en uttrykkelig vurdering av kompatibilitet og migrering.
Unntaket er KOE-, EO- og forseringssakene fram til den første reelle hendelsen er
skrevet (B-17): til da velges navnene fra kontraktens begreper («svar», ikke «respons»).

**Koden skal være klar av seg selv — skriv få kommentarer.** Forklar en lokal
begrensning eller et overraskende valg kort, eller vis til en funn-ID i
hovedplanen (RV-07). Bruk docstring når kalleren trenger en kontrakt som
signaturen ikke uttrykker. Unngå kommentarer som gjentar koden, og aldri
endringshistorikk («her sto tidligere …») — den står i Git og PR-en.
Gjengi ikke et vedtak, en bestilling eller en kontrakt med egne ord i en kommentar.
Skriv ID-en, så står teksten ett sted.

**Skriv etter hva teksten gjør.** Samme regel for kommentarer, testnavn,
forventninger og feilmeldinger:

- en kommentar beskriver hva koden gjør, og viser til vedtaket;
- et testnavn beskriver tilfellet og virkningen, og ID-en kan fortsatt stå i navnet
  (feilinnføringene finner testene sine på navnet, #432);
- en forventning har en uttrykkelig kilde;
- en feilmelding sier hva som hindrer, ikke den generelle regelen.

Skriv korte, konkrete setninger. Skill mellom vedtatt, implementert og verifisert,
og mellom kontraktens ordlyd, vår tolkning og appens atferd.

## Domenet

| Begrep | Betydning |
| --- | --- |
| **TE** / **BH** | Totalentreprenøren / byggherren. Kontraktens to sider |
| **sak** | Én endringssak, med en egen hendelsesstrøm |
| **spor** | `grunnlag` (forholdet TE påberoper), `vederlag` (penger), `frist` (tid). Går parallelt. «Spor» er et ord i koden og vedtakene, ikke i visningen |
| **krav** / **svar** | TEs krav om vederlag eller frist, og BHs svar på én versjon av kravet. I sporet for forholdet heter det påberopelse, ikke krav |
| **varsel** | Formell melding med frist. For sent varsel kan prekludere kravet |
| **forsering** | Punkt 33.8. TE fremskynder arbeid etter avslått fristforlengelse |
| **endringsordre (EO)** | Punkt 31.3. BH pålegger formelt en endring |
| **internt notat** | Kun synlig for forfatterens eget team |

Begrepene i full bredde står i [domenetabellen](docs/domenetabell/README.md#begreper),
og ordene i visningen og brevene i [språkfila](docs/sprak.md#ordene-i-brevene-og-skjemaene).

**Kontraktsside (TE/BH) er ikke det samme som organisasjon.** Én side kan ha flere
Catenda-team — byggherren og en ekstern rådgiver er ulike organisasjoner på samme
side. Skjerming av interne notater og utkast går på **team**, ikke på side.

## Domenekjernen

**Kontrakten først, aldri status.**

- **En regel har en kilde.** Den begrunnes i bestemmelsen i NS 8407, vedtaket eller
  beslutningen, i utsagnet den gjelder (hvem sier hva om hva) og i predikatet som leses
  av utsagnene og relasjonene.
- **Ingen regel leser en oppsummering**: status, «låst», «oppgjort» og lignende. Status er
  en etikett i visningen.
- **Et sendt brev og en inngått enighet betyr det de sa da** (MM-U50).
- **Det kjernen leser, må være lagret** (DM-06).
- **En hendelse kjernen ikke forstår, gjør saken ikke forstått** (MM-U2). Det kjernen ennå
  ikke kan, avvises og forenkles ikke.
- **Løsningen avgjør ikke det kontrakten overlater til partene**, en oppmann eller
  domstolene.
- **En handling eller tilstand har en rad i
  [handlingsregisteret](docs/datamodell/handlinger.toml)**, og en handling utover
  grunnsettet krever et vedtak etter [OV-U97](docs/plans/vedtak.md#ov-u97).

Begrepene står i [domenetabellen](docs/domenetabell/README.md) og i
[modellforslaget, 2.2](docs/forslag-maalmodell-2026-10-09.md#22-byggeklossene), som ikke
er vedtatt i sin helhet.

**Kjernen ligger i `kjerne/` (B-14) og er ren kode.** Den importerer ingenting utenfor
mappa, ingen databasedriver og ingen server, og ingen regel når visningen eller bufferen.
Arkitekturtesten i `kjerne/tester/` håndhever det, og hva reglene leser.
Regelversjonsvakten i CI krever nye versjoner når kjernen endres. Hvitelisten `LESBART`
og versjonene står i [`.claude/rules/kjerne.md`](.claude/rules/kjerne.md), som lastes når
du arbeider i `kjerne/`. Lagringstestene mot testbasen i SQL Server står i
`sprakprove/kjernelagring/`. `sprakprove/` er prøvekode og ikke en mal.

## Miljø

Kommandoene for testene, typesjekkene og verktøykjeden står i
[miljø-skillen](.claude/skills/miljo/SKILL.md) (`miljo`).
Omveiene i skyøktene står i denne fila, og kommandoene for dem står i skillen.
Skyøkta har en testbase for SQL Server
([DL-U1](docs/plans/vedtak.md#dl-u1)); kommandoene står i miljø-skillen.
**En skyøkt startes med bare dette repoet som kilde.** En økt med flere repoer
starter over klonene og leser ikke hookene i `.claude/settings.json`, så verken
oppstartshooken eller vaktene kjører (#1319). Trengs `khjohns/kontrakt`, legges det til
underveis med `add_repo`.
Oppstartshooken starter SQL Server-testbasen i bakgrunnen. Katalogen i den er kilden for TS-stien
([`database.md`](.claude/rules/database.md)), og `docs/verktoy/katalog.py` leser
den.

`svelte-check` ser ikke `kjerne/`, `sprakprove/` og `server/`, så de har hver sin
`tsc -p`-kommando.

I skyøkta kan hele `npx vitest run` ta over 120 s, standardgrensen for Bash. Gi kallet
`timeout` på 300000 eller mer, eller kjør det med `run_in_background`.

Testene er raske. Kjør dem ofte.
Med `KOE_SQLSERVER_TILKOBLING` kjører `npm test` også testene mot SQL Server i
`server/` og kjernens lagringstester i `sprakprove/kjernelagring/`.
Sett etiketten `feilinnfoering` på en PR som rører kjernen, ved første push. Hva den kjører,
står i miljø-skillen.

**Nettleserkontroll av den ekte saksruta og demoruta går gjennom skillen `mockup-nettleser`.** Kjør
aldri `npm i playwright` eller `playwright install`; skillen sier hvorfor.

**`npm run lint` håndhever prettier** for omfanget i `.prettierignore` og
navnereglene i eslint for `kjerne/`, og `npm run format` skriver prettier.
Utenfor er JSON som et verktøy skriver (som `regler.json`), tsconfig-filene og
`docs/`: der ville prettier og verktøyet skrevet om hverandres form.

**`ruff format` er ikke en port.** Repoet er aldri formatert med den. Kjør den
ikke på hele treet.

**Kjøretidstilstanden i basen avgjøres av katalogen, ikke av migrasjonsfilene,
og skjemaet endres bare gjennom en migrasjonsfil — aldri med DDL rett mot en
base eller et verktøy som stempler sin egen versjon.** Reglene står i
[`.claude/rules/database.md`](.claude/rules/database.md), som lastes for
migrasjonene og TS-serveren; les den før du endrer en base.

## Sikkerhetsinvarianter

Brytes en av disse, er det en sikkerhetsfeil uansett hvor liten endringen så ut.
De gjelder hver serverinngang, også en som ikke er bygget ennå. Mekanismene, og det
TS-serveren mangler, står i [`.claude/rules/tilgang.md`](.claude/rules/tilgang.md).

- **Hver serverinngang krever innlogget sesjon og tilgang til prosjektet, og
  eventuelt kontraktsrolle.** Hver inngang står i et register med kravene sine. En
  inngang uten sesjon, uten prosjekt eller uten kontraktsrolle har en skriftlig
  begrunnelse der, og en test feiler for en inngang som verken har kontrollen eller
  begrunnelsen.
- **CSRF håndheves inne i autentiseringen** for hver inngang med sesjon, bevisst,
  slik at en ny mutasjonsinngang ikke kan glemme den. Ikke flytt den ut. En inngang
  uten sesjon, som webhooken og innloggingen, har sitt eget vern og står i registeret.
- **`aktor_id`, `aktor_rolle`, `aktor_team_id`, `tidsstempel` og `event_id` kommer
  aldri fra klienten.** En kommando har ingen aktør, ID eller tidspunkt, og en kropp
  med ukjente felt avvises. Aktøren, siden og teamet stemples fra sesjonen,
  `event_id` lages av serveren, og `tidsstempel` er klokka i basen. Stol aldri på en
  rolle eller en identitet klienten oppgir.
- **Journalen bærer `aktor_id`, aldri et personnavn — og bare én form.**
  Verdien er `app_users.id`, punktum, også for en Catenda-forfatter. Samme person
  skal ha én brukerrad: innloggingen, behandlingen av webhooken og
  medlemssynkroniseringen løser en Catenda-identitet gjennom
  `koe.resolve_identity`, med samme issuer og samme normaliserte subjekt. En ny vei
  inn gjør det samme. Lar identiteten seg ikke avgjøre, skrives ingen hendelse —
  fail-closed, som for kontraktssiden. Navnet slås opp ved visning, og et oppslag
  som feiler, skal falle tilbake til identiteten og aldri velte tidslinjen eller
  brevet. En hendelse er append-only, så en andre verdiform kan aldri rettes igjen.
  Unntatt er navnene i brevhodet og underskriften, som fryses med brevet i
  journalen ([LV-U64](docs/plans/vedtak.md#lv-u64),
  [LV-U67](docs/plans/vedtak.md#lv-u67) og [LV-U69](docs/plans/vedtak.md#lv-u69)).
  `aktor_id` er fortsatt den eneste formen for aktørens identitet på
  hendelsen, og resten av invarianten står.
- **Interne notater og utkast er fail-closed.** Uten entydig team finnes det ikke noe
  å lese eller skrive, heller ikke for forfatteren. Unntaket er at godkjenneren ser
  pakken mens den er åpen, aldri notatene (GFK-U9). Notatet ligger i `koe.notat`, ikke
  i journalen (MS-05): det er ikke et kontraktsvarsel, det flytter ikke sakens versjon,
  og det kan slettes. Når tidslinjen fletter notatene og journalen, gjelder
  skjermingsfilteret begge.
- **Prosjektgrensen må håndheves ved hvert lesepunkt**, også for saker det refereres
  til. Klientoppgitte relasjoner skal ikke utvide tilgangen.
- **Det finnes ikke noe defaultprosjekt.** Mangler `X-Project-ID`, er prosjektet
  *ukjent* — ikke `oslobygg` — og kallere skal behandle det som «ingen
  tilgang». `prosjekt_id` er `NOT NULL` uten default på `koe.hendelse` og
  `koe.sak_metadata`. Skrivestiene stempler det fra autorisert kontekst. Gjeninnfører du en
  fallback — også som et uskyldig
  `prosjektId ?? "oslobygg"` i én sammenlikning, eller som et tomt filter som
  «betyr alle» — blir attribusjonen uetterprøvbar igjen, og det lar seg ikke rette
  i ettertid når ekte saker først finnes.

## Resonneringsregler

Reglene gjelder all lesing av koden, uansett språk.

**Les [testinstruksjonene](.claude/rules/tester.md) før du skriver
domeneforventninger, bevis-saker eller metodeprøver**, også i `docs/`.

**Ikke utled kjøretidsatferd fra ett lag.** Ser du en påstand på formen «krasjer»,
«lekker», «returnerer» eller «omgår» — finn laget som faktisk ville produsert
virkningen, og les det. For frontend: kontroller alltid om serveren håndhever
uavhengig før noe klassifiseres som sikkerhetsfunn. Serveren holder oftere enn
klientkoden antyder.

Og **les hele stedet, ikke et utsnitt**. Det er ikke nok å finne riktig lag hvis du
leser en avkuttet del av det.

**Et skjermbilde som finnes, beviser ikke at flyten virker.** Følg kallet fra
frontenden, med rute, metode og nyttelast, gjennom tilgangskontrollen til lageret,
og kjør det med ekte innlogging. For TS-stien er det `saksrute.ts` (skillen
`mockup-nettleser`).

**Og ett av lagene er databasen.** TS-stien har prosedyrer, funksjoner og triggere i
`koe`, `koe_api`, `koe_drift` og `koe_sikkerhet` i `database/migrasjoner/`. De er en
del av applikasjonen, og et søk i TS-koden finner kallene, men ikke det
prosedyrene og triggerne gjør. Senere filer kan definere
dem på nytt med `CREATE OR ALTER` eller `ALTER`, så spør katalogen i en testbase
bygget fra migrasjonene før du skriver at noe ikke er i bruk
([`database.md`](.claude/rules/database.md)). En trigger kan også være den egentlige
skriveren.

**Og spør hvem *andre* som kaller funksjonen, ikke bare om den kalles.**

**Har du funnet ett tilfelle, har du ikke funnet alle.** Søket formes av det du
allerede fant, så tellingen vokser i runder — og hver runde melder seg ferdig.
En defaultverdi gjemmer seg i flere former. I TypeScript: `x ?? "verdi"`,
`x || "verdi"`, en default ved destrukturering (`{ x = "verdi" }`),
`headers.get("X") ?? "verdi"` og et defaultargument. I databasen: en `DEFAULT`. I
Python-verktøyene: `x or "verdi"` og `d.get("x", "verdi")`.
Søk etter alle formene før du skriver
«alle er fjernet» — og skriv heller hvilke former du søkte etter.

## Hvor hva står

**Hver opplysning har ett hjem: én kilde.** Sier to steder det samme, glir de fra
hverandre. Det holder bare hvis hvert ledd viser til det forrige i stedet for å
gjengi det. Genererte og kontrollerte visninger er lov, men en fri gjengivelse er
aldri regelgrunnlag. Matrisen og domenetabellen viser til vedtaks-ID-en, en
bevis-sak viser til raden og en PR viser til issuet og vedtaket. Ingen av dem
skriver vedtaket om med egne ord. En vedtaks-ID i `kjerne/`, `server/` og `src/`, og
i kildene i bevis-sakene og brukerforløpene, må finnes i vedtaksregisteret. Et opphevet
vedtak kan bare stå sammen med posten som opphever det, eller i en test merket med
«historisk» (`docs/verktoy/vedtakshenvisninger.py`, #452, #1606).

| Hva | Hvor |
| --- | --- |
| Vedtakene og beslutningene | Vedtaksfila, generert fra [vedtaksregisteret](docs/vedtaksregister/README.md) og rettet bare der. Til #1020 var den avsnitt 3.1 i hovedplanen. Har du en vedtaks-ID, slår du opp regelen som gjelder nå med `python3 docs/verktoy/vedtaksregister.py --gjeldende ID`; `--vis` og `--kjede` er for etterprøving. Skjemaet, visningen og arbeidsflyten står i brukerforløpet eller `system.md`. Hva som er hva, avgjøres av testen i [vedtaksskillen](.claude/skills/vedtak/SKILL.md) |
| Funnstatus og alvorlighet, åpne beslutninger, føringer og krav til leveransene | Hovedplanen, med lenker til arbeidspakkene i issues |
| Historiske funn, arbeidspakker og leveransemerknader | Arkivet. Flyttet tekst beholder dato, ID og belegg. Historisk funnstatus er ikke en vurdering av dagens kode. Åpnes et avsluttet funn igjen, flyttes raden tilbake til hovedplanen |
| Invarianter og regler som står seg | Denne fila |
| Beviset: auditer, design, reviewer, oppdrag, og gjennomføringsnotater ved særskilt behov eller bestilling | `docs/`, med det historiske underlaget i `docs/historikk/`, i formen [`.claude/rules/dokumentasjon.md`](.claude/rules/dokumentasjon.md) beskriver |
| Regler som bare gjelder én del av treet: databasen, testene, tilgangen, kjernen, `docs/` | `.claude/rules/`, som lastes når du arbeider der |
| Leveranseprosedyren: akseptkriterier, eierskap, utfasing, review, stoppregelen for funn og bevis før en PR er klar | [Leveranseskillen](.claude/skills/leveranse/SKILL.md), med reviewet, stoppregelen og beviset i [`klar.md`](.claude/skills/leveranse/klar.md). PR- og oppgavemalene i `.github/` samler beviset, men eier ingen regler |
| Beslutningene for visningen: retning, tokens i bruk, mønstre og vedtakene som styrer farge og ord. Metoden for frontendarbeid | [`.interface-design/system.md`](.interface-design/system.md). Felleskomponentene står i [komponentkatalogen](.interface-design/komponenter.md), generert av hodekommentarene i komponentene. Verdiene står i `theme.css`. Metoden står i [interface-design-skillen](.claude/skills/interface-design/SKILL.md) |
| Kommandoene for tester, typesjekk og verktøykjeden, og omveiene i skyøkta | [Miljø-skillen](.claude/skills/miljo/SKILL.md). Reglene står i «Miljø» |
| Hurtigbufferen, kontekstgrensene, reviewet i byggeøkta og tilstanden i en skyøkt, og de faste reglene for en orkestrert arbeidsøkt | [Arbeidsøkt-skillen](.claude/skills/arbeidsokt/SKILL.md). Regelen om at hver skyøkt leser den, står øverst i denne fila |
| Modellen, størrelsen og bestillingen for en subagent | [Subagent-skillen](.claude/skills/subagenter/SKILL.md). Når en subagent brukes, står i «Arbeidsform» |
| Datamodellen: hver tabell, hendelsestype og relasjon, hvem som skriver, og hvilke kall til Catenda som leser eller skriver | Kilderegistrene `tabeller.toml`, `kjernehendelser.toml` (typene TS-kjernen skriver), `relasjoner.toml` og `dataflyt.toml` i `docs/datamodell/`, med skjemaet i SQL Server i `katalog.json`. Markdown og Excel lages av `docs/verktoy/datamodell.py`. Vakttestene i `verktoy/tester/test_datamodell/` feiler når et register mangler en tabell eller en fremmednøkkel, eller avviker fra koden eller migrasjonene, og når et kall til Catenda i `server/` mangler en pil i dataflyten |
| Arbeidsrekkefølge, bestilling og overlevering: hva, hvem, hvilken PR, hva det venter på | GitHub-issues og milepæler. [#1065](https://github.com/khjohns/endringsmeldinger/issues/1065) samler arbeidet mot første ekte sak; [#1534](https://github.com/khjohns/endringsmeldinger/issues/1534) eier oppryddingen i vedtaksregisteret. Les bestillingen og siste relevante overlevering |
| Etikettene og milepælene, og formen på issues og PR-er | [GitHub-skillen](.claude/skills/github/SKILL.md). Reglene står i skillen |

- **Hovedplanen er autoritativ for funnstatus, sammen med arkivet for den daterte
  statusen til historiske funn, og vedtaksfila for vedtakene.** Sier et annet dokument noe annet,
  er det andre foreldet — rett det, ikke gjenopprett diskusjonen.
- **Et issue viser til ID-en, ikke til vurderingen.** Skriv funn- eller
  beslutnings-ID-en og lenk til hovedplanen, arkivet eller vedtaksfila der ID-en står. Gjenta ikke alvorlighet, belegg
  eller begrunnelse; da har de to hjem.
- **En PR som fullfører et issue, har `Closes #n` i beskrivelsen.** Endrer PR-en
  funnstatus eller en beslutning, får hovedplanen en datert merknad i samme PR.
  Planen får én merknad når et punkt i en arbeidspakke er levert, ikke én per
  PR; framdriften står i issuene. I en orkestrert runde fører orkestratoren
  vedtakene og merknadene i egne små PR-er, slik
  [vedtaksskillen](.claude/skills/vedtak/SKILL.md) sier.
- **Skriv ikke arbeidsstatus i hovedplanen eller `docs/README.md`**: «neste
  oppgave», «pågår», «venter på», «merges etter #45». Det hører til i issuet.
- **Oppfølging som ikke løses i samme PR, føres i et issue.** Funn fra review og
  code-review følger stoppregelen for funn i leveranseskillen. Feil du oppdager
  underveis utenfor oppdraget, og som ikke er reviewfunn, blir egne issues. Venter
  en slik feil på en B-ID, får den `venter-på-beslutning`. Å nevne den i
  PR-beskrivelsen er ikke nok. Tilskriver du en feil testmiljøet, er det en
  påstand. Kontroller den, eller meld den.
- **Hvert issue har en milepæl eller en sporetikett, og det som sinker arbeidet, blir
  et issue med etiketten `papercut`.** Reglene for etikettene og milepælene står i
  [GitHub-skillen](.claude/skills/github/SKILL.md).
- **Issues er like offentlige som repoet.** Ingen saksdata, kontraktsinnhold,
  personnavn fra prosjekter, nøkler eller tilgangsopplysninger.

## Arbeidsform

Appen er ikke i produksjon og har ingen reelle data. Alvorlighet i dokumentene angir
mulig konsekvens under beskrevne forutsetninger, ikke observert hendelse.

Ingen produksjonskode endres uten at det er bedt om det. Auditrunder leverer
dokumenter og reproduksjonstester, ikke rettinger.

**Les og følg leveranseskillen i to deler:
[første del](.claude/skills/leveranse/SKILL.md) før kode endres i en implementerings-
eller refaktoreringsoppgave, og [`klar.md`](.claude/skills/leveranse/klar.md) når reviewet
starter og før en PR meldes klar.** Les ikke `klar.md` før reviewet starter. En PR som ikke
har gått gjennom begge, er ikke klar.
Bruk [PR-malen](.github/pull_request_template.md), også ved opprettelse via
CLI eller API. Arkitekturoppgaver kan bruke
[oppgavemalen](.github/ISSUE_TEMPLATE/arkitekturendring.md); eksisterende
issues suppleres i stedet for å dupliseres.

**Oppgavetypene, og skillene og kontrollene hver av dem bruker, står i
[orkestreringsskillen](.claude/skills/orkestrering/SKILL.md#oppgavetypene).** Designsløyfa,
der brukerforløp og prototyper avklares før byggingen, følger skillen `brukerforlop`.
En iterasjon i designsløyfa, som bare rører `docs/`, har kontrollene i tabellen, ikke
reviewet i leveranseskillen.

**Uavhengig review før en PR meldes klar er `/code-review` på egen diff** (#484, #490).
For en diff som bare rører `docs/`, skillene og `CLAUDE.md`, avgjør orkestratoren, eller
økta selv når den ikke er orkestrert, om det er verdt det (#1338). Nivået, reviewet av samspillet mellom reglene, `/simplify`,
ryddingen og reviewet av visningen, kjøringen av den ekte saksruta og stoppregelen for
funn står i
[leveranseskillen, «Review og funn»](.claude/skills/leveranse/klar.md#review-og-funn).

**Et review leter etter det som gir feil resultat, ikke etter alt som kan forbedres.**
Hvert funn har et konkret scenario med gyldig tilstand og inndata, og en kilde for at
resultatet blir feil: et vedtak, NS 8407, en sikkerhetsinvariant eller en test. Stil,
navn, kommentarer og ytelse uten måling er ikke feil. Prioriteten P0–P3 og utfallet står i
stoppregelen i leveranseskillen (#1958).

**Hold hurtigbufferen varm**, i alle skyøkter, også en direkte økt som ikke er
orkestrert (#425). Hele konteksten sendes på nytt ved hvert kall til modellen, og
hurtigbufferen gjør det billig bare når det er under en time siden forrige kall. Hvor
lenge økta har pågått, betyr ikke noe.

- Fortsett så lenge konteksten trengs for det som gjenstår, og stopp ved om lag 800 000
  tokens, før Claude Code komprimerer samtalen.
- Arbeid videre mens CI går, og vent med en bakgrunnskommando som vekker økta, ikke
  med en pause.
- Har økta passert om lag 150 000 tokens og ikke mer å gjøre uten et svar som kan ta
  over en time, for eksempel fra oppdragsgiver, skriver den tilstanden i PR-en og
  stopper. En ny, liten økt tar over derfra.

Kontekstgrensene og hvor reviewet kjøres, står i
[arbeidsøkt-skillen](.claude/skills/arbeidsokt/SKILL.md).

**En subagent brukes bare når den sparer mer enn den koster**, i alle økter. Den betaler
grunnkonteksten på nytt og leverer et sammendrag som kan miste det ordrette. Bruk en i tre
tilfeller:

- **Store rådata, kort svar:** en CI-logg, fullt testutdata eller et søk over mange filer.
- **Uavhengig kontroll** som ikke skal farges av det økta tror.
- **Parallelt arbeid:** flere uavhengige spørsmål som kan gå samtidig.

Ellers gjør økta det selv: et oppslag på under om lag fem verktøykall med et lite svar, og
innsamling et skript eller `gh api` kan gjøre. Skal en subagent startes, følg
[skillen `subagenter`](.claude/skills/subagenter/SKILL.md) for modellen, størrelsen og
bestillingen.

**Oppdragsgiver vil ha spørsmål, ikke dokumenter å lese.** Kartlegg selv. Der
noe bare oppdragsgiver kan avgjøre, still konkrete spørsmål med alternativer og
en anbefaling. Spørsmål som berører rettsregler stilles ikke med
spørsmålsverktøyet (`AskUserQuestion`). Hvordan de legges fram,
står i [vedtaksskillen](.claude/skills/vedtak/SKILL.md), «Still dem slik
oppdragsgiver kan svare». Be ikke om gjennomlesing for å finne ut hva oppdragsgiver mener.
Det som kan avgjøres ved å lese koden eller spørre katalogen, avgjør du selv.
Svarene føres inn der de hører hjemme: vedtak i vedtaksregisteret, arbeidsvalg i
issuet eller oppdraget.
