---
name: arbeidsokt
description: Reglene for en skyøkt som bygger, reviewer eller retter en PR i endringsmeldinger. Hurtigbufferen og kontekstgrensene, tilstanden i PR-en, reviewet i byggeøkta, utkastet, feilinnføringene og arbeidet mens CI går, og de faste reglene for en orkestrert arbeidsøkt (spørsmål til orkestratoren og meldingen når PR-en er klar). Brukes av alle skyøkter når arbeidet starter, også en direkte økt som ikke er orkestrert.
---

# Arbeidsøkta

Reglene gjelder hver skyøkt som bygger, reviewer eller retter, også en direkte økt
(`CLAUDE.md`). En subagent følger bestillingen. Hvordan den bestilles, står i
[subagent-skillen](../subagenter/SKILL.md), som økta leser før den starter en. Det orkestratoren gjør, står i
[orkestreringsskillen](../orkestrering/SKILL.md). Episodene bak grensene står i
[episodefila](../orkestrering/episoder.md).

## Hvorfor grensene finnes

Hele konteksten sendes på nytt ved hvert kall til modellen, i økta og i hver
subagent. Et kall er én forespørsel til modellen: en melding til økta, et svar fra
GitHub, en ferdig bakgrunnskommando, en påminnelse og hvert verktøyresultat. Hurtigbufferen
gjør kallet billig når det kommer under en time etter forrige kall i økta, uansett hvor
lenge økta har pågått. Kommer det senere, skrives hele konteksten til bufferen på nytt,
for Opus 5.5 om lag 40 ganger prisen for å lese den. Subagentene har en buffer på fem minutter.
Kostnaden vokser derfor med antall kall ganger kontekststørrelsen, og et stort
verktøysvar tidlig i økta leses på nytt i hvert kall etter det
([hurtigbufferen i Claude Code](https://code.claude.com/docs/en/prompt-caching#cache-lifetime)).

## Tid og kontekst

- **Hold hurtigbufferen varm.** Det som teller, er tiden mellom to kall, ikke hvor lenge
  økta har pågått. Venter økta på CI eller feilinnføringene og regner med å fortsette
  innen en time, venter den med en bakgrunnskommando som vekker den. Venter den på noe
  som kan ta over en time, for eksempel et svar fra oppdragsgiver, og har den passert om
  lag 150 000 tokens, skriver den tilstanden i PR-en og stopper. Den vekkes ikke igjen:
  en ny, liten økt tar over fra PR-en, vedtakene og issuet. Still derfor spørsmålene
  tidlig, og send svarene samlet så snart de foreligger, helst innen en time.
- **Mens et spørsmål venter.** Økta kartlegger og spør først, og tar så det som ikke
  avhenger av svaret. Det som avhenger av svaret, bygges ikke på øktas egen anbefaling.
  Er resten gjort, følger økta «Hold hurtigbufferen varm». I en orkestrert runde avgjør
  orkestratoren om annet arbeid skal settes i gang mens økta venter, eller spør
  oppdragsgiver.
- **Melder fra om egen størrelse.** Etter hvert hovedsteg (kartlegging, bygging,
  review, rettinger) skriver økta tilstanden i PR-en, eller i issuet før PR-en
  finnes. Brukt kontekst måler økta med transkriptet, ikke med `get_session`:
  `jq -s '[.[]|select(.type=="assistant" and (.isSidechain|not) and .message.usage)]|last|.message.usage|.input_tokens+.cache_read_input_tokens+.cache_creation_input_tokens+.output_tokens' ~/.claude/projects/*/"$CLAUDE_CODE_SESSION_ID".jsonl`
  gir konteksten etter siste API-kall, og tallet skrives i PR-en (#731). Finnes
  ikke transkriptet, anslår økta brukt kontekst ut fra det den har lest og
  kjørt, og skriver anslaget i PR-en. Tilstanden skal gjøre det mulig å lese seg inn
  på nytt: vedtakene, arbeidsvalgene i issuet, kravene i PR-beskrivelsen og hva som
  gjenstår (#484).
- **Fortsett så lenge konteksten trengs.** Etter hvert hovedsteg, og alltid over om lag
  400 000 tokens, vurderer økta om det den har i konteksten, trengs til det som
  gjenstår. Hvert kall leser hele konteksten, og en ny økt må bygge opp sin på nytt.
  Det lønner seg derfor å overlevere når det gjenstår mer enn om lag 10–20 kall og
  konteksten mest er avsluttet arbeid og gamle lesinger. Trenger resten konteksten,
  eller gjenstår få kall, fortsetter økta. Vurderingen skrives med tallet i PR-en. Ved
  om lag 800 000 tokens stopper økta uansett, før Claude Code komprimerer samtalen
  ([om lag 967 000](https://code.claude.com/docs/en/context-window#when-your-context-fills-up)):
  den pusher, skriver tilstanden og melder fra.
- **Vekket etter over en time.** En økt som vekkes etter over en time uten
  kall, kan være komprimert av Claude Code (`idleCompaction`, standardverdien
  beholdes), og behandles da som komprimert: den leser vedtakene, issuet og
  PR-beskrivelsen på nytt før den fortsetter (#779).
- **Endringer i `CLAUDE.md` virker ikke i økta som gjør dem.** Fila lastes når økta
  starter, og igjen først etter en komprimering. En økt som retter `CLAUDE.md`,
  arbeider videre etter den gamle teksten.
- **Subagenter har egne grenser**, i kall og tokens: se
  skillen [`subagenter`](../subagenter/SKILL.md).
- **Små verktøysvar.** Les smalt og tell før du leser: se «Utdata» i
  [miljø-skillen](../miljo/SKILL.md#utdata). Et svar som er lagret til fil, leses med
  `grep`, `tail` eller et skript, aldri helt med `Read`, og er det stort og uoversiktlig,
  gjør en subagent det (#2401). Hooken `lesevakt.mjs` avviser `Read` av et lagret svar
  uten `limit` i hovedtråden, og `CLAUDE_CODE_FILE_READ_MAX_OUTPUT_TOKENS` i
  innstillingene gir første side av en stor fil (#2551).
- **Review i byggeøkta.** Byggeøkta kjører `/code-review` og rettingene selv, etter
  [leveranseskillen, «Review og funn»](../leveranse/SKILL.md#review-og-funn), og
  markerer PR-en klar når reviewet er gjort og de lokale sjekkene er grønne. Den har
  konteksten som trengs for å rette funnene, og en ny økt måtte bygge den opp igjen.
  Reviewet av samspillet mellom reglene krever ny kontekst og gjøres av en subagent som
  får reglene, bevis-sakene og diffen, ikke øktas samtale. `/design-review` kjøres på
  samme måte i en subagent, når leveranseskillen sier det.
  En ny reviewøkt startes ellers bare når byggeøkta overleverer etter «Fortsett så
  lenge konteksten trengs». Den får en avgrenset bestilling: PR-nummeret,
  reviewbestillingen og tilstanden i PR-en, ikke hele historikken.

## PR-en og CI

- **Utkast.** Byggeøkta åpner PR-en som utkast og markerer den klar
  (`ready_for_review`) når reviewet er gjort og de lokale sjekkene er grønne. CI og
  regelversjonsvakten kjører ikke på utkast og ikke ved push til `main` (#390).
  Feilinnføringene kjører også på et utkast når etiketten `feilinnfoering` er satt, og
  et nytt push avbryter kjøringen som pågår. Rører PR-en kjernen, setter økta etiketten
  ved første push, så feilinnføringene (om lag 10 minutter i CI) går mens økta kjører
  reviewet og retter. Kjøringen på siste commit er beviset. Starter et push ikke en ny
  kjøring (#2067), tar økta etiketten av og setter den på igjen etter pushen, og
  kontrollerer `head_sha` på kjøringen; en kjøring på en eldre commit er ikke beviset.
  Hva økta kjører lokalt av
  feilinnføringene, står i [miljø-skillen](../miljo/SKILL.md#feilinnføringer).
  Før PR-en markeres klar, kjører økta `python3 docs/verktoy/funnkontroll.py --tekst <fil med beskrivelsen> --uten-oppslag --uten-git` på PR-beskrivelsen, fordi en rød funnkontroll stopper merge-køen (#1065, 03.12: #2622 og #2617). En kort SHA av bare sifre godtas ikke; skriv den så lang at den har en bokstav (#1294).
- **Feilinnføringene i en orkestrert runde.** Økta venter ikke på feilinnføringene i CI
  før den melder PR-en klar. Den melder fra når den vanlige CI-en er grønn og de nye
  feilinnføringene er prøvd lokalt. Orkestratoren venter på kjøringen på committen som
  merges, fordi en oppdatering mot `main` etter en annen kjerne-PR gir en ny kjøring
  uansett ([orkestreringsskillen, punkt 4](../orkestrering/merge.md#4-merge),
  oppdragsgiver 24.11).
- **Arbeid mens CI går.** Mens CI eller feilinnføringene går, arbeider økta videre med
  reviewet, rettingene eller det neste relaterte issuet i oppdraget.
  Den venter med en bakgrunnskommando først når den ikke har mer å gjøre.
- **Statusen i CI hentes av agenten `ci-status`** (Haiku), som svarer med noen få linjer.
  Sjekkene fra GitHub er flere tusen tokens JSON, og i hovedtråden leses de på nytt i
  hvert kall etterpå. En rød jobb leses av `ci-logg`. Hooken `ci-vakt.mjs` avviser
  MCP-kallene til CI i hovedtråden når den er registrert i hookoppsettet (#2548). `gh api`
  mot jobblogger og check-runs er ikke vaktet, og det står i #2650.
- **Neste PR i en rekke venter ikke på feilinnføringene.** Bygger neste PR i oppdraget
  på en PR som ikke er merget, starter grenen fra den siste committen i den PR-en så
  snart den er pushet og `--ankre` er grønn lokalt. Den nye PR-en har grenen til den
  første som base og oppgir avhengigheten slik PR-malen sier. Når den første er merget,
  settes basen for den nye PR-en til `main`
  (`gh api -X PATCH repos/khjohns/endringsmeldinger/pulls/<n> -f base=main`), og grenen
  oppdateres med `update-branch` som i [merge.md, punkt 4](../orkestrering/merge.md#4-merge).
  Med merge-commits gir det ny head uten konflikt og uten rebase, som omskriver historikken
  (#2672). Den nye committen kjører CI og regelversjonsvakten mot `main`; før det er de bare
  prøvd mot grenen til den første. Blir feilinnføringene røde på den første, rettes de der,
  og den neste oppdateres på nytt. En rad i «Funn og utfall» viser ikke til den første PR-en,
  som lukkes før denne merges (#2672); se
  [leveranseskillen, «Review og funn»](../leveranse/SKILL.md#review-og-funn). Hver PR har
  sin egen kjøring som bevis, og kjøringene går samtidig.
- **Ikke abonner på PR-en** (`subscribe_pr_activity`), med mindre oppdragsgiver ber om
  det. Hver hendelse vekker økta og leser hele konteksten på nytt, også en grønn
  kjøring, egne pusher og mergen. Etter hver push venter økta på CI med én
  bakgrunnskommando som poller sjekkene på committen. Den retter det som er rødt, og
  melder fra når alt er grønt. I en orkestrert runde sier orkestratoren fra om review
  og rød CI etter en oppdatering mot `main`, fordi det er orkestratoren som oppdaterer.

## I en orkestrert økt

Oppdraget sier hva som skal gjøres, og hva som er fasit. Dette gjelder i tillegg,
uten at oppdraget gjentar det:

- **Les først** issuene, `CLAUDE.md` og denne skillen.
- **Spørsmål.** Spørsmål bare oppdragsgiver kan avgjøre (NS 8407, tiltenkt atferd),
  sendes samlet til `@parent` etter kartleggingen og før implementeringen, med
  alternativer, belegg og en anbefaling. Mens den venter, følger økta
  «Mens et spørsmål venter». Den velger ikke et domenevalg i stillhet. Tekniske valg innenfor oppgaven tar den selv
  og fører i PR-en. Sier oppdraget at ingen følger øktene, velger økta det
  konservative alternativet og fører valget under «Åpne spørsmål», unntatt et
  valg som blir en kontrakt: en regel i domenekjernen eller et lagret navn.
  Det venter. For kjerne-oppgaver er spørsmålene samlet i kartleggingen, og
  svarene står i oppdraget. Dekker ikke svarene det byggeøkta møter, stanser
  den og spør på samme måte.
- **Hovedplanen og vedtaksregisteret.** Økta skriver ikke i hovedplanen,
  vedtaksregisteret eller vedtaksfila. I en orkestrert runde fører orkestratoren
  vedtakene og merknadene i egne små PR-er (`CLAUDE.md`, «Hvor hva står», og
  [vedtaksskillen](../vedtak/SKILL.md#vedtaks-pr-en)).
- **Feil utenfor oppdraget**, som ikke er reviewfunn, blir egne issues (regelen i
  `CLAUDE.md`). Økta løser en slik feil i samme PR med `Closes #n` bare når
  rettingen er noen få linjer i en fil den allerede endrer. Alt annet venter til neste
  runde, også funn i andre øktes filer og funn som krever en avgjørelse.
- **Store lesinger**, som kartlegging over mange filer og CI-logger, gjøres av
  subagenter, så øktas egen kontekst holder seg liten (#425).
  Små oppslag gjør økta selv (`CLAUDE.md`, «Arbeidsform»), og subagentene følger
  skillen [`subagenter`](../subagenter/SKILL.md).
- **Review.** Byggeøkta kjører reviewet selv, etter «Review i byggeøkta».
- **Review fra verktøyøkta.** Sier oppdraget at PR-en skal ha review eller sparring fra
  verktøyøkta, ber økta om det og vurderer svaret selv, etter
  [verktøyøkt-skillen](../verktoyokt/SKILL.md#bestillingen-fra-byggeøkta). Et review
  bestilles når commiten `/code-review` skal gjelde, er pushet, altså etter `/simplify`
  når den er bestilt. PR-en skriver at reviewet er «bestilt for `<sha>`» først når
  `send_message` har gitt `delivered`. Fram til da står det «ikke bestilt ennå» (#1065,
  24.11).
- **Sparring fra verktøyøkta.** Sier oppdraget at et spørsmål skal ha sparring fra verktøyøkta, bestilles den rett etter første lesing, og økta skriver sin egen vurdering mens sparringen går. Oppdraget sier hvem som poster svaret, og om oppfølgingen går i samme samtale ([verktøyøkt-skillen](../verktoyokt/SKILL.md#bestillingen-fra-byggeøkta), #2256).
- **`/simplify`.** Før `/code-review` ser byggeøkta om et av kriteriene i
  [orkestreringsskillen, «`/simplify`»](../orkestrering/simplify.md) gjelder for
  grenen. Gjelder et, sier den fra til orkestratoren hvilket, og arbeider videre mens
  den venter. Er `/simplify` ikke bestilt, kjører den den ikke.
- **PR-beskrivelsen er rapporten til orkestratoren:** hva som er endret,
  sjekkene som er kjørt med resultat, funn utenfor oppdraget med issuenummer,
  samleissuet med nummer når det finnes, og «Åpne spørsmål». Utfallet av reviewet står
  i tabellen «Funn og utfall», med én rad per funn.
- **PR mot `main`** med `Closes #n`, eller «Del av #n» når bare en del leveres.
  Økta merger ikke.
- **Meldingene til orkestratoren** er bare tre: at PR-en er klar, på én linje med
  nummeret, et spørsmål som krever en avgjørelse, og at økta stopper, med lenke til
  overleveringen. PR-beskrivelsen er rapporten og gjentas ikke i meldingen. Ingen
  bekreftelser eller statusmeldinger (oppdragsgiver 13.11).
- **Teksten i økta.** Oppdragsgiver leser ikke øktene mens de er orkestrert. Mellom
  verktøykallene skriver økta ingenting, eller én kort linje når plattformen ber om det,
  og når turen ender, én linje om hva som venter. Det står i PR-en og går som melding til
  orkestratoren. Bare det oppdragsgiver må gjøre i selve økta, som å logge inn, skrives
  til oppdragsgiver (oppdragsgiver 24.11).
- **Meld fra** med `send_message` til `@parent` når den vanlige CI-en er grønn og
  klar for gjennomgang. Økta pusher ikke etter det uten at orkestratoren
  ber om det. En push etter meldingen kan komme etter mergen og bli stående
  utenfor `main`.
