# Register over svar og føringer fra oppdragsgiver i #3462 og #3498, 24.12–26.12.2026

Skrevet rett fra alle.json, før orkestratorens liste (8067156071) og utkast 15 ble lest. Rettet etter [kontrollen fra Codex](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068501324) 25.12, der hvert funn er prøvd mot kommentaren. Bare spørsmålene 41 og 42 er hentet fra 8067156071. TE = totalentreprenøren, BH = byggherren.

Numrene 1–73 er serien fra 25.12, og 74–83 er fra 26.12. V30–V37 er arbeidsvalg orkestratoren la fram i spørsmålsverktøyet 26.12. 50 gjelder Dafny og står i #3498. Numrene 24-x er mine egne for 24.12 (de hadde bare løse numre). 25-Fx er føringer uten nummer. 14 var ikke et spørsmål, og 37 ble aldri besvart (falt bort med 30 og 39 A).

**157 poster:** gjelder: 101, gjelder delvis: 26, erstattet: 27, uklart: 2, føring/bestilling: 1.

Issuet selv har to føringer fra 24.12, ordrett, som gjelder: «[…] er modellen og vedtak tydelig nok? Eventuelt fortsatt noen svakheter i arkitekturen rundt dette?» og «[…] kan dette gjøres enklere, mer prinsipielt? I tillegg bør det ha review fra Codex, og også Fable etter hvert. Med andre ord: dette er ingen alminnelig vedtaksføring». De er ikke talt med.

## 24-1 Regningsarbeid senere

- **Svaret:** [8023311449](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8023311449) · **Spørsmålet:** – (føring)
- **Spørsmål:** Ingen.
- **Alternativer:** –
- **Ordrett:** «Merk for regningsarbeid: modellen bør støtte at TE kan sende regningsarbeid etter 30.1.1 og BH kan gjøre gjeldende at disse er fremlagt for sent. Vi har ikke det per nå, men trolig aktuelt senere»
- **Begrunnelse eller forbehold:** «Vi har ikke det per nå». Henvisningen «30.1.1» er lest som 30.3.1/30.3.2 av orkestratoren.
- **Status:** gjelder. Bekreftet av 24-14a (utenfor nå).
- **Regelen:** Modellen bør senere støtte at TE sender oppgaver over regningsarbeid, og at BH gjør gjeldende at de kom for sent. Det bygges ikke nå. At formatet må tåle det, er en teknisk utledning.

## 24-2 VS-U141

- **Svaret:** [8023814581](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8023814581) · **Spørsmålet:** samme (stilt i spørsmålsverktøyet)
- **Spørsmål:** Skal posten med de tretten svarene føres for seg i #3461?
- **Alternativer:** Anbefalt: ta den ut
- **Ordrett:** «Ta den ut (anbefalt)»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Arbeidsvalg.
- **Regelen:** De tretten svarene fra tidligere 24.12 føres rett i det nye vedtaket, ikke i en egen post.

## 24-3 Punkt 34.4

- **Svaret:** [8024895591](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8024895591) · **Spørsmålet:** samme
- **Spørsmål:** Trengs reglene for innsigelsen når kontrakten ikke gir noen følge av sent varsel om regningsarbeid?
- **Alternativer:** Bare en merknad (anbefalt): står i brevet, stopper verken svaret eller enigheten / fulle regler
- **Ordrett:** «Bare en merknad (anbefalt)»
- **Begrunnelse eller forbehold:** Presisert av 24-10f.
- **Status:** gjelder. Presisert, ikke endret.
- **Regelen:** At varselet etter 34.4 kom for sent, er en merknad som ikke endrer beløpet eller hindrer at svaret godtas.

## 24-4 Hensynene

- **Svaret:** [8024895591](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8024895591) · **Spørsmålet:** samme
- **Spørsmål:** Skal partene si det uttrykkelig (hva innsigelsen gjelder)?
- **Alternativer:** Ikke gjengitt
- **Ordrett:** «Litt usikker på dette. Flere hensyn å veie opp mot hverandre etter prioritet (du kan være uenig): riktighet (rettslig), brukervennlighet, kompleksitet (i kode). Kanskje best å se alternativer illustrert?»
- **Begrunnelse eller forbehold:** «du kan være uenig»
- **Status:** gjelder. En føring, og oppdragsgiver er åpen for uenighet.
- **Regelen:** Valg avveies i rekkefølgen rettslig riktighet, brukervennlighet, kompleksitet i koden, og alternativer vises helst illustrert.

## 24-5 Innsigelsen følger varselet (C)

- **Svaret:** [8025553244](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8025553244) · **Spørsmålet:** [8025059896](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8025059896)
- **Spørsmål:** Skal byggherren svare én gang på hvert varsel, slik at svaret følger varselet også til nye kravposter?
- **Alternativer:** C (valgt) med sju punkter. De andre: dagens regel og tabellen på to ganger to
- **Ordrett:** «Ja C, men la oss også kvalitetssikre med Codex og Fable i hvert fall før det implementeres»
- **Begrunnelse eller forbehold:** Kvalitetssikring med Codex og Fable før bygging.
- **Status:** gjelder delvis. 39 A gjør innsigelsen til en del av svaret, så punkt 1 (følger varselet av seg selv) og 2 er erstattet. Det som står: punkt 3 (egen dato for innsigelse mot et annet varsel, begge datoene i brevet), 4 («i tide» om et varsel gir ikke opp innsigelsen mot et annet), 5 (BH svarer for den nye kravposten med en gang; følger nå av at hele kravet besvares, 36 B og 39 A), 6 (to grunner er to varsler, jf. 8 A) og 7 (TE sier varselet for hver kravpost i hver versjon, utfylt fra forrige). Forbeholdet om Codex og Fable står.
- **Regelen:** TE sier i hver versjon hvilket varsel hver kravpost bygger på, og hvert varsel vurderes for seg med sin egen dato.

## 24-6.1 TE sier hvilket varsel

- **Svaret:** [8027588687](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8027588687) · **Spørsmålet:** framlegging.md på e00a146 (docs/vedlegg/varselvedtaket-2026-12-24/)
- **Spørsmål:** Skal TE si hvilket varsel kravet bygger på, for alle bestemmelsene? Krav 2. juni, e-post av 12. mai lagt til 1. juli
- **Alternativer:** A (anbefalt): ja / B: eldste brev er varselet
- **Ordrett:** «Hvorfor 2a A? De andre ser ok ut som anbefalt» (= A)
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Støttet av 15 A, 33 A og 8 A.
- **Regelen:** TE velger selv hvilket varsel en kravpost bygger på. Løsningen utleder det ikke av datoene.

## 24-6.2a Må BH svare om innsigelsen

- **Svaret:** [8027588687](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8027588687), og det andre sitatet i [8028274470](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8028274470) · **Spørsmålet:** framlegging.md på e00a146 (docs/vedlegg/varselvedtaket-2026-12-24/)
- **Spørsmål:** Må BH svare om innsigelsen når en e-post som godtar 80 000 kr uten å nevne den, legges til?
- **Alternativer:** A (først anbefalt): nei / B (anbefalt etter spørsmålet): ja, «Den står» fylt ut
- **Ordrett:** «Ja, «Den står» er fylt ut (anbefalt)». Senere: «2a B. Men blir litt usikker når anbefalingen endrer seg etter et enkelt spørsmål. Hva er fortsatt uklart (selv om jeg har sagt ok)??»
- **Begrunnelse eller forbehold:** Uttrykt usikkerhet.
- **Status:** erstattet. 24-10e (trenger ikke bekrefte), så 38 A og 39 A: dokumentet virker ikke av seg selv.
- **Regelen:** (bortfalt) Byggherren måtte bekrefte innsigelsen når et brev ble lagt til.

## 24-6.2b Når er innsigelsen gitt opp

- **Svaret:** [8027588687](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8027588687) · **Spørsmålet:** framlegging.md på e00a146 (docs/vedlegg/varselvedtaket-2026-12-24/)
- **Spørsmål:** Fra hvilken dag er innsigelsen gitt opp: 20. eller 23. november?
- **Alternativer:** A (anbefalt): BH sier om det står i brevet, ellers dagen det ble sagt / B: alltid e-postens dato
- **Ordrett:** «De andre ser ok ut som anbefalt» (= A)
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. Frafall skjer nå ved et nytt svar (39 A), som virker fra det sendes. Tanken om at BH sier hva som sto i e-posten, og at datoen vises, lever i 38 A-presiseringen.
- **Regelen:** Byggherren sier selv om noe følger av e-posten, og brevet viser da datoen.

## 24-6.3 / 24-7.3 Varsler fra før et trekk

- **Svaret:** [8028274470](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8028274470) · **Spørsmålet:** [8027847178](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8027847178) og framlegging.md på e00a146 (docs/vedlegg/varselvedtaket-2026-12-24/)
- **Spørsmål:** Kan varselet av 22. februar brukes når påberopelsen er trukket 1. april og sendt på nytt 10. april?
- **Alternativer:** A (anbefalt): ja, trekket vises / B: nei, som svart 23.12
- **Ordrett:** «A: Ja, trekket vises (anbefalt)»
- **Begrunnelse eller forbehold:** Alternativet sa: «Trekket står med datoen ved varselet. Byggherren blir spurt og kan svare at trekket også gjaldt varselet. Løsningen avgjør ikke hvem som har rett.»
- **Status:** gjelder. Ingen senere svar strider mot det. 33 A trekker i samme retning.
- **Regelen:** Et varsel kan brukes etter at påberopelsen er trukket. Trekket vises med datoen ved varselet, og byggherren kan si at det også gjaldt varselet.

## 24-6.4 / 24-7.4 Eldre brev etter enighet

- **Svaret:** [8028274470](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8028274470) · **Spørsmålet:** [8027847178](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8027847178) og framlegging.md på e00a146 (docs/vedlegg/varselvedtaket-2026-12-24/)
- **Spørsmål:** Regnes enigheten på nytt når et eldre brev legges til?
- **Alternativer:** A (valgt først): regnes på nytt, unntatt når totalentreprenøren selv har godtatt i løsningen / B (valgt sist, anbefalt): den står, med merknad
- **Ordrett:** «B: Den står, med merknad (anbefalt)» (erstattet A gitt i 8027588687)
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. At utfallet står når et eldre dokument legges til, er ført videre i hovedlinjen (24-17, 24-20.1) og 38 A. Merknaden slik den var utformet, er erstattet.
- **Regelen:** (ført videre i 38 A) Et eldre dokument endrer ikke det partene er kommet til i brevene.

## 24-6.5 «Dette sier du også ja til»

- **Svaret:** [8027588687](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8027588687) · **Spørsmålet:** framlegging.md på e00a146 (docs/vedlegg/varselvedtaket-2026-12-24/)
- **Spørsmål:** Fem punkter: endret varsel for en kravpost gir nytt spørsmål, rettet varseldato gir nytt spørsmål, BH kan med en gang si at svaret på forespørselen (33.6.2) kom for sent, utvidet innsigelse får egen dato, gjentakelse rører ikke kravposten som er holdt utenfor
- **Alternativer:** Ja / stoppe hvert punkt
- **Ordrett:** Omfattet av «De andre ser ok ut som anbefalt»
- **Begrunnelse eller forbehold:** Godtatt samlet, ikke kommentert enkeltvis.
- **Status:** gjelder delvis. Punkt 1, 2, 4 og 5 dekkes nå av at hvert svar er fullstendig (39 A). At BH kan si fra om 33.6.2 før kravet kommer, står og stemmer med 47 B. Egen dato for hver innsigelse står (38 A-presiseringen).
- **Regelen:** Byggherren kan si at svaret på forespørselen kom for sent før kravet med dager er sendt, og hver innsigelse har datoen den først ble gjort.

## 24-8 Tidligere svar er ikke fasit

- **Svaret:** [8031733701](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8031733701) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Det ble gjort en kontroll mot mine tidligere svar. Men er det gitt at mine tidligere svar var korrekte? Avvik mine tidligere svar fra anbefalingene som ble gitt etter en svært inngående runde med vurdering av hvordan vedtakene burde være?»
- **Begrunnelse eller forbehold:** Formulert som spørsmål.
- **Status:** gjelder. Gjentatt 25.12 om dagens vedtak (25-F7).
- **Regelen:** Et tidligere svar er et alternativ som vises, ikke et bevis for at regelen er riktig.

## 24-9 Matematikken

- **Svaret:** [8032852601](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8032852601) · **Spørsmålet:** – (føring); også 8033818523 og 8033923274
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «[…] kan dette utledes rent matematisk for å finne to streker under svaret?» · «Matematikken er ikke helt robust da det oppdages nye svakheter?» · «Det st BH "slipper " unna dr til syvende og sist et avtalerettslig spørsmål som løsningen ikke avgjør. Noe løses ved å bare oppgi at enigheten er oppfalt etter at brev ble lagt til, enkelt nok. Men hvis mulig er en matematisk og robust modell å foretrekke»
- **Begrunnelse eller forbehold:** «hvis mulig»
- **Status:** gjelder. Fulgt opp av 25-F3 og 42.
- **Regelen:** Om en part er bundet, er avtalerett og avgjøres ikke av løsningen. Logikken skal helst kunne bevises.

## 24-9b Forslaget om brevene og utfallet

- **Svaret:** [8034626533](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8034626533) · **Spørsmålet:** samme
- **Spørsmål:** Skal et brev bare bygge på det avsenderen har valgt, og et utfall bare vises når uttrykkelige vilkår er oppfylt?
- **Alternativer:** –
- **Ordrett:** «Legg det inn som forslag. Greit å prøve det mot feks brevene eller varsler (når disse er "ferdig ") før vi legger det til grunn»
- **Begrunnelse eller forbehold:** Skal prøves først.
- **Status:** uklart. Ikke besvart etterpå som eget spørsmål. Første del ligger nær 24-17 punkt 3.
- **Regelen:** Forslaget er ikke lagt til grunn før det er prøvd.

## 24-10a TE sier selv om innsigelsen godtas

- **Svaret:** [8036089075](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8036089075) · **Spørsmålet:** framlegging-9.md på 461fe13 (docs/vedlegg/varselvedtaket-2026-12-24/) punkt 1
- **Spørsmål:** BH: for sent, men 300 000 kr hvis i tide. TE: «Vi godtar 300 000 kr». Er innsigelsen godtatt?
- **Alternativer:** Anbefalt: nei, TE sier det selv / dagens: ja
- **Ordrett:** «Ja til alt når det gjelder valgene om varsler med en rettelse om Regningsarbeid […]»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet. 30 (8064494872): «Hvis godtar, er TE egentlig enig at kravet er varslet for sent.»
- **Regelen:** (bortfalt) Å godta beløpet var ikke å godta innsigelsen.

## 24-10b Bare det som er avklart, regnes med

- **Svaret:** [8036089075](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8036089075) · **Spørsmålet:** framlegging-9.md på 461fe13 (docs/vedlegg/varselvedtaket-2026-12-24/) punkt 2
- **Spørsmål:** 10 dager hvis varselet kom i tide: er de med i fristen?
- **Alternativer:** Anbefalt: nei
- **Ordrett:** «Ja til alt når det gjelder valgene om varsler med en rettelse om Regningsarbeid […]»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. For fristen erstattet av 24-13 og 24-14b (bare endringsordren). At et tall med en åpen forutsetning ikke er med i summen, er ikke fraveket.
- **Regelen:** Et beløp som forutsetter at en innsigelse ikke fører fram, regnes ikke med som godtatt.

## 24-10c BH kan åpne et avklart krav

- **Svaret:** [8036089075](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8036089075) · **Spørsmålet:** framlegging-9.md på 461fe13 (docs/vedlegg/varselvedtaket-2026-12-24/) punkt 3
- **Spørsmål:** Kan BH 5. desember for første gang si at varselet kom for sent etter at TE godtok 80 000 kr 12. november?
- **Alternativer:** Anbefalt: ja, og løsningen sier fra / låses
- **Ordrett:** «Ja til alt når det gjelder valgene om varsler med en rettelse om Regningsarbeid […]»
- **Begrunnelse eller forbehold:** Begrunnelsen var 24-9: avtalerett.
- **Status:** gjelder delvis. BH kan åpne et avklart krav med et nytt svar. 30 B gjelder hva TE godtar og opphever det ikke, og 21 B og svaret på 30 («svare på kravet på nytt») forutsetter det. Situasjonen «eldre brev legges til» er borte (38 A).
- **Regelen:** Byggherren kan sende et nytt svar også etter en godtakelse, og løsningen sier da at det ikke lenger er sammenfall.

## 24-10d Hver kravpost avklares for seg

- **Svaret:** [8036089075](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8036089075) · **Spørsmålet:** framlegging-9.md på 461fe13 (docs/vedlegg/varselvedtaket-2026-12-24/) punkt 4
- **Spørsmål:** P1 60 000 kr med innsigelse, P2 40 000 kr uten: er P2 avklart?
- **Alternativer:** Anbefalt: ja / dagens: først når hele svaret er godtatt
- **Ordrett:** «Ja til alt når det gjelder valgene om varsler med en rettelse om Regningsarbeid […]»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet. «30 B» (8065666325): ingen enighet før hele svaret er godtatt.
- **Regelen:** (bortfalt) Kravpostene kunne avklares enkeltvis.

## 24-10e BH trenger ikke bekrefte innsigelsen

- **Svaret:** [8036089075](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8036089075) · **Spørsmålet:** framlegging-9.md på 461fe13 (docs/vedlegg/varselvedtaket-2026-12-24/) punkt 5
- **Spørsmål:** Trengs «Den står»?
- **Alternativer:** A (anbefalt): nei / B: ja
- **Ordrett:** «Ja til alt når det gjelder valgene om varsler med en rettelse om Regningsarbeid […]»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet. 39 A: hvert svar tar stilling til hvert varsel, og kan ikke sendes før det er gjort.
- **Regelen:** (bortfalt) Innsigelsen sto uten at byggherren gjentok den.

## 24-10f Regningsarbeid (34.4), rettet

- **Svaret:** [8036089075](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8036089075) · **Spørsmålet:** framlegging-9.md på 461fe13 (docs/vedlegg/varselvedtaket-2026-12-24/) «Dette er også endret»
- **Spørsmål:** Hva når BH vil gjøre en følge gjeldende etter 34.4?
- **Alternativer:** På siden: de svarer på beløpet
- **Ordrett:** «[…] Regningsarbeid (punkt 34.4): konkret innsigelse (ut over at det er varslet for sent) gis i begrunnelsesfelt, ikke beløp for 34.4 (har bare anslag/overslag - valgfritt oppgitt av TE)»
- **Begrunnelse eller forbehold:** Selve rettelsen.
- **Status:** gjelder. –
- **Regelen:** Etter 34.4 er for sent varsel en merknad. En konkret innvending ut over det skrives i begrunnelsen, og det finnes ikke noe beløp å svare på, bare et frivillig overslag fra TE.

## 24-10g Resten av lista «Dette er også endret»

- **Svaret:** [8036089075](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8036089075) · **Spørsmålet:** framlegging-9.md på 461fe13 (docs/vedlegg/varselvedtaket-2026-12-24/)
- **Spørsmål:** P1 flyttes til et annet varsel, «ikke varslet» er en innsigelse som de andre, samme dag, begrenset krav uten tall, samme brev etter to bestemmelser
- **Alternativer:** Anbefalt: som på siden
- **Ordrett:** «Ja til alt når det gjelder valgene om varsler med en rettelse om Regningsarbeid […]»
- **Begrunnelse eller forbehold:** Godtatt samlet.
- **Status:** gjelder delvis. «Ikke varslet» som innsigelse, og egen dato når ett brev er varsel etter to bestemmelser, står. Reglene om samme dag og «avklart» er falt bort (26 B, 38 A, 30 B).
- **Regelen:** Å si at noe ikke er varslet, er en innsigelse på linje med «for sent», og ett brev etter to bestemmelser er to varsler.

## 24-11 Det frafalte kravet

- **Svaret:** [8037954883](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8037954883) · **Spørsmålet:** samme (framlegging-9 punkt 6, modellen.md)
- **Spørsmål:** Krav 300 000 kr, avslag, TE godtar avslaget, BH svarer 250 000 kr. Kommer kravet tilbake?
- **Alternativer:** A: nei, bare TE kan ta det opp igjen, med nytt krav eller ved å godta BHs beløp / B: ja
- **Ordrett:** «A. Slik jeg forstår BH med 250.000 så kan det være en subsidiær innstilling da han ikke har sagt at han nå er enig i forholdet.»
- **Begrunnelse eller forbehold:** Beløpet er subsidiært til BH har godkjent forholdet.
- **Status:** gjelder delvis. Regelen står for brev i rekkefølge. Bruken på en e-post som legges til i ettertid, er borte (24-20.1, 38 A). At TE kan ta kravet opp ved å godta BHs beløp, må ses mot 40 A, men er ikke uttrykkelig snudd.
- **Regelen:** Et krav TE har gitt opp ved å godta avslaget, kommer ikke tilbake fordi BH svarer, og et beløp er subsidiært så lenge BH ikke har godkjent forholdet.

## 24-12.1 Grunnstrukturen

- **Svaret:** [8043351818](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8043351818) · **Spørsmålet:** samme (vedlegget grunnstrukturen-2026-12-24)
- **Spørsmål:** Stemmer eksempelet og strukturen med praksis?
- **Alternativer:** –
- **Ordrett:** «grunnleggende ja, men mye er utelatt. Det er tidligere feks tegnet komplette tegninger for spesifikke varslingsregler og et samlet bilde. Det er altså langt flere regler/forutsetninger som kan virke inn.»
- **Begrunnelse eller forbehold:** «mye er utelatt»
- **Status:** gjelder. Samme krav gjentatt 25.12 (25-F1).
- **Regelen:** Alle varslingsreglene og tegningene skal være med i grunnlaget, ikke bare eksempelet.

## 24-12.2 Sammenfall, ikke enighet

- **Svaret:** [8043351818](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8043351818) · **Spørsmålet:** samme
- **Spørsmål:** Skal en enighet fortsatt vises når BH gjør innsigelse etterpå?
- **Alternativer:** –
- **Ordrett:** «ja, først i tid er utgangspunktet. Men "enighet" er kanskje ikke et begrep vi burde bruke. Bedre med sammenfall: BH godkjenner et krav uten innsigelser. Det er strukturert sammenfall mellom skjema. Om det er enighet vet ikke løsningen»
- **Begrunnelse eller forbehold:** «kanskje»
- **Status:** gjelder. Oppdragsgiver bruker selv «sammenfall» igjen i 24-19.1. Ingen senere svar tar det tilbake.
- **Regelen:** Løsningen viser sammenfall mellom skjemaene og sier ikke at partene er enige.

## 24-13 Fristen og endringsordren

- **Svaret:** [8043433103](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8043433103) · **Spørsmålet:** samme
- **Spørsmål:** Regnes godkjente dager med i fristen når BH senere sier at varselet kom for sent?
- **Alternativer:** –
- **Ordrett:** «Kanskje bedre å gjøre slik: en faktisk endring av feks frist avhenger av utsendt endringsordre.»
- **Begrunnelse eller forbehold:** «Kanskje», bekreftet i 24-14b.
- **Status:** gjelder. Avgrenset av 24-14b.
- **Regelen:** Fristen løsningen viser, endres bare av en utsendt endringsordre. Hva som er riktig frist etter kontrakten, avgjør ikke løsningen.

## 24-14a Avgrensningen

- **Svaret:** [8043565427](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8043565427) · **Spørsmålet:** samme
- **Spørsmål:** Er det riktig at BHs egne krav, ukeoppgavene for regningsarbeid og sluttoppgjøret holdes utenfor nå?
- **Alternativer:** –
- **Ordrett:** «ja, riktig.»
- **Begrunnelse eller forbehold:** «nå»
- **Status:** gjelder. Utvidet av 34 A.
- **Regelen:** BHs egne krav, ukeoppgavene og sluttoppgjøret er utenfor nå.

## 24-14b Tre punkter om endringsordren

- **Svaret:** [8043565427](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8043565427), og om ordlyden i [8068682570](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068682570) · **Spørsmålet:** samme
- **Spørsmål:** Enig i: «fristen etter utsendte endringsordrer», «ikke i en endringsordre ennå», og at forsering ikke venter på endringsordren?
- **Alternativer:** –
- **Ordrett:** «enig» Senere: «Fristen: ordlyd er design, i hvert fall når det gjelder hva som vises for bruker.»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Regelen om endringsordren står. Den konkrete ordlyden er design.
- **Regelen:** Løsningen skriver «fristen etter utsendte endringsordrer», viser godkjente dager utenfor som «ikke i en endringsordre ennå», og forsering er uavhengig av endringsordren.

## 24-15a Modell 2

- **Svaret:** [8047259101](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8047259101) · **Spørsmålet:** [8044585718](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8044585718) / 8047106730
- **Spørsmål:** Skal modell 2 med fire vilkår velges?
- **Alternativer:** –
- **Ordrett:** «det ser lovende ut avventer til moteksempel er kjørt»
- **Begrunnelse eller forbehold:** Ikke et valg.
- **Status:** erstattet. 24-20.1 (hovedlinjen valgt).
- **Regelen:** (bortfalt)

## 24-15b To brev samme dag

- **Svaret:** [8047259101](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8047259101) · **Spørsmålet:** samme
- **Spørsmål:** Hva gjelder når to brev har samme dato?
- **Alternativer:** Anbefalt: klokkeslettet når begge er sendt fra løsningen, ellers «ikke avklart»
- **Ordrett:** «ja til alt»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. For to brev sendt fra løsningen gjelder klokkeslettet fortsatt (2: «Brevene får jo allerede registrert tidspunkt»). «Ikke avklart» for dokumenter er borte (2, 9 A, 26 B, 38 A).
- **Regelen:** To brev sendt fra løsningen samme dag ordnes etter klokkeslettet.

## 24-16 Begrenset antall utfall

- **Svaret:** [8047551806](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8047551806) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «virket det som det "løsnet litt" da jeg sa kun endringsordre faktisk forlenger en frist i kontrakten. Slik jeg ser det er det bare en kontrakt, med begrenset antall utfall, vi kontrollerer hva som går inn i skjema, inkl hvordan epost og andre dokumenter registreres, vi kontrollerer hva løsninger sier, og det burde være mulig å beregne alle utfall med 100% sikkerhet.» (utdrag i kilden)
- **Begrunnelse eller forbehold:** Kilden gjengir bare et utdrag. Orkestratoren gjengir at oppdragsgiver også spurte om reelle alternativer er prøvd.
- **Status:** gjelder. Fulgt opp av 25-F3 og 42.
- **Regelen:** Alle utfall skal kunne regnes ut, fordi løsningen styrer både hva som går inn i skjemaene, og hva den sier.

## 24-17 Én hovedlinje av aktive valg (fire punkter)

- **Svaret:** [8048103720](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048103720), og om visningen i [8068682570](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068682570) · **Spørsmålet:** samme
- **Spørsmål:** Forslag fra oppdragsgiver
- **Alternativer:** –
- **Ordrett:** «1. […] Hvis et nytt dokument registreres, så trenger det ikke å endre resultatet, bare kanskje si at dokumentet om lagt til grunn vil kunne endre resultatet. […] Hvis det blir for komplekst å lage visning for at registrert dok x og dok y osv vil kunne endre resultatet, da holder det å si det generelt i visningen. Neste gang en part sender noe fra løsningen (fyller ut skjema) må løsningen spørre om han legger til grunn opplysninger fra registrert dok x og y. Da blir hovedtidslinjen "lineaær" og basert på aktive valg […]» «2. […] det eldre brevet endrer ikke svar som er sendt. Det eldre brevet kan derimot brukes som opplysning neste gang et svar sendes.» «3. ja slike virkninger må vi være forsiktig med. Opplysning er tilstrekkelig, hvis slike virkninger kompliserer. Partene er selv ansvarlige for å lese brev og forstå koktrakten. Men løsningen generer brev, og de må være korrekte på tidspunktet de genereres, basert på partens opplysninger.» «4. om oppgitt dato, og om parten mener varsel kom for sent, er ingen usikkerhet. Det er partens opplysning […]. Løsningens oppgave er å gi mulighet til å rette faktiske feil, og informere om rettslig virkninger av visse opplysninger eller standpunkt, feks om varsel er for sent» Senere: «vi kom vel frem til at det kan fint sies (sammen med "merket"). Om det fortsatt gjelder, vet jeg ikke, og anser det mer som design enn en absolutt regel.»
- **Begrunnelse eller forbehold:** Forkortet i kilden med […].
- **Status:** gjelder. Valgt i 24-20 og videreført i 23 A, 24 A og 38 A. **Kravet «Neste gang en part sender noe … må løsningen spørre om han legger til grunn opplysninger fra registrert dok» er ikke tatt tilbake.**
- **Regelen:** Et registrert dokument endrer ikke utfallet. Løsningen spør parten om dokumentet neste gang parten fyller ut et skjema, informerer om virkningen og lar parten rette feil. Om virkningen sies generelt eller for hvert dokument, er design.

## 24-17b Den som skrev, avgjør

- **Svaret:** [8048192342](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048192342) · **Spørsmålet:** samme
- **Spørsmål:** Avgjør bare den som skrev det eldre brevet, om standpunktet står?
- **Alternativer:** Ja: motparten får vite om det og kan svare, men ikke sette det til side
- **Ordrett:** «ja, enig, den som skrev brevet avgjør om standpunktet står»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Presisert av 10 A: Det avgjørende er hvem standpunktet tilhører, ikke hvem som skrev dokumentet, for eksempel et møtereferat. 38 A bygger på det: parten velger selv om dokumentet sendes som brev.
- **Regelen:** Bare den parten som har uttalt seg, avgjør om standpunktet skal inn i saken.

## 24-18 Spør med en gang

- **Svaret:** [8048487997](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048487997) · **Spørsmålet:** – (forslag fra oppdragsgiver)
- **Spørsmål:** BH har godkjent vederlagskravet uten innsigelse og legger til en e-post om for sent varsel
- **Alternativer:** –
- **Ordrett:** «Når registrert dokument er lagt til, informerer løsningen om mulig konsekvens av innsigelsen, og spør om BH vil sende nytt svar på vederlagskravet. Svaret (brevet) viser da til det registrerte dokumentet når det gjelder varselet. […] hvis nei: registrert dokument legges til, generell info om at det kan påvirke rettstilling > hvis ja: reg. dok lagt til, også lagt til og vist til i BHs svarskjema (under varsel > varsel gitt tidligere) > brev genereres på vanlig måte»
- **Begrunnelse eller forbehold:** «brukerflyt kan diskuteres»
- **Status:** gjelder. 38 A er den samme flyten («velger med en gang»). **«informerer løsningen om mulig konsekvens» og «generell info om at det kan påvirke rettstilling» er ikke tatt tilbake.**
- **Regelen:** Når et dokument legges til, sier løsningen hva det kan bety, spør om parten vil sende brev, og sier ved nei at dokumentet likevel kan påvirke rettsstillingen.

## 24-18b Fem presiseringer til flyten

- **Svaret:** [8048528947](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048528947) · **Spørsmålet:** samme
- **Spørsmål:** (1) «Nei» er «ikke nå», og skjemaet spør igjen neste gang. (2) Det nye brevet viser til den gamle datoen. (3) Egen ordlyd: innsigelsen ble gjort tidligere, ikke varselet. (4) Flere dokumenter gir ett spørsmål. (5) Er saken stengt, informerer løsningen bare
- **Alternativer:** –
- **Ordrett:** «enig i presiseringene, ta dem med i prøven»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Godtatt «i prøven». 38 A utelukker ingen av de fem, og 1 følger også av 24-17. 38 A-presiseringen bekrefter 2.
- **Regelen:** «Ikke nå» er ikke å gi opp standpunktet, og skjemaet spør igjen neste gang, med ett spørsmål for flere dokumenter. Brevet oppgir når standpunktet først ble gitt.

## 24-19 Tilleggene og visning av konflikt

- **Svaret:** [8049072266](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049072266) · **Spørsmålet:** [8048853768](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048853768)
- **Spørsmål:** Tre tillegg: merknad ved tallet, motparten kan vise til brevet, rettet dato gir samme spørsmål
- **Alternativer:** –
- **Ordrett:** «Enig i prinsippet om tilleggene. I tillegg til merknad kan godt utfallet (antar det er det som menes med "tallet") få en spesiell visning, f.eks spesiell farge eller et spørsmålstegn, som altså understreker at det er en konflikt. Be gjerne Fable om en vurdering. Jeg vil ha det mer sikkert før vi konkluderer. Vurder også om modellene bør testes på flere faktorer»
- **Begrunnelse eller forbehold:** «i prinsippet», «kan godt»
- **Status:** gjelder delvis. Merket er erstattet av lista i 38 A. At motparten kan vise til dokumentet i sitt eget brev uten at utfallet endres, er ikke fraveket.
- **Regelen:** Motparten kan vise til et dokument i sitt eget brev, uten at det endrer utfallet.

## 24-19.1 Hva en godtakelse gjelder

- **Svaret:** [8049635843](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049635843) og https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049661842 · **Spørsmålet:** [8049530375](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049530375)
- **Spørsmål:** TE krever 1,2 mill., BH godkjenner 400 000 kr, TE krever 1,9 mill. og godtar så 400 000 kr. Har TE gått fra det siste kravet?
- **Alternativer:** Anbefalt: ja / nei, sier det selv
- **Ordrett:** «1. enkelt: godta her gjelder siste svar fra BH. Der er det sammenfall. Hva som menes med det siste kravet vet ikke løsningen, og er mellom partene». Bekreftet: «1. riktig. BH kan svare på det hvis han vil.»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet. 40 A i akkurat det samme eksempelet: TE kan ikke godta et eldre svar mens det nyere kravet står. Prinsippet om at det partene mente, er mellom partene, står.
- **Regelen:** (erstattet av 40 A) En godtakelse gjelder det siste svaret fra byggherren.

## 24-19.2 «Frafalt»

- **Svaret:** [8049635843](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049635843) · **Spørsmålet:** [8049530375](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049530375) / meldingen før
- **Spørsmål:** Kan den som skrev det eldre brevet, si at standpunktet ikke lenger står?
- **Alternativer:** Nytt brev / ikke nå / står ikke lenger
- **Ordrett:** «2. ja kan si innsigelsen er frafalt»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. Ordet står. Framgangsmåten er nå et nytt svar (39 A), ikke et eget valg.
- **Regelen:** Det heter at innsigelsen er frafalt.

## 24-20.1 Hovedlinjen valgt

- **Svaret:** [8049937908](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049937908) · **Spørsmålet:** [8049694922](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049694922)
- **Spørsmål:** A hovedlinjen eller B modell 2?
- **Alternativer:** A (anbefalt) / B
- **Ordrett:** «1. prisen: utfallet som løsningen viser avhenger til syvende og sist hva partene sender av svar og krav, ikke sant? Det er ingen pris tenker jeg. Da blir det A hovedlinjen. Hvordan påvirker det utkast til varsel vedtak?»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Gjort strengere av 23 A, 24 A og 38 A, i samme retning. Reglene om «nyere» og «eldre» i 8049952802 er borte.
- **Regelen:** Utfallet avhenger bare av kravene og svarene partene sender.

## 24-20.2 Merket, utforming 2

- **Svaret:** [8049937908](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049937908) · **Spørsmålet:** [8049694922](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049694922)
- **Spørsmål:** Skal merket ha egen farge, tegn og tekst øverst i kortet?
- **Alternativer:** –
- **Ordrett:** «2. enig»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet. 38 A: dokumentasjon står i en liste, ikke med merke. Følger av 38 A, men ble ikke sagt med ord i den endelige formuleringen av 38 A.
- **Regelen:** (bortfalt med merket)

## 24-20.3 Merket etter «ikke nå»

- **Svaret:** [8049937908](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049937908) · **Spørsmålet:** [8049694922](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8049694922)
- **Spørsmål:** Står merket også når parten senere har sagt noe annet?
- **Alternativer:** –
- **Ordrett:** «3. ok»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet. 38 A.
- **Regelen:** (bortfalt med merket)

## 25-F1 Alle reglene, kravpostene, Rapporten, tegningene

- **Svaret:** [8059121703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059121703) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Se også skillen arkitektur. Varsler og "grunnen" er er eksempel på at vi nettopp holdt på vedta noe for snevert. Hensyntar modellen også hvordan kravpostene er bygd opp og følges (masse arbeid med dette ifb bygging av "Rapporten")? Har vi alle reglene i modellen. […] Det sammen gjelder tegninger av alle varslene (det var da vi oppdaget at kravpost må knyttes til grunnen). Er det noen fellestrekk kravpost for vederlag og frist vi har oversett?»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** Reglene må dekke alle varslene, knytte kravposten til grunnen, tåle Rapporten og behandle vederlag og frist likt der de har samme oppbygning.

## 25-F2 Registrert dokument

- **Svaret:** [8059121703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059121703) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Merk også at når det er snakk om epost lagt til osv, så forstår vedtak ellers dette som registrert dokument. Det kan også være møtereferat, feks.»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** Reglene gjelder alle registrerte dokumenter, også møtereferater, ikke bare e-post.

## 1

- **Svaret:** [8059121703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059121703) · **Spørsmålet:** [8050235665](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8050235665)
- **Spørsmål:** Når trenger et eldre brev ikke merket? BH 300 000 kr på e-post 5.10 og 400 000 kr fra løsningen 12.10
- **Alternativer:** A (anbefalt): når avsenderen har sagt noe om det samme senere, innsigelser alltid / B: alltid
- **Ordrett:** «1A»
- **Begrunnelse eller forbehold:** Alle svar 1–8: «Med forbehold om det som eventuelt er uavklart».
- **Status:** erstattet. 38 A.
- **Regelen:** (bortfalt med merket)

## 2

- **Svaret:** [8059121703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059121703) · **Spørsmålet:** [8050235665](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8050235665)
- **Spørsmål:** Brev og dokument fra samme dag
- **Alternativer:** A (anbefalt): utfallet står, med merket / B: «ikke avklart»
- **Ordrett:** «2: hvorfor har vi ikke vurdert å bruke tidspunkt for å skille mellom brev og dokument fra samme dag? […] Brevene får jo allerede registrert tidspunkt sendt fra løsningen.»
- **Begrunnelse eller forbehold:** Et spørsmål, ikke et valg.
- **Status:** erstattet. 9 A, så 26 B og 38 A.
- **Regelen:** (ført videre i 9 A)

## 3

- **Svaret:** [8059121703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059121703) · **Spørsmålet:** [8050235665](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8050235665)
- **Spørsmål:** Må motparten få et brev når en part frafaller et eldre standpunkt?
- **Alternativer:** A (anbefalt): ja, et kort brev / B: nei, det er nok at det vises
- **Ordrett:** «3. Ja og dette er **helt** grunnleggende. Ingenting løsningen sier "meddeler" partens standpunkt. Det er det brev og registrerte dokument som gjør.»
- **Begrunnelse eller forbehold:** «helt grunnleggende»
- **Status:** gjelder. Forsterket av 38 A. Ikke fraveket.
- **Regelen:** Det løsningen viser, meddeler aldri et standpunkt. Bare brev og registrerte dokumenter gjør det, og et frafall må derfor sendes.

## 4

- **Svaret:** [8059121703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059121703) · **Spørsmålet:** [8050945997](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8050945997) (spørsmål 1)
- **Spørsmål:** Kan en rettet dato ta bort noe motparten har svart på? 300 000 kr godtatt 14.10, datoen rettes til 5.10
- **Alternativer:** Anbefalt: nei, rettingen vises med merket
- **Ordrett:** «4. som anbefalt. Hva som er riktig dato og Om BH avtalerettslig ikke er bundet av tilbudet på 300.000 avgjør partene. Spørsmålet er om merke kan gå bort for et slikt tilfelle: kan BH sende nytt svar med 100.000 fra løsningen?»
- **Begrunnelse eller forbehold:** Forutsetter at BH kan sende et nytt svar.
- **Status:** gjelder delvis. Merket er borte (38 A). Hovedpoenget står.
- **Regelen:** En rettet dato endrer ikke utfallet. Hva som er riktig dato, og om noen er bundet, avgjør partene.

## 5

- **Svaret:** [8059121703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059121703) · **Spørsmålet:** [8050945997](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8050945997) (spørsmål 2)
- **Spørsmål:** Åpnes en avsluttet sak når TE legger til et eldre krav?
- **Alternativer:** Anbefalt: nei, med merket. Et nytt brev åpner den
- **Ordrett:** «5. som anbefalt.»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. Merket er borte. At et dokument ikke åpner en avsluttet sak, følger nå av 38 A.
- **Regelen:** Et registrert dokument åpner ikke en avsluttet sak. Det krever et nytt brev.

## 6

- **Svaret:** [8059121703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059121703) · **Spørsmålet:** [8050235665](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8050235665) («Usikkert»)
- **Spørsmål:** Må uendrede kravposter besvares på nytt i en ny versjon?
- **Alternativer:** Anbefalt: ja, og de er ute av summen til da
- **Ordrett:** «6. Ja, men svarer kan være forhåndsutfylt der det ikke har skjedd noe siden forrige svar.»
- **Begrunnelse eller forbehold:** Utfylling bare når ikke noe har skjedd siden.
- **Status:** gjelder. Bekreftet av 36 B.
- **Regelen:** En ny versjon av kravet må besvares helt på nytt, men svaret kan være fylt ut fra det forrige når ikke noe er endret.

## 7

- **Svaret:** [8059121703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059121703) · **Spørsmålet:** meldingen
- **Spørsmål:** Godkjennes vedtakene og målbildet?
- **Alternativer:** –
- **Ordrett:** «7. nærmer seg - må avklare spørsmål keg reiser først.»
- **Begrunnelse eller forbehold:** Ikke godkjent.
- **Status:** uklart. Ingen godkjenning er gitt etterpå.
- **Regelen:** Vedtakene er ikke godkjent.

## 8

- **Svaret:** [8059121703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059121703) · **Spørsmålet:** [8058157214](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8058157214)
- **Spørsmål:** Skal regelen om hva et varsel gjelder, tilbake?
- **Alternativer:** A (anbefalt): et varsel gjelder én ting etter én bestemmelse. To grunner er to varsler / B: brev og bestemmelse
- **Ordrett:** «8. A: ja etter at tekst er kvalitetssikret»
- **Begrunnelse eller forbehold:** Teksten må kvalitetssikres.
- **Status:** gjelder delvis. Regelen om hva varselet gjelder, står. At innsigelsen «følger varselet» til nye kravposter og versjoner, er erstattet av 39 A. 76 D og 77 D erstatter regelen for varslene etter 33.4 og 34.1.2, og etter 80 A er innsigelsen etter 32.2 samlet. Den står for de andre varslene.
- **Regelen:** Et varsel gjelder én ting etter én bestemmelse, og en innsigelse rammer bare kravpostene som bygger på det.

## 9

- **Svaret:** [8059754080](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059754080) · **Spørsmålet:** [8059235193](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059235193)
- **Spørsmål:** Skal klokkeslettet avgjøre rekkefølgen samme dag?
- **Alternativer:** A (anbefalt): ja / B: nei, bare datoen
- **Ordrett:** «9 A»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet. 26 B.
- **Regelen:** (bortfalt for dokumenter)

## 10

- **Svaret:** [8059754080](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059754080) · **Spørsmålet:** [8059235193](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059235193)
- **Spørsmål:** Hvem kan registrere et utsagn i et møtereferat?
- **Alternativer:** A (anbefalt): den som kom med utsagnet, også når den andre skrev referatet / B: bare den som skrev dokumentet
- **Ordrett:** «10 A. Hva utsagnet er og hvem som skrev det vet ikke løsningen, men parten registrerer dokumentet som på vanlig måte.»
- **Begrunnelse eller forbehold:** Løsningen kontrollerer det ikke.
- **Status:** gjelder. Stemmer med 38 A (parten oppgir hva dokumentet svarer på).
- **Regelen:** En part kan bygge på det den selv sa, uansett hvem som skrev dokumentet, og løsningen kontrollerer det ikke.

## 11

- **Svaret:** [8059754080](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059754080) · **Spørsmålet:** [8059235193](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059235193)
- **Spørsmål:** Kan nye utgifter fra samme forhold varsles for seg etter 34.1.3? Fasaden i mars, taket i juni
- **Alternativer:** A (anbefalt): ja, hvert varsel får sitt svar / B: ett for hver type utgift
- **Ordrett:** «11 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** Nye utgifter etter 34.1.3 fra samme forhold kan varsles for seg, og hvert varsel vurderes for seg.

## 12

- **Svaret:** [8059754080](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059754080) · **Spørsmålet:** [8059235193](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059235193)
- **Spørsmål:** Et dokument krever dager samlet for to forhold
- **Alternativer:** A (anbefalt): registreres i begge sakene, og TE sender krav i hver sak med fordelingen og viser til dokumentet / B: fordelingen oppgis ved registreringen
- **Ordrett:** «12 A, men TE må selv ta ansvar for å registrere i riktige saker.»
- **Begrunnelse eller forbehold:** TE har ansvaret.
- **Status:** gjelder. Stemmer med 38 A.
- **Regelen:** TE legger dokumentet i hver sak det gjelder og fordeler dagene i kravene. Ansvaret er TEs. Om løsningen kan minne på det, er ikke avgjort.

## 25-F3 Bevis

- **Svaret:** [8059754080](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059754080) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Når du sier prøven utvides - gjelder dette også en matematisk modell? Vil i størst mulig grad føre bevis for at logikken er riktig»
- **Begrunnelse eller forbehold:** «i størst mulig grad»
- **Status:** gjelder. 42.
- **Regelen:** Logikken skal i størst mulig grad bevises.

## 25-F4 Hull, oppdeling, henvisninger

- **Svaret:** [8060543483](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060543483) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Vurder gjerne samtidig om det er noe vi ikke har dekket. Vurder også om det er hensiktsmessig med to vedtak (slik jeg forstår det er nå) eller om det bør deles opp på et vis. Vurder også om vedtak vør ha referanser til tabeller, tegninger, matematiske formler»
- **Begrunnelse eller forbehold:** –
- **Status:** føring/bestilling. Besvart gjennom 17–19 og 41.
- **Regelen:** Dekningen, oppdelingen og henvisningene skal vurderes.

## 13

- **Svaret:** [8060428089](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060428089) · **Spørsmålet:** [8059942397](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059942397)
- **Spørsmål:** Svar på et brev fra samme dag når klokkeslettet er ukjent
- **Alternativer:** A (anbefalt): svaret er senere / B: ved siden av med merket
- **Ordrett:** «13. hvorfor er klokkeslettet ukjent? Krav sendes fra Løsningen tidspunkt x og BH oppgir at svar på papir ble sendt TE samme dag, tidspunkt y.»
- **Begrunnelse eller forbehold:** Et motspørsmål.
- **Status:** erstattet. 26 B og 38 A.
- **Regelen:** (bortfalt)

## 15

- **Svaret:** [8060470111](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060470111) · **Spørsmålet:** [8060428089](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060428089) (nytt forslag), først 8059942397
- **Spørsmål:** Krav av 26.10 er selv varselet. TE finner en e-post fra 9.10 i desember. Må TE sende ny versjon?
- **Alternativer:** A (anbefalt): kort brev som viser til varselet, uten ny versjon. Er kravet ubesvart, kan BH svare bare på varselet. Er det besvart, svarer BH i et nytt svar på kravpostene / B: bare i en ny versjon
- **Ordrett:** «15 A.» Først: «15. kan BH i dag svare bare på varselet, også når krav er sendt. Hvis BH mener det ikke er varslet i tide, har dette konsekvenser for svaret på kravet også»
- **Begrunnelse eller forbehold:** Standpunktet til varselet virker på kravet.
- **Status:** gjelder delvis. 47 B: er kravet sendt, svarer BH alltid på varsel og krav i ett svar. Det korte brevet uten ny versjon er **ikke** snudd av 36 B eller 38 A.
- **Regelen:** TE kan i et kort brev si at kravet bygger på et eldre varsel, uten en ny versjon, og BH svarer da på varselet og kravet samlet.

## 16

- **Svaret:** [8060428089](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060428089) · **Spørsmålet:** [8059942397](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8059942397)
- **Spørsmål:** Trenger et nytt hinder fra samme forhold et nytt varsel etter 33.4? Fasaden i mars, taket i juni
- **Alternativer:** A: ja / B (anbefalt): nei, dagene kreves i en ny versjon
- **Ordrett:** «16. B»
- **Begrunnelse eller forbehold:** Spørsmålet sa at dette er tolkning.
- **Status:** gjelder. Utfylt av 76 D: Ett varsel er nok som hovedregel, og partene avgjør hva det dekker.
- **Regelen:** Varselet etter 33.4 dekker forholdet. Et nytt hinder krever ikke et nytt varsel, bare et krav om dagene.

## 17

- **Svaret:** [8060698258](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060698258), bekreftet i [8068682570](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068682570) · **Spørsmålet:** [8060543483](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060543483)
- **Spørsmål:** Teller en endringsordre på papir som utsendt?
- **Alternativer:** A (anbefalt): ja, med dagene og datoen BH oppgir. Bare BH kan registrere den / B: nei
- **Ordrett:** «17 A, ja men den burde da registreres via skjema for ny endringsordre, slik at koblingen opprettes der, som det gjøres i dag for nye Endringsordre.» Om at det er det eneste stedet: «Endringsordre: ja»
- **Begrunnelse eller forbehold:** «burde» registreres i skjemaet for ny endringsordre, så koblingen opprettes der.
- **Status:** gjelder. 38 A ble ikke lagt fram som en endring av 17.
- **Regelen:** En endringsordre på papir teller som utsendt, med dagene for hver frist og datoen BH oppgir. Bare BH kan registrere den, og bare i skjemaet for ny endringsordre.

## 18

- **Svaret:** [8060698258](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060698258) · **Spørsmålet:** [8060543483](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060543483)
- **Spørsmål:** Hvilken frist regnes fullmakten av?
- **Alternativer:** A (anbefalt): godkjente dager i andre saker er med før de står i en endringsordre / B: bare utsendte endringsordrer
- **Ordrett:** «18A. Merk: trolig binder dette byggherren ovenfor TE, så trolig vil BH være forpliktet til å utsende endringsordre. Men det er mellom partene, og prosedyre hod BH, ikke noe løsningen avgjør.»
- **Begrunnelse eller forbehold:** Mellom partene og BHs prosedyre.
- **Status:** gjelder. –
- **Regelen:** Fullmakten regnes av de godkjente dagene, også før endringsordren er sendt. Om BH er bundet, avgjør ikke løsningen.

## 18b BH svarer for sent (D3)

- **Svaret:** [8060698258](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060698258) · **Spørsmålet:** [8060543483](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060543483)
- **Spørsmål:** Hvordan sier TE at BH svarte for sent (33.7, 34.3.3)?
- **Alternativer:** –
- **Ordrett:** «Byggherren svarer for sent: dette er vel ikke strukturert i dag, og TE gir beskjed via innlegg. Det er greit.»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** TE sier i et innlegg at BH svarte for sent, og løsningen leser det ikke.

## 19

- **Svaret:** [8060698258](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060698258) · **Spørsmålet:** [8060543483](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060543483)
- **Spørsmål:** Fire vedtak, med bindende tabell med ID, høyst ett eksempel per punkt, fasitfil, koblingstabell og vakt?
- **Alternativer:** A (anbefalt): ja / B: to
- **Ordrett:** «19 ja - hvis det også virker bedre etter prøving»
- **Begrunnelse eller forbehold:** «hvis det også virker bedre etter prøving»
- **Status:** gjelder delvis. Antallet er erstattet: 25 A, så 41 A (to). Tilslutningen til henvisningene (tabellen er regelen, fasitfil, koblingstabell, vakt) er betinget av prøving. Prøven viste ingen forskjell (8061484240), og detaljene er ikke godkjent for seg.
- **Regelen:** Tabellen over bestemmelsene er bindende. Eksemplene, tegningen og modellen støtter teksten.

## 20

- **Svaret:** [8060887845](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060887845) · **Spørsmålet:** [8060780872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060780872)
- **Spørsmål:** BH registrerer et eldre avslag på forholdet etter å ha godkjent kravet
- **Alternativer:** A (anbefalt): ved siden av med merket / B: går inn
- **Ordrett:** «20. A» og «Eldre avslag: faller ut av seg selv? BH må jo svare på nytt for at utfallet i løsningen endres. Hvorfor faller noe ut av seg selv?»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. Merket er borte. Begrunnelsen er hovedregelen i 38 A.
- **Regelen:** Ingenting faller ut av seg selv. BH må svare på nytt for at utfallet skal endres.

## 20b Godtakelsen i et dokument

- **Svaret:** [8060887845](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060887845) · **Spørsmålet:** [8060780872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060780872)
- **Spørsmål:** Kan godtakelsen virke fra det registrerte dokumentet?
- **Alternativer:** –
- **Ordrett:** «Rekkefølgen: ja, og TE må "godta" i løsningen også, og vise til at godtakelsen følger av registrert dokument. Det er jo hovedregelen allerede.» · «Siste forstår jeg ikke.»
- **Begrunnelse eller forbehold:** «Siste» er den siste av de tre svakhetene orkestratoren pekte på, ikke godtakelsen.
- **Status:** gjelder. 38 A.
- **Regelen:** TE må godta i et brev fra løsningen, også når godtakelsen er gitt i et dokument, og viser da til dokumentet.

## 21

- **Svaret:** [8060887845](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060887845) · **Spørsmålet:** [8060780872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060780872)
- **Spørsmål:** Må TE godta på nytt når BH gjentar det samme svaret?
- **Alternativer:** A (anbefalt): nei / B: ja
- **Ordrett:** «21. jeg heller mot B hvis det gir enklere regler. Partene kan selv forstå om det faktisk er det samme eller ikke. Kanskje har BH slrevet forbehold i fritekst.»
- **Begrunnelse eller forbehold:** «heller mot», «hvis det gir enklere regler»
- **Status:** gjelder. En betinget preferanse. 39 A bekrefter det når innsigelsen frafalles («et nytt svar som TE må godta»).
- **Regelen:** Et nytt svar godtas på nytt, også når det er likt, hvis det gir enklere regler.

## 22

- **Svaret:** [8060887845](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060887845) · **Spørsmålet:** [8060780872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060780872)
- **Spørsmål:** Skal klokkeslettet alltid oppgis når et dokument registreres?
- **Alternativer:** A (anbefalt): ja / B: bare samme dag
- **Ordrett:** «22. A.»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet. 26 B.
- **Regelen:** (bortfalt)

## 23

- **Svaret:** [8060998394](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060998394) og https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061040943 · **Spørsmålet:** [8060887845](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060887845)
- **Spørsmål:** Kan et registrert dokument endre utfallet av seg selv?
- **Alternativer:** A (anbefalt): nei, bare et brev som viser til det / B: ja når det er nyere
- **Ordrett:** «La oss se på det. Keg tenkte "nyere" var uproblem. Er det ikke det?» · «23 A er litt mer tungvint, men det er 1) rettslig trygt da formelt brev sendes. Epost uten brev som vedlegg er kanskje ikke godt nok. 2) mer tungvint, men ikke veldig mtp kompleksiteten i kode og avtalerettslig risiko, jf 1)»
- **Begrunnelse eller forbehold:** Ikke et uttrykkelig «23 A». Sluttet av 24 A.
- **Status:** gjelder. 38 A bekrefter det.
- **Regelen:** Bare et brev fra løsningen endrer utfallet, fordi et formelt brev er rettslig tryggere. Unntaket er en endringsordre på papir (17 A).

## 23b Begge datoene

- **Svaret:** [8061040943](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061040943) · **Spørsmålet:** meldingen
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Helt enig med deg her: Brevet bør derfor vise begge datoene, for eksempel: «Vi viser til e-post av 6. oktober, der vi varslet om dette.» Hvilken dato som gjelder, avgjør partene.»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Bekreftet i 38 A-presiseringen.
- **Regelen:** Brevet viser både sin egen dato og datoen på dokumentet, og partene avgjør hvilken som gjelder.

## 24

- **Svaret:** [8061040943](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061040943) · **Spørsmålet:** [8060998394](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060998394)
- **Spørsmål:** En sak ført på e-post før den kom inn i løsningen
- **Alternativer:** A (anbefalt): ikke noe beløp før partene har sendt brev / B: leses etter datoen
- **Ordrett:** «24A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. 44 A er det samme for åpningen av saken.
- **Regelen:** En sak som er ført på e-post, får ikke noe utfall før partene har sendt brev.

## 25-F5 Punkt 5 gjelder begge

- **Svaret:** [8061262138](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061262138) · **Spørsmålet:** [8061119462](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061119462)
- **Spørsmål:** Kan TE godta et svar BH bare har registrert, når BH kan svare på et registrert krav?
- **Alternativer:** –
- **Ordrett:** «Både TE og BH rammes av punkt 5 i kontrakten»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Orkestratorens lesning av det (begge kan svare på et dokument med virkning) er erstattet av 38 A og 38 b A.
- **Regelen:** Plikten til å si fra skriftlig uten ugrunnet opphold gjelder begge parter.

## 25

- **Svaret:** [8061634613](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061634613) · **Spørsmålet:** [8061484240](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061484240)
- **Spørsmål:** Fire vedtak?
- **Alternativer:** A (anbefalt): fire / B: to
- **Ordrett:** «25 A»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet. 41 A.
- **Regelen:** (bortfalt)

## 26

- **Svaret:** [8061634613](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061634613) · **Spørsmålet:** [8061484240](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061484240)
- **Spørsmål:** Må klokkeslettet alltid oppgis?
- **Alternativer:** A: ja / B (anbefalt): nei, bare datoen
- **Ordrett:** «26 B»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Delen om merket samme dag er borte med 38 A.
- **Regelen:** Parten oppgir bare datoen på et dokument.

## 27

- **Svaret:** [8061634613](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061634613) · **Spørsmålet:** [8061484240](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061484240)
- **Spørsmål:** Hva skjer med et merke når endringsordren er sendt?
- **Alternativer:** A (anbefalt): borte, e-posten vises med datoen / B: blir stående
- **Ordrett:** «27: A, det gir samme følge som er svar i KOE-saken?»
- **Begrunnelse eller forbehold:** Et spørsmål om følgen.
- **Status:** erstattet. 38 A.
- **Regelen:** (bortfalt med merket)

## 28

- **Svaret:** [8061634613](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061634613) · **Spørsmålet:** meldingen (annet innhold enn i 8061484240)
- **Spørsmål:** Skal et eldre krav få merket når TE har trukket kravet i et brev etterpå?
- **Alternativer:** A: nei / B: ja
- **Ordrett:** «28 A»
- **Begrunnelse eller forbehold:** Spørsmålet ble stilt på nytt med et annet innhold enn i tråden.
- **Status:** erstattet. 38 A.
- **Regelen:** (bortfalt med merket)

## 29

- **Svaret:** [8061835166](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061835166) · **Spørsmålet:** [8061748988](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061748988)
- **Spørsmål:** TE godtar ett av to registrerte svar
- **Alternativer:** A (anbefalt): begge kan godtas / B: bare det nyeste
- **Ordrett:** «29A.»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet. 38 A: et dokument kan ikke godtas med virkning.
- **Regelen:** (bortfalt)

## 25-F6 Enkle grep

- **Svaret:** [8063296099](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8063296099) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Er det noen valg jeg har tatt som har ført til mer kompleksitet? Er det enkle grep, kanskje noe mer for brukeren å gjøre, som ville redusert kompleksiteten? Grunnen til at jeg spør er at tidligere har det ofte sneket seg inn uforutsette følger av tidligere valg, og noen ganger er det en enkel løsning fremfor nye unntak og liknende».
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** Undersøk om et enkelt grep, også ett som gir brukeren litt mer å gjøre, kan redusere kompleksiteten framfor nye unntak.

## 38 (første svar)

- **Svaret:** [8063881413](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8063881413) · **Spørsmålet:** [8063296099](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8063296099)
- **Spørsmål:** Send som brev eller lagre som dokumentasjon?
- **Alternativer:** A (anbefalt) / B: som i utkast 14
- **Ordrett:** «38. Hvis A, la oss tegne brukerflyten for å se om det er intuitivt. Og samtidig vurdere om TE (eller generelt den andre parten) skal kunne be om at dokumentasjon blir sendt som brev. Blir det sendt som brev kan det bety for partene, uten at løsningen avgjør det: 1) BHs epost er tilstrekkelig formell, feks brev vedlagt som vedlegg. Brevet fra løsningen viser til epost, men er uansett i seg selv et formelt brev og 2) BH fremsetter da sitt svar senest da brevet (som viser til epost) sendes fra løsningen. 1 og 2 har ulike følger kontraktsrettslig, men har det også det i løsningen?»
- **Begrunnelse eller forbehold:** Ville se flyten først.
- **Status:** gjelder. Endelig svar i 38 A. Poenget om de to lesningene (1 og 2) står.
- **Regelen:** Et dokument virker bare når parten sender det som et fullstendig, selvstendig brev, som for hvert standpunkt fra dokumentet sier at det ble gitt der og når. Unntaket er en endringsordre på papir (17 A og 23 A).

## 30

- **Svaret:** [8064494872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8064494872) · **Spørsmålet:** [8062065581](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8062065581)
- **Spørsmål:** Står godtakelsen av 400 000 kr «hvis i tide» når BH frafaller innsigelsen uten å endre beløpet?
- **Alternativer:** A (anbefalt): ja / B: nei, BH oppgir beløpet på nytt og TE godtar igjen
- **Ordrett:** «Her blir jeg forvirret. Hvor mye legger vi i godtar? Per nå må TE godta hele svaret uten forbehold, ellers må han sende nytt krav (feks med redusert beløp). […] Godta uten forbehold eller ikke. Hvis godtar, er TE egentlig enig at kravet er varslet for sent. Hvis BH likevel vil frafalle innsigelsen, da før han svare på kravet på nytt (virker lite sannsynlig men kanskje greit å holde muligheten åpen), eller bare sende EO der han godtar 400.000.»
- **Begrunnelse eller forbehold:** To veier for frafall: nytt svar, eller bare en endringsordre.
- **Status:** gjelder. –
- **Regelen:** TE godtar hele svaret uten forbehold, også innsigelsen, eller sender et nytt krav. BH kan frafalle innsigelsen i et nytt svar eller i en endringsordre.

## 31

- **Svaret:** [8064494872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8064494872) · **Spørsmålet:** [8062214758](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8062214758)
- **Spørsmål:** Kan BH svare ulikt på forholdet for vederlag og frist (force majeure)?
- **Alternativer:** A (anbefalt): ja / B: nei
- **Ordrett:** «31. Her kompliserer dere mye igjen. BH avslår fordi han mener det er feil forhold. Det skriver han i fritekst […] I skjema for vederlag avslår BH. Svaret blir uansett subsidiært da forholdet er avslått. I skjema for frist godkjenner BH. Svaret er subsidiært da forholdet ikke er godkjent. Partene må finne ut: tar BH rett om forholdet må TE opprette ny KOE-sak. tar BH feil må BH bare godkjenne forholdet.»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** BH svarer én gang på forholdet. Er det avslått, er svarene på vederlag og frist subsidiære til BH godkjenner forholdet.

## 32

- **Svaret:** [8064494872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8064494872) · **Spørsmålet:** [8062214758](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8062214758)
- **Spørsmål:** Beløpene når BH frafaller pålegget. 600 000 kr krevd, en femdel utført
- **Alternativer:** A (anbefalt): beløpene oppgis i det samme brevet / B, som i dag: de gamle gjelder uten forutsetning
- **Ordrett:** «32. Ikke nødvendigvis i samme skjema. BH må selv ta ansvar for p godkjenne riktig beløp i vederlagskravet.»
- **Begrunnelse eller forbehold:** Svaret velger ikke B med ord.
- **Status:** gjelder. Sier at det ikke trenger å skje i samme skjema. Hva som gjelder til BH har svart på nytt, er besvart i 48.
- **Regelen:** BH har selv ansvaret for å godkjenne riktig beløp etter et frafall, og det trenger ikke skje i samme skjema.

## 33

- **Svaret:** [8067028872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067028872), og det første svaret i [8064494872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8064494872) · **Spørsmålet:** [8066301703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8066301703) (først 8062214758)
- **Spørsmål:** Kan TE vise til et varsel fra en annen sak også for frist og vederlag? Varsel 3.10, ny sak 12.10
- **Alternativer:** A (anbefalt): ja, for alle varslene. Løsningen avgjør ikke om varselet gjelder den nye saken / B, som i dag: bare 32.2
- **Ordrett:** «33 A. Er ikke det mulig å gjøre i løsningen i dag? Legg til tidligere svar mens krav eller varsel fylles ut.» Først: «33. Litt usikker på premisset. Det står varsler om forholdet etter 33.4 men 33.4 gjelder vel varsel om krav om fristforlengelse?»
- **Begrunnelse eller forbehold:** Et spørsmål om det alt er mulig. «tidligere svar» leses som tidligere varsel eller dokument.
- **Status:** gjelder. –
- **Regelen:** TE kan vise til alle varsler fra en annen sak. 33.4 er varselet om at det kreves fristforlengelse.

## 34

- **Svaret:** [8064494872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8064494872) · **Spørsmålet:** [8062375949](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8062375949)
- **Spørsmål:** Er alt i kontrakten som ikke gjelder en endringssak, utenfor?
- **Alternativer:** A (anbefalt): ja, løsningen leser bare varslene i tabellen og kravene på dem / B: nei
- **Ordrett:** «34 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** Løsningen leser bare varslene i tabellen og kravene på dem. Andre meldinger etter kontrakten kan sendes som innlegg og leses ikke.

## 30, oppfølging

- **Svaret:** [8065666325](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8065666325) · **Spørsmålet:** [8064494872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8064494872) (sitert i svaret)
- **Spørsmål:** Kan partene være enige om kravpost A når hele svaret ikke er godtatt?
- **Alternativer:** A: ja / B: nei, som i dag
- **Ordrett:** «30 B.»
- **Begrunnelse eller forbehold:** Svaret kan formelt gjelde begge spørsmål 30, men gir samme resultat.
- **Status:** gjelder. –
- **Regelen:** Det er ikke sammenfall om en enkelt kravpost. Hele svaret må godtas.

## 25-F7 Dagens vedtak

- **Svaret:** [8066301703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8066301703) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Merk at dagens vedtak ikke nødvendigvis er riktig. Men de gir i hvert fall et alternativ på et problem, og alternativet bør vurderes.»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** Dagens vedtak kan være feil, men er et alternativ som bør vurderes. (Orkestratorens skjerping: aldri en begrunnelse.)

## 38

- **Svaret:** [8067028872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067028872) og https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067183520 · **Spørsmålet:** [8066301703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8066301703)
- **Spørsmål:** Hva skjer når en part legger inn noe de har sagt utenfor løsningen? BH godkjente 400 000 kr på e-post 12.10
- **Alternativer:** A (anbefalt): velger med en gang å sende som brev eller lagre som dokumentasjon. Dokumentasjon endrer ikke utfallet, står i en liste begge ser, og kan sendes som brev senere / B: registrert med merke, og den andre kan svare
- **Ordrett:** «Jeg tror 38 A er riktig, gitt hvis det sendes som brev i løsningen så er det viktig at brevet er selvstendig, men parten viser til standpunktene fra det registrerte dokumentet.» · «38 A: ja 1) parten må oppgi 1) hva svaree eposten på. Ikke sikkert det er alle felter skjema spør om og 2) felter som epost ikke svarer på fylles ut uansett 3) det som følger av epost, oppgis slik i brev (blanketten som genereres) akkurat som det i dag vises til tidligere brev der feks innsigelse først ble reist. Da er brevet fra løsningen selvstendig samtidig som tidspunktet og innsigelser eller svar fra epost er ivaretatt»
- **Begrunnelse eller forbehold:** «Jeg tror». Brevet må være selvstendig.
- **Status:** gjelder. –
- **Regelen:** Et dokument virker bare når parten sender det som et fullstendig, selvstendig brev, som for hvert standpunkt fra dokumentet sier at det ble gitt der og når.

## 38 a

- **Svaret:** [8067028872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067028872) · **Spørsmålet:** [8066301703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8066301703)
- **Spørsmål:** Kan den andre parten be om at dokumentasjonen sendes som brev?
- **Alternativer:** A (anbefalt): ja, i et innlegg uten frist og virkning / B: egen handling som vises til brevet er sendt / C: nei
- **Ordrett:** «38 a: A, samtidig fint å vise at det er etterspurt.»
- **Begrunnelse eller forbehold:** Tar med visningen fra B.
- **Status:** gjelder. –
- **Regelen:** Den andre parten ber om brevet i et innlegg. Det er fint om saken viser at det er etterspurt.

## 38 b

- **Svaret:** [8067028872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067028872) · **Spørsmålet:** [8066301703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8066301703)
- **Spørsmål:** Hvordan svarer BH på et krav TE bare har lagret som dokumentasjon?
- **Alternativer:** A (anbefalt): i et innlegg uten virkning / B: svarbrev med virkning
- **Ordrett:** «38 b: A» og «Enig om formkravet.»
- **Begrunnelse eller forbehold:** Enig i lesningen av punkt 5 og B.2.4: et innlegg «ser ut til å holde som svar», og e-post alene holder ikke for kravet.
- **Status:** gjelder. –
- **Regelen:** BH svarer på et krav som bare er dokumentasjon i et innlegg, som ikke endrer utfallet.

## 39

- **Svaret:** [8067028872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067028872) · **Spørsmålet:** [8066301703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8066301703) (først 8063296099)
- **Spørsmål:** Skal innsigelsen være en del av svaret? 0 kr fordi for sent, 400 000 kr hvis i tide
- **Alternativer:** A (anbefalt): ja. Hvert svar sier for hvert varsel om det kom i tide, med beløpene, utfylt fra forrige svar. Et nytt svar erstatter hele det forrige / B: følger varselet
- **Ordrett:** «39 A»
- **Begrunnelse eller forbehold:** Alternativet sa også at BH fortsatt kan svare bare på varselet før kravet er besvart.
- **Status:** gjelder delvis. 47 B: er kravet sendt, kan BH ikke svare bare på varselet. 43 endrer hva BH må si når formen er feil. Resten står.
- **Regelen:** Innsigelsen er en del av svaret på kravet, og frafalles med et nytt svar som TE må godta.

## 36

- **Svaret:** [8067028872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067028872) · **Spørsmålet:** [8066301703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8066301703) (først 8062659279)
- **Spørsmål:** Må en ny versjon ha med alle kravpostene? A 300 000 kr godkjent, B økes
- **Alternativer:** A: nei / B (anbefalt), som i dag: ja, har med eller trekker hver kravpost, utfylt
- **Ordrett:** «36 B»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Stemmer med 6.
- **Regelen:** En ny versjon har med eller trekker hver kravpost, og BH svarer på hele kravet.

## 40

- **Svaret:** [8067028872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067028872) · **Spørsmålet:** [8066301703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8066301703)
- **Spørsmål:** Kan TE godta et eldre svar mens deres eget nyere krav står?
- **Alternativer:** A (anbefalt), som i dag: nei, «Krev det byggherren godkjente» gir en ny versjon. Har BH sagt for sent eller satt vilkår, sender BH et nytt svar først / B: ja, som 24.12
- **Ordrett:** «40 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** TE kan ikke godta et svar på et eldre krav. De sender et nytt krav på beløpet, som BH må godkjenne.

## 35

- **Svaret:** [8067028872](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067028872), bekreftet i [8068537077](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068537077) · **Spørsmålet:** [8066301703](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8066301703) (først 8062460499)
- **Spørsmål:** Hvilken dato oppgir TE når endringen ikke kommer av et pålegg? Forskrift 1.10, klar over 20.10
- **Alternativer:** A (anbefalt): dagen de ble klar over forholdet / B: ikrafttredelsen
- **Ordrett:** «35 S». Spurt på nytt: «35 A»
- **Begrunnelse eller forbehold:** «S» var en skrivefeil.
- **Status:** gjelder. Bekreftet 25.12.
- **Regelen:** TE oppgir dagen de ble klar over forholdet, og BH kan si at de burde ha oppdaget det før.

## 41

- **Svaret:** [8067255814](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067255814) · **Spørsmålet:** [8067156071](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067156071)
- **Spørsmål:** To vedtak i stedet for fire?
- **Alternativer:** A (anbefalt): to / B: fire
- **Ordrett:** «41 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** Det skrives to vedtak: ett om varslene og innsigelsen, og ett om det partene har sagt utenfor løsningen.

## 42

- **Svaret:** [8067255814](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067255814) · **Spørsmålet:** [8067156071](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067156071)
- **Spørsmål:** Hva skal bevises?
- **Alternativer:** A (anbefalt): de to nye vedtakene og reglene de møter / B: hele regelsettet
- **Ordrett:** «42 hvorfor ikke hele? Evt A først og deretter B?»
- **Begrunnelse eller forbehold:** Et spørsmål og et forslag.
- **Status:** gjelder. –
- **Regelen:** De to vedtakene bevises først, så hele regelsettet. Rekkefølgen er foreslått av oppdragsgiver.

## 25-F8 Ulike språkmodeller

- **Svaret:** [8067255814](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067255814) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Forresten ser ikke poenget med å bruke flere lesere av en brukerflyt der leserne er samme modell. De konvergerer uansett mot samme resultat. Må bruke ulike språkmodeller for slikt»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** Flere lesere av en brukerflyt skal være ulike språkmodeller. (Skillen vedtak utvider det til tekster og skisser, PR #3499.)

## 43

- **Svaret:** [8067572534](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067572534), og [8068682570](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068682570) · **Spørsmålet:** [8067437807](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067437807)
- **Spørsmål:** Hvordan sier BH at et varsel ikke er gitt på riktig måte (formen)?
- **Alternativer:** A (anbefalt): som en innsigelse med begge beløpene / B, som i dag: i begrunnelsen med 0 kr, eller i et innlegg
- **Ordrett:** «43 kunne i prinsippet hatt enkelt valg for om kravet ikke følger formkrav. Men formkrav kan gjelde bare deler av det, feks det som viser til registrert epost. Det kan bli komplisert. Best er kanskje bare at BH avslår kravet, med formkrav som begrunnelse.» Senere: «Feil form: jo BH svarer ut formfeil i fritekstfelt, feks strukturert felt: varslet for sent, og fritekst: tekstmelding oppfyller ikke formkrav»
- **Begrunnelse eller forbehold:** Det siste svaret avklarer «kanskje» i det første, og formfeil ved bare en del av kravet.
- **Status:** gjelder. Det siste svaret går foran lesningen «43: B».
- **Regelen:** Feil form er ikke et eget valg. BH bruker den vanlige innsigelsen mot varselet, for eksempel at det kom for sent, og skriver formfeilen i begrunnelsen.

## 44

- **Svaret:** [8067572534](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067572534) · **Spørsmålet:** [8067437807](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067437807)
- **Spørsmål:** Må en ny sak begynne med et brev?
- **Alternativer:** A (anbefalt): ja, påberopelsen som brev som viser til e-posten / B: bare dokumentet, med registreringsbrev
- **Ordrett:** «44 A slik du begrunner det»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** En ny sak begynner med påberopelsen sendt som brev.

## 45

- **Svaret:** [8067743473](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067743473) · **Spørsmålet:** [8067641902](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067641902)
- **Spørsmål:** Hvor mange beløp ved flere innsigelser? 14 dager, 33.4 og 33.6.1 for sent
- **Alternativer:** A (anbefalt): ett tall for hvert tilfelle (0, 6, 14) / B: to tall
- **Ordrett:** «45 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Presisert av 76 D og 78 C: Hvert tall forutsetter at også de neste innsigelsene fører fram.
- **Regelen:** BH oppgir ett tall for hvert tilfelle av innsigelser.

## 46

- **Svaret:** [8067743473](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067743473) · **Spørsmålet:** [8067641902](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067641902)
- **Spørsmål:** Avvises et varsel som er sendt før pålegget ble mottatt?
- **Alternativer:** A (anbefalt): nei, skjemaet ber TE kontrollere datoene, og BH kan gjøre innsigelse / B: ja
- **Ordrett:** «46 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. –
- **Regelen:** Løsningen avviser ikke et varsel fordi det er eldre enn pålegget.

## 47

- **Svaret:** [8067764010](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067764010) · **Spørsmålet:** [8067743473](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067743473)
- **Spørsmål:** Må BH svare på varselet og kravet samtidig når kravet er sendt?
- **Alternativer:** A, som i dag: nei / B (anbefalt): ja. Vil BH si fra med en gang, gjør de det i et innlegg, og svaret viser til det og datoen
- **Ordrett:** «47 B». Først: «Svar på varselet: hvorfor må ikke BH svare på varsel og krav samtidig?? Standpunktet til varsel har konsekvenser for kravet»
- **Begrunnelse eller forbehold:** Begrunnelsen: varselet har konsekvenser for kravet.
- **Status:** gjelder. –
- **Regelen:** Er kravet sendt, svarer BH på varselet og kravet i ett svar. Bare før det kan de svare på varselet alene.

## 48

- **Svaret:** [8068382285](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068382285) · **Spørsmålet:** [8068265280](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068265280)
- **Spørsmål:** Hva gjelder beløpene når BH frafaller pålegget, til de har svart på nytt? 600 000 kr krevd og godtatt, en femdel utført
- **Alternativer:** A (anbefalt), som i dag: 600 000 kr er med i summen til BH svarer på nytt, og skjemaet minner BH på det før frafallet sendes / B: kravet er ubesvart til BH har svart på nytt
- **Ordrett:** «48 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Utfyller 32.
- **Regelen:** Beløpene står til BH svarer på nytt, og skjemaet minner BH på det før frafallet sendes.

## 49

- **Svaret:** [8068382285](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068382285) · **Spørsmålet:** [8068265280](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068265280)
- **Spørsmål:** Kan TE trekke påberopelsen når BH har godkjent forholdet som en endring? KA-U93 (22.12) og OV-U144 punkt 1 (23.12) sier hver sin ting
- **Alternativer:** A: nei, TE kan bare trekke kravene / B (anbefalt): ja, bare en endringsordre som omfatter saken, sperrer
- **Ordrett:** «49 B»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. Endrer KA-U93 og KA-U51 punkt 7. 59 B endrer det: At saken er avsluttet, sperrer også.
- **Regelen:** TE kan trekke påberopelsen også når BH har godkjent forholdet. Bare en endringsordre som omfatter saken, sperrer.

## 25-F9 Varslene i brevet med påberopelsen

- **Svaret:** [8068265280](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068265280) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «feil. Det går i dag, se skjema for forholdet»
- **Begrunnelse eller forbehold:** Svar på punkt 9 i utkast 15 om varslene i det samme brevet. Sitatet er gjengitt i R6.
- **Status:** gjelder. –
- **Regelen:** Varsler om vederlag og frist kan stå i samme brev som påberopelsen, som egne varsler (VS-U123).

## 25-F10 Varslene knyttes til grunnen

- **Svaret:** [8068265280](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068265280) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Ellers diskuterr tidligere at varsler knyttes til grunnen, i går og i dag.»
- **Begrunnelse eller forbehold:** Gjengitt i R7.
- **Status:** gjelder. Bygger på 8.
- **Regelen:** Kravposten knyttes til grunnen gjennom varselet den bygger på.

## 25-F11 Ingen flere runder med utkast

- **Svaret:** [8068382285](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068382285) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Ja, konrroller historikk. Modell får ks av astra. Så forrsetter vi med Dafny osv da flere runder med utkast blir bare surr.»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Bestilling.
- **Regelen:** Registeret kontrolleres mot historikken, Codex (gpt-6.3-astra) kontrollerer modellen, og så følger Dafny. Teksten rettes ikke i flere runder.

## 25-F12 Codex Astra og verktøyøkta

- **Svaret:** [8061634613](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061634613) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Fint om vi prøver med Codex Astra 6.3 også. Start ny verktøyøkt på sonnet medium»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Bestilling, gjennomført.
- **Regelen:** Codex Astra prøves også, og verktøyøkta går på Sonnet med innsats medium.

## 25-F13 Kontroll av fasiten

- **Svaret:** [8068265280](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068265280) · **Spørsmålet:** – (føring)
- **Spørsmål:** –
- **Alternativer:** –
- **Ordrett:** «Hvordan vet vi at vedtaksøkta lager riktig fasit? Har den fått mine 40+ svar med begrunnelse og alternativer?»
- **Begrunnelse eller forbehold:** Grunnen til at registeret ble laget.
- **Status:** gjelder. –
- **Regelen:** Fasiten bygger på svarene med spørsmål, alternativer og begrunnelse, ikke på et sammendrag.

## 51

- **Svaret:** [8070572516](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070572516) · **Spørsmålet:** [8069307954](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8069307954) (der med nummer 50)
- **Spørsmål:** Hvor mange beløp oppgir BH når to innsigelser bare begrenser kravet?
- **Alternativer:** A (anbefalt): tre tall, og det fjerde tilfellet i begrunnelsen / B: fire tall
- **Ordrett:** «tre tall». Først: «Kan slike særskilte krav naturlig og logisk kan anvende enhetspriser? Er det ikke fire tall hvis ingen av BHs innsigelser fører frem?»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. Utfyller 45, og er presisert som den. Eksempelet med justerte enhetspriser er endret av 56 a.
- **Regelen:** BH oppgir ett tall for hver innsigelse og ett hvis ingen fører fram. Tilfellet der bare den første fører fram, skrives i begrunnelsen.

## 52

- **Svaret:** [8070965177](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070965177) · **Spørsmålet:** [8070821961](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070821961)
- **Spørsmål:** Hvor står det at fremdriften ikke ble hindret (33.1), i rekkefølgen i svaret?
- **Alternativer:** A (anbefalt), som i dag: mellom V4 og V3, så utfallet er 0 dager / B: teksten står, og utfallet er 6 dager
- **Ordrett:** «52 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder.
- **Regelen:** Mener BH at fremdriften ikke ble hindret, står det mellom 33.6.2 og 33.6.1.

## 53 a

- **Svaret:** [8070990630](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070990630) · **Spørsmålet:** [8070965177](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070965177)
- **Spørsmål:** Skal TE kunne kreve et fradrag i en KOE?
- **Alternativer:** A (anbefalt): nei, TE krever nettobeløpet, og BH fører et fradrag i endringsordren / B: ja
- **Ordrett:** «Ja, ikke fradrag i KOE». Først: «TE kan vel ikke be om fradrag i KOE nå. Burde han kunne det?»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Endrer KA-U88 punkt 3 og KA-U51 punkt 8.
- **Regelen:** Et vederlagskrav i en KOE er ikke et fradrag.

## 53 b

- **Svaret:** [8070990630](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070990630) · **Spørsmålet:** [8070965177](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070965177)
- **Spørsmål:** Skal en forseringssak som viser til avslaget på fristkravet, hindre TE i å trekke påberopelsen?
- **Alternativer:** A (anbefalt): nei, bare en endringsordre sperrer / B, som i dag: ja
- **Ordrett:** «forsering hindrer ikke trekk»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. Utfyller 49. Endrer KA-U51 punkt 9. 59 B endrer «bare en endringsordre sperrer»: At saken er avsluttet, sperrer også.
- **Regelen:** En forseringssak hindrer ikke TE i å trekke påberopelsen.

## 54

- **Svaret:** [8070965177](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070965177) · **Spørsmålet:** [8070821961](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070821961)
- **Spørsmål:** Oppgir BH et beløp for justerte enhetspriser?
- **Alternativer:** A (anbefalt), som i dag: bare for tilfellet der innsigelsen fører fram / B: i alle tilfellene / C: aldri
- **Ordrett:** «54 A»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet av 56 a.
- **Regelen:** For justerte enhetspriser oppgir BH et beløp bare når innsigelsen fører fram. Ellers sier de om de godkjenner at prisene justeres.

## 55

- **Svaret:** [8072338609](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8072338609) · **Spørsmålet:** [8071635065](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8071635065)
- **Spørsmål:** Kan TE trekke bare fristkravet når en forseringssak viser til avslaget på det?
- **Alternativer:** A, som i dag: nei, og de kan heller ikke godta avslaget / B (anbefalt): ja, begge deler. Bare en endringsordre sperrer, og forseringssaken viser hva som er trukket eller godtatt, med datoen
- **Ordrett:** «55 B»
- **Begrunnelse eller forbehold:** Oppdragsgiver fikk før svaret vite at B også lar TE godta avslaget på forholdet.
- **Status:** gjelder delvis. Utvider 53 b. Endrer KA-U51 punkt 9, FO-U10 punkt 9 og HF-U35 punkt 3. 59 B endrer «bare en endringsordre sperrer»: At saken er avsluttet, sperrer også.
- **Regelen:** En forseringssak hindrer verken trekk eller godtakelse av avslaget.

## 56

- **Svaret:** [8072338609](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8072338609) · **Spørsmålet:** [8071635065](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8071635065)
- **Spørsmål:** Hva oppgir BH når bare én av to grunner til å justere enhetsprisene ble varslet for sent?
- **Alternativer:** A: ett beløp for hele kravposten / B (anbefalt): et beløp bare for den delen som ble varslet for sent
- **Ordrett:** «56 slik det er i dag er vel at anslag enten fra regningsarbeid eller enhetspriser aldri godkjennes - de er til info. Oppgjørsmetoden godkjennes.»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. A og B er forkastet. Bekreftet av 56 a.
- **Regelen:** Et anslag godkjennes aldri. BH godkjenner eller avslår oppgjørsformen.

## 56 a

- **Svaret:** [8072423523](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8072423523) · **Spørsmålet:** [8072338609](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8072338609)
- **Spørsmål:** Skal BH oppgi et beløp for justerte enhetspriser når varselet kom for sent?
- **Alternativer:** A, som i 54 A: ja, for tilfellet der innsigelsen fører fram / B (anbefalt): nei, aldri. BH sier at prisene bare justeres slik de måtte forstå, og beskriver justeringen
- **Ordrett:** «56a B. Faktisk justering oppgis kun vis løsningen senere støtter at de faktiske enhetspriser oppgis»
- **Begrunnelse eller forbehold:** Justeringen oppgis først hvis løsningen senere støtter de faktiske enhetsprisene.
- **Status:** gjelder. Erstatter 54. Endrer eksempelet i 51 og OV-U115 punkt 23.
- **Regelen:** BH oppgir aldri et beløp for justerte enhetspriser, og heller ikke justeringen i et eget felt.

## 57

- **Svaret:** [8072338609](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8072338609) · **Spørsmålet:** [8071635065](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8071635065)
- **Spørsmål:** Kan BH fortsatt si at dagene kom for sent, når et nytt krav ikke lenger nevner at de ble krevd før forespørselen?
- **Alternativer:** A (anbefalt): ja, for den fristen, til TE retter datoen / B: nei, bare kravet som står, teller / C: løsningen sperrer aldri innsigelsen
- **Ordrett:** «57 A»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet av 67 B. Presiserte VS-U88 punkt 6.
- **Regelen:** Har TE sagt at dagene for en frist ble krevd før forespørselen, gjelder det også mot senere krav, til TE retter datoen.

## 58

- **Svaret:** [8073516480](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073516480), bekreftet i [8073696661](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8073696661) · **Spørsmålet:** [8073391224](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8073391224)
- **Spørsmål:** Kan BH be om dagene på nytt når påberopelsen er trukket og sendt igjen?
- **Alternativer:** A (anbefalt): ja, én forespørsel for hver påberopelse / B, som i dag: nei, høyst én i saken / C: ja, og den gamle faller bort med trekket
- **Ordrett:** «58: forespørsel etter 33.6.2 burde knytte seg til grunnen til varselet etter 33.4 - et forhold (påberopelse) kan ha flere som kan ha flere forhold/grunner som kan gi krav på fristforlengeøsd (33.4) som altså foranlediger 33.6.2.» Om orkestratorens lesning: «Du forstår mitt svar til 58 riktig»
- **Begrunnelse eller forbehold:** Svaret valgte ingen av alternativene. Lesningen ble lagt fram og bekreftet.
- **Status:** erstattet av 76 D. Forespørselen gjelder det BH skriver, og ikke ett varsel. 16 B står.
- **Regelen:** Forespørselen gjelder ett varsel etter 33.4. BH kan sende én for hvert varsel, så lenge TE ikke har krevd dager som bygger på det. Svarer TE for sent, rammer innsigelsen bare dagene som bygger på det varselet.

## 59

- **Svaret:** [8074296313](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074296313) · **Spørsmålet:** [8074127656](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074127656)
- **Spørsmål:** Hva skal skje når TE har trukket påberopelsen eller godtatt avslaget på forholdet, og en av partene ombestemmer seg?
- **Alternativer:** A, som i dag: saken kan tas opp igjen / B (anbefalt): saken er avsluttet, og forholdet tas opp igjen i en ny sak / C: B etter et trekk, og A etter et godtatt avslag / D: som B, men BH kan godkjenne eller frafalle etter et godtatt avslag
- **Ordrett:** «59 B. Det er ryddig. Endringsordre kan utstedes for alle forhold, ikke bare endringer. Navnet Endringsordee er misvisende, og ikke brukt helt som kontrakten. Navnet følger av byggherrens prosedyre, og er desuten vanlig praksis i bransjen.»
- **Begrunnelse eller forbehold:** Økta på Claude anbefalte B, og Codex anbefalte A.
- **Status:** gjelder. Erstatter OV-U144 (unntatt om trekk av bare et krav), OV-U146 punkt 2 og OV-U147. Endrer 49, 53 b og 55. 63 A og 64 A presiserer og utfyller den.
- **Regelen:** Trekket av påberopelsen og det godtatte avslaget avslutter saken. Forholdet tas opp igjen i en ny sak, med varslene og forespørselen etter 33.6.2, og uten kravene. BH kan sende en endringsordre uten saken.

## 60

- **Svaret:** [8074296313](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074296313) · **Spørsmålet:** [8073941612](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8073941612)
- **Spørsmål:** Hvilke dager mister vernet når TE hadde krevd noen av dem før forespørselen?
- **Alternativer:** A (anbefalt): bare dagene som bygger på det varselet forespørselen gjelder / B, som i dag: alle dagene for fristen
- **Ordrett:** «60. Ja, BH kan vel det? TE må svare på forespørsel etter 33.6.2 uten ugrunnet opphold», med punkt 33.6.1, 33.6.2 og 33.7 sitert.
- **Begrunnelse eller forbehold:** Svaret gjaldt en annen innsigelse, fristen for å svare på forespørselen.
- **Status:** erstattet. Avgjort av 60 a.
- **Regelen:** –

## 60 a

- **Svaret:** [8074372648](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074372648) · **Spørsmålet:** [8074296313](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074296313)
- **Spørsmål:** Kan BH også si at dagene kom for sent etter punkt 33.6.1, når TE svarte på forespørselen i tide?
- **Alternativer:** A (anbefalt): nei, ikke for dagene de spurte om / B: ja, også for dem
- **Ordrett:** «A»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet av 67 B. Endret 57 («for den fristen»).
- **Regelen:** Vernet faller bare bort for dagene som bygger på det varselet forespørselen gjelder, og bare når det var de dagene som ble krevd før den.

## 61

- **Svaret:** [8074296313](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074296313) · **Spørsmålet:** [8073941612](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8073941612)
- **Spørsmål:** Kan TE ha flere kravposter for nedsatt produktivitet?
- **Alternativer:** A (anbefalt): ja, hver med sin oppgjørsform og sine varsler / B, som i dag: nei
- **Ordrett:** «61 A. Betyr vel også at særskilt varsel følger hver post»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Endrer OV-U107 og OV-U115 punkt 19.
- **Regelen:** TE kan dele kravet for nedsatt produktivitet i flere kravposter, og BH svarer for hver av dem.

## 62

- **Svaret:** [8075202591](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075202591) · **Spørsmålet:** [8074924097](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074924097)
- **Spørsmål:** Kan TE velge forsering når de har godtatt antallet dager, men ikke avslaget på forholdet?
- **Alternativer:** A (anbefalt): ja, for dagene de har godtatt / B: nei
- **Ordrett:** «Eller som anbefalt på alle spørsmål og teksten er for øvrig godkjent»
- **Begrunnelse eller forbehold:** «Eller» er lest som «Ellers» av orkestratoren.
- **Status:** gjelder. Presiserer FO-U10 punkt 1.
- **Regelen:** TE kan velge forsering for de dagene de har godtatt, så lenge de ikke har godtatt avslaget på forholdet.

## 63

- **Svaret:** [8075202591](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075202591) · **Spørsmålet:** [8075018629](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075018629)
- **Spørsmål:** Følger forespørselen etter punkt 33.6.2 varselet til hver sak der varselet brukes?
- **Alternativer:** A (anbefalt): ja / B: nei, bare fra en avsluttet sak til den nye
- **Ordrett:** «Eller som anbefalt på alle spørsmål og teksten er for øvrig godkjent»
- **Begrunnelse eller forbehold:** «Eller» er lest som «Ellers» av orkestratoren.
- **Status:** gjelder delvis. 76 D: Forespørselen følger ikke varselet, men BH kan vise til den i en annen sak. 67 B erstattet leddet om vernet.
- **Regelen:** Forespørselen gjelder varselet, uansett hvilken sak kravet står i. Innsigelsen etter 33.6.2 gjelder der også.

## 64

- **Svaret:** [8075202591](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075202591) · **Spørsmålet:** [8075018629](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075018629)
- **Spørsmål:** Hva skjer med en endringsordre på papir når TE har godtatt avslaget før den legges inn?
- **Alternativer:** A (anbefalt): posten legges inn uten å ta med saken / B, som i dag: posten legges ikke inn
- **Ordrett:** «Eller som anbefalt på alle spørsmål og teksten er for øvrig godkjent»
- **Begrunnelse eller forbehold:** «Eller» er lest som «Ellers» av orkestratoren.
- **Status:** gjelder. Endrer EO-U49 punkt 53, andre setning.
- **Regelen:** Endringsordren legges inn uten å ta med den avsluttede saken, og fristen får dagene.

## 65

- **Svaret:** [8075202591](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075202591) · **Spørsmålet:** [8075018629](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075018629)
- **Spørsmål:** Hvilke dager mister vernet når bare noen av dem ble krevd før forespørselen?
- **Alternativer:** A (anbefalt): alle dagene i svaret som bygger på varselet / B: bare de som ble krevd før
- **Ordrett:** «Eller som anbefalt på alle spørsmål og teksten er for øvrig godkjent»
- **Begrunnelse eller forbehold:** «Eller» er lest som «Ellers» av orkestratoren.
- **Status:** erstattet av 67 B. Presiserte 60 a.
- **Regelen:** Ble noen av dagene som bygger på varselet, krevd før forespørselen, er ingen av dem vernet.

## 66

- **Svaret:** [8075225619](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075225619) · **Spørsmålet:** [8075209737](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075209737)
- **Spørsmål:** Hva gjelder når varslene etter punkt 34.1.3 og 34.3.3 begge kom for sent?
- **Alternativer:** A (anbefalt): begge begrensningene gjelder / B: teksten sier ikke noe, og BH forklarer det i begrunnelsen
- **Ordrett:** «A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Presiserer 51 og 56 a.
- **Regelen:** Innsigelsen etter 34.1.3 gjelder hvilke utgifter som er med, og innsigelsen etter 34.3.3 hvor mye enhetsprisene justeres. Fører begge fram, gjelder begge begrensningene.

## 67

- **Svaret:** [8075591437](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075591437) · **Spørsmålet:** samme
- **Spørsmål:** Skal løsningen hindre BH i å si at dagene kom for sent, når TE har svart på forespørselen?
- **Alternativer:** A, som i dag: ja, etter 57 A, 60 A, 63 A og 65 A / B (anbefalt): nei, løsningen viser hva partene har sagt og hva kontrakten sier / C: bare i svaret på det kravet som svarer på forespørselen, når fristen bygger på ett varsel
- **Ordrett:** «Vi gjør som Claude og codex anbefaler: infen sperre»
- **Begrunnelse eller forbehold:** «Infen» er lest som «ingen» av orkestratoren. Svaret kom før spørsmålet var lagt fram, og oppdragsgiver hadde ikke sett ordlyden i B. De godkjente den etterpå ([8076098499](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076098499)).
- **Status:** gjelder. Erstatter 57, 60 a og 65, og leddet om vernet i 63.
- **Regelen:** Løsningen hindrer aldri innsigelsen etter 33.6.1. Den viser når BH ba om dagene, når TE svarte og med hvor mange dager, og hva 33.6.2 fjerde ledd sier. Partene avgjør om innsigelsen fører fram.

## 68

- **Svaret:** [8075676151](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075676151) · **Spørsmålet:** [8075591605](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075591605)
- **Spørsmål:** Skal TE si hvor mange av dagene som bygger på varselet BH spurte om?
- **Alternativer:** A (anbefalt): nei, BH sier hva de godkjenner for hvert varsel / B, som i dag: ja, når kravet svarer på en forespørsel
- **Ordrett:** «A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. TE trenger ikke fordele dagene på varslene. Etter 76 D svarer BH ikke for hvert varsel.
- **Regelen:** TE trenger ikke fordele dagene på varslene. Gjelder innsigelsen etter 33.6.2 bare noen av varslene, sier BH hvor mange dager de godkjenner for hvert varsel, både hvis den fører fram, og hvis den ikke gjør det.

## 69

- **Svaret:** [8076098499](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076098499) · **Spørsmålet:** [8075871184](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075871184)
- **Spørsmål:** Regnes 30 %-grensen for forsering av 13 eller 14 dager når TE har godtatt svaret om 13?
- **Alternativer:** A (anbefalt): 13 dager / B: 14 dager
- **Ordrett:** «69 A. Svarte på detre i forrige runde. Blir ikke svarene mine registrert lenger ?»
- **Begrunnelse eller forbehold:** Svaret på 62 gjaldt det samme eksempelet. Orkestratoren har lest 69 A som en følge av 62 A.
- **Status:** gjelder. Presiserer FO-U10 punkt 12 og GFK-U29 punkt 3. Ført i FO-U12.
- **Regelen:** Har TE godtatt svaret om dagene, men ikke avslaget på forholdet, regnes 30 %-grensen av dagene de kan forsere for.

## 70

- **Svaret:** [8076098499](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076098499) · **Spørsmålet:** [8075871184](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075871184)
- **Spørsmål:** Viser løsningen opplysningen fra 67 B også når BH bare har bedt om dagene i et dokument?
- **Alternativer:** A (anbefalt): ja, når TE viser til dokumentet i kravet / B: nei, bare for en forespørsel i et brev fra løsningen
- **Ordrett:** «70 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Presiserer 67.
- **Regelen:** Løsningen viser datoen parten har oppgitt, og at forespørselen står i et dokument. 33.6.2 krever brev, og partene avgjør om dokumentet er nok.

## 71

- **Svaret:** [8076666159](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076666159) · **Spørsmålet:** [8076499519](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076499519)
- **Spørsmål:** Skal løsningen noen gang hindre BH i å si at svaret på forespørselen kom for sent?
- **Alternativer:** A, som i dag: bare når TE aldri har vist til varselet BH spurte om / B (anbefalt): nei, aldri når BH har bedt om dagene i et brev / C: ja, når kravet ikke viser til varselet
- **Ordrett:** «B, B, B», på 71, 72 og 73
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. Løsningen hindrer ikke innsigelsen, og partene avgjør om den fører fram. Etter 76 D knyttes dagene og forespørselen ikke til et varsel. Presisert av 75 A.
- **Regelen:** BH sier hvilken forespørsel og hvilke dager innsigelsen gjelder. Begge ser hva den bygger på, og partene avgjør om den fører fram.

## 72

- **Svaret:** [8076666159](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076666159) · **Spørsmålet:** [8076548369](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076548369)
- **Spørsmål:** Kan BH avslå at enhetsprisene justeres, og samtidig si at varselet etter 34.3.3 kom for sent?
- **Alternativer:** A: nei / B (anbefalt): ja
- **Ordrett:** «B, B, B», på 71, 72 og 73
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Presiserer 56 a. Arbeidsvalget S6 faller for justerte enhetspriser. V30 bekrefter at avslaget står foran 34.1.3.
- **Regelen:** Brevet sier at BH avslår justeringen, og at prisene bare justeres slik de måtte forstå hvis avslaget ikke fører fram. Arbeidsvalg fra orkestratoren: Svaret sier ikke mer enn det, og avslaget står etter 34.1.2, men foran 34.1.3 og 34.3.3.

## 73

- **Svaret:** [8076666159](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076666159) · **Spørsmålet:** [8076548369](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076548369)
- **Spørsmål:** Kan noe som bare er sagt, legges til i saken uten en fil?
- **Alternativer:** A (anbefalt): ja / B: nei
- **Ordrett:** «B, B, B», på 71, 72 og 73
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. OV-U79 står.
- **Regelen:** Et dokument legges alltid til med en fil. Er noe bare sagt, laster parten opp et referat eller et notat.

## 74

- **Svaret:** [8086785413](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086785413) · **Spørsmålet:** [8086251189](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086251189)
- **Spørsmål:** Skal BH fordele kravet på deler, og løsningen regne ut tallene i svaret, når innsigelsene gjelder ulike deler av kravet?
- **Alternativer:** A (anbefalt): ja / B, nærmest i dag: BH skriver selv alle tallene for hver del, og løsningen avviser svaret når de ikke stemmer
- **Ordrett:** «Velger 74 A»
- **Begrunnelse eller forbehold:** Oppdragsgiver så en tegning av forløpet, dagens skjema og en skisse av skjemaet før svaret.
- **Status:** erstattet av 76 D for dagene og av 78 C for beløp. Ikke ført som vedtak.
- **Regelen:** BH oppgir for hver del varslene og forespørslene, og hva de godkjenner. Løsningen regner ut tallene. Hvert tall forutsetter at også alle de neste fører fram, og at de foran ikke gjør det.

## 75

- **Svaret:** [8086917752](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086917752) · **Spørsmålet:** [8086787601](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086787601)
- **Spørsmål:** Skal TE oppgi når de mottok forespørselen om dagene (33.6.2), når den er sendt fra løsningen?
- **Alternativer:** A (anbefalt): nei / B, som i V34: ja, frivillig
- **Ordrett:** «75 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Erstatter V34 og presiserer 71.
- **Regelen:** Løsningen viser når forespørselen ble sendt, og når den ble levert til prosjekthotellet. Mener TE at de mottok den senere, skriver de det i begrunnelsen. Løsningen avgjør ikke når den ble mottatt. Står den i et dokument, oppgir TE datoen som før.

## 76

- **Svaret:** [8088068658](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088068658) · **Spørsmålet:** [8088037418](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088037418)
- **Spørsmål:** Hva gjelder varselet etter punkt 33.4, og hvordan svarer BH på det?
- **Alternativer:** D (anbefalt): varselet gjelder forholdet, altså årsaken, og BH svarer samlet / B: som vedtakene nå. A, der BH deler dagene i deler, var forkastet før spørsmålet ble stilt
- **Ordrett:** «D og D som anbefalt». Før svaret: «Er forhold a eller y? Hva hvis vi sammenligner med 33.2 som også sier "forholdet"?»
- **Begrunnelse eller forbehold:** Oppdragsgiver visste at teksten ikke var lest av andre etter de siste rettingene.
- **Status:** gjelder. Erstatter 58 og V35, og endrer 8, 63, 68, 71, 74 og V36. 79 A har erstattet en setning i punkt 2. Ført som VS-U163.
- **Regelen:** Se de seks punktene i VS-U163.

## 77

- **Svaret:** [8088068658](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088068658) · **Spørsmålet:** [8088037418](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088037418)
- **Spørsmål:** Skal det samme gjelde varselet om vederlag etter punkt 34.1.2?
- **Alternativer:** D (anbefalt): ja / B: som vedtakene nå
- **Ordrett:** «D og D som anbefalt»
- **Begrunnelse eller forbehold:** Som 76.
- **Status:** gjelder. Erstatter V32, og endrer 8. Ført som VS-U164.
- **Regelen:** Se VS-U164.

## 78

- **Svaret:** [8089001897](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089001897) · **Spørsmålet:** [8088940672](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088940672)
- **Spørsmål:** Skal et beløp kunne deles innenfor en kravpost i BHs svar?
- **Alternativer:** C (anbefalt): nei / D, 74 A for beløp: ja. A og B i [den første versjonen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088716221) ble ikke valgt
- **Ordrett:** «C anbefalt. Er BH uenig i hvordan posten samler flere forhold så avslår han, skriver dette, så kan TE evt fremlegge nytt krav med flere poster». Om den første versjonen: «Forstår ikke 78. Er ikke det ulike kravposter? En for betong og en for armering»
- **Begrunnelse eller forbehold:** Tillegget erstatter siste setning i C.
- **Status:** gjelder. Erstatter 74. Ført som VS-U165.
- **Regelen:** Se VS-U165.

## 79

- **Svaret:** [8088940672](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088940672) · **Spørsmålet:** [8088716221](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088716221)
- **Spørsmål:** Når er kravet selv et varsel?
- **Alternativer:** A (anbefalt): når det ikke viser til et annet, eller når TE sier det / B, slik 76 D var: når det ikke finnes et annet, eller når TE sier det
- **Ordrett:** «79 A»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Endrer 76, og gjelder også 77. Ført i VS-U163 punkt 2.
- **Regelen:** Se VS-U163 punkt 2.

## 80

- **Svaret:** [8089609400](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089609400) · **Spørsmålet:** [8089544710](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089544710)
- **Spørsmål:** Kan en innsigelse etter punkt 32.2 gjelde bare ett av flere varsler om samme pålegg?
- **Alternativer:** A (anbefalt): nei, BH svarer samlet / B: ja, og BH kan likevel godkjenne endringen
- **Ordrett:** «80 A på ubesvart spørsmål»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Endrer 8 for varslene etter 32.2. Ført som VS-U166.
- **Regelen:** Se VS-U166.

## 81

- **Svaret:** [8089715637](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089715637) · **Spørsmålet:** [8089622671](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089622671)
- **Spørsmål:** Kan BH kreve et tilbud og samtidig si hva det sene varselet fører til?
- **Alternativer:** A (anbefalt): ja / B: nei, svaret sier at varselet kom for sent, men ikke hva det fører til
- **Ordrett:** «81 A, ja og dette gjelder generelt da kontraktens punkt 5 sier at innsigelser må fremmes uten ugrunnet opphold. Skjema som BH fyller ut kan da ikke "fjerne" BHs mulighet til å fremme innsigelsen»
- **Begrunnelse eller forbehold:** Oppdragsgiver ga en generell regel i det samme svaret.
- **Status:** gjelder. Presiserer 72. Ført som VS-U167, sammen med 82 og 83.
- **Regelen:** Se VS-U167.

## 82

- **Svaret:** [8089885017](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089885017) · **Spørsmålet:** [8089812473](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089812473)
- **Spørsmål:** Kan BH frafalle pålegget og samtidig si at TE varslet for sent?
- **Alternativer:** A (anbefalt): nei / B: ja, som et subsidiært standpunkt
- **Ordrett:** «82: BH sier jo da prinsipalt at det ble varslet for sent. Subsidiært frafalt. Er ikke det klart?»
- **Begrunnelse eller forbehold:** Lest som B av orkestratoren, som sa det til oppdragsgiver.
- **Status:** gjelder. Endrer GR-U41 punkt 2. Ført som VS-U167.
- **Regelen:** Se VS-U167.

## 83

- **Svaret:** [8089945476](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089945476) · **Spørsmålet:** [8089873418](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089873418)
- **Spørsmål:** Gjelder regelen også når det er TEs valg som gjør at skjemaet ikke har innsigelsen?
- **Alternativer:** A (anbefalt): ja / B: nei, regelen gjelder bare BHs egne valg i svaret
- **Ordrett:** «83 A og ja og ja.»
- **Begrunnelse eller forbehold:** De to andre svarene gjelder setningene som er tatt ut, og et tillegg i vedtaksskillen. Etterpå spurte oppdragsgiver om 34.3.3 og 34.4, ordrett: «Hva er hensikten med at BH skal si noe om dette?» En ny midterste setning er godkjent med «ja til begge» ([8090347303](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090347303)).
- **Status:** gjelder. Endrer OV-U115 punkt 23 og VS-U164. Ført som VS-U167.
- **Regelen:** Se VS-U167.

## V30

- **Svaret:** [8086427082](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082) · **Spørsmålet:** [8086295746](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086295746)
- **Spørsmål:** Varselet om utgiftene (34.1.3) kom for sent, og BH avslår også at enhetsprisene justeres. Hva står først i svaret?
- **Alternativer:** Avslaget (anbefalt) / innsigelsen
- **Ordrett:** «Avslaget»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Bekrefter arbeidsvalget til 72.
- **Regelen:** Avslaget står foran innsigelsen etter 34.1.3.

## V31

- **Svaret:** [8086427082](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082) · **Spørsmålet:** [8086295746](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086295746)
- **Spørsmål:** BH mener at en kravpost med justerte enhetspriser skal gjøres opp som regningsarbeid. Kan de samtidig avslå at enhetsprisene justeres?
- **Alternativer:** Ja, med regningsarbeid først (anbefalt) / nei
- **Ordrett:** «Ja, med regningsarbeid først»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. Følger av VS-U56 og 72.
- **Regelen:** Svaret sier først regningsarbeid. Hvis enhetspriser likevel gjelder, justeres de ikke.

## V32

- **Svaret:** [8086427082](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082) · **Spørsmålet:** [8086295746](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086295746)
- **Spørsmål:** TE varslet to ganger etter 34.1.2, og bare det siste varselet kom for sent. Kravposten har ikke noe beløp. Hva er tapt hvis innsigelsen fører fram?
- **Alternativer:** Bare det som bygger på det siste varselet (anbefalt) / BH må svare for hele posten
- **Ordrett:** «Bare det som bygger på det siste varselet»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet av 77 D: BH beskriver med ord hva som eventuelt står igjen.
- **Regelen:** Se VS-U164.

## V33

- **Svaret:** [8086427082](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082) · **Spørsmålet:** [8086295746](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086295746)
- **Spørsmål:** BH mener at posten er regningsarbeid, avslår justeringen, og mener at varselet om utgiftene (34.1.3) kom for sent. Hva gjelder når TE godtar?
- **Alternativer:** Regningsarbeid, uten utgiftene som alt var påløpt (anbefalt) / regningsarbeid uten begrensning
- **Ordrett:** «Regningsarbeid, uten utgiftene som alt var påløpt»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder.
- **Regelen:** Innsigelsen etter 34.1.3 gjelder også for regningsarbeidet.

## V34

- **Svaret:** [8086427082](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082) · **Spørsmålet:** [8086295746](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086295746)
- **Spørsmål:** Hvilken dato viser løsningen for når TE mottok forespørselen om dagene (33.6.2)?
- **Alternativer:** Datoen de selv oppgir (anbefalt) / alltid sendedatoen
- **Ordrett:** «Datoen de selv oppgir»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet av 75 A.
- **Regelen:** –

## V35

- **Svaret:** [8086427082](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082) · **Spørsmålet:** [8086295746](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086295746)
- **Spørsmål:** BH ba om dagene for stein. TE krever dager på et annet varsel, og bytter så til varselet om stein i et kort brev. Er brevet med byttet svaret på forespørselen?
- **Alternativer:** Ja (anbefalt) / nei, bare et nytt krav er et svar
- **Ordrett:** «Ja»
- **Begrunnelse eller forbehold:** –
- **Status:** erstattet av 76 D punkt 4: TE sier selv om et brev svarer på forespørselen. Ikke ført som vedtak.
- **Regelen:** Løsningen viser datoen for byttet som svaret, og BH kan ikke be om dagene for det varselet på nytt. BH kan fortsatt mene at svaret kom for sent.

## V36

- **Svaret:** [8086427082](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082) · **Spørsmålet:** [8086295746](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086295746)
- **Spørsmål:** BH ba om dagene for stein i sak A. I sak B krever TE dager uten å vise til det varselet. Kan BH bruke forespørselen fra sak A i svaret i sak B?
- **Alternativer:** Ja (anbefalt) / nei, bare når kravet der viser til varselet om stein
- **Ordrett:** «Ja»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder delvis. BH kan bruke forespørselen fra en annen sak, og det står i 76 D punkt 5. At begge ser hvilket varsel den gjaldt, har ikke lenger noe å gjelde for. Ikke ført som en egen post.
- **Regelen:** Begge ser hvilken sak og hvilket varsel forespørselen gjaldt.

## V37

- **Svaret:** [8086427082](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082) · **Spørsmålet:** [8086295746](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086295746)
- **Spørsmål:** Hva avgjør når den nye kjernen og Lean-modellen gir ulikt svar?
- **Alternativer:** Vedtaket (anbefalt) / modellen
- **Ordrett:** «Bør avgjøres konkret om modellen eller vedtakene har beste løsning. Vedtak har mye historikk som kan undersøkes; modellen viser kanskje et enklee»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder. En føring for arbeidet. Den gjelder ikke partene og er ikke et vedtak.
- **Regelen:** Orkestratorens lesning: Hvert avvik vurderes konkret. Er modellens løsning bedre, legges den fram for oppdragsgiver som en endring av vedtaket. Til det er avgjort, gjelder vedtaket.

## 26-F1 Valgene lagt fram i spørsmålsverktøyet

- **Svaret:** [8086295746](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086295746) · **Spørsmålet:** – (føring)
- **Spørsmål:** Ingen.
- **Alternativer:** –
- **Ordrett:** «Legg frem valgene du har tatt med spørsmålsverktøyet.»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder for V30–V37.
- **Regelen:** Arbeidsvalgene stilles i spørsmålsverktøyet, også når de gjelder kontrakten.

## 26-F2 Tegningene holdes oppdatert

- **Svaret:** [8086785413](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086785413) · **Spørsmålet:** – (føring)
- **Spørsmål:** Ingen.
- **Alternativer:** –
- **Ordrett:** «Tenker også det kan være fint å lagre disse tegningene, og holde dem oppdatert mot vedtakene.» Om regelen orkestratoren skrev: «Fin regel om tegning» ([8086917752](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086917752))
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder.
- **Regelen:** Viser en tegning i `docs/vedtaksregister/` noe vedtaket endrer, rettes tegningen i samme PR. Lista i README-fila ved tegningene sier hvilke vedtak hver tegning viser.

## Teksten i #3501

- **Svaret:** [8075202591](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075202591) · **Spørsmålet:** «Tekst oppdragsgiver ikke har sett» i [#3501](https://github.com/khjohns/endringsmeldinger/pull/3501), på `49562aee`
- **Spørsmål:** Godkjennes teksten, med reglene, lesningene og arbeidsvalgene som ble lagt fram?
- **Alternativer:** –
- **Ordrett:** «Har du lest kontrakten for 34.1.3 og 34.3.3, når det gjelder valg nr 1 - usikker på særlig 34.1.3. Eller som anbefalt på alle spørsmål og teksten er for øvrig godkjent»
- **Begrunnelse eller forbehold:** «Valg nr 1», om innsigelsene etter punkt 34.1.3 og 34.3.3 samtidig, er ikke godkjent med dette. Det er avgjort av 66.
- **Status:** gjelder.
- **Regelen:** Teksten er godkjent med arbeidsvalgene som ble vist, også [V27 og V28](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074749320), [V29 B](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075138375) og [nr. 3–5](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074924320).

## Teksten i #3501 etter 62–68

- **Svaret:** [8076098499](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076098499) · **Spørsmålet:** rad 21–26 i «Tekst oppdragsgiver ikke har sett» i [#3501](https://github.com/khjohns/endringsmeldinger/pull/3501), på `3d1b7d068`
- **Spørsmål:** Godkjennes teksten etter 62–68, med slutningene som ble lagt fram?
- **Alternativer:** –
- **Ordrett:** «Godkjenner teksten»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder.
- **Regelen:** Teksten er godkjent, med slutningene merket «lest ut» i VS-U151, VS-U154, VS-U155, EO-U78 og FO-U11.

## Teksten i #3515

- **Svaret:** [8076994393](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076994393) · **Spørsmålet:** «Tekst oppdragsgiver ikke har sett» i [#3515](https://github.com/khjohns/endringsmeldinger/pull/3515), på `5fa33e2bf`
- **Spørsmål:** Godkjennes teksten i VS-U158 og de to arbeidsvalgene der?
- **Alternativer:** –
- **Ordrett:** «Godkjenner teksten og arbeidsvalgene»
- **Begrunnelse eller forbehold:** –
- **Status:** gjelder.
- **Regelen:** Setningen om unntaket fra punkt 15, følgen når TE godtar svaret, og arbeidsvalgene i VS-U158 er godkjent.

## Utkast 15

- **Svaret:** [8070572516](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8070572516) · **Spørsmålet:** [8069307954](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8069307954)
- **Spørsmål:** Godkjennes teksten på 37c7336, med punkt 15 og de tre andre lesningene?
- **Alternativer:** –
- **Ordrett:** «Ja, behold punkt 15, tre tall, og resten godkjennes»
- **Begrunnelse eller forbehold:** Teksten kontrolleres mot dekningstabellen før den føres. En regel som må endres, vises først.
- **Status:** gjelder.
- **Regelen:** De to vedtakene er godkjent slik de står. Innsigelsen etter 34.1.2 rammer bare kravpostene som bygger på varselet.

## Bestillinger orkestratoren bare har gjengitt

Ikke ordrette, og ikke talt med.

- [8035718324](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8035718324), 24.12: Finn og fjern roten, og rett ikke tilfellene ett for ett.
- [8047106730](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8047106730), 24.12: Start trinn 5 uten at modellen er valgt. Gjennomført.
- [8061835166](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8061835166), 25.12: Samle portene, dekningen og Dafny i #3498. Gjennomført, og ordrett i #3498.
- [8067437807](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067437807), 25.12: Gå gjennom åpne issues fra de siste tre døgnene mot lista. Gjennomført.
