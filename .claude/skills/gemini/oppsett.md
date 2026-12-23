# Oppsett, én gang per container

Del av [gemini-skillen](SKILL.md). Leses før `agy` startes første gang i en container.


1. **Nettverket.** Miljøet må tillate `antigravity.google` og oppdateringsverten
   `antigravity-cli-auto-updater-974169037036.us-central1.run.app`. Binæren lastes fra
   `storage.googleapis.com`. Mangler en vert, foreslås den med miljøverktøyene.
2. **Installasjonen.** Ligger `~/.local/bin/agy` der alt (23.12, 1.6.1), hoppes dette over.
   Ellers: last ned `https://antigravity.google/cli/install.sh` til en egen mappe
   i scratchpad, les skriptet og kjør det. Det sjekker SHA-512 og legger `agy` i
   `~/.local/bin`. Skriptet kjører også `agy install`, som endrer oppsettet for skallet.
3. **Innloggingen.** Fra `agy` 1.5.28 finnes `agy login --no-browser` (skriver ut lenke og
   tar imot kode rett i skallet; prøvd i `tmux` i #2836: lenken skrives ut, og koden limes inn
   med `tmux send-keys -l`; prøvd igjen 23.12 med 1.6.1). Datainnsamlingen (punkt 4) og godkjenningen av arbeidsmappa
   (punkt 5) må likevel gjøres ved å starte `agy` interaktivt etterpå. Fungerer ikke den
   eller mangler den, start `agy` i `tmux` og velg Google OAuth: gi oppdragsgiver
   lenken, og lim koden inn med `tmux send-keys -l`. Koden skrives ikke noe annet sted.
   Lenken brytes over flere linjer i panelet (`tmux capture-pane -J` skal gi den på én
   linje, ikke prøvd). Etter koden kommer fargetemaet («Next»), vilkårene og
   datainnsamlingen (punkt 4), «Yes, I trust this folder» for arbeidsmappa (punkt 5) og
   hovedskjermen (#2274).
4. **Datainnsamlingen.** Haken på siden «Terms of Service & Data Use» er satt på forhånd.
   Enter veksler haken. Fjern den, og gå til «Done» med Down, Right og Enter (prøvd 23.12). Kontroller i
   `/settings` at «Enable Telemetry» er `off`.
5. **Arbeidsmappa.** Godkjenn en egen, tom mappe i scratchpad, og avslutt med Escape. Start
   alltid `agy` interaktivt i den mappa. Startet i repoet spør `agy` om hovedkopien skal
   godkjennes, og svaret er nei (#2337). Legg klonene utenfor mappa. I prøven lå klonene under
   den godkjente mappa, og `agy` skrev og committet uten å spørre, selv om «Tool Permission»
   sto på `request-review`. Godkjenningen gjelder trolig alt under mappa. `agy -p` i en klon
   utenfor mappa er prøvd og virker uten spørsmål (#2337).
6. **Statusprøven og kvote.** Fra `agy` 1.5.28 sjekkes innloggingen med `agy login --status`
   (exit `0` når innlogget, `1` ellers) og kvoten med `agy usage` eller `agy usage --json`
   rett fra skallet (prøvd 23.12). `agy usage` viser kvoten per uke og per fem timer. Trengs en
   eksplisitt modellprøve, kjør i arbeidsmappa med `env -i` som i «Arbeidsformen»:
   `agy -p "Svar med ordet OK og ingenting annet." --mode plan --model gemini-4-neon-high --output-format json --print-timeout 5m`.
   `status` `SUCCESS` og svaret `OK` bekrefter innloggingen (#2546).
