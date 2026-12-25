# Vurdering: Skal et trukket forhold kunne påberopes på nytt i den samme saken?

25.12.2026, [bestilling 1 i #3498](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073516480). **Ingenting er vedtatt, og ingen produksjonskode er endret.** TE er totalentreprenøren, BH er byggherren, EO er en endringsordre. Appen er ikke i produksjon og har ingen reelle data.

Kontrollert mot kjernen på `d981b8d`, vedtakene på `b7a275f` (`claude/vedtak-varslene-3462`) og Lean-modellen på `e86aabf` (`claude/bevis-15-3498`). NS 8407 er lest for seg. «Kjørt» er prøvd i modellen eller kjernen. «Lest» er lest ut av vedtakene.

## Anbefalingen

**B, med to tillegg.** Trekket av påberopelsen og det godtatte avslaget avslutter saken, og TE tar forholdet opp igjen i en ny sak.

1. **Forespørselen etter punkt 33.6.2 og svaret på den følger varselet til den nye saken.** Uten det taper begge parter noe (forløp 6 og 7). Når saken startes fra den gamle, viser skjemaet varslene derfra, og TE velger mellom dem og et nytt, som etter VS-U146 punkt 9.
2. **De to sakene viser til hverandre,** og den nye viser hva som er trukket eller godtatt, med datoen. Uten det kan BH overse at avslaget alt er godtatt.

**Gevinsten i regler er mindre enn symptomene tyder på.** Svaret på 58 ligger til grunn i alle alternativene. Da faller to av 53 regler i modellen på grunn av B, og én kommer til. (En tredje faller uansett etter 58.) Grunnen til å velge B er derfor først og fremst at partene får én regel å forholde seg til: Når en sak er slutt, er den slutt, enten den slutter med en EO, et trekk eller et godtatt avslag.

## Roten

En avsluttet sak har i dag to betydninger. En EO *stenger* saken. Et trekk og et godtatt avslag gjør at den bare *vises* som avsluttet. Alt som sendes etterpå, trenger derfor en regel om hva det gjør med saken: en ny påberopelse, en godkjenning, et frafall, et nytt avslag, et varsel alene, en ny forespørsel og et nytt trekk.

OV-U144 fra 23.12 innførte skillet av fire grunner:

| Grunnen 23.12 | I dag |
| --- | --- |
| En e-post som ble lagt til i ettertid, kunne lukke saken, og det kunne ikke angres | Borte. Bare et brev endrer utfallet (OV-U150 punkt 1) |
| Bare varselet etter punkt 32.2 kunne brukes i en ny sak | Borte. Alle varslene kan brukes (33 A, VS-U146 punkt 10) |
| En part angrer, eller gjør en feil | Står |
| BH ombestemmer seg etter at avslaget er godtatt (OV-U146 punkt 2 og OV-U147) | Står. Gjelder saken en endring, kan BH sende en EO uten å ta med saken (OV-U146 punkt 3). Ellers må TE starte en ny sak |

**Hva kontrakten sier:** NS 8407 har ingen regel om trekk, og den vet ikke hva en sak er. Datoene knytter seg til varslene og ikke til saken. Gjelder saken en endring, er svaret når BH er enig, en EO (punkt 32.3 første ledd bokstav a). For svikt og andre forhold har kontrakten ikke det svaret, og der er en EO uten saken ingen god vei.

## Alternativene

| | Etter et trekk | Etter et godtatt avslag |
| --- | --- | --- |
| **A, som i dag** | TE påberoper på nytt i saken | TE påberoper på nytt i saken. BH kan godkjenne, frafalle eller avslå på nytt |
| **B** | Avsluttet. Ny sak | Avsluttet. Ny sak. Gjelder saken en endring, kan BH sende en EO |
| **C** | Som B | Som A |
| **D, bare BH åpner** | Som B | TE må starte en ny sak. BH kan godkjenne eller frafalle, og da er saken åpen igjen |
| **E, ny runde** | En ny påberopelse begynner en ny runde i den samme saken, uten noe fra den forrige | Som A, men med en ny runde når TE påberoper på nytt |

- **C faller.** De to reglene som faller på grunn av B, trengs fortsatt i C, for de gjelder også etter et godtatt avslag (kjørt, [`AlternativC.lean`](AlternativC.lean)). Partene får to slags avslutning, og ingenting blir enklere.
- **E faller.** Den beholder saksnummeret og topicen, men bare én regel faller, og det er den som faller etter 58 uansett. Hver henvisning fra en forseringssak, en EO og et brev må i tillegg si hvilken runde den gjelder.
- **D er det beste alternativet til B** hvis oppdragsgiver mener at BH må kunne ombestemme seg i saken. Den løser forløp 3, 4, 13 og 14 der saken er. Prisen er reglene i OV-U146 punkt 2 og OV-U147: at en godkjenning åpner, at et nytt avslag ikke gjør det, og at kravene likevel må sendes på nytt.

## Forløpene

Alle beløp er oppdiktet. Påberopelsen og kravet på 300 000 kr sendes 3.2, og BH avslår 10.2, når raden ikke sier noe annet. «Brev» er antall brev før partene er like langt.

| Nr. | Forløpet | A | B | Forskjellen | Kontrollert |
| --- | --- | --- | --- | --- | --- |
| 1 | TE trekker påberopelsen 10.3 ved en feil og angrer samme dag | Ett brev i saken, med påberopelsen og kravet | Ett brev i en ny sak, med det samme | Et nytt saksnummer. Varselet er fortsatt fra 3.2 | Kjørt |
| 2 | TE godtar avslaget 20.2 ved en feil og oppdager det 21.2 | Som nr. 1 | Som nr. 1 | Som nr. 1. BH ser godtakelsen i begge | Kjørt |
| 3 | Avslaget godtas 20.2. BH vil godkjenne likevel 1.3 | BH godkjenner, TE krever på nytt, BH svarer, og så EO: fire brev | Gjelder saken en endring: én EO, med beløp eller som regningsarbeid. Ellers et innlegg, og TE starter en ny sak | **BH kan ikke åpne saken.** Men også i A skjer det ikke noe med kravet før TE sender det på nytt, og TE har interesse av å gjøre det | Kjørt og lest |
| 4 | Avslaget godtas 20.2. BH frafaller pålegget 1.3, og TE har utført arbeid for 120 000 kr | BH frafaller i saken, og TE krever 120 000 kr der | BH sier fra i et innlegg og sender en EO for det som er utført (punkt 32.3 første ledd bokstav c), eller TE starter en ny sak | Frafallet er ikke et brev i saken. Mellom partene har det likevel den betydningen det har | Kjørt og lest |
| 5 | Avslaget godtas 20.2, og TE krever 500 000 kr 1.6 | I saken, med dato 1.6 | I en ny sak, med dato 1.6 | Ingen i datoene. BH kan si at spørsmålet er avgjort, i begge | Kjørt |
| 6 | **Et forsøk på å omgå en frist.** BH spør om dagene 1.3. TE svarer ikke, trekker 10.3 og krever 14 dager 1.6 | BH kan si at svaret mangler eller kom for sent (punkt 33.6.2) | *Uten tillegg 1:* BH kan ikke gjøre innsigelsen, for den nye saken har ingen forespørsel. *Med:* som A | **Uten tillegg 1 slipper TE unna i løsningen** | Kjørt, [`Arv.lean`](Arv.lean) |
| 7 | BH spør 1.3, og TE svarer 5.3 med 14 dager. De trekker ved en feil 10.3 og krever de samme dagene 12.3 | BH kan ikke si at dagene kom for sent (punkt 33.6.2 fjerde ledd) | *Uten tillegg 1:* BH kan si det. *Med:* som A | **Uten tillegg 1 mister TE vernet i løsningen** | Kjørt, `Arv.lean` |
| 8 | BH svarte ikke på varselet fra 3.2. TE trekker 10.3 og påberoper på nytt 12.3 | TE viser til varselet fra 3.2 og sier i et innlegg at BH ikke svarte i tide | Det samme, i en ny sak | Ingen. BH må svare på den nye påberopelsen i begge (punkt 32.3 annet ledd) | Lest |
| 9 | BH avslår 20 dager. En forseringssak viser til avslaget. TE trekker påberopelsen 1.3 og krever på nytt 5.3 | Forseringssaken viser trekket. Det nye kravet og svaret står i den samme KOE-saken | Forseringssaken viser trekket og lenker til den nye saken | Godkjenner BH dagene siden, ser den som leser forseringssaken det først i den nye saken. Forseringssaken står i begge (KA-U95, KA-U96, FO-U10 punkt 6) | Lest |
| 10 | KOE-2 bestrider en post på 180 000 kr i en EO. TE trekker påberopelsen 10.3 og angrer 20.3 | Posten kan bestrides igjen i KOE-2, hvis ingen annen sak bestrider den | KOE-3 bestrider posten. Det er lov, for KOE-2 er trukket (EO-U49 punkt 38) | Ingen for beløpet. To rader i rapporten | Lest |
| 11 | BH sier at varselet etter punkt 32.2 kom for sent, og godkjenner ellers. TE godtar 20.2 | Saken er åpen (HF-U35 punkt 10) | Uendret. Det er ikke et godtatt avslag | Ingen | Kjørt |
| 12 | TE trekker bare vederlagskravet 10.3 og krever 250 000 kr 12.3 | I saken | Uendret | Ingen | Kjørt |
| 13 | BH avslår 10.2 og gir en EO på papir for saken 15.2. TE godtar avslaget 20.2, og BH legger inn EO-en 25.2 | BH godkjenner forholdet og kan så ta med saken | EO-en kan ikke omfatte saken, og postene for den registreres ikke (EO-U49 punkt 8 og 53). TE må starte en ny sak først | **Dagene i EO-en er ikke med i fristen løsningen viser, før det er gjort.** EO-en gjelder likevel mellom partene | Lest |
| 14 | KOE-2 bestrider en post på 180 000 kr og krever 300 000 kr. BH avslår forholdet 10.2, TE godtar 20.2, og BH snur 1.3 | BH godkjenner, TE krever på nytt, og en ny EO erstatter posten med 300 000 kr | Posten er ikke lenger bestridt (EO-U59 regel 6). En EO uten saken må gjelde bare de 120 000 kr i tillegg, eller TE starter en ny sak som bestrider posten | **Skriver BH 300 000 kr i en EO uten saken, blir summen 480 000 kr** | Lest |

Hullene i nr. 6 og 7 finnes i A også, når TE starter en ny sak uten å bruke den gamle. I B blir den nye saken den eneste veien, og da må hullet tettes.

**Starter TE en ny sak uten å vise til varselet fra 3.2,** må de bygge på et nytt varsel. Da følger heller ikke forespørselen med, men varslingsdatoen er den nye, og BH kan si at varselet kom for sent etter punkt 32.2, 33.4 eller 34.1.2. TE taper altså på å skjule sammenhengen. I A og i en ny sak startet fra den gamle blir TE bedt om å velge. Starter de en ny sak helt for seg, blir de ikke spurt. Det er likt i A og B.

## Hva hver part tjener og taper i B

| | Tjener | Taper |
| --- | --- | --- |
| **TE** | En godkjenning kan ikke åpne en sak de har avsluttet. Den nye saken har ett forløp, uten gamle krav og svar | Må starte en ny sak etter en feil. Oppgir på nytt datoen de ble klar over utgiftene (punkt 34.1.3), hvis de vil ha den med |
| **BH** | Vet at en avsluttet sak er avsluttet, og får et nytt krav som en ny sak på lista. Den kan ikke forveksles med en gammel | Kan ikke åpne saken selv. Må be TE starte en ny sak, eller sende en EO når saken gjelder en endring (forløp 3, 4, 13 og 14) |
| **Begge** | Én regel for alle avsluttede saker | Historien om forholdet er delt på to saker |

**Vi har ikke funnet at noen taper en rett eller en varslingsdato** når de to tilleggene er med. Varslene har den samme datoen, og innsigelsene kan vise når de først ble gitt, også i en annen sak («Felles for vedtakene»). BH kan ikke utsette noe: De kan ikke sende noe i en avsluttet sak, og den nye saken gir den samme svarplikten.

## Dokumentene, historikken, topicen og summene

| Hva | A | B |
| --- | --- | --- |
| Dokumentene | Står i saken | Står i den gamle saken, som fortsatt tar imot nye. Brukes et dokument som varsel i den nye saken, vises det til det derfra (punkt 10) |
| Historikken | Én tidslinje | To, med lenke begge veier. Regelen finnes for et annet forhold (GR-U40 punkt 9) og for en KOE etter en EO (EO-U49 punkt 35) |
| Topicen i Catenda | Den samme | Den gamle blir stående. Den nye saken får sin egen, som enhver sak som opprettes i løsningen (KT-U12). Løsningen lukker ikke topicer i dag |
| Summene i sakslisten og rapporten | Det nye kravet telles når det er sendt | Det samme beløpet. En sak som er trukket eller der avslaget er godtatt, er alt utenfor summene (MM-U45 punkt 8), så ingenting telles to ganger. Lista har én rad mer |
| Forseringssaken | Viser trekket eller godtakelsen med datoen | Det samme, og lenker til den nye saken |
| En EO | Kan bare omfatte en åpen sak | Det samme. Trekk er sperret når EO-en omfatter saken |

## Hvor mange regler som faller

### I modellen

[`alternativ-b.patch`](alternativ-b.patch) er B i en kopi av modellen. Alle bevisene er kjørt på nytt.

| | A | B |
| --- | --- | --- |
| Regler som kan slås av | 53 | 51: to faller på grunn av B, én på grunn av 58, og én kommer til |
| Felt saken må huske | 13 | 11: grunnen og «varslet etter avslutningen» faller |
| Linjer i `Modell.lean` | 911 | 890 |
| Bevis | H1–H12 | H1–H12. H7 er smalere, og én ny egenskap er bevist |
| Alle korte forløp | 0 brudd | 0 brudd på 88 467 forløp |

**Reglene som faller:**

| Regelen | Faller den bare i B? |
| --- | --- |
| Et nytt avslag åpner ikke en avsluttet sak (OV-U147) | Ja |
| Påberopelsen kan trekkes også når avslaget er godtatt (P19) | Ja |
| BH kan spørre på nytt når forholdet er påberopt på nytt (S5) | Nei. Den faller i A også, etter svaret på 58 |

Dette faller i tillegg, som ledd i andre regler: at en godkjenning eller et frafall åpner saken, at et varsel holder den åpen, at datoen for pålegget oppgis på nytt, og at varsler fra før et trekk brukes i den samme saken.

**Det nye beviset** (`stengt_er_endelig`): Uansett hva som skjer etter et trekk, et godtatt avslag eller en EO, er saken stengt og utfallet det samme. I A gjelder det bare etter en EO.

**Prisen i bevisene:** I A kan partene fra enhver sak uten en EO bli enige med to brev (H7). I B gjelder det enhver *åpen* sak. Fra en avsluttet må den nye saken startes først, med det samme antallet brev.

### I vedtakene

| Vedtaket | Setningene | I B |
| --- | --- | --- |
| OV-U144 | Punkt 1, punkt 2 siste setning, punkt 3 første og andre setning, og punkt 5 | Erstattes. Punkt 3 siste setning, om å trekke bare et krav, står. Punkt 4 har alt ingenting å gjelde for (OV-U150) |
| OV-U146 | Punkt 2 | Faller. Punkt 1 har alt ingenting å gjelde for. Punkt 3 står, men «til den er åpen igjen» faller |
| OV-U147 | Hele, bortsett fra at et krav, en påberopelse eller en godkjenning som står, holder saken åpen | Faller, også svaret om frafallet |
| VS-U146 | Punkt 10 siste setning, og punkt 19 siste setning | Faller. Det nye om forespørselen føres i «V4 og V3» |
| VS-U146 punkt 19, KA-U95, KA-U96, og raden om KA-U51 punkt 8 | «Bare en endringsordre … sperrer» | Endres: Trekket og det godtatte avslaget sperrer også, etter at de er gitt. En forseringssak sperrer fortsatt ikke |
| EO-U49 | Punkt 13, 11 og 53 | BH kan svare på nytt til en EO omfatter saken *eller den er avsluttet*. Punkt 11 og 53 leses etter ordlyden igjen |
| MM-U68 | – | Står: Er påberopelsen trukket, korrigeres ikke dagen pålegget ble mottatt. Bare datoen på et varsel kan rettes |
| Resten OV-U144 endret 23.12 (Følge) | KA-U51 punkt 4 og 9, KA-U52 punkt 6, HF-U35 punkt 3, HF-U36 punkt 3, MM-U43 punkt 6, 7 og 9, MM-U59 punkt 20 og 22, MM-U62 punkt 5, OV-U115 punkt 21 | Hvert av dem må prøves på nytt når vedtaket føres. Det er ikke gjort her |
| OV-U150 | Punkt 2 («så lenge saken ikke er stengt») og punkt 7 («en stengt sak») | Gjelder også en avsluttet sak |
| VS-U146, «Endret innhold» | Raden om GR-U41 punkt 3 og 4 | Faller |
| GR-U40 | Punkt 9 og 10 | Gjelder også det samme forholdet etter at saken er avsluttet, med forespørselen som unntak i punkt 10 |
| EO-U76 | Lesningen om at en KOE som bestrider, tas opp igjen | Faller. Ledd 4 står når bare et krav er trukket |
| HF-U35 punkt 9, EO-U49 punkt 8 og MM-U45 punkt 8 | – | Kan leses etter ordlyden igjen |

Seks rader i [tabellene](https://github.com/khjohns/endringsmeldinger/blob/b7a275f/docs/vedtaksregister/varslene-2026-12-25/tabeller.md) faller: SU-39, SU-39a, SU-43, GP-29, GP-30 og GP-31. Brukerforløpet [BF-57](../../domenetabell/brukerforlop/BF-57.md), om å ta opp igjen en avsluttet sak, skrives om til å starte en ny.

### I kjernen

A er bygd i dag (#3324). Med en sperre for avsluttede saker lagt inn ([`kjernen.patch`](kjernen.patch)) blir 73 av 5 064 tester røde. De fleste prøver at saken tas opp igjen, og én er arkitekturtesten som reagerer på selve patchen. Om lag 80 linjer kan slettes (anslag): `paaberopesPaaNytt`, `varsletPaaNytt`, `maaPaaberopesPaaNytt`, `tattOppIgjen` og stedene som bruker dem. En del av dem faller uansett når dokumentene slutter å virke.

### Symptomene i bestillingen

| Symptomet | Faller i B |
| --- | --- |
| S2: et varsel alene etter et godtatt avslag | Ja |
| V10: et nytt avslag i en avsluttet sak | Ja |
| V21: et nytt avslag mens saken er åpen | Nesten. Saken er bare åpen etter HF-U35 punkt 10, og der gjelder hovedregelen om at et nytt svar må godtas på nytt |
| S5, V11 og spørsmål 58 | Avgjort av svaret på 58, uansett |
| S3 og V20: en godtatt innsigelse etter punkt 32.2 | **Nei.** De følger av HF-U35 punkt 10 |
| Datorettingen etter et trekk | Nei, men den er nå bare retting i en stengt sak, uten virkning |
| K-19: visningen når kravene er falt bort | Bare for SU-39. For SU-34 står den |

**Et mulig neste skritt:** Avslutter også den godtatte innsigelsen saken, faller to regler til (S3 og V20 med dem). Det endrer oppdragsgivers svar 6 B fra 26.11 og er ikke en del av dette spørsmålet.

## Forespørselen etter svaret på 58

Forespørselen gjelder nå ett varsel etter punkt 33.4 ([svaret](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8073696661)). Det passer godt med B: Bygger fristkravet i den nye saken på det gamle varselet, følger forespørselen med. Bygger det på et nytt varsel, kan BH spørre på nytt.

- **I modellen:** Forespørselen får varselet den gjelder. Om BH kan spørre, leses av om noe krav har bygd på varselet. Regelen S5, valget V11 og ett bevis faller. Vernet og innsigelsen etter punkt 33.6.2 avgrenses til dagene som bygger på varselet, så setningene om vernet må bevises på nytt. Det er ikke gjort her.
- **I teksten:** VS-U88 punkt 3, 6 og 7 og «høyst én» i beslutningsdelen endres, og V4 og «V4 og V3» i VS-U146. I B kommer setningen om den nye saken i tillegg. Den bør være med i A også, for hullet finnes der når TE starter en ny sak.

## Det sterkeste argumentet mot B

**En feil eller et ombestemt standpunkt kan rettes der den ble gjort i A, men ikke i B.** Et trykk på «Godta avslaget» kan ikke tas tilbake i saken. BH, som ikke gjorde feilen, må forholde seg til to saker om det samme forholdet. Og BH kan ikke selv åpne saken når de innser at avslaget var galt. Gjelder den svikt, en post i en EO eller en EO som alt er gitt på papir, må de vente på at TE starter en ny sak. Oppdragsgiver valgte dessuten A for to dager siden.

**Hvorfor det ikke avgjør:** Den som angrer, sender like mange brev i begge. Når BH er enig, har TE interesse av å starte den nye saken, og i A må de også sende kravet på nytt. Og det som er nytt siden 23.12, er at den nye saken ikke lenger koster TE varslene.

**Hva som ville endre anbefalingen:** at BH ofte ombestemmer seg etter et godtatt avslag. Det vet vi ikke. Da er D bedre enn både A og B.

## Verifikasjon og grenser

`./kontroller.sh <mappa med modellen på e86aabf>` kjører bevisene for B, forløpene i A og B, tillegg 1 og prøven av C på om lag halvannet minutt.

- **Kjørt:** Alle bevisene, 88 467 korte og 200 lange forløp for B. Forløp 1–7, 11 og 12. Kjernetestene med og uten sperren (5 064 grønne uten).
- **[`Regler.lean`](Regler.lean)** slår av én regel om gangen i A, B, C og E ([`brytere.patch`](brytere.patch)) og ser om noe endrer seg i de korte forløpene. Den fant de to første reglene i tabellen, og den tredje med lengde 4. Om lag en tredel av reglene blir ikke prøvd av så korte forløp, og for dem er bevisene grunnlaget.
- **Ikke i modellen:** To saker samtidig. Tillegg 1 er prøvd ved å gi den nye saken forespørselen, svaret og datoene fra den gamle. Forseringssaken, EO-en for flere saker, topicen og summene er lest og ikke kjørt.
- **Motpart:** En subagent uten samtalen prøvde B mot vedtakene og NS 8407. Forløp 13 og 14, avgrensningen av EO-en og fire av radene i vedtakstabellen kommer derfra, og er kontrollert mot vedtakene.
- **Ikke gjort:** D er ikke bygd i modellen. En annen språkmodell har ikke prøvd vurderingen. Rettspraksis er ikke lest. Hvor ofte en sak tas opp igjen, er ikke kjent.
