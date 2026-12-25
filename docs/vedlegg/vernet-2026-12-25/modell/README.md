# Modellen med hele brev, i Lean

25.12.2026, del A i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498), etter [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075815428). Metodeprøve, ikke vedtak. Fasiten er svarene ordrett, så teksten i VS-U146 og OV-U150 på `claude/vedtak-varslene-3462`. TE er totalentreprenøren, BH er byggherren.

**Endret siden [`5df8593`](../../bevis-hele-brev-2026-12-25/README.md):** Løsningen hindrer aldri innsigelsen etter 33.6.1 ([67 B](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075591437), VS-U154), TE fordeler ikke dagene på varslene ([68 A](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075676151), VS-U155), og nr. 8–10 fra [Codex](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075282772) er rettet. **Ingen andre har kontrollert endringene.**

**Regelen:** Et krav, et svar og en godtakelse gjelder hele kravet om én ting: forholdet, vederlaget eller fristen. Det nyeste erstatter hele det forrige. Bare brev endrer utfallet.

- **Bevist** betyr at Lean har kontrollert beviset for alle forløp, uansett lengde.
- **Kjørt** betyr at utfallet er regnet ut for bestemte forløp og er som kilden sier.
- **Antatt** er valgene og avgrensningene nederst. Lean kontrollerer ikke at definisjonene er riktige.

`./kontroller.sh [mappe til Lean]` kontrollerer alt på om lag et minutt når Lean 4.15.0 er hentet. Den avviser `sorry`, egne aksiomer og `native_decide`, og skriver [`resultater/`](resultater/).

## Definisjonene i klarspråk

Tabellen kan sammenlignes med teksten uten å lese bevisene. P1–P19 er punktene i teksten, og T1–T8 er radene i tabellen over varslene der (V1–V8 i teksten). S og 24-x er numrene i registeret, og V med nummer er valgene nederst. Definisjonene står i [`Modell.lean`](Modell.lean).

### Hva et brev virker på

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 1 | Bare et brev endrer utfallet. Et dokument er dokumentasjon. | `steg` | P1 |
| 2 | Unntaket er en endringsordre på papir, registrert i skjemaet for ny endringsordre. Den endrer bare fristen og er ikke et svar i saken. | `ordrenKanGis`, `medOrdre` | P1, P7, S17 A |
| 3 | Et brev kan si noe om forholdet, vederlaget og fristen, høyst én ting om hver. Hver del virker bare på sitt. | `Innhold`, `virkning` | P12, S30 B |
| 4 | Et brev som ikke er gyldig, avvises helt og endrer ingenting. | `stegBrev` | «Design» i teksten |
| 5 | En sak begynner med påberopelsen sendt som brev. | `gyldig` | P2, S44 A |
| 6 | Et brev kan si hvor og når et standpunkt først ble gitt. Det endrer ikke utfallet. | `Brev.foerstGitt` | P3, P13, S38 A |

### Kravet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 7 | Kravet har en eller flere kravposter med hvert sitt navn, som er en fast nøkkel. Hver har et beløp i øre over 0 eller bare en oppgjørsform. For fristen er hver kravpost en frist, og den har alltid dager. | `Kravpost`, `Krav`, `ulike`, `fristenHarDager` | S53 a, OV-U115 punkt 19 og 20, VS-U88 punkt 12 og 13 |
| 7 a | En kravpost er særskilt når den er for utgifter som skal varsles etter 34.1.3. Et krav kan ha flere slike, også for nedsatt produktivitet, hver med sin oppgjørsform og sitt varsel, eller med et felles. BH svarer for hver av dem. | `Kravpost.saerskilt` | T6, OV-U115 punkt 19, 61 A |
| 7 b | TE sier hvilke varsler hver frist bygger på, men ikke hvor mange dager som bygger på hvert av dem. | `Kravpost.varsler` | 68 A, P9 |
| 8 | Et nytt krav erstatter hele det forrige og er ubesvart, også når det er uendret. | `Spor.etterTe` | P12, KA-U90 |
| 9 | En ny versjon har med eller trekker hver kravpost i kravet som står. Et krav uten kravposter avvises, og en kravpost kan ikke både kreves og trekkes. | `kravetKanSendes` | S36 B, OV-U115 punkt 21, VS-U88 punkt 14 |
| 10 | Et krav kan bare sendes når forholdet er påberopt, ikke er trukket, og TE ikke har godtatt avslaget. | `Forhold.staar` | S44 A, 59 B |
| 11 | TE kan trekke hele kravet, og kan sende et nytt etterpå. | `Handling.trekker` | OV-U144 punkt 3 |

### Varselet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 12 | Et varsel gjelder én ting etter én bestemmelse. Det kan stå i brevet med påberopelsen, i et annet brev, i et dokument, i en annen sak eller i brevet kravet står i. En begrunnelse etter 33.6.2 er også et varsel. | `Varsel`, `Sted`, `virkning` | P8, P9, P10, T4 |
| 13 | TE sier i hver versjon hvilket varsel hver kravpost bygger på, med datoen: etter 33.4 og 33.6.1 for hver frist, etter 34.1.2 når saken ikke gjelder en endring, etter 34.1.3 for en særskilt kravpost, etter 34.3.3 for justerte enhetspriser og etter 34.4 for regningsarbeid. Skjemaet foreslår. | `maaVelge`, `varsleneKanStemme` | P9, T2–T8 |
| 13 a | En kravpost kan bygge på flere varsler etter den samme bestemmelsen. | `varsleneKanStemme` | P9, P15 |
| 14 | Et kort brev kan bytte varsel, eller rette datoen for et dokument, for et krav eller en påberopelse som står. Det sier hvilket varsel som byttes, og de andre står. Ett varsel kan byttes med flere. TE kan rette datoen for et varsel de har vist til før, også når kravet eller påberopelsen er trukket. Det gjelder likt for vederlaget, fristen og påberopelsen, og en stengt sak tar bare imot rettingen. Utfallet er uendret, og TE kan fortsatt godta svaret. | `bytt`, `Handling.viserTil`, `OmForholdet.viserTil`, `Kjerne.sagt` | P11 |
| 15 | Et varsel fra før påberopelsen ble trukket, kan brukes i den nye saken (46). | `Sted.annenSak` | P10, 59 B |
| 16 | BH kan svare bare på et varsel når ingen påberopelse og intet krav som står, bygger på det, og de har eller har hatt en innsigelse mot det i et brev. Det er det samme varselet når TE har rettet datoen. Etter 34.3.3 trengs ingen innsigelse. Et varsel etter 34.1.2 besvares ikke når saken gjelder en endring. Svaret endrer ikke utfallet. | `varseletKanBesvares`, `byggerPaa`, `Kjerne.innsagt` | P16, T3–T5, T7, S47 B, VS-U109, VS-U110 |
| 17 | Ingen dato er senere enn brevet. Et brev TE viser til, har dagen det ble sendt, også et brev fra den avsluttede saken. TE kan bare rette datoen for et dokument. | `datoeneKanStemme`, `byttetKanStemme`, `Kjerne.andreBrev` | P10, P11, P17, V12, funn 9 |
| 17 a | **Et varsel er ikke sendt en senere dag enn kravet eller påberopelsen som bygger på det. Det gjelder hvert krav og hver påberopelse som har bygd på dokumentet,** også de tidligere og dem i den avsluttede saken, og enten datoen kommer i et nytt krav eller et kort brev. | `Kjerne.bygdPaa`, `Kjerne.kravdato`, `Kjerne.paaberoptDato` | P17, funn 10 |
| 18 | Et varsel avvises aldri fordi det er eldre enn pålegget eller dagen TE ble klar over forholdet. | `datoeneKanStemme` har ingen slik kontroll | P17, S46 A |

### Svaret

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 19 | Svaret gjelder hele kravet som står, med ett ledd for hver kravpost. Et nytt svar erstatter hele det forrige. | `Svar`, `Spor.etterBh` | P12, S30 B |
| 20 | Hvert ledd går gjennom innsigelsene i rekkefølge, med ett tall for hver: det BH godkjenner hvis den fører fram og de foran ikke gjør det, uansett de neste. Til slutt står det de godkjenner hvis ingen fører fram. | `Tilfeller`, `Tilfeller.naar` | P15, S45 A, S51 A |
| 20 a | Rekkefølgen er 34.1.2, 34.1.3, oppgjørsformen og 34.3.3 for vederlaget, og 33.4, 33.6.2, hindringen og 33.6.1 for fristen. | `Innsigelse.plass` | P15, S52 A, VS-U88 punkt 16, OV-U115 punkt 23 |
| 21 | En innsigelse er at varselet kom for sent eller mangler, for eksempel fordi det gjelder noe annet. Løsningen skiller dem ikke. Har varselet feil form, gjør BH en vanlig innsigelse og skriver formfeilen i begrunnelsen. | `Innsigelse.forSent` | P14, S43 |
| 21 a | BH kan gjøre innsigelse mot noen av varslene kravposten bygger på. Tallet er da summen av delene, og BH kan oppgi delen for hvert varsel. Delen for et varsel innsigelsen rammer, er 0. Delene er for varsler etter den samme bestemmelsen, og til sammen aldri mer enn kravet. For justerte enhetspriser sier de hvilke av varslene begrensningen gjelder. | `Innsigelse.forSent`, `bare`, `Oppgjoer.deler`, `delerKanStemme` | P15, VS-U148, V17, V23 |
| 22 | At fremdriften ikke ble hindret, er en innsigelse i svaret om fristen, med ett standpunkt for hele kravet. | `Innsigelse.ikkeHindret`, `svaretKanSendes` | VS-U88 punkt 16 og 17 |
| 23 | Det første tallet i svaret er det som gjelder når alle innsigelsene fører fram. | `Tilfeller.foerst` | P12, OV-U32 |
| 24 | Fører en innsigelse etter 33.4, 33.6.2 eller 34.1.2 fram mot alle varslene kravposten bygger på, eller ble fremdriften ikke hindret, er tallet 0. | `Innsigelse.tap` | P15, T2, T4, T5 |
| 25 | Fører en innsigelse etter 33.6.1, 34.1.3 eller 34.3.3 fram, er kravposten begrenset. Den etter 34.1.3 gjelder bare den særskilte, og den etter 34.3.3 bare justerte enhetspriser. | `innsigelsenPasser` | T3, T6, T7, OV-U115 punkt 23 |
| 25 a | At varselet etter 34.4 kom for sent, er en merknad til kravposten med regningsarbeid. Den har ikke noe eget tall, og den hindrer ikke sammenfall. BH kan siden svare bare på varselet. | `Ledd.merknad`, `Ledd.godkjenner` | P12, P15, T8 |
| 25 b | Har kravposten ikke et beløp, godkjenner BH oppgjørsformen eller avslår den. De oppgir aldri et beløp, heller ikke for justerte enhetspriser eller når varselet kom for sent. | `leddetKanSendes`, `formenHarIkkeBeloep` | S56 a B (VS-U148), OV-U115 punkt 19 |
| 25 c | BH kan gjøre innsigelse for noen av kravpostene og ikke for andre, også når de bygger på det samme varselet. | `Svar` | P15, S8 A |
| 25 d | Fører innsigelsen etter 34.3.3 fram, justeres enhetsprisene bare slik BH måtte forstå. Fører den etter 34.1.3 fram, gjelder oppgjørsformen ikke de påløpte utgiftene. Svaret er da den samme oppgjørsformen med begrensningen. BH kan ikke avslå formen av den grunn, og ikke begrense den uten en innsigelse. | `Oppgjoer.begrenset`, `Oppgjoer.begrens`, `begrensningenSies` | S56 a B, OV-U115 punkt 23 |
| 25 e | Mener BH at en annen oppgjørsform enn justerte enhetspriser gjelder, er det svaret. For det tilfellet at TEs form gjelder, kan de også si at varselet etter 34.3.3 kom for sent. | `Innsigelse.annenForm` | OV-U115 punkt 23, V18 |
| 25 f | BH kan be om et spesifisert tilbud for en kravpost med en oppgjørsform de ikke godtar. De kan da ikke godta formen i det samme svaret, heller ikke begrenset eller for det tilfellet at den gjelder. De kan fortsatt mene at en annen form gjelder, og si at varselet etter 34.3.3 kom for sent, men avslår TEs form. Da er det ikke sammenfall om den kravposten, heller ikke når TE godtar svaret, men om de andre. TE gir tilbudet i en ny versjon. | `Ledd.berOmTilbud`, `Ledd.godtarFormen`, `Ledd.sammenfall`, `Ledd.kanSendes` | OV-U115 punkt 5a, KA-U71 |
| 26 | Intet tall er bedre for TE enn det neste, eller enn kravet. | `ikkeMer`, `tallKanStemme` | P15, KA-U88 punkt 3, V7 |
| 27 | Innsigelsen etter 34.1.2 kan ikke gjøres når saken gjelder en endring. | `innsigelsenPasser` | T5, OV-U89 punkt 13 |
| 28 | **Løsningen hindrer aldri BH i å si at dagene kom for sent etter 33.6.1,** heller ikke mot dager TE har gitt som svar på forespørselen. | `innsigelsenPasser` | 67 B |
| 28 a | Bygger en frist på et varsel BH har spurt om, viser løsningen når de spurte, når TE svarte og med hvor mange dager. Dagene er alle dagene for fristen, for TE fordeler dem ikke. Ingen regel leser opplysningen. | `Kjerne.opplysningen` | 67 B |
| 28 b | Innsigelsen etter 33.6.2 sier hvilken forespørsel den gjelder. **Gjelder den bare noen av varslene fristen bygger på, sier BH hvor mange dager de godkjenner for hvert varsel etter 33.4, i tallet når den fører fram, og i alle tallene etter det.** For varselet BH spurte om, er tallet da 0. For hvert av de andre er det minst det som står i det neste tallet. BH trenger ikke fordele når tallet er 0. | `Innsigelse.rammer`, `delerStaar`, `fordelingenSies` | 68 A, 58, T4 |
| 28 c | Bytter TE varselet etter at BH har spurt, kan BH fortsatt gjøre innsigelsen etter 33.6.2 mot den fristen, enten byttet kom i et kort brev eller i et nytt krav. | `Kjerne.kanMangle`, `Forespoersel.byttet` | V24, NY-3 |
| 28 d | Har TE aldri sagt at fristen bygger på varselet BH spurte om, kan BH ikke gjøre innsigelsen etter 33.6.2 mot den, heller ikke når forespørselen ikke er besvart. Mener BH at dagene er for det de spurte om, sier de at varselet TE viser til, mangler. | `Kjerne.kanMangle` | VS-U149, [arbeidsvalg](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075894632), funn 8 |
| 29 | En forespørsel gjelder ett varsel etter 33.4, og en sak kan ha flere, med hver sin grunn. BH kan spørre én gang om hvert, i et brev, og ikke når TE har krevd dager som bygger på det, heller ikke i den avsluttede saken. Varselet kan stå bare i et dokument. Et nytt hinder krever ikke et nytt varsel (16 B). | `kanSpoerres`, `Forespoersel` | 58, VS-U151, arbeidsvalg 2, P10 |
| 29 b | TE svarer med et krav som bygger på varselet, eller med en begrunnelse som sier hvilken forespørsel den gjelder. Bare det første er svaret. Et krav som bygger på et annet varsel, er ikke et svar. | `Forespoersel.etterTe`, `kanBegrunnes` | 58, VS-U88 punkt 7, «V4 og V3» |

### Forholdet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 30 | BH godkjenner, avslår eller frafaller, med ett svar for hele saken. Kom varselet etter 32.2 for sent, er det første svaret avslag. | `Standpunkt`, `svaretOmForholdetKanSendes` | T1, S31 B, KA-U88 punkt 12 |
| 31 | Frafallet står alene i svaret, og bare når pålegget er BHs eget. | samme | GR-U41 punkt 1 og 2 |
| 32 | Forholdet er avklart når det er godkjent uten innsigelse, eller frafalt. | `Forhold.avklart` | KA-U88 punkt 12 |
| 33 | En ny påberopelse er ubesvart. Er det siste svaret et frafall, er forholdet likevel avklart til BH svarer på nytt. Har BH godkjent forholdet etter frafallet, er en ny påberopelse ikke avklart. | `Forhold.avklart`, `Forhold.etterTe` | GR-U41 punkt 3 og 4, P12, arbeidsvalg S1 |
| 34 | TE kan godta det siste avslaget, også etter en ny påberopelse. Etter en ny påberopelse gjelder det ikke et svar med innsigelsen etter 32.2 der BH ellers godkjente forholdet. | `forholdetKanSendes` | P12, KA-U92, S40 A |
| 35 | Godtar TE avslaget, også når det bygger på innsigelsen etter 32.2, eller trekker de påberopelsen, faller kravene bort. | `fallerBort` | P12, T1, 59 B |
| 36 | Så lenge saken er åpen, kan BH svare på forholdet på nytt, og TE kan påberope det på nytt. Er avslaget godtatt eller påberopelsen trukket, er saken stengt (44), og BH kan ikke svare på nytt. | `Forhold.etterBh`, `erStengt` | 59 B |
| 37 | TE kan trekke påberopelsen også når BH har godkjent forholdet, og når de har godtatt innsigelsen etter 32.2 i en sak som er åpen (45 a). Er saken stengt, kan de ikke det. | `forholdetKanSendes` | P19, S49 B, 59 B |
| 37 b | En ny versjon av påberopelsen endrer ikke dagen pålegget ble mottatt. TE korrigerer den i et eget brev som ikke sier noe annet, også når saken er stengt, og svaret står. | `OmForholdet.korrigererDatoen`, `Innhold.korrigererForSeg` | P17, MM-U59 punkt 10 |
| 37 a | Et annet forhold går i en ny sak. Alle påberopelsene i saken har den samme grunnen. | `forholdetKanSendes` | S31 B, VS-U45 |

### Utfallet

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 38 | TE godtar hele det siste svaret på kravet som står, med innsigelsene. Da gjelder det første tallet. TE har da gitt opp resten av kravet. | `Handling.godtar`, `Spor.sammenfall` | P12, S30 B, S39 A |
| 39 | Godkjenner BH hver kravpost som krevd og uten innsigelse, er det sammenfall med en gang, også når de med det frafaller en innsigelse. Det gjelder ikke når TE har godtatt et annet svar på det samme kravet før. Vilkår i begrunnelsen leses ikke. | `Spor.fulltSamsvar` | P12, KA-U88 punkt 11, OV-U115 punkt 25, KA-U87 punkt 3–5 |
| 40 | Et nytt svar må ellers godtas på nytt, også når det er likt. BH kan svare på nytt etter godtakelsen, og da er det ikke lenger sammenfall. | `Spor.etterBh`, `Spor.harGodtatt` | P12, S21 B, 24-10c, 24-11 |
| 41 | Sammenfallet er betinget til forholdet er avklart. Frafaller BH pålegget, står beløpene til de svarer på nytt. | `Kjerne.avklart` | P19, KA-U88 punkt 12, S48 A |
| 42 | Summen er kronene det er sammenfall om, når forholdet er avklart. En kravpost uten beløp er ikke med. | `summen` | OV-U115 punkt 25 |
| 43 | Bare en endringsordre endrer fristen. BH kan gi de dagene de vil, uansett svaret, og hver frist står høyst én gang. | `fristen`, `Ordre` | P7, S30, 24-13 |
| 43 a | En endringsordre fra løsningen sier at BH er enig i forholdet. En på papir endrer ikke svaret på forholdet. | `medOrdre` | EO-U49 punkt 15, 19 og 54, P7 |
| 44 | **Endringsordren, trekket av påberopelsen og det godtatte avslaget stenger saken på samme måte.** En stengt sak tar bare imot dokumenter og rettinger av datoer, og de endrer ikke utfallet. En endringsordre kan ikke gis i den. | `erStengt`, `Innhold.retterBareDatoer`, `ordrenKanGis` | 59 B, OV-U150 punkt 7 |
| 45 | Saken er avsluttet når TE har trukket påberopelsen eller godtatt avslaget. Trekkes bare et krav, er saken åpen. | `avsluttet` | 59 B |
| 45 a | Har TE godtatt innsigelsen etter 32.2, og har BH godkjent forholdet for det tilfellet at den ikke fører fram, er saken fortsatt åpen. En endringsordre eller et trekk lukker den. | `Forhold.aapent` | HF-U35 punkt 10, 59 B, V20 |

### Den nye saken

| Nr. | Regelen | Definisjon | Kilde |
| --- | --- | --- | --- |
| 46 | Vil TE ta forholdet opp igjen, starter de en ny sak. Varslene fra den gamle kan brukes med datoene de har. Kravene, svarene på dem og svaret på forholdet følger ikke med. | `nySak`, `Sted.annenSak` | 59 B, P10 |
| 47 | Forespørselen etter 33.6.2 følger varselet BH spurte om, med svaret og dagene, eller med dagen BH spurte når den ikke er besvart. Det gjelder også når en endringsordre har stengt den gamle saken. BH kan ikke spørre på nytt om det varselet, men om et nytt. TE kan svare i den nye saken. | `Kjerne.arv` | 59 B, 63 A |
| 47 a | Viser ikke TE til varselet i den nye saken, kan BH ikke gjøre innsigelsen der. | `Kjerne.kanMangle` | 59 B, 28 d |
| 47 b | Dagen hvert brev ble sendt, og hvilke krav som bygde på et dokument, følger med for å kontrollere datoene. | `Arv.brevene`, `Arv.bygdPaa` | P10, P17 |

## Bevist

**Alle setningene om et helt forløp gjelder også en ny sak med det som følger varslene fra den gamle.** Setningene står i [`Bevis1.lean`](Bevis1.lean), [`Bevis2.lean`](Bevis2.lean) og [`Bevis3.lean`](Bevis3.lean).

| Nr. | Egenskapen slik den er bevist | Setning |
| --- | --- | --- |
| H1 | Utfallet er det samme uten dokumentene, og uansett når og i hvilken rekkefølge de legges til. En endringsordre på papir gir den samme fristen som en med de samme dagene fra løsningen, men endrer ikke forholdet, kravene eller svarene. *At et dokument ikke virker, følger av definisjonen* | `H1`, `H1_rekkefoelgen`, `H1_papir`, `papirordren_er_ikke_svar` |
| H2 | Er brevene som er tatt imot, like fra og med et brev som krever, trekker eller lar kravet falle bort, er utfallet for vederlaget eller fristen det samme, uansett hva som er sagt før. Forutsetningen er at forholdet er avklart i begge sakene eller ingen av dem. Historien kan avgjøre hvilke brev som avvises | `H2` |
| H3 | Et nytt krav er ubesvart, også når det er uendret, og er det så lenge BH ikke sender et svar på det | `H3`, `H3_til_svar` |
| H4 | Det et brev sier om fristen, endrer ikke utfallet for vederlaget, og omvendt. Svaret på forholdet avgjør bare om sammenfallet er betinget. Det gjelder virkningen: Er én del av brevet ugyldig, avvises hele | `H4_te`, `H4_bh`, `H4_uendret`, `H4_forholdet` |
| H5 | Et brev fra BH endrer aldri kravet og gjør det aldri godtatt. Et brev fra TE lar svaret stå, eller det er borte fordi kravet er nytt, trukket eller falt bort. Sendte brev blir stående | `H5_byggherren`, `H5_totalentreprenoeren`, `H5_brevene` |
| H6 | Er noe avklart, er forholdet avklart, og det finnes et brev med kravet, et senere brev med svaret og et enda senere brev med godtakelsen, eller så godkjente BH alt som krevd. Tallene er dem som gjelder når alle innsigelsene fører fram, og en kravpost BH ber om tilbud for, er ikke med | `H6` |
| H7 | Fra enhver sak som ikke er stengt, også en ny, gir to gyldige brev, ett fra hver, sammenfall om akkurat de beløpene og dagene partene vil, når beløpene er over 0 kr og brevet ikke er eldre enn dagen TE har oppgitt for pålegget. Ett fra BH er nok når de godkjenner kravet som står, og TE ikke har godtatt et annet svar på det. Ett er ikke nok når kravet er ubesvart og de vil noe annet enn det. Fristen endres først av endringsordren. *Smalere enn før 59 B:* Fra en trukket sak, eller der avslaget er godtatt, må TE starte en ny. Antallet brev er det samme | `H7`, `H7_byggherren`, `H7_ett_brev_er_ikke_nok` |
| H8 | Fører flere innsigelser fram, får TE ikke mer, og aldri mer enn kravet. Fører en som gir tap, fram, er tallet 0. Det er aldri sammenfall om mer enn kravet. En oppgjørsform uten beløp er ikke sammenlignet | `H8`, `H8_tall`, `H8_sammenfallet`, `svaret_i_rekkefoelge` |
| H9 | En kravpost som ikke står, kommer ikke tilbake uten at TE krever den i et brev. En kravpost forsvinner ikke fra en ny versjon uten at TE sier at den trekkes | `H9`, `kravposten_forsvinner_ikke` |
| H10 | Et kort brev om et annet varsel endrer ikke utfallet, verken for et krav, for påberopelsen eller for begge samtidig. Utfallet leser ikke varslene. Hvilke innsigelser BH kan gjøre i neste svar, kan være endret. Byttes ett varsel med flere, kommer alle med, uansett rekkefølgen | `H10`, `H10_forholdet`, `sammenfall_uten_varsler`, `alle_byttes` |
| H11 | Datokontrollen godtar et brev når ingen dato er senere enn brevet, og brevene det viser til i saken, er sendt den dagen, og ellers ikke. Etter ethvert forløp er varslene kravene og påberopelsen bygger på, ikke senere enn dem | `H11`, `H11_varselet_foer_kravet` |
| H12 | Hvert brev virker likt på kronene og dagene. Vi sammenligner seks ting: navnet og tallet for hver kravpost, *det første* tallet for hver kravpost i svaret, om svaret på kravposten har en innsigelse, om BH ber om tilbud for den, om svaret er godtatt, og om TE har godtatt et svar på det samme kravet før. Er de like for vederlaget og fristen, og sier brevet det samme om begge, målt på samme måte, er de seks like etterpå også. Da er det sammenfall om det samme. *Ikke bevist:* at de andre tallene i svaret, innsigelsene eller varslene er like, eller at det samme brevet er gyldig for begge. Reglene for når et brev er gyldig, er ulike | `H12` |
| 67 B | **BH kan alltid si at dagene kom for sent:** Står det et krav om fristforlengelse, og er saken ikke stengt, tas innsigelsen etter 33.6.1 imot mot hver frist, med de tallene BH vil opp til kravet, uansett hva som er sagt før. **Opplysningen er der:** Bygger en frist på varselet BH spurte om, viser løsningen forespørselen og det første svaret, uansett hva som har skjedd siden | `dagene_kan_alltid_ha_kommet_for_sent`, `opplysningen_vises`, `svaret_huskes`, `forespoerselen_varer` |
| 68 A | Gjelder innsigelsen etter 33.6.2 bare noen av varslene, har hvert varsel etter 33.4 sitt tall, eller tallet er 0, uansett hvilke innsigelser som fører fram. *Unntatt* når den etter 33.4 fører fram, for den er foran. At TE ikke fordeler dagene, følger av definisjonen | `hvert_varsel_har_sitt_tall` |
| 58 og funn 8 | **En innsigelse om én forespørsel tar aldri dagene som bygger på et annet varsel.** Avgjør den svaret, er tallet for varselet BH spurte om, 0, og for hvert av de andre minst det samme som når også hindringen og innsigelsen etter 33.6.1 fører fram. Delene er til sammen aldri mer enn kravet. **Den kan bare gjøres mot en frist TE har sagt bygger på varselet.** Har BH spurt, eller har TE krevd dager på varselet, avvises hver senere forespørsel om det, også i den nye saken. *Ikke bevist* når TE har byttet varselet i et nytt krav: Da er det ikke noe varsel i kravet å ramme, og BH kan sette hele fristen til 0 | `andre_dager_staar`, `delene_er_ikke_mer_enn_kravet`, `innsigelsen_gjelder_forespoerselen`, `en_for_hvert_varsel`, `en_for_hvert_varsel_i_den_nye`, `kravet_er_besvart` |
| V24 | Har TE sagt at en frist bygger på varselet BH spurte om, kan BH gjøre innsigelsen etter 33.6.2 mot den fristen gjennom resten av forløpet, uansett hva TE bytter til | `innsigelsen_varer`, `gjelder_etter_byttet` |
| 59 B | **En stengt sak er endelig:** Uansett hva som skjer etter en endringsordre, et trekk eller et godtatt avslag, er saken stengt og utfallet det samme | `stengt_er_endelig` |
| 59 B, den nye saken | **TE slipper ikke følgen av ikke å ha svart:** Bygger en frist på varselet BH spurte om i den gamle saken, kan BH alltid gjøre innsigelsen etter 33.6.2. **TE kan svare i den nye saken:** Kravet er svaret, med dagen det ble sendt, og dagen BH spurte er den samme | `forespoerselen_foelger`, `foelgen_foelger`, `kan_svare_i_den_nye`, `kravene_foelger_ikke` |
| Datoene, funn 9 og 10 | **Et dokument kan aldri dateres etter et krav eller en påberopelse som har bygd på det,** uansett hva som har skjedd siden, og heller ikke i den nye saken. **Et brev fra den avsluttede saken har alltid dagen det ble sendt.** Bare datoen for et dokument kan rettes, og det kan TE også når kravet er trukket eller saken stengt | `dokumentet_foer_hvert_krav`, `dokumentet_foer_hvert_krav_i_den_nye`, `kravet_bygde_paa`, `paaberopelsen_bygde_paa`, `bygd_paa_varer`, `brevet_har_sendedatoen`, `bare_dokumentet_rettes`, `datoen_kan_rettes` |
| 24-11 | Et krav TE har gitt opp ved å godta et svar, kommer ikke tilbake fordi BH svarer på nytt | `oppgitt_krav_kommer_ikke_tilbake` |
| 56 a B | Har kravposten ikke et beløp, er tallet i svaret aldri over 0, uansett hvilke innsigelser som fører fram. Innsigelsen etter 34.1.3 eller 34.3.3 gir den samme oppgjørsformen med begrensningen | `aldri_et_beloep`, `innsigelsen_begrenser` |
| HF-U35 | En godtatt innsigelse etter 32.2 fjerner kravene, men lukker ikke saken når BH har godkjent forholdet ellers. TE kan trekke påberopelsen så lenge saken ikke er stengt | `godtatt_innsigelse_lukker_ikke`, `paaberopelsen_kan_trekkes` |
| Tilbud og 34.4 | Ber BH om tilbud, er det ikke sammenfall om kravposten, heller ikke når TE godtar svaret, og BH godtar ikke samtidig oppgjørsformen i noe tilfelle. Merknaden etter 34.4 endrer aldri sammenfallet | `tilbud_gir_ikke_sammenfall`, `tilbud_uten_godtakelse`, `merknaden_hindrer_ikke` |
| Forholdet | Et nytt svar erstatter frafallet. Etter en ny versjon kan bare et helt avslag fra før godtas. En ny versjon endrer ikke datoen. Et brev som korrigerer den, sier ikke noe annet og endrer ikke utfallet. | `nytt_svar_erstatter_frafallet`, `bare_avslaget_fra_foer`, `datoen_endres_ikke`, `korrigeringen_endrer_ikke` |
| Resten | Endringsordren gis uansett svaret, bare den endrer fristen, krav står bare når forholdet står, og når BH kan svare bare på et varsel | [`Bevis3.lean`](Bevis3.lean) |

### Det saken må huske (H2)

For vederlaget og fristen er det nok med det siste kravet, det siste svaret på det, godtakelsen og om TE har godtatt et tidligere svar på det samme kravet. Prøvene i [`Proever.lean`](Proever.lean) viser at hvert av disse trengs i tillegg:

| Hva | Hvorfor |
| --- | --- |
| Det siste svaret på forholdet, også på en tidligere påberopelse | **Det eneste som virker rett inn på summen:** Et frafall står når TE påberoper forholdet på nytt. TE kan også godta det siste avslaget (P12) |
| For hver forespørsel etter 33.6.2: varselet, dagen, svaret med dagene for hver frist, og varslene TE har byttet det til | Avgjør om BH kan gjøre innsigelsen etter 33.6.2, og er det løsningen viser (67 B) |
| Varslene TE har sagt at hver kravpost og hver frist bygger på, med datoen slik den er rettet | Avgjør om BH fortsatt kan gjøre innsigelsen etter et bytte (V24), og hvilke datoer TE kan rette (P11) |
| Varslene hvert krav og hver påberopelse har bygd på, med dagen de ble sendt | Avgjør hvilken dato et dokument kan ha (P17), og om BH kan spørre (58) |
| Dagen det siste kravet og den siste påberopelsen ble sendt | Et varsel TE bytter til, kan ikke være senere (P17) |
| Hvilke brev TE har sendt, også i den avsluttede saken | TE kan bare vise til brev som finnes, med dagen de ble sendt |
| Varslene i saken, og hvilke BH har hatt en innsigelse mot | Avgjør om BH kan svare bare på varselet (P16) |
| At saken er begynt | En trukket sak er avsluttet, og en ny er ikke begynt |

## Kjørt

- **Eksemplene** i spørsmålene og svarene står i [`Eksempler.lean`](Eksempler.lean). Alle er som kilden sier.
- **De ti funnene fra Codex**, 67 B, 63 A og V24 står i [`Funnene.lean`](Funnene.lean), med de samme datoene som i funnene.
- **Alle korte forløp** ([`oversikt.md`](resultater/oversikt.md)): sju sett med inntil fire hendelser etter starten. Ett sett er dager krevd før forespørselen, og ett er den nye saken etter 59 B, med en forespørsel som er besvart og en som ikke er det. Samlet står antallet i oversikten.
- **2 000 lange, tilfeldige forløp** med 40 hendelser. Er saken avsluttet, fortsetter forløpet som regel i en ny sak. Hver hendelse trekkes ut fra saken slik den er ([`Tilfeldig.lean`](Tilfeldig.lean)), og om lag fire av ti avvises.
- Ingen forløp bryter kontrollene, som leser utfallet, og om saken er avsluttet, av brevene på nytt uten å bruke bevisene.
- **Én regel av om gangen** ([`Proever.lean`](Proever.lean)): 56 regler. For hver faller minst én egenskap, som står i kommentaren. At et nytt svar erstatter frafallet, er ikke en regel som kan slås av: Modellen husker ikke lenger frafallet for seg.

## Forløpene til CI

[`forloepene.jsonl.gz`](resultater/forloepene.jsonl.gz) er de ferdige forløpene CI kjører, uten at Lean må hentes: funnene, alle korte med inntil tre hendelser og 100 lange, 26 150 hendelser i alt. [`funnene.jsonl`](resultater/funnene.jsonl) er funnene for seg, så de kan leses. `./forloep.sh <mappe>` skriver flere og lengre, én fil for hvert sett. Tallene etter mappa velger lengden på de korte, antallet tilfeldige og det første frøet. Det samme frøet gir de samme forløpene.

Prøven i målbildet kjører dem med `node mot-modellen.ts <fil>` i [`proeven/`](../../maalbilde-kjernen-2026-12/proeven/). 25.12 var alle de ferdige like, og også 334 951 hendelser fra korte med inntil fire hendelser og 2 000 lange. Tretten feil lagt inn i prøven, én for hver ny eller endret regel, ble alle fanget.

**Hver linje er én hendelse**, som JSON:

| Felt | Innhold |
| --- | --- |
| `arv` | På linjene i en ny sak der `etter` er `null`, og ikke når ingenting følger med: `forespoersler`, med svarene og varslene TE har byttet det BH spurte om til (`byttet`), `bygdPaa`: varslene kravene og påberopelsene bygde på, med dagen de ble sendt, og `brevene` med dagen de ble sendt |
| `sett`, `nr` | Settet, og nummeret på linja i fila. Et tilfeldig forløp er et eget sett, `tilfeldig-<frø>` |
| `etter` | Nummeret på linja med hendelsen før, i den samme fila, eller `null` for den første. Den er alltid tatt imot. De korte forløpene er et tre, så en sak kan bygges videre fra en linje uten å kjøres på nytt |
| `hendelse` | `brev`, `dokument` (samme innhold som et brev) eller `ordre` (`paaPapir` og `fristen` med dagene) |
| `avvist` | `true` når løsningen skal avvise hendelsen. Saken er da som etter `etter` |
| `utfall` | Bare når hendelsen er tatt imot. Det kjernen skal gi: `krav`, `svar`, `godtatt`, `sammenfall` og `avklart` (sammenfall når forholdet er avklart) for `vederlaget` og `fristen`, og `summen`, `forlengelsen` fra endringsordren, `forespurt` (det løsningen viser for hver frist etter 67 B), `forholdetStaar`, `forholdetAvklart`, `avsluttet` og `stengt`. En kravpost BH ber om tilbud for, er ikke med i `sammenfall` og `avklart` |

- **Brev fra TE:** `forholdet` er `trekker`, `godtarAvslaget`, `{"paaberoper": …}`, `{"viserTil": …}` eller `{"korrigererDatoen": …}`. `vederlaget` og `fristen` er `trekker`, `godtar`, `{"krever": …, "trekkerKravposter": …}` eller `{"viserTil": …}`. I `viserTil` er `foer` varselet slik det var, og `naa` slik det er. `varsler` er varslene i brevet, og `begrunner` er varslene etter 33.4 BH har spurt om, der TE svarer uten dager.
- **Brev fra BH:** Et svar har én liste med ett element for hver kravpost, i samme rekkefølge som i kravet: `{"hvis": [{"innsigelse": …, "svar": …}], "ellers": …, "berOmTilbud": false, "merknad344": null}`. Merknaden er lista over varslene den gjelder, og en tom liste er alle. `bareMot` er varslene innsigelsen gjelder, når det ikke er alle. For 33.6.2 er det varslene BH spurte om, og det er alltid med. `omVarsler` er svar bare på varsler, og `spoer` er varselet etter 33.4 forespørselen etter 33.6.2 gjelder.
- **Begge** har `foerstGitt`: stedet og datoen der et standpunkt først ble gitt.
- **`null`** betyr at brevet ikke sier noe om det. **Beløp og dager** er tall, og en kravpost uten beløp har navnet på oppgjørsformen. Er den begrenset, er svaret `{"begrenset": "regning", "etter": ["p34_1_3"]}`, med bestemmelsene. Er den delt, er svaret `{"deler": [{"varsel": …, "tall": 8}]}`. **Datoer** er nummeret på dagen, og beløpene er små tall uten enhet.
- **Navnene** er modellens. Modellen sier ikke hvorfor en hendelse avvises.

### Det som må til for å kjøre dem i kjernen

Kjernen er lest på `d981b8d` og ikke endret. Fire deler mangler:

1. **Et program som gjør en hendelse om til en kommando,** i `kjerne/tester/`, etter mønsteret i `kommandoFor` i `klient.ts`. Det går gjennom treet med `etter`, bygger journalen til en linje én gang og prøver hver hendelse mot den. Dagene blir datoer, og navnene blir ID-er for kravposter og frister.
2. **Kommandoer kjernen ikke har:** varslene hver kravpost, frist og påberopelse bygger på, det korte brevet, innsigelsen for noen av kravpostene, flere utsagn i ett brev fra TE, og endringsordren på papir. Til de finnes, kan bare forløp uten dem kjøres.
3. **Felt kjernen må eksportere:** ett objekt per sak, regnet av `Utledning`, i det samme formatet som `utfall`:

| Felt i `utfall` | I kjernen i dag |
| --- | --- |
| `krav` og `svar` | `spor.<spor>.gjeldendeKrav` og `gjeldendeSvar`. Svaret må ha alle tallene for hver kravpost, `berOmTilbud` og `merknad344` |
| `godtatt` | `enighet.aksept` er ikke `null`. `enighet` alene er også fullt samsvar |
| `sammenfall` | `enighet`, med det første tallet for hver kravpost. Må utelate kravposten BH ber om tilbud for |
| `avklart` | `enighet` når den har virkning (`enighetensVirkning`) |
| `forholdetAvklart` | `forholdAvklart` |
| `forholdetStaar`, `avsluttet` | Finnes som regler i `bortfallet.ts` og `kanInngaaIEo`, ikke som felt |
| `summen` | Må regnes av `avklart` |
| `forlengelsen`, `stengt` | Dagene i den sendte endringsordren, og `inngaarIEndringsordre` |

4. **Det som sammenlignes:** at hendelsen tas imot eller avvises, og hvert felt i `utfall` når den er tatt imot. Koden for avvisningen, teksten i brevet, datoene og varslene sammenlignes ikke. Et kjent avvik føres med nummeret fra kartleggingen, så testen feiler både når et nytt avvik kommer til og når et kjent er rettet.

**Ulikt uten at noen tar feil:** Kjernen avviser enkelte brukerfeil modellen tar imot, og omvendt, for eksempel manglende begrunnelse. De må listes før testen kan være streng på avvisningene.

## Valgene kildene ikke avgjør

V1–V4, V6, V8, V9 og V13 er avgjort av den godkjente teksten slik modellen har dem (P11, P19, P16, P9, P15, «Design», P7 og P12). V10, V19 og V21 er falt eller nesten falt med 59 B og 56 a. V11 er avgjort av 58, V22 av KA-U71, V23 av 68 A og V24 av [orkestratoren](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073991215). **V5, V25, V28 og V29 er falt med 67 B.** V27 er avgjort av orkestratoren som [arbeidsvalg](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074749320), og ikke av oppdragsgiver.

| Nr. | Valget i modellen | Det andre alternativet |
| --- | --- | --- |
| V7 | Krever TE et beløp, og mener BH at en oppgjørsform uten beløp gjelder, kan de to ikke sammenlignes, og kontrollen av tallene hopper over dem. *Prøvd på nytt etter 56 a:* For kravposter uten beløp trengs den ikke lenger, for der følger begrensningen av innsigelsen | BH må oppgi et beløp |
| V12 | Kontrollen av at ingen dato er senere enn brevet, gjelder alle datoer | Bare dem P17 nevner |
| V14 | Oppgir et nytt krav en annen dato for det samme dokumentet, tas det imot når datoen ikke er senere enn noe krav som har bygd på det. Datoen i det gamle kravet står. P17 sier at datoen bare endres i et kort brev | Et nytt krav må ha den samme datoen |
| V15 | TE må alltid si hvilket varsel etter 33.6.1 dagene bygger på. Et krav bygger alltid på svaret på forespørselen, så TE trenger ikke vise til det etter 33.6.2 | TE viser til begge når BH har spurt |
| V16 | Har BH hatt en innsigelse mot varselet i et brev, kan de siden svare bare på varselet, også etter at den er frafalt | Bare når den sist ikke var frafalt |
| V17 | Mener BH at noen av varslene kom for sent etter en annen bestemmelse enn 33.6.2, kan de oppgi ett tall eller delene | De må alltid oppgi delene |
| V18 | At en annen oppgjørsform gjelder, er et eget tilfelle bare for justerte enhetspriser. For andre kravposter er den formen BH mener, det siste i svaret. *Prøvd på nytt etter 56 a:* Tilfellet trengs fortsatt, for BH kan si at varselet etter 34.3.3 kom for sent for det tilfellet at TEs form gjelder (OV-U115 punkt 23) | Et eget tilfelle for alle |
| V20 | **Arbeidsvalg, ikke en regel fra teksten:** Er saken åpen etter en godtatt innsigelse etter 32.2, sender TE et nytt krav først når de har påberopt forholdet på nytt, eller BH har svart på nytt. Forskjellen er ett brev, og BH kan gjøre de samme innsigelsene uansett | TE kan sende et nytt krav med en gang |
| V26 | BH spør om ett varsel i hvert brev. Vil de spørre om to, sender de to brev | Flere i samme brev |
| V27 | **Avgjort: A.** BH har ett tall for hver innsigelse, og intet tall er bedre for TE enn det neste. Rammer den første bare noen av dagene, og den neste alle, må det første tallet være 0. BH forklarer kombinasjonen i begrunnelsen. *Eksempel:* 6 dager for stein og 8 for vinterarbeid. BH sier at svaret om stein kom for sent, og at fremdriften ikke ble hindret. Mener de også det siste, er 0 det de godkjenner. Tallet når TE godtar svaret, er ikke berørt | Hvert varsel har sine egne innsigelser og tall |

## Regelen som ligner på vernet

**V24, byttet av varsel etter at BH har spurt, gir unntak på unntak.** 58 sier at innsigelsen bare gjelder dagene som bygger på varselet BH spurte om. Unntaket er at BH fortsatt kan gjøre den når TE har byttet varselet. Unntaket fra det er at bare varselet BH spurte om, rammes når fristen bygger på det igjen. Et kort brev og et nytt krav virker også ulikt. Kjørt i [`Funnene.lean`](Funnene.lean), med 6 dager for stein og 8 for vinterarbeid, der BH spurte om stein:

- **To like krav får ulike svar.** Krever TE bare de 8 for vinterarbeid, kan BH ikke gjøre innsigelsen. Krevde de først 14 for begge, kan BH ta alle de 8.
- **Et bytte flytter tapet.** TE bytter stein med flom i ett brev, og så vinterarbeid med stein i det neste. Innsigelsen tar da de 8 som het vinterarbeid, og de 6 BH spurte om, står.

V24 er et arbeidsvalg oppdragsgiver har fått vist og godkjent. Regelen er ikke endret. Etter funn 8 har BH en annen vei til det samme: å si at varselet TE viser til nå, mangler.

## Det modellen ikke dekker

**Punkter i teksten som ikke er i modellen,** fordi de ikke endrer utfallet. De må prøves i skjemaet, serveren og brevet:

- P2–P6 og P13: hvem som har lagt til et dokument, retting av det, lista over det som ikke er sendt, innleggene, og hva brevet skal si om hvor et standpunkt ble gitt.
- T4: at en begrunnelse uten dager ikke er et svar på forespørselen. Løsningen viser det uten noen følge (VS-U95).
- P14: grunnen til at varselet mangler, og formfeilen. P18: at et svar kom for sent.
- P17: dagen TE ble klar over utgiftene etter 34.1.3. Kjernen har den.
- T7: om enhetsprisene skal justeres, når BH svarer bare på varselet.

**Forutsetninger:**

- **Endringsordren er kontrollert før den sendes.** Kjernen stopper den når BH ikke har valgt noe for et krav (`KRAV_UTEN_VALG`, EO-U49 punkt 69). Kronene og samlepostene er tatt ut av modellen, for ingen regel leser dem.
- Brevnumrene er ulike, også på tvers av sakene, og brevene kommer i den rekkefølgen de er sendt. Serveren sikrer det.
- Løsningen kontrollerer ikke om et svar med flere oppgjørsformer henger sammen, eller om `foerstGitt` viser til et dokument som finnes.

**Ellers utenfor:** om reglene er rettslig riktige, **to saker som er åpne samtidig** (63 A gjelder også dem. Modellen har bare det som følger fra en stengt sak til den nye, så en forespørsel eller et krav som sendes i den andre saken etterpå, kommer ikke med), datoen for et brev fra en sak modellen ikke har, forsering (62 A), endringsordren på papir som bare gjelder avsluttede saker (64 A), fullmakten, en sak om en endringsordre etter 31.3, to brev som krysses, når et nytt varsel kan sendes (OV-U89 punkt 3 og 4), forholdet «endringsordre», 0 som nytt oppgjør (EO-U73) og kjernen. Forløpene er ikke kjørt i den.

## Resten av regelsettet

Ikke begynt. I dag er definisjonene om lag 1 040 linjer og bevisene 2 520. Anslagene er grove og gjelder nye og endrede linjer.

| Tema | Det modellen trenger | Definisjoner | Bevis |
| --- | --- | --- | --- |
| **Fradrag** (34.4) | Ingenting i KOE-saken (S53 a). Fradraget kommer i endringsordren, og kravet som bestrider det, er en ny sak (GFK-U37, GFK-U38, EO-U58). Det trenger flere saker, og kronene i endringsordren med fortegn | 50 | 50 |
| **BHs egne krav** (#2714) | `Spor` med partene byttet, egne varsler og tabell, og hva som skjer når de motregnes. H1–H6 og H9 kan gjenbrukes når brevet får en part | 200 | 400 |
| **Flere saker** (33.5, endringsordre for flere saker, ny sak etter uenighet) | Et lag over `Sak` med en liste av saker, og kontroll av varsler fra andre saker. Egenskapene for én sak gjelder uendret | 200 | 300 |
| **Forsering** (33.8) | En egen sakstype som viser til BHs avslag på fristen i en annen sak, med varsel om kostnaden og et vederlagskrav. Den hindrer ikke TE i å trekke påberopelsen (S53 b). Trenger flere saker først | 250 | 400 |

Rekkefølgen bør være flere saker med fradraget, så BHs egne krav og forsering.
