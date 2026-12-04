---
name: leveranse
description: Leveranseprosedyren for implementering og refaktorering, med reglene for review og stoppregelen for funn. Brukes når en kodeoppgave starter, før akseptkriteriene skrives, og igjen før en PR meldes klar. Rene dokumentendringer bruker bare de relevante kontrollene.
---

# Leveranse og vedlikehold

Hovedplanen beskriver målarkitektur, føringer og leveransekrav; vedtakene står i
vedtaksfila, og arbeidsrekkefølgen i samleissuet for arbeidet. Denne
prosedyren bestemmer hvordan en avgrenset oppgave leveres. Den brukes to ganger:
før kode endres, og før en PR meldes klar.

## Når en endring regnes som vesentlig

To krav har hver sin utløser. Filområdet er et eksempel, ikke utløseren.

- **Feilinnføring** (se `.claude/rules/tester.md`) kreves når endringen gir en
  endret tilgangsavgjørelse, statusovergang, beregningsregel, serialisering
  eller transaksjonsgaranti. Typiske steder er tilgangslaget,
  serverinngangene, reglene og utledningen i kjernen, hendelsesmodellene og
  lagrene. En
  kommentarendring eller ren flytting der utfallet er det samme, utløser det ikke.
- **Beslutningsansvar** kreves når tiltenkt atferd, en tolkning av NS 8407 eller
  godtatt restrisiko endres. En omstrukturering som beholder atferden, utløser
  det ikke.

## Review og funn

**Uavhengig review før en PR meldes klar er `/code-review` på egen diff** (`CLAUDE.md`), på
nivå `high` når diffen rører serverinngangene, tilgang, CSRF, lagring, journalen
eller migrasjonene, uansett språk, ellers `medium`. Får PR-en også review fra Codex eller
Gemini, eller er den bygget av Codex, kjøres `/code-review` på nivå `low`, også når diffen
rører sikkerheten. Security review kommer i tillegg som før (oppdragsgiver 28.11, «Low for
alle», #1065). For en diff som bare rører
`docs/`, skillene og `CLAUDE.md`, avgjør orkestratoren om `/code-review` er verdt
det, og begrunner valget i én linje i PR-en (#1338). Endrer diffen utledningen eller reglene i domenet, kommer i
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
scenario. Funnene følger stoppregelen under. En diff utenom kriteriene får ingen security
review. Grunnlaget er reviewet av #2243–#2245, der security review fant ett funn (DoS)
som `/code-review` også fant, og bekreftet at de andre lagene holdt.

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
**Endrer diffen visningen** (`.svelte`- eller CSS-filer i `src/`, synlig), rydder
byggeøkta egen diff med kommandoen `/design-deslop` og lar PR-en stå som utkast.
Etter `/design-deslop` legger byggeøkta skjermbildene i PR-en. Oppdragsgiver ser over dem
bare når PR-en innfører et mønster som verken står i
[systemfila](../../../.interface-design/system.md) eller i en prototype i
`docs/design/prototyper/`, eller når avvikstabellen har en bevisst endring
(oppdragsgiver 24.11). Da ber byggeøkta om det og venter med `/design-review` til
oppdragsgiver har sagt fra. Mens den venter, arbeider den videre etter «Arbeid mens CI
går» i arbeidsøkt-skillen. Kommer svaret ikke innen en time, følger den «Hold
hurtigbufferen varm». I de andre PR-ene kjører den `/design-review` med en gang, og i en
orkestrert runde ser orkestratoren over skjermbildene og sender dem til oppdragsgiver når
noe er tvilsomt. `/design-review` kjøres i en subagent i ny kontekst, før `/code-review`,
og byggeøkta retter funnene selv. Alvorligheten settes av
`/design-review`; hva som rettes i PR-en, følger stoppregelen for funn under (#1080, #1492).
Reviewet går i runder, etter steg 1–4 i
[«Gjennomgang i runder» i `brukerforlop`](../brukerforlop/SKILL.md#gjennomgang-i-runder).
Endrer en retting visningen etter at oppdragsgiver har sett skjermbildene, sier
PR-beskrivelsen hva som ble endret i visningen, i et eget punkt.

En diff i `src/routes/[prosjektId]/` eller `src/lib/kjernesak/` krever også at den
ekte saksruta kjøres med `saksrute.ts` før PR-en meldes klar, og skjermbildene legges
i PR-en fra grenen `skjermbilder`, slik
[mockup-nettleser](../mockup-nettleser/SKILL.md#skjermbildene-i-pr-en) sier (#1222). Når ingen
brukerforløp når tilstanden endringen gjelder, kjøres den med en testsak (`--testsak`), og
PR-en sier «prøvd med testsaken X». Når en testsak og når et forløp brukes, står i
[mockup-nettleser](../mockup-nettleser/SKILL.md#den-ekte-saksruta) (#2349).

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
| **P3** | Alt annet: kode ingen kaller treffer, som PR-en ikke skriver eller endrer, stil, navn, docstringer, ytelse uten måling, duplisering av kode i samme lag, små designpunkter, og testkode, verktøy, hooks og dokumentasjon som verken kan gjøre en test grønn for feil atferd i produktkoden eller skjule en feil der | Avvises med én linje. Duplisering PR-en selv innfører, rettes |

**Prøvingen.** Funnene med P0–P2 prøves av agenten `funnprove` i ny kontekst før de
rettes, én gang per review. Den får funnene med prioriteten og diffen, ikke byggeøktas
begrunnelse, og forsøker å avkrefte hvert funn. Et P0 holder når agenten finner inndata
eller et steg i vanlig bruk som gir feilen, og en kilde for at resultatet er feil. Et P1
eller P2 holder når scenariet kan inntreffe med gyldig tilstand og inndata, og en kilde
viser at resultatet blir feil. Da blir et P2 et P1. Ellers settes funnet ned. Et brudd på et
vedtak, kontrakten eller en sikkerhetsinvariant settes ikke ned fordi scenariet er
sjeldent. Et funn med en test som feiler før rettingen, er alt prøvd, og et P2 blir da
P1. Har reviewet bare P3-funn, kjøres ikke prøvingen.

Et funn med P0 eller P1 rettes ikke i PR-en, når

- rettingen krever et vedtak, et designvalg eller et annet svar fra oppdragsgiver. Da
  stilles spørsmålet under «Åpne spørsmål» i PR-en, eller etter
  [vedtaksskillen](../vedtak/SKILL.md) når det gjelder domenet;
- rettingen hører til en inngang eller del som ikke finnes ennå, eller som bygges i et
  annet åpent issue. Da føres kravet som kommentar i det issuet, også når PR-en er «Del
  av» det issuet;
- funnet sto før PR-en, utenfor funksjonene PR-en skriver eller endrer. Da blir et P0 et
  eget issue (`CLAUDE.md`, «Hvor hva står»), og et P1 føres i ett
  oppfølgingsissue per PR, med etiketten `review-oppfølging` og en sjekkliste. Ett issue
  per funn lages ikke (#649).

Et P3 parkeres med raden i «Funn og utfall» og føres ikke i noe issue. Det kan rettes
når rettingen er noen få linjer i PR-ens egen kode. At fila eies av en annen økt, er
ingen grunn til å avvise et funn.

Overleveringen og en omtale i PR-beskrivelsen er ikke noe utfall. Det som bare står
der, blir glemt. Tabellen «Funn og utfall» i PR-beskrivelsen har én rad per funn med
prioriteten og utfallet: rettet med commit, lenke til kommentaren eller
oppfølgingsissuet, spørsmålet under «Åpne spørsmål», eller avvisningen med begrunnelsen.
Utfallet viser til issuet eller kommentaren der funnet følges opp, ikke til et issue eller
en PR som lukkes før denne PR-en merges, for da blir raden rød i funnkontrollen (#2661,
#2672). Et arbeidsvalg vises til med lenke til kommentaren, ikke med nummeret til en PR.
Et funn prøvingen satte ned, har begge prioritetene, for eksempel «P2 → P3». Finner flere
reviewer samme funn, får det én rad med alle kildene, så det ikke får to utfall.

Reviewet kjøres én gang, og kontrollen av rettingene én gang. Fra kontrollen av
rettingene rettes et P0, og et P1 eller prøvd P2 i linjene rettingen selv skrev. Et annet
P1 føres videre, et annet P2 settes til P3 («P2 → P3») uten prøving, og et P3 avvises.

**Søk før du fører.** Søk i de åpne `review-oppfølging`-issuene først. Står punktet der
alt, skriver du en kommentar der i stedet for et nytt punkt.

Oppfølgingsissuet får samme milepæl
eller sporetikett som PR-en det kommer fra. En PR som løser punkter, skriver
«Del av #n». Orkestratoren krysser av punktene når PR-en er merget, og lukker
issuet når alle er krysset av. PR-ene krysser ikke av selv, og ingen skriver
`Closes` for et oppfølgingsissue.

Kontrollen av rettingene gjelder bare rettingsdiffen, og kjøres bare når et P0 eller P1
er rettet i `kjerne/`, `server/` eller `src/`. Den kjøres på nivå `medium` når rettingene
rører serverinngangene, tilgang, CSRF, lagring, journalen eller migrasjonene, ellers på
`low`, som gir bare funnene modellen er mest sikker på (#484, #490, #1958). Er bare P3,
tester og dokumentasjon rettet, kjøres testene, og PR-en sier at kontrollen er utelatt.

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
  ([arbeidsøkt-skillen](../arbeidsokt/SKILL.md#pr-en-og-ci)). For serveren er beviset den målrettede
  lokale kjøringen; CI kjører bare `--ankre` der. Hva en skyøkt kjører lokalt, og
  hvordan, står i [miljø-skillen](../miljo/SKILL.md#feilinnføringer).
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
- Fører PR-en et vedtak, er det en ny post i
  [vedtaksregisteret](../../../docs/vedtaksregister/README.md), og raden i
  vedtaksfila er skrevet av `docs/verktoy/vedtaksregister.py`, ikke for hånd. CI har ikke
  NS 8407-teksten. Kjør derfor `python docs/verktoy/vedtaksregister.py --sjekk`
  og `pytest test_vedtaksregister` fra `verktoy/tester/` med klonen av
  `khjohns/kontrakt` på plass ([kildene](../../../docs/vedtaksregister/README.md#vakttestene)),
  og før resultatet i PR-en. Meldingen «Sitatene fra NS 8407 er hoppet over»
  betyr at kontrollen ikke er kjørt.
  [Vakttestene](../../../docs/vedtaksregister/README.md#vakttestene) erstatter
  kontrollrundene av vedtaksteksten. Det som krever skjønn, og kontrollen av
  `folge` og merknadene mot svarene, står i
  [vedtaksskillen](../vedtak/SKILL.md).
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
  PR-en fortsatt utkast. Restanser får issues etter `CLAUDE.md`, «Hvor hva står». Et issue gjør
  ikke et uoppfylt akseptkriterium oppfylt.

## Før kode endres

- Les oppgaven, berørte vedtak i vedtaksfila og aktuelle regler i `.claude/rules/`.
  Bygger oppgaven på en uflettet PR: les den ved en bestemt commit, og oppgi
  avhengigheten i oppgaven eller PR-en. Skill vedtatt retning fra implementert
  atferd. En eldre PR-beskrivelse veier ikke tyngre enn et nyere vedtak.
- Les `.claude/rules/tester.md` **før** akseptkriteriene skrives, også om ingen
  testfil er åpnet ennå. Regelen lastes ellers først når en testfil åpnes.
- Viser issuet til en bestilling fra designsløyfa, er bestillingen akseptkriteriene, og
  et avvik fra den vises som uferdig arbeid eller et nytt valg
  ([brukerforlop](../brukerforlop/SKILL.md#overgangen-til-bygging)).
- Skriv konkrete akseptkriterier i det eksisterende issuet. En liten oppgave uten
  issue får dem i arbeidsplanen, og de tas med i PR-beskrivelsen. Hvert kriterium
  beskriver input eller forløp, forventet resultat eller avvisning, kilden til
  forventningen og testlaget som skal bevise det. «Tester grønne» er ikke nok
  som akseptkriterium.
- Avgjør hvor den berørte domeneregelen eller kontrakten skal eies, og kartlegg
  kallerne og inngangene som berøres. Skriv hva som skal fjernes og hva som må
  bestå. Skal atferden være uendret, skriv hvilke observerbare resultater som
  skal bevares. Ved begrepsendring: følg språkregelen i `CLAUDE.md`. Les
  `.claude/rules/dokumentasjon.md` for å avgjøre hva som trenger varig
  dokumentasjon.
- Bygger oppgaven frontend mot TS-kjernen, er brukerforløpet for flyten
  utgangspunktet, ikke den gamle frontenden (#1065).
  Skriv i akseptkriteriene hvilket forløp og hvilke steg oppgaven bærer. Finnes
  det ikke noe forløp for flyten, skriver du hva brukeren skal kunne gjøre, med
  vedtaket eller issuet som grunn. Reglene hentes fra kjernen og prøves mot
  vedtakene og bevis-sakene, ikke mot den gamle koden.
- Bygger oppgaven en ny handling eller betegnelse, finnes raden i
  [handlingsregisteret](../../../docs/datamodell/handlinger.toml) før koden endres, og en
  handling utover grunnsettet har vedtaket [OV-U97](../../../docs/plans/vedtak.md#ov-u97)
  krever. Mangler raden eller vedtaket, stanser byggingen av den delen.
- Endrer oppgaven visningen, følg [interface-design-skillen](../interface-design/SKILL.md) og
  [systemfila](../../../.interface-design/system.md). Ryddingen og reviewet av visningen
  står i «Review og funn» over.
- Avklar bare uavklart tiltenkt atferd med oppdragsgiver. Tekniske valg innenfor
  oppgaven avgjør du selv. En uløst domenebeslutning blokkerer bare den
  implementeringen den gjelder.
- Utløser endringen beslutningsansvar: oppgi GitHub-brukeren eller den entydig
  ansvarlige rollen som kan godkjenne tiltenkt atferd og godta restrisikoen, i
  oppgaven eller PR-en. Det er et menneskelig ansvar. Modulens tekniske eier eller
  agentrevieweren kan ikke bære det. Gjeldende vedtak og fullmakter gjelder, og
  arbeid som allerede er autorisert, trenger ingen ny godkjenning.

## Under implementering

- Én sammenhengende endring per PR. Skill atferdsendring fra mekanisk flytting
  der det gjør reviewet lettere å etterprøve. Ingen uvedkommende opprydding.
- Legg regelen der den er avtalt å eies, og bare der: én regel har ett hjem i koden,
  ikke en kopi eller en annen form i et annet lag. Ingen ny juridisk slutning i visning,
  brevtekst eller adapter. Felles kode erstatter ikke servervalidering eller
  tilgangskontroll. Nye pakker og abstraksjoner krever et konkret behov i
  oppgaven, ikke hypotetiske framtidige brukere.
- Når en modulgrense etableres eller endres: håndhev de forbudte avhengighetene
  med lint eller en arkitekturtest i CI. Vis at minst ett representativt forbudt
  importforsøk gir feil, og fjern forsøket etterpå. En tekstvakt som bare
  kjenner igjen én stavemåte, er ikke nok. Må kontrollen utsettes, får den et
  issue og omtales som uprøvd, ikke som håndhevet.
- En migrering har én autoritativ skrivesti per kommando. Fjern erstattet kode,
  utdaterte tester og konfigurasjon når de ikke trengs lenger, men behold
  domenebevis og nødvendig bakoverkompatibilitet med historikken (unntaket står i B-17). Midlertidig
  dobbeltkode eller adapter får et koblet issue med ansvarlig, berørte filer og et
  observerbart fjerningskriterium. «Ryddes senere» holder ikke.
- Oppheves, endres eller snevres et vedtak inn, fjernes koden som bare fantes for
  den gamle regelen: grenen, feilkoden, meldingen, hjelpefunksjonen, feltet i
  `LESBART`, testene og bevis-sakene som bare beviser den, og radene i
  domenetabellen. Bevisene for det som fortsatt gjelder, beholdes. Vakten for
  vedtakshenvisninger finner bare en ID til et opphevet vedtak, ikke kode uten ID
  og ikke et vedtak som er endret. Søk derfor etter atferden, koden og tekstene,
  og skriv i PR-en hvilke søk du gjorde og hva som ble fjernet. Synlig tekst og
  rester utenfor oppdraget føres i issuet som eier dem.

- Data uten type leses gjennom én typet tilgang, ikke med en typekonvertering hos hver
  kaller. En type eller en union utledes av én kilde, ikke skrevet på nytt ved siden av.

## Refaktorering

Gjelder når kode flyttes eller deles uten at atferden skal endres (#1695).

- Ren flytting i egen PR, adskilt fra ny logikk. Delingen gjøres først, så diffen for den
  nye logikken bare viser logikken.
- Del flyttingen i commits som er grønne hver for seg, med de samme sjekkene som for
  PR-en. En typeendring eller annen omskriving kommer i en egen commit etter flyttingen,
  eller i en egen PR når den er mer enn en typeendring.
- Bevis uendret atferd: testene er grønne uten endrede forventninger, og de
  representative feilinnføringene for koden som er flyttet, oppdager fortsatt feilen.
  Snapshots og genererte filer som endres, endres bare der versjonen står.
- Oppdater importene hos kallerne i stedet for å eksportere på nytt fra den gamle
  modulen. Gir delingen en sirkel i importene, flyttes funksjonen til den eneste
  kalleren, eller blir der den brukes.
- En funksjon med mange grener deles etter art (sporet, kommandotypen) bak samme
  signatur. Rekkefølgen på kontroller som kan kaste, beholdes, fordi feltet i feilen kan
  være synlig for brukeren.
- Skriv i PR-en hvor hver flyttet funksjon står nå, og avvikene fra planen i issuet.

## Vedlikeholds- og driftsverktøy

- Et nytt eller vesentlig endret verktøy har et konkret formål, en ansvarlig for
  vedlikeholdet, dokumenterte avhengigheter, kjørekommando, forventet resultat og
  egnet verifikasjon. Bruk den eksisterende oppskriften eller verktøyets
  hjelpetekst. Det trengs ingen egen rapport.
- Kontroller som kan gjentas, kjører i CI med både et gyldig tilfelle og et
  representativt avvik. Et verktøy mot ekstern drift trenger ikke kjøres mot det
  levende systemet i CI. Prøv kontrollogikken isolert, og skriv hva bare en
  autorisert driftskjøring kan bevise.
- Et engangsverktøy fjernes når oppgaven er avsluttet, eller merkes som historisk
  bevis med formål og hva det ble kontrollert mot. Migrasjoner som er tatt i
  bruk, og nødvendige gjenopprettingsverktøy beholdes. Et eksisterende skript
  vurderes etter bruk og verifikasjon, ikke etter alder. Kontroller behov og
  konsumenter før sletting. Et verktøy for død kode gir kandidater, ikke bevis
  for at noe kan slettes.
