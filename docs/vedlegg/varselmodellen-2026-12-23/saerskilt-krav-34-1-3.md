# Det særskilte kravet (punkt 34.1.3)

Del av #3414. Kildene og merkingen er som i [vederlagsjusteringen som sådan](vederlagsjusteringen-34-1-2.md).

![Tråden for varselet etter punkt 34.1.3, og hvor den møter punkt 34.1.2](saerskilt-krav-34-1-3.png)

## Kort

- **Punkt 34.1.3 har to krav.** Første ledd gjelder rigg, drift og kapitalytelser. Annet ledd gjelder nedsatt
  produktivitet og forstyrrelser på annet arbeid.
- **Bare annet ledd krever særskilt varsel i våre kontrakter.** NS 8407 krever det for begge. Kontraktsgrunnlaget Del II punkt
  B.2.16 tar bort varselet for første ledd og setter en fast beregningsregel i stedet. Løsningen følger det (OV-U89 punkt 1).
- **Varselet kreves både ved endring og ved svikt.** Det er forskjellen fra punkt 34.1.2.
- **Fristen regnes fra utgiftene, ikke fra forholdet.** Den løper fra totalentreprenøren ble klar over, eller burde ha blitt
  klar over, at utgifter ville påløpe.
- **For sent varsel begrenser kravet.** Totalentreprenøren kan ikke bygge på de påløpte utgiftene. Byggherren
  oppgir beløpet som står igjen, og det kan være 0 kr.

## Tråden, felt for felt

| Felt | Regelen | Kommer fra | Koden |
| --- | --- | --- | --- |
| Utløses av | Økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser på annet arbeid, som følge av en endring, svikt eller andre forhold | Kontrakten, 34.1.3 annet ledd | Samme |
| Første ledd, rigg og drift | Ikke noe særskilt varsel. Kravet er en egen post med avtalt beregningsregel | Kontraktsgrunnlaget Del II B.2.16. Vedtak, OV-U89 punkt 2, 5 og 23 | Varselet finnes ikke for første ledd. Posten er ikke i kjernen ennå |
| Fristen regnes fra | Da totalentreprenøren ble klar over, eller burde ha blitt klar over, at utgifter ville påløpe | Kontrakten, 34.1.3 tredje ledd | Totalentreprenøren kan oppgi datoen. Den er valgfri og sier ikke noe om «burde» (VS-U86 punkt 11–13) |
| Fristen | Uten ugrunnet opphold | Kontrakten | Løsningen avgjør ikke om varselet kom i tide |
| Hva varselet gjelder | Bare det særskilte kravet, ikke de andre kravpostene | Kontrakten, «særskilt» | Samme (OV-U89 punkt 9) |
| For sent | Totalentreprenøren kan ikke påberope de påløpte utgiftene | Kontrakten. Hvilke utgifter det er, avgjør ikke løsningen (OV-U89 punkt 14) | Prinsipalt beløpet etter begrensningen, subsidiært beløpet byggherren godtar ellers (OV-U89 punkt 8) |
| Byggherrens svar på varselet | Ingen svarplikt | Kontrakten: punkt 34.1.3 har ingen | Et svar som bare sier «i tide», avvises (VS-U109) |
| Byggherrens frist for innsigelsen | Skriftlig uten ugrunnet opphold etter at varselet er mottatt | Kontrakten, punkt 5 tredje ledd | Fristen vises ikke, se funn 2 i [den andre filen](vederlagsjusteringen-34-1-2.md#funn) |
| Når byggherren kan svare bare på varselet | Fram til byggherren har svart på et krav med det særskilte kravet i | Vedtak, VS-U96 punkt 33 | Samme når varselet er et eget brev. **Aldri når kravet er varselet, se funn 1 under** |
| Hvor lenge innsigelsen står | Mot hver senere versjon av det særskilte kravet, til byggherren gir den opp. Taushet gir den ikke opp, og løsningen regner ikke ut beløpet | Vedtak, VS-U130 og VS-U120 | **`main`: borte i neste versjon når den ble gitt i svaret på kravet. #3331: står (kjørt)** |
| Posten trekkes og tas med igjen | Ikke uttrykkelig vedtatt. VS-U130 sier at innsigelsen står når det vises til det samme varselet | Lesning av VS-U130 | **`main`: borte. #3331: står, og varselet er fortsatt den første versjonen med posten (kjørt).** Det svarer på det som skal kontrolleres i #3294 |
| Flere varsler | Ett særskilt varsel i saken. Har kravet gitt det, sendes ikke et nytt | Vedtak, OV-U90 og OV-U135 | Samme |

## Hvor de to trådene møtes

| Saken gjelder | Punkt 34.1.2 krever varsel | Punkt 34.1.3 krever varsel for annet ledd | Det særskilte varselet er også varselet etter 34.1.2 |
| --- | --- | --- | --- |
| Endring | Nei | Ja | Nei, det trengs ikke (kjørt) |
| Svikt og andre forhold | Ja | Ja | Ja, når det er det første (kjørt) |

- **Begge kan være for sene.** Da er byggherrens svar 0 kr etter punkt 34.1.2 først, beløpet etter begrensningen etter punkt 34.1.3
  subsidiært, og hele beløpet for det særskilte kravet videre subsidiært (OV-U89 punkt 12).
- **Et varsel etter punkt 34.1.2 er ikke et særskilt varsel.** Kommer det særskilte kravet første gang i vederlagskravet, er kravet
  det særskilte varselet, også når det finnes et tidligere varsel etter punkt 34.1.2 (VS-U86 punkt 9, kjørt).
- **En ny versjon kan være et nytt særskilt varsel.** Tas det særskilte kravet med først i versjon 2, er versjon 2 varselet om det, mens
  versjon 1 fortsatt er varselet etter punkt 34.1.2.
- **Et eget varsel etter punkt 34.1.3 kan sendes etter kravet, men ikke et etter punkt 34.1.2** (kjørt). Det har grunn i kontrakten:
  Utgiftene kan vise seg senere, mens vederlagskravet alt har varslet om justeringen.

## Det tredje varselet i nærheten: punkt 34.2.2 annet ledd

Skal det særskilte kravet gjøres opp som regningsarbeid, og mener totalentreprenøren at deler av de reglene ikke passer, skal
totalentreprenøren sende et begrunnet varsel uten ugrunnet opphold. Kontrakten sier ikke hva følgen er når det uteblir. Løsningen leser ikke
varselet, og det regnes derfor ikke som varsel etter punkt 34.1.2 (VS-U103).

## Funn

1. **Byggherren kan ikke svare bare på varselet når kravet selv er det særskilte varselet (kjørt).** Kjernen avviser det med
   `INGEN_VARSEL`, og et standpunkt til det særskilte varselet er heller ikke et felt i et slikt svar. Det er den samme forskjellen uten
   grunn i kontrakten som for punkt 34.1.2.
