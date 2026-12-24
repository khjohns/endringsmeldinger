# Modellen for hele saken

24.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462)). Forsøk, ikke vedtak. Fila skal kunne leses alene. Koden er [`entydig/saken.ts`](entydig/saken.ts), 149 linjer, med de samme navnene. [Vedtaksteksten](vedtaket.md) er utkast 9 og er ikke rettet. Setningene som må endres, står [nederst](#setningene-i-vedtaket-som-må-endres).

Hver påstand er merket **bevist**, **kjørt** eller **antatt**.

## Kort

En sak er en mengde utsagn med avsender og dato. Det er tre slag:

1. **Totalentreprenøren legger fram** en påberopelse eller et krav, i versjoner, eller trekker en versjon.
2. **Byggherren svarer** på ett spørsmål.
3. **Totalentreprenøren godtar** ett bestemt svar.

Endringsordren er et fjerde utsagn som står når den er gitt. Alt annet regnes ut. Bare én regel knytter forholdet til kravene:

> **Når totalentreprenøren trekker påberopelsen eller godtar avslaget på forholdet, er alt de har krevd til da, frafalt.** Et krav de sender senere, står. Etter et godtatt avslag kan de også godta et beløp byggherren svarer, og da står den kravposten igjen.

Ingen definisjon leser rekkefølgen av brevene, heller ikke innenfor samme dag.

## Definisjonene

**Mengden S.** Et utsagn har en avsender, en dag og et innhold. Et utsagn teller når det kommer fra den parten det hører til, og det det viser til, var sagt samme dag eller før.

**Spørsmålene.** Hvert svar og hver godtakelse gjelder ett av dem:

| Spørsmålet | Nøkkelen | Svaret |
| --- | --- | --- |
| Gir forholdet rett til noe? | påberopelsen | ja, nei eller «frafaller pålegget» |
| Kom varselet i tide? | varselet og kravposten | ja, eller nei (en *innsigelse*) |
| Hvordan skal kravposten gjøres opp når nøyaktig varslene F kom for sent? | versjonen av kravet, kravposten og F | en fast sum, dager, enhetspriser, justerte enhetspriser eller regningsarbeid. Eller «gi oss et tilbud», som ikke er et oppgjør og ikke kan godtas (OV-U115 punkt 5a og 25) |

Er F tom, er spørsmålet hva oppgjøret er når alle varslene kom i tide. *Beløpet* i resten av teksten er oppgjøret når det er en fast sum eller dager. Sier byggherren noe om et varsel uten å nevne en kravpost, gjelder det alle som bygger på varselet, også nye.

**For ett spørsmål q:**

| Navn | Definisjon |
| --- | --- |
| **nå(q)** | Det byggherren sa om q den siste dagen de svarte. Er det to ulike ting, er q *ikke avklart*, og begge vises |
| **står ved(x)** | Byggherren har ikke sagt noe annet om q enn svaret x, fra og med dagen x ble gitt |
| **godtatt(q)** | Totalentreprenøren har godtatt et svar x på q, x var gitt samme dag eller før, og byggherren står ved x |
| **enig(q)** | nå(q), når det er det som er krevd, eller når q er godtatt. Ellers ingen |

**For en kravpost p i versjonen som gjelder:**

| Navn | Definisjon |
| --- | --- |
| **V(p)** | Varslene kravet sier at p bygger på. Er ingen av dem etter bestemmelsen som krever varsel, er kravet selv også et varsel. For dager er kravet dessuten alltid et varsel etter 33.6.1 |
| **G(p)** | Varslene i V(p) som byggherren nå har en innsigelse mot. Etter 34.4 er det en merknad og ikke en innsigelse |
| **åpen** | En innsigelse i G(p) er åpen til den er godtatt |
| **tapt(p)** | Alle varslene i V(p) etter én og samme bestemmelse som gir tap, er i G(p) |
| **avklart(p)** | Ingen når en innsigelse i G(p) er åpen eller ikke avklart. Ellers 0 når p er tapt, og enig(oppgjøret når nøyaktig G(p) kom for sent) når den ikke er det |

Summen er de avklarte faste summene lagt sammen. Kravposter som er avklart uten et beløp, står for seg, og anslaget er bare en opplysning. Hver kravpost avgjøres før summen.

**For forholdet og kravene:**

| Navn | Definisjon |
| --- | --- |
| **gitt opp på dag d** | Totalentreprenøren trakk påberopelsen dag d, eller godtok dag d det siste avslaget, og byggherren sto da ved det |
| **kravet i et spor** | Den siste versjonen, når den ikke er trukket, med kravpostene som ikke er frafalt. To versjoner fra samme dag: ikke avklart hvilken |
| **frafalt** | Forholdet er gitt opp samme dag som, eller etter, det siste totalentreprenøren sa om kravposten. De har sagt noe når de sendte kravet. Etter et godtatt avslag har de også sagt noe når de godtok et svar på oppgjøret |
| **forholdet** | *Trukket*, når det siste var et trekk. *Enige om avslaget*, når det siste var en godtakelse av et avslag byggherren fortsatt står ved. Ellers det byggherren nå sier, eller *venter på svar* |
| **åpen sak** | Et krav står, eller forholdet er verken trukket eller et avslag partene er enige om (OV-U147) |

*Samme dag:* Sier brevet at forholdet påberopes *på nytt*, regnes det som sendt etter et trekk eller en godtakelse fra samme dag.

**Løsningen spør** om varselet når svaret mangler eller ikke er avklart, og når totalentreprenøren etter svaret har latt kravposten bygge på et nytt varsel, rettet datoen eller påberopt forholdet på nytt.

## Det som er enklere enn før

- Rekkefølgene L(S) er borte. Før ble alle mulige rekkefølger av samme dag prøvd, og svaret var det de var enige om.
- «Beløpet hvis varselet kom i tide» og «hvis det kom for sent» er ett spørsmål med en forutsetning.
- Å godta et beløp, en innsigelse og et avslag er den samme definisjonen.
- «Svar etter kravet, godtakelse sist» trengs ikke som en regel for samme dag. Det følger av hva utsagnene viser til.

**Kjørt:** Den gir et annet svar enn den gamle modellen i 3 637 av 310 256 forløp med opptil fire brev. Alle hører til fire grupper, og alle er endringer vi vil ha:

- To ulike beløp samme dag hindrer ikke lenger at kravposten er avklart, når beløpet ikke er det som teller.
- Har byggherren sagt to ulike ting samme dag, godtar totalentreprenøren ikke noe ved å godta det.
- Et trekk samme dag som et krav: Den gamle modellen svarte at det ikke var avklart hvilket krav som gjaldt. Nå faller kravet bort (SL-08 sier det samme om godtakelsen). Trekkes én av to versjoner fra samme dag, står den andre.
- En ny påberopelse samme dag som godtakelsen regnes som sendt etterpå.

## Hypotesen

Hypotesen var at de tre slagene er nok, og at «falt bort» bare er et ord for hva svarene er akkurat nå. Et krav skulle ikke telle så lenge partene er enige om avslaget, eller når påberopelsen det viser til, ikke er den siste (**C**).

- **De tre slagene er nok** for forholdet, varslene, kravene, trekk, ny påberopelse og lukking (kjørt på fasiten).
- **«Akkurat nå» holder ikke.** Godtakelsen av avslaget er to ting: en enighet om forholdet, som gjelder så lenge byggherren står ved avslaget, og et avkall på kravene, som virker fra dagen den ble sendt. HF-U35 punkt 1 sier det siste, og OV-U146 punkt 2 bygger på begge.

**Kjørt**, med [fasiten](entydig/fasit.ts) committet før modellen (`a373442`, og rad 30–37 i `c758d02`). 38 forløp, der seks ikke er vedtatt. Rad 38 kom til da prøven fant det forløpet:

| Regel | Kravene når avslaget godtas | Avvik fra vedtakene |
| --- | --- | --- |
| **A** | Frafalt, men et senere svar på kravposten holder den i live | Ingen utenom rad 3, 4 og 31 |
| **B** (modellen) | Frafalt til totalentreprenøren selv sier noe om dem | Ingen utenom rad 3, 4 og 31 |
| **C** uten påberopelsen kravet viser til | Teller ikke så lenge partene er enige om avslaget | 2, 5, 8, 12, 13, 19 og 23 |
| **C** slik den ble bestilt | Som over, og bare når påberopelsen er den siste | 2, 5, 13, 16, 17, 18, 19 og 23 |
| **D** | Å godta avslaget er det samme som å trekke påberopelsen | 2, 3, 13, 19, 21, 23 og 31 |

I rad 3, 4 og 31 gir vedtakene selv to svar, etter når e-posten legges til. Ingen regel som ikke leser rekkefølgen, kan oppfylle begge.

De sterkeste moteksemplene mot C:

| Rad | Forløp | C | Vedtaket |
| --- | --- | --- | --- |
| 5 | Avslaget godtas i en e-post 20.2. Totalentreprenøren krever 300 000 kr 1.3. E-posten legges til 5.3 | Kravet teller ikke, og ingen får beskjed om å svare | Det står og venter på svar (SL-03, SL-27) |
| 17 | Kravet er på 100 000 kr, og byggherren har sagt 60 000 kr. Påberopelsen utfylles | Kravet og svaret faller ut (som bestilt) | Begge står (GR-U40 punkt 5, GR-U34 punkt 14) |
| 16 | Avslaget kommer, påberopelsen utfylles, og så godtas avslaget | Saken er åpen (som bestilt) | Avsluttet (KA-U92) |
| 13 | Partene er enige om 200 000 kr hvis forholdet gir rett. Avslaget godtas. Byggherren sier ja til forholdet | 200 000 kr er avklart uten at noen har sagt noe om beløpet | Kravet må sendes på nytt (OV-U146 punkt 2) |

## A, B og C mot hverandre

Eksemplet i OV-U146: Kravet på 300 000 kr 1.2, avslaget 10.2 og godtakelsen 20.2.

| Byggherren svarer 1.3 | A | B | C |
| --- | --- | --- | --- |
| Ja til forholdet og 250 000 kr | Kravet på 300 000 kr står | Frafalt. Totalentreprenøren kan godta 250 000 kr, eller kreve 300 000 kr på nytt | Kravet står |
| Ja til forholdet og hele kravet | Avklart, 300 000 kr | Avklart når totalentreprenøren godtar | Avklart, 300 000 kr |
| Bare ja til forholdet | Må sendes på nytt | Må sendes på nytt | Kravet står |
| Fortsatt nei, og 200 000 kr som før | Kravet på 300 000 kr står igjen | Fortsatt frafalt | Fortsatt frafalt |
| **Egenskaper som brytes**, av elleve (kjørt, 32 733 forløp) | 2 | **0** | 3 |

**B er den eneste mulige regelen** når disse fire kravene skal gjelde etter et godtatt avslag (bevist, bevis 6):

1. Rett etter godtakelsen står ingen kravposter (OV-U144 punkt 2).
2. En kravpost kommer ikke tilbake uten et senere brev fra totalentreprenøren om den.
3. En kravpost totalentreprenøren har krevd, eller godtatt et svar på, etter den siste godtakelsen, står til den trekkes eller erstattes.
4. Rekkefølgen brevene legges til i, betyr ikke noe.

A og C bryter krav 2, og C bryter også krav 3.

**Det sterkeste mot C, utenom vedtakene:** Et fristkrav på 20 dager som er 100 dager gammelt, venter plutselig på svar fordi byggherren sa ja til forholdet. Byggherren har ikke fått noe nytt krav, og må etter punkt 33.7 svare i tide for å beholde innvendingene sine. En gammel enighet om et beløp gjelder også igjen.

### Forsøkene på å velte B

Den første utgaven av B sa at bare et nytt krav teller. **Den ble veltet:** Partene er enige om 250 000 kr 5.3. Så legges den gamle e-posten fra 20.2 til, og enigheten forsvinner. Totalentreprenøren kunne heller ikke godta 250 000 kr uten å sende kravet på nytt. Begge deler er rettet ved at en godtakelse også er noe totalentreprenøren selv sier om kravposten. Resten er kjørt mot den nye utgaven:

| Forsøket | Utfallet |
| --- | --- |
| **Byggherrens tilbud etter avkallet** | Totalentreprenøren kan godta det uten å sende kravet på nytt (rad 30). Det følger av «det siste parten selv har sagt». Regelen må bare si at det å godta et beløp er å si noe om kravposten |
| **Et beløp fra før avkallet** | Kan også godtas etterpå, så lenge byggherren ikke har sagt noe annet (rad 32). Byggherren kan mene at det gamle beløpet falt bort. Vil vi hindre det, trengs en regel til |
| **Bare den ene kravposten godtas** | Bare den står igjen (rad 35) |
| **Svar på et krav som er frafalt** | Må kunne legges til, uansett når. Det endrer ikke om kravet står. Sperres det, betyr rekkefølgen noe igjen. Det gjelder like mye for A |
| **Krav og godtakelse av avslaget samme dag** | Frafalt (rad 6, SL-08). Det samme gjelder et beløp og et avslag som godtas samme dag (rad 33) |
| **Godtakelse og ny påberopelse samme dag** | Den nye står, når brevet sier «på nytt» (rad 27) |
| **Avkallet legges til sist, etter byggherrens svar** | Det samme som når det legges til først. Totalentreprenøren ser byggherrens beløp og kan godta det |
| **… etter at totalentreprenøren har godtatt et beløp** | Enigheten står (egenskapen «enighet», kjørt) |
| **… etter en endringsordre** | Ordren står. Avkallet vises med datoen, men endrer ikke ordren (bare at ordren står, er kjørt) |
| **Påberopelsen er trukket** | Da er det ikke noe beløp å godta (rad 38, OV-U146 punkt 2) |

**Den senere datoen:** Godtar totalentreprenøren beløpet, er det ingen ny dato. Sendes kravet på nytt, kan det vise til det gamle varselet, også når det første kravet selv var varselet (OV-U148). Det som står igjen, er dagene etter 33.6.1, der hver versjon er et eget varsel. Det gjelder alle nye versjoner. Byggherren kan også hevde at spørsmålet er avgjort med avkallet. Det avgjør ikke løsningen.

### A prøvd rettferdig

A er B med ett ledd til: «eller byggherren har svart på den siden». A trenger altså ikke flere begreper, og rekkefølgen betyr ikke noe når svaret alltid kan legges til. Den tidligere innvendingen om det gjaldt sperren, og ikke A.

- **Der A er bedre:** Totalentreprenøren vil fortsatt ha 300 000 kr, og byggherren har svart 250 000 kr. Med A står uenigheten som den er. Med B må kravet sendes på nytt, og byggherren må svare en gang til. Godtar byggherren hele kravet, trenger totalentreprenøren med B ett klikk for at det skal være avklart.
- **Der A er dårligere:** Byggherren gjentar «fortsatt nei, og 200 000 kr hvis forholdet gir rett». Med A står kravet på 300 000 kr igjen, uten at totalentreprenøren har bedt om det. De har selv sagt fra seg kravet, og byggherren må nå passe på fristene igjen (kjørt).

### Hvorfor svarte oppdragsgiver at kravet må sendes på nytt?

Svaret var «A på alle» på tre spørsmål. Spørsmålet begrunnet det ikke, og sa ikke at punkt 1 og 2 gir ulikt svar for de samme brevene. Grunnen finnes bare i [Codex-sparringen i #3314](https://github.com/khjohns/endringsmeldinger/issues/3314#issuecomment-7981788079), forløp 8: Byggherren skal slippe at en tidligere subsidiær godkjenning plutselig virker.

**Anbefaling: B.** 80 % sikker. For dette må OV-U146 punkt 1 endres.

## Utkast til spørsmålet til oppdragsgiver

> **Skal et krav totalentreprenøren har sagt fra seg, komme tilbake fordi byggherren svarer på det?**
>
> *Eksempel:* Totalentreprenøren krever 300 000 kr 1. februar. Byggherren avslår forholdet. Totalentreprenøren godtar avslaget 20. februar. 1. mars skriver byggherren at det likevel er en endring, og at 250 000 kr er riktig.
>
> | | Nei (anbefalt) | Ja |
> | --- | --- | --- |
> | Kravet på 300 000 kr | Er frafalt | Står |
> | Totalentreprenøren er fornøyd med 250 000 kr | Godtar beløpet, og det er avklart | Det samme |
> | Totalentreprenøren vil ha 300 000 kr | Sender kravet på nytt, og byggherren svarer på nytt | Trenger ikke gjøre noe |
> | Byggherren sier bare ja til forholdet | Kravet må sendes på nytt | Det samme |
>
> Svaret er det samme uansett når e-posten fra 20. februar legges til.
>
> - **Hvorfor nei:** Totalentreprenøren har selv gitt kravet fra seg. Bare de kan ta det opp igjen.
> - **Sterkest mot nei:** Byggherren har nettopp svart på kravet. Vil totalentreprenøren ha mer enn 250 000 kr, må begge sende et brev til om det samme.
> - **Sterkest mot ja:** Skriver byggherren bare «fortsatt nei, men 200 000 kr hvis det var en endring», står hele kravet på 300 000 kr igjen, uten at totalentreprenøren har bedt om det.
> - **Hvor sikker:** 80 %.
> - **Du har svart før:** 23.12 svarte du at kravet står når e-posten legges til etter byggherrens svar, og at det må sendes på nytt når den legges til før. De samme brevene ga da to svar. Det sa ikke spørsmålet.

## Kravposter uten et beløp

En kravpost etter enhetspriser eller som regningsarbeid har ikke noe beløp, bare et anslag (OV-U115 punkt 2, 5 og 19). **Det holder å gjøre svaret mer generelt.** Spørsmålet er hvordan kravposten skal gjøres opp, og det trengs ingen ny regel for hvem som er enige. Fasiten på 17 forløp er lest av OV-U115 og svaret 24.12 ([`oppgjoeret.ts`](entydig/oppgjoeret.ts), kjørt).

1. **«Begrenset» uten et beløp.** Byggherren svarer på oppgjøret for det tilfellet at varselet kom for sent, for eksempel «regningsarbeid». Hva begrensningen er, følger av spørsmålet og vises ved siden av. Løsningen regner den ikke ut (OV-U115 punkt 23). Har byggherren ikke svart for det tilfellet, er kravposten ikke avklart, som for en fast sum. *Skjemaet kan fylle ut den samme oppgjørsformen, så ingen må skrive den to ganger.*
2. **Bevisene holder.** De spør bare om to verdier er like, aldri hvor store de er. Byttes alle beløpene mot navn, blir svarene de samme (kjørt, 18 461 forløp). Bare krav 3 måtte endres: Summen er de faste summene. Er en kravpost avklart uten et beløp, må løsningen vise det ved summen.
3. **Enige om beløpet, men ikke om oppgjørsformen, finnes ikke.** Beløpet er en del av verdien: «Fast sum, 100 000 kr» og «enhetspriser» er to ulike svar. Mener byggherren at en fast sum ikke er riktig form, sier de ikke noe om beløpet (OV-U115 punkt 24).
4. **En innsigelse i begrunnelsen hindrer ikke at kravposten er avklart,** for løsningen leser ikke begrunnelsen. For regningsarbeid er skaden liten: Bare oppgjørsformen er avklart, og mengder, priser og kostnader er ikke godkjent (OV-U115 punkt 5). For en fast sum er hele beløpet avklart. Visningen må derfor vise at det er en begrunnelse. Vil byggherren ikke være enig i oppgjørsformen, må de svare en annen.

## Kravene

| Nr. | Kravet | Status |
| --- | --- | --- |
| 1 | Rekkefølgen brevene legges til i, betyr ikke noe | Bevist (1) og kjørt |
| 2 | Hvert spørsmål har ett svar, ikke noe svar, eller er uttrykkelig ikke avklart | Bevist (2) |
| 3 | Summen er de avklarte faste summene lagt sammen. Kravposter avklart uten beløp står for seg | Definisjon |
| 4 | Det som sies om varselet, endrer ikke om partene er enige om et beløp, og omvendt, *så lenge det samme kravet står* | Bevist (3) og kjørt |
| 5 | Et utsagn om én kravpost rører ikke de andre, *innenfor en versjon* av kravet | Bevist (3) og kjørt |
| 6 | Den ene parten endrer ikke det den andre har sagt. Hvilket svar som *teller*, avhenger av versjonen totalentreprenøren velger | Bevist (3) og kjørt |
| 7 | Ingenting er avklart uten at begge har sagt noe | Bevist (4) og kjørt |
| 8 | Det samme sagt i ett eller to brev samme dag gir det samme, når godtakelsene viser til *svarene* og ikke bare til brevet | Bevist (1) og kjørt |
| 9 | Gjentar byggherren det siste de sa, endrer det ikke noe som er avklart. Et spørsmål løsningen har stilt, kan bli besvart | Bevist (5) og kjørt |
| 10 | Et svar på en eldre versjon av kravet betyr ikke noe | Definisjon, og kjørt |
| 11 | Det løsningen har vist, endres aldri av et eldre brev | **Kan ikke oppfylles sammen med krav 1.** Valgt bort |
| 12 | Vedtaksteksten sier det samme som modellen | Kjørt for utkast 9 med to lesere ([entydig.md](entydig.md)). Teksten må rettes etter denne modellen |
| 13 | Svarene er rettslig riktige | Ikke avklart. Modellen viser det ikke |
| 14 | **Nytt.** Det kan alltid bli avklart: Sier byggherren ja til alt, er hele kravet avklart. Godtar totalentreprenøren alt byggherren sier, er det også avklart | Bevist (4) og kjørt |
| 15 | **Nytt.** En kravpost kommer aldri tilbake uten et senere brev fra totalentreprenøren om den, og et senere brev fra byggherren tar aldri bort et krav | Bevist (6) og kjørt |

## Bevisene

**1. Mengden.** Hver definisjon leser S med «finnes», «alle» og «den siste dagen». Ingen av dem leser en plass i en liste, dagen noe ble lagt til, eller hvilket brev et utsagn står i, unntatt når en godtakelse viser til det.

**2. Ett svar.** S er endelig, så den siste dagen finnes når noe er sagt. nå(q) er da tom, én verdi eller flere. De to andre definisjonene er sanne eller usanne.

**3. Uavhengighet.** nå, står ved og godtatt for q leser bare utsagn om q. Et utsagn om et annet spørsmål kan derfor ikke endre dem. Bare avklart(p) leser flere spørsmål, og da bare for p. Svarene leser bare utsagn fra byggherren.

**4. Begge parter, og veien til avklart.** Er p avklart til et beløp, har byggherren sagt beløpet, og det er krevd eller godtatt. Er den 0 fordi den er tapt, har byggherren gjort en innsigelse, og den er godtatt. *Krav 14:* Et brev fra en senere dag er det eneste fra den siste dagen. Sier det ja til alle varslene og det som er krevd, er G(p) tom og enig(q) det som er krevd. Sier det nei til alle og oppgir et beløp for nøyaktig dem, og alt blir godtatt neste dag, er p tapt eller avklart til beløpet.

**5. Ett spørsmål er en automat med få tilstander, for alle lengder.** Tilstandene for q er: ingenting sagt, byggherren står ved a, a er godtatt, og to ulike ting samme dag. Legg til en dag som er senere enn alle de andre:

- Sier byggherren to ulike ting, er tilstanden «to ulike», og ingen tidligere godtakelse gjelder.
- Sier de én ting, a, gjelder en tidligere godtakelse bare når tilstanden var «a er godtatt». Ellers gjelder bare en godtakelse fra den nye dagen.
- Sier de ingenting, står det de sa. En godtakelse virker når det var én ting. Viser den til et svar byggherren ikke lenger står ved, virker den ikke og kan heller aldri virke senere.

Den nye tilstanden avhenger altså bare av den forrige og av den nye dagen. Hver mengde kan bygges opp dag for dag, og etter bevis 1 er resultatet det samme uansett rekkefølge. *Det forutsetter* at utsagnene er gyldige, og at verdiene bare sammenlignes med om de er like. De trenger ikke være tall. Automaten er skrevet for seg i [`automat.ts`](entydig/automat.ts) og stemmer med modellen for alle 833 224 forløp på opptil fem dager (kjørt). Hver tilstand nås med to brev. Forløp med fire brev har derfor alle overgangene, unntatt fra «godtatt» til en dag med både to ulike svar og en godtakelse. Den har automaten. Avklart(p) er en funksjon av tilstandene, så beviset gjelder også kravposten.

**6. B er den eneste.** At forholdet ble gitt opp dag d, leser bare utsagn til og med dag d, og det samme gjelder at et svar ble godtatt. Senere brev kan legge til slike dager, men aldri ta bort en. En frafalt kravpost står derfor bare igjen når totalentreprenøren selv sier noe om den (krav 15). *Entydig:* La p være en kravpost i den siste versjonen, som ikke er trukket. Har totalentreprenøren sagt noe om p etter siste gang avslaget ble godtatt, står p (3). Har de ikke det, ta med bare utsagnene til og med den dagen. p står ikke (1). Legg til resten, der totalentreprenøren ikke sier noe om p. p står fortsatt ikke (2), og rekkefølgen betyr ikke noe (4). Det er B. *Det forutsetter* at samme dag er avgjort med reglene over. For et trekk av påberopelsen er beviset det samme, men da teller bare et nytt krav.

**11.** La G være godtakelsen av 80 000 kr og I en eldre innsigelse. G alene gir «avklart». G og I gir «ikke avklart». Legges G til først, krever 11 at kravet fortsatt er avklart når I kommer. Legges I til først, blir det aldri avklart. De samme brevene gir to svar. Beviset sier ikke hvilket krav som skal vike.

## Punktene fra Codex og bestillingen

De som er et forløp, er kjørt i [`moteksempler.ts`](entydig/moteksempler.ts). Den gamle modellen gir et annet svar i 10 av 20.

| Punktet | Hva det er | Utfallet |
| --- | --- | --- |
| Beløpet 70 000 kr gjaldt at A kom for sent, men brukes når B kom for sent | Feil i definisjonen | Rettet med forutsetningen F |
| Godtakelse av et svar datert dagen etter | Feil i koden | Rettet. Svaret må være gitt samme dag eller før |
| Totalentreprenøren svarer på sitt eget krav | Feil i koden | Rettet. Avsenderen kontrolleres |
| «For sent» for alle og «i tide» for P2 i samme brev | Hull i definisjonen, og feil i koden | P2 er ikke avklart, og begge vises. Alternativet er at det som nevner kravposten, går foran. Det er en regel til |
| `(60, 40)` og `(40, 60)` samme dag gir summen 0 | Definisjonen av R motsa krav 3 | Hver kravpost avgjøres før summen. 0 er riktig, og begge beløpene vises |
| To beløp samme dag forsvinner når ingen av dem er det som er krevd | Feil i definisjonen | Rettet. Begge vises |
| Krav 5 når bare P1 endres i en ny versjon | For sterkt formulert | Kravet gjelder innenfor en versjon |
| Krav 6 når totalentreprenøren sender en ny versjon | For sterkt formulert | Skiller mellom hva som er sagt, og hva som teller |
| Krav 8 når to svar slås sammen | Hull i beviset | Godtakelsen viser til svarene |
| Krav 9 når datoen er rettet | Feil i formuleringen | Det som er avklart, endres ikke. Spørsmålet kan bli besvart |
| Godta innsigelsen bare for P1 | Mangler i formatet | Lagt til |
| Krav om at noe skal bli avklart | Mangler | Krav 14 |
| `varsler: []` og `null` | Feil i koden | Rettet. Begge betyr at kravet selv er varselet |
| Særreglene om 34.4 og når løsningen spør, sto bare i koden | Hull i definisjonen | Står i definisjonene |
| Tap når 33.4 er godtatt, og 33.6.1 kom i tide | Uklar definisjon. Koden var riktig | «Etter én og samme bestemmelse» |
| Kravene ble prøvd på hvert sjuende forløp | Prøven | Alle kravene på alle 310 256 forløpene |
| Gjentatte brev og noen samme-dag-forløp manglet | Prøven | Hvert slags brev kan komme to ganger, og de manglende forløpene er med |
| Fire brev er en grense uten garanti | Beviset | Bevis 5, for ett spørsmål om gangen |

Den skjerpede prøven fant også to feil i den nye koden: To beløp samme dag ble vist i den rekkefølgen de sto, og av to nye påberopelser samme dag gjaldt den første i lista. Begge er rettet.

## Issuene

«Kan ikke» betyr at forløpet gir ett svar i modellen. Vurdert mot modellen, ikke mot kjernen.

| Issue | Kan feilen oppstå? | Hvorfor |
| --- | --- | --- |
| #3392 | Nei (kjørt, rad 18) | Et svar gjelder kravet, og ingen regner ut hvilken påberopelse det hører til |
| #3448, begge tilfellene | Nei (kjørt, rad 15 og 25) | Svaret gjelder det første, og den nye påberopelsen venter på svar. Det er A i begge spørsmålene i issuet |
| #3449 | Nei (kjørt, rad 14) | Godtakelsen gjelder det avslaget som var gitt da |
| #3450 og funn 4 i #3486 | Nei (kjørt, rad 18) | Ingen lagrer «subsidiært». Beløpet er alltid «hvis forholdet gir rett», til byggherren har sagt ja |
| #3481, tilfelle 1 og 2 | Nei (kjørt, rad 24 og 25) | Som #3448 |
| #3481, tilfelle 3 | Nei (antatt) | Svaret om varselet følger varselet, uansett kravet |
| Funn 1 i #3486 | Bare hvis brevet leser alle innsigelsene i saken i stedet for spørsmålet det gjelder (antatt) | Hver innsigelse har sitt varsel |
| Funn 2 og 3 i #3486 | Nei (bevist, krav 1) | De kommer av rekkefølgen |

**Det som fortsatt kan skje:** En part oppgir feil dato eller sier feil ting. Et brev som alt er sendt, er skrevet uten det eldre brevet. Noe som var avklart, blir uavklart når et eldre brev legges til (krav 11).

## Åpne spørsmål i bestillingen

**Ny påberopelse: en ny versjon eller en ny, tilknyttet sak?** I modellen er det en ny versjon, og brevet sier selv at det er «på nytt». Det trengs bare for samme dag. Med en ny sak i stedet (antatt):

| | Ny versjon i samme sak | Ny, tilknyttet sak |
| --- | --- | --- |
| Et krav sendt mellom godtakelsen og den nye påberopelsen (rad 18) | Står | Blir igjen i den gamle saken |
| Et ja til den gamle påberopelsen etterpå | Betyr ikke noe | Åpner den gamle saken, så begge er åpne. Med C teller også begge kravene |
| De tidligere varslene | I samme sak | Må kunne vises til fra en annen sak |
| Brukeren | Ett sted, med hele historikken | To saker om det samme |

Målingen i kjernen gjøres i #3425.

**Endringsordren** er et utsagn til, fra byggherren, med to egne regler: Ingen senere utsagn endrer den (31.3), og den stenger saken for nye brev (OV-U144 punkt 1). Modellen viser at den er gitt. Hva den stenger for når eldre brev legges til, er ikke prøvd.

**Plass til mer** (antatt, ikke prøvd): *Flere saker* er flere mengder, og summene går over dem. *Forsering* er noe totalentreprenøren legger fram som viser til et svar på fristkravet. *33.6.2* er de samme tre slagene med partene byttet om: Byggherren legger fram forespørselen, og totalentreprenøren svarer. Det trengs én regel til, at byggherren da ikke kan bruke 33.6.1.

## Vedtakene modellen strider mot

| Vedtak | Hva som må endres |
| --- | --- |
| **OV-U146 punkt 1** (SL-12 og SL-25) | «Kravet svaret gjelder, står også. Gjelder svaret forholdet, faller ingen krav bort.» Med B er kravene fra før godtakelsen frafalt, også når den legges til sist. Totalentreprenøren kan godta byggherrens beløp uten å sende kravet på nytt |
| **OV-U144 punkt 4** | «Det som en av partene har sendt en senere dag» må bli «et krav totalentreprenøren har sendt en senere dag». Byggherrens senere svar vises, men holder ikke kravet i live |
| **OV-U143** | Setningen om at registreringen ikke endrer det som alt står i saken |
| **OV-U123 punkt 14–17**, og OV-U102 og OV-U103 | Rekkefølgen brevene legges til i, og hva som er «utenfor rekken» |
| **MM-U60 punkt 3 og 19** | Vurderingen som fryses når et svar legges til. Teksten i et sendt brev er fortsatt frosset |
| **KA-U88 punkt 7 og 9**, og HF-U35 om punkt 10 | Å godta svaret er ikke å godta innsigelsen, og en del av svaret kan godtas. Avgjort 24.12 |
| **KA-U88 punkt 8** | Totalentreprenøren må kunne godta svaret på et krav som er frafalt |
| **OV-U115 punkt 25** | Enighet først når hele svaret er godtatt. Avgjort 24.12 |
| **OV-U115 punkt 23** | «Etter punkt 34.3.3 eller 34.4»: Det er ikke noe subsidiært beløp etter 34.4. Avgjort 24.12 |
| **MM-U43 punkt 9 og raden KA-40** | Et svar på et krav som er falt bort, registreres med datoen |

De to første er nye her. Resten følger av utkast 9 eller av [vurderingen i #3425](https://github.com/khjohns/endringsmeldinger/issues/3425#issuecomment-8034982994). Listen er ikke prøvd mot hele registeret.

*Med C måtte også* OV-U144 punkt 2, 3 og 4, OV-U146 punkt 2, OV-U147, GR-U34 punkt 14, GR-U40 punkt 5 og KA-U92 endres.

## Reglene som må stå for seg

De følger ikke av definisjonene, og hver av dem er et valg eller kommer fra kontrakten.

| Nr. | Regelen | Kilden |
| --- | --- | --- |
| 1 | Følgen etter hver bestemmelse: tapt, begrenset eller ingen, og hva som er et varsel | Kontrakten, tabellen i vedtaket |
| 2 | Svaret om et varsel følger varselet til nye versjoner av kravet. Svaret på beløpet og på forholdet gjør det ikke | Valg, utkast 9 punkt 3 |
| 3 | Når løsningen spør på nytt | Valg, utkast 9 punkt 7 |
| 4 | Er forholdet gitt opp, er kravene til da frafalt, til totalentreprenøren selv sier noe om dem | OV-U144 punkt 2, KA-U51 punkt 4. At det holder å godta et beløp, er ikke vedtatt |
| 5 | Etter et godtatt avslag kan byggherren åpne saken med et nytt svar, og svare på beløpet. Etter et trekk kan de ikke | OV-U146 punkt 2 |
| 6 | Det siste avslaget kan godtas også etter at påberopelsen er utfylt | KA-U92 |
| 7 | «På nytt» samme dag regnes som sendt etter trekket eller godtakelsen | Ikke vedtatt. Formatet for prøven sa det for trekket |
| 8 | Endringsordren står og stenger saken | Punkt 31.3, OV-U144 punkt 1 |

**Utenfor modellen:** Varslene kan ikke vises til etter at påberopelsen er trukket (OV-U148), og et avslag en forsering bygger på, kan ikke godtas (FO-U10). Begge gjelder hva som kan sendes.

**Er modellen enkel?** For varslene og beløpene er det tre regler utenom definisjonene, og for resten av saken fem. Ingen av dem er et unntak fra en annen.

**Den enkleste modellen vi har funnet, er D.** Da er å godta avslaget det samme som å trekke påberopelsen, og regel 5 og 6 faller bort (kjørt). Den avviker bare der byggherren sier noe annet enn nei. Totalentreprenøren må da alltid påberope forholdet på nytt, og byggherrens ja betyr ikke noe før det er gjort. Vi anbefaler den ikke: Et ja kan være en endringsordre etter punkt 32.3, og den ville stått i en avsluttet sak. Den tar også fra totalentreprenøren kravet når de godtar et avslag byggherren alt har gått bort fra (rad 21). OV-U143, OV-U146 punkt 1 og 2 og OV-U147 måtte endres.

## Kjørt, og hvor langt

`./proev-alt.sh` i [`entydig/`](entydig/README.md) kjører alt på om lag to minutter og feiler når noe ikke stemmer.

| Prøven | Omfang | Utfall |
| --- | --- | --- |
| Fasiten for forholdet, trekk og lukking | 38 forløp | 35 som ventet. I rad 3, 4 og 31 gir vedtakene to svar |
| Kravposter uten et beløp | 17 forløp, og 18 461 med navn i stedet for beløp | Alle som ventet |
| Kravene for varslene og beløpene | 310 256 forløp med opptil fire brev, sju sett | Alle holder |
| Egenskapene for hele saken | 32 733 forløp: opptil tre brev med samme dag, og fire med hver sin | Elleve av elleve holder med B |
| Ett spørsmål om gangen | 833 224 forløp på opptil fem dager | Ingen avvik |
| Eksemplene, moteksemplene og de 121 radene fra beslutningstabellene | 62, 20 og 121 | 62, 20 og 101 som ventet. De 20 radene er forklart i [entydig.md](entydig.md) |
| Innlagte feil | 37, der 20 gjelder varslene og beløpene, 3 oppgjøret og 14 resten av saken | Alle fanges |

**Ikke med:** 32.2 som varsel for forholdet i de kjørte forløpene, 33.6.2, forsering, flere saker, byggherren som krever, endringsordren sammen med eldre brev, og at et varsel ikke kan være besvart før det er sendt. Reglene for lukking er ikke lest av noen uavhengig. Den samme økta har skrevet fasiten, modellen og prøven. Fasiten er lest av vedtakene, men en feil i lesningen vil ikke bli fanget.

## Setningene i vedtaket som må endres

| Punkt | Nå | Må si |
| --- | --- | --- |
| 3, tredje spørsmål | «*Hva er beløpet hvis det kom for sent?*» | Byggherren sier hvilke innsigelser beløpet forutsetter. Det gjelder bare når det er nøyaktig de innsigelsene som er godtatt |
| 4 | «Å godta noe er å godta det den andre hadde sagt da» | Legg til: Godtakelsen gjelder ett svar, som er gitt samme dag eller før. Den kan gjelde bare noen av kravpostene |
| 4, samme dato | «Et svar regnes som gitt etter det det svarer på, og en godtakelse som gitt sist» | Kan strykes |
| 4, samme dato | «vises begge, og verken svaret eller kravposten er avklart» | Vises begge, og det spørsmålet er ikke avklart. Det gjelder også i samme brev |
| 5 | «Er innsigelsen godtatt, gjelder det beløpet hvis det kom for sent» | … gjelder beløpet som forutsetter nøyaktig de godtatte innsigelsene. Er det ikke oppgitt, er kravposten ikke avklart |
| 8 | «Om forholdet er avklart, er et eget spørsmål» | Vis til regelen for når forholdet er gitt opp, hvis den vedtas sammen med dette |
| 3 og 5 | «*Hva er beløpet …*» | Hvordan kravposten skal gjøres opp. Bare faste summer og dager er med i summen |
| Tabellen, 34.4 | «Vil byggherren gjøre gjeldende en følge, svarer de på beløpet» | Strykes. En konkret innsigelse skrives i begrunnelsen (oppdragsgiver 24.12) |
| Framlegging 9, punkt 6 | Anbefaler A | Anbefal B, og still spørsmålet over |
