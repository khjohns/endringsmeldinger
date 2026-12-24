# Er teksten i vedtaket entydig?

24.12.2026, del 2 av [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8033818523). Forsøk, ikke vedtak. Skriptene ligger i [`entydig/`](entydig/README.md).

**Modellen er bygget om etter dette** ([modellen.md](modellen.md)). Tallene for modellen og kravene under gjelder `461fe13`. Forskjellene står i modellen.md under «Det som er enklere enn før».

## Runde 5 og 6: utkast 10

**Teksten er nesten entydig, også for hele saken.** Lesere og format er nye, for utkast 10 har også forholdet, kravene, trekk og endringsordren. Den ene leseren er en ny økt av Claude (A), og den andre er Codex (B). Tallene er mot modellen, for om lag 24 760 saker med opptil tre brev.

| Runde | Teksten | Leser | «Teksten sier det ikke» | Ulikt svar |
| --- | --- | --- | --- | --- |
| 5 | `94cdfe446` | A | 451 | 457 |
| 5 | `94cdfe446` | B | 646 | Om lag 100 (og 4 565 der prøvedataene manglet varselet etter 33.6.1) |
| 6 | `2e02643e6` | A | 47 | 33 |
| 6 | `2e02643e6` | B | 2 | 402 |

**Leserne fant de samme hullene i runde 5, hver for seg.** De hadde tre felles årsaker, og alle ble tettet ved å ta bort en regel:

| Årsaken | Eksempel | Rettet med |
| --- | --- | --- |
| Trekk og godtatt avslag var skrevet hver for seg | Totalentreprenøren trekker påberopelsen 10. mars og krever på nytt 12. mars. Står kravet? | Ett prinsipp: Et svar på noe som er trukket, gjelder ikke. Det som sies senere, gjelder |
| Hvilken påberopelse et krav hører til, og hvilken som er gitt opp | To påberopelser, og avslaget på den første godtas | Alle som var sendt før den dagen, er gitt opp. Et krav hører ikke lenger til en påberopelse |
| Tapt mot avklart | Dagene er tapt etter 33.4, men innsigelsen etter 33.6.1 er åpen | En tapt kravpost er null, uansett hva annet som er åpent |

**Leser B i runde 6** er uenig i 1,6 % av sakene, og nesten alt er ett tilfelle: Byggherren sier at varselet kom for sent *for P1*, og totalentreprenøren godtar det uten å nevne en kravpost. B leser innsigelsen som fortsatt åpen (362 saker). Leser A og modellen leser den som godtatt. Punkt 3 sier nå at det gjelder det siste svaret for hver kravpost. Resten er de samme stedene som leser A fant.

**Etter runde 6** er det gjort fire korte presiseringer i punkt 3 og 6. I tillegg er tre avvik fra prøven mot domenet rettet: frafallet, varselet etter 32.2 og hva summene bruker. **Ingen nye lesere har prøvd dem.** Det som gjenstår, er mest to ting sagt samme dag.

## Svaret for utkast 9

**Nesten. For brev med ulik dato fant leserne til slutt ett hull, og det er rettet. Det som gjenstår, er brev fra samme dag.** Teksten gikk gjennom fire runder. Andelen forløp der minst én av leserne ikke fikk et svar, falt fra 31 % til 8 %, og de som svarte, svarte nesten alltid det samme.

**To ting er ikke prøvd av nye lesere:** Den siste presiseringen i punkt 7, som kom etter runde 4, og det som gjenstår under.

### Det som gjenstår

| Hullet | Forslag |
| --- | --- |
| To versjoner av kravet fra samme dag. Punkt 4 snakker om svar på spørsmål, og ikke om selve kravet | En setning i punkt 4: Da er det ikke avklart hvilken versjon som gjelder, og ingen kravpost er avklart. Modellen gjør det alt |
| Totalentreprenøren retter datoen samme dag som byggherren svarer om varselet. Spør løsningen? | Punkt 4 sier nei, fordi svaret regnes som gitt etterpå. Codex mener at punkt 7 kan leses som ja. Betyr bare noe for om løsningen spør |
| Kravet sendes og påberopelsen trekkes samme dag | Hører til vedtaket om trekk |
| Byggherren sier to ulike ting samme dag, og totalentreprenøren godtar | Ikke avklart er trygt. Leserne er uenige i om lag 100 forløp |

## Slik er det prøvd

To lesere fikk bare [vedtaket](vedtaket.md) og et format, og skrev reglene som kode. De så ikke hverandre, eksemplene, modellen eller kjernen. Den ene er en ny økt av Claude, og den andre er Codex. Der teksten ikke ga svaret, skrev de «teksten sier det ikke». Hver runde hadde nye lesere.

## Rundene

| Runde | Teksten | Forløp | «Teksten sier det ikke» hos minst én | Ulikt svar |
| --- | --- | --- | --- | --- |
| 1 | `8f6bfad` | 168 490 | 51 800 (31 %) | 53 |
| 2 | `addfb1e` | 224 480 | 47 792 (21 %) | 992 |
| 3 | `97a6f49` | 224 480 | 23 367 (10 %) | 127 |
| 4 | `02c94c6` | 224 480 | 16 872 (8 %) | 39 |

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

**Eksemplene:** 62 forløp er kjørt mot begge. Leser A gir samme svar i alle, og leser B i 61. Den siste er nr. 64, rettingen samme dag. Radene som bare handler om skjemaet, teksten eller 33.6.2, er ikke kjørt.

**Fem brev:** Leser A og modellen er også sammenlignet for 1 045 907 forløp med opptil fem brev. 50 393 gir «teksten sier det ikke», og 14 et ulikt svar. Gruppene er ikke gått gjennom.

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
