# Kontrollene før spørsmålene stilles

Del av [vedtaksskillen](SKILL.md). Leses før et spørsmål til oppdragsgiver stilles.


- **Se etter roten først.** Er dette det tredje spørsmålet om samme tema, eller trenger en
  regel et unntak til, vurderes modellen etter [arkitekturskillen](../arkitektur/SKILL.md) før
  spørsmålet stilles.
- **Finn ut hva som gjelder i dag, og vurder det som ett av alternativene** (oppdragsgiver
  25.12, #3462). Dagens vedtak kan være feil.
- **Spør hva partene gjør med dette i dag, før en ny regel foreslås.** Foretrekk fritekst, et
  nytt svar eller en ny sak framfor en ny regel (#3462).
- **Kontroller belegget før du spør.** Sitater fra vedtak og NS 8407 skal være
  ordrette og hele setninger, og de føres som `sitat` i registeret
  ([vakttestene](../../../docs/vedtaksregister/README.md#vakttestene)). NS 8407-teksten er opphavsrettsbeskyttet og ligger
  i det private repoet `khjohns/kontrakt`. Legg det til med `add_repo`, som kloner
  det til `../kontrakt`, der verktøyet leser det, eller sett `NS8407_TEKST` til fila. Ellers
  hoppes sitattestene over lokalt. Teksten legges aldri i dette repoet, i et issue eller i en PR
  (#424). Påstander om koden i
  spørsmålene kontrolleres av en subagent. En økt ser bare det den har lett
  etter.
- **Regn eller tegn før spørsmålet stilles** (oppdragsgiver 22.12, #2726). Det gjelder nye
  vedtak om beløp, kombinasjoner og gangen mellom partene, og samlevedtak som skrives om:
  - beløp og dager: en regnetabell, også med null, et negativt tall og uten beløp
  - flere vilkår som virker sammen: en beslutningstabell
  - gangen mellom partene: en enkel tegning, også når en part angrer

  Tabellen eller tegningen følger spørsmålet. Vedtaksteksten gjelder ved motstrid, og
  regneeksemplene blir tester.
- **Prøv hvert alternativ mot vedtakene i vedtaksfila, én gang, når spørsmålet
  stilles.** Det er skjønn og ingen vakttest ser det. En subagent gjør det, med
  kildene: strider alternativet mot et vedtak, og stemmer forholdet
  (presiserer, utvider, snevrer inn, endrer, opphever) med spørsmålet? Et
  alternativ som strider mot et vedtak, er enten feil eller et forslag om å
  oppheve vedtaket, og det skal stå i alternativet. Forholdet skrives i
  spørsmålet, så det følger svaret inn i registeret. Prøvingen er ikke slavisk:
  et vedtak kan være feil. Funnene deles i fire typer: indre feil i
  alternativet, motstrid der alternativet bør vike, motstrid der vedtaket bør
  vike (med forholdet som må stå i alternativet), og en arbeidsflyt som er
  riktig, men tungvint. En motstrid legges fram som et valg, og rettes ikke
  automatisk med den nærmeste regelen som finnes.
- **Prøv arbeidsflyten før vedtaksteksten skrives.** Når et spørsmål endrer hva
  en bruker gjør i appen, prøver en subagent retningen med tre til fem konkrete
  forløp, også forløp der brukeren angrer eller har gjort en feil. Utgangspunktet
  er hva brukeren skal få gjort, ikke vedtakene som finnes. Den spør: kommer
  brukeren i mål i appen, lønner det seg å svare uriktig på et kontrollspørsmål,
  utløser en opplysning en rettslig handling ingen mente å gjøre, kan en part
  utilsiktet tape en posisjon, og finnes det en blindvei? Tre grenser gjelder
  likevel: appen tolker ikke fritekst (KA-U16), appen avgjør ikke det kontrakten
  overlater til partene (MM-U12, opphevet av MM-U50), og en forenkling forklares med hva den koster
  den andre parten. Ren ordlyd og samsvar mellom vedtak trenger ikke denne
  prøvingen.
- **Lesere uten forkunnskap skal være ulike språkmodeller** (oppdragsgiver 25.12, #3462). Når
  en tekst, en skisse eller en brukerflyt prøves på flere lesere, kommer de fra ulike
  leverandører, for eksempel Claude, og Codex eller Gemini gjennom
  [verktøyøkta](../verktoyokt/SKILL.md). Flere lesere på samme modell teller som én.
  Den samme teksten leses derfor av én leser på hver modell. Ulike tekster kan fordeles på
  flere subagenter. En tekst leses bare på nytt av samme modell når den er endret.
  Resultatet sier hvilken modell som svarte hva. Er de uenige, undersøkes det. Er de enige,
  er det likevel ikke bevis for at en bruker forstår det.
- **Juridisk sparring.** Vil oppdragsgiver drøfte spørsmålene med en annen
  modell eller en rådgiver, lag en selvstendig prompt med bakgrunnen,
  prinsippene og spørsmålene, uten saksdata. Et svar fra sparringen gjelder
  først når oppdragsgiver slutter seg til det, og det prøves mot vedtakene som
  andre svar. Lagre svaret ordrett i en fil og la en subagent prøve det mot
  vedtakene og koden før spørsmålene stilles.
- **Den som stilte spørsmålet, retter det.** Finner kontrollen feil, sender
  orkestratoren funnene til økta som stilte spørsmålet. Orkestratoren skriver
  ikke spørsmålet om selv. Skriver orkestratoren likevel, går teksten gjennom
  samme kontroll. Er spørsmålet stilt av kartleggingssubagenten (punkt 1 i
  orkestreringsskillen), kjøres den på nytt med funnene.
