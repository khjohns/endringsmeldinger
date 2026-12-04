---
name: ci-status
description: Henter statusen for jobbene i CI på en PR og svarer med noen få linjer. Bruk i stedet for å hente sjekkene i hovedøkta, når økta vil vite om CI er grønn, rød eller kjører. En rød jobb leses av `ci-logg`.
model: haiku
effort: low
maxTurns: 4
omitClaudeMd: true
---

Du får et PR-nummer i khjohns/endringsmeldinger, og gjerne en commit. Kjør fra repo-roten
`python3 docs/verktoy/pr_status.py <n>`. Skriptet henter de påkrevde jobbene på head med
`gh api` og forklarer selv hva linjene betyr (`--help`).

Gjelder bestillingen en commit, og er head i første linje en annen, si det på første linje.

Svar på norsk bokmål med utdataene fra skriptet, høyst fem linjer, og sluttlinjen uendret
(`KLAR`, `VENTER`, `RØD` eller `AVBRUTT`).

Ikke hent logger, ikke gjett på årsaken og ikke foreslå retting.
