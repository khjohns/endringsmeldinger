# Er teksten i vedtaket entydig?

24.12.2026, del 2 av [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8033818523). Forsøk, ikke vedtak. Skriptene ligger i [`entydig/`](entydig/README.md).

## Svaret

RUNDE4

## Slik er det prøvd

To lesere fikk bare [vedtaket](vedtaket.md) og et format, og skrev reglene som kode. De så ikke hverandre, eksemplene, modellen eller kjernen. Den ene er en ny økt av Claude, og den andre er Codex. Der teksten ikke ga svaret, skrev de «teksten sier det ikke». Hver runde hadde nye lesere.

## Rundene

| Runde | Teksten | Forløp | «Teksten sier det ikke» hos minst én | Ulikt svar |
| --- | --- | --- | --- | --- |
| 1 | `8f6bfad` | 168 490 | 51 800 (31 %) | 53 |
| 2 | `addfb1e` | 224 480 | 47 792 (21 %) | 992 |
R3
R4

Forløpene har opptil fire brev etter det første kravet. Tallene er antall forløp prøven har laget, og sier ikke hvor ofte noe skjer i praksis. Fra runde 2 er brevene fra den første modellen med.

## Hullene, og hva som ble gjort

| Gruppe | Eksempel | Rettet med |
| --- | --- | --- |
| **Dagene som varsel** | Er dagene i en ny versjon et eget varsel når totalentreprenøren ikke viser til det? | Raden for 33.6.1 sier det |
| **Kravet er selv varselet** | Gjelder det hver versjon, eller bare den første? | Punkt 2: den versjonen |
| **Når løsningen spør** | P1 bygger på A, og B legges til. Spør løsningen om begge? | Punkt 7: bare om det varselet som er lagt til eller endret |
| **Byggherren endrer svaret etter en godtakelse** | For sent, godtatt, i tide, for sent. Er det siste godtatt? | Punkt 4: Endrer den andre svaret, må det godtas på nytt |
| **«For sent» og «ikke varslet»** | Er det to svar, eller det samme? | Punkt 3: det samme svaret |
| **Beløpet når kravet bare er begrenset** | Byggherren oppgir 25 000 kr etter at innsigelsen er godtatt | Punkt 3: et eget spørsmål. Tre spørsmål i stedet for to |
| **Et eldre svar godtas** | Byggherren svarer 80 000 kr og så 100 000 kr. Totalentreprenøren godtar det første | Punkt 5: Det er det siste svaret som teller |
| **Samme dag** | Innsigelsen og godtakelsen er fra samme dag | Punkt 4: krav, svar, godtakelse. Bare to ting fra samme part er uavklart |
| **To varsler etter samme bestemmelse** | Bare det ene kom for sent. Er alt tapt? | Punkt 5: først når alle er godtatt som for sene |
| **34.4** | Hva er følgen når byggherren skriver en? | Alltid en merknad |
| **Endringsordren** | Byggherren avslår etter at ordren er gitt | Raden for 32.2: Den står uansett |

Ingen av hullene krevde et unntak. Tre av dem ble tettet ved å ta bort en regel: innsigelsen som fulgte kravposten, forbeholdet «ikke varslet», og følgen byggherren skriver etter 34.4.

## Kravene

Tretten krav står i [modellen.md](modellen.md#kravene), med status. De som kan kjøres, holder i alle forløpene for modellen. Det er lagt inn 16 feil, én om gangen, og alle blir fanget: 12 av kravene og 4 av eksemplene.

## Eksemplene og de 121 radene

EKSEMPLER

**Radene:** 101 av 121 gir samme svar som i dag. For utkast 8 var det 81. De andre (noen finnes i to utgaver og er talt én gang):

| I dag → utkast 9 | Rader | Hvorfor |
| --- | --- | --- |
| Løsningen spør → innsigelsen står | 8 | Innsigelsen gjelder også nye kravposter |
| Innsigelsen står → løsningen spør | 3 | Byggherren har bare nevnt P1, eller datoen for varselet er rettet |
| Ingen innsigelse → løsningen spør | 4 | Et varsel byggherren ikke har svart på, eller et nytt varsel ved siden av det første |
| Innsigelsen kommer til eller faller bort | 3 | Det siste byggherren har sagt om varselet, gjelder. To av radene avhenger av hvordan et «nei» for alle kravpostene leses |

## Mot dagens kjerne

Kjernen kan bare uttrykke en liten del av forløpene, fordi den avviser mange brev og har ett varsel etter 34.1.2 for hele kravet. Av 93 246 forløp i fire sett er **3 950 sammenlignet**, og 1 329 har et annet svar.

| Hva som endres for brukeren | Eksempel |
| --- | --- |
| **«Enige hvis varselet kom i tide» vises** der det i dag ikke er enighet | Byggherren gjør innsigelse og godtar hele beløpet |
| **Å godta beløpet gir ikke lenger 0 kr** | Innsigelsen er åpen til totalentreprenøren godtar den |
| **En godtatt innsigelse står** når kravet får en ny versjon, eller byggherren svarer på nytt | I dag må den godtas igjen. Nå er summen 0 kr med en gang |
| **En kravpost kan være avklart alene** | Byggherren godtar P1 og bare en del av P2 |
| **To ulike svar samme dag** vises som uavklart | I dag velger kjernen ett av dem |
| **Brev som avvises i dag, tas imot** | «Varselet kom i tide» uten en innsigelse, en innsigelse etter svaret på beløpet, et svar på en eldre versjon, og svar på bare én kravpost |

## Hva prøven viser, og ikke viser

- **Den viser** hvor to lesere ikke fant ett svar i teksten, innenfor forløpene som er laget.
- **To lesere kan ta feil på samme måte.** De er begge språkmodeller, og formatet kan ha ledet dem.
- **Den sier ikke om reglene er rettslig riktige.** NS 8407 var ikke med. Rettspraksis og teori er ikke lest.
- **At kravene holder,** følger for det meste av hvordan modellen er bygget, og er ikke funn ([bevisene](modellen.md#bevisene)).
- **Ikke med:** 33.6.2, lukkingen av saken, flere saker, byggherren som varsler, og teksten i skjemaene.
