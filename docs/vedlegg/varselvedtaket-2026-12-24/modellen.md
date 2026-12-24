# Modellen for hele saken

24.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462)). Forsøk, ikke vedtak. Fila skal kunne leses alene. Koden er [`entydig/saken.ts`](entydig/saken.ts), 181 linjer, med de samme navnene. Teksten som skal vedtas, er [utkast 10](vedtaket.md).

Hver påstand er merket **bevist**, **kjørt** eller **antatt**. Sammenligningen med reglene som ble forkastet, står i [utgaven fra før svaret 24.12](https://github.com/khjohns/endringsmeldinger/blob/ee8f33964/docs/vedlegg/varselvedtaket-2026-12-24/modellen.md).

## Kort

En sak er en mengde utsagn med avsender og dato. Det er tre slag:

1. **Totalentreprenøren legger fram** en påberopelse, et varsel eller et krav, i versjoner, eller trekker en versjon.
2. **Byggherren svarer** på ett spørsmål.
3. **Totalentreprenøren godtar** ett bestemt svar.

To ting virker på hele saken. Begge er filtre foran resten av modellen:

> **Avkallet.** Når totalentreprenøren godtar avslaget på forholdet, er kravene og svarene på dem strøket til og med den dagen. Det som sies senere, gjelder.

> **Endringsordren.** En endringsordre som omfatter saken, er det som gjelder for den. Alt annet er dokumentasjon, uansett dato.

Resten er ett mønster: **En kravpost er avklart når alt den bygger på, er avklart: forholdet, varslene og oppgjøret.** Ingen definisjon leser rekkefølgen av brevene.

## Definisjonene

**Mengden S.** Et utsagn har en avsender, en dag og et innhold. Et utsagn teller når det kommer fra den parten det hører til, og det det viser til, var sagt samme dag eller før. Et trekk i et brev sendt utenfor løsningen er dokumentasjon og teller ikke (OV-U123 punkt 3 og 4, SL-21).

**Spørsmålene.** Hvert svar og hver godtakelse gjelder ett av dem:

| Spørsmålet | Nøkkelen | Svaret |
| --- | --- | --- |
| Gir forholdet rett til noe? | påberopelsen | ja, nei eller «frafaller pålegget» |
| Kom varselet i tide? | varselet og kravposten. For 32.2 bare varselet | ja, eller nei (en *innsigelse*) |
| Hvordan skal kravposten gjøres opp når nøyaktig varslene F kom for sent? | versjonen av kravet, kravposten og F. En oppgjørsform gjelder uansett F | en fast sum, dager, enhetspriser, justerte enhetspriser eller regningsarbeid. «Gi oss et tilbud» er ikke et oppgjør og kan ikke godtas (OV-U115 punkt 5a og 25) |

Nevner byggherren ikke en kravpost når de svarer om et varsel, gjelder det alle som bygger på varselet, også nye.

**For ett spørsmål q:**

| Navn | Definisjon |
| --- | --- |
| **nå(q)** | Det byggherren sa om q den siste dagen de svarte. Er det to ulike ting, er q *ikke avklart*, og begge vises |
| **står ved(x)** | Byggherren har ikke sagt noe annet om q enn svaret x, fra og med dagen x ble gitt |
| **godtatt(q)** | Totalentreprenøren har godtatt et svar x på q, x var gitt samme dag eller før, og byggherren står ved x |
| **enig(q)** | nå(q), når det er det som er krevd, eller når q er godtatt. Ellers ingen |

**For forholdet:**

| Navn | Definisjon |
| --- | --- |
| **gitt opp på dag d** | Totalentreprenøren trakk påberopelsen dag d, eller godtok dag d det siste avslaget, og byggherren sto da ved det. Det gjelder påberopelsen brevet gjelder, og alle som var sendt før dag d |
| **strøket** | Er forholdet gitt opp på dag d, er kravene og svarene på dem til og med d ikke med i mengden lenger. En godtakelse faller bort med svaret den gjelder. Er forholdet påberopt på nytt dag d, står kravene fra den dagen. Er påberopelsen eller kravet *trukket*, er alle svar på det strøket |
| **forholdet** | Er den siste påberopelsen ikke gitt opp: det byggherren sier nå om den, eller *venter på svar*. Er den trukket: *trukket*. Er avslaget godtatt: *enige om avslaget* så lenge byggherren står ved det, og ellers det byggherren sier nå |
| **gir rett** | *Ja* når byggherren har godkjent forholdet eller frafalt pålegget, uten en innsigelse mot varselet etter 32.2. *Nei* når partene er enige om avslaget, eller påberopelsen er trukket. *Tapt* når innsigelsen etter 32.2 er godtatt. Da er alle kravpostene tapt. Ellers ikke avklart. Et frafall gjelder også en ny påberopelse, til byggherren svarer på den (GR-U34 punkt 12) |

**For en kravpost p i den siste versjonen av det som står igjen:**

| Navn | Definisjon |
| --- | --- |
| **V(p)** | Varslene kravet sier at p bygger på. Er ingen av dem etter bestemmelsen som krever varsel, er kravet selv også et varsel. For dager er kravet dessuten alltid et varsel etter 33.6.1 |
| **G(p)** | Varslene i V(p) som byggherren nå har en innsigelse mot. Etter 34.4 er det en merknad og ikke en innsigelse |
| **tapt(p)** | Innsigelsen mot alle varslene i V(p) etter én og samme bestemmelse som gir tap, er godtatt |
| **enige hvis(p)** | Det partene er enige om hvis forholdet gir rett: 0 når p er tapt. Ingen når en innsigelse i G(p) er åpen eller ikke avklart. Ellers enig(oppgjøret når nøyaktig G(p) kom for sent) |
| **avklart(p)** | enige hvis(p) når forholdet gir rett. 0 når p er tapt. Ellers ingen |
| **åpen sak** | Noe er krevd eller varslet, eller forholdet er verken trukket eller et avslag partene er enige om (OV-U147). Et godtatt svar på et strøket krav er ikke et krav |

Summen er de avklarte faste summene lagt sammen. **Fristen** regner også med dager partene er enige om mens forholdet er omstridt (GR-U39), men ikke når forholdet ikke gir rett (GR-U34 punkt 12).

**Løsningen spør** om varselet når svaret mangler eller ikke er avklart, og når totalentreprenøren en senere dag enn svaret har latt kravposten bygge på et nytt varsel, rettet datoen eller påberopt forholdet på nytt etter at det ble gitt opp.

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
| Byggherren sier et beløp samme dag som avslaget godtas | Strøket. Det må sies igjen, som et krav fra samme dag (SL-08) |
| Byggherren *godkjenner forholdet* samme dag som avslaget godtas | Avkallet virker ikke. Byggherren sto ikke lenger ved avslaget, så det var ikke noe å godta. Kravet står |
| To kravposter og en frist, og bare én av dem godtas etterpå | De andre er fortsatt strøket |
| Trekk av bare kravet | Et svar på det kan ikke godtas etterpå, og det forrige kravet kommer ikke tilbake |

**Bevist:** Det som er krevd, svart og godtatt om kravene til og med dag d, finnes ikke i mengden de andre definisjonene leser. Ingen av dem kan derfor gi det tilbake, uansett hva partene sier senere. Beviset trenger ikke vite hva definisjonene er. Prøven bytter ut det som var krevd, fjerner svarene og godtakelsene, legger til en versjon fra før avkallet, og får det samme svaret (kjørt, 24 277 forløp).

**Kjørt med koden fra kryssprøven** (reglene den sammenligner med, er skrevet om til den nye formen): Modellen er enig med målingen i flere forløp enn før (11 827 mot 11 821 om vederlag, og 22 704 mot 22 692 om frist), og resten av de tallene er de samme. I de 30 korte forløpene der et beløp godtas etter avkallet, er kjernen i dag uenig med modellen i 12. Før var det alle 30.

**Et valg vi tok:** Når byggherren endrer et beløp som ble godtatt etter avkallet, kunne vi sagt at 250 000 kr er krevd. Det trenger en regel til, om at å godta er å kreve. Vi valgte det enkleste. 75 % sikker. Det koster at totalentreprenøren må sende et nytt krav hvis de vil holde på de 250 000 kr.

**Avgjort av oppdragsgiver 24.12** ([svaret](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8037954883)): Et krav totalentreprenøren har gitt opp, kommer ikke tilbake fordi byggherren svarer på det.

## Forholdet er en forutsetning for beløpet

Oppdragsgiver pekte på at «250 000 kr» uten et ja til forholdet kan være et subsidiært svar. Det er det alltid, til byggherren har sagt ja. Modellen viste likevel beløpet som avklart. Nå er forholdet en forutsetning på samme måte som varselet, og «subsidiært» trengs ikke som begrep:

| Etter at avslaget er godtatt 20. februar | Partene er enige om | Avklart | Saken |
| --- | --- | --- | --- |
| Byggherren sier 250 000 kr. Det godtas | 250 000 kr hvis forholdet gir rett | Nei | Avsluttet |
| «Fortsatt nei, men 250 000 kr hvis det var en endring.» Det godtas | Det samme | Nei | Avsluttet |
| … og byggherren godkjenner så forholdet | 250 000 kr | 250 000 kr, uten et nytt brev om beløpet | Åpen |
| Totalentreprenøren krever 300 000 kr på nytt, og byggherren godtar beløpet | 300 000 kr hvis forholdet gir rett | Nei | Åpen, for noe er krevd |

Alt er kjørt (rad 52 til 60 i [fasiten](entydig/fasit.ts)).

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
| 12 | Vedtaksteksten sier det samme som modellen | Kjørt for utkast 10 med to lesere ([entydig.md](entydig.md#runde-5-og-6-utkast-10)) |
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

**6. Det strøkne kommer ikke tilbake.** At forholdet ble gitt opp dag d, leser bare utsagn til og med dag d. Senere brev kan legge til slike dager, men aldri ta bort en. En strøket kravpost står derfor bare igjen når totalentreprenøren selv sier noe om den etter dag d (krav 15). *Unntatt* er at et eldre brev legges til og viser at byggherren alt hadde gått bort fra avslaget. Da var det aldri gitt opp.

**11.** La G være godtakelsen av 80 000 kr og I en eldre innsigelse. G alene gir «avklart». G og I gir «ikke avklart». Legges G til først, krever 11 at kravet fortsatt er avklart når I kommer. Legges I til først, blir det aldri avklart. De samme brevene gir to svar. Beviset sier ikke hvilket krav som skal vike.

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

## Vedtakene modellen strider mot

| Vedtak | Hva som må endres |
| --- | --- |
| **OV-U146 punkt 1** (SL-12 og SL-25) | «Kravet svaret gjelder, står også. Gjelder svaret forholdet, faller ingen krav bort.» Kravene er strøket også når godtakelsen legges til sist (avgjort 24.12) |
| **Merknaden til OV-U144** | «Er kravet falt bort, er det ikke noe å svare på.» Det må gjelde hva som kan sendes i løsningen. Et svar som er sendt, må kunne legges til |
| **OV-U144 punkt 3 og OV-U146 punkt 2** | «Krav som er falt bort, må sendes på nytt.» Legg til: eller totalentreprenøren godtar et svar byggherren gir etterpå. «Krav og enighet som er falt bort, gjelder ikke igjen» står, og er det avkallet gjør |
| **OV-U144 punkt 4** | «Det som en av partene har sendt en senere dag» må bli «det totalentreprenøren har sagt en senere dag». Byggherrens senere svar vises, men holder ikke kravet i live |
| **OV-U143** | Setningen om at registreringen ikke endrer det som alt står i saken |
| **OV-U123 punkt 14–17**, og OV-U102 og OV-U103 | Rekkefølgen brevene legges til i, og hva som er «utenfor rekken». Også punkt 16 om at en aksept bare gjelder det siste svaret: Har byggherren gjentatt det samme avslaget, er det det samme svaret, og godtakelsen av det første gjelder. Det følger av at bare en *endring* må godtas på nytt (punkt 3) |
| **MM-U60 punkt 3 og 19** | Vurderingen som fryses når et svar legges til. Teksten i et sendt brev er fortsatt frosset |
| **KA-U88 punkt 7 og 9**, og HF-U35 om punkt 10 | Å godta svaret er ikke å godta innsigelsen, og en del av svaret kan godtas. Avgjort 24.12 |
| **KA-U88 punkt 8** | Totalentreprenøren må kunne godta svaret på et krav som er frafalt |
| **OV-U148 og KA-U51 punkt 4** | Et trekk tar ikke med varslene. Avgjort 24.12 (valg 3) |
| **OV-U115 punkt 25** | Enighet først når hele svaret er godtatt. Avgjort 24.12 |
| **OV-U115 punkt 23** | «Etter punkt 34.3.3 eller 34.4»: Det er ikke noe subsidiært beløp etter 34.4. Avgjort 24.12 |
| **MM-U43 punkt 9 og raden KA-40** | Et svar på et krav som er falt bort, registreres med datoen |

De fire første og KA-U88 punkt 8 er nye her. Resten følger av utkast 9 eller av [vurderingen i #3425](https://github.com/khjohns/endringsmeldinger/issues/3425#issuecomment-8034982994). Listen er ikke prøvd mot hele registeret.


## Reglene som må stå for seg

Det er fem. De følger ikke av definisjonene, og hver av dem er et valg eller kommer fra kontrakten.

| Nr. | Regelen | Kilden |
| --- | --- | --- |
| 1 | Følgen etter hver bestemmelse: tapt, begrenset eller ingen, og hva som er et varsel | Kontrakten, tabellen i vedtaket |
| 2 | Når løsningen spør på nytt | Valg, utkast 10 punkt 13 |
| 3 | Avkallet | OV-U144 punkt 2, KA-U51 punkt 4, KA-U92 og oppdragsgiver 24.12 |
| 4 | Endringsordren | Punkt 31.3, OV-U144 punkt 1 |
| 5 | Dagene som regnes med i fristen mens forholdet er omstridt | GR-U39 |

**Utenfor modellen:** Et avslag en forsering bygger på, kan ikke godtas (FO-U10). Det gjelder hva som kan sendes.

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

## Kjørt, og hvor langt

`./proev-alt.sh` i [`entydig/`](entydig/README.md) kjører alt på om lag ett minutt og feiler når noe ikke stemmer.

| Prøven | Omfang | Utfall |
| --- | --- | --- |
| Fasiten for forholdet, trekk, lukking og endringsordren | 64 forløp i to rekkefølger | Alle som ventet |
| Kravposter uten et beløp | 20 forløp, og 18 461 med navn i stedet for beløp | Alle som ventet |
| Kravene for varslene og beløpene | 310 256 forløp med opptil fire brev, sju sett | Alle holder |
| Egenskapene for hele saken | 24 277 forløp: opptil tre brev med samme dag, og fire med hver sin | Tretten av tretten holder |
| Ett spørsmål om gangen | 1 782 684 forløp på opptil fire dager, og 139 319 på opptil tre der byggherren også sier det samme to ganger samme dag | Ingen avvik |
| Eksemplene, moteksemplene og de 121 radene fra beslutningstabellene | 62, 46 og 121 | 62, 46 og 101 som ventet. De 20 radene er forklart i [entydig.md](entydig.md) |
| Innlagte feil | 61 | Alle fanges |

**Ikke med:** 33.6.2, forsering (dagene det forseres for, er dem byggherren har avslått, ikke dem som ikke er avklart), flere saker, om et beløp i endringsordren er avtalt eller bare tilbudt, hvem saken venter på, visningen av en tidligere enighet, byggherren som krever, og at et varsel ikke kan være besvart før det er sendt. Den samme økta har skrevet fasiten, modellen og prøven. Codex har kontrollert rad 1 til 29 i fasiten mot vedtakene med sin egen fasit, og 22 av dem kan sammenlignes. Codex har også lest rad 30 til 42 og oppgjøret mot vedtakene. Rad 45 til 62 er ikke kontrollert av andre.

## Forholdet til vedtaksteksten

[Utkast 10](vedtaket.md) sier det samme som modellen. Punkt 1 til 8 er hele saken: utsagnene, svaret, godtakelsen, versjonene, forholdet, avkallet og endringsordren. Punkt 9 til 13 er varslene og når noe er avklart. Om to nye lesere forstår det likt, står i [entydig.md](entydig.md#runde-5-og-6-utkast-10).
