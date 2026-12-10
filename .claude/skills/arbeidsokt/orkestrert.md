# Arbeidsøkta i en orkestrert runde

Del av [arbeidsøkt-skillen](SKILL.md). Den leses ved start av en økt som har et oppdrag fra en orkestrator.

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
  vedtakene og merknadene i egne små PR-er ([GitHub-skillen](../github/SKILL.md#pr-en) og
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
