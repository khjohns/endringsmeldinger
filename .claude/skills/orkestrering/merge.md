# Merge og avslutning av runden

Punkt 4 og 5 i [orkestreringsskillen](SKILL.md). Grensene for orkestratorens kontekst står
der, i [«Orkestratorens tid og kontekst»](SKILL.md#orkestratorens-tid-og-kontekst).

## 4. Merge

Mange PR-er i kø kan gis til en [merge-økt](merge-okt.md), som gjør dette punktet for PR-ene orkestratoren bestiller.

Merge bare når oppdragsgiver har godkjent det og CI er grønn på siste commit. Bruk
`expectedHeadSha`, så en push etter gjennomgangen stopper mergen. CI-jobbene
regelsettet på `main` krever, står i
`gh api repos/khjohns/endringsmeldinger/rules/branches/main`. Kommandoene for
oppdatering og merge står i [miljø-skillen](../miljo/SKILL.md#orkestreringen-i-skyøkta).

**Forhåndsgodkjenning.** Når runden legges fram, spør orkestratoren om oppdragsgiver
godkjenner merge av alle PR-er i runden som oppfyller vilkårene under. Svarer
oppdragsgiver ja, merger orkestratoren uten å spørre per PR. Godkjenningen gjelder
bare den runden, så en ny orkestrator spør på nytt. Vilkårene:

- CI er grønn på siste commit, også etter oppdateringen mot `main`;
- økta har kjørt `/code-review` og markert PR-en klar;
- PR-en har ingen åpne spørsmål til oppdragsgiver;
- sikkerhetsinvariantene er kontrollert (punkt 3) der PR-en legger til en
  serverinngang, en tabell eller en migrasjon.

En PR som rører `kjerne/`, fører et vedtak i vedtaksregisteret eller endrer
`CLAUDE.md` eller en skill, er unntatt og venter på oppdragsgiver. Avslutningen sier
hvilke PR-er som er merget på forhånd.

En ren flytting i `kjerne/` er likevel omfattet av forhåndsgodkjenningen når formatet
og atferden er uendret, ingen eksisterende testforventning er endret, feilinnføringene
er grønne i CI og PR-en sier at den er en ren flytting. En gren som endres til et felt
med samme virkning, som i #1783, regnes som en flytting når PR-en har test og
feilinnføring for feltet. Oppdragsgiver 13.11: «Forhåndsgodkjenningen for rene
flyttinger: ja det er ok».

**Oppdater mot `main`.** Når en PR i runden er merget, oppdateres hver av de neste mot
`main` (`gh api -X PUT repos/khjohns/endringsmeldinger/pulls/<n>/update-branch -f expected_head_sha=<sha>`)
og må ha grønn CI på den nye committen før merge, også uten konflikt. `expected_head_sha` er PR-ens HEAD før oppdateringen, `gh api repos/khjohns/endringsmeldinger/pulls/<n> --jq .head.sha`. Den nye committen finnes først etter kallet, og det er den CI må være grønn på. Les
`.head.sha` på nytt til den er forskjellig fra `expected_head_sha`, og poll så den committen. Vent på CI med en
bakgrunnskommando som poller `check-runs` på committen, ikke med `sleep` i
forgrunnen. Rett etter oppdateringen har committen ingen kjøringer, så pollingen venter
til de påkrevde jobbene finnes, ikke bare til ingen kjøring står igjen. En PR som går
under unntaket for tekst, kan merges først uten at de andre må oppdateres på nytt.

- **En kjerne-PR** oppdateres med skriptet, ikke med `update-branch`-kallet over, når
  en PR merget siden basen har rørt `kjerne/` (#2293). To kjerne-PR-er øker
  versjonene fra samme tall, og den andre blir rød i regelversjonsvakten eller får
  konflikt i versjonsfilene. Skriptet fletter `main` inn i en egen worktree, løser
  bare konflikter i versjonslinja, de genererte filene og slutten av
  feilinnføringslista (#2342), øker versjonene vakten krever, skriver startjournalene
  og dekningen på nytt, kjører vakten, og `--ankre` når det har flettet lista, og
  pusher alt i ett. Får en ny feilinnføring på grenen en ID `main` alt har, skriver
  skriptet omnummereringen. Kjør det fra en klon av `main` med `node_modules`, først uten `--push`:

  ```bash
  git fetch -q origin main && git checkout -q --detach origin/main
  python3 .github/scripts/oppdater_kjerne_pr.py <gren>           # ser resultatet
  python3 .github/scripts/oppdater_kjerne_pr.py <gren> --push    # pusher
  ```

  Kjøringen uten `--push` lar worktreen stå og skriver kommandoen som fjerner den. Kjør
  `git worktree list` etter skriptet, også etter `--push`, og fjern restene med
  `git worktree remove --force` (#2658).
  Etter `--push` sier den siste linja den nye committen, som er `expectedHeadSha`.
  Stopper skriptet på en annen konflikt eller en rød vakt, er ingenting pushet, og
  økta som eier PR-en fletter selv.
- **En stablet PR** får basen satt til `main` når PR-en under er merget
  (`gh api -X PATCH repos/khjohns/endringsmeldinger/pulls/<n> -f base=main`), og oppdateres
  så med `update-branch` over, uten rebase (#2672). Merge-økta kan gjøre det når eieren har
  stoppet, etter regelen for push til en annen økts gren under.
- **Før en push til en annen økts gren** leser merge-økta statusen til økta som eier
  PR-en med `get_session` (#2635). En kollisjon krever at eieren skriver til grenen.
  - **Eieren arbeider** (`status_bucket` er `working`, eller turen er ikke avsluttet):
    send én melding og vent på svaret før pushen.
  - **Eieren står stille uten upushede endringer** (`unpushed_work` er `false`): push
    uten å varsle, uansett hvor lenge den har stått stille, og skriv i
    merge-kommentaren at eieren ikke er varslet. Vekkes den senere, henter den grenen
    før den arbeider videre.
  - **Eieren står stille med upushede endringer:** push ikke og vekk den ikke. Meld
    det til orkestratoren, som avgjør. En økt som har stått stille i over en time,
    vekkes aldri; arbeidet overtas fra PR-en.
- **Unntaket for tekst.** Er alt som er merget siden PR-ens base, Markdown i
  `.claude/skills/`, `CLAUDE.md` eller `docs/`, trengs ingen oppdatering og ny CI. Det
  gjelder ikke vedtaksregisteret, domenetabellen, brukerforløpene og skriptene.
  Kontroller med `git diff --name-only` mellom basen og `main`, og skriv det i
  merge-kommentaren (oppdragsgiver 13.11).
- **Feilinnføringene** kjøres ikke på nytt etter oppdateringen når de var grønne på
  forrige commit, og ingen PR merget siden har rørt `kjerne/`,
  `sprakprove/kjernelagring/` eller verktøyet for feilinnføringene. Den vanlige CI-en
  kjøres fortsatt, og nattjobben kjører hele settet på `main` når kjernen er endret.
  Kontroller med `git diff --name-only` mellom de to basene, og skriv det i
  merge-kommentaren eller til oppdragsgiver. Byggeøkta venter ikke på feilinnføringene
  i CI («Feilinnføringene i en orkestrert runde» i arbeidsøkt-skillen). Orkestratoren
  venter på kjøringen på committen som merges. Feiler en, finner `ci-logg` hvilken, og
  funnet går til økta som eier PR-en, eller til en ny, avgrenset økt når den har stoppet
  (oppdragsgiver 24.11).
- **Når CI ikke kjører.** Merge-økta eller orkestratoren starter selv en avbrutt eller
  mislykket kjøring på nytt med `rerun-failed-jobs` (kommandoen står i miljø-skillen). En
  kjøring som er rød fordi koden feiler, går til økta som eier PR-en, som før. En ny
  kjøring kommer også med en oppdatering mot `main` når grenen er bak. Er Actions-kvoten
  brukt opp (kjennetegnet står i miljø-skillen), kan bare oppdragsgiver rette det: si fra
  til øktene med én gang, så de kjører sjekkene lokalt og ikke feilsøker CI.

## 5. Avslutt og overlever

**Avslutningen.** Si til oppdragsgiver hva som er merget, hvilke issues som er lukket
og opprettet, og hva som gjenstår. Slett sjekker som ikke har gått. Det som skal
videre, står i issuene, ikke bare i økta.

**Neste runde** tas i samme økt når konteksten trengs for den, og ellers i en ny økt.
Ingen ny runde startes når sporet er tomt, når det som gjenstår, venter på
oppdragsgiver, eller når oppdragsgiver har sagt stopp. Venter det på oppdragsgiver,
stiller orkestratoren spørsmålene etter «Spørsmål og vedtak» og stopper.

### Bølger

Oppdragsgiver kan bestille et spor i bølger: runder der hver orkestrator starter den
neste. Bestillingen sier hva sporet omfatter (en etikett, en milepæl eller en liste med
issues) og hvilke spor som går parallelt. Når runden er over eller orkestratoren
nærmer seg grensene i «Orkestratorens tid og kontekst», gjør den dette:

1. Merger det som er nær merge og avslutter. En åpen PR som ikke er nær merge, går
   videre med økta som eier den.
2. Skriver overleveringen som kommentar i issuet bestillingen viser til, eller i et
   nytt issue med sporets milepæl eller etikett: hva som er merget, de åpne PR-ene med
   økt-ID, ID-en til verktøyøkta når den finnes, de neste issuene i rekkefølge,
   avgjørelsene fra oppdragsgiver ordrett eller med lenke, og filene det parallelle
   sporet arbeider i. Overleveringen begynner med et kort avsnitt som står for seg:
   neste steg, statusen for verktøyøkta og Codex, og grensene som gjelder for neste økt, som en tidsgrense hos Codex.
   Gjelder noe fortsatt fra en eldre overlevering, lenker avsnittet dit, så neste økt
   leser bare den siste. Har bølgeissuet en rekkefølge i beskrivelsen, står trinnet
   runden står på, i dette avsnittet, og hvorfor
   et issue eventuelt er tatt fra et senere trinn. Rekkefølgen endres bare av
   oppdragsgiver, og da i beskrivelsen (#1065).
3. Sletter sjekkene sine.
4. Starter neste orkestrator med `create_session`, med bare dette repoet i
   `source_url` («Miljø» i `CLAUDE.md`). Oppdraget er kort: les `CLAUDE.md`, denne
   skillen og overleveringen, og hva sporet omfatter, uten historikken. Har
   bølgeissuet en prompt, brukes den ordrett.
5. Sier til oppdragsgiver hva som er merget, og gir lenken til overleveringen og ID-en
   til den nye økta.

Er økta på dybde 7 eller dypere
([miljø-skillen](../miljo/SKILL.md#orkestreringen-i-skyøkta)), eller avvises
`create_session`, starter den ikke neste økt selv. Den sier fra til oppdragsgiver at
neste økt må startes for hånd, med en kort prompt som viser til `CLAUDE.md`, denne
skillen og overleveringen, som i steg 4.

**Én økt i runden.** Går det bare én arbeidsøkt i neste runde, vurderer orkestratoren
om den trengs. Trengs den ikke, starter den ingen ny orkestrator, og arbeidsøkta eier
sporet videre og overleverer selv. Den kjører reviewet selv («Review i byggeøkta» i
[arbeidsøkt-skillen](../arbeidsokt/SKILL.md#tid-og-kontekst)), legger PR-en fram for
oppdragsgiver og merger etter punkt 4 når oppdragsgiver har godkjent. Etter mergen
skriver den overleveringen i bølgeissuet som i steg 2. Er neste issue relatert, tar den
det selv etter «Flere PR-er i én økt». Ellers starter den neste byggeøkt når neste
runde har én økt, og en ny orkestrator når den har flere. Overleveringen sier hvilken
økt som eier sporet. Dybderegelen over gjelder også den.
