---
name: orkestrering
description: Når én økt fordeler issues på flere skyøkter og følger PR-ene deres fram til merge. Brukes når oppdragsgiver ber om å orkestrere, ta flere issues parallelt eller opprette økter som lager PR-er.
---

# Orkestrering av flere økter

Reglene for hver arbeidsøkt, også grensene for kontekst, står i
[arbeidsøkt-skillen](../arbeidsokt/SKILL.md). Begrunnelsene og episodene står i
[episodefila](episoder.md), og omveiene i miljøet i
[miljø-skillen](../miljo/skyokta.md#orkestreringen-i-skyøkta).

Oppdragsgiver svarer på spørsmål, ser over skjermbildene for nye mønstre
([leveranseskillen](../leveranse/visning.md)) og godkjenner merge, per PR
eller på forhånd for runden (punkt 4), men leser ikke koden. Orkestreringsøkta
fordeler arbeidet, går gjennom resultatet og fører det inn der det hører hjemme. Den
skriver ikke koden selv.

En runde er én orkestreringsøkt: den velger et sett issues, fordeler dem, går gjennom
PR-ene, merger og melder fra. Runden er over når alle PR-ene i den er merget eller
lukket og oppdragsgiver har fått avslutningen (punkt 5).

Punkt 4 og 5 står i [merge-fila](merge.md), som leses når runden legges fram, før
hver merge og når runden avsluttes. Kriteriene og bestillingen for `/simplify` står i
[simplify-fila](simplify.md), som leses når oppdragene skrives og når en byggeøkt
melder at et kriterium gjelder.

## Når runden starter

1. Innsatsen er `high` ([modell.md](modell.md)).
2. Kartlegg hvert issue og del runden etter filoverlapp (punkt 1).
3. Slå opp review-oppfølgingen i filene runden rører, og legg fram punktene som er
   eldre enn fire uker (punkt 1).
4. Samle domenespørsmålene for `kjerne/` før byggingen (punkt 1).
5. Avgjør oppgavetypen for hver økt («Oppgavetypene») og om `/simplify` bestilles.
6. Fordel og skriv oppdragene (punkt 2).
7. Legg fram runden og spør om forhåndsgodkjenning for merge (punkt 4).
8. Sett sjekken med `send_later` (punkt 3).

## Før merge

1. PR-en er gått gjennom ([«Gjennomgang av hver PR»](gjennomgang.md), punkt 3). For funnene i punkt 2
   er arbeidsflyten «Funnkontroll» grønn, og har PR-en funn som er ført videre, har
   agenten `funnkontroll` lest dem. Den som bestiller den, henter issuene og
   kommentarene med `gh api … --jq`, side for side med `per_page=100&page=N`, og legger teksten i bestillingen; agenten har ingen
   GitHub-verktøy. Merknadene dens står i #1958 (#1951).
2. Oppdragsgiver har godkjent, per PR eller på forhånd, og vilkårene og unntakene i
   «Forhåndsgodkjenning» er sjekket (punkt 4).
3. PR-en er oppdatert mot `main`, eller et unntak gjelder, CI er grønn på siste
   commit, og mergen bruker hele SHA-en (`-f sha=<SHA>`) (punkt 4).
4. Har oppdraget bestilt review fra verktøyøkta, står kommentaren «Ukontrollert review
   fra …» i PR-en for commiten `/code-review` gjelder, og utfallet står i «Funn og
   utfall». Ellers sier PR-en hvorfor reviewet ikke er kjørt
   ([verktøyøkt-skillen](../verktoyokt/SKILL.md#i-byggeøkta)). En linje om at reviewet er
   bestilt, er ikke nok (#1065, 24.11).

Står flere PR-er i kø, kan orkestratoren gi følging av CI og merge til en [merge-økt](merge-okt.md), mens gjennomgangen og godkjenningen blir hos den.

## Orkestratorens tid og kontekst

Grensene i [arbeidsøkt-skillen](../arbeidsokt/SKILL.md#tid-og-kontekst) gjelder også
orkestratoren (#425), med overlevering i samleissuet etter
[«Avslutt og overlever»](merge.md#5-avslutt-og-overlever). Vurderingen over om lag
500 000 tokens gjelder resten av sporet: er resten større og konteksten mest avsluttede
PR-er, overleverer orkestratoren (åpne PR-er går videre med øktene som eier dem). Ved om
lag 550 000 tokens overleverer den uansett, og utsetter ikke overleveringen for å vente på
CI, et review eller oppdragsgiver.

## Faste referanser

- **Modell og innsats:** [modell.md](modell.md) (leses når en økt opprettes).
- **Spørsmål og vedtak:** [vedtaksskillen](../vedtak/SKILL.md) før en spørsmålsrunde,
  [kontroller.md](../vedtak/kontroller.md) før et spørsmål stilles, og
  [vedtaks-pr.md](../vedtak/vedtaks-pr.md) før en vedtaks-PR føres.
- **Mange spørsmål om samme tema:** [arkitekturskillen](../arkitektur/SKILL.md), før det
  neste spørsmålet stilles.
- **Milepæler og etiketter:** [GitHub-skillen](../github/SKILL.md). Unntak fra
  rekkefølgen i AF-06 står i hovedplanen, ikke i issuet.

## Oppgavetypene

Avgjør oppgavetypen før oppdraget skrives ([oppgavetyper.md](oppgavetyper.md)); den
bestemmer skillene og kontrollene, og oppdraget sier hvilken det er. Reglene står i
kilden tabellen viser til, ikke i tabellen (#1338). En PR som blander typene, følger den
strengeste.

## 1. Kartlegg før du fordeler

- Velg blant issuene som kan startes: dem uten en `venter`-etikett
  ([kommandoene i GitHub-skillen](../github/SKILL.md#kommandoene)).
- Les hvert issue og avgrens det: hva det endrer, hvilke filer det rører, og hva det
  venter på (B-ID, annet issue, rekkefølgen i
  [#1065](https://github.com/khjohns/endringsmeldinger/issues/1065) eller føringen
  AF-06 i hovedplanen).
- Må koden leses for å avgrense et issue, for eksempel hvilke kallere eller
  hendelsestyper som berøres, gjør en Explore-subagent det og leverer konklusjonen.
  Orkestratoren leser ikke kode eller differ selv.
- Er rekkefølgen i #1065 eller AF-06 til hinder, spør oppdragsgiver. Et godkjent
  avvik fra AF-06 får en datert merknad i hovedplanen i en egen liten PR. En endret
  rekkefølge føres i #1065.
- **Filoverlapp.** Issues som rører samme filer, tas etter hverandre i én økt eller i
  senere runder. Kontroller overlappen med
  `git fetch origin <branch> && git diff --name-only origin/main...origin/<branch>`,
  ikke med `gh api repos/khjohns/endringsmeldinger/pulls/<n>/files`, som sender patchene med.
- Feil som stopper appen, går foran opprydding.
- **Review-oppfølging i hver runde.** Når filene er fordelt, tas de åpne punktene i
  issuene med `review-oppfølging` i filene hver økt likevel endrer, med i bestillingen
  med issuenummer og punkt. Byggeøkta legger ikke til punkter selv. Punkter i filer
  runden ikke rører, venter, men ikke mer enn fire uker: eldre punkter legges fram for
  oppdragsgiver ved starten av runden, med en anbefaling for hvert om en egen
  ryddrunde eller avvisning med én linje i issuet. Regelen gjelder også i FK og F0b
  før #310.
- **Spørsmål før bygging.** For `kjerne/` kartlegger en subagent i orkestratoren
  først og samler domenespørsmålene etter [vedtaksskillen](../vedtak/SKILL.md), og byggeøkta starter
  med svarene i oppdraget. Utenfor kjernen kartlegger og spør økta selv når det er
  mange spørsmål, og bygger videre hvis svarene kommer mens konteksten er varm; ellers
  tar en ny økt over med svarene («Mens et spørsmål venter» i arbeidsøkt-skillen,
  #484).
- **Kjernen før visningen.** Manglene kontrollen i «Klar til bygging» i
  [`brukerforlop`](../brukerforlop/SKILL.md#klar-til-bygging) finner, går til en
  kjerneøkt før byggeøkta for visningen starter. Mens de bygges, tar Varden-økta et
  issue som ikke trenger dem.

**Størrelsen på runden.** Ingen fast grense på antall PR-er. Runden avgrenses av hvor
mange spørsmål og skjermbilder oppdragsgiver skal se på samtidig, av filoverlapp og av
at hver økt får arbeid som henger sammen (#425). Tekniske issues uten spørsmål kan den
ta mange av, så lenge filoverlappen tillater det, og de tekniske valgene tas mellom
orkestratoren og øktene, ikke av oppdragsgiver. Et valg som blir en kontrakt, en regel i domenekjernen eller
et lagret navn, venter på oppdragsgiver («Spørsmål» i arbeidsøkt-skillen).

Ber oppdragsgiver om en etikett («ta review-oppfølging»), velges runden etter [etikett-runde.md](etikett-runde.md), som leses da.

## 2. Fordel og skriv oppdragene

**Fordelingen.**

- Issues med samme filer og regler eller samme rotårsak går til samme økt. Urelaterte
  issues får hver sin økt.
- To issues i samme fil går aldri i to parallelle økter, og to parallelle spor rører
  aldri samme fil samtidig. En fil begge trenger, går til det ene sporet, og det andre
  venter.
- Et issue som krever kartlegging eller spørsmål til oppdragsgiver, starter i egen økt.
- **Én oppgave per økt.** Tre byggeøkter på rad gikk over 500 000 tokens 26.12, fordi
  oppdraget var for stort (#3498).
  - Kjør `forkontroll` før en byggeøkt som endrer kjernen, serveren eller mange tester. Er
    oppgaven for stor, deles den før økta starter.
  - En økt får ikke en liten oppgave i tillegg, som å rette et dokument først. Det er en
    egen økt.
  - Blir mange eksisterende tester røde, deles arbeidet i to økter: Den første skriver
    regelen og de nye testene. Den andre retter de eksisterende testene og registrene, og
    kjører reviewet.
  - De røde testene rettes av en subagent, som svarer med hver endret forventning og
    grunnen. Økta kontrollerer lista.
  - Oppdraget har filene, linjene og testene fra forkontrollen.
  - Bygges arbeidet i faser, gjelder «Stort arbeid bygges i faser» under for når de gamle
    testene og registrene rettes.
- **Flere PR-er i én økt.** En økt tar en ny oppgave bare når den er liten, bygger på det
  økta nettopp har lest, og økta har brukt under 300 000 tokens. Ellers starter en ny økt.
- **Størrelse per PR.** Ingen grense på antall linjer. Arbeidet deles i flere PR-er
  bare når delene kan merges hver for seg, for eksempel én per bestemmelse eller
  delområde. Henger delene sammen, tar samme økt dem etter hverandre.
- **Subagent eller økt.** Det som blir ferdig i samme tur, gjøres i økta eller av en
  subagent etter skillen [`subagenter`](../subagenter/SKILL.md). Arbeid som gir en PR,
  får egen økt.
- **Mekanisk arbeid.** En liten PR med dokumentasjon eller mekanisk arbeid leveres av
  en mekanisk arbeidsøkt på Haiku ([modell.md](modell.md)), som lar PR-en stå som utkast.
  `diffkontroll` kontrollerer diffen mot bestillingen før merge, og `/code-review`
  kjøres etter leveranseskillen, «Review og funn», før PR-en markeres klar.

**Stort arbeid bygges i faser** (oppdragsgiver 26.12 og 27.12, #3498 og #3554). Det gjelder
arbeid som endrer regler i flere spor eller lag, som alle stegene i målbildet for kjernen.

- **Fasen bygges på sin egen gren.** Bare det som bygges, får nye tester. De gamle testene får
  være røde.
- **Hele veien kjøres** modellrekkene (`motmodellen.test.ts`) og sammenligningen
  (`sammenligning.ts`). Testene for tilgang og sikkerhet kjøres når serveren endres.
- **Etter fasen kjøres alle de gamle testene, og hver rød test sorteres:**
  - Koden er feil: den rettes.
  - Et vedtak har fjernet regelen: testen slettes, med vedtaket.
  - Bare formen er ny: testen rettes, og forventningen er den samme.
  - Koden endres i et senere steg: testen rettes ikke. Den føres på en liste med steget.
- **Registrene, `LESBART`, startjournalene og feilinnføringene rettes én gang,** rett før
  grenen går til `main`. Går en fase ikke til `main`, venter de. En PR mot fasegrenen får ikke
  etiketten `feilinnfoering`.
- **`forkontroll` deler fasen etter regel,** og planen ligger i issuet før øktene starter.
  Regn med det dobbelte av anslaget den gir.

**Oppdraget** står i [oppdraget.md](oppdraget.md), som leses når oppdragene skrives.

## 3. Følg øktene

Hold tilstanden i issuene og PR-ene, ikke i samtalen. Spørsmål samles i én fil til
oppdragsgiver; skriv ellers kort og bare når noe krever handling, en PR er merget eller
runden avsluttes (en sjekk uten endring gir én linje eller ingenting; se «Meldinger og
tekst i økta» i [arbeidsøkt-skillen](../arbeidsokt/orkestrert.md#i-en-orkestrert-økt)).

**Meldinger.** Øktene melder fra når PR-en er klar. Send melding til en økt bare når den
må gjøre noe (bestilling, svar, funn, rebase eller endret filoverlapp) — ingen orientering
om andre økter. Samle alt til én økt i én melding og vent på svar før neste.
Endrer meldingen det økta holder på med, stoppes økta først med `interrupt_session`. Ellers
leser den ikke meldingen før den er ferdig (oppdragsgiver 27.12). Ingen nye
issues midt i en oppgave (et relatert issue kan gis når PR-en er klar eller venter på CI).
Skriv svar der de kan leses igjen (vedtak i registeret, arbeidsvalg i issuet) før de sendes.

**Sjekkene.**

- Mens noe venter, står sjekkene med `send_later` innen 55 minutter og under en time fra
  hverandre. Venter flere PR-er på CI, poller én bakgrunnskommando alle.
- I hver sjekk leser orkestratoren kontekst og kostnad med `get_session`
  ([miljø-skillen](../miljo/skyokta.md#orkestreringen-i-skyøkta)). Før en økt får mer
  arbeid, ser den etter `context_usage.after_boundary`, som viser at økta er komprimert.
  Under en lang tur er `used_tokens` ikke til å stole på; økta stopper selv ved grensen.
- **En økt over grensen.** Passerer en økt kontekstgrensen
  ([arbeidsøkt-skillen](../arbeidsokt/SKILL.md#tid-og-kontekst)) uten å stoppe, eller
  blir den komprimert, sender orkestratoren én samlet sjekkliste over det som gjenstår med
  kildene som skal leses på nytt. Gjenstår mer enn rettinger og CI, pusher den gamle økta
  det den har og avsluttes, og en ny økt overtar med en avgrenset bestilling. Er økta
  fortsatt over grensen ved neste sjekk, avbryter orkestratoren den med `interrupt_session`
  uten ny melding.

Gjennomgangen av hver PR står i [gjennomgang.md](gjennomgang.md), som leses når en PR er klar til gjennomgang.

