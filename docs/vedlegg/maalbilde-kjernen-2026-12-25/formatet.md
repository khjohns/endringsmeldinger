# Formatet før den første ekte saken (B-17)

Navnene er forslag. De blir lagrede kontrakter og må avklares før bygging. «Punkt» er utkast 14.

| Nr. | Feltet | I dag | Må bli | Kilden |
| --- | --- | --- | --- | --- |
| 1 | **Utsagn for én ting** | Krav og svar gjelder sporet. Enigheten gjelder hele svaret | Hvert utsagn sier tingen: forholdet, et varsel, en kravpost eller en frist | Punkt 4 |
| 2 | **En ny versjon av kravet** | Må ha med eller trekke alle kravpostene (`utelattUtenTrekk`) | Har bare postene som endres. Trekk er alltid et eget utsagn | Punkt 4, spørsmål 36 A |
| 3 | **Varslene hver kravpost bygger på** | Plass til ett (`Kravpost.varsel`). Varslene etter 32.2, 33.4, 34.1.2 og 34.1.3 har ingen henvisning | En liste med ID og bestemmelse på hver post, hver frist og påberopelsen. Et eget utsagn for bytte | Punkt 17 og 18, #3413 |
| 4 | **Hva varselet gjelder** | Bare `arbeid` etter 34.3.3 og 34.4 | Feltet på alle varsler, og «ikke oppgitt» som egen verdi | Punkt 16 og 18, #3413 |
| 5 | **Det byggherren sier om varselet** | `iTide`, der tre utsagn er blitt ett | «Kom i tide», «frafaller» og innsigelsen (for sent, mangler eller form), med kravpostene den gjelder | Punkt 19 og 23, #3432 |
| 6 | **Forutsetningene for hvert beløp** | Lagene i utregningen, og `begrenset` på varselet | En liste med beløp eller dager for hver post, og innsigelsene som må føre fram. Også hindringen (33.1) og andre forutsetninger | Punkt 5 og 20 |
| 7 | **Kravversjonen svaret gjelder** | Finnes, for sporet | For hver kravpost | Punkt 4 |
| 8 | **Hvilket svar en godtakelse gjelder** | Finnes, for hele svaret | For hver post, med tilfellet som godtas | Punkt 12 og 22 |
| 9 | **Å godta innsigelsen** | Finnes ikke for seg | Et eget utsagn, med varselet og kravpostene | Punkt 22 |
| 10 | **Det brevet tar opp** | Finnes ikke. `henvisning_til_svar` er nærmest | Dokumentet, datoen, parten og utsagnet, kopiert inn og kontrollert av serveren ved sending | Punkt 10 og 11 |
| 11 | **Å holde fast ved eller frafalle sitt eget** | Finnes ikke | Dokumentet, datoen og hva det gjelder | Punkt 9 og 11 |
| 12 | **Et registrert dokument** | Samme hendelse som brevet, og skilles på en opplysning om datoen | Egen art i hendelsen, så leseren gir to typer. Med om svaret er godkjent etter fullmakten, og om beløpet er fordelt | Punkt 7 og 8 |
| 13 | **Svaret på forholdet** | Ett svar | Kan gjelde bare vederlag eller bare frist | Punkt 5, spørsmål 31 A |
| 14 | **Avslaget godtas** | Kravene trekkes av seg selv | Brevet sier hvilke krav som trekkes | Punkt 13 |
| 15 | **Parten på varsel og innsigelse** | Går ut fra at varselet er totalentreprenørens | Parten står på begge, så byggherrens varsler kan komme til | #2714 |
| 16 | **Sammenfallet** | Frosset i brevet | Regnes ut. Feltet utgår | Punkt 12, DM-06 |

**Trenger ikke lagres:** merket, «ikke nå», summen, om noe er ubesvart, og om saken er avsluttet. De regnes ut.

## Rekkefølgen

Et felt som viser til et annet, må komme etter det.

1. **Nr. 1, 12 og 15:** tingen, de to typene og parten. Alt annet viser til dem.
2. **Nr. 3 og 4:** varslene.
3. **Nr. 2 og 14:** kravet og trekket.
4. **Nr. 5:** det byggherren sier om varselet.
5. **Nr. 6, 7 og 13:** svaret.
6. **Nr. 8, 9 og 16:** godtakelsen.
7. **Nr. 10 og 11:** det brevet tar opp. Trenger alle utsagnene over.

Alt må være inne før B-17. Et brev som mangler nr. 5, 6 eller 10, kan ikke suppleres etterpå.

## Hva svar B ville endret

| Spørsmål | Endring i målbildet |
| --- | --- |
| 30 | Bare kontrollen før sending: Frafallet må stå i et nytt svar. Formatet er likt |
| 31 | Nr. 13 utgår |
| 32 | Kontrollen som krever nye beløp ved frafalt pålegg, utgår |
| 33 | Nr. 3 kan bare vise til en annen sak for 32.2 |
| 34 | Flere varsler i nr. 4, og flere rader i tabellen. Kan bli stort |
| 35 | Bare ordene og kontrollen av datoen |
| 36 | Nr. 2 blir som i dag. Kontrollen av at alle postene er med, beholdes |
| 37 | Bare serveren: Ved A må fullmakten regnes av beløpet som gjelder etter frafallet |

Anbefalingen er den samme ved B på alle spørsmålene.
