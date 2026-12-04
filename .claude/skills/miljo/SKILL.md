---
name: miljo
description: Kommandoene for pytest, TS-typesjekk og feilinnføringer, hvordan utdataene holdes små, og omveiene i skyøkta i endringsmeldinger, med gh api-søk i issues (sider og --paginate), vitest-timeout og plattformens grenser for orkestreringen. Brukes når en sjekk skal kjøres, eller når en kommando feiler i en skyøkt.
---

# Miljø og kommandoer

Reglene for miljøet står i «Miljø» i `CLAUDE.md`. Her står kommandoene og
omveiene.

Nettleseren for skriptene i `mockup-nettleser`, i skyøkta og lokalt med global Playwright,
står i [«Nettleseren» i den skillen](../mockup-nettleser/SKILL.md#nettleseren).

## Sjekker

```bash
cd verktoy/tester && /tmp/venv/bin/python -m pytest -q  # vaktene for verktøyene og registrene (#49)
npm test && npm run check:error      # skal gi 0 errors
npx tsc -p kjerne/tsconfig.json      # svelte-check ser ikke kjerne/
npx tsc -p sprakprove/tsconfig.json  # eller sprakprove/
npx tsc -p sprakprove/skrivesti/tsconfig.json  # skrivestien, som CI også kjører (#1469)
npx tsc -p server/tsconfig.json      # eller server/
python3 server/tester/feilinnfoering.py --ankre  # ankrene for serveren, som CI kjører (#1469)
ruff check verktoy/tester/           # porten, skal være 0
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

I skyøktene lager `.claude/hooks/session-start.sh` venv-en og starter Docker og testbasen i SQL Server.

`docs/verktoy/katalog.py` tar øyeblikksbildet `docs/datamodell/katalog.json` fra en
base i SQL Server bygget fra migrasjonene, og trenger bare `KOE_SQLSERVER_TILKOBLING`.
Kjør `datamodell.py` etterpå:

```bash
python3 docs/verktoy/katalog.py && /tmp/venv/bin/python docs/verktoy/datamodell.py
```

SQL Server for datalaget i F0b (#488) starter hooken i bakgrunnen med
`scripts/testbase/docker_sqlserver.sh`, og den setter `KOE_SQLSERVER_TILKOBLING`
med en gang. Testene i `server/` og `sprakprove/kjernelagring/` venter på
serveren i opptil tre minutter og hoppes over uten variabelen. I en økt med flere
repoer setter ikke hooken variabelen; se «Skyøkta». Hver testfil får sin egen
base fra `opprettTestbase` i `server/tester/sqlserver.ts`, med innstillingene fra
Azure SQL Database. Loggen står i `/tmp/koe-sqlserver.log`. Utenfor skyøkta:

```bash
eval "$(scripts/testbase/docker_sqlserver.sh start)"   # setter KOE_SQLSERVER_TILKOBLING
npx vitest run server/tester/sqlserver.test.ts
```

`globalSetup` bygger malen bare når en fil fra `server/` er med i kjøringen. En fullført mal brukes uten lås.

Kontraktstestene mot ekte Catenda (#902) går gjennom token-brokeren og bare
fra skyøkta, der `CATENDA_GRUNNADRESSE` og de andre `CATENDA_*`-variablene er satt.
De hoppes over uten `KOE_CATENDA_LIVE=1`, også i CI og i vanlig `npm test`.
Steg B lager topics og dokumenter med prefikset `koe-livetest-` i
`CATENDA_FOLDER_ID` og sletter dem etterpå. Feiler en sletting, blir kjøringen rød,
og meldingen sier hva som ble liggende igjen. Steg C leverer et brev ende til ende
og trenger også `KOE_SQLSERVER_TILKOBLING`; uten den hoppes C over:

```bash
KOE_CATENDA_LIVE=1 npx vitest run server/tester/catenda.live.test.ts
```

Den ekte innloggingen gjennom Catenda (#715) går ikke gjennom brokeren og prøves
bare fra egen maskin, med egen bruker i egen nettleser. Skriptet starter testbasen,
TS-serveren og `vite dev` mot det ekte prosjektet; bruken står i headeren:

```bash
node scripts/testbase/ekte_innlogging.ts [--bh <team> …] [--te <team> …]
```

Utenfor skyøktene: `python3 -m venv /tmp/venv` og `pip install -r
verktoy/tester/requirements.txt` (systempython mangler pytest).

Timeouten for en hel vitest-kjøring står i «Miljø» i `CLAUDE.md`.

### Rask kjøring under arbeidet

Testene mot SQL Server står for nesten all tiden i en hel kjøring (målingen står i
#1714). Uten `KOE_SQLSERVER_TILKOBLING` hoppes de over, og resten går på sekunder:

```bash
env -u KOE_SQLSERVER_TILKOBLING npx vitest run --project node --project frontend --reporter=agent
```

Det dekker `kjerne/`, `sprakprove/` utenom lagringstestene, `verktoy/`, hookene og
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

`.claude/settings.json` setter `bashOutputMaxChars` til 10 000 tegn. Lengre
utdata fra Bash lagres til fil, og økta får en kort forhåndsvisning og stien.
Les den lagrede fila med `Read` med `offset` og `limit`, eller med `grep`. `cat`
av hele fila gir bare en ny fil og en ny forhåndsvisning. Setter miljøet
`CLAUDE_CODE_FILE_READ_MAX_OUTPUT_TOKENS`, gir `Read` av en fil over grensen bare
første side og en merknad om resten
([tools-reference](https://code.claude.com/docs/en/tools-reference)).

## Feilinnføringer

`node kjerne/tester/feilinnfoering.ts` kjører feilinnføringene for kjernen, i
parallelle kopier av treet med hver sin testbase. Én kjøring tar lang tid; start
den i bakgrunnen. Med `--ankre` kontrollerer den bare at teksten hver
feilinnføring bytter ut, finnes nøyaktig én gang, og at hvert mål er en del av
navnet på en test, lest med `vitest list`. Det tar sekunder, og
leveranseskillen sier når det kjøres. I CI fordeler workflowen `feilinnfoering.yml` dem på tolv
jobber og kjører dem om natta når kjernen, lagringstestene eller
verktøykjeden er endret, ved manuell start og på PR-er med etiketten
`feilinnfoering`.

En skyøkt kjører ikke hele samlingen for kjernen lokalt som del av leveransen: kjøringen tar lang tid, og økta mister kontekstcachen. Full
lokal kjøring brukes bare til å feilsøke en rød jobb i CI. `--ankre` kjøres fortsatt
lokalt. For serveren kjøres i stedet de ID-ene som gjelder endringen, mot en kopi av
arbeidstreet: `python3 server/tester/feilinnfoering.py /tmp/kopi S39 S40`.

Kjøres fra repoets rot, med SQL Server oppe og `KOE_SQLSERVER_TILKOBLING` satt.
`--ankre` trenger ikke basen.

Med `FEILINNFOERING_UTVALG=1` kjører hver mutasjon bare filene med målene sine, slik CI gjør på en PR. Uten den kjøres hele samlingen, som om natta.

### En rød jobb i CI

Slutten av loggen er SQL Server-loggen fra containeren, så den siste delen av loggen viser
ikke feilen. Oppsummeringen står lenger opp. Hent hele loggen som ren tekst med
`gh api repos/khjohns/endringsmeldinger/actions/jobs/<id>/logs > <fil>`.
Skriptet skriver bare ut hver feilinnføring som ikke ble oppdaget, med endringen og
grunnen:

```bash
python3 -I - <lagret fil> <<'EOF'
import re, sys
GRUNN = ('  målet feilet ikke', '  ikke en assertion', '  suitefeil', '  tidsavbrudd')
for sti in sys.argv[1:]:
    blokk = False
    for l in open(sti, encoding='utf-8').read().split('\n'):
        l = re.sub(r'^\S+Z ', '', l)
        if re.match(r'F\d+\w* .*: IKKE', l) or 'mutasjonene ble oppdaget' in l:
            blokk = True
            print(l)
        elif blokk and (l.startswith(GRUNN) or re.match(r'  \S+\.ts: ', l)):
            print(l[:200])
        elif not l.startswith('  '):
            blokk = False
EOF
```

Grunnen sier hva som skal rettes:

- `målet feilet ikke: <mål>`: målet består under mutasjonen, også om andre tester
  feilet. Prøver målet fortsatt feilklassen, eller har endringen fjernet det målet
  prøvde? Tas det ut, må et annet mål eller en ny test prøve feilklassen.
- `ikke en assertion: <test>`: en test i en fil med målene kastet en vanlig `Error`, ikke
  `AssertionError`. En slik feil i en annen fil står i linjen `utenfor målfilene` og
  avgjør ikke utfallet (#2108). I en bevis-sak er det en kontrollsak eller en forutsetning
  (`Forutsetning` i `kjerne/tester/kjoerer.ts`). Sjekk om kontrollen er blitt en
  forventning og skal ha `rolle: mal`.
- `suitefeil`: en testfil med målene feilet før testene kjørte, for eksempel på import.
- `tidsavbrudd`: kjøringen ble avbrutt to ganger; da er utfallet ikke avgjort.

Kjør deretter bare de ID-ene som feilet, med `FEILINNFOERING_UTVALG=1`, i bakgrunnen.

## Skyøkta

Reglene for skyøkta står i «Miljø» i `CLAUDE.md`. Her står kommandoene.

`khjohns/kontrakt` legges til underveis:

```text
add_repo(owner="khjohns", repo="kontrakt")   # klones til ../kontrakt
```

Er økta likevel startet med flere repoer, starter den i `/home/user`. Da lastes ikke
`.claude/settings.json` i repoet, så ingen av hookene kjører: oppstartshooken ikke, og
heller ikke `brokervakt` og `skrivevakt` før verktøykallene (#1319, kontrollert 26.10).
Står arbeidsmappa ved start som `/home/user` i systemprompten, kjør hooken for hånd. Den kan bruke flere minutter med
pip og npm, så gi kallet `timeout` på 600000:

```bash
CLAUDE_PROJECT_DIR= bash /home/user/endringsmeldinger/.claude/hooks/session-start.sh
```

Uten `CLAUDE_ENV_FILE` legges tilkoblingen ikke i miljøet. Hooken skriver ut en
`export KOE_SQLSERVER_TILKOBLING=…`-linje som leser den. Kjør linja i hvert Bash-kall
som trenger tilkoblingen. Med standardporten er den:

```bash
export KOE_SQLSERVER_TILKOBLING="$(KOE_SQLSERVER_PORT=14331 KOE_SQLSERVER_SA_PASSORD="$(cat /tmp/koe-sqlserver-14331.passord)" /home/user/endringsmeldinger/scripts/testbase/docker_sqlserver.sh tilkobling)"
```

Hentingen av bildet kan ta om lag ti minutter, og testene venter bare i tre. Serveren
har svart når `/tmp/koe-sqlserver-14331.container` finnes. Til da viser
`/tmp/koe-sqlserver.log` hvor langt oppstarten er kommet.

Vaktene kan ikke kjøres for hånd. I en slik økt verner ingenting token-brokeren, og
`diffkontroll` er ikke begrenset til lesing, så hold deg til det oppdraget sier.

`gh issue`, `gh pr` og `gh label` går over GraphQL, som gir 403 i skyøktene; bruk
REST-formen med `gh api`. `gh api -X GET search/issues -f q='repo:khjohns/endringsmeldinger …'`
virker (prøvd 04.12). `--paginate` kan stoppe stille etter første side, så lister hentes med
`per_page=100&page=N`.

Side for side i repo-listen, for lister uten søk:
`gh api "repos/khjohns/endringsmeldinger/issues?state=all&per_page=100&page=N" --jq '.[] | select(.title | test("…"; "i"))'`.

Filtrert kjøring, som holder under arbeidet: `npx vitest run <filer>`. For en hel `npx vitest run` gjelder timeout-regelen i `CLAUDE.md`.

Et arbeidstre under `.claude/worktrees/` har ingen `node_modules`, så vite og vitest
der laster pakkene fra hovedcheckouten. `tsconfig.json` utvider `$app/tsconfig`, som
SvelteKit 3 skriver i `node_modules/$app/` når vite eller vitest starter, også i
arbeidstreet (kontrollert 16.11, #2092). Feilen «Tsconfig not found» fra kit 2 (#1114)
skal derfor ikke komme igjen. Kjør `npx svelte-kit sync` i arbeidstreet før `tsc -p` eller
`svelte-check` der. Ellers finner TypeScript `$app/tsconfig` i hovedcheckouten. Importene
`#lib/…` og `#kjerne/…` løses fra `imports` i `package.json` i arbeidstreet (#2101).

### Orkestreringen i skyøkta

Reglene står i [orkestreringsskillen](../orkestrering/SKILL.md). Her står det
plattformen gjør.

- **Dybden.** En økt på dybde 8 får ikke satt påminnelsen med `send_later` («lineage
  depth 8», #1031). Dybden står i `lineage.depth` når økta kaller `get_session` uten
  `session_id`.
- **Øktenes kontekst og kostnad** står i `external_metadata.context_usage.used_tokens`
  og `external_metadata.usage.cost_usd` fra `get_session`. Svaret oppdateres bare når
  en tur ender. Er `used_tokens` 0, eller mangler `usage`, har økta ikke fullført sin
  første tur. Ellers er verdien fra siste avsluttede tur og kan ligge en hel tur bak.
  `list_events` viser heller ikke noe før turen er ferdig, og `usage.cost_usd` kan
  mangle (#731).
- **Actions.** Skyøkta kan starte mislykkede eller avbrutte jobber i en kjøring på nytt:
  `gh api -X POST repos/khjohns/endringsmeldinger/actions/runs/<run_id>/rerun-failed-jobs`,
  der `<run_id>` finnes med `gh api "repos/khjohns/endringsmeldinger/actions/runs?head_sha=<SHA>"`.
  Står jobbene uten runner og med en annotasjon om betaling eller
  utgiftsgrense, er Actions-kvoten brukt opp (FK runde 6).
- **Oppdatering og merge** virker i REST-formen også i skyøkta:
  `gh api -X PUT repos/<eier>/<repo>/pulls/<n>/update-branch -f expected_head_sha=<SHA>`
  og `gh api -X PUT repos/<eier>/<repo>/pulls/<n>/merge -f sha=<hele SHA-en> -f merge_method=merge`.

### `CssSyntaxError` i komponenttestene (#1394, #1840)

`CssSyntaxError: Invalid declaration` fra `@tailwindcss/vite:generate:serve`, med
`failed to load virtual css module` foran, kommer av en Svelte-komponent i
`node_modules/.vitest-cache` uten CSS-modulen sin. Det skjer når en kjøring avbrytes
mellom de to skrivingene. `vite.config.ts` holder komponentene utenfor cachen (#1972).
På en gren uten den rettingen er omveien:

```bash
npx vitest --clearCache
```
