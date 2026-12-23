# Review, funn og klar PR

Andre del av [leveranseskillen](SKILL.md). Den leses når reviewet starter, og igjen før
PR-en meldes klar.

## Review og funn

**Uavhengig review før en PR meldes klar er `/code-review` på egen diff** (#484, #490), på
nivå `high` når diffen rører serverinngangene, tilgang, CSRF, lagring, journalen
eller migrasjonene, uansett språk, ellers `medium`. Får PR-en også review fra Codex eller
Gemini, eller er den bygget av Codex, kjøres `/code-review` på nivå `low`, også når diffen
rører sikkerheten. Security review kommer i tillegg etter kriteriene under (oppdragsgiver
28.11, «Low for alle», #1065). For en diff som bare rører
`docs/`, skillene og `CLAUDE.md`, avgjør orkestratoren, eller økta selv når den ikke er
orkestrert, om `/code-review` er verdt det, og begrunner valget i én linje i PR-en (#1338). Endrer diffen utledningen eller reglene i domenet, kommer i
tillegg en review av samspillet mellom reglene, i ny kontekst og med reglene og
bevis-sakene samlet, én gang per PR. Hvor reviewet og rettingene kjøres, står i
[arbeidsøkt-skillen, «Review i byggeøkta»](../arbeidsokt/SKILL.md#tid-og-kontekst).

**Security review kommer i tillegg til `/code-review`** når diffen gjør minst ett av
dette:

- endrer en tilgangsavgjørelse, også et predikat i `kjerne/` som serveren bruker til å
  avgjøre hvem som får utføre en handling, eller hva som skjer når et tilgangsoppslag
  feiler (fail-closed);
- legger til eller endrer en inngang uten sesjon, som innloggingen, tilbakekallet eller
  webhooken;
- endrer sesjonen, CSRF, tokenene eller hvordan en identitet avgjøres;
- endrer rettigheter, triggere eller prosedyrer i `koe_api`, `koe_drift` eller
  `koe_sikkerhet`;
- skriver nye felt til en logg eller rader i en tabell som ikke kan tømmes, eller endrer
  hvilke kall som kan utløse slik skriving, hvor ofte de kan skje eller hvor mye de kan
  skrive.

Den kjøres i ny kontekst, i en subagent som får diffen, sikkerhetsinvariantene i
`CLAUDE.md` og [`tilgang.md`](../../rules/tilgang.md), og ber om bare funn med et konkret
scenario. Har diffen en migrasjon, spør subagenten også katalogen i en egen base bygget fra
migrasjonene, ikke bare filene (oppdragsgiver 10.12, #2832). Funnene følger stoppregelen
under. En diff utenom kriteriene får ingen security review.

**Review med en annen modellfamilie** prøves for diffene med høyest risiko:
serverinngangene, tilgangen og reglene i kjernen. Det kommer i tillegg til `/code-review`,
etter [Gemini-skillen](../gemini/SKILL.md) eller [codex-skillen](../codex/SKILL.md), i en
orkestrert runde gjennom [verktøyøkta](../verktoyokt/SKILL.md), og utfallet føres i #2256.
Det er ikke et krav før gjennomgangen der har avgjort det.

**En PR bygget av en annen agent**, for eksempel Codex, får `/code-review`, og security
review etter kriteriene, i en Claude-økt med ny kontekst før den meldes klar. Byggeagenten
lar PR-en stå som utkast og oppgir issuet og vedtakene, akseptkravene, basen og head-SHA-en,
avhengighetene og rekkefølgen for flettingen, testkommandoene med resultatet på den
committen, og åpne funn og hva som gjenstår. Orkestratoren bestiller reviewet i en ny
Claude-økt. Unntaket i #1338 gjelder fortsatt.

**Samlet review.** Stablede PR-er reviewes mot stabelens felles base. Parallelle PR-er
reviewes samlet når endringene kan påvirke samme atferd etter flettingen, også på tvers av
filer. Hvert funn sier hvilken PR som skal rette det, og kontrollene kjøres på nytt etter en
rebase eller fletting. `/simplify` kjøres på PR-en som kriteriet gjelder, før reviewet.

`/simplify` kjøres når et kriterium i [orkestreringsskillen, «`/simplify`»](../orkestrering/simplify.md)
gjelder: orkestratoren bestiller den, eller økta avgjør selv når den ikke er orkestrert.
Den kjøres før `/code-review`, slik at reviewet ser den endelige koden.

**Endrer diffen visningen** (`.svelte`- eller CSS-filer i `src/`, synlig, eller
`src/routes/[prosjektId]/` eller `src/lib/kjernesak/`), følg [visning.md](visning.md) for
`/design-deslop`, `/design-review`, sammenligning mot bestillingen og kjøring av
`saksrute.ts`.

**Hva reviewet melder** (oppdragsgiver 23.12, #3339). Punktene følger med i bestillingen av
`/code-review`, `/simplify` og de andre reviewene. P0, P1 og funn om tapt tekst,
feil brev eller feil beløp meldes alltid, også utenfor diffen. Er det tvil mellom P2 og P3, er
funnet P2. Ellers meldes ikke, og får ingen rad i «Funn og utfall»:

- et funn om atferd uten stegene eller inndataene som gir tilstanden;
- ytelse uten måling;
- et funn som bare rammer data skrevet før PR-en, uansett prioritet. Slike data finnes ikke
  før den første reelle hendelsen er skrevet (B-17), og da faller punktet bort. En feil som
  også rammer det som skrives senere, meldes;
- P3 utenfor diffen. Et designpunkt som synes i en visning PR-en endrer, hører til diffen,
  også når stilen står i en felles komponent.

**Stoppregelen for funn.** Den gjelder alle funnene fra reviewene i dette avsnittet, også
forslagene fra `/simplify` som ikke gjennomføres. En modell som blir bedt om å finne feil,
finner alltid noe, så hvert funn får en prioritet før det får et utfall. Prioriteten
avgjøres av hva som faktisk kan skje med gyldig tilstand og inndata, ikke av hva som kan
tenkes (#1958).

| Prioritet | Når | Utfall |
| --- | --- | --- |
| **P0** | Gir feil resultat nå i vanlig bruk, eller bryter et vedtak, kontrakten eller en sikkerhetsinvariant i `CLAUDE.md` | Rettes i PR-en |
| **P1** | Gir feil i vanlig bruk når en endring som er planlagt i et issue eller et vedtak, kommer. Eller en funksjon, prosedyre eller modul PR-en skriver eller endrer, gir feil resultat for gyldig inndata etter sin egen kontrakt, også før kalleren er koblet på. Eller en regel eller verdi står to steder og kan gli fra hverandre: en domeneregel, en lagret verdi, en kontrakt eller konstant som deles mellom serveren, kjernen og visningen, eller visningen eller serveren som avgjør noe kjernen eier | Rettes i PR-en når det gjelder koden PR-en skriver eller endrer. Ellers føres det videre (under) |
| **P2** | Et konkret scenario utenfor vanlig bruk: et kanttilfelle, en sjelden inndata eller en feilsti, med inndata eller steg som kan beskrives | Prøves. Kan scenariet inntreffe med gyldig tilstand og inndata, og gir det feil resultat etter en kilde, blir det P1. Ellers P3. P2 er aldri det endelige nivået |
| **P3** | Alt annet: kode ingen kaller treffer, som PR-en ikke skriver eller endrer, stil, navn, docstringer, duplisering av kode i samme lag, små designpunkter, og testkode, verktøy, hooks og dokumentasjon som verken kan gjøre en test grønn for feil atferd i produktkoden eller skjule en feil der | Avvises med én linje. Duplisering PR-en selv innfører, rettes |

**Tapt tekst, feil brev og feil beløp** er minst P2 og prøves, uansett hvor lite funnet
virker. Kan det inntreffe med gyldig tilstand, trengs ingen egen kilde for at det er feil, og
«som før» er ingen grunn til å avvise det.

**Prøvingen.** Funnene med P0–P2 prøves én gang per review av agenten
[`funnprove`](../../agents/funnprove.md) i ny kontekst med funnene og diffen, uten
byggeøktas begrunnelse. Et funn med en test som feiler før rettingen, er alt prøvd (et P2
blir da P1). Har reviewet bare P3-funn, kjøres ikke prøvingen.

Et funn med P0 eller P1 rettes ikke i PR-en, når

- rettingen krever et vedtak, et designvalg eller et annet svar fra oppdragsgiver. Da
  stilles spørsmålet under «Åpne spørsmål» i PR-en, eller etter
  [vedtaksskillen](../vedtak/SKILL.md) når det gjelder domenet;
- rettingen hører til en inngang eller del som ikke finnes ennå, eller som bygges i et
  annet åpent issue. Da føres kravet som kommentar i det issuet, også når PR-en er «Del
  av» det issuet;
- funnet sto før PR-en, utenfor funksjonene PR-en skriver eller endrer. Da blir et P0 et
  eget issue ([GitHub-skillen](../github/SKILL.md#reglene)), og et P1 føres i ett
  oppfølgingsissue per PR, med etiketten `review-oppfølging` og en sjekkliste. Ett issue
  per funn lages ikke (#649).

Et P3 parkeres med raden i «Funn og utfall» og føres ikke i noe issue, unntatt når det er
meldt i to andre PR-er (under). Det kan rettes når rettingen er noen få linjer i PR-ens egen
kode. At fila eies av en annen økt, er ingen grunn til å avvise et funn.

Overleveringen og en omtale i PR-beskrivelsen er ikke noe utfall. Det som bare står
der, blir glemt. Tabellen «Funn og utfall» i PR-beskrivelsen har én rad per funn med
fila eller komponenten, prioriteten og utfallet: rettet med commit, lenke til kommentaren
eller oppfølgingsissuet, spørsmålet under «Åpne spørsmål», eller avvisningen med begrunnelsen.
Utfallet viser til issuet eller kommentaren der funnet følges opp, ikke til et issue eller
en PR som lukkes før denne PR-en merges, for da blir raden rød i funnkontrollen (#2661,
#2672). Et arbeidsvalg vises til med lenke til kommentaren, ikke med nummeret til en PR.
Et funn prøvingen satte ned, har begge prioritetene, for eksempel «P2 → P3». Finner flere
reviewer samme funn, får det én rad med alle kildene, så det ikke får to utfall. P3-forslagene
fra `/simplify` som ikke tas, står samlet i én rad med en kort grunn for hvert.

**Søk før du fører.** Søk i de åpne `review-oppfølging`-issuene først. Står punktet der
alt, skriver du en kommentar der i stedet for et nytt punkt. Oppfølgingsissuet får samme
milepæl som issuet PR-en hører til. En PR som løser punkter, skriver «Del av
#n». Orkestratoren krysser av punktene når PR-en er merget, og lukker issuet når alle er
krysset av. PR-ene krysser ikke av selv, og ingen skriver `Closes` for et oppfølgingsissue.

**Samme funn i en tredje PR vurderes ved roten** (oppdragsgiver 23.12, #3339). Før utfallene
settes, søker økta én gang etter alle funnene i radene fra om lag den siste måneden, med
komponenten eller et nøkkelord for hvert:

```bash
export ORD='valgfri|utkast.*overskriv|overskriv.*utkast'
for s in {1..7}; do gh api "repos/khjohns/endringsmeldinger/pulls?state=closed&sort=updated&direction=desc&per_page=100&page=$s" --jq '.[] | select(.merged_at) | .number as $n | .body // "" | split("\n")[] | select(startswith("|") and test("P[0-3]") and test(env.ORD; "i")) | "#\($n) \(.)"'; done
```

Samme funn er samme feil i samme komponent eller regel, ikke samme type feil. Står det i to
andre PR-er, finner økta årsaken og retter den i PR-en når det er noen få linjer. Ellers
fører den årsaken i et eget issue med de tre PR-ene, også for et P3, som da får utfallet
«Avvist her: årsaken er ført i #n». Orkestratoren, eller oppdragsgiver i en direkte økt,
avgjør når det bygges. Ligger årsaken i modellen, følges
[arkitekturskillen](../arkitektur/SKILL.md).

**Kontrollen av rettingene.** Reviewet kjøres én gang, og kontrollen av rettingene én gang.
Den gjelder bare rettingsdiffen og kjøres bare når et P0 eller P1 er rettet i `kjerne/`,
`server/` eller `src/`, på nivå `medium` for serverinngangene, tilgang, CSRF, lagring,
journalen og migrasjonene, ellers `low` (#484, #490, #1958). Derfra rettes et P0, og et P1
eller prøvd P2 i linjene rettingen selv skrev; et annet P1 føres videre, et annet P2 settes
til P3 («P2 → P3») uten prøving, og et P3 avvises. Er bare P3, tester og dokumentasjon
rettet, kjøres testene, og PR-en sier at kontrollen er utelatt.

## Før en PR meldes klar

Les «Review og funn» og denne delen på nytt, hele, når reviewet er gjort og før PR-en
markeres klar. Dette er den andre lesingen `CLAUDE.md` krever. Et utsnitt rundt
nivået for reviewet er ikke nok.

- Prøv akseptkriteriene mot forventninger fra et vedtak eller en annen uttrykkelig
  kilde, etter `.claude/rules/tester.md`. Der dagens atferd er en kjent feil, er
  likhet mellom gammel og ny kode ikke fasit. Utløser endringen feilinnføring:
  vis at de representative testene oppdager relevante feil. For kjernen er beviset
  CI-kjøringen med etiketten `feilinnfoering` på committen som merges. I en orkestrert
  runde følger orkestratoren den, og økta venter ikke på den
  ([arbeidsøkt-skillen](../arbeidsokt/pr-og-ci.md#pr-en-og-ci)). For serveren er beviset den målrettede
  lokale kjøringen; CI kjører bare `--ankre` der. Hva en skyøkt kjører lokalt, og
  hvordan, står i [miljø-skillen](../miljo/feilinnforinger.md#feilinnføringer).
- Ved endret domeneregel eller kontrakt: prøv de berørte inngangene, også vanlig
  innsending, batch og godkjenning der de bruker regelen. Ved endret
  hendelsesdata eller serialisering: prøv faktisk lagring og gjenlesing. Vurder
  historiske data og gamle og nye lesere og skrivere når kompatibiliteten
  berøres, med samme unntak (B-17). Oppgi begrensningene. En test i minnet
  beviser ikke lagringsstien.
- Kjør de relevante CI-sjekkene, også typesjekken av TS-koden utenfor `src/`
  (kommandoen står i [miljø-skillen](../miljo/SKILL.md)). Før hver push som rører
  `kjerne/`: `node kjerne/tester/feilinnfoering.ts --ankre`, så en endret linje
  ikke stopper feilinnføringene i CI før de har begynt (#430). Kjør også `npm run build` når
  frontendkode, frontendavhengigheter eller byggoppsettet endres. Andre berørte
  artefakter bygges med sine dokumenterte kommandoer. Dokumentendringer alene
  krever ikke applikasjonsbygg eller full testsuite.
- En PR som bygger frontend mot TS-kjernen, viser hvilke steg i
  brukerforløpet som er prøvd, og
  [dekningsoversikten](../../../docs/domenetabell/brukerforlop/dekning.md) er
  generert på nytt når forløpet er endret (#1065). En
  mangel som ikke løses i PR-en, får et issue.
- Fører PR-en et vedtak, følger den [vedtaks-PR-kravene](../vedtak/vedtaks-pr.md) og
  [vedtaksskillen](../vedtak/SKILL.md), inkludert `vedtaksregister.py --sjekk` og
  `pytest test_vedtaksregister` med klonen av `khjohns/kontrakt` på plass.
- Gjennomfør uavhengig review etter «Review og funn», med akseptkriteriene som
  grunnlag. Se særlig etter ny duplisering, om regelen ligger der den skal eies,
  og om utfasingen er planlagt. Funn om dette følger stoppregelen for funn, og hvert
  funn har et av utfallene der.
  Leveransen skal kunne forklares og etterprøves
  fra kode, tester og varige referanser uten den opprinnelige chatten. At
  agenter er enige, er ikke testbevis og erstatter ikke det menneskelige
  beslutningsansvaret.
- **Brukerforløpene følger feilene og vedtakene** (#1330). Avdekker en feil eller et
  nytt vedtak en brukerhistorie som mangler i
  [brukerforløpene](../../../docs/domenetabell/brukerforlop/README.md), utvides de i
  samme arbeid. Endres et forventet resultat i et forløp, får forløpet en linje i
  `endringer` med dato og vedtak eller issue.
- Svekk ikke assertions, og legg ikke til `skip`, `it.fails` eller nye lint-unntak for å
  få grønt. Nye reproduksjoner av kjente feil følger testreglene.
- Fyll ut [PR-malen](../../../.github/pull_request_template.md) med kjørt
  kommando, resultat og kontrollert commit eller diff. Skill egne kjøringer fra
  historiske resultater. Kontroller som ikke er gjennomført eller ikke var
  tilgjengelige, oppgis uttrykkelig. Mangler en påkrevd sjekk eller review, er
  PR-en fortsatt utkast. Restanser får issues etter [GitHub-skillen](../github/SKILL.md#reglene). Et issue gjør
  ikke et uoppfylt akseptkriterium oppfylt.

