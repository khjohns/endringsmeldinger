---
name: gemini
description: Gemini gjennom Antigravity CLI (`agy`) i en skyøkt i endringsmeldinger. Når verktøyet passer og ikke, oppsettet (vertene, installasjonen, innloggingen og datainnsamlingen), arbeidsformen med egen klon, egen git-identitet og et miljø uten hemmeligheter, bestillingen, og hvordan Claude kontrollerer resultatet. Brukes når et issue, en kartlegging av åpne issues, et review eller sparring i et viktig spørsmål, som en arkitekturvurdering, skal gjøres av Gemini, og bare i en økt der oppdragsgiver er til stede og kan logge inn.
---

# Gemini i skyøkta

Prøvene og målingene står i PR-en som innførte skillen, og erfaringene per runde i #2256. Her står hvordan verktøyet brukes.
`agy` er ikke en del av løsningen. Det Gemini lager, er ikke levert før
Claude har kontrollert det etter [leveranseskillen](../leveranse/SKILL.md).

## Når

Passer:

- **Kartlegging av åpne issues mot koden:** er issuet løst, og hva står igjen. To av tre
  issues i prøven var allerede løst.
- **Små issues med prøvbare forventninger utenfor kjernen:** tekst, dokumentasjon, verktøy
  og avhengigheter.
- **Review med en annen modellfamilie,** etter leveranseskillen («Review med en annen
  modellfamilie»).
- **Sparring i viktige spørsmål**, som arkitekturvurderinger, før Claude legger fram en
  anbefaling. Se [«Sparring»](sparring.md). Om sparringen er god, vurderes underveis.
- **Bygging i kjernen etter et vedtak**, med de samme kontrollene som ellers: feilinnføringene,
  regelversjonsvakten og arkitekturtesten.

Passer ikke:

- Å avgjøre tolkningen av NS 8407 eller det et vedtak ikke sier. Det avgjør oppdragsgiver,
  uansett modell (`CLAUDE.md`, «Domenekjernen»). Gemini kan gi innspill, ikke avgjøre.
- Spørsmål til oppdragsgiver, vedtak, push og merge. Vedtak krever dialogen med oppdragsgiver,
  og `agy` ser ikke samtalen. Push og merge er sperrene.
- Saksdata, nøkler og tilgangsopplysninger. `agy` sender det den får, til Google.
- Økter uten oppdragsgiver, som orkestrerte økter og rutiner. De bruker Gemini gjennom
  [verktøyøkta](../verktoyokt/SKILL.md).

## Oppsett, én gang per container

Oppsettet står i [oppsett.md](oppsett.md), som leses før `agy` startes første gang i en container.

Innstillingene til `agy` har samme filnavn som hookoppsettet. Brokervakten stopper derfor
skallkommandoer som nevner det filnavnet. Les fila med Read (#1764).

## Modellen

Valgt av oppdragsgiver 24.11. Modellen settes med `--model`.

| Oppgave | Modell |
| --- | --- |
| Review og kartlegging | Neon (`gemini-4-neon-high`) |
| Sparring | Carbon (`gemini-4-carbon-high`) |
| Kort dobbeltsjekk av arkitektur eller nye vedtak, én runde ([verktøyøkt-skillen, «Svaret»](../verktoyokt/SKILL.md#svaret)) | Neon (`gemini-4-neon-high`) |
| Billig kartlegging | Hydrogen |

23.12 sto Argon ikke lenger i modellisten i `agy` (`agy models`), så sparringen går med Carbon
(valget fra 24.11). `gemini-4-neon-high` og `gemini-4-carbon-high` er prøvd i `--model`. Navnene
på de andre står i modellisten. Hydrogen prøves mot stikkprøver før den brukes alene,
og resultatet føres i #2256.

## Arbeidsformen

Tillatelsene i `agy` er ingen sperre. Den har skrevet utenfor arbeidsmappa, også med
`--sandbox`, og i en godkjent mappe kjører den kommandoer og committer uten å spørre.
`--mode auto` var ikke tilgjengelig for kontoen i prøven. Hovedskjermen viste likevel Agent Mode
`auto` 24.11, og om flagget virker nå, er ikke prøvd (#2274). Ligger klonen utenfor den godkjente mappa, skriver
den med `--mode accept-edits`, og skallkommandoene må tillates i en liste (se «Tillatelsene»
under). Sperrene ligger derfor utenfor `agy`:

- **Egen klon per oppgave**, fra `main`, i scratchpad, med `git clone --no-hardlinks` og
  `git remote set-url --push origin no_push`. Et push ved en feil stoppes. Klonen er likevel
  ingen sperre, for `agy` kan sette adressen tilbake. Sperren er regelsettet for `main` på GitHub
  (PR kreves, force push blokkert) og at Claude pusher. `agy` har ingen GitHub-verktøy og kan
  ikke merge.
- **Egen git-identitet:** `git config user.name "Gemini (agy)"` og
  `git config user.email agy@invalid` i klonen. Uten den står commiten med identiteten i
  containeren, som er Claudes.
- **Ingen hemmeligheter i miljøet.** Start `agy` med `env -i` og bare `HOME`, `PATH`, `TERM`,
  proxyen og sertifikatene. Da ser den ikke `CATENDA_*` og de andre variablene i miljøet.
- **`node_modules`:** lenk til hovedkopiens med `ln -s` når oppgaven kjører testene. Lenk ikke
  når oppgaven endrer avhengighetene.
- **Hovedkopien:** ta `git status --porcelain` før og etter. Det skal være likt.

```bash
cd "$KLON" && env -i HOME="$HOME" PATH="$PATH" TERM=xterm \
  HTTPS_PROXY="$HTTPS_PROXY" https_proxy="$https_proxy" NO_PROXY="$NO_PROXY" no_proxy="$no_proxy" \
  SSL_CERT_FILE="$SSL_CERT_FILE" GIT_SSL_CAINFO="$GIT_SSL_CAINFO" NODE_EXTRA_CA_CERTS="$NODE_EXTRA_CA_CERTS" \
  ~/.local/bin/agy -p "$(cat "$BESTILLING")" --mode accept-edits --settings "$TILLATELSER" \
  --json-schema "$SKJEMA" --model "$MODELL" --output-format json \
  --print-timeout 30m > svar.json
```

**Tillatelsene.** Uten skjerm kan `agy` ikke spørre. En kommando som ikke er tillatt, avvises,
og kjøringen stopper med tomt svar, selv om `status` er `SUCCESS`. Se etter `denied_actions` i
svaret og `jetski: no output produced` i stderr. Tillat kommandoene i en JSON-fil til
`--settings`: `{"permissions":{"allow":["command(git)","command(npx)", …]}}`. Gi fila et annet
navn enn hookoppsettet (#1764). Regelen er et prefiks og avviser likevel kjedede kommandoer
(`;`, `&&`) og `python - <<EOF`, også når hvert ledd er tillatt. Be derfor i bestillingen om én
kommando per kall og om skript i en fil. Lesing gjennom symlenken til `node_modules` krever
`read_file(<sti til hovedkopiens node_modules>)`. Hva som ble avvist, står i
`~/.gemini/antigravity-cli/brain/<conversation_id>/.system_generated/logs/transcript_full.jsonl`.
Fortsett samtalen med `--conversation <id>` og en utvidet liste, så går ikke arbeidet tapt.
`--dangerously-skip-permissions` stoppes av auto-modus i Claude Code.
Tegnene `<` og `>` i et søkemønster uten anførselstegn gir samme avvisning (23.12, to ganger). Be
i bestillingen om å søke på vedtaks-ID-en alene, uten `<a id=…>` eller `</a>`.

Svaret fra `agy` er en JSON-streng i feltet `response`. Med `--json-schema` står det samme
svaret også ferdig tolket i `structured_output` (#2836). Pakk den ut med `json.loads` før
funnene telles (#2667). Svaret kan ha tekst foran JSON-en. Les fra første `{"` etter teksten. Argon kan gi to
JSON-objekter etter hverandre, med ulike nøkler, som varianter av samme svar. Les begge som
ett svar, og nevn det i kontrollen (#2274).

Uavhengige oppgaver startes samtidig, hver i sin klon, med `run_in_background`. Svaret har
`usage` med tokenene. `--print-timeout` stopper en kjøring som henger.
`--disable-slash-commands` hindrer at tekst i bestillingen leses som en kommando i `agy`, men
slår av `--mode`. Bruk det bare når bestillingen begynner med `/`. En
bestilling over om lag 64 kB sendes på stdin uten `-p`, fordi argumentet blir for langt. Disse
tre er hentet fra pluginen
[antigravity-for-claude-code](https://github.com/yuting0624/antigravity-for-claude-code) og er
ikke prøvd her.

**Review og kartlegging uten skriving:** bruk `--mode accept-edits` med en liste over
lesekommandoer i `--settings` (#2836). `--mode plan` avviser alle skallkommandoer, og
forsøker Gemini en likevel, kan kjøringen stoppe uten å avslutte: i #2836 ble ingenting
skrevet på om lag 20 minutter, mens prosessen gikk og `svar.json` og stderr var tomme.
Planmodus er derfor ikke anbefalt for review. Brukes den likevel, stopp kjøringen når
`transcript_full.jsonl` ikke er endret på fem minutter, og be om bare innebygde verktøy.

Legg ferdig `diff.patch` i klonens rot. Bestillingen sier «én kommando per kall uten `&&`,
`;`, `|` eller `python`». Lista:

```json
{"permissions":{"allow":["command(grep)","command(rg)","command(cat)","command(sed)","command(head)","command(tail)","command(wc)","command(ls)","command(git)"]}}
```

```bash
cd "$KLON" && env -i HOME="$HOME" PATH="$PATH" TERM=xterm \
  HTTPS_PROXY="$HTTPS_PROXY" https_proxy="$https_proxy" NO_PROXY="$NO_PROXY" no_proxy="$no_proxy" \
  SSL_CERT_FILE="$SSL_CERT_FILE" GIT_SSL_CAINFO="$GIT_SSL_CAINFO" NODE_EXTRA_CA_CERTS="$NODE_EXTRA_CA_CERTS" \
  ~/.local/bin/agy -p "$(cat "$BESTILLING")" --mode accept-edits --settings "$INNSTILLINGER" \
  --json-schema "$SKJEMA" --model "$MODELL" --output-format json \
  --print-timeout 30m > svar.json
```

Prøvd i #2836: diff på om lag 2 900 linjer, om lag 15 minutter, 806 000 tokens og seks funn i
`structured_output`. Kontroller `git status` i klonen og i hovedkopien etterpå, og fjern
`diff.patch` før de sammenlignes. Funnene kontrolleres etter
stoppregelen i [leveranseskillen](../leveranse/klar.md#review-og-funn).

## Sparring

Sparringen står i [sparring.md](sparring.md), som leses før en sparring med Gemini.

## Bestillingen

- Issueteksten med kommentarene, hentet med `gh api` (`repos/khjohns/endringsmeldinger/issues/<n>`
  og `…/issues/<n>/comments?per_page=100&page=N`, side for side til en tom side, med `--jq` for feltene). `agy` har ikke tilgang til GitHub. Et stort svar lagres til fil, og teksten
  og kommentar-ID-ene leses fra fila (#2337).
- Svaret har stier relative til repoet og ingen lenker til lokale filer, som `file:///tmp/…`.
  Slike lenker virker ikke på GitHub (#2337).
- Be den lese filene oppgaven trenger, ved sti, så de har ett hjem og ikke gjengis i
  bestillingen. Det gjelder alltid `CLAUDE.md`, [leveranseskillen](../leveranse/SKILL.md)
  (og [klar.md](../leveranse/klar.md) for «Review og funn») og
  [miljø-skillen](../miljo/SKILL.md) for testkommandoene, og i tillegg reglene i
  `.claude/rules/` for treet den endrer. Den skal også lese
  `.claude/rules/tester.md` når den skriver tester, og språkfila når den endrer synlig tekst.
  Når et spørsmål til oppdragsgiver kan oppstå, skal den lese [vedtaksskillen](../vedtak/SKILL.md).
  Skriv hvilke avsnitt som gjelder.
- Ikke [arbeidsøkt-skillen](../arbeidsokt/SKILL.md). Den styrer Claude-økta: hurtigbufferen,
  push, PR-en, CI og orkestratoren. Reglene der strider mot reglene for Gemini.
- Reglene: arbeid bare i mappa, ikke push, ikke endre remote eller git config, og commit med
  en melding etter `CLAUDE.md`.
- Sluttrapporten: hva som er endret, sjekkene med resultat, hva den søkte etter, og det den
  ikke gjorde eller er usikker på.

## Kontrollen

Claude bruker også denne kontrollen når Codex bygger. Byggeprofilen står i
[codex-skillen](../codex/bygging.md). Hvem som pusher og åpner utkastet, står i
[verktøyøkt-skillen, «Svaret»](../verktoyokt/SKILL.md#svaret).

- Hent commitene med `git fetch "$KLON" <gren>`, og se forfatteren og `--stat`.
- **Testene i klonen og i hovedkopien** er den raske kjøringen i
  [miljø-skillen, «Rask kjøring under arbeidet»](../miljo/SKILL.md#rask-kjøring-under-arbeidet),
  med prosjektene for mappene som er endret. I tillegg kommer typesjekken for de mappene og
  `--ankre` når kjernen eller serveren er endret ([«Sjekker»](../miljo/SKILL.md#sjekker)). Hele
  samlingen og feilinnføringene kjører ikke Gemini. `env -i` fjerner
  `KOE_SQLSERVER_TILKOBLING`, så testene mot SQL Server hoppes over i klonen.
- **Claude kjører testene selv i hovedkopien.** At Gemini sier en sjekk er grønn, er en
  påstand. Er `server/` eller lagringen endret, kjører Claude også testene mot SQL Server for de
  berørte filene, i bakgrunnen. Feilinnføringene følger leveranseskillen, «Før en PR meldes
  klar». For kjernen er beviset CI-kjøringen med etiketten `feilinnfoering`, satt ved første
  push. For serveren er beviset en målrettet kjøring i bakgrunnen.
- **Eksisterende tester:** `git diff --diff-filter=MD --stat main...HEAD -- '*.test.*' '**/tester/**'`
  viser testfilene som er endret eller slettet. Claude leser de linjene og ser at bestillingen ba om endringen. Nye
  tester er forventet.
- Kjør `/code-review` etter leveranseskillen, som for annen kode. Les ikke hele diffen i
  tillegg. Det overlapper reviewet og koster kontekst.
- Svarer Gemini at ingenting trenger endring, kontrollerer Claude det avgjørende leddet, som
  kallet eller søket, og kommentaren eller PR-en sier hva som er kontrollert.
- Kontroller helst i en ny, liten økt. Hvert kall leser hele konteksten, og oppsettet av
  `agy` fyller den.
- PR-en oppgir hvilket verktøy som skrev endringen, hvem som kontrollerte den og
  resultatene fra sjekkene.

## Funn fra `/code-review`

Funnene fra `/code-review` vurderes etter [funn.md](funn.md), som leses når funnene kommer.
