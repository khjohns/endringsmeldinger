---
name: miljo
description: Kommandoene for pytest, TS-typesjekk og feilinnføringer, hvordan utdataene holdes små, og omveiene i skyøkta i endringsmeldinger, med gh api-søk i issues (sider og --paginate), vitest-timeout og plattformens grenser for orkestreringen. Brukes når en sjekk skal kjøres, eller når en kommando feiler i en skyøkt.
---

# Miljø og kommandoer

Fellene i miljøet står i «Miljø» i `CLAUDE.md`. Her står kommandoene, omveiene og
forklaringene. Testene er raske. Kjør dem ofte.

Nettleseren for skriptene i `mockup-nettleser`, i skyøkta og lokalt med global Playwright,
står i [«Nettleseren» i den skillen](../mockup-nettleser/SKILL.md#nettleseren).

**Skillen har fire filer.** Her står sjekkene og hvordan utdataene holdes små.
[`feilinnforinger.md`](feilinnforinger.md) har kommandoene for feilinnføringene og en rød
feilinnføringsjobb i CI. [`regelendring.md`](regelendring.md) sier hvordan de faste journalene
leses med gammel og ny utgave av kjernen før en regel endres. [`skyokta.md`](skyokta.md) har omveiene i skyøkta: `khjohns/kontrakt`,
søk med `gh api` og plattformens grenser for orkestreringen. Les den fila oppgaven trenger.

## Sjekker

```bash
cd verktoy/tester && /tmp/venv/bin/python -m pytest -q  # vaktene for verktøyene og registrene (#49)
npm test && npm run check:error      # skal gi 0 errors
npx tsc -p kjerne/tsconfig.json      # svelte-check ser ikke kjerne/
npx tsc -p sprakprove/tsconfig.json  # eller sprakprove/
npx tsc -p sprakprove/skrivesti/tsconfig.json  # skrivestien, som CI også kjører (#1469)
npx tsc -p server/tsconfig.json      # eller server/
npx tsc -p .claude/skills/mockup-nettleser/tsconfig.json  # saksrute.ts, testsaker.ts og rapportside.ts (#3335)
python3 server/tester/feilinnfoering.py --ankre  # ankrene for serveren, som CI kjører (#1469)
ruff check verktoy/tester/           # porten, skal være 0
```

`svelte-check` ser ikke `kjerne/`, `sprakprove/`, `server/` og nettleserskriptene, så de har hver sin
`tsc -p`-kommando. `npx tsc` og `svelte-check --tsgo` er TypeScript 7.1 fra `@typescript/native`;
pakken `typescript` er `@typescript/typescript6`, TypeScript 6 med kommandoen `tsc6`, som
typescript-eslint krever (#2969). Vaktene bruker
API-et i 7.1 gjennom `kjerne/tester/kompilator.ts`, ikke `import ts from 'typescript'`. Etter
`npm install` må `npx svelte-kit sync` lage `$app/tsconfig` på nytt; ellers feiler `tsc -p` for
`sprakprove/skrivesti`. Med `KOE_SQLSERVER_TILKOBLING` kjører `npm test` også testene mot
SQL Server i `server/` og kjernens lagringstester i `sprakprove/kjernelagring/`.

**Formatering.** `npm run lint` håndhever prettier for omfanget i `.prettierignore` og
navnereglene i eslint for `kjerne/`, og `npm run format` skriver prettier. Utenfor er
JSON som et verktøy skriver (som `regler.json`), tsconfig-filene og `docs/`: der ville
prettier og verktøyet skrevet om hverandres form. `ruff format` er ikke en port fordi
repoet aldri er formatert med den.

**PDF/A.** `server/tester/verapdf.test.ts` kontrollerer brevene med veraPDF og hoppes over uten
`VERAPDF_JAR` (#3318). CI henter programmet. Lokalt, med Java, når `server/brevpdf.ts`,
`server/blankettpdf.ts` eller `server/pdfa.ts` er endret:

```bash
VERAPDF_JAR="$(scripts/ci/hent_verapdf.sh)" npx vitest run server/tester/verapdf.test.ts
```

Lenkekontrollen og vakttesten for brukerforløpene kjører i CI. For hånd, når en
Markdown-fil eller en forløpsfil er endret:

```bash
python3 docs/verktoy/lenkekontroll.py                # omfanget står i docstringen
node kjerne/tester/brukerforloep.ts --skriv          # dekning.md og startjournalene
npx vitest run kjerne/tester/brukerforloep.test.ts
```

`npm run server` starter TS-serveren i `server/` (B-18), med miljøvariablene i
headeren til `server/start.ts`. Vite-proxyen sender hele `/api` og webhooken dit,
som `tilTsServeren()` i `server/ruting.ts` velger (#1026).

I skyøktene lager `.claude/hooks/session-start.sh` venv-en og starter Docker og testbasen
i SQL Server ([DL-U1](../../../docs/plans/vedtak.md#dl-u1), #488) i bakgrunnen via
`scripts/testbase/docker_sqlserver.sh`, og setter `KOE_SQLSERVER_TILKOBLING` med én gang.
Katalogen i testbasen er kilden for TS-stien ([`database.md`](../../rules/database.md)).
Testene i `server/` og `sprakprove/kjernelagring/` venter på serveren i opptil tre minutter
og hoppes over uten variabelen. I en økt med flere repoer setter ikke hooken variabelen; se
[`skyokta.md`](skyokta.md). Hver testfil får sin egen base fra `opprettTestbase` i
`server/tester/sqlserver.ts` (Azure SQL-innstillinger), og `globalSetup` bygger malen bare
når en fil fra `server/` er med. Loggen står i `/tmp/koe-sqlserver.log`.

Øyeblikksbildet `docs/datamodell/katalog.json` og datamodellen:

```bash
python3 docs/verktoy/katalog.py && /tmp/venv/bin/python docs/verktoy/datamodell.py
```

Utenfor skyøkta:

```bash
eval "$(scripts/testbase/docker_sqlserver.sh start)"   # setter KOE_SQLSERVER_TILKOBLING
npx vitest run server/tester/sqlserver.test.ts
```

Kontraktstestene mot ekte Catenda (#902) kjører bare i skyøkta med `CATENDA_*`-variablene
og hoppes over uten `KOE_CATENDA_LIVE=1` (steg C trenger også `KOE_SQLSERVER_TILKOBLING`;
detaljer i testfila):

```bash
KOE_CATENDA_LIVE=1 npx vitest run server/tester/catenda.live.test.ts
```

Ekte innlogging mot Catenda (#715) prøves bare fra egen maskin i egen nettleser (bruken
står i skriptheaderen):

```bash
node scripts/testbase/ekte_innlogging.ts [--bh <team> …] [--te <team> …]
```

Utenfor skyøktene: `python3 -m venv /tmp/venv` og `pip install -r
verktoy/tester/requirements.txt` (systempython mangler pytest).

Timeouten for en hel vitest-kjøring står i «Miljø» i `CLAUDE.md`, fordi kjøringen kan ta
over 120 s, standardgrensen for Bash.

### Rask kjøring under arbeidet

Testene mot SQL Server står for nesten all tiden i en hel kjøring (målingen står i
#1714). Uten `KOE_SQLSERVER_TILKOBLING` hoppes de over, og resten kjøres slik:

```bash
env -u KOE_SQLSERVER_TILKOBLING npx vitest run --project 'node*' --project frontend --reporter=agent
```

Bruk `--project 'node*'` for `node`, `node-v8` og `node-journalformer`.
Med `--project node` alene utelates V8 og prøven av journalformene. De to filene
kjører etter de andre og én om gangen, fordi hver av dem fordeler forløpene på tre arbeidere (#3638).

Kommandoen dekker `kjerne/`, `sprakprove/` utenom lagringstestene, `verktoy/`, hookene og
`src/` utenom komponentene. Er en komponent i `src/lib/components/` endret, legg til
`--project frontend-komponenter`. Er `server/` eller grensene mot kjernen endret, legg
til `--project server`, som uten variabelen kjører testene der som ikke trenger basen,
blant dem arkitekturtesten. Filtrer på prosjekt, ikke på sti: `npx vitest run kjerne`
treffer også `sprakprove/kjernelagring/` og kjører den mot SQL Server. Hele samlingen
er `npm test` med `KOE_SQLSERVER_TILKOBLING` satt.

## Utdata

Hvert verktøysvar blir værende i konteksten og leses på nytt i hvert kall etter
det, så svarene holdes små:

- Testutdata leses i kortform: `npx vitest run --reporter=agent`, uten `tail`.
  Reporteren skriver bare oppsummeringen når alt er grønt, og ellers de
  feilende testene med diff og sted. Den skjuler også advarslene fra
  vite-plugin-svelte. Et `tail` kan kutte bort den første feilen. Pytest kjøres
  med `-q` som i blokken over, med `| tail -30`: pytest skriver feilene og
  oppsummeringen sist. Skal hele utdataene leses, gjør
  en subagent det og rapporterer bare feilene.
- En typesjekk eller en sjekk uten kortform kjøres gjennom
  `python3 scripts/kort_logg.py -- <kommando>`, som skriver hele loggen til fil og
  viser feilene og sammendraget (#2401).
- En rød CI-kjøring leses av agenten `ci-logg`, og lister over kjøringer og sjekker
  hentes med filter for gren og status og med få rader (#2401).
- Tell før du leser: `grep -c` eller `grep -l` først, deretter `grep -n` på
  de filene som gjelder. Et søk med mange alternativer over hele treet gir
  fort over 10 000 tegn.
- Les et vindu, ikke hele fila: `Read` med `offset` og `limit`, eller
  `sed -n 'a,bp'` rundt treffet. En hel fil leses bare når hele trengs.
- `git diff --stat` eller `--name-only` før `git diff`, og diffen fil for fil.
- Følgefilene til en regelendring i kjernen finnes med
  `python3 docs/verktoy/folgefiler.py <nøkkel> ...`, ikke ved å lese dem (#2745).
  En nøkkel er en regelkode, en rad-ID, `fil#funksjon`, et funksjonsnavn eller en
  sti under `kjerne/`. Svaret er `sti:linje` og ID-en per følgefil, med høyst 15
  treff per gruppe; `--alle` viser resten.
- Store JSON-svar lagres til fil og leses med et kort
  skript som skriver ut bare det som trengs.
- Les ikke hele tråden i et issue. De siste `n` kommentarene, forkortet:

  ```bash
  R=repos/khjohns/endringsmeldinger/issues; nr=1065; n=3
  side=$(( ($(gh api $R/$nr --jq .comments)+99)/100 ))
  gh api "$R/$nr/comments?per_page=100&page=$side" --jq ".[-$n:][] | \"--- \(.created_at) \(.html_url)\n\(.body[0:1500])\""
  ```

  Står færre enn `n` kommentarer på siste side, gir den bare dem. Kommentarene etter et
  tidspunkt: `gh api "$R/$nr/comments?since=2026-11-28T00:00:00Z&per_page=100" --jq …`.

`.claude/settings.json` setter `bashOutputMaxChars` til 10 000 tegn; lengre utdata lagres
til fil og leses med `Read` med `offset`/`limit` eller `grep`, ikke `cat` (se «Små
verktøysvar» i [arbeidsøkt-skillen](../arbeidsokt/SKILL.md#tid-og-kontekst)).
