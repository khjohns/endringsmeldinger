# Merge-økta

Hører til [orkestreringsskillen](SKILL.md).

**Når.** Står flere PR-er i kø for merge i en runde, starter orkestratoren en merge-økt
på Haiku med innsats `high` og `permission_mode: "auto"`. Hvert kall i orkestratoren
leser hele konteksten på nytt, og følging av CI og merge trenger ikke den. Oppdragsgiver
03.12, ordrett: «Hvis det blir mange PRs i kø (byggeøktene må rebase etter merge osv)
burde å delegere følging av CI og merge til en Haiku økt.» Seks merger i runden 03.12
kostet om lag 1 dollar i merge-økta (#1065).

**Hva den gjør.** Bare punkt 4 i [merge.md](merge.md) for PR-ene orkestratoren bestiller:

- oppdaterer mot `main`, og for en PR som rører `kjerne/`, med skriptet
  `oppdater_kjerne_pr.py`, først uten `--push` som merge.md sier;
- venter på de påkrevde jobbene med `python3 docs/verktoy/pr_status.py <n> --vent` som
  bakgrunnskommando, og på feilinnføringene, som ikke er påkrevde, med én bakgrunnskommando
  som poller `check-runs` på committen, ikke med `sleep` i forgrunnen;
- merger med hele SHA-en (`expectedHeadSha`) og skriver merge-kommentaren, med det
  kontrollen i punkt 4 ga for unntaket for tekst og feilinnføringene.

Gjennomgangen av PR-en, funnene, godkjenningen fra oppdragsgiver og spørsmålene er
orkestratorens. Merge-økta vurderer ikke PR-en. Før en push til en annen økts gren
leser den statusen til eieren og følger regelen i punkt 4 i merge.md.

**Bestillingen.** Orkestratoren gir PR-nummeret, head-SHA-en, om PR-en rører `kjerne/`,
økt-ID-en til byggeøkta og rekkefølgen i køen. En bestilling betyr at PR-en er gjennomgått og godkjent etter
punkt 4 i merge.md. Er head en annen enn bestillingen, før økta selv har oppdatert
grenen, spør den orkestratoren og merger ikke.

**Meldingene til orkestratoren.** Bare fire: rød CI, konflikt, et spørsmål som krever en
avgjørelse, og én linje når køen er tom. Rød CI leses med `ci-logg`, og meldingen sier
PR-nummeret og jobben. Ingen melding per merge, fordi hver melding vekker orkestratoren
(oppdragsgiver 03.12).

**Funn og utfall.** Er funnkontrollen rød bare på formen, retter merge-økta beskrivelsen
selv. Den kontrollerer den rettede teksten med
`python3 docs/verktoy/funnkontroll.py --tekst <fil> --uten-oppslag --uten-git`, og legger
den inn med `gh api -X PATCH repos/khjohns/endringsmeldinger/pulls/<n> -F body=@<fil>`.
Den endrer aldri et funn, en prioritet eller et utfall. Krever feilen et skjønn, som
«P2 → P1 eller P3», eller et issue eller en godkjenning som mangler, går den til
orkestratoren.

**Venting.** En økt som har ventet over en time, gjenopptas ikke (oppdragsgiver 03.12, ordrett:
«Husk også økte som har ventet en time ikke gjenopptas»). Står merge-økta stille i
over en time med kø igjen, starter orkestratoren en ny med køen. Er byggeøkta som eier en
PR stille i over en time, retter orkestratoren eller merge-økta småfeil i beskrivelsen
selv i stedet for å vekke den (oppdragsgiver 03.12).
