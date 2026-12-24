# Beslutningstabell for innsigelsen mot et varsel

Grunnlaget for testene av den felles regelen i [#3294](https://github.com/khjohns/endringsmeldinger/issues/3294). Den er laget etter
[svarene fra oppdragsgiver 23.12](../vedlegg/varselmodellen-2026-12-23/framlegging.md#svarene) i
[#3414](https://github.com/khjohns/endringsmeldinger/issues/3414). De er ført som
[VS-U137](../plans/vedtak.md#vs-u137) til [VS-U140](../plans/vedtak.md#vs-u140). **Teksten i vedtakene
gjelder ved motstrid.** Testen viser til ID-en i raden.

**Kildene:** «Svar 1.2» er punkt 2 i svaret på spørsmål 1, og «Svar 2 A» er alternativ A på spørsmål 2. «Lesning» betyr at raden er lest ut av
svarene og vedtakene, og ikke er oppdragsgivers ord. Radene er ikke kjørt, for regelen er
ikke bygget.

![Den nye regelen](../vedlegg/varselmodellen-2026-12-23/7c-den-nye-regelen.svg)

## Ordene

- **Står:** Innsigelsen gjelder kravet eller kravposten, med datoen den først ble gjort.
- **Må ta stilling:** Byggherren må si om innsigelsen gjelder. Før det kan et svar på kravet verken sendes fra løsningen eller legges til.
  Et svar som bare gjelder et annet varsel, kan sendes (IV-71).
- **Gjelder ikke:** Byggherren har svart, og blir ikke spurt igjen.
- **Vises:** Innsigelsen gjelder noe annet og hindrer ikke noe. Løsningen viser den med datoen.

Sier byggherren ja, står innsigelsen med den første datoen. Er varselet gitt etter innsigelsen, er svaret en innsigelse mot det varselet, med
datoen byggherren sier det (VS-U137 punkt 11, lesning). Sier byggherren nei for en kravpost, gjelder den ikke det nye, og den er ikke gitt
opp for det den alt gjaldt. Etter de andre bestemmelsene er svaret at varselet kom i tide, og da er innsigelsen gitt opp (VS-U137 punkt 12). Løsningen avgjør aldri om varselet kom for sent.

## <a id="regelen"></a>Regelen

Tabellen brukes når byggherren har gjort innsigelse etter **den samme bestemmelsen**. Et varsel etter en annen bestemmelse er aldri det samme
varselet, og innsigelsen gjelder ikke det (IV-29 og IV-69). Har byggherren sagt ulike ting, gjelder det siste. Radene prøves ovenfra, og den første som
passer, gjelder.

| ID | Tilfellet | Varselet | Det fristen regnes fra | Utfallet | Kilde |
| --- | --- | --- | --- | --- | --- |
| IM-01 | Byggherren har uttrykkelig gitt opp innsigelsen for kravet eller kravposten, eller sagt at varselet kom i tide | – | – | Ingen innsigelse | Svar 1.1, VS-U96 punkt 10 |
| IM-02 | Byggherren har sagt at innsigelsen gjelder kravet eller kravposten med dette varselet | Det samme | – | Står | VS-U132 punkt 3 |
| IM-03 | Byggherren har sagt at den ikke gjelder kravet eller kravposten med dette varselet, eller har avgrenset den til andre | Det samme | – | Gjelder ikke | VS-U132 punkt 3, VS-U134 |
| IM-04 | Punkt 34.4: Kravposten sto i kravet med dette varselet, og byggherren gjorde bare innsigelse for en annen kravpost | Det samme | – | Gjelder ikke | VS-U133 |
| IM-05 | Punkt 34.3.3: Et svar som er lagt til, nevner bare en annen kravpost, og sier ikke at innsigelsen er avgrenset til den | Det samme | – | Må ta stilling | Svar 6 A |
| IM-06 | Ellers | Det samme | Det samme | Står | Svar 1.1 |
| IM-07 | Ellers | Det samme | Nytt, eller løsningen vet det ikke | Må ta stilling | Svar 2 A |
| IM-08 | Ellers | Nytt | Det samme, eller ukjent for en kravpost innsigelsen gjelder | Må ta stilling | Svar 2 A. «Ukjent»: lesning |
| IM-09 | Ellers | Nytt | Nytt, eller ukjent for en kravpost innsigelsen ikke gjelder | Vises | Svar 2 A |

### <a id="listen"></a>Det som er ulikt for hver bestemmelse

| ID | Bestemmelsen | Fristen regnes fra | Når er det nytt? |
| --- | --- | --- | --- |
| IM-10 | 32.2, 33.4 og 34.1.2 | Pålegget eller forholdet | Aldri i samme sak. Trekkes påberopelsen, begynner det på nytt (IM-55) |
| IM-11 | 34.1.3 | Utgiftene | For en annen særskilt post enn den innsigelsen gjelder |
| IM-12 | 33.6.1 | Dagene kan beregnes | Regnes som det samme. Hver ny versjon av kravet er et nytt varsel om dagene, så IM-08 gjelder |
| IM-13 | 33.6.2 | Forespørselen | Aldri for den samme forespørselen. Varselet er her det første svaret på den, også når det er en begrunnelse uten dager. Et senere fristkrav er ikke et nytt svar på den, så IM-06 gjelder |
| IM-14 | 34.3.3 | Grunnen | Når totalentreprenøren oppgir en ny. Mangler den, er den den samme for den samme kravposten med det samme varselet, og ellers ukjent |
| IM-15 | 34.4 | Arbeidet | Det samme for en kravpost innsigelsen gjelder. Ukjent for en annen kravpost |

## <a id="e-posten"></a>Når byggherren legger til en e-post

Når raden ikke sier noe annet: Saken gjelder svikt. Totalentreprenøren krever fast sum, 80 000 kr, 26. oktober, og kravet er selv varselet
etter punkt 34.1.2. Byggherren svarer 2. november at varselet kom for sent, og godkjenner subsidiært 50 000 kr. 20. november godkjenner
byggherren 80 000 kr i en e-post som ikke nevner varselet. Den legges til 23. november.

| ID | Hva som skjer | Resultat | Kilde |
| --- | --- | --- | --- |
| IM-20 | Byggherren åpner skjemaet | «Innsigelsen fra 2. november står» er fylt ut. Valget «Svaret sier ikke noe om varselet» finnes ikke | Svar 1.2. Valget: lesning |
| IM-21 | Byggherren bekrefter | Prinsipalt 0 kr, subsidiært 80 000 kr. Ikke enighet. Bekreftelsen er byggherrens utsagn 23. november, viser til 2. november og står ikke som noe e-posten sa | Svar 1.1 og 1.2. Lagringen: lesning |
| IM-22 | Som IM-21, men e-posten godkjenner 50 000 kr | Prinsipalt 0 kr, subsidiært 50 000 kr. Ikke enighet | Svar 1.1 |
| IM-23 | Byggherren gir opp innsigelsen | 80 000 kr er godkjent, og partene er enige fra 20. november, da e-posten ble sendt | Svar 1.2, OV-U115 punkt 25, VS-U96 punkt 12 |
| IM-24 | E-posten sier selv at innsigelsen er gitt opp | Som IM-23 | VS-U96 punkt 12 |
| IM-25 | Som IM-21. Totalentreprenøren åpner svaret for å godta det | Totalentreprenøren ser 0 kr, eller 80 000 kr hvis varselet kom i tide | Svar 1.3 |
| IM-26 | Som IM-25, og totalentreprenøren godtar fra løsningen 24. november | Enighet om svaret slik det står: 0 kr | Svar 1.3. Lesning |
| IM-27 | Som IM-21. Totalentreprenøren godtok e-posten i en egen e-post 21. november, og legger den til | Ikke enighet. Innsigelsen, e-posten og aksepten vises, og partene avklarer | Svar 1.4 |
| IM-28 | Som IM-27, men aksepten er sendt 23. november, samme dag som bekreftelsen | Som IM-27. Løsningen vet ikke at aksepten kom etter bekreftelsen | Svar 1.4. Lesning |
| IM-29 | Som IM-27. Byggherren godkjenner 80 000 kr og gir opp innsigelsen i et nytt svar 1. desember | 80 000 kr er godkjent, og partene er enige fra 1. desember | Svar 1.1, OV-U115 punkt 25. Lesning |
| IM-30 | Byggherren bekreftet ved en feil | Byggherren sender et nytt svar som gir den opp. Bekreftelsen står i tidslinja | Svar 1.1, MM-U50 |
| IM-31 | Løsningen kjenner ingen innsigelse | Byggherren kan velge at svaret ikke sier noe om varselet. 80 000 kr er godkjent, og partene er enige | VS-U119, VS-U96 punkt 4 |
| IM-32 | Som IM-31. 5. desember legger byggherren til et brev av 2. november, som sier at varselet kom for sent | Enigheten står. Brevet vises ved siden av, og løsningen sier ikke at innsigelsen er gitt opp | Svar 1.5 |
| IM-33 | Kravet er på 100 000 kr. E-posten av 20. november godkjente 80 000 kr, så partene er ikke enige. Byggherren legger til brevet av 2. november 25. november | Byggherren blir spurt, og «Innsigelsen fra 2. november står» er fylt ut. Bekreftes den: prinsipalt 0 kr, subsidiært 80 000 kr. Godkjente e-posten hele kravet, var partene alt enige, og IM-32 gjelder | VS-U137 punkt 20 og 21 (Å-20). Siste setning: lesning av OV-U115 punkt 25 |
| IM-34 | Punkt 33.4: 10 dager er krevd, og e-posten godkjenner 10. Byggherren bekrefter | Prinsipalt 0 dager, subsidiært 10 dager. Ikke enighet | Svar 1.1 og 1.2 |
| IM-35 | Punkt 34.1.3: 40 000 kr for nedsatt produktivitet er krevd og godkjennes. Byggherren bekrefter | Prinsipalt begrensningen uten beløp, subsidiært 40 000 kr. Oppgir byggherren beløpet på nytt, står det | Svar 1.2, VS-U120 |
| IM-36 | Punkt 34.4: P1 er regningsarbeid, anslått til 80 000 kr, og e-posten godtar oppgjørsformen. Byggherren bekrefter | Innsigelsen står uten en utledet følge. Ikke enighet uten at totalentreprenøren godtar | Svar 1.1, OV-U115 punkt 11 og 25 |
| IM-37 | Som IM-36, og kravet har også en ny kravpost P2 med det samme varselet | Byggherren bekrefter for P1 og tar stilling til P2 i det samme skjemaet | Svar 2 A. At det skjer i skjemaet: lesning |

## <a id="forloepene"></a>Når noe er endret

Innsigelsen er gjort 2. november når raden ikke sier noe annet. De ti første forløpene står i
[modeller.md](../vedlegg/varselmodellen-2026-12-23/modeller.md#forløpene). Det tiende er IM-20 til IM-27.

| ID | Forløp | Hva som skjer | Resultat | Regel |
| --- | --- | --- | --- | --- |
| IM-40 | 1 | 34.1.2: Kravet på 80 000 kr økes til 90 000 kr 9. november | Står. Godkjennes 90 000 kr: prinsipalt 0 kr, subsidiært 90 000 kr | IM-06 |
| IM-41 | 2 | 34.1.2: En e-post av 5. oktober legges til og blir det første varselet | Må ta stilling | IM-08 |
| IM-42 | 3 | 34.4: Totalentreprenøren velger et tidligere varsel for P1 | Må ta stilling | IM-08 |
| IM-43 | 4 | 34.3.3: Transport er en ny kravpost med den samme grunnen, stein. Innsigelsen er ikke avgrenset | Står | IM-06 |
| IM-44 | 5 | 34.3.3: Vinterarbeid er en ny grunn for P1, varslet i en ny versjon 20. november | Står mot stein. Vises ved varselet om vinterarbeid | IM-06 og IM-09 |
| IM-45 | 6a | 34.4: Pigging i felt 1 starter 15. oktober og varsles 19. oktober. Byggherren svarer bare på varselet. Felt 2 starter 10. november. Kravet 12. november har P1 (felt 1) og P2 (felt 2) og viser til varselet | Må ta stilling til P1 og P2, og kan svare ulikt. For P1: lesning | IM-07 |
| IM-46 | 6b | Som 6a, men innsigelsen sto i svaret på kravet, for P1. Felt 2 kommer i neste versjon | Står mot P1. Må ta stilling til P2 | IM-06 og IM-07 |
| IM-47 | 7a | 33.6.1: 10 dager er krevd 26. oktober. Byggherren mente dagene kom for sent, og at 4 dager måtte forstås. De samme 10 dagene sendes på nytt 9. november og godkjennes | Må ta stilling. For sent, med 4 dager: prinsipalt 4, subsidiært 10, med datoen byggherren sier det. I tide: 10 dager er godkjent | IM-08 |
| IM-48 | 7b | Som 7a, men det nye kravet er på 14 dager, og 4 av dem er nye | Må ta stilling til kravet samlet. For sent, med 4 dager: prinsipalt 4, subsidiært 14 | IM-08. Lesning |
| IM-49 | 8 | 34.1.2: Kravet trekkes 9. november. Det nye 10. november er selv varselet | Må ta stilling | IM-08 |
| IM-50 | 9 | 34.4: Det samme arbeidet kommer som en ny kravpost med et nytt varsel | Vises. Løsningen vet ikke at arbeidet er det samme | IM-09 |
| IM-51 | – | 32.2: Påberopelsen kommer i ny versjon, og varselet er det samme | Står | IM-06 |
| IM-52 | – | 33.6.2: Byggherren ber om antall dager 3. oktober, og kravet på 20 dager kommer 20. oktober. Byggherren sier 26. oktober at svaret kom for sent. Kravet trekkes 2. november, og 20 dager kreves på nytt 9. november | Står. Brevet med svaret på det nye kravet viser til 26. oktober. Det samme gjelder når kravet bare kommer i ny versjon | IM-06, VS-U140. Ny versjon: lesning |
| IM-58 | – | Som IM-52. Byggherren legger til en e-post som godkjenner 20 dager og ikke nevner svaret på forespørselen | Innsigelsen er ikke gitt opp. Byggherren bekrefter den eller gir den opp i skjemaet, som i IM-20. Bekreftes den: prinsipalt 0 dager, subsidiært 20 dager | Svar 1.1 og 1.2, VS-U140 |
| IM-53 | – | 34.1.3: Kravet om nedsatt produktivitet økes fra 40 000 til 60 000 kr | Står, uten beløp etter begrensningen | IM-06, VS-U120 |
| IM-54 | – | 33.4: Det samme forholdet gir et nytt hinder senere | Står. Kontrakten sier ikke uttrykkelig hva fristen regnes fra. **Ikke løst** | IM-06 |
| IM-55 | – | Påberopelsen trekkes, og forholdet påberopes på nytt | Vises, som i IV-33 og IV-62. Varslene fra før er trukket | KA-U51 punkt 4. Lesning |
| IM-56 | – | 34.4: E-poster av 10. og 14. oktober om graving er lagt til. P1 er graving, og den første e-posten er varselet. Innsigelsen er gjort 20. oktober. 1. november retter totalentreprenøren datoen for den andre til 4. oktober, så den blir varselet for P1 | Må ta stilling. Svarer byggherren ja, står den med datoen 20. oktober | IM-08, VS-U137 punkt 6 (Å-21) |
| IM-57 | – | Som IM-41, og byggherren sier ja. Så retter totalentreprenøren kravet til 85 000 kr | Står, med datoen 2. november. Byggherren blir ikke spurt igjen | IM-02 |
| IM-59 | – | 34.3.3: Innsigelsen mot varselet om stein gjelder P1. Neste versjon viser P1 til et nytt varsel, som er lagt til uten grunnen | Må ta stilling. Løsningen vet ikke om grunnen er den samme | IM-08. Lesning |
| IM-74 | – | 34.3.3: En ny kravpost med den samme grunnen, stein, har et nytt varsel | Må ta stilling | IM-08. Lesning |
| IM-75 | – | 34.4: Byggherren svarte nei for P3 og sier 1. desember at varselet likevel kom for sent for P3 | En ny innsigelse mot P3, med datoen 1. desember, som IV-49 | VS-U137 punkt 12 |
| IM-76 | – | 34.3.3: Et eldre krav blir varselet for P1, og byggherren svarer nei. Så rettes datoen, så det forrige varselet gjelder igjen | Står, med den første datoen. Hadde byggherren gitt innsigelsen opp, måtte den vært gjort på nytt, som i IV-30 | VS-U137 punkt 12. Lesning |

### Svar bare på varselet, og et varsel som var glemt

| ID | Hva som skjer | Resultat | Kilde |
| --- | --- | --- | --- |
| IM-60 | Kravet på 300 000 kr 26. oktober er det første varselet etter punkt 34.1.2. Byggherren svarer 2. november bare på varselet, at det kom for sent | Svaret tas imot. Byggherren har ikke tatt stilling til beløpet | Svar 3 A |
| IM-61 | Som IM-60, og byggherren svarer på kravet 20. november | Innsigelsen fra 2. november er fylt ut. Prinsipalt 0 kr, og subsidiært det byggherren godkjenner | Svar 3 A, VS-U137 punkt 3 og 14 |
| IM-62 | Som IM-60 for det særskilte varselet etter punkt 34.1.3 | Svaret tas imot | Svar 3 A |
| IM-63 | Kravet 26. oktober er varselet om stein for P1 (34.3.3). 10. desember finner totalentreprenøren en e-post av 9. oktober og sier i neste versjon at den varslet stein | Varselet om stein er fra 9. oktober. Må ta stilling | Svar 4 A, IM-08 |
| IM-64 | Som IM-63, men det framgår ikke hva e-posten varslet | Varselet er fortsatt fra 26. oktober. Innsigelsen står | Svar 4 A, IM-06 |
| IM-65 | Som IM-63, men e-posten varslet vinterarbeid, som også er grunn for P1 | Varselet om vinterarbeid er fra 9. oktober. Innsigelsen mot stein står, og vises ved vinterarbeidet | Svar 4 A, IM-06 og IM-09. Lesning |
| IM-66 | 34.4: P1 viser i neste versjon til en e-post av 9. oktober om arbeidet | Varselet for P1 er fra 9. oktober. Må ta stilling | Svar 4 A, IM-08 |

### Når byggherren bare nevner P1 (34.3.3)

P1 og P2 bygger på stein. Byggherrens e-post av 2. november sier at varselet for P1 kom for sent, og ikke noe om P2.

| ID | Hva som skjer | Resultat | Kilde |
| --- | --- | --- | --- |
| IM-70 | E-posten legges til | Tas imot. Står mot P1. Ikke avklart for P2 | Svar 6 A |
| IM-71 | Byggherren svarer på nytt, fra løsningen eller i en e-post som legges til | Må ta stilling til P2 | Svar 6 A, IM-05 |
| IM-72 | Totalentreprenøren godtar e-posten før P2 er avklart | Enighet om svaret slik det står: med innsigelsen for P1 og uten for P2 | VS-U132 punkt 4. Lesning |
| IM-73 | P3 kommer med samme grunn før P2 er avklart | Må ta stilling til P2 og P3. Byggherren har ikke sagt om innsigelsen gjelder hele grunnen | Svar 6 A. Lesning |

## <a id="ep-radene"></a>EP-radene som fikk et annet utfall

Radene er rettet i [tabellen](vurdering-tabeller-enhetsprisene-2026-12-23.md). De andre står.

| Rad | Før | Etter |
| --- | --- | --- |
| EP-13 | Innsigelsen mot stein leses inn i e-posten | Byggherren bekrefter den eller gir den opp når e-posten legges til. Varselet om vinterarbeid kan stå uten et svar |
| EP-28 | Åpen (Å-17) | Ikke avklart for P2 (IM-70) |
| EP-29 | Åpen (Å-18) | Står mot P1 og P2, som sto i kravet. Må ta stilling til P3, fordi grunnen er ukjent (IM-07) |
| EP-30 | Åpen (Å-19) | Totalentreprenøren sier hvilken grunn det eldre kravet varslet. Framgår den ikke, endres ikke datoen (IM-63 og IM-64) |
| EP-32 | Innsigelsen står også mot det eldre kravet | Må ta stilling (IM-08) |

EP-34 står: Varselet er igjen det samme som byggherren gjorde innsigelse mot (IM-06).

## <a id="iv-radene"></a>IV-radene som får et annet utfall

Radene i de eldre tabellene er ikke skrevet om. Kolonnen «Etter» gjelder.

**IV-34 til IV-83: 13 av 50 rader endres.** De andre 37 står.

| Rad | Før | Etter |
| --- | --- | --- |
| IV-39 | Gjelder ikke P1, som viser til et annet varsel | Må ta stilling til P1 (IM-08). P2 som før |
| IV-43 | Står mot P1, P2 og fyllingen | Må ta stilling til hver av dem, fordi byggherren bare har svart på varselet (IM-07) |
| IV-50 | E-posten legges til. P3 er uavklart | E-posten kan ikke legges til før byggherren har tatt stilling til P3 |
| IV-51 | Totalentreprenøren godtar, og enigheten er uten innsigelsen | Svarte byggherren nei, er partene enige når e-posten legges til. Svarte byggherren ja, blir det først enighet når totalentreprenøren godtar, og da med innsigelsen for P3 |
| IV-52 | Må fortsatt ta stilling til P3 i neste versjon | Byggherren har svart, og blir ikke spurt igjen (IM-02 og IM-03) |
| IV-53 | P3 er fortsatt uavklart | Som IV-50. Innsigelsen for P1 står i e-posten selv |
| IV-54 | Svaret leses med innsigelsen for P1. Fyllingen er uavklart | Byggherren bekrefter eller gir opp for P1, og tar stilling til fyllingen, før e-posten legges til (IM-37) |
| IV-65 | Gjelder verken P1 eller fyllingen | Må ta stilling til P1, som har et nytt varsel for samme arbeid (IM-08). For fyllingen vises den |
| IV-75 | Må ta stilling til P3 på nytt etter enigheten | Byggherren har svart, og blir ikke spurt igjen |
| IV-79 | Gjelder ingen av dem | Gjelder ikke P1, P2 og fyllingen. Må ta stilling til P4 (IM-07). Byggherren hadde bare svart på varselet, og svarte nei for hver kravpost. Innsigelsen er da ikke gitt opp for det den alt gjaldt (VS-U137 punkt 12). Lesning |
| IV-80 | Står mot P2, fyllingen og P4 | Står mot P2 og fyllingen. Må ta stilling til P4 (IM-07) |
| IV-81 | Åpen når byggherren bare nevner P1 | Ikke avklart for P2 (IM-70) |
| IV-83 | Står mot den nye kravposten med datoen 26. oktober, og mot P2 med datoen 26. oktober. Mot P1 med datoen 20. oktober | Må ta stilling til den nye kravposten, med datoen 20. oktober (IM-07), og til P2, med datoen 26. oktober, fordi den ikke gjaldt P2 før (VS-U137 punkt 12). P1 som før. Lesning |

**IV-01 til IV-33, SL-24 og SL-49:**

| Rad | Før | Etter |
| --- | --- | --- |
| IV-03 og IV-21 | Står også mot det nye første varselet når svaret ikke nevner det | Må ta stilling når svaret legges til (IM-08) |
| IV-04, IV-07 og IV-18 | Innsigelsen regnes mot det nye varselet i det neste svaret | Byggherren sier i det neste svaret om den gjelder det (IM-08) |
| IV-08 og IV-12 | Leses inn i svaret som legges til | Byggherren bekrefter eller gir opp (IM-20) |
| IV-16, IV-32, SL-24 og SL-49 | Vises. Byggherren tar stilling til det nye varselet | Må i tillegg si om innsigelsen gjelder, også når et svar legges til (IM-08) |
| IV-05 og IV-24 | Står når en rettet dato gjør et annet brev til varselet | Må ta stilling (IM-08) |

IV-25 og IV-26 står: V1 gjelder graving og V2 riving, så både varselet og grunnen er nye for P1 (IM-09).

## <a id="åpne-rader"></a>Rader oppdragsgiver har avgjort

- <a id="å-20"></a>**Å-20 (IM-33): A.** Byggherren får spørsmålet også når et eldre brev legges til før partene er enige
  ([svaret](https://github.com/khjohns/endringsmeldinger/pull/3415#issuecomment-8009777199)).
- <a id="å-21"></a>**Å-21 (IM-56, IV-05 og IV-24): A.** Byggherren tar stilling på nytt når en rettet dato gjør et annet brev til varselet
  ([svaret](https://github.com/khjohns/endringsmeldinger/pull/3415#issuecomment-8009838298)).

## Ikke kontrollert

- Radene er lest ut av svarene og vedtakene og ikke prøvd i kjernen. En uavhengig kontroll gjøres når vedtakene føres.
- Rettspraksis og juridisk teori er ikke lest.
- Kombinasjonen av flere bestemmelser i det samme svaret er bare prøvd for P1 og P2 i IM-37.
