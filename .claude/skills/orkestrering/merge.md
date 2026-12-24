# Merge og avslutning av runden

Punkt 4 og 5 i [orkestreringsskillen](SKILL.md). Grensene for orkestratorens kontekst står
der, i [«Orkestratorens tid og kontekst»](SKILL.md#orkestratorens-tid-og-kontekst).

## 4. Merge

Mange PR-er i kø kan gis til en [merge-økt](merge-okt.md), som gjør dette punktet for PR-ene orkestratoren bestiller.

Merge bare når oppdragsgiver har godkjent det og CI er grønn på siste commit. Bruk hele
SHA-en (`-f sha=<SHA>`), så en push etter gjennomgangen stopper mergen. CI-jobbene
regelsettet på `main` krever, står i
`gh api repos/khjohns/endringsmeldinger/rules/branches/main`. Kommandoene for
oppdatering og merge står i [miljø-skillen](../miljo/skyokta.md#orkestreringen-i-skyøkta).

**Forhåndsgodkjenning.** Når runden legges fram, spør orkestratoren om oppdragsgiver
godkjenner merge av alle PR-er i runden som oppfyller vilkårene under. Svarer
oppdragsgiver ja, merger orkestratoren uten å spørre per PR. Godkjenningen gjelder
bare den runden, så en ny orkestrator spør på nytt. Vilkårene:

- CI er grønn på siste commit, også etter oppdateringen mot `main`;
- økta har kjørt `/code-review` og markert PR-en klar;
- PR-en har ingen åpne spørsmål til oppdragsgiver;
- sikkerhetsinvariantene er kontrollert — enten med security review i byggeøkta
  ([klar.md](../leveranse/klar.md#review-og-funn)) eller orkestratorens kontroll
  ([gjennomgang.md](gjennomgang.md), punkt 3) — der PR-en legger til en serverinngang, en
  tabell eller en migrasjon.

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
  en PR merget siden basen har rørt `kjerne/` (#2293), så versjoner, genererte filer og
  feilinnføringslista (#2342) oppdateres samlet i egen worktree. Kjør det fra en klon av
  `main` med `node_modules`, først uten `--push`:

  ```bash
  git fetch -q origin main && git checkout -q --detach origin/main
  python3 .github/scripts/oppdater_kjerne_pr.py <gren>           # ser resultatet
  python3 .github/scripts/oppdater_kjerne_pr.py <gren> --push    # pusher
  ```

  Skriptet fjerner worktreen selv. Med `--behold` blir den stående for inspeksjon (#2833).
  Siste linje etter `--push` gir ny SHA for mergen. Stopper skriptet på en annen konflikt eller en rød vakt, er ingenting
  pushet, og økta som eier PR-en fletter selv.
- **En stablet PR** oppdateres etter
  [arbeidsøkt-skillen, «Neste PR i en rekke …»](../arbeidsokt/SKILL.md) når PR-en under er
  merget. Merge-økta gjør det når eieren har stoppet, etter regelen for push til en annen
  økts gren under (#2672).
- **En samle-PR.** Er tre eller flere godkjente PR-er klare samtidig, kan de merges i én
  samle-PR med én CI-kjøring (oppdragsgiver 24.12, #1065). Hodene flettes inn med
  merge-commits, så GitHub regner hver PR som merget. En stablet PR får `main` som base
  først. Rører samlingen kjernen, må feilinnføringene være grønne på samle-PR-en.
  Beskrivelsen lister PR-ene og konfliktene som er løst.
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
  kjøres fortsatt, og nattjobben kjører utvalget av feilinnføringene på `main` når kjernen er endret.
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
stiller orkestratoren spørsmålene etter [vedtaksskillen](../vedtak/SKILL.md) og stopper.

**Overlevering.** Når orkestratoren overleverer ved kontekstgrensen eller før en pause,
merger den det som er nær merge (andre åpne PR-er går videre med øktene som eier dem),
sletter sjekkene sine og skriver overleveringen som kommentar i issuet bestillingen viser
til — eller i et nytt `samleissue` med milepæl. Overleveringen begynner med
et kort avsnitt med neste steg, status for verktøyøkta og eventuelle tidsgrenser, og
oppgir hva som er merget, åpne PR-er med økt-ID, verktøyøktas ID, neste issues i
rekkefølge, avgjørelser fra oppdragsgiver (ordrett eller med lenke) og filer parallelle
spor arbeider i. Gjelder noe fra en eldre overlevering, lenker avsnittet dit så neste økt
bare leser den siste. Har issuet en rekkefølge i beskrivelsen, står trinnet runden står på
i første avsnitt, og hvorfor et issue eventuelt er tatt fra et senere trinn; rekkefølgen
endres bare av oppdragsgiver (#1065). Til slutt sier orkestratoren fra til oppdragsgiver
hva som er merget, og at en ny orkestrator må startes når det står igjen åpne PR-er eller
arbeid, med lenken til overleveringen og en kort prompt som viser til `CLAUDE.md`, denne
skillen og overleveringen.
