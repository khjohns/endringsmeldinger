# Beslutningstabell og tegning til vedtakene om justering av enhetsprisene

Tabellen og tegningen til [VS-U134](../plans/vedtak.md#vs-u134), [VS-U135](../plans/vedtak.md#vs-u135) og
[VS-U136](../plans/vedtak.md#vs-u136). De er laget etter svarene i
[#3410](https://github.com/khjohns/endringsmeldinger/issues/3410#issuecomment-8006917210). Vurderingen bak står i
[vurdering.md](../vedlegg/enhetspriser-2026-12-23/vurdering.md).

**Teksten i vedtaket gjelder ved motstrid.** «Lesning» betyr at raden er lest ut av vedtakene, og ikke er
oppdragsgivers ord. EP-28 til EP-30 er avgjort av
[senere svar](#åpne-rader). Radene er grunnlaget for testene i #3413, og testen viser til ID-en. Alt gjelder bare
totalentreprenørens varsel etter punkt 34.3.3.

## <a id="tegningen"></a>Tegningen

![Kravposten i dag og grunnen etter vedtakene](../vedlegg/enhetspriser-2026-12-23/grunnen.svg)

Venstre side viser regelen før VS-U134 og VS-U135. Høyre side viser regelen etter dem.

```mermaid
flowchart TD
  E1["EG-01 Kravet varsler grunnen stein<br/>for P1 og P2"] --> E2{"EG-02 Byggherren: Varselet kom for sent.<br/>Gjelder det alle kravpostene?"}
  E2 -->|"Ikke avgrenset"| E3["EG-03 Innsigelsen gjelder P1 og P2"]
  E2 -->|"Bare P1"| E4["EG-04 Innsigelsen gjelder bare P1"]
  E3 -->|"Ny kravpost P3, samme grunn"| E5["EG-05 Innsigelsen gjelder også P3"]
  E4 -->|"Ny kravpost P3, samme grunn"| E6["EG-06 Innsigelsen gjelder ikke P3"]
  E3 -->|"Byggherren gir den opp for P2"| E7["EG-07 Innsigelsen gjelder P1,<br/>og en ny kravpost, men ikke P2"]
  E3 -->|"Ny grunn for P2: vinter"| E8["EG-08 Nytt varsel med ny dato.<br/>Innsigelsen mot stein gjelder ikke vinter"]
  E8 --> E9["EG-09 Byggherren svarer på varselet om vinter"]
```

## <a id="tabellen"></a>Beslutningstabellen

Når raden ikke sier noe annet: Kontraktens pris for graving er 1 000 kr per tonn. Totalentreprenøren krever 16. oktober
1 300 kr per tonn for P1 (200 tonn) og P2 (100 tonn), fordi det er stein i massen. Kravet er selv varselet. Byggherren
svarer 18. oktober at varselet kom for sent, sier ikke at innsigelsen er avgrenset, og mener at byggherren måtte
forstå 1 100 kr. 20. november krever totalentreprenøren 150 kr mer per tonn for P2 på grunn av vinterarbeid, i en ny
versjon av kravet.

**Beløpene er partenes egne og oppdiktet. Løsningen regner dem ikke ut**, og et beløp uten innsigelse er ikke godkjent.
«Prinsipalt» er byggherrens standpunkt når innsigelsen fører fram.

### Hvilke kravposter innsigelsen gjelder

| ID | Hva som skjer | Resultat | Følger av |
| --- | --- | --- | --- |
| EP-01 | Byggherren svarer én gang, 18. oktober | Gjelder P1 og P2. Krevd 260 000 og 130 000 kr, prinsipalt 220 000 og 110 000 kr | VS-U134 |
| EP-02 | Byggherren sier at innsigelsen bare gjelder P1 | Gjelder P1, prinsipalt 220 000 kr. Gjelder ikke P2, der 130 000 kr er krevd | VS-U134 |
| EP-03 | Som EP-01. P3, 50 tonn, legges til 1. desember med samme grunn | Gjelder også P3, med datoen 18. oktober. Krevd 65 000 kr, prinsipalt 55 000 kr. Byggherren trenger ikke ta stilling på nytt | VS-U134. Datoen er en lesning av VS-U96 punkt 6 |
| EP-04 | Som EP-02, og P3 legges til 1. desember med samme grunn | Gjelder bare P1. Byggherren kan gjøre en ny innsigelse for P3, med ny dato | VS-U134, VS-U96 punkt 6. Lesning |
| EP-05 | P3 viser til varselet om stein. Byggherren mener at P3 gjelder kabler i grunnen | Byggherren kan gjøre gjeldende at det ikke er varslet for P3, også når byggherren aldri har sagt at varselet om stein kom for sent. Følgen er den samme som når varselet kom for sent. Løsningen avgjør ikke hvem som har rett | VS-U134, VS-U96 punkt 4 |
| EP-06 | Byggherren gir 25. oktober opp innsigelsen for P2 | Gjelder P1, med datoen 18. oktober. Gjelder ikke P2, og brevet sier at den er gitt opp for P2 | VS-U134, VS-U96 punkt 10 |
| EP-07 | Som EP-06, og P3 legges til 1. desember med samme grunn | Gjelder P1 og P3, med datoen 18. oktober. Gjelder ikke P2 | VS-U134. Lesning |
| EP-08 | Byggherren gir den opp for alle kravpostene, og P3 legges til | Gjelder ingen av dem | VS-U134, VS-U96 punkt 10. Lesning. IV-79 (punkt 34.4) har et annet utfall etter VS-U141, og det er ikke avgjort om det også gjelder her |
| EP-09 | Vederlagskravet trekkes 1. november og sendes på nytt 3. november. P1 er tatt med, og gravingen for kum 7 er en ny kravpost. Begge viser til varselet av 16. oktober | Gjelder begge, med datoen 18. oktober | VS-U134, VS-U132 punkt 1 og 5. Lesning |
| EP-10 | Kravet av 16. oktober har både stein (P1) og vinterarbeid (P2) som grunn. Byggherren sier bare at varselet om stein kom for sent | Gjelder P1. Gjelder ikke P2. At byggherren ikke nevner vinterarbeidet, betyr ikke at det varselet kom i tide | VS-U134, VS-U96 punkt 4 og 12 |
| EP-31 | Byggherren svarer i skjemaet at varselet om stein kom i tide, og P3 legges til 1. desember med samme grunn | Ingen innsigelse gjelder P3. Brevet sier ikke noe om at varselet kom i tide, når byggherren ikke har gjort innsigelse før. Byggherren kan bestride at P3 bygger på stein, som i EP-05, eller senere gjøre innsigelse med ny dato | VS-U134, VS-U96 punkt 8 og 13, VS-U108. Lesning |

### Flere grunner og nye grunner

| ID | Hva som skjer | Resultat | Følger av |
| --- | --- | --- | --- |
| EP-11 | Den nye versjonen 20. november varsler vinterarbeid for P2, som alt har justerte enhetspriser | Kravet er varselet om vinterarbeid, med datoen 20. november. Varselet om stein har fortsatt datoen 16. oktober. Innsigelsen mot stein gjelder ikke vinter: krevd 145 000 kr for P2, prinsipalt 125 000 kr | VS-U135, VS-U134 |
| EP-12 | Som EP-11. Byggherren svarer 25. november at varselet om vinterarbeid også kom for sent, og at byggherren måtte forstå 50 kr | To innsigelser for P2, med datoene 18. oktober og 25. november. Prinsipalt 115 000 kr | VS-U134 |
| EP-13 | Som EP-11, men byggherrens svar er en e-post som legges til og ikke nevner varselet om vinterarbeid | Ingen innsigelse mot det varselet, og heller ikke et standpunkt om at det kom i tide. Innsigelsen mot stein står, og byggherren bekrefter den eller gir den opp når e-posten legges til | VS-U137 punkt 14 og 16, VS-U96 punkt 4 |
| EP-14 | Som EP-11, og byggherren vil svare bare på varselet om vinterarbeid, etter å ha svart på kravet av 16. oktober | Byggherren kan det, fram til byggherren har svart på en kravversjon der P2 bygger på vinterarbeid | VS-U96 punkt 33 og 38, VS-U134. Lesning |
| EP-15 | Som EP-11. Byggherren godtar justeringen for stein og bestrider den for vinterarbeid | Svaret tas imot. Enighet registreres ikke uten at totalentreprenøren godtar hele svaret | VS-U134, OV-U115 punkt 25. Lesning |
| EP-16 | Som EP-11. Byggherren godtar justeringen for P2 samlet | Svaret tas imot uten at det fordeles på grunnene. Innsigelsen mot stein står, og gjør bare den delen subsidiær | VS-U134, VS-U137 punkt 3 og 14, VS-U96 punkt 36. Lesning |
| EP-17 | Vinterarbeid ble varslet i et eget brev 5. november. Den nye versjonen av kravet viser P2 til begge varslene | P2 har to varsler, med datoene 16. oktober og 5. november. Kravet gjentar ikke varselet om vinterarbeid | VS-U135, VS-U96 punkt 25 |
| EP-18 | Vinterarbeid gjelder også P4 transport, 300 tonn, der kontraktens pris er 80 kr og 100 kr er krevd | Ett varsel for P2 og P4. Én innsigelse gjelder begge | VS-U134, VS-U135 |
| EP-19 | Totalentreprenøren retter grunnen for P2 fra stein til vinterarbeid | Det byggherren har sagt om varselet om vinterarbeid, gjelder P2. Innsigelsen mot stein gjelder P1 | VS-U134, VS-U131, som IV-25. Lesning |
| EP-20 | P2 skifter til regningsarbeid | Innsigelsen etter punkt 34.3.3 følger ikke med. P2 varsles for seg etter punkt 34.4 | VS-U96 punkt 2 og 22, som IV-29. Lesning |
| EP-21 | Vinterarbeid gjelder også en annen sak | Varselet sendes eller registreres i hver sak. Innsigelsen i den ene saken gjelder ikke i den andre | VS-U96, beslutningsdelen. Lesning |
| EP-32 | 1. november legges et eldre krav av 5. oktober til. Det krever justering for P1 på grunn av stein | Det eldre kravet er varselet om stein for P1. Byggherren må ta stilling til om innsigelsen av 18. oktober også gjelder det. P2 sto ikke i det eldre kravet og har varselet av 16. oktober, så der står innsigelsen | VS-U137 punkt 5 og 6, VS-U139. Lesning |
| EP-33 | Som EP-32, men det eldre kravet oppgir bare vinterarbeid som grunn | Det eldre kravet er varselet om vinterarbeid, ikke om stein. Innsigelsen mot stein står ikke mot det | VS-U134, VS-U135. Lesning |
| EP-34 | Som EP-32, og totalentreprenøren retter så datoen for det eldre kravet til 17. oktober, så kravet av 16. oktober igjen er varselet om stein | Innsigelsen står, med datoen 18. oktober. Varselet er igjen det byggherren gjorde innsigelse mot | VS-U134, VS-U137 punkt 5. Lesning |

### Grunnen og enhetsprisen i kravet

| ID | Hva som skjer | Resultat | Følger av |
| --- | --- | --- | --- |
| EP-22 | Kravet sendes fra løsningen og er selv varselet for P1, uten at grunnen er oppgitt | Kravet kan ikke sendes før grunnen er oppgitt | VS-U135. Lesning |
| EP-23 | Kravet av 16. oktober er en e-post som legges til 1. november. Den har bare P1 med justerte enhetspriser og sier ikke hva grunnen er | Kravet registreres uten grunnen, og er varselet for P1 med datoen 16. oktober. Byggherren kan gjøre innsigelse mot det | VS-U135, VS-U96 punkt 22 og 26 |
| EP-24 | P1 har justerte enhetspriser, og kravet sendes fra løsningen uten enhetsprisen | Kravet kan ikke sendes før minst én enhetspris er oppgitt | VS-U136 |
| EP-25 | P1 har kontraktens enhetspriser, eller kravet er lagt til, og enhetsprisen er ikke oppgitt | Kravet tas imot | VS-U136 |
| EP-26 | P1 og P3 har samme enhetspris, «Graving, 1 000 kr per tonn». P1 bygger på stein og P3 på vinterarbeid | Innsigelsen mot stein gjelder ikke P3. Lik enhetspris betyr ingenting for varselet | VS-U134, VS-U136 |
| EP-27 | Enhetsprisen er skrevet som 1 200 kr, men er 1 000 kr i kontrakten | Kravet tas imot. Løsningen varsler ikke om forskjellen | VS-U136 |

## <a id="åpne-rader"></a>Rader oppdragsgiver har avgjort

Radene sto åpne til oppdragsgiver svarte 23.12 i #3414.

| ID | Hva som skjer | Resultat | Følger av |
| --- | --- | --- | --- |
| EP-28 | Byggherrens e-post av 18. oktober legges til. Den sier «varselet for P1 kom for sent», og ikke noe om P2 | Innsigelsen står mot P1. For P2 er det ikke avklart, og byggherren tar stilling i neste svar | VS-U137 punkt 8 ([Å-17](#å-17)) |
| EP-29 | Kravet av 16. oktober legges til uten grunnen, og har både P1 og P2 med justerte enhetspriser. Byggherren sier at varselet i kravet kom for sent. P3 legges til 1. desember og viser til det samme kravet | Innsigelsen står mot P1 og P2. Byggherren må ta stilling til P3, fordi grunnen er ukjent | VS-U137 punkt 2 og 5 ([Å-18](#å-18)). For P1 og P2: lesning |
| EP-30 | Kravet av 16. oktober oppgir stein for P1. 1. november legges en e-post av 5. oktober til, der P1 er krevd med justerte enhetspriser uten at grunnen er oppgitt | Totalentreprenøren sier hvilken grunn e-posten varslet, eller at det ikke framgår. Var det stein, er varselet fra 5. oktober, og byggherren må ta stilling. Framgår det ikke, er varselet fortsatt fra 16. oktober, og innsigelsen står | VS-U139 ([Å-19](#å-19)), VS-U137 punkt 5. Lesning |

### <a id="å-17"></a>Å-17 (EP-28). Gjelder en innsigelse som bare nevner P1, også P2?

**Avgjort: Ikke avklart for P2.** Ingen av alternativene under ble valgt. Oppdragsgiver svarte på spørsmål 6 i
[framleggingen](../vedlegg/varselmodellen-2026-12-23/framlegging.md#spørsmålene-slik-de-ble-stilt), ført som
[VS-U137](../plans/vedtak.md#vs-u137) punkt 8.

Fra løsningen velger byggherren omfanget selv. Spørsmålet gjelder et svar som legges til. B er nærmest ordene i VS-U134, der
innsigelsen gjelder alle når byggherren ikke har avgrenset den. For A taler VS-U96 punkt 14: et utsagn gjelder det det
viser til.

- **A (anbefalt):** Nei. Innsigelsen gjelder de kravpostene byggherren har nevnt. Nevner byggherren bare varselet eller
  grunnen, gjelder den alle. Koster: Glemte byggherren P2, gjelder innsigelsen ikke P2.
- **B:** Ja. Innsigelsen gjelder alle kravpostene med samme grunn når byggherren ikke uttrykkelig har sagt at den bare
  gjelder P1. Koster: Løsningen fører en innsigelse for P2 som byggherren ikke har skrevet.

### <a id="å-18"></a>Å-18 (EP-29). Er et krav uten oppgitt grunn ett varsel, eller ett for hver kravpost?

**Falt bort.** Byggherren tar stilling til P3, fordi løsningen ikke vet om grunnen er den samme
([VS-U137](../plans/vedtak.md#vs-u137) punkt 2 og 5). Spørsmålet ble ikke stilt for seg.

- **A (anbefalt):** Ett for hver kravpost. Innsigelsen gjelder kravpostene som sto i kravet, og ikke en ny kravpost som
  viser til det. Koster: Byggherren må ta stilling til P3 selv når grunnen er den samme.
- **B:** Ett varsel. Innsigelsen gjelder alle kravpostene som viser til kravet, også P3. Koster: Kravpostene kan ha ulike
  grunner uten at det framgår.

### <a id="å-19"></a>Å-19 (EP-30). Blir et eldre krav varselet for en grunn det ikke oppgir?

**Avgjort: A**, som følger av svaret på spørsmål 4 i framleggingen, ført som [VS-U139](../plans/vedtak.md#vs-u139). Spørsmålet
det ble svart på, gjaldt en e-post som var glemt. At det samme gjelder et eldre krav, er en lesning.

I dag blir det eldre kravet varselet for kravposten, uten at noen velger det (VS-U96 punkt 22 og VS-U131).

- **A (anbefalt):** Totalentreprenøren sier i registreringen hvilken grunn det eldre kravet varslet, eller at det ikke
  framgår. Framgår det ikke, endrer det eldre kravet ikke datoen for varselet om stein. Koster: Ett valg til, og
  totalentreprenøren kan gå glipp av en tidligere dato.
- **B:** Det eldre kravet blir varselet for grunnene P1 har i det neste kravet. Koster: Datoen kan bli for tidlig for en
  grunn som ikke var varslet da.
