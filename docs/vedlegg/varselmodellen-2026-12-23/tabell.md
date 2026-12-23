# Tabellen bak tegningene

Til [#3414](https://github.com/khjohns/endringsmeldinger/issues/3414), 23.12.2026. `main` er `5e55263`, og grenen er
`claude/sperren-3324` på `55604ea` (#3331, utkast). Feltene står i [mal.md](mal.md). Tabellen er en vurdering og ikke et
vedtak. **Kontrakten** er lest av meg og står med egne ord. Radene VJ og SK er
kontrollert av en annen økt ([kontrollen](kontroll-vj-sk.md)). De andre er det ikke.

Merkene: *kjørt* er prøvd i kjernen, *lest* er lest i koden eller vedtaket, og *IK* er ikke kontrollert.

## Justerte enhetspriser (34.3.3)

| ID | Kontrakten | Vedtaket | Koden | Kontroll |
| --- | --- | --- | --- | --- |
| VM-EP-01 | Når det foreligger noe som gir grunnlag for justering. Kunnskap er ikke nevnt | VS-U106: ingen dato i varselet | Ingen dato | Lest |
| VM-EP-02 | Grunnen til justeringen (tolkning) | VS-U105 og VS-U134: ett varsel for hver grunn | Et eget varsel har én grunn. Er kravet varselet, er det kravposten | Lest |
| VM-EP-03 | Bare den justeringen den andre parten måtte forstå. Følgen måles for enhetsprisen | VS-U96 punkt 30, LV-U98 | Lik. Løsningen regner ikke ut beløpet | Lest |
| VM-EP-04 | Punkt 5 tredje ledd, se under | VS-U134: alle kravpostene som bygger på grunnen, når byggherren ikke avgrenser | I svaret på et eget varsel: alle postene som viser til det. I svaret på kravet: én kravpost | Lest |
| VM-EP-05 | Svar uten ugrunnet opphold, ellers tapes innsigelsene mot kravet. Er svaret sent, må totalentreprenøren si fra (punkt 5) | VS-U96 punkt 30 og 39. Totalentreprenøren bruker et innlegg (VS-U89) | Teksten om svarplikten vises bare når et nytt svar senker det forrige. Ingen følge utledes | Lest |
| VM-EP-06 | Ikke sagt | VS-U98: regnes også som varsel etter 34.1.2 ved svikt og andre forhold. Virker ikke på 34.4 (VS-U96 punkt 2 og 22) | `varsleneOgsaaEtter3412` | Lest |
| VM-EP-07 | – | VS-U135: en ny grunn kan varsles i en ny versjon, og en kravpost kan bygge på flere grunner | Avvises (`KRAVPOSTVARSELET`), på begge grenene. Bygges i #3413. Feil varsel når posten skifter til regningsarbeid (#3411), og feil ord om grunnen (#3412) | Kjørt og lest |

Begge parter kan varsle etter 34.3.3. Byggherrens eget varsel er ikke bygget (OV-U1, #2714).

## Regningsarbeid (34.4)

En lengre tabell og prøvene står i [2-regningsarbeid.md](2-regningsarbeid.md).

| ID | Kontrakten | Vedtaket | Koden | Kontroll |
| --- | --- | --- | --- | --- |
| VM-RA-01 | Før arbeidet settes i gang. Fristen går altså ut da | OV-U115 punkt 10 | Dagen arbeidet starter, har ikke noe felt | Lest |
| VM-RA-02 | Regningsarbeidet (tolkning) | VS-U96 punkt 27 | Fritekst om arbeidet, som løsningen ikke leser | Lest |
| VM-RA-03 | Ingen følge i bestemmelsen | OV-U115 punkt 11, LV-U109 (endret LV-U98) | Ingen følge i brevet | Vedtaket og språkfila lest. Brevet: IK |
| VM-RA-04 | Punkt 5 tredje ledd | VS-U132 og VS-U133 for kravposten. VS-U96 punkt 34: en innsigelse i svaret bare på varselet gjelder alle poster som viser til det | Lik vedtakene på grenen. En ny post, «Fylling», fikk innsigelsen byggherren gjorde 14.10 mot varselet om pigging | Kjørt, på begge grenene |
| VM-RA-05 | Ingen svarplikt på varselet. Ukeoppgavene (30.3.2) skal kontrolleres innen 14 dager, ellers legges de til grunn, med unntak. Byggherren kan be om mer dokumentasjon innen 14 dager (30.3.1) | VS-U133. OV-U115 punkt 12: følgene i 30.3 avgjøres ikke | Oppgavene føres ikke | Vedtaket lest. Koden: IK |
| VM-RA-06 | Ikke sagt | VS-U98. Gjelder ikke i en sak om en endring | Som EP | Kjørt av økta for regningsarbeid |
| VM-RA-07 | – | VS-U96 punkt 22 | Feil varsel når posten skifter oppgjørsform (#3411). Når også byggherrens brev | Kjørt av øktene for enhetspriser og regningsarbeid |

## Vederlagsjusteringen (34.1.2)

| ID | Kontrakten | Vedtaket | Koden | Kontroll |
| --- | --- | --- | --- | --- |
| VM-VJ-01 | Når totalentreprenøren blir eller burde ha blitt klar over forholdet | VS-U86 punkt 1, 3 og 16: Datoen er det totalentreprenøren oppgir å ha visst. «Burde» gjør byggherren gjeldende i svaret | Påkrevd dato i påberopelsen | Lest av to |
| VM-VJ-02 | Alt vederlag for svikt og andre forhold byggherren har risikoen for. Ikke endringer (34.1.1). At den særskilte justeringen også tapes, er tolkning | VS-U86 punkt 8, OV-U89 punkt 11 og 13 | `varselEtter3412KrevesIkke` | Kjørt |
| VM-VJ-03 | Kravet tapes | LV-U98 | 0 kr prinsipalt og beløpet subsidiært | Kjørt |
| VM-VJ-04 | Punkt 5 tredje ledd | VS-U130 og VS-U128 | Innsigelsen i svaret på kravet: borte i ny versjon på `main`, og et taust svar som legges til, gir enighet om 90 000 kr. Grenen: står. Innsigelsen i svaret på et eget varsel: står på begge. Et tidligere varsel som legges til (VS-U128): ikke bygget på noen av dem (#3294) | Kjørt |
| VM-VJ-05 | Ingen svarplikt på varselet, men en frist for innsigelsen (punkt 5). Et spesifisert tilbud (34.2.1): innen rimelig tid, uten en følge i bestemmelsen | VS-U97 punkt 5 og 7. VS-U96 punkt 33: Byggherren kan svare bare på varselet | Ingen av de to fristene vises. Er kravet selv varselet, avvises et svar bare på varselet (`INGEN_VARSEL`), med mindre en kravpost er varselet etter 34.3.3 eller 34.4 | Fristene lest, avvisningen kjørt |
| VM-VJ-06 | Ikke sagt. At ett brev er nok, er tolkning | VS-U98: 34.1.3, 34.3.3 og 34.4 regnes også som dette ved svikt og andre forhold. Ikke omvendt: 34.1.3 krever særskilt varsel, og de to andre gjelder pris og oppgjørsform | `varseletFoerBrevet`: ja ved svikt, nei ved endring | Kjørt for 34.1.3, lest for de andre |
| VM-VJ-07 | – | VS-U130: etter et trekk står innsigelsen bare når kravet viser til det samme varselet | Er det nye kravet selv varselet, gir et taust svar enighet | Kjørt på grenen |

## Det særskilte kravet (34.1.3)

| ID | Kontrakten | Vedtaket | Koden | Kontroll |
| --- | --- | --- | --- | --- |
| VM-SK-01 | Når totalentreprenøren blir eller burde ha blitt klar over at utgifter ville påløpe | VS-U86 punkt 11 til 14: Datoen er valgfri og sier ikke noe om «burde» | Valgfri dato | Lest av to |
| VM-SK-02 | De særskilte utgiftene. Del II punkt B.2.16 krever varselet bare etter annet ledd, ikke for rigg og drift | OV-U89 punkt 1, 2 og 5 | Bare et krav med nedsatt produktivitet regnes som varselet (`harProduktivitetspost`). Posten for rigg og drift er ikke i kjernen ennå | Del II og koden lest |
| VM-SK-03 | Påløpte utgifter kan ikke påberopes. Hvilket tidspunkt de må være påløpt, står ikke uttrykkelig (tolkning, se [kontrollen](kontroll-vj-sk.md#hva-påløpte-utgifter-betyr)) | VS-U5, OV-U89 punkt 8 og 14: Byggherren oppgir beløpet | Beløpet etter begrensningen og hele beløpet: 10 000 og 40 000 kr. Ingen felt for før og etter varselet | Kjørt |
| VM-SK-04 | Punkt 5 tredje ledd | VS-U130, VS-U120 | Innsigelsen i svaret på kravet: borte i ny versjon på `main`. Grenen: står, uten beløp prinsipalt. Posten trekkes og tas med igjen: borte på `main`, står på grenen | Kjørt |
| VM-SK-05 | Ingen svarplikt på varselet, men en frist for innsigelsen (punkt 5) | VS-U96 punkt 33 | Fristen vises ikke. Er kravet selv varselet, avvises et svar bare på varselet | Fristen lest, avvisningen kjørt |
| VM-SK-06 | Gjelder både endringer og svikt | VS-U98: Regnes også som varsel etter 34.1.2 ved svikt. VS-U86 punkt 9: Et varsel etter 34.1.2 er ikke det særskilte varselet | Som vedtaket | Kjørt |

## Varselet om endring (32.2)

Tegningen er [0-forholdet](0-forholdet.png), og prøvene F1 til F4 står i [proever-forholdet.txt](proever-forholdet.txt).

| ID | Kontrakten | Vedtaket | Koden | Kontroll |
| --- | --- | --- | --- | --- |
| VM-FO-01 | Uten ugrunnet opphold etter at pålegget er mottatt. Gjelder også pålegg fra offentlig myndighet | VS-U86 punkt 1 | Datoen pålegget ble mottatt, er påkrevd | Lest |
| VM-FO-02 | Pålegget som endring. Vederlaget trenger da ikke varsel etter 34.1.2 (34.1.1), men fristen og de særskilte varslene gjelder | VS-U86 punkt 4, 8 og 9, GR-U11 | Lik | Lest |
| VM-FO-03 | Retten til å påberope endringen tapes | GR-U11, VS-U97 punkt 2 | Prinsipalt at varselet kom for sent, subsidiært svaret på forholdet | Kjørt (F1) |
| VM-FO-04 | Punkt 5 tredje ledd | VS-U128 og VS-U130 | Står i ny versjon og følger med til et tidligere varsel som legges til. Et svar som legges til og ikke nevner den, leses med den | Kjørt på begge grenene (F1 og F2) |
| VM-FO-04 trekket | Ikke nevnt | VS-U130: står bare når det vises til det samme varselet | `main` avviser en ny påberopelse. Grenen godtar den, og da er den nye påberopelsen varselet og innsigelsen borte | Kjørt (F3) |
| VM-FO-05 | Endringsordre, avslag eller frafall uten ugrunnet opphold. Ellers anses pålegget som en endring. Et avslag begrunnes uten ugrunnet opphold. Kommer svaret sent, må totalentreprenøren si fra (punkt 5). Kommer det ikke noe svar, er det ikke noe å si fra om etter punkt 5, og følgen i 32.3 gjelder likevel (tolkning) | VS-U90: innlegg, ingen utledning. VS-U97, designdelen: fristen vises | Innlegget godtas og endrer ikke svaret. Jeg fant ingen tekst om fristen eller om at et sent svar må sies fra om | Innlegget kjørt (F4). Visningen lest |
| VM-FO-06 | Et forhold etter 25.1.2 har et eget varsel, der følgen er erstatning og ikke tap av kravet | Bare veiledning | `kontraktsregler.ts` | Lest |

## Fristen (33.4 og 33.6)

Radene VM-FR står i [fristen.md](fristen.md#tabellen).

## Felles for trådene

- **Punkt 5 tredje ledd** er likt for alle varslene og svarene: Den som mener at noe kom for sent, må si det skriftlig uten
  ugrunnet opphold. Ellers regnes det som gitt i tide. Det gjelder også totalentreprenøren mot et sent svar.
- **Sluttoppgjøret:** Punkt 39.2 krever at byggherren gjentar tidligere innsigelser innen fristen der, hvis de opprettholdes.
  Kartet i #3388 sier at kontrakten ikke sier noe om hvor lenge en innsigelse står. Det må rettes. Sluttoppgjøret er
  utenfor løsningen (KT-U8).

## Prøvene

[proever.txt](proever.txt) har A1 til A5, kjørt på begge grenene for A1 og A5, og på #3331-grenen for resten. Prøvene for ny
versjon (34.1.2, 34.1.3, 33.4 og 33.6.1), ny grunn og «Fylling» er kjørt på begge, men er ikke tatt vare på.

- **A1:** Byggherren sier at varselet etter 34.1.2 kom for sent, og godkjenner så 80 000 kr i et svar som legges til og ikke
  nevner varselet. Totalentreprenøren godtar det. Løsningen registrerer enighet om 0 kr.
- **A5:** Kravet var selv varselet etter 34.3.3 eller 34.4, og en e-post med et tidligere varsel legges til etterpå. Neste
  versjon kan ikke vise til e-posten, med mindre det første kravet uttrykkelig sa at det var varselet. Etter lesning sender
  skjemaet det bare når saken alt hadde et varsel å velge.
