# PR-en og CI i arbeidsøkta

Del av [arbeidsøkt-skillen](SKILL.md). Den leses når økta åpner PR-en.

## PR-en og CI

- **Utkast.** Byggeøkta åpner PR-en som utkast og markerer den klar
  (`ready_for_review`) når reviewet er gjort og de lokale sjekkene er grønne. CI og
  regelversjonsvakten kjører ikke på utkast (#390). CI kjører heller ikke ved push til `main`,
  men regelversjonsvakten gjør det, mot tuppen før pushen.
  Feilinnføringene kjører også på et utkast når etiketten `feilinnfoering` er satt, og
  et nytt push avbryter kjøringen som pågår. Rører PR-en kjernen, og går den ikke mot en
  fasegren ([orkestreringsskillen, punkt 2](../orkestrering/SKILL.md#2-fordel-og-skriv-oppdragene)),
  setter økta etiketten
  ved første push, så feilinnføringene (om lag 10 minutter i CI) går mens økta kjører
  reviewet og retter. Kjøringen på siste commit er beviset. Starter et push ikke en ny
  kjøring (#2067), tar økta etiketten av og setter den på igjen etter pushen, og
  kontrollerer `head_sha` på kjøringen; en kjøring på en eldre commit er ikke beviset.
  Hva økta kjører lokalt av
  feilinnføringene, står i [miljø-skillen](../miljo/feilinnforinger.md#feilinnføringer).
  Før PR-en markeres klar, kjører økta `python3 docs/verktoy/funnkontroll.py --tekst <fil med beskrivelsen> --uten-oppslag --uten-git` på PR-beskrivelsen, fordi en rød funnkontroll stopper merge-køen (#1065, 03.12: #2622 og #2617). En kort SHA av bare sifre skrives i backticks (#2833).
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
  [leveranseskillen, «Review og funn»](../leveranse/klar.md#review-og-funn). Hver PR har
  sin egen kjøring som bevis, og kjøringene går samtidig.
- **Ikke abonner på PR-en** (`subscribe_pr_activity`), med mindre oppdragsgiver ber om
  det. Hver hendelse vekker økta og leser hele konteksten på nytt, også en grønn
  kjøring, egne pusher og mergen. Etter hver push venter økta på CI med én
  bakgrunnskommando som poller sjekkene på committen. Den retter det som er rødt, og
  melder fra når alt er grønt. I en orkestrert runde sier orkestratoren fra om review
  og rød CI etter en oppdatering mot `main`, fordi det er orkestratoren som oppdaterer.
