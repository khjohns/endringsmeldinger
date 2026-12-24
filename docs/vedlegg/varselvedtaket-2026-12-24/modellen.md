# Modellen for hele saken

24.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462)). Forsøk, ikke vedtak. Fila skal kunne leses alene. Koden er [`entydig/saken.ts`](entydig/saken.ts), 166 linjer, med de samme navnene. Rettet etter [kontrollen fra Codex av `bd75c36`](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8037157583) og [kryssprøven](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8037514593). Teksten som skal vedtas, står i [vedtaket.md](vedtaket.md).

Hver påstand er merket **bevist**, **kjørt** eller **antatt**.

## Kort

En sak er en mengde utsagn med avsender og dato. Det er tre slag:

1. **Totalentreprenøren legger fram** en påberopelse eller et krav, i versjoner, eller trekker en versjon.
2. **Byggherren svarer** på ett spørsmål.
3. **Totalentreprenøren godtar** ett bestemt svar.

Alt annet regnes ut. To utsagn virker på hele saken:

> **Avkallet.** Når totalentreprenøren godtar avslaget på forholdet, er kravene deres og svarene på dem strøket til og med den dagen. Det som sies senere, gjelder: et nytt krav, eller et nytt svar fra byggherren som totalentreprenøren godtar.

> **Endringsordren.** En endringsordre som omfatter saken, er det som gjelder for den. Alt annet er dokumentasjon, uansett dato.

Begge er filtre foran resten av modellen. Etter dem leser definisjonene bare det som står igjen, og ingen av dem vet at noe er strøket. Avkallet virker altså som en ny, tom versjon av kravet: Det som ble svart på den forrige, gjelder ikke lenger. Å trekke påberopelsen stryker det samme, og da er det heller ikke noe å svare på etterpå.

Ingen definisjon leser rekkefølgen av brevene, heller ikke innenfor samme dag.

## Definisjonene

**Mengden S.** Et utsagn har en avsender, en dag og et innhold. Et utsagn teller når det kommer fra den parten det hører til, og det det viser til, var sagt samme dag eller før. Et trekk i et brev sendt utenfor løsningen er dokumentasjon og teller ikke (OV-U123 punkt 3 og 4, SL-21).

**Spørsmålene.** Hvert svar og hver godtakelse gjelder ett av dem:

| Spørsmålet | Nøkkelen | Svaret |
| --- | --- | --- |
| Gir forholdet rett til noe? | påberopelsen | ja, nei eller «frafaller pålegget» |
| Kom varselet i tide? | varselet og kravposten | ja, eller nei (en *innsigelse*) |
| Hvordan skal kravposten gjøres opp når nøyaktig varslene F kom for sent? | versjonen av kravet, kravposten og F. Svarer byggherren bare med en oppgjørsform, gjelder svaret uansett F | en fast sum, dager, enhetspriser, justerte enhetspriser eller regningsarbeid. Eller «gi oss et tilbud», som ikke er et oppgjør og ikke kan godtas (OV-U115 punkt 5a og 25) |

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
| **gitt opp på dag d** | Totalentreprenøren trakk påberopelsen dag d, eller godtok dag d det siste avslaget, og byggherren sto da ved det. Det gjelder påberopelsen brevet nevner, og alle før den. Nevner en godtakelse ingen, er det den siste som var sendt før dag d |
| **avkallet** | Er påberopelsen et krav er sendt under, gitt opp på dag d, er kravet strøket når det er sendt til og med d, og det samme er byggherrens svar på det til og med d. En godtakelse faller bort med svaret den gjelder. Er påberopelsen eller kravet *trukket*, er alle svarene på kravet strøket |
| **kravet i et spor** | Den siste versjonen av det som står igjen. Er den trukket, er det ikke noe krav, og den forrige kommer ikke tilbake. To versjoner fra samme dag: ikke avklart hvilken |
| **kravposten står** | Den er krevd, eller totalentreprenøren har godtatt et svar byggherren ga etter avkallet. I det siste tilfellet er ingenting *krevd*: Det eneste de har sagt, er hvilket svar de godtok |
| **forholdet** | Er den siste påberopelsen ikke gitt opp: det byggherren sier nå om den, eller *venter på svar*. Er den trukket: *trukket*, og det er ikke noe å svare på. Er avslaget godtatt: *enige om avslaget* så lenge byggherren står ved det, og ellers det byggherren sier nå |
| **endringsordren** | Er det gitt en endringsordre som omfatter saken, er saken det endringsordren sier. Ingen av de andre definisjonene brukes |
| **åpen sak** | Et krav eller et varsel uten et krav står, eller forholdet er verken trukket eller et avslag partene er enige om (OV-U147) |

**Løsningen spør** om varselet når svaret mangler eller ikke er avklart, og når totalentreprenøren etter svaret har latt kravposten bygge på et nytt varsel, rettet datoen eller sendt en påberopelse etter at forholdet ble gitt opp.

## Hvorfor avkallet er et filter

Codex fant at 10 000 kr kunne bli til 900 000 kr, fordi en godtakelse fra før avkallet våknet da byggherren ga opp en innsigelse. Grunnen var at avkallet bare tok bort *kravet*. Definisjonen av hva partene er enige om, leste fortsatt alle godtakelsene. 

**Forslaget i bestillingen** var å stryke det totalentreprenøren hadde sagt: kravene og godtakelsene. Det holdt mot Codex, men **kryssprøven veltet det**: Byggherren avslår forholdet og sier 200 000 kr subsidiært. Totalentreprenøren godtar avslaget, og dagen etter de 200 000 kr. Da sto kravposten igjen, uten at byggherren hadde sagt noe nytt. Det strider mot OV-U146 punkt 2, og mot grunnen til den: En eldre subsidiær godkjenning skal ikke plutselig virke.

**Rettingen gjorde regelen kortere.** Byggherrens svar på kravet strykes også. Da trengs ingen egen regel for godtakelsene, for det er ikke noe igjen de kan gjelde. Vi leser det slik at den som godtar avslaget, også svarer på det subsidiære beløpet. Løsningen avgjør ikke om byggherren likevel er bundet. Vi fikk ikke denne formen til å velte. Den svarer slik på det vi skulle prøve:

| Forsøket | Utfallet (kjørt i [`moteksempler.ts`](entydig/moteksempler.ts)) |
| --- | --- |
| Forløpet fra Codex med 900 000 kr | Ikke noe krav: Beløpene er sagt før avkallet. Gjentar byggherren dem etterpå, og de 10 000 kr godtas, er de 900 000 kr ikke avklart når innsigelsen gis opp. Totalentreprenøren kan godta dem |
| Én dag blir til 90 | Som over |
| Byggherren endrer 250 000 kr til 100 000 kr | Ikke avklart. **Ingenting er krevd.** Vi viser at totalentreprenøren godtok 250 000 kr, og at byggherren nå sier 100 000 kr. Kravet på 300 000 kr kommer ikke tilbake |
| Byggherren sier så 300 000 kr, det som var krevd før avkallet | Ikke avklart før det godtas. Det samme gjelder om de går tilbake til 250 000 kr, som ellers når et svar er endret |
| Et eldre krav fra før avkallet legges til etter at 250 000 kr er godtatt | **Nytt hull, rettet.** Det eldre kravet ble den siste versjonen, og enigheten forsvant. Nå er det strøket før noen spør hvilken versjon som er den siste |
| En godtatt innsigelse mot et varsel | **Strykes ikke.** Den gjelder varselet og er noe totalentreprenøren har gitt fra seg, ikke noe de har. Ble den strøket, kunne en totalentreprenør som angret, godta avslaget, påberope forholdet på nytt og få innsigelsen åpnet igjen |
| Trekk av bare kravet | Et svar på det kan ikke godtas etterpå, og det forrige kravet kommer ikke tilbake |

**Bevist:** Det som er krevd, svart og godtatt om kravene til og med dag d, finnes ikke i mengden de andre definisjonene leser. Ingen av dem kan derfor gi det tilbake, uansett hva partene sier senere. Beviset trenger ikke vite hva definisjonene er. Prøven bytter ut det som var krevd, fjerner svarene og godtakelsene, legger til en versjon fra før avkallet, og får det samme svaret (kjørt, 24 277 forløp).

**Kjørt med koden fra kryssprøven:** Modellen er enig med målingen i flere forløp enn før (11 827 mot 11 821 om vederlag, og 22 704 mot 22 692 om frist). De andre tallene er de samme. Formen med og uten vilkåret fra kryssprøven gir nå det samme i alle forløpene. To av delene (det målingen utelot, og hva kjernen gjør) kunne ikke kjøres, for de leser navn i koden som er borte.

**Et valg vi tok:** Når byggherren endrer et beløp som ble godtatt etter avkallet, kunne vi sagt at 250 000 kr er krevd. Det trenger en regel til, om at å godta er å kreve. Vi valgte det enkleste. 75 % sikker. Det koster at totalentreprenøren må sende et nytt krav hvis de vil holde på de 250 000 kr.

## Det som er enklere enn før

- Rekkefølgene L(S) er borte. Før ble alle mulige rekkefølger av samme dag prøvd, og svaret var det de var enige om.
- «Beløpet hvis varselet kom i tide» og «hvis det kom for sent» er ett spørsmål med en forutsetning.
- Å godta et beløp, en innsigelse og et avslag er den samme definisjonen.
- Brevet trenger ikke si at forholdet påberopes «på nytt». Det følger av hvilken påberopelse som er gitt opp.
- «Svar etter kravet, godtakelse sist» trengs ikke som en regel for samme dag. Det følger av hva utsagnene viser til.

**Kjørt** på `1abbfac`: Den gir et annet svar enn den gamle modellen i 3 637 av 310 256 forløp med opptil fire brev. Alle hører til fire grupper, og alle er endringer vi vil ha:

- To ulike beløp samme dag hindrer ikke lenger at kravposten er avklart, når beløpet ikke er det som teller.
- Har byggherren sagt to ulike ting samme dag, godtar totalentreprenøren ikke noe ved å godta det.
- Et trekk samme dag som et krav: Den gamle modellen svarte at det ikke var avklart hvilket krav som gjaldt. Nå faller kravet bort (SL-08 sier det samme om godtakelsen). Trekkes én av to versjoner fra samme dag, står den andre.
- En ny påberopelse samme dag som godtakelsen regnes som sendt etterpå.

## Hypotesen

Hypotesen var at de tre slagene er nok, og at «falt bort» bare er et ord for hva svarene er akkurat nå. Et krav skulle ikke telle så lenge partene er enige om avslaget, eller når påberopelsen det viser til, ikke er den siste (**C**).

- **De tre slagene er nok** for forholdet, varslene, kravene, trekk, ny påberopelse og lukking (kjørt på fasiten).
- **«Akkurat nå» holder ikke.** Godtakelsen av avslaget er to ting: en enighet om forholdet, som gjelder så lenge byggherren står ved avslaget, og et avkall på kravene, som virker fra dagen den ble sendt. HF-U35 punkt 1 sier det siste, og OV-U146 punkt 2 bygger på begge.

**Kjørt** mot [fasiten](entydig/fasit.ts) på 51 forløp. Den er rettet to ganger etter at [Codex laget sin egen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8036621837) og leste vår. 36 forløp har ett svar i vedtakene, to er ikke vedtatt, og i 13 gir vedtakene to svar, etter når godtakelsen av avslaget legges til.

| Regel | Kravene når avslaget godtas | Feil svar der vedtakene har ett |
| --- | --- | --- |
| **A** | Frafalt, men et senere svar på kravposten holder den i live | Ingen |
| **B** (modellen) | Strøket. Det totalentreprenøren selv sier senere, gjelder | Ingen. På rad 35 gir vedtakene to svar, og B gir ingen av dem |
| **C** uten påberopelsen kravet viser til | Teller ikke så lenge partene er enige om avslaget | 5, 8, 12, 48 og 50 |
| **C** slik den ble bestilt | Som over, og bare når påberopelsen er den siste | 5, 16, 17, 18, 44, 48 og 50 |
| **D** | Å godta avslaget er det samme som å trekke påberopelsen | 21, og ingen av de to svarene i 2, 3, 13, 19, 23, 30, 31, 32, 35 og 42 |

**Rettet:** Vi skrev først at C avviker i 8 av 29 forløp, og at bare rad 3 og 4 har to svar. Det var feil. OV-U146 punkt 1 sier også at ingen krav faller bort når byggherrens svar gjelder forholdet, så rad 2, 13, 19 og 23 har to svar. Der gir B det ene og C det andre. C faller fortsatt på radene i tabellen.

De 13 med to svar er 2, 3, 4, 13, 19, 23, 30, 31, 32, 34, 35, 41 og 42. Alle kommer av OV-U146 punkt 1. Ingen regel som ikke leser rekkefølgen, kan gi begge svarene. Rad 6, 12 og 20 er bare uttrykkelig avgjort for den ene rekkefølgen.

De sterkeste moteksemplene mot C:

| Rad | Forløp | C | Vedtaket |
| --- | --- | --- | --- |
| 5 | Avslaget godtas i en e-post 20.2. Totalentreprenøren krever 300 000 kr 1.3. E-posten legges til 5.3 | Kravet teller ikke, og ingen får beskjed om å svare | Det står og venter på svar (SL-03, SL-27) |
| 17 | Kravet er på 100 000 kr, og byggherren har sagt 60 000 kr. Påberopelsen utfylles | Kravet og svaret faller ut (som bestilt) | Begge står (GR-U40 punkt 5, GR-U34 punkt 14) |
| 16 | Avslaget kommer, påberopelsen utfylles, og så godtas avslaget | Saken er åpen (som bestilt) | Avsluttet (KA-U92) |
| 13 | Partene er enige om 200 000 kr hvis forholdet gir rett. Avslaget godtas. Byggherren sier ja til forholdet | 200 000 kr er avklart uten at noen har sagt noe om beløpet | To svar: Det samme når aksepten legges til sist, og ellers må kravet sendes på nytt (OV-U146 punkt 1 og 2) |

## A, B og C mot hverandre

Eksemplet i OV-U146: Kravet på 300 000 kr 1.2, avslaget 10.2 og godtakelsen 20.2.

| Byggherren svarer 1.3 | A | B | C |
| --- | --- | --- | --- |
| Ja til forholdet og 250 000 kr | Kravet på 300 000 kr står | Frafalt. Totalentreprenøren kan godta 250 000 kr, eller kreve 300 000 kr på nytt | Kravet står |
| Ja til forholdet og hele kravet | Avklart, 300 000 kr | Avklart når totalentreprenøren godtar | Avklart, 300 000 kr |
| Bare ja til forholdet | Må sendes på nytt | Må sendes på nytt | Kravet står |
| Fortsatt nei, og 200 000 kr som før | Kravet på 300 000 kr står igjen | Fortsatt frafalt | Fortsatt frafalt |
| **Egenskaper som brytes**, av tolv (kjørt, 24 277 forløp) | 3 | **0** | 4 |

**Valget er mellom to hensyn, og modellen avgjør det ikke:**

- *Totalentreprenøren rår over sitt eget krav.* Har de gitt det fra seg, kommer det bare tilbake når de selv sier det. Det gir B.
- *Den som har fått svar, slipper å spørre en gang til.* Har byggherren svart på kravet etterpå, er det i live. Det gir A.

Bevis 6 viser bare at det første hensynet gir B og ingen annen regel. Det viser ikke at hensynet er det riktige.

**Det sterkeste mot C, utenom vedtakene:** Et fristkrav på 20 dager som er 100 dager gammelt, venter plutselig på svar fordi byggherren sa ja til forholdet. Byggherren har ikke fått noe nytt krav, og må etter punkt 33.7 svare i tide for å beholde innvendingene sine. En gammel enighet om et beløp gjelder også igjen.

### Forsøkene på å velte B

Den første utgaven av B sa at bare et nytt krav teller. **Den ble veltet:** Partene er enige om 250 000 kr 5.3. Så legges den gamle e-posten fra 20.2 til, og enigheten forsvinner. Codex fant det samme uavhengig av oss. Totalentreprenøren kunne heller ikke godta 250 000 kr uten å sende kravet på nytt. Begge deler er rettet ved at en godtakelse også er noe totalentreprenøren selv sier om kravposten. Resten er kjørt mot den nye utgaven:

| Forsøket | Utfallet |
| --- | --- |
| **Byggherrens tilbud etter avkallet** | Totalentreprenøren kan godta det uten å sende kravet på nytt (rad 30). Det følger av «det siste parten selv har sagt». Regelen må bare si at det å godta et beløp er å si noe om kravposten |
| **Et beløp fra før avkallet** | Kan ikke godtas etterpå (rad 32). Byggherren må si det igjen, eller totalentreprenøren må sende kravet på nytt |
| **Bare den ene kravposten godtas** | Bare den står igjen (rad 35) |
| **Byggherren endrer beløpet etterpå** | Kravet på 300 000 kr kommer ikke tilbake (rad 42). Før gjorde det det |
| **Svar på et krav som er frafalt** | Et brev som er sendt, må kunne legges til, uansett når. Det endrer ikke om kravet står. Hva løsningen lar byggherren *sende*, er noe annet: Der er det ikke noe krav å svare på (merknaden i OV-U144). Sperres også brevene som er sendt, betyr rekkefølgen noe igjen. Det gjelder like mye for A |
| **Kravet og det andre sporet** | Beløpet er avklart til 250 000 kr, og ingenting er krevd. Fristkravet og andre kravposter er fortsatt strøket |
| **Krav og godtakelse av avslaget samme dag** | Frafalt (rad 6, SL-08). Det samme gjelder et beløp og et avslag som godtas samme dag (rad 33) |
| **Godtakelse og ny påberopelse samme dag** | Den nye står, for godtakelsen gjelder den som var sendt før (rad 27). Sier godtakelsen at den også gjelder den nye, er begge gitt opp (rad 43 og 44) |
| **Trekk og ny påberopelse samme dag** | Trekket sier hvilken påberopelse det gjelder. Trekkes den nye, er alt trukket (rad 39, funnet av Codex) |
| **Avkallet legges til sist, etter byggherrens svar** | Det samme som når det legges til først. Totalentreprenøren ser byggherrens beløp og kan godta det |
| **… etter at totalentreprenøren har godtatt et beløp** | Enigheten står (egenskapen «enighet», kjørt) |
| **… etter en endringsordre** | Dokumentasjon. Endringsordren er det som gjelder (rad 45 til 47, SL-15) |
| **Påberopelsen er trukket** | Da er det ikke noe beløp å godta (rad 38, OV-U146 punkt 2) |

**Den senere datoen:** Godtar totalentreprenøren beløpet, er det ingen ny dato. Sendes kravet på nytt, kan det vise til det gamle varselet, også når det første kravet selv var varselet (OV-U148). Det som står igjen, er dagene etter 33.6.1, der hver versjon er et eget varsel. Det gjelder alle nye versjoner. Byggherren kan også hevde at spørsmålet er avgjort med avkallet. Det avgjør ikke løsningen.

### A prøvd rettferdig

A er B med ett ledd til: «Har byggherren svart på kravposten siden, er den krevd igjen.» Svarene og godtakelsene fra før avkallet er strøket også med A. A trenger altså ikke flere begreper, og rekkefølgen betyr ikke noe når svaret alltid kan legges til. Den tidligere innvendingen om det gjaldt sperren, og ikke A.

- **Der A er bedre:** Totalentreprenøren vil fortsatt ha 300 000 kr, og byggherren har svart 250 000 kr. Med A står uenigheten som den er. Med B må kravet sendes på nytt, og byggherren må svare en gang til. Godtar byggherren hele kravet, trenger totalentreprenøren med B ett klikk for at det skal være avklart.
- **Der A er dårligere:** Byggherren gjentar «fortsatt nei, og 200 000 kr hvis forholdet gir rett». Med A står kravet på 300 000 kr igjen, uten at totalentreprenøren har bedt om det. De har selv sagt fra seg kravet, og byggherren må nå passe på fristene igjen (kjørt). Det samme skjer når byggherren avslår kravet helt, med 0 kr (rad 41, funnet av Codex).

### Hvorfor svarte oppdragsgiver at kravet må sendes på nytt?

Svaret var «A på alle» på tre spørsmål. Spørsmålet begrunnet det ikke, og sa ikke at punkt 1 og 2 gir ulikt svar for de samme brevene. Grunnen finnes bare i [Codex-sparringen i #3314](https://github.com/khjohns/endringsmeldinger/issues/3314#issuecomment-7981788079), forløp 8: Byggherren skal slippe at en tidligere subsidiær godkjenning plutselig virker.

**Anbefaling: B.** 80 % sikker på hensynet, ikke på noe bevis. For dette må OV-U146 punkt 1 endres.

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
> Svaret er det samme uansett når e-posten fra 20. februar legges til. Har partene blitt enige om 250 000 kr etterpå, står det, også når e-posten legges til sist.
>
> - **Hvorfor nei:** Totalentreprenøren har selv gitt kravet fra seg. Da bør bare totalentreprenøren kunne ta det opp igjen.
> - **Sterkest mot nei:** Byggherren har nettopp svart på kravet. Vil totalentreprenøren ha mer enn 250 000 kr, må begge sende et brev til om det samme.
> - **Sterkest mot ja:** Skriver byggherren bare «fortsatt nei, men 200 000 kr hvis det var en endring», står hele kravet på 300 000 kr igjen, uten at totalentreprenøren har bedt om det.
> - **Hvor sikker:** 80 %.
> - **Svart før:** 23.12 ble det svart A på begge spørsmålene om dette (OV-U146): Kravet står når e-posten legges til etter byggherrens svar, og må sendes på nytt når den legges til før. De samme brevene ga da to svar. Det sa ikke spørsmålet. Et nei her endrer punkt 1 i OV-U146.

## Kravposter uten et beløp

En kravpost etter enhetspriser eller som regningsarbeid har ikke noe beløp, bare et anslag (OV-U115 punkt 2, 5 og 19). **Det holder å gjøre svaret mer generelt.** Spørsmålet er hvordan kravposten skal gjøres opp, og det trengs ingen ny regel for hvem som er enige. Fasiten på 20 forløp er lest av OV-U115 og svaret 24.12 ([`oppgjoeret.ts`](entydig/oppgjoeret.ts), kjørt).

1. **«Begrenset» uten et beløp.** Oppgjørsformen er den samme uansett om varselet kom for sent. Det er bare beløpet begrensningen gjelder. Byggherren svarer derfor én gang på formen, og svaret gjelder begge tilfellene (OV-U115 punkt 23: standpunktet til oppgjørsformen står). Løsningen viser at kravposten er begrenset, og regner det ikke ut. *Dette er enklere enn i `bd75c36`*, der byggherren måtte gi det samme svaret to ganger. En fast sum må fortsatt oppgis for det tilfellet at varselet kom for sent.
2. **Bevisene holder.** De spør bare om to verdier er like, aldri hvor store de er. Byttes alle beløpene mot navn, blir svarene de samme (kjørt, 18 461 forløp). Bare krav 3 måtte endres: Summen er de faste summene. Er en kravpost avklart uten et beløp, eller ikke avklart, må løsningen vise det ved summen. Eksempel: Fast sum på 100 000 kr, enhetspriser med anslag 200 000 kr og regningsarbeid med overslag 300 000 kr, alt godtatt, gir 100 000 kr i avtalt fast sum og to kravposter uten beløp.
   *Et valg som ikke trengs:* Om byggherren kan tilby en fast sum for et regningsarbeid (O4 og O5), er ikke vedtatt. Modellen har ingen egen regel for det. Sier et brev det, og det godtas, er partene enige. Om det kan sendes fra løsningen, er et annet spørsmål.
3. **Enige om beløpet, men ikke om oppgjørsformen, finnes ikke.** Beløpet er en del av verdien: «Fast sum, 100 000 kr» og «enhetspriser» er to ulike svar. Mener byggherren at en fast sum ikke er riktig form, sier de ikke noe om beløpet (OV-U115 punkt 24).
4. **En innsigelse i begrunnelsen hindrer ikke at kravposten er avklart,** for løsningen leser ikke begrunnelsen. For regningsarbeid er skaden liten: Bare oppgjørsformen er avklart, og mengder, priser og kostnader er ikke godkjent (OV-U115 punkt 5). For en fast sum er hele beløpet avklart. Visningen må derfor vise at det er en begrunnelse. Vil byggherren ikke være enig i oppgjørsformen, må de svare en annen.
5. **Det som ikke er et oppgjør,** er skilt fra verdiene: *Ubesvart* er at byggherren ikke har sagt noe. *Ikke avklart* er to ulike svar samme dag. *Krever et tilbud* er et svar som aldri blir et oppgjør. 0 kr er en verdi og noe annet enn at det ikke er noe beløp.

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
| 14 | **Nytt.** Det kan alltid bli avklart: Sier byggherren ja til alt som er krevd, er det avklart. Godtar totalentreprenøren alt byggherren sier, er det også avklart | Bevist (4) og kjørt |
| 15 | **Nytt.** En kravpost kommer aldri tilbake uten et senere brev fra totalentreprenøren om den, og et senere brev fra byggherren tar aldri bort et krav | Bevist (6) og kjørt |

## Bevisene

**1. Mengden.** Hver definisjon leser S med «finnes», «alle» og «den siste dagen». Ingen av dem leser en plass i en liste, dagen noe ble lagt til, eller hvilket brev et utsagn står i, unntatt når en godtakelse viser til det.

**2. Ett svar.** S er endelig, så den siste dagen finnes når noe er sagt. nå(q) er da tom, én verdi eller flere. De to andre definisjonene er sanne eller usanne.

**3. Uavhengighet.** nå, står ved og godtatt for q leser bare utsagn om q. Et utsagn om et annet spørsmål kan derfor ikke endre dem. Bare avklart(p) leser flere spørsmål, og da bare for p. Svarene leser bare utsagn fra byggherren.

**4. Begge parter, og veien til avklart.** Er p avklart til et beløp, har byggherren sagt beløpet, og det er krevd eller godtatt. Er den 0 fordi den er tapt, har byggherren gjort en innsigelse, og den er godtatt. *Krav 14:* Et brev fra en senere dag er det eneste fra den siste dagen. Sier det ja til alle varslene og det som er krevd, er G(p) tom og enig(q) det som er krevd. Sier det nei til alle og oppgir et beløp for nøyaktig dem, og alt blir godtatt neste dag, er p tapt eller avklart til beløpet.

**5. Ett spørsmål kan leses dag for dag, for alle lengder.** Tilstanden for q er tre ting: det byggherren sier nå, dagen de begynte å stå ved det, og om det er godtatt. Legg til en dag som er senere enn alle de andre:

- Sier byggherren det samme to ganger den dagen, er det ett svar.
- Sier byggherren to ulike ting, er tilstanden «to ulike». Ingen godtakelse gjelder.
- Sier de noe nytt, a, er tilstanden «a fra i dag». En tidligere godtakelse gjelder ikke lenger, for byggherren har sagt noe annet siden.
- Sier de det samme som før, eller ingenting, er verdien, dagen og godtakelsen som før.
- Er det så én verdi, og totalentreprenøren godtar den dagen, gjelder godtakelsen nøyaktig når svaret den viser til, er gitt den dagen byggherren begynte å stå ved verdien, eller senere. Er svaret eldre, har byggherren sagt noe annet i mellomtiden.

Den nye tilstanden avhenger altså bare av den forrige og av den nye dagen. Hver mengde kan bygges opp dag for dag, og etter bevis 1 er resultatet det samme uansett rekkefølge. *Det forutsetter* at utsagnene er gyldige, og at verdiene bare sammenlignes med om de er like. De trenger ikke være tall. Avklart(p) er en funksjon av tilstandene, så beviset gjelder også kravposten. Avkallet kommer foran: Beviset gjelder mengden som står igjen.

*Rettet etter Codex:* Den første utgaven manglet dagen og sa at tilstandene var endelig mange. Da ble 60, 40, 60 og en godtakelse av det første svaret lest som godtatt. Tilstanden har nå en dag, så den er ikke lenger en endelig automat. [`automat.ts`](entydig/automat.ts) følger beviset, også med godtakelser av hvert eldre svar, og stemmer med modellen for alle 1 782 684 forløp på opptil fire dager (kjørt).

**6. Hva B bygger på.** *Bevist uten andre forutsetninger enn definisjonene:* At forholdet ble gitt opp dag d, leser bare utsagn til og med dag d, og det samme gjelder at et svar ble godtatt. Senere brev kan legge til slike dager, men aldri ta bort en. En frafalt kravpost står derfor bare igjen når totalentreprenøren selv sier noe om den (krav 15).

*Bevist når tre krav er gitt:* (a) Rett etter at avslaget er godtatt, står ingen kravposter (OV-U144 punkt 2). (b) En kravpost kommer ikke tilbake uten et senere brev fra totalentreprenøren om den. (c) En kravpost de har sagt noe om senere, står til den trekkes eller erstattes. Da er B den eneste regelen for *hvilke kravposter* som står: (a) og (b) tar bort alt som ikke er nevnt siden, og (c) beholder resten.

**Dette er ikke et bevis for at B er riktig.** (b) er selve forskjellen på A og B, så svaret er gitt når (b) er valgt. OV-U146 punkt 1 sier det motsatte av (b). Beviset forutsetter også at det er klart hvilken versjon som er den siste, og hvilken påberopelse kravet er sendt under.

**11.** La G være godtakelsen av 80 000 kr og I en eldre innsigelse. G alene gir «avklart». G og I gir «ikke avklart». Legges G til først, krever 11 at kravet fortsatt er avklart når I kommer. Legges I til først, blir det aldri avklart. De samme brevene gir to svar. Beviset sier ikke hvilket krav som skal vike.

## Punktene fra Codex og bestillingen

De som er et forløp, er kjørt i [`moteksempler.ts`](entydig/moteksempler.ts), [`fasit.ts`](entydig/fasit.ts) (rad 39 til 44) eller [`automat.ts`](entydig/automat.ts). Den første modellen (`461fe13`) gir et annet svar i 10 av de 20 i `moteksempler.ts`.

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
| Automaten mister hvilket svar godtakelsen viser til | Feil i bevis 5. Modellen var riktig | Rettet. Tilstanden har dagen byggherren begynte å stå ved svaret |
| En ny påberopelse trekkes samme dag, men kravet står | Feil i definisjonen av samme dag | Rettet. Trekket sier hvilken påberopelse det gjelder |
| Rad 2, 13, 19 og 23 har to svar i vedtakene | Feil i fasiten | Rettet |
| Et trekk i en e-post er dokumentasjon | Mangler | Lagt til (rad 40). Vi foreslår ikke å endre det: Trekket kan sendes fra løsningen med dagens dato |
| Bevis 6 gir svaret på forhånd | Riktig innvending | Skrevet om til et valg mellom to hensyn |
| Ingen sum når én kravpost ikke er avklart | Feil i `saken.ts` | Rettet. Summen og det som ikke er avklart, står hver for seg |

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

**Ny påberopelse: en ny versjon eller en ny, tilknyttet sak?** I modellen er det en ny versjon. Den er «på nytt» når den forrige er gitt opp. Med en ny sak i stedet (antatt):

| | Ny versjon i samme sak | Ny, tilknyttet sak |
| --- | --- | --- |
| Et krav sendt mellom godtakelsen og den nye påberopelsen (rad 18) | Står | Blir igjen i den gamle saken |
| Et ja til den gamle påberopelsen etterpå | Betyr ikke noe | Åpner den gamle saken, så begge er åpne. Med C teller også begge kravene |
| De tidligere varslene | I samme sak | Må kunne vises til fra en annen sak |
| Brukeren | Ett sted, med hele historikken | To saker om det samme |

Målingen i kjernen gjøres i #3425.

**Endringsordren** er et utsagn fra byggherren og det andre filteret. Er totalentreprenøren uenig i den, tar de det opp i en ny sak (OV-U144 punkt 1, EO-U49 punkt 12 og 35).

**Plass til mer** (antatt, ikke prøvd): *Flere saker* er flere mengder, og summene går over dem. *Forsering* er noe totalentreprenøren legger fram som viser til et svar på fristkravet. *33.6.2* er de samme tre slagene med partene byttet om: Byggherren legger fram forespørselen, og totalentreprenøren svarer. Det trengs én regel til, at byggherren da ikke kan bruke 33.6.1.

## Vedtakene modellen strider mot

| Vedtak | Hva som må endres |
| --- | --- |
| **OV-U146 punkt 1** (SL-12 og SL-25) | «Kravet svaret gjelder, står også. Gjelder svaret forholdet, faller ingen krav bort.» Med B er kravene fra før godtakelsen frafalt, også når den legges til sist. Totalentreprenøren kan godta byggherrens beløp uten å sende kravet på nytt |
| **Merknaden til OV-U144** | «Er kravet falt bort, er det ikke noe å svare på.» Det må gjelde hva som kan sendes i løsningen. Et svar som er sendt, må kunne legges til |
| **OV-U144 punkt 3 og OV-U146 punkt 2** | «Krav som er falt bort, må sendes på nytt.» Legg til: eller totalentreprenøren godtar et svar byggherren gir etterpå. «Krav og enighet som er falt bort, gjelder ikke igjen» står, og er det avkallet gjør |
| **OV-U144 punkt 4** | «Det som en av partene har sendt en senere dag» må bli «det totalentreprenøren har sagt en senere dag». Byggherrens senere svar vises, men holder ikke kravet i live |
| **OV-U143** | Setningen om at registreringen ikke endrer det som alt står i saken |
| **OV-U123 punkt 14–17**, og OV-U102 og OV-U103 | Rekkefølgen brevene legges til i, og hva som er «utenfor rekken». Også punkt 16 om at en aksept bare gjelder det siste svaret: Har byggherren gjentatt det samme avslaget, er det det samme svaret, og godtakelsen av det første gjelder. Det følger av at bare en *endring* må godtas på nytt (utkast 9, punkt 4) |
| **MM-U60 punkt 3 og 19** | Vurderingen som fryses når et svar legges til. Teksten i et sendt brev er fortsatt frosset |
| **KA-U88 punkt 7 og 9**, og HF-U35 om punkt 10 | Å godta svaret er ikke å godta innsigelsen, og en del av svaret kan godtas. Avgjort 24.12 |
| **KA-U88 punkt 8** | Totalentreprenøren må kunne godta svaret på et krav som er frafalt |
| **OV-U115 punkt 25** | Enighet først når hele svaret er godtatt. Avgjort 24.12 |
| **OV-U115 punkt 23** | «Etter punkt 34.3.3 eller 34.4»: Det er ikke noe subsidiært beløp etter 34.4. Avgjort 24.12 |
| **MM-U43 punkt 9 og raden KA-40** | Et svar på et krav som er falt bort, registreres med datoen |

De fire første og KA-U88 punkt 8 er nye her. Resten følger av utkast 9 eller av [vurderingen i #3425](https://github.com/khjohns/endringsmeldinger/issues/3425#issuecomment-8034982994). Listen er ikke prøvd mot hele registeret.

*Med C slik den ble bestilt, måtte også* OV-U144 punkt 4, OV-U146 punkt 2, OV-U147, GR-U34 punkt 14, GR-U40 punkt 5 og KA-U92 endres.

## Reglene som må stå for seg

Det er fire. De følger ikke av definisjonene, og hver av dem er et valg eller kommer fra kontrakten.

| Nr. | Regelen | Kilden |
| --- | --- | --- |
| 1 | Følgen etter hver bestemmelse: tapt, begrenset eller ingen, og hva som er et varsel | Kontrakten, tabellen i vedtaket |
| 2 | Når løsningen spør på nytt | Valg, utkast 9 punkt 7 |
| 3 | Er forholdet gitt opp, er alt totalentreprenøren hadde sagt til da, gitt opp: påberopelsene og kravene. Det de selv sier senere, gjelder | OV-U144 punkt 2, KA-U51 punkt 4 og KA-U92. At det holder å godta et beløp, er ikke vedtatt |
| 4 | Endringsordren står og stenger saken | Punkt 31.3, OV-U144 punkt 1 |

De fire andre fra den første listen er ikke lenger egne regler. **Valgene er ikke borte, men de ligger i definisjonene:**

- *Svaret om et varsel følger varselet, og svaret på oppgjøret følger versjonen.* Det ligger i nøkkelen til spørsmålet.
- *Byggherren kan svare på nytt etter et godtatt avslag, men ikke etter et trekk* (OV-U146 punkt 2). Et trekk tar bort det det ble spurt om. En godtakelse er et svar på det.
- *Det siste avslaget kan godtas også etter at påberopelsen er utfylt* (KA-U92). Det er med i regel 3.
- *Samme dag* løses av hva brevet viser til. Sier en e-post ikke hvilken påberopelse som er gitt opp, er det den siste som var sendt før den dagen.

**Utenfor modellen:** Varslene kan ikke vises til etter at påberopelsen er trukket (OV-U148), og et avslag en forsering bygger på, kan ikke godtas (FO-U10). Begge gjelder hva som kan sendes.

**Den enkleste modellen vi har funnet, er D.** Da er å godta avslaget det samme som å trekke påberopelsen (kjørt). Den avviker bare der byggherren sier noe annet enn nei. Totalentreprenøren må da alltid påberope forholdet på nytt, og byggherrens ja betyr ikke noe før det er gjort. Vi anbefaler den ikke: Et ja kan være en endringsordre etter punkt 32.3, og den ville stått i en avsluttet sak. Den tar også fra totalentreprenøren kravet når de godtar et avslag byggherren alt har gått bort fra (rad 21). OV-U143, OV-U146 punkt 1 og 2 og OV-U147 måtte endres.

## Kjørt, og hvor langt

`./proev-alt.sh` i [`entydig/`](entydig/README.md) kjører alt på om lag 80 sekunder og feiler når noe ikke stemmer.

| Prøven | Omfang | Utfall |
| --- | --- | --- |
| Fasiten for forholdet, trekk, lukking og endringsordren | 51 forløp | 38 som ventet. I de 13 andre gir vedtakene to svar. B gir det ene i 12 av dem og ingen av dem i rad 35 |
| Kravposter uten et beløp | 20 forløp, og 18 461 med navn i stedet for beløp | Alle som ventet |
| Kravene for varslene og beløpene | 310 256 forløp med opptil fire brev, sju sett | Alle holder |
| Egenskapene for hele saken | 24 277 forløp: opptil tre brev med samme dag, og fire med hver sin | Tolv av tolv holder med B |
| Ett spørsmål om gangen | 1 782 684 forløp på opptil fire dager, og 139 319 på opptil tre der byggherren også sier det samme to ganger samme dag | Ingen avvik |
| Eksemplene, moteksemplene og de 121 radene fra beslutningstabellene | 62, 36 og 121 | 62, 36 og 101 som ventet. De 20 radene er forklart i [entydig.md](entydig.md) |
| Innlagte feil | 52 | Alle fanges |

**Ikke med:** 32.2 som varsel for forholdet i de kjørte forløpene, 33.6.2, forsering, flere saker, byggherren som krever, og at et varsel ikke kan være besvart før det er sendt. Den samme økta har skrevet fasiten, modellen og prøven. Codex har kontrollert rad 1 til 29 i fasiten mot vedtakene med sin egen fasit, og 22 av dem kan sammenlignes. Rad 30 til 44 og oppgjøret er ikke kontrollert av andre.

## Radene i fasiten Codex leste annerledes

Hvert vedtak er slått opp. *Vedtatt* er det vedtaket sier i dag, *endret 24.12* er svaret fra oppdragsgiver, og *modellen* er vårt valg.

| Rad | Hvem hadde rett | Hva raden er nå |
| --- | --- | --- |
| 30, 32, 34 og 42 | Codex. De var ikke uavgjort | **Vedtatt, med to svar:** Lagt til først er kravet falt bort og må sendes på nytt (OV-U144 punkt 3). Lagt til sist står det (OV-U146 punkt 1). Modellen gir ett av dem, uansett når det legges til: Det står når byggherren svarte etter avkallet (30, 34 og 42), og ikke når de svarte før (32) |
| 35 | Codex | **Vedtatt, med to svar:** Ingen eller begge kravpostene står. **Modellen:** Bare den totalentreprenøren har godtatt. Det er det eneste stedet modellen gir et svar ingen av vedtakene gir |
| O4 og O5 | Codex. OV-U115 punkt 1 og 5a sier ikke noe om det | **Ikke vedtatt.** Det følger av definisjonene. Ingen regel er laget for det, og valget trengs ikke |
| O11 og O13 | Codex | **Vedtatt:** Standpunktet til oppgjørsformen står (OV-U115 punkt 23). Valget om en egen form når varselet kom for sent, er tatt ut av modellen |
| O15 | Codex, om registeret | **Endret 24.12:** «For sent» etter 34.4 er en merknad. OV-U115 punkt 25 må endres |
| O19 | Codex, om registeret | **Endret 24.12:** Hver kravpost avklares for seg. OV-U115 punkt 25 må endres |

## Det en utvikler trenger i tillegg

**Tabellen.** Hvilke varsler en kravpost må bygge på, og hva som skjer når de kom for sent. Fristene og hvem som varsler, står i [vedtaket](vedtaket.md#tabellen).

| Kravposten | Bygger på | Følgen når innsigelsen er godtatt |
| --- | --- | --- |
| Alle i vederlagskravet | 34.1.2, unntatt når forholdet er påberopt som en endring (34.1.1) | Tapt |
| Særskilte utgifter | også 34.1.3 | Begrenset |
| Justerte enhetspriser | også 34.3.3 | Begrenset |
| Regningsarbeid | også 34.4 | Ingen. «For sent» er en merknad |
| Dager | 33.4, eller 33.6.2 når byggherren har spurt | Tapt |
| Dager, hver versjon | også 33.6.1, der versjonen selv er varselet | Begrenset |

Mangler et varsel som kravposten må bygge på, er kravet selv varselet. 32.2 gjelder forholdet og ingen kravpost.

**Identitet.**

- Hver påberopelse og hver versjon av et krav har en ID. En kravpost har den samme ID-en i alle versjonene (OV-U115 punkt 19, OV-U119).
- Et varsel er *brevet og bestemmelsen*. Det samme brevet etter to bestemmelser er to varsler.
- Et svar er *brevet og spørsmålet*. En godtakelse viser til ett svar. Gjør den ikke det, gjelder den det siste byggherren hadde sagt da.
- Viser et utsagn til noe som ikke var sagt samme dag eller før, eller kommer det fra feil part, teller det ikke. Det står som dokumentasjon.
- Datoen for et varsel kan rettes. Det endrer ingen svar, men løsningen spør på nytt.

**Et varsel uten et krav** er et eget utsagn. Byggherren kan svare på det med en gang, og svaret gjelder når kravet kommer. Det holder saken åpen til avkallet, ikke etter (OV-U147, rad 48 til 51). Et krav kan likevel vise til det etterpå (OV-U148, og valg 3 for et trekk, se [usikkert.md](usikkert.md)).

**Hva som kan sendes, og hva et sendt brev betyr,** er to ulike ting. Modellen er bare det siste.

| | Et brev som sendes fra løsningen | Et brev som er sendt og legges til |
| --- | --- | --- |
| **Hvilke regler gjelder?** | Reglene for hva som kan sendes. De leser hva som står nå | Ingen av dem. Brevet betyr det det sier, på datoen det ble sendt (OV-U143) |
| Etter et godtatt avslag | Totalentreprenøren kan godta et nytt svar på beløpet, eller påberope forholdet på nytt og kreve (OV-U144 punkt 3). Byggherren kan svare på forholdet (OV-U146 punkt 2) | Et krav fra dagen etter står, også uten en ny påberopelse (SL-03) |
| Etter et trekk | Byggherren har ikke noe å svare på (OV-U146 punkt 2) | Svaret vises og betyr ikke noe |
| Et varsel byggherren ikke har svart på | Byggherren må svare på det før de svarer på kravet | Spørsmålet kan stå åpent |
| Et svar på en eldre versjon | Kan ikke godtas når en ny versjon står (KA-U88 punkt 8) | Betyr ikke noe så lenge den nye versjonen står |
| Trekk | Sendes fra løsningen | Dokumentasjon (OV-U123 punkt 3) |
| Etter en endringsordre som omfatter saken | Ingenting unntatt innlegg og dokumentasjon (EO-U49 punkt 12) | Dokumentasjon, uansett dato (SL-15) |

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
