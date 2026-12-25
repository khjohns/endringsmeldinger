# Modellen med hele brev, i Lean

25.12.2026, del A i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498). Metodeprøve, ikke vedtak. Fasiten er svarene ordrett, så [svarregisteret](https://github.com/khjohns/endringsmeldinger/blob/633c43e/docs/vedtaksregister/varslene-2026-12-25/svarregister.md) og så teksten i [VS-U146 og OV-U150](https://github.com/khjohns/endringsmeldinger/blob/633c43e/docs/plans/vedtak.md#samlevedtak-dokumentene-og-varslene). Setningene om justerte enhetspriser i punkt 15 er skrevet etter svaret på 56 a (VS-U148), og oppdragsgiver har ikke sett dem. Vedtakene gjelder der teksten ikke sier noe. TE er totalentreprenøren, BH er byggherren.

**Regelen:** Et krav, et svar og en godtakelse gjelder hele kravet om én ting: forholdet, vederlaget eller fristen. Det nyeste erstatter hele det forrige. Bare brev endrer utfallet.

- **Bevist** betyr at Lean har kontrollert beviset for alle forløp, uansett lengde.
- **Kjørt** betyr at utfallet er regnet ut for bestemte forløp og er som kilden sier.
- **Antatt** er valgene og avgrensningene nederst. Lean kontrollerer ikke at definisjonene er riktige. Codex kontrollerte `f6edfbd`, `0ab0101` og [`40e0833`](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8072758284), og funnene som holdt, er rettet. [Kartleggingen av kjernen](https://github.com/khjohns/endringsmeldinger/blob/claude/maalbilde-kjernen-3498/docs/vedlegg/maalbilde-kjernen-2026-12/kartleggingen.md) fant seks steder der modellen tok feil, og de er rettet etter [svarene på S1–S9](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073002137). Codex kontrollerte så [`91ae7fe`](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073314653), og korrigeringen av datoen og kravet om tilbud er rettet etter [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073333892). Den tredje gjaldt forespørselen etter 33.6.2. Den følger nå [svaret på 58](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8073696661) og [arbeidsvalgene til det](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8073747229). Så fulgte 59 B, 61 A og [arbeidsvalgene V23–V25](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073991215), etter [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074300465). Svarene på 59 og 61 [går foran](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074296313) vedtakene de endrer. Til slutt kom [60 A](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074372648), som endrer VS-U147, og [V27 og V28](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074749320). Rettingene etter `91ae7fe` er ikke kontrollert av andre.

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
| 7 b | Svarer kravet på en forespørsel, sier TE hvor mange av dagene som bygger på varselet BH spurte om, og bare da. Tallet er aldri høyere enn dagene for fristen. Hindringene kan overlappe, så det er ikke alltid det som er igjen når de andre er trukket fra. Bygger alle dagene på det varselet, er det alle. | `Kravpost.svarte`, `sierDagene`, `svarteStemmer` | 58, arbeidsvalg 1, V23 |
| 7 c | Viser et slikt krav til et varsel etter 33.6.1 fra før forespørselen, sier TE hvilket varsel etter 33.4 dagene i det bygde på, og bare da. Bygger fristen bare på ett, er det det. | `Kravpost.bygdePaa`, `sierGrunnen`, `grunnenStemmer` | 60 A |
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
| 14 | Et kort brev kan bytte varsel, eller rette datoen for et dokument, for et krav eller en påberopelse som står. Det sier hvilket varsel som byttes, og de andre står. Ett varsel kan byttes med flere. TE kan rette datoen for et varsel de har vist til før, også når kravet eller påberopelsen er trukket. Det gjelder likt for vederlaget, fristen og påberopelsen, og en stengt sak tar bare imot rettingen. Utfallet er uendret, og TE kan fortsatt godta svaret. | `bytt`, `Handling.viserTil`, `OmForholdet.viserTil`, `Kjerne.sagt` | P11, S57 A |
| 15 | Et varsel fra før påberopelsen ble trukket, kan brukes i den nye saken (46). | `Sted.annenSak` | P10, 59 B |
| 16 | BH kan svare bare på et varsel når ingen påberopelse og intet krav som står, bygger på det, og de har eller har hatt en innsigelse mot det i et brev. Det er det samme varselet når TE har rettet datoen. Etter 34.3.3 trengs ingen innsigelse. Et varsel etter 34.1.2 besvares ikke når saken gjelder en endring. BH kan heller ikke her gjøre innsigelse mot vernede dager. Svaret endrer ikke utfallet. | `varseletKanBesvares`, `byggerPaa`, `svaretErVernet`, `Kjerne.innsagt` | P16, T3–T5, T7, S47 B, VS-U109, VS-U110 |
| 17 | Ingen dato er senere enn brevet. Et brev TE viser til i saken, er sendt den dagen TE oppgir. | `datoeneKanStemme` | P17, V12 |
| 17 a | Et varsel er ikke sendt en senere dag enn kravet eller påberopelsen som bygger på det, heller ikke når det byttes. Rettes datoen etterpå, sammenligner modellen med dagen det siste kravet ble sendt. | `Kjerne.kravdato`, `Kjerne.paaberoptDato` | P17 |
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
| 28 | Dagene i svaret på forespørselen er vernet, bare for varselet forespørselen gjaldt, og for hver frist: BH kan ikke si at de kom for sent, i det kravet eller i et senere krav som viser til det. Krever TE flere dager, også på et annet varsel, kan BH gjøre innsigelsen for dem. Har BH spurt om flere varsler, er det summen, men aldri mer enn kravet. En innsigelse uten avgrensning registreres ikke mot svaret når alle dagene i det er vernet. | `vern`, `erVernet`, `motPosten`, `tallKanStemme` | T4 og T3, 58, V5 |
| 28 a | **Var det dagene som bygger på varselet BH spurte om, TE krevde før forespørselen, er de ikke vernet.** Krevde TE bare dager på et annet varsel, står vernet. *Eksempel:* 5 dager for vinterarbeid krevd på e-post 1.3, forespørsel om stein 10.3, og svar 15.3 med 6 for stein og 5 for vinterarbeid. De 6 er vernet, og BH kan si at de 5 kom for sent. Det gjelder for den fristen, også i senere krav som ikke nevner det, til TE retter datoen i et kort brev. Å bytte varselet eller trekke kravet er ikke en retting. | `Kjerne.sagt`, `Kjerne.gjaldt`, `Kjerne.sagtFoer`, `rettetI` | 60 A, S57 A, VS-U88 punkt 6, V14 |
| 28 b | Innsigelsen etter 33.6.2 sier hvilken forespørsel den gjelder. BH kan gjøre den mot en frist som bygger på varselet de spurte om, når TE har svart. **Er bare noen av dagene for det varselet, sier BH hvor mange som står for hvert av de andre.** Det er minst det de har sagt om det varselet i det neste tallet. Har de ikke delt det, faller det ikke med mer enn dagene TE har sagt bygger på varselet. | `Innsigelse.rammer`, `delerStaar` | T4, VS-U88 punkt 8 og 9, 58, V23 |
| 28 c | Bytter TE varselet etter at BH har spurt, kan BH fortsatt gjøre innsigelsen etter 33.6.2 mot den fristen, enten byttet kom i et kort brev eller i et nytt krav. Et kort brev endrer ikke vernet, heller ikke når TE bytter tilbake. Bytter TE et annet varsel til det BH spurte om, sier de at dagene de alt hadde krevd, bygger på det, og da er de ikke vernet. Sier et nytt krav at dagene bygger på et annet varsel, er de ikke vernet. | `Kjerne.kanMangle`, `Forespoersel.byttet` | V24, NY-3, NY-5 |
| 28 d | Har TE ikke svart på forespørselen med dager, kan BH si det mot enhver frist, uansett hvilket varsel TE sier at den bygger på. Partene avgjør om innsigelsen fører fram. | `Kjerne.kanMangle` | V24, NY-6 |
| 28 e | Det TE har sagt om hva dagene bygde på, står når et senere krav ikke sier det igjen. Bytter TE varselet i et kort brev, følger det med. | `Kjerne.bygde`, `grunnene`, `bygdeEtter` | 60 A, P11, V29 |
| 29 | En forespørsel gjelder ett varsel etter 33.4, og en sak kan ha flere, med hver sin grunn. BH kan spørre én gang om hvert, i et brev, og ikke når TE har krevd dager som bygger på det. Varselet kan stå bare i et dokument. Et nytt hinder krever ikke et nytt varsel (16 B). | `kanSpoerres`, `Forespoersel` | 58, arbeidsvalg 2, P10 |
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
| 47 | Forespørselen etter 33.6.2 følger varselet BH spurte om, med svaret, eller med dagen BH spurte når den ikke er besvart. BH kan ikke spørre på nytt om det varselet, men om et nytt. TE kan svare i den nye saken. | `Kjerne.arv` | 59 B |
| 47 a | Viser ikke TE til varselet i den nye saken, følger forespørselen ikke med. | `Forespoersel.arvet`, `Kjerne.kanMangle` | 59 B |
| 47 b | Har TE sagt at dagene ble krevd før forespørselen, og hvilket varsel de bygde på, gjelder det også i den nye saken, til de retter datoen. | `Arv.sagt`, `Arv.bygde` | V28, 60 A |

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
| Vernet | Svarer TE på forespørselen med et krav, husker saken dagene gjennom resten av forløpet. De er vernet for en frist når TE ikke har sagt at det var de dagene som ble krevd før. Har de sagt det, står det til de retter datoen, uansett hva som ellers skjer. Datoen kan rettes også når kravet er trukket eller falt bort. Krever TE flere dager, går tallet ikke under de vernede, eller under det BH ellers godkjenner når det er lavere, uansett hvilke andre innsigelser som fører fram. En innsigelse mot kravposten registreres aldri mot svaret når alle dagene i det er vernet | `vernet_oppstaar`, `svaret_sier_dagene`, `forespoerselen_varer`, `vernet_gjelder`, `uten_vern`, `kravet_huskes`, `opplysningen_staar`, `rettingen_virker`, `datoen_kan_rettes`, `vernet_registreres_ikke`, `vernet_sperrer`, `svaret_kan_ikke_rammes`, `vernet_foelger_dagene` |
| 60 A | **Vernet faller bare bort når det var dagene BH spurte om, som ble krevd før:** Svarer TE på forespørselen med en frist som bygger på flere varsler, og sier de at dagene krevd før bygde på andre varsler enn det BH spurte om, er alle dagene for det vernet. Et gyldig krav sier det alltid, og det TE har sagt, står gjennom resten av forløpet. *Forutsatt:* TE har ikke sagt noe annet før, og saken vet hva dagene i et varsel TE har vist til før, bygde på. Det siste er kontrollert i alle de korte og de lange forløpene, og ikke bevist | `andre_dager_fjerner_ikke_vernet`, `svaret_sier_grunnen`, `grunnen_huskes`, `grunnen_varer`, `nytt_i_kravet` |
| 58 og V23 | **En innsigelse om én forespørsel tar aldri dagene som bygger på et annet varsel.** Avgjør den svaret, uansett hvilke andre som fører fram, er dagene for varselet BH spurte om, 0, og for hvert av de andre står minst like mange som når også hindringen og innsigelsen etter 33.6.1 fører fram. Har BH ikke delt det tallet, faller det ikke med mer enn dagene TE har sagt bygger på varselet. Delene er til sammen aldri mer enn kravet. Har BH spurt, eller har TE krevd dager på varselet, avvises hver senere forespørsel om det | `andre_dager_staar`, `delene_er_ikke_mer_enn_kravet`, `innsigelsen_gjelder_forespoerselen`, `en_for_hvert_varsel`, `kravet_er_besvart` |
| V24 | **Har TE sagt at en frist bygger på varselet BH spurte om, kan BH gjøre innsigelsen etter 33.6.2 mot den fristen gjennom resten av forløpet,** uansett hva TE bytter til. Har TE ikke svart med dager, kan BH si det mot enhver frist. Et kort brev som bytter varsler etter 33.4, gir aldri færre vernede dager, *unntatt når TE bytter et annet varsel til det BH spurte om (60 A)* | `innsigelsen_varer`, `ubesvart_kan_sies`, `gjelder_etter_byttet`, `byttet_endrer_ikke_vernet`, `byttet_sier_ikke_noe_nytt` |
| 59 B | **En stengt sak er endelig:** Uansett hva som skjer etter en endringsordre, et trekk eller et godtatt avslag, er saken stengt og utfallet det samme | `stengt_er_endelig` |
| 59 B, den nye saken | **TE slipper ikke følgen av ikke å ha svart:** Bygger en frist på varselet BH spurte om i den gamle saken, kan BH alltid gjøre innsigelsen etter 33.6.2. **TE mister ikke vernet** når kravet bygger på det varselet og viser til svaret. **TE kan svare i den nye saken:** Kravet er svaret, med dagen det ble sendt, og dagen BH spurte er den samme | `forespoerselen_foelger`, `foelgen_foelger`, `vernet_foelger`, `kan_svare_i_den_nye`, `kravene_foelger_ikke` |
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
| For hver forespørsel etter 33.6.2: varselet, dagen, svaret med dagene for hver frist, varslene TE har byttet det til, og om den kom fra en annen sak | Avgjør hvilke innsigelser BH kan gjøre |
| Varslene TE har sagt at hver kravpost og hver frist bygger på, med datoen slik den er rettet | Avgjør om dagene er vernet, også når det siste kravet ikke nevner dem (S57 A), og hvilke datoer TE kan rette (P11) |
| For hver frist: hvilke varsler etter 33.4 dagene i hvert varsel etter 33.6.1 bygde på | Avgjør om det var dagene BH spurte om, som ble krevd før (60 A) |
| Dagen det siste kravet og den siste påberopelsen ble sendt | Et varsel TE bytter til, kan ikke være senere (P17) |
| Hvilke brev TE har sendt | TE kan bare vise til brev som finnes |
| Varslene i saken, og hvilke BH har hatt en innsigelse mot | Avgjør om BH kan svare bare på varselet (P16) |
| At saken er begynt | En trukket sak er avsluttet, og en ny er ikke begynt |

## Kjørt

- **Eksemplene** i spørsmålene, svarene og funnene står i [`Eksempler.lean`](Eksempler.lean). Alle er som kilden sier.
- **Alle korte forløp** ([`oversikt.md`](resultater/oversikt.md)): sju sett med inntil fire hendelser etter starten. Ett sett er dager krevd før forespørselen (60 A), og ett er den nye saken etter 59 B, med en forespørsel som er besvart og en som ikke er det. Samlet står antallet i oversikten.
- **200 lange, tilfeldige forløp** med 40 hendelser. Er saken avsluttet, fortsetter forløpet som regel i en ny sak. Hver hendelse trekkes ut fra saken slik den er ([`Tilfeldig.lean`](Tilfeldig.lean)), og om lag en tredel avvises.
- Ingen forløp bryter kontrollene, som leser utfallet, og om saken er avsluttet, av brevene på nytt uten å bruke bevisene.
- **Én regel av om gangen** ([`Proever.lean`](Proever.lean)): 59 regler. For hver faller minst én egenskap, som står i kommentaren. At et nytt svar erstatter frafallet, er ikke en regel som kan slås av: Modellen husker ikke lenger frafallet for seg.

## Forløpene til CI

`./forloep.sh <mappe>` skriver én fil for hvert sett på om lag 20 sekunder, til sammen over 100 MB. Et lite utvalg står i [`resultater/`](resultater/). Tallene etter mappa velger lengden på de korte, antallet tilfeldige og det første frøet. Det samme frøet gir de samme forløpene.

**Hver linje er én hendelse**, som JSON:

| Felt | Innhold |
| --- | --- |
| `arv` | På linjene i en ny sak der `etter` er `null`, og ikke når ingenting følger med: forespørslene som følger varslene, med svarene og varslene TE har byttet det BH spurte om til (`byttet`), og `krevdFoer`: varslene etter 33.6.1 for hver frist, med varslene etter 33.4 dagene `gjaldt` |
| `sett`, `nr` | Settet, og nummeret på linja i fila. Et tilfeldig forløp er et eget sett, `tilfeldig-<frø>` |
| `etter` | Nummeret på linja med hendelsen før, i den samme fila, eller `null` for den første. Den er alltid tatt imot. De korte forløpene er et tre, så en sak kan bygges videre fra en linje uten å kjøres på nytt |
| `hendelse` | `brev`, `dokument` (samme innhold som et brev) eller `ordre` (`paaPapir` og `fristen` med dagene) |
| `avvist` | `true` når løsningen skal avvise hendelsen. Saken er da som etter `etter` |
| `utfall` | Bare når hendelsen er tatt imot. Det kjernen skal gi: `krav`, `svar`, `godtatt`, `sammenfall` og `avklart` (sammenfall når forholdet er avklart) for `vederlaget` og `fristen`, og `summen`, `forlengelsen` fra endringsordren, `forholdetStaar`, `forholdetAvklart`, `avsluttet` og `stengt`. En kravpost BH ber om tilbud for, er ikke med i `sammenfall` og `avklart` |

- **Brev fra TE:** `forholdet` er `trekker`, `godtarAvslaget`, `{"paaberoper": …}`, `{"viserTil": …}` eller `{"korrigererDatoen": …}`. `vederlaget` og `fristen` er `trekker`, `godtar`, `{"krever": …, "trekkerKravposter": …}` eller `{"viserTil": …}`. I `viserTil` er `foer` varselet slik det var, og `naa` slik det er. `varsler` er varslene i brevet, og `begrunner` er varslene etter 33.4 BH har spurt om, der TE svarer uten dager.
- **Brev fra BH:** Et svar har én liste med ett element for hver kravpost, i samme rekkefølge som i kravet: `{"hvis": [{"innsigelse": …, "svar": …}], "ellers": …, "berOmTilbud": false, "merknad344": null}`. Merknaden er lista over varslene den gjelder, og en tom liste er alle. `bareMot` er varslene innsigelsen gjelder, når det ikke er alle. For 33.6.2 er det varslene BH spurte om, og det er alltid med. `omVarsler` er svar bare på varsler, og `spoer` er varselet etter 33.4 forespørselen etter 33.6.2 gjelder.
- **Begge** har `foerstGitt`: stedet og datoen der et standpunkt først ble gitt.
- **`null`** betyr at brevet ikke sier noe om det. **Beløp og dager** er tall, og en kravpost uten beløp har navnet på oppgjørsformen. Er den begrenset, er svaret `{"begrenset": "regning", "etter": ["p34_1_3"]}`, med bestemmelsene. Er den delt, er svaret `{"deler": [{"varsel": …, "tall": 8}]}`. I kravet er `svarte` dagene for varslene BH spurte om, og `bygdePaa` er varselet etter 33.6.1 fra før forespørselen (`varsel`) og varselet etter 33.4 dagene i det bygde på (`gjaldt`). **Datoer** er nummeret på dagen, og beløpene er små tall uten enhet.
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

V1–V4, V6, V8, V9 og V13 er avgjort av den godkjente teksten slik modellen har dem (P11, P19, P16, P9, P15, «Design», P7 og P12). V5 følger også av den og står bare for ordens skyld. V10 er falt med 59 B, og V14 er avgjort av svar 57, og V19 har falt etter svar 56 a. V11 er avgjort av svaret på 58, V22 av KA-U71, V25 av 60 A, og V23 og V24 av [orkestratoren](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073991215). **V27 og V28 er avgjort av orkestratoren som [arbeidsvalg](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074749320), og ikke av oppdragsgiver.** De står i tabellen fordi de er lette å lese feil. V21 har nesten falt: Saken er bare åpen etter en godtatt innsigelse etter 32.2, og der må et nytt svar godtas på nytt.

| Nr. | Valget i modellen | Det andre alternativet |
| --- | --- | --- |
| V5 | Krever TE flere dager enn i svaret på forespørselen, må tallet for «dagene kom for sent» være minst så høyt som de vernede dagene, eller som det BH ellers godkjenner når det er lavere. Viser TE til svaret, regnes et like stort antall dager på fristen som de samme dagene | Løsningen kontrollerer ikke tallet, eller TE sier hvilke dager som er nye |
| V7 | Krever TE et beløp, og mener BH at en oppgjørsform uten beløp gjelder, kan de to ikke sammenlignes, og kontrollen av tallene hopper over dem. *Prøvd på nytt etter 56 a:* For kravposter uten beløp trengs den ikke lenger, for der følger begrensningen av innsigelsen | BH må oppgi et beløp |
| V12 | Kontrollen av at ingen dato er senere enn brevet, gjelder alle datoer | Bare dem P17 nevner |
| V14 | «Før forespørselen» er en tidligere dag. TE sier det ved å bygge på et varsel etter 33.6.1 fra før den dagen, i et krav eller et kort brev. Oppgir et nytt krav en annen dato for det samme varselet, er det ikke en retting, for datoen endres bare i et kort brev (P11 og P17) | Også et nytt krav kan rette datoen |
| V15 | TE må alltid si hvilket varsel etter 33.6.1 dagene bygger på. Et krav bygger alltid på svaret på forespørselen, så TE trenger ikke vise til det etter 33.6.2 | TE viser til begge når BH har spurt |
| V16 | Har BH hatt en innsigelse mot varselet i et brev, kan de siden svare bare på varselet, også etter at den er frafalt | Bare når den sist ikke var frafalt |
| V17 | Mener BH at noen av varslene kom for sent etter en annen bestemmelse enn 33.6.2, kan de oppgi ett tall eller delene | De må alltid oppgi delene |
| V18 | At en annen oppgjørsform gjelder, er et eget tilfelle bare for justerte enhetspriser. For andre kravposter er den formen BH mener, det siste i svaret. *Prøvd på nytt etter 56 a:* Tilfellet trengs fortsatt, for BH kan si at varselet etter 34.3.3 kom for sent for det tilfellet at TEs form gjelder (OV-U115 punkt 23) | Et eget tilfelle for alle |
| V20 | **Arbeidsvalg, ikke en regel fra teksten:** Er saken åpen etter en godtatt innsigelse etter 32.2, sender TE et nytt krav først når de har påberopt forholdet på nytt, eller BH har svart på nytt. Forskjellen er ett brev, og BH kan gjøre de samme innsigelsene uansett | TE kan sende et nytt krav med en gang |
| V26 | BH spør om ett varsel i hvert brev. Vil de spørre om to, sender de to brev | Flere i samme brev |
| V27 | **Avgjort: A.** BH har ett tall for hver innsigelse, og intet tall er bedre for TE enn det neste. Rammer den første bare noen av dagene, og den neste alle, må det første tallet være 0. BH forklarer kombinasjonen i begrunnelsen. *Eksempel:* 6 dager for stein og 8 for vinterarbeid. BH sier at svaret om stein kom for sent, og at fremdriften ikke ble hindret. Mener de også det siste, er 0 det de godkjenner. Tallet når TE godtar svaret, er ikke berørt | Hvert varsel har sine egne innsigelser og tall |
| V28 | **Avgjort: A.** Har TE sagt i den gamle saken at dagene ble krevd før forespørselen, gjelder det også i den nye. *Eksempel:* TE krevde 14 dager på e-post 20.2, BH spurte 1.3, og TE svarte 5.3 og viste til e-posten. De trekker 10.3 og krever de samme dagene i den nye saken uten å nevne e-posten. BH kan si at dagene kom for sent | Det følger ikke med. Da får TE et vern i den nye saken som de ikke hadde i den gamle |
| V29 | **Må avgjøres. Hva bygde dagene på når TE først viser til e-posten etter at de har svart?** Etter 60 A sier TE det bare i kravet som svarer på forespørselen. *Eksempel:* BH spør om stein 10.3, og TE svarer 15.3 med 6 dager for stein og 5 for vinterarbeid, uten å nevne e-posten 1.3. De 6 er vernet. I kravet 20.3 viser TE også til e-posten. Modellen regner den som et varsel om alle dagene, så vernet for de 6 faller bort. Det samme gjelder når TE bytter til e-posten i et kort brev. Valget står bare i `grunnene` | **B (anbefalt):** TE sier hva dagene bygde på hver gang de første gang viser til et varsel etter 33.6.1 fra før en forespørsel om et av varslene fristen bygger på, også i et senere krav og i et kort brev. Bygger fristen bare på ett varsel, trengs det ikke. **C:** Vernet står når TE ikke har sagt det |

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

**Ellers utenfor:** om reglene er rettslig riktige, **to saker samtidig** (modellen har bare det som følger med til den nye, og lenkene mellom dem er ikke med), at innsigelsen om en ubesvart forespørsel mot en frist på et annet varsel fører fram, fullmakten, en sak om en endringsordre etter 31.3, to brev som krysses, når et nytt varsel kan sendes (OV-U89 punkt 3 og 4), forholdet «endringsordre», 0 som nytt oppgjør (EO-U73) og kjernen. Forløpene er ikke kjørt i den.

## Resten av regelsettet

Ikke begynt. I dag er definisjonene om lag 1130 linjer og bevisene 2780. Anslagene er grove og gjelder nye og endrede linjer.

| Tema | Det modellen trenger | Definisjoner | Bevis |
| --- | --- | --- | --- |
| **Fradrag** (34.4) | Ingenting i KOE-saken (S53 a). Fradraget kommer i endringsordren, og kravet som bestrider det, er en ny sak (GFK-U37, GFK-U38, EO-U58). Det trenger flere saker, og kronene i endringsordren med fortegn | 50 | 50 |
| **BHs egne krav** (#2714) | `Spor` med partene byttet, egne varsler og tabell, og hva som skjer når de motregnes. H1–H6 og H9 kan gjenbrukes når brevet får en part | 200 | 400 |
| **Flere saker** (33.5, endringsordre for flere saker, ny sak etter uenighet) | Et lag over `Sak` med en liste av saker, og kontroll av varsler fra andre saker. Egenskapene for én sak gjelder uendret | 200 | 300 |
| **Forsering** (33.8) | En egen sakstype som viser til BHs avslag på fristen i en annen sak, med varsel om kostnaden og et vederlagskrav. Den hindrer ikke TE i å trekke påberopelsen (S53 b). Trenger flere saker først | 250 | 400 |

Rekkefølgen bør være flere saker med fradraget, så BHs egne krav og forsering.
