# Bygging med Codex

Hører til [codex-skillen](SKILL.md), som har oppsettet, modellen og oppfølgingen i samme
samtale.


Lag klonen fra `main` etter «Arbeidsformen» i gemini-skillen. Bruk en egen git-identitet og
opprett grenen `codex/<kort-navn>-<issue>` før kallet. Legg bestillingen, svaret og loggen i
`$KJOERING`.

Bruk absolutte stier. Sett `$NODE_MAPPE` til Node-installasjonen og `$HOVEDKOPI` til hovedkopien
av repoet. Opprett en egen tmp-mappe i scratchpad og sett `$TMPDIR` til den.

`node_modules` i klonen er en ekte mappe med én lenke per pakke i hovedkopien, ikke én lenke til
hele mappa: `mkdir node_modules && for e in "$HOVEDKOPI"/node_modules/* "$HOVEDKOPI"/node_modules/.bin; do ln -s "$e" node_modules/; done`.
Vite og vitest skriver cachene i `node_modules/.vite`, `.vite-temp` og `.vitest-cache`. Med én
lenke til hele mappa havner de i hovedkopien, som profilen bare kan lese, og testene stopper med
«read-only file system». Med én lenke per pakke havner cachene i klonen.

**Testbasen.** `-c 'permissions.bygg.network={enabled=true}'` slår på nettverket i sandkassen,
og `KOE_SQLSERVER_TILKOBLING` i `env -i` gir tilkoblingen. Da kjører `npm test` også testene mot
SQL Server, og Codex kan kjøre feilinnføringer med `FEILINNFOERING_UTVALG=1`. Uten flagget avviser
sandkassen all TCP, også til `127.0.0.1`. Sandkassen når ikke flere verter enn miljøets nettverk
slipper gjennom. Tilkoblingen har SA-passordet til testbasen. Basen er lokal i containeren,
passordet lages på nytt for hver container, og basen har ingen ekte data. Claude kjører ikke tester
mot testbasen mens Codex bygger. Bestillingen sier at Codex ikke starter, stopper eller endrer
basen, og ikke kjører Docker. Prøvd i #2546: Codex fant en feil mot SQL Server i første kjøring
og prøvde to feilinnføringer CI hadde fanget. En bygging med `npm test` trenger mer tid enn
`timeout 1500`. I #2546 tok byggingen om lag 30 minutter, med to fulle kjøringer av `npm test`.

Profilen `bygg` gir lesetilgang til systemmappene (`:minimal`), installasjonene av Codex og
Node, hovedkopiens `node_modules` og kjøremappa. Den gir skrivetilgang til klonen, klonens
`.git` og tmp-mappa, og nettverk til testbasen. Git trenger den egne skrivetilgangen til `.git`
for å committe. Bruk `env -i` og utelat `--sandbox` og `--ephemeral`. Profilen er prøvd i #2532,
og nettverket og testbasen i #2546. Skriving utenfor
de skrivbare mappene og lesing av `~/.gemini` ble avvist i kontrollkjøringen.

```bash
cd "$KLON" && env -i HOME="$HOME" PATH="$NODE_MAPPE/bin:$PATH" TERM=xterm TMPDIR="$TMPDIR" \
  KOE_SQLSERVER_TILKOBLING="$KOE_SQLSERVER_TILKOBLING" \
  HTTPS_PROXY="$HTTPS_PROXY" https_proxy="$https_proxy" NO_PROXY="$NO_PROXY" no_proxy="$no_proxy" \
  SSL_CERT_FILE="$SSL_CERT_FILE" NODE_EXTRA_CA_CERTS="$NODE_EXTRA_CA_CERTS" \
  timeout 7000 "$CODEX_MAPPE/node_modules/.bin/codex" exec \
  -m "$MODELL" -c "model_reasoning_effort=\"$INNSATS\"" \
  -c 'default_permissions="bygg"' \
  -c "permissions.bygg.filesystem={\":minimal\"=\"read\",\"$CODEX_MAPPE\"=\"read\",\"$NODE_MAPPE\"=\"read\",\"$HOVEDKOPI/node_modules\"=\"read\",\"$KLON\"=\"write\",\"$KLON/.git\"=\"write\",\"$TMPDIR\"=\"write\",\"$KJOERING\"=\"read\"}" \
  -c 'permissions.bygg.network={enabled=true}' \
  -o "$KJOERING/svar.md" "$(cat "$KJOERING/bestilling.md")" \
  < /dev/null > "$KJOERING/codex.log" 2>&1
```

Kontroller at `bygg` er valgt med `codex debug prompt-input` og de tre profilflaggene. Teksten
skal si «Network access is enabled». Loggen fra `codex exec` skal vise
`sandbox: workspace-write [workdir] (network access enabled)`.
Kontroller `git status --porcelain` og commitene i klonen etterpå. Sammenlign
`git status --porcelain` i hovedkopien før og etter.
