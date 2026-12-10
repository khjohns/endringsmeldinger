---
name: github
description: Etikettene, milepælene og formen på issues og PR-er i endringsmeldinger. Hvilke etiketter et issue skal ha (lag, tema, spor, status og opphav), når en ny etikett lages, hva et byggeissue og en kommentar med et svar skal inneholde, og hvordan issue og PR kobles. Brukes når et issue opprettes, suppleres eller får etiketter, når en PR opprettes, og når issuene i en pakke eller med en etikett skal finnes.
---

# Issues, etiketter og milepæler

Hvor hva står, står i `CLAUDE.md`, «Hvor hva står». Skillen har reglene for issues og
PR-er og sier hvordan de følges på GitHub. Kommandoene for `gh api` og omveiene i skyøkta står i
[miljø-skillen](../miljo/SKILL.md).

## Reglene

- **Oppfølging og feil underveis** føres i et issue (`CLAUDE.md`, «Hvor hva står»).
  Funn fra review og code-review følger stoppregelen for funn i leveranseskillen. Feil
  du oppdager underveis utenfor oppdraget, og som ikke er reviewfunn, blir egne
  issues. Venter en slik feil på en B-ID, får den `venter-på-beslutning`.

- **Hvert issue har en milepæl eller en sporetikett, og et byggeissue har en
  lagetikett for hvert lag det rører.** Milepælen er arbeidspakken i hovedplanen;
  de parallelle sporene har `spor-d`, `spor-h`, `spor-m`, `papercut` eller
  `bestilling` i stedet. Beskrivelsen av etiketten på GitHub sier hva den dekker. Etikettene,
  statusetikettene og når en ny lages, står under.
- **Det som sinker arbeidet, blir et issue med etiketten `papercut`**: et verktøy
  som feiler, et oppsett som må gjøres for hånd, en test som henger. Skriv
  symptom og løsning eller omvei. Feiler noe uforklarlig, søk i `papercut`-issuene
  først, og kommenter et som finnes framfor å lage et nytt. `papercut` teller som
  sporetikett.

## Etikettene

Hva en etikett dekker, står i beskrivelsen på GitHub, og bare der. Les beskrivelsene
før du setter en etikett:

```bash
gh api "repos/khjohns/endringsmeldinger/labels?per_page=100" --jq '.[] | "\(.name): \(.description)"'
```

Etikettene er av fem typer:

| Type | Hva den sier | Etikettene |
| --- | --- | --- |
| Lag | Hvilke deler av treet arbeidet rører | `kjerne`, `skjema-og-visning`, `server-og-levering`, `database` |
| Tema | Hva i domenet arbeidet gjelder | `grunnlag`, `vederlag`, `frist`, `registrerte-brev`, `brev`, `godkjenning`, `vedlegg` |
| Spor | Et parallelt spor i hovedplanen, i stedet for en milepæl | `spor-d`, `spor-h`, `spor-m`, `papercut`, `bestilling` |
| Status | Hva issuet samler eller venter på | `beslutning`, `venter-på-beslutning`, `venter-på-rekkefølge` |
| Opphav og del | Hvor issuet kom fra, eller hvilken del av en pakke det er | `review-oppfølging`, `design`, `design-blokker`, `design-bør`, `design-merknad`, `byggedel-1` til `byggedel-4` |

`design` gjelder funn fra designreview av det som er bygget. `bestilling` gjelder et
brukerforløp i designsløyfa, før byggingen ([brukerforlop](../brukerforlop/SKILL.md)),
og forteller orkestratoren oppgavetypen.

`feilinnfoering` settes på en PR som rører kjernen, ikke på et issue (`CLAUDE.md`,
«Miljø», og arbeidsøkt-skillen, «PR-en og CI»).

**Lag.** Et byggeissue får lagetiketten for hvert lag det rører, enten det har en
milepæl eller en sporetikett. Runder settes sammen etter hvilke filer øktene rører
([orkestreringsskillen, punkt 1](../orkestrering/SKILL.md#1-kartlegg-før-du-fordeler)),
og lagetiketten er det første utvalget. Avgjør laget ut fra mappene arbeidet rører, ikke
ut fra ordet «TS»: etter byttet i #310 er hele appen TS.

Heller ikke disse får en lagetikett:

- Et issue som bare rører verktøy: driverne for feilinnføringene, testmalen,
  `docs/verktoy/`, hooks og CI. Lagene gjelder produktkoden, og verktøyarbeidet
  har `papercut` eller milepælen.
- Et samle- eller sporingsissue. Byggeissuene under det får hvert sitt lag.
- Et issue med `venter-på-beslutning` der laget avhenger av beslutningen. Laget
  settes når beslutningen er tatt.

**Tema.** Settes når arbeidet gjelder et spor eller et tema. Et issue som gjelder hele
saken eller hele prosjektet, får ingen.

**Status.**

- `beslutning`: issuet samler grunnlaget for en åpen beslutning (B-ID) i hovedplanen.
- `venter-på-beslutning`: arbeidet kan ikke starte før en B-ID er avgjort. Det gjelder
  også en feil oppdaget underveis som venter på en B-ID («Reglene» over).
- `venter-på-rekkefølge`: rekkefølgen i AF-06 holder issuet igjen. Etiketten fjernes
  når hovedplanen har en datert merknad om unntak. Unntaket står i hovedplanen, ikke i
  issuet.

Etikettene følger innholdet. Flyttes omfanget i et issue, rettes etikettene samtidig.

**En ny etikett.** Lag en ny bare når flere åpne issues trenger den og ingen
eksisterende dekker dem. Beskrivelsen begynner med typen og sier hva etiketten dekker,
som «Lag: …» eller «Tema: …». En ny type, eller en etikett som deler en milepæl i
deler, avtales med oppdragsgiver. Beskrivelsen er høyst 100 tegn. Etiketten opprettes med REST:

```bash
gh api -X POST repos/khjohns/endringsmeldinger/labels -f name=<navn> -f color=<sekssifret hex> -f description="<Type>: <hva den dekker>"
```

Opprett etiketten før den settes på et issue. Et navn som ikke finnes, opprettes ellers
stille uten beskrivelse.

Etikettene på et issue settes samlet med
`gh api -X PUT repos/khjohns/endringsmeldinger/issues/<n>/labels -f "labels[]=<a>" -f "labels[]=<b>"`.
`PUT` erstatter hele settet, så ta med etikettene som skal stå.

## Milepælene

Én milepæl per arbeidspakke i hovedplanen. Beskrivelsen sier hva pakken dekker. Det som
gjenstår i en pakke, er de åpne issuene i milepælen, med
`gh api "repos/khjohns/endringsmeldinger/issues?milestone=<nummer>&state=open&per_page=100&page=N" --jq '.[] | {number, title}'`, side for side til den er tom
(`gh api "repos/khjohns/endringsmeldinger/milestones?state=open"` gir nummerne).
Et oppfølgingsissue fra review får samme milepæl eller sporetikett som PR-en det kom fra
(leveranseskillen, «Review og funn»). En PR har sjelden egen milepæl eller sporetikett. Da hentes
de fra issuet PR-en lukker eller er del av.

## Innholdet i et issue

- **Arkitekturoppgaver** kan bruke
  [oppgavemalen](../../../.github/ISSUE_TEMPLATE/arkitekturendring.md).
- **Søk før du oppretter.** Supplér et eksisterende issue om samme arbeid med en
  kommentar i stedet for å lage et nytt. Søk i den aktuelle milepælen og etiketten.
- **Et issue viser til ID-en, ikke til vurderingen.** Skriv funn-, vedtaks- eller
  beslutnings-ID-en og lenk til hovedplanen, arkivet eller vedtaksfila der ID-en står.
  Gjenta ikke alvorlighet, belegg eller begrunnelse; da har de to hjem.
- **Et byggeissue har forventede resultater**: konkrete og prøvbare, og hva som prøves.
  Skriv dem etter [leveranseskillen](../leveranse/SKILL.md). Er arbeidet en del av et
  brukerforløp med andre issues, sier issuet hvilke, og hvor forløpet prøves samlet.
- **Et svar eller et arbeidsvalg fra oppdragsgiver** føres som kommentar i issuet som
  bygger det, med dato, kilden og teksten ordrett. Et vedtak føres i
  vedtaksregisteret, og issuet viser til ID-en ([vedtaksskillen](../vedtak/SKILL.md)).
- **Issues er offentlige** (`CLAUDE.md`, «Hvor hva står»).

## PR-en

- Bruk [PR-malen](../../../.github/pull_request_template.md), også gjennom API-et.
  PR- og oppgavemalene i `.github/` samler beviset, men eier ingen regler.
- `Closes #n` når PR-en fullfører issuet, «Del av #n» når den leverer en del. Et
  oppfølgingsissue fra review lukkes aldri med `Closes` (leveranseskillen, «Review og funn»).
- Endrer PR-en funnstatus eller en beslutning, får hovedplanen en datert merknad i samme
  PR. Planen får én merknad når et punkt i en arbeidspakke er levert, ikke én per PR;
  framdriften står i issuene. I en orkestrert runde fører orkestratoren vedtakene og
  merknadene i egne små PR-er, slik [vedtaksskillen](../vedtak/SKILL.md) sier.
- PR-en får ikke lag- og temaetikettene fra issuet. Den får bare etiketter som styrer
  CI, som `feilinnfoering`. Milepælen og sporet står i issuet PR-en viser til.
