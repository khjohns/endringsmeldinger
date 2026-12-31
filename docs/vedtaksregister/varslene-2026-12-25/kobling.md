# Koblingstabellen

Til [vedtaksteksten](../../plans/vedtak.md#samlevedtak-dokumentene-og-varslene) (OV-U150 og VS-U146), 25.12.2026. En rad for hver regel i teksten og hver rad i tabellen over varslene. Tabellen er et hjelpemiddel. Vedtaksteksten gjelder ved motstrid.

- **Kilden** er svaret i [svarregisteret](svarregister.md) («24-» og «25-F» er numrene der), et vedtak eller punktet i NS 8407. R1–R19 er [rettelsene](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8068265280).
- **Definisjonen og egenskapen** er i [modellen med hele brev](https://github.com/khjohns/endringsmeldinger/tree/0ab01018/docs/vedlegg/bevis-hele-brev-2026-12-25) på `0ab01018`. En rad merket **R** er en regel modellen avviker fra. Rettingene i modellen etter kontrollen fra Codex er ikke kontrollert av andre.
- **«Ikke i modellen»** har grunnen i raden.
- **Fasiten** er ID-ene i [fasit.md](fasit.md).
- **Svarene 59 B, 61 A, 62–64 A, 66 A, 67 B, 68 A, 69 A, 70 A, 71–73 B, 75 A, 76 D, 77 D, 78 C, 79 A, 80 A, 81 A, 82 B, 83 A og V30, V31 og V33** er kommet etter `0ab01018`. Radene om dem er merket «**Må kontrolleres i modellen**» til modellen er rettet, eller «Ikke i modellen» ([#3498](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074300465)).

## Felles og vedtak 1

| Punkt | Regelen | Kilden | Definisjonen | Egenskapen | Fasiten |
| --- | --- | --- | --- | --- | --- |
| Felles a | Et brev, et dokument, et innlegg og en kommentar i Catenda er ulike ting | 25-F2, OV-U145 | `Hendelse` har brevet, dokumentet og endringsordren. Innlegget og kommentaren er ikke i modellen, for ingen regel leser dem | H1 for dokumentet | F10, F33 |
| Felles b | Sammenfall, og ikke at partene er enige | 24-12.2 | `Spor.sammenfall` | H6 | N4, N16, N19 |
| Felles c | Ingenting løsningen viser, meddeler et standpunkt | 3, R1 | Ikke i modellen. Regelen gjelder det mellom partene, som løsningen ikke regner ut | – | N34 |
| Felles d | Løsningen avgjør ikke om noe kom i tide, hva taushet fører til, hvilken dato som gjelder, eller hva partene er bundet av | 24-9, 4, 10 | Ikke i modellen som en regel. Ingen definisjon regner det ut | – | N4 c, N14 e, F63 |
| Felles e | Brevet kan vise hvor og når et standpunkt først ble gitt | 23b, 38 | `Brev.foerstGitt` | H1, og at `virkning` ikke leser feltet | N2, N3, N16 |
| 1 a | Bare et brev endrer utfallet | 23, 38 A, 24-20.1 | `steg`, `stegBrev` | H1, `H1_rekkefoelgen` | N2, N14, N18, F10, F66 |
| 1 b | Unntaket er endringsordren i punkt 7 | 17 A | `ordrenKanGis`, `Ordre.paaPapir` | `H1_papir` | N11 |
| 1 c | Et krav om dager i et dokument hindrer ikke forespørselen etter punkt 33.6.2 | 38 A, VS-U88 punkt 3 | `Forespoersel` leser bare brev | H1 | N10 |
| 2 a | Begge kan legge til dokumenter, også i en avsluttet eller stengt sak | 5, 12 A, 24-18b | `steg` for et dokument | H1 | N12, F13, C10 |
| 2 b | Bare den som har sagt det, kan sende det som brev, så lenge saken ikke er avsluttet eller stengt | 24-17b, 10 A, 59 B, EO-U49 punkt 12 | Ikke i modellen. Hvem som har sagt noe utenfor løsningen, er en opplysning løsningen ikke kontrollerer | – | N2 d, N14, N23 |
| 2 c | Den siden som la dokumentet til, retter det | OV-U17, OV-U18 | Ikke i modellen. Et dokument endrer ikke utfallet (H1), så rettingen gjør det heller ikke | H1 | N13 d, N27, C10 |
| 2 d | En ny sak begynner med påberopelsen som brev | 44 A | `gyldig` | `Bevis3.lean` | N24 |
| 2 e | Et dokument legges alltid til med en fil. Er noe bare sagt, laster parten opp et referat eller et notat | 73 B, OV-U153 | Ikke i modellen. Et dokument endrer ikke utfallet (H1) | – | N66 |
| 3 a | Brevet kan leses uten dokumentet, og hele skjemaet er fylt ut | 38 A | `Innhold`, `kravetKanSendes`, `svaretKanSendes`. Teksten i brevet er ikke i modellen | H6 | N2, N3, C1 |
| 3 b | Brevet svarer på det siste kravet, og endrer utfallet fra det er sendt | 40 A, 23 | `Spor.etterBh`, `virkning` | H3, H6 | C1, N13 a |
| 4 | Begge ser lista, og løsningen skriver ikke «ikke varslet» eller «ikke besvart» når et dokument sier noe annet | 38 A | Ikke i modellen. Regelen gjelder visningen | – | N14 c, N17 |
| 5 | Den andre parten kan be om brevet i et innlegg, uten en frist | 38 a A | Ikke i modellen. Innlegget leses ikke | – | N2 d, N14 b |
| 6 | Den andre parten svarer på et dokument i et innlegg | 38 b A, 25-F5 | Ikke i modellen. Innlegget leses ikke | – | N15 |
| 7 a | Endringsordren på papir legges bare inn i skjemaet for ny endringsordre, med datoen og dagene for hver frist | 17 A, R11 | `Ordre`, `Ordre.paaPapir` | `H1_papir` | N11 a |
| 7 b | Den er ikke et svar i saken | 17 A, L8 | `medOrdre`: En endringsordre på papir endrer ikke forholdet, kravene eller svarene | `papirordren_er_ikke_svar` | N11 b |
| 7 c | Sakene den omfatter, stenges, og uenighet går i en ny sak | EO-U49 punkt 12, 35 og 57 | `gyldig`, `ordrenKanGis`. Den nye saken er ikke i modellen, som har én sak | `Bevis3.lean`, nederst | N11 c, N12, C10 |
| 7 d | Bare en endringsordre som er sendt, endrer fristen | 24-13, 24-14b | `fristen` | H1, `H1_papir`, H7 | N11, N12 |

## Vedtak 2

| Punkt | Regelen | Kilden | Definisjonen | Egenskapen | Fasiten |
| --- | --- | --- | --- | --- | --- |
| 8 | Et varsel gjelder én ting etter én bestemmelse. Varselet etter 33.4 og 34.1.2 gjelder forholdet, og et nytt kan sendes til saken er avsluttet eller stengt | 8 A, 76 D punkt 1 og 77 D, VS-U163, VS-U164, 24-10g, VS-U134 | `Varsel`, `Punkt`, `Punkt.harGrunn` | `sammenfall_uten_varsler` | N8, F24, F25, F36, C5 |
| 9 a | Totalentreprenøren sier i hvert krav hvilke varsler etter 34.1.3, 34.3.3 og 34.4 hver kravpost bygger på. Har saken et varsel, må de velge. Kravet viser til alle varslene etter 33.4 og 34.1.2 i saken. **Må kontrolleres i modellen** | 24-5, 24-6.1, 25-F10, 76 D punkt 2 og 77 D, VS-U163, VS-U164 | `maaVelge`, `varsleneKanStemme`. Etter punkt 33.6.2 bygger et krav alltid på svaret på forespørselen (valg V15 i modellen) | – | N1, N8, F71 |
| 9 b | Kravet er selv varselet når det ikke er varslet før. For 33.4 og 34.1.2 er det varselet når det ikke viser til et annet, eller når totalentreprenøren sier det. **Må kontrolleres i modellen** | 24-6.1, VS-U105, 79 A, VS-U163 punkt 2 | `Sted.brev`, `Varsel` | H11 | N1 c og d, F74 |
| 9 c | Varslene kan stå i samme brev som påberopelsen, som ikke selv er varselet etter 33.4 eller 34.1.2 | 25-F9, VS-U123, VS-U93 punkt 2 | `Innhold`, `gyldig` | – | F36, N8 |
| 9 d | Kravet for nedsatt produktivitet og forstyrrelser kan deles i flere kravposter, hver med sin oppgjørsform og sine varsler | 61 A, OV-U152 | **Må kontrolleres i modellen** | – | N51 |
| 10 a | Varselet kan stå i et dokument, et brev eller et tidligere krav, også i en annen sak | 33 A, 24-6.3 | `Sted` | H11 | N1, N6, N7, N22 |
| 10 b | Trekket av påberopelsen vises med datoen, og varselet kan brukes igjen | 24-6.3 | `Kjerne.varslet` tømmes ikke. Visningen er ikke i modellen | – | N7 |
| 11 | Byttet i et kort brev endrer ikke utfallet, og svaret gjelder det gamle varselet til byggherren svarer på nytt | 15 A, MM-U63 | `bytt`, `Handling.viserTil`, `OmForholdet.viserTil`. Rettingen av datoen på et dokument er den samme handlingen | H10, `H10_forholdet`, `sammenfall_uten_varsler` | N6, N25, N27, C2, C7, F71 |
| 12 a | Innsigelsen er en del av svaret, og et nytt svar erstatter hele det forrige | 39 A, 36 B | `Svar`, `Spor.etterBh` | H2, H5 | N5, N6, N16, F32, F35 |
| 12 b | Svaret kan ikke sendes før byggherren har tatt stilling til hvert varsel. For 32.2, for 33.4 og for 34.1.2 svarer de samlet. **Må kontrolleres i modellen** for 32.2 | 39 A, 76 D punkt 3, 77 D og 80 A, VS-U163, VS-U164, VS-U166 | Ikke i modellen. Der betyr et svar som ikke nevner varselet, at byggherren ikke har en innsigelse. Kontrollen er i skjemaet | – | F28, N21, N75 |
| 12 c | Forholdet, vederlaget og fristen har hvert sitt svar | 31, KA-U88 punkt 6 | `Innhold`, `virkning` | H4 | F31, N19 |
| 12 d | Innsigelsen frafalles i et nytt svar eller i en endringsordre | 30, R4, 24-19.2 | `Spor.etterBh`, `medOrdre` | H5 | N5 d, N13 b, N17, N35, C6 |
| 12 e | Et nytt svar må godtas, unntatt ved frafall av pålegget, godkjenning av forholdet, og godkjenning av hele kravet uten en annen innsigelse enn V8 | 21 B, KA-U88 punkt 11, OV-U115 punkt 25 | `Spor.fulltSamsvar`, `Forhold.avklart` | H6, H7 | N13 b, N16, N35 |
| 12 f | Har totalentreprenøren godtatt et svar på det samme kravet, må det nye godtas også når det godkjenner alt | 21 B, 24-11, R17 | `Spor.harGodtatt`, `Spor.fulltSamsvar` | `oppgitt_krav_kommer_ikke_tilbake` | N37 |
| 12 g | Totalentreprenøren godtar hele det siste svaret, med innsigelsen. Sammenfallet er det som gjelder når den fører fram | 30, 30 B | `Handling.godtar`, `Tilfeller.foerst` | H6, H8 | N18, C9 |
| 12 h | Et svar på et eldre krav kan ikke godtas. Unntaket er det siste avslaget på forholdet | 40 A, KA-U92 | `handlingenKanSendes`, `forholdetKanSendes`, `fallerBort` | `Bevis3.lean` | N26, N18 b, C9 |
| 12 i | Et krav er ubesvart til byggherren svarer på det | 6, 36 B, HF-U23 punkt 9 | `Spor.etterTe` | H3, `H3_til_svar` | N17, F24, N30 |
| 13 | Brevet sier når innsigelsen først ble gitt | 23b, 38 A | `Brev.foerstGitt`. Hvilken dato brevet viser, er ikke i modellen | H1 | N5, N6, N16, N31, C6, C8 |
| 14 | Byggherren kan mene at varselet mangler, og formfeilen står i begrunnelsen | 43, 24-10g, K4 | `Innsigelse.forSent`. Begrunnelsen er ikke i modellen | – | F73, F77, N21 |
| 15 a | Svaret sier hva byggherren godkjenner hvis innsigelsen fører fram, og ellers | 45 A, OV-U89 punkt 8 | `Tilfeller`, `leddetKanSendes`, `Tilfeller.foerst` | H8 | N6, N8, N9, F28 |
| 15 b | Intet tall er bedre for totalentreprenøren enn det neste, eller enn kravet | R9, KA-U88 punkt 3, KA-U94 (53 a A) | `ikkeMer`, `tallKanStemme`. Et beløp er over 0 kr (KA-U94) | H8, `H8_tall` | N36, N43 |
| 15 c | Innsigelsen gjelder kravpostene som bygger på varselet, når byggherren ikke sier noe annet. Etter 33.4, 33.6.2 og 34.1.2 gjelder den alle fristene eller kravpostene, med 0 når byggherren ikke skriver noe annet. Sier de at den ikke gjelder en av dem, skriver de ikke noe tall der. **Må kontrolleres i modellen** | 8 A, 33 A, 8070572516, 76 D, 77 D og 78 C, VS-U163, VS-U164, VS-U165 | `Kravpost`, `Svar`, `innsigelsenPasser` | – | N8, N67, F28, C5 |
| 15 d | Rekkefølgen er V5, V6 og V7, og V2, V4 og V3, med ett tall, eller et ledd uten beløp (15 g), for hver innsigelse og ett til slutt. V2 og V4 har ett felles tall per frist. Hvert tall forutsetter at også alle de neste fører fram, og at de foran ikke gjør det | 45 A, 51 A, 52 A, 76 D, 78 C, VS-U163, VS-U165, VS-U169, OV-U115 punkt 8, VS-U88 punkt 16 | `Tilfeller`, `Innsigelse.plass`, `Innsigelse.ikkeHindret` | H8, `svaret_i_rekkefoelge` | N20, N28 a, N42 |
| 15 e | Byggherren skriver selv ett tall for hver innsigelse og hver kravpost. Et beløp deles ikke innenfor en kravpost, heller ikke på flere varsler etter samme bestemmelse | 78 C, VS-U165 | `Innsigelse.forSent` med `bare` (valg V17 i modellen). **Må kontrolleres i modellen** | H8 | C5, F25, N67 |
| 15 f | V1 og V8 gir ikke egne beløp, og regningsarbeid besvares med oppgjørsformen | 24-3, 24-10f, R2 | `Oppgjoer`, `innsigelsenPasser`. Merknaden etter V8 er ikke i modellen | – | N28 b, F36 |
| 15 g | For justerte enhetspriser godkjenner eller avslår byggherren oppgjørsformen, og oppgir aldri et beløp | 56 a B, VS-U148, OV-U115 punkt 5 | `tallKanStemme`, `leddetKanSendes`. **R:** Modellen følger 54 A, med et beløp når innsigelsen fører fram | H8 | N6, N28 a, N45, C5 |
| 15 h | Innsigelsen etter V6 gjelder hvilke utgifter som er med, og V7 hvor mye enhetsprisene justeres. Fører begge fram, gjelder begge begrensningene | 66 A, VS-U153, punkt 34.1.3 og 34.3.3 | **Må kontrolleres i modellen** | – | N28 a, N61 |
| 15 i | Mener byggherren at fremdriften ikke ble hindret, godkjenner de 0 dager for det tilfellet | 52 A, VS-U88 punkt 17 | `Innsigelse.ikkeHindret` | H8 | N42 |
| 15 j | Er byggherren uenig i at kravposten samler flere ting, kan de avslå den og skrive det i begrunnelsen. Totalentreprenøren kan da sende et nytt krav med flere kravposter | 78 C, VS-U165 | Begrunnelsen er ikke i modellen | – | N67 d |
| 15 k | Har kravposten ikke noe beløp, beskriver byggherren med ord hva som eventuelt står igjen hvis innsigelsen etter 34.1.2 fører fram | 77 D, VS-U164 | **Må kontrolleres i modellen** | – | N70 |
| 16 a | Byggherren svarer på varselet og kravet i det samme svaret, og bare på varselet når ikke noe som står i den samme saken, bygger på det | 47 B. At bare den samme saken teller, er en presisering oppdragsgiver har godkjent | `varseletKanBesvares`, `byggerPaa` | – | N17, N29, N30, C8 |
| 16 b | Uten en innsigelse sier brevet ikke noe om varselet, og byggherren kan ikke svare bare på det, unntatt etter V7 | VS-U108–VS-U110 | `varseletKanBesvares`, `Kjerne.innsagt` | – | N30 b, C8 |
| 17 a | Påberopelsen sier når pålegget ble mottatt, eller når totalentreprenøren ble klar over forholdet | 35 A, R10 | `Paaberopelse` | H11 | F78 |
| 17 b | Et varsel fra før denne dagen avvises ikke | 46 A | `datoeneKanStemme` har ingen slik kontroll | H11 | F37 a, C2 |
| 17 c | Et varsel kan ikke være sendt en senere dag enn kravet som bygger på det | VS-U58, VS-U114 | `Kjerne.kravdato`, `Kjerne.paaberoptDato` | H11, `H11_varselet_foer_kravet` | F37 b |
| 17 d | Dagen de ble klar over utgiftene, er frivillig og ikke senere enn brevet | VS-U86 punkt 12a, VS-U107 | Ikke i modellen. Dagen endrer ikke utfallet | – | F37 c |
| 18 | Den som mener at noe kom for sent, må si fra. Totalentreprenøren gjør det i et innlegg | 18b, 25-F5, punkt 5 i NS 8407 | Ikke i modellen. Løsningen avgjør ikke om noen sa fra i tide, og innlegget leses ikke | – | F33, N38 b |
| 19 a | Beløpene står når pålegget frafalles | 48 A, 32 | `Kjerne.avklart` | `Bevis3.lean` | N39 |
| 19 b | Påberopelsen kan trekkes også når forholdet er godkjent, men ikke når saken er stengt eller alt er avsluttet | 49 B, 53 b A, 59 B | `forholdetKanSendes`. **Må kontrolleres i modellen**: Sperren når avslaget er godtatt (SU-47) | `paaberopelsen_kan_trekkes` | N40 a, N44 |
| 20 a | Trekket av påberopelsen og det godtatte avslaget avslutter saken. Den tar bare imot dokumenter, innlegg og rettinger, og byggherren kan ikke svare på nytt | 59 B, OV-U151 | **Må kontrolleres i modellen**. Modellen følger OV-U144–OV-U147, der saken kan tas opp igjen. Prøvd i [vurderingen](https://github.com/khjohns/endringsmeldinger/tree/97d3c9c/docs/vedlegg/trekk-og-ny-sak-2026-12-25) (`stengt_er_endelig`) | – | N48, N40 c, C9 c |
| 20 b | Forholdet tas opp igjen i en ny sak, og sakene viser til hverandre. Krav og byggherrens svar følger ikke med | 59 B, GR-U40 punkt 9 og 10 | Ikke i modellen, som har én sak | – | N48 c–e |
| 20 c | Varslene kan brukes med datoene de har | 59 B, punkt 10 | `Sted` | H11 | N7, N48 c |
| 20 d | Byggherren kan vise til forespørselen etter punkt 33.6.2 fra den avsluttede saken | 59 B og 76 D, VS-U163 punkt 5 | **Må kontrolleres i modellen**. Prøvd i vurderingen (`Arv.lean`) | – | N49 |
| 20 e | Byggherren kan sende en endringsordre uten å ta med den avsluttede saken, også om svikt. En endringsordre på papir legges også inn uten å ta med den, og dagene teller i fristen | 59 B, med oppdragsgivers ord om endringsordren, OV-U146 punkt 3, 64 A, EO-U78 | Ikke i modellen, som har én sak | – | N48 b, N54 |
| 20 f | Et krav som er trukket for seg, kan sendes på nytt. Er innsigelsen etter V1 godtatt, og forholdet ellers godkjent, er saken åpen | 59 B, OV-U144 punkt 3, HF-U35 punkt 10 | **Må kontrolleres i modellen** for det siste (SU-34 og GP-27a) | – | – |

## Tabellen over varslene

| Rad | Varselet | Kilden | Definisjonen | Egenskapen | Fasiten |
| --- | --- | --- | --- | --- | --- |
| V1 | 32.2 | Punkt 32.2, 14.4, 14.6, 15.2, 21.4, 24.2.2 og 26.3, GR-U11, 35 A | `Punkt.p32_2`, `svaretOmForholdetKanSendes` | H8 | F31, F78 |
| V2 | 33.4 | Punkt 33.4, 16 B | `Punkt.p33_4`, `Innsigelse.tap` | H8 | N9, N20, N41 a |
| V3 | 33.6.1 | Punkt 33.6.1, VS-U88 punkt 1 | `Punkt.p33_6_1`, `innsigelsenPasser` | H8 | N9, N20 |
| V4 | 33.6.2 | Punkt 33.6.2, VS-U88 punkt 3–9, VS-U140 | `Punkt.p33_6_2`, `Forespoersel` | `Bevis3.lean` | N10, N33, F35 |
| V5 | 34.1.2 | Punkt 34.1.2 | `Punkt.p34_1_2`, `Innsigelse.tap`, `innsigelsenPasser` | H8 | N8, N32, N28 |
| V6 | 34.1.3 | Punkt 34.1.3, 11 A, OV-U89 punkt 8 | `Punkt.p34_1_3`, `begrensningenSies`, `Oppgjoer.utenPaaloepte` | H8 | N8, F25, F74 |
| V7 | 34.3.3 | Punkt 34.3.3, VS-U134. Innsigelsen: VS-U167 | `Punkt.p34_3_3`, `innsigelsenPasser` | H8 | F24, F28, C5 |
| V8 | 34.4 | Punkt 34.4, 24-3, 24-10f | `Punkt.p34_4`. Merknaden er ikke i modellen, for den endrer ikke utfallet | – | F36, N28 b |
| V4 og V3 a | Løsningen hindrer aldri innsigelsen etter punkt 33.6.1. Den viser når byggherren ba om dagene, når totalentreprenøren svarte og med hvor mange dager, og hva punkt 33.6.2 fjerde ledd sier. Partene avgjør om innsigelsen fører fram | 67 B, VS-U154, punkt 33.6.2 fjerde ledd | **R:** Modellen regner ut vernet og avviser innsigelsen (`vern`, `erVernet`, `krevdeFoer`). Prøvd uten vernet i [vurderingen](https://github.com/khjohns/endringsmeldinger/tree/be6559c/docs/vedlegg/vernet-2026-12-25) | – | C3, C4, F35, N23 c, N41 b, N46, N47 d, N49 b, N50, N53 c, N55, N56, N58, N62 |
| V4 og V3 b | Utgått. Løsningen regner ikke ut hvilke dager som er vernet | 67 B, som erstatter 57 A, 60 A og 65 A | – | – | – |
| V4 og V3 c | At begrunnelsen ikke er et svar, vises uten en følge | VS-U95 | Ikke i modellen. Standpunktet endrer ikke utfallet | – | F70 |
| V4 og V3 d | Har byggherren bare bedt om dagene i et dokument, og viser totalentreprenøren til det i kravet, viser løsningen datoen parten har oppgitt, og at forespørselen står i et dokument. Partene avgjør om dokumentet er nok | 70 A, VS-U156 | `Forespoersel` leser bare brev. **Må kontrolleres i modellen** | – | N23 d |
| Forespørselen i V4 a | Byggherren kan be om dagene i et brev så lenge saken ikke er avsluttet eller stengt, også etter et krav med dager. De skriver hva forespørselen gjelder | 76 D, VS-U163 punkt 4 | `Forespoersel`. **Må kontrolleres i modellen** | – | N47, N53 d, N72, C4 |
| Forespørselen i V4 b | Totalentreprenøren trenger ikke fordele dagene. Byggherren skriver hva de godkjenner for hver frist hvis innsigelsen fører fram, og begrunnelsen sier hvilke dager den gjelder | 68 A og 76 D, VS-U163 punkt 3, 5 og 6 | **R:** Modellen lar totalentreprenøren fordele dagene. Prøvd uten i [vurderingen](https://github.com/khjohns/endringsmeldinger/tree/be6559c/docs/vedlegg/vernet-2026-12-25) | – | N47 c og e, N63 |
| Forespørselen i V4 c | Utgått. Forespørselen gjelder ikke et varsel | 76 D | – | – | – |
| Forespørselen i V4 d | Løsningen hindrer aldri innsigelsen etter punkt 33.6.2 når byggherren har bedt om dagene, i et brev eller et dokument. Den viser når forespørselen ble sendt og levert, og når totalentreprenøren svarte | 71 B og 76 D, VS-U157, VS-U163 punkt 5, VS-U167 | **Må kontrolleres i modellen** | – | N23 e, N64 |
| Forespørselen i V4 e | Kravet kan vise til en forespørsel i et dokument | 38 A, 8070572516 | `Forespoersel` leser bare brev | H1 | N23, C3 |
| Forespørselen i V4 f | Byggherren kan vise til en forespørsel de har sendt i en annen sak. Byggherrens svar på varselet følger ikke med | 76 D, VS-U163 punkt 5 | Ikke i modellen for to åpne saker. En ny sak etter en avsluttet står i 20 d | – | N49, N53, N74 |
| Forespørselen i V4 g | Totalentreprenøren oppgir ikke når de mottok en forespørsel fra løsningen. Løsningen viser når den ble sendt, og når den ble levert til prosjekthotellet | 75 A, VS-U161 | Ikke i modellen. Løsningen avgjør ikke når den ble mottatt | – | N64 b, N71 |
| Forespørselen i V4 h | Totalentreprenøren sier om et brev svarer på forespørselen. Har de krevd dager uten å si det, viser løsningen kravet og sier ikke at svaret mangler | 76 D, VS-U163 punkt 4 | **Må kontrolleres i modellen** | – | N64, N72, N74 |
| V5 (under) | Skjemaet spør ikke om et varsel etter 34.1.2 ved en endring, men byggherren kan legge innsigelsen til | 83 A, VS-U167 | **R:** `varseletKanBesvares` og `innsigelsenPasser` avviser innsigelsen | – | N32 |
| V7 (under) | Byggherren må svare på varselet | Punkt 34.3.3 annet ledd, VS-U110 | `varseletKanBesvares`. At byggherren må svare, er ikke i modellen, som ikke avgjør hva taushet fører til | – | C8, N38 |
| V7 (under) b | Byggherren kan avslå at enhetsprisene justeres, og samtidig gjøre innsigelsen etter punkt 34.3.3 | 72 B, VS-U158 | **Må kontrolleres i modellen** | – | N65 |
| V7 (under) d | Byggherren kan gjøre innsigelsen når kravposten er krevd etter enhetspriser, også når totalentreprenøren ikke sier at de er justert. Ikke mot en fast sum eller regningsarbeid | VS-U167, [8090347303](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090347303) | **Må kontrolleres i modellen** | – | N79 |
| V8 (under) | Merknaden kan bare gjøres når kravposten er krevd som regningsarbeid | VS-U167, [8090347303](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090347303) | Merknaden er ikke i modellen, for den endrer ikke utfallet | – | N79 |
| V7 (under) c | Avslaget står foran innsigelsen etter punkt 34.1.3, og regningsarbeidet foran avslaget. Innsigelsen etter punkt 34.1.3 begrenser også dem | V30, V31 og V33, VS-U160. For avslaget uten regningsarbeid følger begrensningen av VS-U165 | **Må kontrolleres i modellen** | – | N69 |
| Innsigelsene | Regelen i VS-U167 | 81 A, 82 B og 83 A, punkt 5 tredje ledd | **Må kontrolleres i modellen** | – | N32, N76, N77, N78, N79 |
| Kontrakten endrer | 34.1.3 gjelder bare nedsatt produktivitet og forstyrrelser i byggherrens kontrakter | OV-U89 punkt 1, 2 og 5 | Ikke i modellen, som følger NS 8407 uten endringer | – | F68 |
| Andre meldinger | Sendes som innlegg og leses ikke | 34 A | Ikke i modellen. Ingen regel leser dem | – | F63 |

## Regler i vedtak som blir stående, og som teksten viser til

| Regelen | Vedtaket | Definisjonen |
| --- | --- | --- |
| Om fremdriften ble hindret, står mellom V4 og V3 | VS-U88 punkt 16 og 17 | `Innsigelse.ikkeHindret` |
| Et nytt varsel etter punkt 33.4 eller 34.1.2 tas imot også etter at kravet er sendt, så lenge saken ikke er avsluttet eller stengt | VS-U163 punkt 1 og VS-U164, som endrer VS-U93 punkt 4 og OV-U89 punkt 3 | **Må kontrolleres i modellen** |
| Pålegget kan bare frafalles når det er byggherrens eget. Frafallet kan stå subsidiært til innsigelsen etter 32.2 | GR-U41 punkt 1, 82 B, VS-U167 | `Grunn.kanFrafalles`. **R:** `svaretOmForholdetKanSendes` krever at frafallet står alene |
| Sammenfallet er betinget til forholdet er avklart | KA-U88 punkt 12 | `Kjerne.avklart` |
| En forseringssak som viser til avslaget på fristkravet, sperrer verken trekk eller godtakelse av avslaget | KA-U95, KA-U96 (53 b A og 55 B) | **Må kontrolleres i modellen** (SU-24, SU-25, SU-36a, SU-42 og N44) |
| Saken når innsigelsen etter V1 er godtatt, og forholdet ellers er godkjent eller pålegget ellers er frafalt | HF-U35 punkt 10 (svar 6 B), V1, punkt 12 og 20 | **Må kontrolleres i modellen:** Kravene faller bort, men saken er åpen og kan tas med i en endringsordre (SU-34, SU-38b og GP-27a) |
| Totalentreprenøren kan velge forsering for dagene de har godtatt, når de ikke har godtatt avslaget på forholdet. 30 %-grensen regnes av de samme dagene | FO-U10 punkt 1 og 12 og GFK-U29 punkt 3, slik FO-U11 (62 A) og FO-U12 (69 A) presiserer dem | Ikke i modellen. Forseringen er en egen sak (N52 og VF-01–VF-08) |
| Har kravet flere bestridte poster med dager for den samme fristen, gjelder dagene alle samlet. Fullmakten regnes av det dagene skal bli. Arbeidsvalg, som oppdragsgiver har godkjent | EO-U73 punkt 2 og EO-U77 punkt 4 | Ikke i modellen, som ikke har fullmakten og har én sak (N60) |
