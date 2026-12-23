# Regningsarbeid (NS 8407 punkt 34.4)

Del 2 av [#3414](https://github.com/khjohns/endringsmeldinger/issues/3414), 23.12. Kontrakten er lest
først, i `khjohns/kontrakt`, og er gjengitt med egne ord. Koden er lest og prøvd på `main` (`5e55263`).
Ingen kode og ingen vedtak er endret.

![Tegningen: varselet før regningsarbeidet](2-regningsarbeid.png)

## Kort sagt

- **Varselet har en annen frist enn de andre.** Det skal gis før arbeidet settes i gang. Når
  totalentreprenøren ble klar over forholdet, har ikke betydning for denne fristen.
- **Kontrakten sier ikke hva som skjer når varselet mangler eller kommer for sent**, og byggherren har
  ingen plikt til å svare på det. Trådens forskjeller fra enhetsprisene (punkt 34.3.3) har derfor grunn
  i kontrakten.
- **Modellen kan beholdes.** Koden gjør det vedtakene sier. Ett punkt er ulikt uten grunn i kontrakten:
  hva en innsigelse mot varselet betyr for nytt arbeid ([spørsmålet](#spørsmålet-til-oppdragsgiver)).

## Eksempelet

Det er fjell der det skulle vært løsmasser. Kontrakten har ingen enhetspris for pigging. Varselet om
vederlagsjustering etter punkt 34.1.2 ble gitt 5. oktober.

| Dato | Hva som skjer | Følge |
| --- | --- | --- |
| 12. oktober | Totalentreprenøren varsler at piggingen utføres som regningsarbeid | Varselet er gitt før oppstart |
| 15. oktober | Piggingen starter | Fristen er ute |
| 26. oktober | Totalentreprenøren krever pigging som regningsarbeid (P1), med et overslag på 90 000 kr | Kravet viser til varselet. Overslaget er en opplysning, ikke et krevd beløp |
| 2. november | Byggherren godtar regningsarbeid | Enighet om oppgjørsformen, ikke om beløpet |

**Varselet kommer for sent:** Det sendes først 19. oktober. Byggherren svarer 22. oktober at
totalentreprenøren ikke varslet før arbeidet startet. I svaret på kravet 2. november må byggherren gjenta
innsigelsen eller gi den opp. Gjentar byggherren den og godtar regningsarbeid, er det ikke registrert
enighet før totalentreprenøren godtar svaret. Ingen brev sier at beløpet settes ned.

**Kravet trekkes:** Totalentreprenøren trekker kravet 9. november og sender det på nytt 16. november.
Varselet av 12. oktober står, og P1 kan vise til det. Var varselet sent, står innsigelsen fortsatt mot P1.
Dette er vedtatt (VS-U132) og bygges i #3331. På `main` avvises det nye kravet.

## Feltene

| Felt | Regelen | Kommer fra | Gjør koden det? |
| --- | --- | --- | --- |
| Hva som utløser varselet | Vederlaget skal justeres, det finnes ingen anvendelig enhetspris, og byggherren har ikke akseptert et tilbud | Kontrakten: 34.4 første ledd, 34.2.2 første ledd | Ja. Hver kravpost med regningsarbeid trenger varselet |
| Datoen fristen regnes fra | Dagen arbeidet settes i gang. Varselet må komme før | Kontrakten: 34.4 første ledd | Løsningen har ikke oppstartsdatoen og avgjør ikke om varselet kom i tide (VS-U96 punkt 21) |
| Hva varselet gjelder | Arbeidet som skal utføres | Kontrakten: 34.4 første ledd | Ja. Ett varsel for hvert arbeid, med en beskrivelse (VS-U96 punkt 27). Løsningen leser ikke beskrivelsen. Kravposten viser til varselet (punkt 23) |
| Kravet som varsel | Viser kravposten ikke til et varsel, er kravet selv varselet for den. Det gjelder også når posten går over fra fast sum eller enhetspriser | Vedtak: VS-U96 punkt 22 | Ja, prøvd for fast sum |
| Hvem som må svare, og når | Ingen. Kontrakten har ingen svarplikt | Kontrakten: 34.4 er taus. Vedtak: VS-U96 punkt 31, VS-U133 | Ja. Ingen svarfrist vises |
| Byggherrens innsigelse | Skal sendes skriftlig uten ugrunnet opphold etter at varselet er mottatt. Ellers regnes varselet som gitt i tide | Kontrakten: 5 tredje ledd | Byggherren kan svare bare på varselet, også når kravet er varselet (VS-U96 punkt 33 og 38). Løsningen avgjør ikke om innsigelsen kom i tide |
| Følgen når varselet er sent eller mangler | Kontrakten sier det ikke. Byggherren må selv skrive hva byggherren mener | Kontrakten: taus. Vedtak: LV-U109, OV-U115 punkt 11 | Ja. Brevet nevner ingen følge, og innsigelsen endrer ikke beløpet |
| Følgen for enigheten | Godtar byggherren regningsarbeid uten innsigelse, registreres enighet. Med innsigelse må totalentreprenøren godta svaret | Vedtak: OV-U115 punkt 25 | Ja, prøvd med og uten innsigelse |
| Hvor lenge innsigelsen står | Til byggherren uttrykkelig gir den opp. Taushet er ikke nok | Vedtak: VS-U96 punkt 9, 12, 31 og 34 | Ja. Et svar fra løsningen som ikke nevner varselet, avvises |
| Hva innsigelsen står mot | I et svar bare på et eget varsel: alle kravposter som viser til varselet. I svaret på kravet: kravposten | Vedtak: VS-U96 punkt 34 og 38, VS-U132, VS-U133 | Ja for svaret på varselet. VS-U132 og VS-U133 bygges i #3331 |

Alle utfallene når kravet sendes på nytt, står i
[tabellene til VS-U132 og VS-U133](../../vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md#innsigelsen-trukket-krav),
og gjentas ikke her.

## Hvilke andre varsler det virker på

| Varsel | Kan det være det samme brevet? | Virker de på hverandre? | Kommer fra |
| --- | --- | --- | --- |
| Endring, 32.2 | Ja | Nei. Varselet etter 34.4 sier ikke at pålegget er en endring | Kontrakten. Vedtak: VS-U123 om samme brev |
| Vederlagsjustering, 34.1.2 | Ja | Én vei. Varselet etter 34.4 regnes også som varsel etter 34.1.2 når det ikke er varslet før. Det gjelder ikke i en sak om en endring. Prøvd begge veier | Vedtak: VS-U98 |
| Særskilt krav, 34.1.3 | Ja | Nei. Den særskilte posten kan kreves som regningsarbeid, men varselet etter 34.4 for den er ikke bygget (#1294) | Kontrakten: 34.2.2 annet ledd. Vedtak: OV-U115 punkt 19 |
| Enhetspriser, 34.3.3 | Ja, for ulike arbeider | Nei. Går en kravpost over til regningsarbeid, trenger den varselet etter 34.4 | Vedtak: VS-U96 punkt 22 |
| Frist, 33.4 | Ja | Nei | Kontrakten. Vedtak: VS-U127 om samme brev |

**Det samme brevet kan være i tide for én frist og for sent for en annen.** Uten varselet av 5. oktober
er varselet av 12. oktober i tide etter punkt 34.4, fordi piggingen ikke har startet. Etter punkt 34.1.2
kan det være for sent, fordi fjellet ble oppdaget 1. oktober. Byggherren kan svare på de to hver for seg
(VS-U100).

## Byggherrens frister i denne tråden

Varselet etter punkt 34.4 gir ingen. De kommer av reglene om regningsarbeid i punkt 30, som 34.4 viser
til. Punkt 30.3.2 mangler i oversikten over byggherrens frister i #3414, og er den eneste her som
rammer byggherren.

| Punkt | Hva og når | Følgen i kontrakten |
| --- | --- | --- |
| 30.2 | Byggherren kan be om et kostnadsoverslag. Totalentreprenøren gir det uten ugrunnet opphold, og varsler hvis det trolig blir overskredet | Byggherren kan holde betalingen tilbake til overslaget foreligger. Ingen følge av et manglende varsel om overskridelse |
| 30.3.1 | Totalentreprenøren sender oppgaver over kostnadene hver uke. Byggherren har 14 dager til å be om mer dokumentasjon | Uten oppgaver dekkes det byggherren måtte forstå, med påslag |
| 30.3.2 | Byggherren kontrollerer oppgavene innen 14 dager og varsler om feil | Ellers legges oppgavene til grunn. Det er unntak for blant annet forsett, grov uaktsomhet og urasjonell drift |

- **I løsningen:** Oppgavene og kontrollen går utenfor løsningen i første versjon, og den avgjør ikke
  følgene (OV-U115 punkt 12 og beslutningsdelen). Varselet om overskridelse sendes som et innlegg (punkt 9).
- **For totalentreprenøren holder innlegget nå.** Løsningen har ikke oppgavene og kan ikke knytte et
  strukturert utsagn til dem. Det bør vurderes på nytt med kravet om påløpt beløp (#1434, OV-U141).
- **Et ubesvart tilbud (punkt 34.2.1) gir en risiko her.** Starter arbeidet før byggherren har svart, og
  tilbudet så avslås, sendes posten på nytt som regningsarbeid. Da er det nye kravet varselet, etter
  oppstart. Totalentreprenøren kan unngå det ved å sende varselet etter 34.4 sammen med tilbudet eller mens
  det er ubesvart (OV-U115 punkt 9). Skjemaet spør om varselet når regningsarbeid er valgt for en
  kravpost. Jeg fant ingen påminnelse ved fast sum.

## Likt og ulikt

| | Regningsarbeid (34.4) | Enhetspriser (34.3.3) | Grunn i kontrakten? |
| --- | --- | --- | --- |
| Fristen | Før arbeidet starter | Uten ugrunnet opphold etter at grunnen foreligger | Ja |
| Varselet gjelder | Arbeidet | Grunnen til justeringen (#3410) | Ja |
| Svarplikt | Nei | Ja, og innsigelsene kan tapes | Ja |
| Følgen av sent varsel | Ikke sagt | Bare det den andre parten måtte forstå | Ja |
| Byggherren kan si «i tide» | Nei, bare gi opp en innsigelse | Ja | Følger av svarplikten |
| Innsigelsen i et svar bare på varselet følger med til nytt arbeid | Ja | Ja | **Nei for 34.4** |

## Spørsmålet til oppdragsgiver

> Piggingen starter 15. oktober, og varselet kommer 19. oktober. Byggherren svarer 22. oktober, bare på
> varselet, at det kom for sent. 2. november starter pigging i et nytt felt. Totalentreprenøren krever
> det som en ny kravpost og viser til det samme varselet. Skal innsigelsen også stå mot det nye feltet?
>
> - **Byggherren må ta stilling (anbefalt).** Byggherren svarer ja eller nei for det nye feltet, som når
>   innsigelsen står i svaret på kravet (VS-U132). Etter kontrakten regnes fristen fra når arbeidet
>   starter, og for det nye feltet kom varselet før oppstart. Koster: Byggherren får spørsmålet også når
>   det samme arbeidet er delt i to kravposter.
> - **Innsigelsen følger med, som i dag** (VS-U96 punkt 34, IV-43). Koster: Den står mot arbeid som er
>   varslet før oppstart, til byggherren gir den opp.

Det haster ikke. Innsigelsen endrer ikke beløpet, men den står i brevet og hindrer at enighet registreres
uten at totalentreprenøren godtar svaret. Spørsmålet hører sammen med spørsmålene i #3388, før #3294.

**Ikke et spørsmål:** Løsningen bør ikke kreve oppstartsdatoen. Kontrakten krever ikke at varselet
oppgir den, og ingen regel i løsningen ville lest den. Er partene uenige, kan de skrive datoen i
begrunnelsen.

## Der #3331 gjør noe annet enn `main`

- Et trukket krav kan sendes på nytt med de samme kravpostene. På `main` avvises det.
- Byggherren må ta stilling når en ny kravpost viser til et varsel byggherren har gjort innsigelse mot i
  svaret på kravet (VS-U132). Skjemaet spør ikke om det ennå, så svaret kan ikke sendes da.

Begge gjelder grenen `claude/sperren-3324` ved `55604ea`. De er lest i PR-en og diffen, ikke prøvd.

## Verifikasjon og grenser

- **Kjørt på `main`:** en midlertidig prøve mot kjernen, som er slettet igjen. Den prøvde VS-U98 med svikt
  og endring, innsigelsen fra svaret på varselet til svaret på kravet, enigheten med og uten innsigelse,
  overgangen fra fast sum, den særskilte posten som regningsarbeid og et trukket krav. De 240 testene i
  `varselsvar`, `varselforkravposten`, `varsel3412`, `flerevarsler`, `barevarselet` og `enighetsveien`
  er grønne.
- **Nytt arbeid:** I `varselsvar.test.ts` (punkt 34) gjelder varselet graving og kravposten pumping, og
  innsigelsen står likevel mot kravposten.
- **Bare lest:** skjemaene i visningen. De er ikke åpnet i nettleseren.
- **Ikke vurdert:** juridisk litteratur om følgen av et manglende varsel, regningsarbeid i en
  endringsordre fra byggherren, og fradrag etter 34.4 annet ledd. Bestemmelsen om fradrag har ingen
  varselregel.
