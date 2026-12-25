# Modellen med standpunkter, bevist i Lean

25.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462), del A i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498)). Metodeprøve, ikke vedtak. Fasiten er [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8062134790) og svarene 1–29. Utkast 13 og 14 er ikke lest, men kontrollen av utkast 13 er lest for forløpene og gjengir noen av punktene i det. TE er totalentreprenøren, BH er byggherren.

**Regelen:** Et brev har flere standpunkter. Hvert gjelder én ting og endrer bare det. Alt i brevet virker samtidig. Et brev som ikke er gyldig, avvises og endrer ingenting. Bare brev endrer utfallet, men den andre parten kan svare på det som er registrert.

- **Bevist** betyr at Lean har kontrollert beviset for alle forløp, uansett lengde.
- **Kjørt** betyr at utfallet er regnet ut for bestemte forløp og er som kilden sier.
- **Antatt** er valgene og avgrensningene nederst. Lean kontrollerer ikke at definisjonene er riktige. Ingen andre har kontrollert dem ennå.

`./kontroller.sh [mappe til Lean]` kontrollerer alt på om lag 45 sekunder når Lean 4.15.0 er hentet. Den avviser `sorry`, egne aksiomer og `native_decide`, og skriver [`resultater/`](resultater/).

## Definisjonene

For den som skal sammenligne [`Modell.lean`](Modell.lean) med teksten uten å ha sett bevisene.

| Definisjon | Hva den sier | Kilde |
| --- | --- | --- |
| `Utsagn`, `Utsagn.gjelder` | Standpunktene, og hva hvert gjelder: forholdet, kravposten, hvilke varsler den bygger på, ett varsel for én kravpost, eller forespørselen etter 33.6.2 | Q1 |
| `Krav`, `Versjon` | Kravet på én kravpost eller frist, med varslene. Hver versjon huskes med svarene til den | A1, N1, U1, U2 |
| `Svar` | Ett standpunkt med alle beløpene, hvert for et tilfelle: hvilke innsigelser som fører fram. «Ikke hindret» er en innsigelse i svaret | Q2, VS-U88 punkt 16 og 17 |
| `SisteSvar`, `Godtakelse` | Bare det siste svaret, eller et registrert svar, kan godtas. Et nytt svar må godtas på nytt | 8049635843, 21 B, 29 A |
| `Varselstilling` | Ikke nevnt, uavklart, åpen, godtatt eller i tide, for hvert varsel og hver kravpost, også nye | Q4, N6 |
| `velformet` | Bare egne utsagn, og aldri to om det samme. Gjelder også dokumenter | U3, Q6 |
| `gyldig`, `lovlig` | Når brevet er gyldig, skilt fra virkningen | Rotårsak c |
| `registrert` | Det den andre kan svare på eller godta: det avsenderen ikke har sendt et brev om den samme dagen eller senere, og ikke har frafalt. Lik for begge parter | B, 8061748988 |
| `nyPost` | Kravet, svaret, godtakelsen og trekket etter brevet | U1, U2, 28 A |
| `settInn` | Et eldre registrert krav står bak et nyere | V2 |
| `trekkAlt` | Trekkes påberopelsen, er alle krav trukket og må sendes på nytt | A7, U14–U16 |
| `medHenvisning` | Et kort brev om et annet varsel gjelder når BH har svart på det | 15 A, U9, U10 |
| `nyttForhold` | Påberopelsen, svaret på den og trekket. Et frafalt pålegg gjelder også en ny påberopelse. Er forholdet en endringsordre, svarer ingen på det | T2, U15, U20 |
| `nyVarselstilling` | Innsigelsen følger varselet. Gjelder den bare noen, er de andre uendret, og BH må svare for nye. Godtas svaret i et dokument, følger innsigelsen der med | Q3, Q4 |
| `varsletIKravet`, `vernet` | Etter 33.6.1 er hver versjon et nytt varsel. Svarte kravet på forespørselen etter 33.6.2, kan innsigelsen etter 33.6.1 ikke gjøres | U23, U24 |
| `omVarseletKanSendes` | Er kravposten besvart, står en ny innsigelse i et nytt svar. Et frafall trenger bare et kort brev (30 A) | 15 A, 30 |
| `enighet` | Godtatt beløp for tilfellet, ellers tapt, ellers oppgjørsformen, ellers hele kravposten godkjent | A2, F17, U8c, U18 |
| `forutsetninger` | Forholdet gir rett, varselet kom i tide, BH har ikke svart for kravposten, og fremdriften ble hindret | Q3 |
| `sammenfall`, `summen` | Enighet uten åpne forutsetninger. Dagene legges ikke sammen | U17, F10 |
| `avsluttet` | Påberopelsen er trukket, eller avslaget er godtatt og ingen krav står | S5, F9 |
| `harMerket` | Ikke fulgt opp, ikke besvart av den andre, ikke alt med, og ingen endringsordre | R4, U4, U5, 26 B, 27 A |

## Bevist

Alle er bevist med både A og B på spørsmål 30, når ikke noe annet står.

| Nr. | Egenskapen | Setning |
| --- | --- | --- |
| E1 | Et registrert dokument endrer aldri utfallet, brevene eller fristen. *Følger av definisjonen* | `E1` |
| E2 | Et dokument står alltid på lista. Merket forsvinner bare når avsenderen sender et brev om det samme eller frafaller det, når den andre svarer på det, når innsigelsen er med i utfallet, eller når endringsordren er sendt | `E2` |
| E3 | Et brev som ikke nevner kravposten, forholdet eller varslene den bygger på, endrer ikke utfallet for den, heller ikke når det gjør innsigelse mot det samme varselet for en annen | `E3` |
| E4 | Et brev bare om varsler endrer ikke beløpene, svarene eller godtakelsen. En innsigelse for én kravpost endrer ikke det BH har sagt om varselet for en annen som bygger på det | `E4`, `E4_per_post` |
| E5 | Se «Ny kravpost». 0 fordi kravet er tapt, krever en godtatt innsigelse, og at BH har svart på versjonen eller gjorde innsigelsen mens den sto | `E5_tapt` |
| E6 | BH endrer ikke TEs krav, og kan ikke bytte det nyeste med et eldre. TE tar ikke bort BHs innsigelse. Se M3 | `E6_byggherren`, `E6_totalentreprenoeren`, `nyeste_krav_staar` |
| E7 | I summen er bare det partene er enige om, uten åpne eller uavklarte innsigelser, når forholdet er godkjent eller er en endringsordre | `E7` |
| E8 | Fra enhver åpen sak kommer partene med ett gyldig brev hver til sammenfall om alt, med beløpene de vil og uten merker. En part kan alene ta bort sine egne merker uten å endre utfallet | `E8`, `E8_alene` |
| E9 | Byttes datoene med andre i samme rekkefølge, er utfallet det samme | `E9` |
| E10 | Byttes beløpene, er utfallet det samme med de nye. Gjelder kroner og dager | `E10` |
| E11 | Etter endringsordren endrer ingenting utfallet, og ingen dokumenter har merket. *Følger av definisjonen* | `E11`, `E11_papir` |
| E12 | De samme brevene og dokumentene gir samme utfall, uansett når dokumentene registreres. Et dokument ingen svarer på, betyr ingenting | `E12`, `dokumenter_ingen_svarer_paa` |
| Q1 | Et standpunkt endrer bare det det gjelder | `forholdet_uendret`, `posten_uendret`, `varselet_uendret`, `E3` |
| Q3 | Beløpet har de samme forutsetningene om BH sender svaret og TE godtar det, eller BH bare registrerer det og TE godtar det | `samme_utfall_uansett_vei` |
| Q6 | Rekkefølgen i brevene og dokumentene betyr ikke noe for utfallet, fristen eller hvilke brev som er gyldige | `rekkefoelgen_i_brevet` |
| 30 A | Frafaller BH bare innsigelsen, står det partene er enige om, også et godtatt beløp. Bare den forutsetningen er borte | `frafall_beholder_beloepet` |
| 30 B | Da avvises det korte brevet når kravposten er besvart | `frafall_alene_avvises_i_B` |
| Ny kravpost | Aldri sammenfall om et beløp før BH har svart på kravposten i et brev, eller TE har godtatt et svar BH har registrert på den | `ny_kravpost` |
| Trekk | Et trukket krav kommer bare tilbake når TE krever eller godtar i et brev, eller BH svarer på et krav TE har registrert fra en senere dag | `trukket_staar` |
| B | Den samme regelen for begge parter. Begge veiene gir et gyldig brev | `gaatt_fra`, `B_byggherren`, `B_totalentreprenoeren` |
| Resten | Én setning for hver av de andre reglene | [`Bevis6.lean`](Bevis6.lean) |

**Forutsetningene i bevisene:** Dokumentene har ulike numre, og et brev viser bare til dokumenter som er registrert før det (E12). `samme_utfall_uansett_vei` gjelder et svar på den nyeste versjonen, som ikke sier at et varsel kom i tide (V1). E8 er bevist når forholdet ikke er en endringsordre. Saken må være åpen.

### Moteksempler

Ingen av egenskapene er svekket uten at det står her. M1–M3 er kjørt.

- **M1, merket (E12 gjelder ikke det):** TE trekker kravet i et brev 10.10. En e-post fra 10.10 krever 350 000 kr. Er den registrert før brevet, har den ikke merket, men etter har den det. Utfallet er det samme. Følger av 1 A og 26 B.
- **M2, to pakkesvar (29 A):** BH registrerer 400 000 for P og 100 000 for Q 12.10, og omvendt 16.10. TE godtar 400 000 fra hver, og summen er 800 000 kr. BH har aldri tilbudt mer enn 500 000. Bestillingen lar partene avgjøre det (Q7).
- **M3, E6:** TE krever 100 000 3.10, trekker påberopelsen på e-post 5.10 og krever 120 000 i et brev 7.10. BH godtar trekket 9.10. Da er kravet fra 7.10 også trukket (U14).
- **M4, `E8_alene`:** Merket for en innsigelse på e-post kan stå for kravposter ingen har krevd ennå, når den alt er med for de andre.
- **Ny kravpost:** 0 fordi kravet er tapt, krever ikke et svar på beløpet. En innsigelse mot varselet mens kravet sto, er nok.

## Kjørt

- **Forløpene** i [`Eksempler.lean`](Eksempler.lean): U1–U25, de ti i `modellene.md` og eksemplene fra svarene. Alle er som kilden sier.
- **Alle korte forløp** ([`oversikt.md`](resultater/oversikt.md)): 9 561 gyldige med inntil tre hendelser, 2 538 av dem med to kravposter. Ingen brudd på fire kontroller som er skrevet uavhengig av setningene. `lean --run Kjoer.lean forloep <sett> <antall>` skriver dem som JSON.
- **Én regel av om gangen** ([`Proever.lean`](Proever.lean)): 32 regler. For hver faller minst én egenskap, som står i kommentaren.

## Valgene kildene ikke avgjør

| Nr. | Valget i modellen | Det andre alternativet |
| --- | --- | --- |
| V1 | Sier BHs e-post «i tide, 400 000 kr», må TE godta begge deler. Godtar de bare beløpet, står en eldre innsigelse som forutsetning | «I tide» følger med beløpet |
| V2 | Svarer BH på et eldre registrert krav, står det nyeste fortsatt | Det BH svarer på, står |
| V3 | Er innsigelsen godtatt, er også en ny versjon ubesvart til BH svarer, som en ny kravpost (U12) | Tapt med en gang |
| V4 | Har TE godtatt et beløp for tilfellet der varselet kom for sent, gjelder det foran 0 | Tapt gir alltid 0 |
| V5 | Bygger kravet også på et varsel etter 34.1.3, 34.3.3 eller 34.4, er det ikke tapt av seg selv (U25, A4) | Tapt når varselet etter 34.1.2 er det |
| V6 | Godtar TE avslaget, står kravene til de trekkes, med forutsetningen. TE kan sende og godta krav uten en ny påberopelse | Alle krav faller, og saken må åpnes med en påberopelse |
| V7 | Alle nye varsler i et kort brev besvares samlet, og i et nytt svar når kravposten er besvart, også når svaret er «i tide» | Hvert for seg. «I tide» alene er nok, som i 30 A |
| V8 | Sier varselet ikke hva det gjelder, rammer «alle» kravpostene som står. BH må svare for nye | BH må nevne kravpostene |
| V9 | Et kort brev om varslene er ikke et brev om kravet. Et registrert krav beholder merket (U19) | Merket er borte |
| V10 | Er et varsel uavklart for kravposten, må BH si det i svaret (VS-U137 punkt 10) | Svaret kan sendes, og kravposten er ute av summen |
| V11 | Sperren etter 33.6.2 gjelder bare versjonen TE sendte i et brev etter forespørselen. Øker TE dagene, sier BH hvilke dager innsigelsen gjelder | Også et registrert svar, eller senere versjoner |
| V12 | Et krav kan sendes før forholdet er påberopt. Det er da ikke i summen | Brevet avvises |
| V13 | BH kan ikke svare på en registrert godtakelse (U21, valgt i bestillingen) | BH kan bekrefte den |
| V14 | TE må si særskilt at de er enige i at fremdriften ikke ble hindret. Ellers er «0 dager» ikke i sammenfall | Å godta 0 dager er nok |

## Det modellen ikke dekker

- Om reglene er rettslig riktige, og om teksten sier det samme.
- Fullmakten, flere saker, forsering, tilbud, fradrag, byggherrens egne krav og sluttoppgjøret.
- En rettet dato, to brev som krysses, og brevteksten.
- At varslene fra før påberopelsen ble trukket, ikke kan brukes igjen (OV-U148).
- At standpunktet om hindringen gjelder hele fristkravet (VS-U88 punkt 17). Modellen har det for hver frist.
- Kjernen. Den er ikke lest eller kjørt mot modellen.
