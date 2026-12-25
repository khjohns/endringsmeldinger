# Modellen med hele brev, i Lean

25.12.2026, del A i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498). Metodeprøve, ikke vedtak. Fasiten er [registeret over svarene](https://github.com/khjohns/endringsmeldinger/blob/151557c/docs/vedlegg/svarregister-2026-12-25/register.md), som går foran [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8067791175) og lista L1–L11. Utkast 15 er ikke lest, men lista over avvik fra registeret gjengir noe av det. TE er totalentreprenøren, BH er byggherren.

**Regelen:** Et krav, et svar og en godtakelse gjelder hele kravet om én ting: forholdet, vederlaget eller fristen. Det nyeste erstatter hele det forrige. Bare brev endrer utfallet.

- **Bevist** betyr at Lean har kontrollert beviset for alle forløp, uansett lengde.
- **Kjørt** betyr at utfallet er regnet ut for bestemte forløp og er som kilden sier.
- **Antatt** er valgene V1–V11 og avgrensningene nederst. Lean kontrollerer ikke at definisjonene er riktige. Ingen andre har kontrollert dem ennå.

`./kontroller.sh [mappe til Lean]` kontrollerer alt på under 20 sekunder når Lean 4.15.0 er hentet. Den avviser `sorry`, egne aksiomer og `native_decide`, og skriver [`resultater/`](resultater/).

## Definisjonene i klarspråk

Tabellen kan sammenlignes med vedtaksteksten uten å lese bevisene. L1–L11 er [lista](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067156071), R1–R12 er [rettelsene](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068265280), S og 24-x er numrene i registeret, og V1–V11 er valgene nederst. Definisjonene står i [`Modell.lean`](Modell.lean).

### Hva et brev virker på

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 1 | Bare et brev endrer utfallet. Et dokument er dokumentasjon. | `steg` | L1 |
| 2 | Unntaket er en endringsordre på papir, når den er registrert i skjemaet for ny endringsordre. | `ordrenKanGis` | L8 |
| 3 | Et brev kan si noe om forholdet, vederlaget og fristen, høyst én ting om hver. Hver del virker bare på sitt. | `Innhold`, `virkning` | S30 B, S31 B |
| 4 | Et brev som ikke er gyldig, avvises helt og endrer ingenting. | `stegBrev` | V8 |
| 5 | En sak begynner med påberopelsen sendt som brev. | `gyldig` | S44 A |
| 6 | Et brev kan si hvor og når et standpunkt først ble gitt. Det endrer ikke utfallet. | `Brev.foerstGitt` | S38 A, presisert |

### Kravet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 7 | Kravet har en eller flere kravposter med hvert sitt navn. Hver har et beløp eller bare en oppgjørsform. For fristen er hver kravpost en frist med dager. | `Kravpost`, `Krav`, `ulikeNavn` | OV-U115 punkt 19 og 20, VS-U88 punkt 12 |
| 8 | Et nytt krav erstatter hele det forrige og er ubesvart, også når det er uendret. | `Spor.etterTe` | L4, KA-U90 |
| 9 | En ny versjon har med eller trekker hver kravpost i kravet som står. Et krav uten kravposter avvises, og en kravpost kan ikke både kreves og trekkes. | `kravetKanSendes` | S36 B, OV-U115 punkt 21, VS-U88 punkt 14 |
| 10 | Et krav kan bare sendes når forholdet er påberopt, ikke er trukket, og TE ikke har godtatt avslaget. | `Forhold.staar` | S44 A, OV-U144 punkt 3 |
| 11 | TE kan trekke hele kravet, og kan sende et nytt etterpå. | `Handling.trekker` | OV-U144 punkt 3 |

### Varselet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 12 | Et varsel om vederlaget eller fristen kan sendes for seg eller i samme brev som påberopelsen. TE sier for hver kravpost hvilket varsel den bygger på, med datoen. Varselet kan være et brev, et dokument, et brev i en annen sak eller kravet selv. | `Varsel`, `Sted` | L5, S33 A, R6 |
| 13 | Har saken et varsel etter en bestemmelse, må TE si hva hver kravpost bygger på etter den. | `harValgt` | L5, V4 |
| 14 | Et kort brev kan bytte varselet når kravet står. Utfallet er uendret til BH svarer på nytt. | `byttVarsel`, `Handling.viserTil` | L9, V1 |
| 15 | Et varsel fra før påberopelsen ble trukket, kan brukes igjen. | `Kjerne.varslet` tømmes ikke | L10 |
| 16 | BH kan svare bare på varselet så lenge ingen påberopelse og intet krav som står, bygger på det. Svaret endrer ikke utfallet. | `byggerPaa` | S47 B, V3 |
| 17 | Ingen dato er senere enn brevet. | `datoeneKanStemme` | VS-U86 punkt 12a, S26 B |
| 18 | Et varsel avvises aldri fordi det er eldre enn pålegget eller dagen TE ble klar over forholdet. | `datoeneKanStemme` har ingen slik kontroll | S46 A, R10 |

### Svaret

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 19 | Svaret gjelder hele kravet som står, med ett ledd for hver kravpost. Et nytt svar erstatter hele det forrige. | `Svar`, `Spor.etterBh` | L4, S30 B |
| 20 | Hvert ledd har ett tall for hvert tilfelle: hvilke innsigelser som fører fram. | `Tilfeller` | S45 A |
| 21 | En innsigelse mot et varsel er at det kom for sent, ikke er gitt eller gjelder noe annet. Løsningen skiller dem ikke. Formen er ikke en innsigelse. Sier svaret ikke noe om et varsel, har BH ingen innsigelse mot det. | `Innsigelse` | S43, VS-U134, VS-U108 |
| 22 | At fremdriften ikke ble hindret, er en innsigelse i svaret om fristen. | `Innsigelse.ikkeHindret` | VS-U88 punkt 16 og 17 |
| 23 | Det første tallet i svaret er det som gjelder når alle innsigelsene fører fram. | `Tilfeller.foerst` | OV-U32, VS-U88 punkt 16 |
| 24 | Fører en innsigelse etter 32.2, 33.4, 33.6.2 eller 34.1.2 fram, eller ble fremdriften ikke hindret, får TE ingenting. | `Innsigelse.tap` | NS 8407, samme punkter |
| 25 | Fører en innsigelse etter 33.6.1, 34.1.3 eller 34.3.3 fram, oppgir BH tallet. | `Innsigelse.tap` | VS-U88 punkt 1, OV-U89 punkt 8, OV-U115 punkt 23 |
| 25 a | At varselet etter 34.4 kom for sent, er en merknad i brevet. Den har ikke et eget tall og hindrer ikke sammenfall. Modellen leser den ikke. | `kanGjoeres` | 24-3, 24-10f |
| 25 b | For regningsarbeid svarer BH med en oppgjørsform, eller avslår. BH svarer ikke med et beløp. | `leddetKanSendes`, `Oppgjoer.erForm` | R2, V6 |
| 25 c | BH kan gjøre innsigelse for noen av kravpostene og ikke for andre, også når de bygger på det samme varselet. | `Svar` | S8 A, VS-U134 |
| 26 | Intet tall er høyere enn kravet. Fører flere innsigelser fram, er tallet ikke høyere. | `leddetKanSendes`, `ikkeMer` | R9, KA-U88 punkt 3, V7 |
| 27 | Innsigelsen etter 34.1.2 kan ikke gjøres når saken gjelder en endring etter 32.1. | `kanGjoeres` | OV-U89 punkt 13 |
| 28 | Dagene i svaret på forespørselen er vernet: BH kan ikke si at de kom for sent, i det kravet eller i et senere krav som viser til det. Krever TE flere dager, kan BH gjøre innsigelsen for de nye. | `vern`, `leddetKanSendes` | R12, 33.6.2 fjerde ledd, V5 |
| 28 a | Innsigelsen etter 33.6.2 krever at forespørselen er besvart. | `Forespoersel.erBesvart` | VS-U88 punkt 8 og 9 |
| 29 | BH kan spørre én gang, og ikke etter at TE har krevd dager. TE svarer med et krav eller en begrunnelse. | `Forespoersel` | VS-U88 punkt 3 og 7 og beslutningsdelen |

### Forholdet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 30 | BH godkjenner, avslår eller frafaller, med ett svar for hele saken. Kom varselet etter 32.2 for sent, er det første svaret avslag. | `Standpunkt`, `svaretOmForholdetKanSendes` | S31 B, KA-U88 punkt 12 |
| 31 | Frafallet står alene i svaret, og bare når pålegget er BHs eget. | samme | GR-U41 punkt 1 og 2 |
| 32 | Forholdet er avklart når det er godkjent uten innsigelse, eller frafalt. | `Forhold.avklart` | KA-U88 punkt 12 |
| 33 | En ny påberopelse er ubesvart. Frafallet står likevel til BH avslår i et nytt svar. | `Forhold.etterTe`, `Forhold.etterBh` | GR-U41 punkt 3 og 4 |
| 34 | TE kan godta det siste avslaget, også etter en ny påberopelse. | `forholdetKanSendes` | KA-U92, S40 A |
| 35 | Godtar TE avslaget, eller trekker de påberopelsen, faller kravene bort. | `fallerBort` | OV-U144 punkt 2 |
| 36 | BH kan svare på nytt etter at TE har godtatt avslaget. Saken er da åpen, men kravene må sendes på nytt. | `Forhold.etterBh` | OV-U146 punkt 2, V10 |
| 37 | TE kan trekke påberopelsen også når BH har godkjent forholdet. Bare en endringsordre sperrer. | `forholdetKanSendes` | S49 B, OV-U144 punkt 1 |

### Utfallet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 38 | TE godtar hele svaret på kravet som står, med innsigelsene. Da gjelder det første tallet. | `Handling.godtar`, `Spor.sammenfall` | S30 B, S39 A, KA-U88 punkt 7 og 8 |
| 39 | Godkjenner BH hver kravpost som krevd og uten innsigelse, er det sammenfall med en gang, og svaret kan ikke godtas i tillegg. | `stemmer` | KA-U88 punkt 11, OV-U115 punkt 25, GR-U38 |
| 40 | Et nytt svar må godtas på nytt, også når det er likt. BH kan svare på nytt etter godtakelsen, og da er det ikke lenger sammenfall. | `Spor.etterBh` | S21 B, 24-10c, KA-U88 punkt 13 |
| 41 | Sammenfallet er betinget til forholdet er avklart. Er forholdet avslått eller ubesvart, er svaret subsidiært. Frafaller BH pålegget, står beløpene til de svarer på nytt. | `Kjerne.avklart` | KA-U88 punkt 12, GR-U34 punkt 12, S48 A |
| 42 | Summen er kronene det er sammenfall om, når forholdet er avklart. En kravpost uten beløp er ikke med. | `summen` | H6, OV-U115 punkt 25 |
| 43 | Bare en endringsordre endrer fristen. | `fristen` | L11, 24-13 |
| 43 a | BH kan gi en endringsordre med kroner og dager uansett innsigelsene i svaret. | `Ordre`, `ordrenKanGis` | S30, R4 |
| 44 | Endringsordren stenger saken. Den kan ikke gis når saken er avsluttet. | `gyldig`, `ordrenKanGis` | OV-U144 punkt 1, OV-U146 punkt 3, V9 |
| 45 | Saken er avsluttet når ingenting står. Et varsel sendt etterpå åpner den. | `avsluttet` | OV-U147 |

## Bevist

Setningene står i [`Bevis1.lean`](Bevis1.lean), [`Bevis2.lean`](Bevis2.lean) og [`Bevis3.lean`](Bevis3.lean).

| Nr. | Egenskapen slik den er bevist | Setning |
| --- | --- | --- |
| H1 | Utfallet er det samme uten dokumentene, og uansett når og i hvilken rekkefølge de legges til. Endringsordren på papir gir den samme fristen som en som er sendt. *At et dokument ikke virker, følger av definisjonen* | `H1`, `H1_rekkefoelgen`, `H1_papir` |
| H2 | Er brevene like fra og med det siste brevet som krever, trekker eller lar kravet falle bort, er utfallet det samme, uansett hva som er sagt før. Forutsetningen er at forholdet er avklart i begge sakene eller ingen av dem | `H2` |
| H3 | Et nytt krav er ubesvart, også når det er uendret, og er det til BH svarer på det i et brev | `H3`, `H3_til_svar` |
| H4 | Det et brev sier om fristen, endrer ikke utfallet for vederlaget, og omvendt. Svaret på forholdet avgjør bare om sammenfallet er betinget. Se «Merknader» | `H4_te`, `H4_bh`, `H4_uendret`, `H4_forholdet` |
| H5 | BH endrer aldri kravet og godtar aldri for TE. TE endrer aldri svaret, men det er borte når kravet er nytt, trukket eller falt bort. Sendte brev blir stående. BH kan likevel ta et godtatt beløp ut av summen ved å svare på nytt (24-10c) | `H5_byggherren`, `H5_totalentreprenoeren`, `H5_brevene` |
| H6 | Er noe avklart, er forholdet avklart, og det finnes et brev med kravet, et senere brev med svaret og et enda senere brev med godtakelsen, eller så godkjente BH alt som krevd. Tallene er dem som gjelder når alle innsigelsene fører fram | `H6` |
| H7 | Fra enhver sak uten en endringsordre, også en trukket eller avsluttet, blir det sammenfall om akkurat det partene vil med to brev, ett fra hver. Ett er nok når BH godkjenner kravet som står. Ett er ikke nok når kravet er ubesvart og de vil noe annet enn det | `H7`, `H7_byggherren`, `H7_ett_brev_er_ikke_nok` |
| H8 | Fører flere innsigelser fram, får TE ikke mer, og aldri mer enn kravet. Det er aldri sammenfall om mer enn kravet. En oppgjørsform uten beløp er ikke sammenlignet | `H8`, `H8_tall`, `H8_sammenfallet` |
| H9 | En kravpost som ikke står, kommer ikke tilbake uten at TE krever den i et brev. En kravpost forsvinner ikke fra en ny versjon uten at TE sier at den trekkes | `H9`, `kravposten_forsvinner_ikke` |
| H10 | Et kort brev om et annet varsel endrer ikke utfallet. Utfallet leser ikke varslene | `H10`, `sammenfall_uten_varsler` |
| H11 | Riktige datoer avvises aldri | `H11` |
| H12 | Kronene og dagene følger de samme reglene. *Følger av definisjonen.* Bare innsigelsene BH kan gjøre, og vernet etter 33.6.2, er ulike | `H12` |
| R12 | BH kan ikke si at dagene i svaret på forespørselen kom for sent. Krever TE flere, går tallet ikke under dem, eller under det BH ellers godkjenner når det er lavere | `vernet_sperrer`, `vernet_foelger_dagene` |
| R4 og S49 B | BH kan gi en endringsordre uansett svaret, og TE kan trekke påberopelsen til den er gitt | `ordren_uansett_svaret`, `paaberopelsen_kan_trekkes` |
| Resten | Endringsordren stenger saken, bare den endrer fristen, krav står bare når forholdet står, og reglene om frafall, nytt svar og varselet | [`Bevis3.lean`](Bevis3.lean), nederst |

### Det saken må huske (H2)

For vederlaget og fristen er det nok med det siste kravet, det siste svaret på det og godtakelsen. Prøvene i [`Proever.lean`](Proever.lean) viser at hvert av disse trengs i tillegg:

| Hva | Hvorfor |
| --- | --- |
| At pålegget er frafalt | **Det eneste som virker rett inn på summen.** Frafallet står når TE påberoper forholdet på nytt, også når BH har godkjent i mellomtiden (GR-U41) |
| Det siste svaret på forholdet, også på en tidligere påberopelse | TE kan godta det siste avslaget (KA-U92) |
| Hvor langt forespørselen etter 33.6.2 er kommet, og brevet og dagene i svaret på den | Avgjør hvilke innsigelser BH kan gjøre |
| Varslene i saken | TE må velge når saken har et varsel (L5) |
| At TE har varslet etter at saken ble avsluttet, og at saken er begynt | Avgjør om saken er avsluttet (OV-U147) |

### Merknader

- **H4 gjelder virkningen, ikke om brevet er gyldig.** Er svaret om fristen ugyldig, avvises hele brevet, og svaret om vederlaget kommer heller ikke fram (V8).
- **H8 holder fordi løsningen avviser tall som motsier hverandre** (R9). Uten kontrollen kan BH svare 20 hvis ett varsel kom for sent, og 30 hvis to gjorde det.
- **Vernet gjelder bare når TE viser til svaret** i et senere krav. Glemmer TE det, kan BH si at de samme dagene kom for sent. Skjemaet bør foreslå henvisningen.
- **Antallet tall:** To innsigelser gir tre tall når den ene gir tap, som i eksempelet i S45 A, og fire når ingen gjør det.

## Kjørt

- **Eksemplene** i spørsmålene og svarene står i [`Eksempler.lean`](Eksempler.lean). Alle er som kilden sier.
- **Alle korte forløp** ([`oversikt.md`](resultater/oversikt.md)): fire sett med inntil fire hendelser etter starten. Ingen brudd på kontrollene, som leser utfallet av brevene på nytt uten å bruke bevisene.
- **Én regel av om gangen** ([`Proever.lean`](Proever.lean)): 25 regler. For hver faller minst én egenskap, som står i kommentaren.

## Valgene kildene ikke avgjør

| Nr. | Valget i modellen | Det andre alternativet |
| --- | --- | --- |
| V1 | TE kan godta svaret også etter et kort brev om et annet varsel. Da godtar de det BH sa om det forrige | BH må svare på nytt først |
| V2 | Etter et trekk begynner forholdet på nytt. Verken svaret eller frafallet fra før gjelder | Frafallet gjelder også den nye påberopelsen |
| V3 | «Sendt krav» i S47 B er et krav som står | Også et krav som er trukket |
| V4 | TE kan si at kravet selv er varselet, også når saken har et varsel | TE må velge et av varslene |
| V5 | Krever TE flere dager enn i svaret på forespørselen, må tallet for «dagene kom for sent» være minst så høyt som de vernede dagene, eller som det BH ellers godkjenner når det er lavere | Løsningen kontrollerer ikke tallet |
| V6 | BH kan avslå en kravpost med regningsarbeid, som 0 kr | BH kan bare svare på oppgjørsformen |
| V7 | En oppgjørsform uten beløp kan ikke sammenlignes med et beløp, og kontrollen av tallene hopper over den | BH må oppgi et beløp |
| V8 | Er én del av brevet ugyldig, avvises hele brevet | Bare den delen avvises |
| V9 | Etter endringsordren avvises alle brev | Varsler og svar på dem kan sendes |
| V10 | Også et nytt avslag åpner saken etter at TE har godtatt det forrige | Bare en godkjenning eller et frafall åpner den |
| V11 | Forespørselen etter 33.6.2 og svaret på den står når påberopelsen trekkes | BH kan spørre på nytt |

## Det modellen ikke dekker

- Om reglene er rettslig riktige, og om teksten sier det samme.
- Fullmakten, flere saker, forsering, krav om tilbud, fradrag, BHs egne krav og sluttoppgjøret.
- En sak om en endringsordre etter 31.3, en rettet dato, to brev som krysses, og brevteksten.
- At BH sier at begrunnelsen etter 33.6.2 kom for sent, før kravet er sendt (24-6.5). Det endrer ikke utfallet.
- Et kort brev om varselet påberopelsen bygger på. TE sender en ny påberopelse.
- Når et nytt varsel kan sendes (OV-U89 punkt 3 og 4), og at innsigelsen etter 34.1.3 bare gjelder den særskilte kravposten. Modellen vet ikke hvilken kravpost det er.
- Kjernen. Den er ikke lest eller kjørt mot modellen.

## Veien videre

**Hele regelsettet** kan bygges på denne modellen uten å skrive den på nytt:

| Tema | Det som må til |
| --- | --- |
| Fradrag | Tall med fortegn. «Ikke mer» snus for fradraget |
| BHs egne krav | `Spor` uten endring, med partene byttet i brevet |
| Flere saker (33.5, endringsordre for flere saker, ny sak etter uenighet) | Et lag over `Sak`, med en liste av saker |
| Krav om tilbud (34.2.1) og forsering (33.8) | Nye handlinger og egne regler for når de er gyldige |
| Fullmakten | En tilstand for brevet før det er sendt. Utfallet er uendret |

**Kjernen mot modellen:** `lean --run Kjoer.lean forloep <sett> <antall>` skriver hvert forløp som JSON med utfallet, og hendelsene som avvises. Det trengs et program som gjør brevene om til hendelser i kjernen og sammenligner. Codex kan bruke det samme formatet.
