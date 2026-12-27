---
name: github
description: Etikettene, milepælene og formen på issues og PR-er i endringsmeldinger. Hvilken milepæl og hvilke etiketter et issue skal ha (lag, tema, type og hva det venter på), hva et byggeissue og en kommentar med et svar skal inneholde, og hvordan issue og PR kobles. Brukes når et issue opprettes, suppleres eller får etiketter, når en PR opprettes, og når issuene som kan startes, eller som venter på svar, skal finnes.
---

# Issues, etiketter og milepæler

Hvor hva står, står i `CLAUDE.md`, «Hvor hva står». Omveiene for `gh api` i skyøkta står i
[miljø-skillen](../miljo/skyokta.md).

## Reglene

- **Hvert åpent issue har én milepæl.** Den sier når arbeidet må være ferdig.
- **Et issue som endrer noe i repoet, har en lagetikett for hvert lag det rører.**
- **Et issue uten en `venter`-etikett kan startes.** Unntaket er et `samleissue`, som ikke
  bygges selv.
- **Oppfølging og feil underveis** føres i et issue (`CLAUDE.md`, «Hvor hva står»).
  Funn fra review følger stoppregelen for funn i
  [leveranseskillen](../leveranse/klar.md#review-og-funn). Feil du oppdager utenfor
  oppdraget, og som ikke er reviewfunn, blir egne issues.
- **Det som sinker arbeidet, blir et issue med etiketten `papercut`**: et verktøy
  som feiler, et oppsett som må gjøres for hånd, en test som henger. Skriv
  symptom og løsning eller omvei. Feiler noe uforklarlig, søk i `papercut`-issuene
  først, og kommenter et som finnes framfor å lage et nytt.

## Milepælene

| Milepæl | Nummer | Hva som hører til |
| --- | --- | --- |
| «Første ekte sak» | 7 | Det som må være ferdig før løsningen brukes i ekte saker, og det oppdragsgiver har valgt å ta før det |
| «Etter første ekte sak» | 9 | Resten |

Et oppfølgingsissue fra review får samme milepæl som issuet PR-en hører til. En PR får
ingen milepæl.

## Etikettene

| Type | Hva den sier | Etikettene |
| --- | --- | --- |
| Lag | Hvilken del av repoet arbeidet endrer | `kjerne`, `skjema-og-visning`, `server-og-levering`, `database`, `dokumentasjon-og-verktoy` |
| Tema | Hva i domenet eller driften arbeidet gjelder | `grunnlag`, `vederlag`, `frist`, `endringsordre`, `brev`, `registrerte-brev`, `vedlegg`, `godkjenning`, `drift` |
| Type | Hva slags issue det er | `bestilling` (et brukerforløp i [designsløyfa](../brukerforlop/SKILL.md)), `papercut`, `samleissue` |
| Venter | Hva som må skje før arbeidet kan starte eller bli ferdig | `venter-på-svar`, `venter-på-andre`, `venter-på-rekkefølge` |

Hva hver etikett dekker, står i beskrivelsen på GitHub:
`gh api "repos/khjohns/endringsmeldinger/labels?per_page=100" --jq '.[] | "\(.name): \(.description)"'`.

To etiketter står utenfor typene: `review-oppfølging` brukes slik stoppregelen for funn
sier, og `feilinnfoering` settes på en PR som rører kjernen, aldri på et issue
eller på en PR mot en fasegren (`CLAUDE.md`, «Miljø»).

**Lag** avgjøres av mappene arbeidet rører. Runder settes sammen etter hvilke filer øktene
rører, og laget er det første utvalget. Et `samleissue` og en `bestilling` trenger ikke lag.
Avhenger laget av et svar, settes det når svaret er kommet.

**Tema** utelates når arbeidet gjelder hele saken eller hele prosjektet.

**Venter:**

- `venter-på-svar`: oppdragsgiver må svare. Spørsmålet skrives i issuet når etiketten
  settes, og etiketten tas av når svaret er ført.
- `venter-på-andre`: IKT, Catenda, GitHub eller en prøve. Issuet sier hvem og hva.
- `venter-på-rekkefølge`: et annet issue må være ferdig først. Nummeret står i teksten, og
  etiketten tas av når det issuet er ferdig.

Endres innholdet i et issue, rettes etikettene samtidig.

**En ny etikett eller milepæl avtales med oppdragsgiver.** Opprett etiketten med en
beskrivelse før den settes. Et navn som ikke finnes, opprettes ellers stille uten.

## Kommandoene

`PUT` erstatter alle etikettene på issuet, så ta med dem som skal stå:

```bash
gh api -X PUT repos/khjohns/endringsmeldinger/issues/<n>/labels -f "labels[]=<a>" -f "labels[]=<b>"
gh api -X PATCH repos/khjohns/endringsmeldinger/issues/<n> -F milestone=<7 eller 9>
```

Listene hentes med søk, høyst 100 treff per side (`-f page=N`):

```bash
finn() { gh api -X GET search/issues -f per_page=100 -f q="repo:khjohns/endringsmeldinger is:issue is:open $1" --jq '.total_count, (.items[] | "\(.number) \(.title)")'; }

# Kan startes før første ekte sak
finn 'milestone:"Første ekte sak" -label:venter-på-svar -label:venter-på-andre -label:venter-på-rekkefølge -label:samleissue'
# Venter på oppdragsgiver
finn 'label:venter-på-svar'
# Mangler milepæl
finn 'no:milestone'
# Mangler lag
finn '-label:kjerne -label:skjema-og-visning -label:server-og-levering -label:database -label:dokumentasjon-og-verktoy -label:samleissue -label:bestilling'
```

## Innholdet i et issue

- **Arkitekturoppgaver** kan bruke
  [oppgavemalen](../../../.github/ISSUE_TEMPLATE/arkitekturendring.md).
- **Søk før du oppretter.** Supplér et eksisterende issue om samme arbeid med en
  kommentar i stedet for å lage et nytt. Søk på laget og temaet.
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
- PR-en får bare etiketter som styrer CI, som `feilinnfoering`. Laget, temaet og milepælen
  står i issuet PR-en viser til.
