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

**Skillen har tre filer.** Denne fila leses når arbeidet starter. [`pr-og-ci.md`](pr-og-ci.md)
har «PR-en og CI» og leses når økta åpner PR-en. [`orkestrert.md`](orkestrert.md) har «I en
orkestrert økt» og leses ved start bare av en økt med et oppdrag fra en orkestrator. Det som
leses tidlig, sendes på nytt i hvert senere kall til modellen.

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
  [leveranseskillen, «Review og funn»](../leveranse/klar.md#review-og-funn), og
  markerer PR-en klar når reviewet er gjort og de lokale sjekkene er grønne. Den har
  konteksten som trengs for å rette funnene, og en ny økt måtte bygge den opp igjen.
  Reviewet av samspillet mellom reglene krever ny kontekst og gjøres av en subagent som
  får reglene, bevis-sakene og diffen, ikke øktas samtale. `/design-review` kjøres på
  samme måte i en subagent, når leveranseskillen sier det.
  En ny reviewøkt startes ellers bare når byggeøkta overleverer etter «Fortsett så
  lenge konteksten trengs». Den får en avgrenset bestilling: PR-nummeret,
  reviewbestillingen og tilstanden i PR-en, ikke hele historikken.
