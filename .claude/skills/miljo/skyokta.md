# Omveiene i skyøkta

Del av [miljø-skillen](SKILL.md).

## Skyøkta

Fellene i skyøkta står i «Miljø» i `CLAUDE.md`. Her står kommandoene.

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
  mangle (#731). En direkte økt som vil sjekke egen kontekststørrelse fra transkriptet:
  `jq -s '[.[]|select(.type=="assistant" and (.isSidechain|not) and .message.usage)]|last|.message.usage|.input_tokens+.cache_read_input_tokens+.cache_creation_input_tokens+.output_tokens' ~/.claude/projects/*/"$CLAUDE_CODE_SESSION_ID".jsonl`.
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
