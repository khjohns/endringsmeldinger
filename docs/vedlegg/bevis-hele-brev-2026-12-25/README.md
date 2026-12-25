# Modellen med hele brev, i Lean

25.12.2026, del A i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498). Metodeprøve, ikke vedtak. Fasiten er [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8067791175) og kildene den viser til. Utkast 15 er ikke lest. TE er totalentreprenøren, BH er byggherren.

**Regelen:** Et krav, et svar og en godtakelse gjelder hele kravet om én ting: forholdet, vederlaget eller fristen. Det nyeste erstatter hele det forrige. Bare brev endrer utfallet.

- **Bevist** betyr at Lean har kontrollert beviset for alle forløp, uansett lengde.
- **Kjørt** betyr at utfallet er regnet ut for bestemte forløp og er som kilden sier.
- **Antatt** er valgene V1–V13 og avgrensningene nederst. Lean kontrollerer ikke at definisjonene er riktige. Ingen andre har kontrollert dem ennå.

`./kontroller.sh [mappe til Lean]` kontrollerer alt på under 20 sekunder når Lean 4.15.0 er hentet. Den avviser `sorry`, egne aksiomer og `native_decide`, og skriver [`resultater/`](resultater/).

## Definisjonene i klarspråk

Tabellen kan sammenlignes med vedtaksteksten uten å lese bevisene. L1–L11 er [lista](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067156071), S33–S47 er svarene fra oppdragsgiver 25.12, og V1–V13 er valgene nederst. Definisjonene står i [`Modell.lean`](Modell.lean).

### Hva et brev virker på

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 1 | Bare et brev endrer utfallet. Et dokument er dokumentasjon. | `steg` | L1 |
| 2 | Unntaket er en endringsordre på papir, når den er registrert i skjemaet for ny endringsordre. | `ordrenKanGis` | L8 |
| 3 | Et brev kan si noe om forholdet, vederlaget og fristen, høyst én ting om hver. Hver del virker bare på sitt. | `Innhold`, `virkning` | S30 B, S31 B |
| 4 | Et brev som ikke er gyldig, avvises helt og endrer ingenting. | `stegBrev` | V10 |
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
| 12 | TE sier for hver kravpost hvilket varsel den bygger på, med datoen. Varselet kan være et brev, et dokument, et brev i en annen sak eller kravet selv. | `Varsel`, `Sted` | L5, S33 A |
| 13 | Har saken et varsel etter en bestemmelse, må TE si hva hver kravpost bygger på etter den. | `harValgt` | L5, V4 |
| 14 | Et kort brev kan bytte varselet når kravet står. Utfallet er uendret til BH svarer på nytt. | `byttVarsel`, `Handling.viserTil` | L9, V1 |
| 15 | Et varsel fra før påberopelsen ble trukket, kan brukes igjen. | `Kjerne.varslet` tømmes ikke | L10 |
| 16 | BH kan svare bare på varselet så lenge ingen påberopelse og intet krav som står, bygger på det. Svaret endrer ikke utfallet. | `byggerPaa` | S47 B, V3 |
| 17 | Ingen dato er senere enn brevet. | `datoeneKanStemme` | VS-U86 punkt 12a |
| 18 | Uten et pålegg kan varselet ikke være sendt før dagen TE ble klar over forholdet. Et varsel fra før pålegget ble mottatt, avvises ikke. | `datoeneKanStemme`, `Grunn.harPaalegg` | L7, S46 A, VS-U58, V5 |

### Svaret

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 19 | Svaret gjelder hele kravet som står, med ett ledd for hver kravpost. Et nytt svar erstatter hele det forrige. | `Svar`, `Spor.etterBh` | L4, S30 B |
| 20 | Hvert ledd har ett tall for hvert tilfelle: hvilke innsigelser som fører fram. | `Tilfeller` | S45 A |
| 21 | En innsigelse mot et varsel er at det kom for sent, ikke er gitt eller gjelder noe annet. Løsningen skiller dem ikke. Formen er ikke en innsigelse. Sier svaret ikke noe om et varsel, har BH ingen innsigelse mot det. | `Innsigelse` | S43, VS-U134, VS-U108 |
| 22 | At fremdriften ikke ble hindret, er en innsigelse i svaret om fristen. | `Innsigelse.ikkeHindret` | VS-U88 punkt 16 og 17 |
| 23 | Det første tallet i svaret er det som gjelder når alle innsigelsene fører fram. | `Tilfeller.foerst` | OV-U32, VS-U88 punkt 16 |
| 24 | Fører en innsigelse etter 32.2, 33.4, 33.6.2 eller 34.1.2 fram, eller ble fremdriften ikke hindret, får TE ingenting. | `Innsigelse.tap` | NS 8407, samme punkter |
| 25 | Fører en innsigelse etter 33.6.1, 34.1.3, 34.3.3 eller 34.4 fram, oppgir BH tallet. | `Innsigelse.tap` | VS-U88 punkt 1, OV-U89 punkt 8, OV-U115 punkt 23 |
| 26 | Intet tall er høyere enn kravet. Fører flere innsigelser fram, er tallet ikke høyere. | `leddetKanSendes`, `ikkeMer` | KA-U88 punkt 3, H8, V8, V13 |
| 27 | Innsigelsen etter 34.1.2 kan ikke gjøres når saken gjelder en endring etter 32.1. | `kanGjoeres` | OV-U89 punkt 13 |
| 28 | Innsigelsen etter 33.6.1 kan ikke gjøres mot kravet som svarte på forespørselen. Innsigelsen etter 33.6.2 krever en forespørsel som er besvart. | `kanGjoeres` | VS-U88 punkt 6, 8 og 9 |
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
| 36 | BH kan svare på nytt etter at TE har godtatt avslaget. Saken er da åpen, men kravene må sendes på nytt. | `Forhold.etterBh` | OV-U146 punkt 2, V12 |
| 37 | Har BH godkjent en endring etter 32.1, kan påberopelsen ikke trekkes, heller ikke etter et nytt svar. | `Forhold.godkjentEndring` | KA-U51 punkt 7, KA-U93, V6 |

### Utfallet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 38 | TE godtar hele svaret på kravet som står, med innsigelsene. Da gjelder det første tallet. | `Handling.godtar`, `Spor.enighet` | S30 B, S39 A, KA-U88 punkt 7 og 8 |
| 39 | Godkjenner BH hver kravpost som krevd og uten innsigelse, er partene enige med en gang, og svaret kan ikke godtas i tillegg. | `stemmer` | KA-U88 punkt 11, OV-U115 punkt 25, GR-U38 |
| 40 | Et nytt svar må godtas på nytt. | `Spor.etterBh` | KA-U88 punkt 13, V7 |
| 41 | Enigheten er betinget til forholdet er avklart. Er forholdet avslått eller ubesvart, er svaret subsidiært. | `Kjerne.avklart` | KA-U88 punkt 12, GR-U34 punkt 12 |
| 42 | Summen er kronene partene er enige om, når forholdet er avklart. En kravpost uten beløp er ikke med. | `summen` | H6, OV-U115 punkt 25 |
| 43 | Bare en endringsordre endrer fristen. | `fristen` | L11 |
| 44 | Endringsordren stenger saken. Den kan ikke gis når saken er avsluttet. | `gyldig`, `ordrenKanGis` | OV-U144 punkt 1, OV-U146 punkt 3, V11 |
| 45 | Saken er avsluttet når ingenting står. Et varsel sendt etterpå åpner den. | `avsluttet` | OV-U147 |

## Bevist

Setningene står i [`Bevis1.lean`](Bevis1.lean), [`Bevis2.lean`](Bevis2.lean) og [`Bevis3.lean`](Bevis3.lean).

| Nr. | Egenskapen slik den er bevist | Setning |
| --- | --- | --- |
| H1 | Utfallet er det samme uten dokumentene, og uansett når og i hvilken rekkefølge de legges til. Endringsordren på papir gir den samme fristen som en som er sendt. *At et dokument ikke virker, følger av definisjonen* | `H1`, `H1_rekkefoelgen`, `H1_papir` |
| H2 | Er brevene like fra og med det siste brevet som krever, trekker eller lar kravet falle bort, er utfallet det samme, uansett hva som er sagt før. Forutsetningen er at forholdet er avklart i begge sakene eller ingen av dem | `H2` |
| H3 | Et nytt krav er ubesvart, også når det er uendret, og er det til BH svarer på det i et brev | `H3`, `H3_til_svar` |
| H4 | Det et brev sier om fristen, endrer ikke utfallet for vederlaget, og omvendt. Svaret på forholdet avgjør bare om enigheten er betinget. Se «Merknader» | `H4_te`, `H4_bh`, `H4_uendret`, `H4_forholdet` |
| H5 | BH endrer aldri kravet og godtar aldri for TE. TE endrer aldri svaret, men det er borte når kravet er nytt, trukket eller falt bort. Sendte brev blir stående. Se spørsmål 5 | `H5_byggherren`, `H5_totalentreprenoeren`, `H5_brevene` |
| H6 | Er noe avklart, er forholdet avklart, og det finnes et brev med kravet, et senere brev med svaret og et enda senere brev med godtakelsen, eller så godkjente BH alt som krevd. Tallene er dem som gjelder når alle innsigelsene fører fram | `H6` |
| H7 | Fra enhver sak uten en endringsordre, også en trukket eller avsluttet, blir partene enige om akkurat det de vil med to brev, ett fra hver. Ett er nok når BH godkjenner kravet som står. Ett er ikke nok når kravet er ubesvart og de vil noe annet enn det | `H7`, `H7_byggherren`, `H7_ett_brev_er_ikke_nok` |
| H8 | Fører flere innsigelser fram, får TE ikke mer, og aldri mer enn kravet. Partene er aldri enige om mer enn kravet | `H8`, `H8_tall`, `H8_enigheten` |
| H9 | En kravpost som ikke står, kommer ikke tilbake uten at TE krever den i et brev. En kravpost forsvinner ikke fra en ny versjon uten at TE sier at den trekkes | `H9`, `kravposten_forsvinner_ikke` |
| H10 | Et kort brev om et annet varsel endrer ikke utfallet. Utfallet leser ikke varslene | `H10`, `enighet_uten_varsler` |
| H11 | Riktige datoer avvises ikke, når varselet er sendt etter at TE ble klar over forholdet. **Uten den forutsetningen holder den ikke.** Se spørsmål 1 | `H11` |
| H12 | Kronene og dagene følger de samme reglene. *Følger av definisjonen.* Bare innsigelsene BH kan gjøre, er ulike | `H12` |
| Resten | Endringsordren stenger saken, bare den endrer fristen, krav står bare når forholdet står, og reglene om frafall, nytt svar og varselet | [`Bevis3.lean`](Bevis3.lean), nederst |

### Det saken må huske (H2)

For vederlaget og fristen er det nok med det siste kravet, det siste svaret på det og godtakelsen. Prøvene i [`Proever.lean`](Proever.lean) viser at hvert av disse trengs i tillegg:

| Hva | Hvorfor |
| --- | --- |
| At pålegget er frafalt | **Det eneste som virker rett inn på summen.** Frafallet står når TE påberoper forholdet på nytt, også når BH har godkjent i mellomtiden (GR-U41) |
| Det siste svaret på forholdet, også på en tidligere påberopelse | TE kan godta det siste avslaget (KA-U92) |
| At BH har godkjent en endring | Påberopelsen kan da ikke trekkes (KA-U93). Se spørsmål 3 |
| Hvor langt forespørselen etter 33.6.2 er kommet | Avgjør hvilke innsigelser BH kan gjøre |
| Varslene i saken | TE må velge når saken har et varsel (L5) |
| At TE har varslet etter at saken ble avsluttet, og at saken er begynt | Avgjør om saken er avsluttet (OV-U147) |

### Merknader

- **H4 gjelder virkningen, ikke om brevet er gyldig.** Er svaret om fristen ugyldig, avvises hele brevet, og svaret om vederlaget kommer heller ikke fram (V10).
- **H8 er en regel som må stå i teksten.** S45 A sier at BH oppgir ett tall for hvert tilfelle, men ikke at løsningen avviser tall som motsier hverandre. Uten kontrollen kan BH svare 20 hvis ett varsel kom for sent, og 30 hvis to gjorde det (V13).
- **Antallet tall:** To innsigelser gir tre tall når den ene gir tap, som i eksempelet i S45 A, og fire når ingen gjør det.

## Kjørt

- **Eksemplene** i spørsmålene og svarene står i [`Eksempler.lean`](Eksempler.lean). Alle er som kilden sier.
- **Alle korte forløp** ([`oversikt.md`](resultater/oversikt.md)): fire sett med inntil fire hendelser etter starten. Ingen brudd på kontrollene, som leser utfallet av brevene på nytt uten å bruke bevisene.
- **Én regel av om gangen** ([`Proever.lean`](Proever.lean)): 27 regler. For hver faller minst én egenskap, som står i kommentaren.

## Spørsmål

Modellen har alternativ A, som er dagens regel eller den mest ordrette lesningen. Forløpene er kjørt i `Eksempler.lean`.

1. **Skal et varsel kunne være sendt før TE ble klar over forholdet, når endringen ikke kommer av et pålegg?** *Eksempel:* TE varslet etter 33.4 i en annen sak 3. oktober og ble klar over dette forholdet 20. oktober. Begge datoene er riktige, og TE viser til varselet i den nye saken (S33 A). **A, i dag (VS-U58):** Kravet avvises. **B (anbefalt):** Det tas imot, som for pålegg (S46 A), og BH kan si at varselet gjelder noe annet.
2. **Mister TE vernet etter 33.6.2 når kravet sendes på nytt?** *Eksempel:* BH spør 3. oktober, og TE krever 14 dager 9. oktober. BH kan ikke si at dagene kom for sent. TE sender det samme kravet 20. oktober. **A, lesning av VS-U88 punkt 6 og VS-U137 punkt 2:** Nå kan BH si det. **B (anbefalt):** Vernet står for frister og dager som er uendret.
3. **Kan TE trekke påberopelsen når BH har godkjent pålegget som en endring?** **A, i dag (KA-U93 22.12):** Nei. **B:** Ja, fordi OV-U144 punkt 1 (23.12) sier at bare en endringsordre som omfatter saken, sperrer. De to vedtakene gir hvert sitt svar. TE kan uansett trekke kravene.
4. **Kan BH gjøre innsigelse etter 34.1.2 for én kravpost og ikke for en annen?** OV-U115 punkt 23 sier at innsigelsen rammer alle, men etter L5 kan kravpostene bygge på ulike varsler. **A, i modellen:** Ja, alltid. **B (anbefalt):** Bare når de bygger på ulike varsler.
5. **Skal BH alene kunne ta et godtatt beløp ut av summen?** *Eksempel:* TE godtar 400 000 kr 14. oktober. BH svarer 300 000 kr 20. oktober, og summen går fra 400 000 kr til 0. **A, i dag (KA-U88 punkt 13):** Ja, og enigheten vises ved det forrige svaret. **B:** Det godtatte svaret står til TE godtar det nye eller sender et nytt krav.

## Valgene kildene ikke avgjør

| Nr. | Valget i modellen | Det andre alternativet |
| --- | --- | --- |
| V1 | TE kan godta svaret også etter et kort brev om et annet varsel. Da godtar de det BH sa om det forrige | BH må svare på nytt først |
| V2 | Etter et trekk begynner forholdet på nytt. Verken svaret eller frafallet fra før gjelder | Frafallet gjelder også den nye påberopelsen |
| V3 | «Sendt krav» i S47 B er et krav som står | Også et krav som er trukket |
| V4 | TE kan si at kravet selv er varselet, også når saken har et varsel | TE må velge et av varslene |
| V5 | Uten et pålegg står kontrollen av at varselet ikke er sendt før TE ble klar over forholdet | Kontrollen faller helt bort |
| V6 | Sperren i KA-U93 står ved siden av OV-U144 punkt 1 | Bare endringsordren som omfatter saken, sperrer |
| V7 | BH kan svare på nytt etter at TE har godtatt. Da er enigheten ikke lenger med i utfallet | Det godtatte svaret står til TE godtar det nye |
| V8 | En oppgjørsform uten beløp kan ikke sammenlignes med et beløp, og kontrollen av tallene hopper over den | BH må oppgi et beløp |
| V9 | BH kan svare ulikt for to kravposter som bygger på det samme varselet | Innsigelsen må være den samme (OV-U115 punkt 23) |
| V10 | Er én del av brevet ugyldig, avvises hele brevet | Bare den delen avvises |
| V11 | Etter endringsordren avvises alle brev | Varsler og svar på dem kan sendes |
| V12 | Også et nytt avslag åpner saken etter at TE har godtatt det forrige | Bare en godkjenning eller et frafall åpner den |
| V13 | Et svar der tallene ikke henger sammen, avvises | Løsningen sier fra, men avviser ikke |

## Det modellen ikke dekker

- Om reglene er rettslig riktige, og om teksten sier det samme.
- Fullmakten, flere saker, forsering, krav om tilbud, fradrag, BHs egne krav og sluttoppgjøret.
- En sak om en endringsordre etter 31.3, en rettet dato, to brev som krysses, og brevteksten.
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
