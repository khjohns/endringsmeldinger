---
name: codex
description: Codex (OpenAI) gjennom `codex exec` i en skyøkt i endringsmeldinger. Oppsett, tillatelsesprofiler for review, sparring og bygging, bestilling og oppfølging i samme samtale. Brukes når oppdragsgiver har logget inn i verktøyøkta eller en direkte økt.
---

# Codex i skyøkta

Arbeidsformen, kontrollen og håndteringen av funn er de samme som for Gemini. De står i
[gemini-skillen](../gemini/SKILL.md) («Arbeidsformen», «Bestillingen», «Kontrollen» og
«Funn fra `/code-review`») og bare der. Hvilke PR-er som får et review med en annen
modellfamilie, står i
[leveranseskillen](../leveranse/klar.md#review-og-funn) («Review med en annen
modellfamilie»). Hvordan en orkestrert byggeøkt bestiller review, sparring eller bygging,
står i [verktøyøkt-skillen](../verktoyokt/SKILL.md). Her står det som er
annerledes for Codex. Codex er ikke en del av løsningen. Det Codex sier, er en påstand til
Claude har kontrollert det.

## Når

- **Review** av en PR, mot en commit som er pushet. Byggeøkta installerer ingenting.
- **Sparring** i et viktig spørsmål, med reglene i [gemini-skillen, «Sparring»](../gemini/sparring.md).
- **Bygging** av et issue på en egen gren i en klon fra `main`.

Passer ikke: det samme som for Gemini (tolkning av NS 8407, vedtak, saksdata, nøkler, push og
merge). Codex har heller ikke GitHub-tilgang og kan ikke skrive kommentarer i en PR.

## Oppsett, én gang per container

1. **Nettverket.** Miljøet må tillate `auth.openai.com` og `chatgpt.com`. Miljøet «Catenda»
   gjør det ikke (403 fra proxyen). Verktøyøkta har sitt eget miljø med vertene
   (verktøyøkt-skillen). Prøven i PR-en som innførte skillen, gikk i et miljø med full
   nettverkstilgang, så det er ikke prøvd om Codex trenger flere verter.
2. **Installasjonen.** Oppsettskriptet i miljøet for verktøyøkta installerer nyeste Codex i
   `/opt/codex` når containeren bygges. Da er `$CODEX_MAPPE` `/opt/codex`. Ellers installeres
   Codex i en egen mappe i scratchpad, `$CODEX_MAPPE`, ikke globalt: `npm i @openai/codex`.
   Binæren ligger i `node_modules/.bin/codex`. Nyeste versjon brukes (oppdragsgiver 23.12).
   Profilen kontrolleres før kallet (se under). Auto-modus i Claude Code kan stoppe
   installasjonen av en annen agent. Da godkjenner oppdragsgiver den i økta, eller bytter
   modus der.
3. **Innloggingen.** Start `codex login --device-auth` i `tmux`, og gi oppdragsgiver
   lenken og engangskoden. Koden gjelder i 15 minutter. Er den gått ut, startes
   kommandoen på nytt, og oppdragsgiver får den nye koden. `codex login status` bekrefter
   innloggingen. Den skriver «Not logged in» uten innlogging, så en poll matcher den
   (`grep "Not logged in"`), ikke «logged in» (#2658). Tokenet ligger i `~/.codex/auth.json`, utenfor repoet. Les ikke fila, og
   ikke legg den i en klon. Svarer Codex «device code login is not enabled», må
   innloggingen med engangskode slås på i sikkerhetsinnstillingene i ChatGPT, eller av
   administratoren for arbeidsområdet ([OpenAI](https://developers.openai.com/codex/auth)).
4. **Datainnsamlingen** slås av i `~/.codex/config.toml` før første kjøring:

   ```toml
   [analytics]
   enabled = false

   [feedback]
   enabled = false

   [history]
   persistence = "none"

   [otel]
   exporter = "none"
   trace_exporter = "none"
   metrics_exporter = "none"
   log_user_prompt = false
   ```

   Analysen og de innebygde målingene er på uten `[analytics]`, og OTel-loggen er av
   ([OpenAI](https://learn.chatgpt.com/docs/config-file/config-advanced)). Prøvd 23.12 med
   0.179.0: `--strict-config` godtok nøklene, og kallet til `ab.chatgpt.com` forsvant.
   Sesjonsfilene i `~/.codex/sessions` skrives fortsatt uten `--ephemeral`, og `resume`
   virker. **Trening på innholdet styres ikke herfra.** Med en personlig ChatGPT-konto slår
   oppdragsgiver av «Improve the model for everyone» under Settings og Data controls i
   ChatGPT på web. Business, Enterprise og Edu brukes ikke til trening som standard
   ([OpenAI](https://help.openai.com/en/articles/7730893-data-controls-in-chatgpt)). Gi Codex
   uansett ingenting `agy` ikke skulle få.

## Modellen

Modellen og innsatsen for review er valgt av oppdragsgiver 23.12, for sparring 24.11, og
modellen for sparring om arkitektur 24.12. Standardinnsatsen i katalogen er `low`, så modellen og innsatsen settes alltid i kommandoen
(`$MODELL` og `$INNSATS`).

| Oppgave | Modell | Innsats |
| --- | --- | --- |
| Review | `gpt-6.3-astra` | `medium` |
| Sparring | `gpt-6.2-sol` | `medium` |
| Sparring om arkitektur og andre sammensatte spørsmål | `gpt-6.3-astra` | `high` |
| Bygging | `gpt-6.2-sol` | `medium` |

En nyere Sol eller Astra kan brukes når den står i `codex debug models`. Modellen og
innsatsen står i kommentaren med svaret.

## Kommandoen

Kommandoen for bygging står i [byggefila](bygging.md), som bare en økt som bestiller
bygging, leser.

### Review og sparring

Samme klon, git-identitet og `env -i` som i gemini-skillen. Klonen settes på commiten med
`git fetch`, fra hovedkopien eller fra `origin` i verktøyøkta. Hver kjøring får en egen mappe i
scratchpad, `$KJOERING`, med bestillingen, skjemaet, diffen, svaret og loggen. Ingenting
skrives i klonen.

Diffen er den samme som GitHub viser i PR-en: `git diff <base>...<sha>`, med tre punktum.
Med to punktum viser diffen filene målgrenen har fått etter at grenen ble laget, som slettet.
`$BASE` er en commit, ikke et grennavn, for basegrenen kan være slettet (#2645): forelderen
til første commit fra `pulls/<n>/commits`. Hent `origin/main` rett før diffen, og kontroller
at antallet filer i diffen er det samme som i `pulls/<n>/files` før kjøringen. En diff mot en
gammel `origin/main` ga Codex 44 filer for en PR med 15, og et P0-funn utenfor PR-en (#2653).

Modellen, innsatsen og tillatelsene står i en profilfil per oppdrag, `~/.codex/<oppdrag>.config.toml`,
som `-p <oppdrag>` legger oppå `config.toml`. Stiene i fila skrives ut i full lengde.

```bash
git -C "$KLON" diff "$BASE...$SHA" > "$KJOERING/diff.patch"
cat > ~/.codex/"$OPPDRAG".config.toml <<EOF
model = "$MODELL"
model_reasoning_effort = "$INNSATS"
default_permissions = "review"
approval_policy = "never"

[permissions.review.filesystem]
":minimal" = "read"
"$CODEX_MAPPE" = "read"
"$KLON" = "read"
"$KJOERING" = "read"
EOF
cd "$KLON" && env -i HOME="$HOME" PATH="$PATH" TERM=xterm \
  HTTPS_PROXY="$HTTPS_PROXY" https_proxy="$https_proxy" NO_PROXY="$NO_PROXY" no_proxy="$no_proxy" \
  SSL_CERT_FILE="$SSL_CERT_FILE" NODE_EXTRA_CA_CERTS="$NODE_EXTRA_CA_CERTS" \
  timeout 1500 "$CODEX_MAPPE/node_modules/.bin/codex" exec -p "$OPPDRAG" --strict-config \
  --ephemeral \
  --output-schema "$KJOERING/skjema.json" -o "$KJOERING/svar.json" \
  "$(cat "$KJOERING/bestilling.md")" \
  < /dev/null > "$KJOERING/codex.log" 2>&1
```

Sparring som kan få oppfølging, kjøres uten `--ephemeral` (se «Oppfølging i samme samtale»).

- **Tillatelsesprofilen avgrenser lesingen.** Med `--sandbox read-only` kan kommandoene til
  Codex lese hele filsystemet, også `~/.codex/auth.json` og innloggingen til `agy` i
  `~/.gemini`. Profilen `review` gir lesetilgang bare til systemmappene (`:minimal`),
  installasjonen av Codex, klonen og kjøremappa, og ingen skrivetilgang. Bruk ikke
  `--sandbox` sammen med profilen. Prøvd med `codex sandbox` i 0.171.0: hjemmemappa og
  passordfila til testbasen var usynlige, `git diff` og `rg` virket i klonen, og skriving i
  klonen ble avvist. Prøvd på nytt i `codex exec` med 0.179.0 (23.12): en fil utenfor
  mappene i profilen og `~/.gemini` var usynlige, `~/.codex/auth.json` kunne ikke leses, og
  skriving i klonen ble avvist. Loggen kan vise `approval: on-request` med en advarsel.
  `codex exec` avviser da forespørselen selv.
- **Nettsøk er på** i `codex exec`, og lesesperren stopper det ikke (sett 23.12). Det er i
  orden (oppdragsgiver 23.12). Søketeksten går ut av containeren, så regelen om hva Codex får,
  gjelder også her («Datainnsamlingen» under «Oppsett»).
- **Klonen får ikke sette oppsettet.** En `.codex/config.toml` i en klon uten tillit slås av
  med advarselen «Untrusted project-local configuration is disabled» (prøvd 23.12). Bruk aldri
  `--trust`: det lagrer tilliten og slipper MCP-kommandoer ut av sandkassen. Bruk heller ikke
  `--approve-for-me` eller `--dangerously-bypass-*`.
- **Kontroller profilen før kallet.** Kjør `codex -p "$OPPDRAG" debug prompt-input`, og se at
  oppføringene i `<permission_profile>` bare gir lesing til klonen og kjøremappa, i tillegg
  til systemmappene og installasjonen. Oppføringen under `/root/.codex/tmp/arg0-linux/`, én
  per kjøring, er Codex' egen og ikke et avvik (#2658). Loggen viser `sandbox: read-only` både
  med og uten profilen, så den skiller ikke. `-p` må stå i hvert kall, også ved `resume`
  (#2337).
- **`< /dev/null` er påkrevd.** Med `run_in_background` har kommandoen en åpen stdin-pipe, og
  Codex står og venter på den («Reading additional input from stdin...», tom logg).
- **Skjemaet** (`--output-schema`) må være strengt: `additionalProperties: false` og alle
  felt i `required`. `-o` skriver svaret alene til en fil, uten loggen. Skriv dette til
  `$KJOERING/skjema.json`:

  ```json
  {
    "type": "object",
    "additionalProperties": false,
    "required": ["funn", "kontrollert", "usikkert"],
    "properties": {
      "funn": {
        "type": "array",
        "items": {
          "type": "object",
          "additionalProperties": false,
          "required": ["fil", "linje", "prioritet", "sammendrag", "scenario", "kilde"],
          "properties": {
            "fil": { "type": "string" },
            "linje": { "type": "integer" },
            "prioritet": { "type": "string", "enum": ["P0", "P1", "P2", "P3"] },
            "sammendrag": { "type": "string" },
            "scenario": { "type": "string" },
            "kilde": { "type": "string" }
          }
        }
      },
      "kontrollert": { "type": "string" },
      "usikkert": { "type": "string" }
    }
  }
  ```
- **Sandkassen er en reell sperre,** i motsetning til `agy`. Den erstatter likevel ikke de
  andre sperrene i gemini-skillen, «Arbeidsformen».
- **Ingen kommando kan skrive, og `node` ligger utenfor profilen.** Testene, `--ankre` i
  kjernen og andre skript kjører derfor ikke. Claude kjører dem i kontrollen når diffen
  trenger dem.
- **Følg med uten å lese loggen:** `wc -l "$KJOERING/codex.log"` og
  `grep -A1 '^exec' "$KJOERING/codex.log" | tail`. Et review av en diff på 22 filer tok under
  ti minutter og 144 000 tokens. Et review av denne skillen i prøven av verktøyøkta tok 43
  sekunder og 55 000 tokens.
- **Bruksgrensen:** exit 1, ingen `svar.json` og «You've hit your usage limit … try again at
  <tid>» i `codex.log`. Da meldes tiden til økta som bestilte, og Gemini brukes (#2667).
- Kontroller `git status --porcelain` i klonen og i hovedkopien etterpå. Det skal være likt.

### Oppfølging i samme samtale

Sesjons-ID-en står under «session id» i loggen. For review og sparring:
`codex exec -p <oppdrag> resume <id> -o <fil> "<oppfølging>"`, med samme `env -i` og
`< /dev/null`. `-p` står foran `resume`. Prøvd 23.12: samtalen huskes, og profilen gjelder.
Ved bygging kopierer du hele byggekallet og bytter `exec` til `exec resume <id>`. Behold `-o`
og alle `-c`-flaggene, også de tre for `bygg`. Prøvd i #2546. Kopier hvert flagg i sin
helhet. En samtale som ble kjørt med `--ephemeral`, kan ikke fortsettes.

## Bestillingen

Malene for review og bygging står i
[verktøyøkt-skillen](../verktoyokt/SKILL.md#bestillingen-til-verktøyet). Bruk dem også
utenfor verktøyøkta. Codex laster verken `CLAUDE.md` eller `.claude/`, og repoet har ingen
`AGENTS.md`. Ta derfor med filnavnene fra
[leselista i byggebestillingen](../verktoyokt/SKILL.md#bygging-med-codex). Legg issuet og
de relevante kommentarene i kjøremappa. Ved review viser bestillingen til den absolutte
stien til `$KJOERING/diff.patch`. Codex kjører hver kommando i `bash -lc`.

## Svaret

Claude kontrollerer svaret etter gemini-skillen, «Kontrollen». Leveringen står i
[verktøyøkt-skillen, «Svaret»](../verktoyokt/SKILL.md#svaret).

## Ikke prøvd

- Oppfølging med `codex exec resume` av en sparring som er kjørt uten `--ephemeral`.
