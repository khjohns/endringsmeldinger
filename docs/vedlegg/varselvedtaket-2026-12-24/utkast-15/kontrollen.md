# Kontrollen av utkast 15

25.12.2026, for [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462). Teksten står i [to vedtak](to-vedtak.md). **Lest og prøvd på papiret, ikke kjørt.** Modellen er først sammenlignet med teksten etter R1–R19. Rettspraksis og teori er ikke lest.

## Lengden

| | Tegn i alt | Punkter |
| --- | --- | --- |
| Utkast 14 | 17 994 | 25 og åtte rader |
| Utkast 15, `4f46830` | 11 928 | 18 og åtte rader |
| Utkast 15, etter den siste runden | 14 009 | 18 og åtte rader |
| Utkast 15, med R1–R19 og svar 48 og 49 | 16 024 | 19 og åtte rader, og designdelen |

Teksten er lengre enn målet på 12 000 tegn. Det som er lagt til, lukker steder der to lesninger ga ulikt utfall, eller er svarene 45 A, 46 A og 47 B.

**Strøket i den siste runden:** retten til å svare bare på varselet etter at kravet er sendt (47 B), at et varsel fra før pålegget avvises (46 A), henvisningen til to andre vedtak for rekkefølgen, eksempelet i 11, og setninger som gjentok andre punkter i 3, 4, 6, 7, 10, 14, 15, 16 og 18, i V8 og over tabellen.

**Strøket med R1–R19:** hva skjemaet spør om og viser (2, 4 og 12), eksempelet med 350 000 kr (3), at brevet følger reglene for andre brev (3), at byggherren først kan legge til noe etter påberopelsen (2, OV-U142 står), at påberopelsen selv kan brukes som varsel etter punkt 33.4 og 34.1.2 (9), og at feil form ikke er en innsigelse (14). De fire første er design eller følger av andre regler.

## Prøven

Forløpene og fasiten ble pushet før teksten ble prøvd (`0f1e685`), og de nye forløpene før teksten ble rettet etter dem (`fa75192`). Hver leser fikk bare teksten og forløpene. «Usikre» er forløp med minst ett usikkert delspørsmål. Leserne A, B og C er samme modellfamilie og teller som én.

| Runde | Leser | Forløp | Feil | Usikre | Motstrider |
| --- | --- | --- | --- | --- | --- |
| 1, `120f9fe` | A (Claude) | 38 | 0 | 7 | 5 |
| 1 | B (Claude) | 38 | 1 (N13 b) | 9 | 5 |
| 2, `0bc7006` | C (Claude) | 45 | 1 (N13 b) | 8 | 3 |
| 2 | D (Codex gpt-6.3-astra) | 45, og 8 av dem på nytt | 0 | 6 | 5 |

Utkast 14 hadde 0–1 feil, 8–13 usikre av 59–73 forløp og 5–6 motstrider i de fulle rundene. Forløpene er ikke de samme, så tallene kan bare sammenlignes grovt. **Rettet:** Antallet forløp sto som 41 og 48. Telt i commitene er det 38 og 45.

- **N13 b:** B og C svarte at totalentreprenøren ikke trenger å godta når byggherren frafaller innsigelsen. Punkt 12 sier det nå uttrykkelig.
- Alle de usikre stedene hos C er rettet etterpå, i «Felles» og punkt 2, 7, 10, 12, 13, 15 og 17 og under tabellen. De er prøvd i runde 3.

### Svarene fra Codex, rettet mot fasiten

Codex svarte på alle forløpene ut fra `c2ff705`, og på N5, N7, N8, N20, N24, F25, F36 og F73 på nytt ut fra `0bc7006`. For de åtte gjelder det siste svaret. **Ingen svar var feil.** «Mangler» er delspørsmål der Codex ikke fant svaret i teksten.

| Forløp | Codex | Utfallet |
| --- | --- | --- |
| N8 d og F36 a | Usikker: Kan et brev som varslet etter én bestemmelse, brukes etter en annen? | Ulikt utfall. Rettet i 8 og 9 |
| N16 b | Usikker: Er innsigelsen fra e-posten ny når BH har svart uten den? | Ulikt utfall. Rettet i 13 |
| N25 | Usikker: 2, 11 og 17 viser til ulike måter å rette datoen på | Ulikt utfall. Rettet i 2, 11 og 17 |
| F24 c | Usikker: Gjelder innsigelsen den nye kravposten? | Ulikt utfall. Rettet i 12 |
| F77 a | Usikker: Kan TE vise til et varsel fra en annen? | Ulikt utfall. Rettet i 14 |
| F13 b | Mangler: Hvor fordeles dagene? | Sto ikke i `c2ff705`. Står i 2 nå |
| N14 e | Mangler: Er BH bundet av de 400? | Ikke et hull. Partene avgjør det |
| N20 | Mangler: Må BH godkjenne alle dagene når ingen innsigelse fører fram? | Ikke et hull. BH velger selv. Rekkefølgen står nå i 15 |

De fem motstridene er 12 mot 16, 15 mot 16, 15 mot V8, 11 mot 17 og 8 mot 9. Alle er rettet: 12 og 15 gjelder nå svaret på kravet, og V8 er unntatt i 15.

Svarene fra Codex står i [8067627016](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067627016) og [8067627216](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8067627216).

## Den siste runden

Tallene er delspørsmål. Alle leserne var nye og fikk bare teksten og forløpene. Fasiten ble pushet før svarene ble lest.

| Runde | Leser | Forløp | Delspørsmål | Feil | Usikre | Mangler |
| --- | --- | --- | --- | --- | --- | --- |
| 3, `197698b` | E (Claude) | Alle 50 | 129 | 0 | 0 | 0 |
| 3 | F (Codex gpt-6.3-astra) | Alle 50 | 129 | 0 | 1 | 0 |
| 3 | G (Claude) | C1–C10 | 31 | 1 | 16 | 2 |
| 3 | H (Codex) | C1–C10 | 31 | 0 | 11 | 6 |
| 4, `b369fc8` | I (Claude) | 23 berørte | 65 | 0 | 7 | 0 |
| 4 | J (Codex) | 23 berørte | 65 | 0 | 5 | 2 |

- **[De ti forløpene fra Codex](forloep-codex.md) fant det våre egne ikke fant.** Leserne var usikre på eller manglet over halvparten av svarene, mens de samme modellene nesten ikke var usikre på forløpene økta selv hadde skrevet.
- **Feilen (C5 b)** var et hull: Byggherren kan svare for hver grunn når en kravpost har flere (VS-U134). Setningen hadde falt ut, og står nå i 15.
- **Hintene til C1–C10:** Den første kommentaren fra verktøyøkta hadde med hva forløpene prøver. Skriptet kuttet den ved overskriften, og hintene ble lest etter at fasiten var pushet (`c29e694`).
- **Motstrider, uklare ord og hull leserne pekte på:** E 6, F 12, I 9 og J 7. Leserne ble bedt om et forløp der lesningene gir ulikt utfall. De som gjorde det, og som ikke er avgjort i et annet vedtak, er rettet.
- **Etter runde 4** er sju steder rettet med noen få ord, i 7, 11, 12, 13 og 15 og i V4: godtakelse etter et bytte av varsel, et nytt svar etter en enighet, frafall for én kravpost, delene av beløpet, de neste innsigelsene, rettinger i en stengt sak, og hvilken forespørsel fristen regnes fra. **De er ikke prøvd på en ny leser.**
- **Ikke rettet:** Om avsenderen på et varsel følger en rettet avsender på dokumentet (C10 d), og om e-posten vises ved det siste kravet når den gjaldt et eldre (C1 a). Begge gjelder visningen, og utfallet er det samme.
- **Motstrider leserne pekte på, som andre vedtak løser:** beløpet når totalentreprenøren godtar et svar med en innsigelse (KA-U88 punkt 7), og hvilke utgifter som er påløpt (byggherren oppgir beløpet, og løsningen avgjør det ikke).

## Sammenligningen med modellen

To lesere sammenlignet teksten i `4eb3e672` med reglene i [modellen](https://github.com/khjohns/endringsmeldinger/blob/e058f91/docs/vedlegg/bevis-hele-brev-2026-12-25/README.md), hver for seg og uten fasiten: en Claude-subagent og Codex (gpt-6.3-astra, [svaret](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8069277634)). Hver ulikhet er prøvd mot svarene. **Teksten er rettet etterpå og ikke lest av nye lesere.**

| Regel | Hvem | Ulikheten | Utfallet |
| --- | --- | --- | --- |
| 39 og 40 | Begge | TE har godtatt hele beløpet med en innsigelse, og BH godkjenner så hele kravet uten | **Teksten rettet** (12, svar 21 B): TE må godta på nytt |
| 16 | Begge | Kravet som bygget på varselet, er trukket. Kan BH svare bare på varselet? | **Teksten rettet** (16): Ja. Grunnen i svar 47 B er at varselet virker på kravet, og da står det ikke noe krav |
| 17 | Begge | Dagen TE ble klar over utgiftene, er senere enn varselet | **Teksten rettet** (17): Bare senere enn brevet avvises, som i VS-U86 punkt 12a. Ingen svar endret det |
| 20 og 26 | Claude | 300 000 kr når den første innsigelsen fører fram, og 200 000 kr når bare den neste gjør det | **Teksten rettet** (15, R9): Intet tall kan være bedre enn det neste |
| 20 | Codex | Fire tall når varslene etter 34.1.3 og 34.3.3 begge kom for sent | Ikke avgjort av svarene. Spørsmål 50 |
| 25 b | Codex | BH avslår regningsarbeid uten et beløp | **Teksten rettet** (15): BH godkjenner eller avslår oppgjørsformen |
| 38 | Begge | Hvilket beløp gjelder når TE godtar innsigelsen? | **Teksten rettet** (12, svar 30) |
| 28 | Begge | TE krevde dager før forespørselen | Teksten er riktig (VS-U88 punkt 6). Modellen mangler unntaket |
| 13 | Begge | TE sier ikke hvilket varsel etter 34.1.3 kravet bygger på | Teksten er riktig (L5). Modellen krever ikke valget |
| 16 | Begge | BH svarer bare på varselet uten å ha en innsigelse | Teksten er riktig (VS-U109 og VS-U110). Modellen mangler sperren |
| 17 | Begge | TE bytter til et varsel som er nyere enn kravet | Teksten er riktig (17). Modellen kontrollerer bare mot brevet |
| 21 | Begge | Formen | Teksten er riktig (R16). Rad 21 i modellen er alt ført i #3498 |
| 3, 12, 14, 24 og 44 | Én | Flere varsler i ett brev eller i én kravpost, bytte for påberopelsen, og en rettet dato i en stengt sak | Ordlyden i tabellen, eller sagt i README at det ikke er med. Teksten er riktig |

Leserne fant også steder der teksten sa to ting: definisjonen av sammenfall mot 12, V8 mot 12, og 11 og 13. De er rettet.

## Kontrollene

| Kontrollen | Resultatet |
| --- | --- |
| Tabellen og punktene mot NS 8407 og konkurransegrunnlaget del II, og de 418 kontraktsradene | 2 feil og 8 hull. Rettet. Spørsmål 46 er besvart, og et varsel fra en sideentreprenør kan byggherren gjøre innsigelse mot (14). 263 rader gjelder ikke temaet |
| [De 442 normene](regellista.md) | 9 rader med 5 hull. Rettet |
| [De andre vedtakene](endres.md) | 11 motsigelser. Ti er rettet eller ført, og én gjelder byggerekkefølgen |

Bestemmelsene om varslene (punkt 5, 12.2.2 og 31.3–34.4) er også lest av økta som skrev teksten. Varselet etter 33.4 og 34.1.2 er nå varselet om at totalentreprenøren *vil kreve* fristforlengelse eller vederlagsjustering, og ikke «varselet om forholdet».

## Den uavhengige kontrollen av `endres.md`

To nye lesere uten øktas samtale har prøvd de fire vedtakene (62 rader) og de 88 tilleggene mot registeret. Alle punktene og tilleggene har en rad. 53 og 78 var uten anmerkning. **Ingenting i del 2 av lista ble opphevet ved et uhell.** 18 funn er prøvd mot registeret og rettet. De viktigste:

| Funnet | Rettelsen |
| --- | --- |
| Et varsel sendt fra løsningen har datoen det ble sendt, og totalentreprenøren kunne oppgi en annen | 10 og 17 |
| Kravposter fra et krav som er trukket eller falt bort, kan tas med igjen (VS-U137 punkt 22) | Må inn i OV-U115 punkt 21 |
| Hvordan kunnskapsdatoen etter 34.1.3 endres (VS-U86 punkt 12b og 14) | 17, og må inn i MM-U59 punkt 12 |
| MM-U67 skulle oppheves, og MM-U30, MM-U63 og VS-U95 endres | Rettet i tabellen |
| En kravpost kan bygge på flere varsler (VS-U135) | 9 og 15 |
| Byggherren tar ikke stilling til et varsel etter 34.1.2 ved en endring (OV-U15) | «V5» under tabellen |

De 83 andre vedtakene i `endres.md` er ikke kontrollert på nytt, unntatt VS-U58, VS-U93 og de funnene viste til.

## Hva som er forenklet

- Regelen om hva som er det første varselet, er borte. Totalentreprenøren sier det selv.
- Reglene om hva som skjer med innsigelsen ved en ny versjon, et nytt varsel, en ny kravpost, et trekk og et svar som tier, er blitt én: Byggherren svarer på nytt.
- Et uendret antall dager i en ny versjon trenger ikke en egen regel lenger.
- Rekkefølgen, virkningen og fullmakten for det som legges til, er borte.
- L3 står i det første vedtaket, fordi regelen gjelder dokumenter. Lista hadde den i det andre.
- Varsler fra en sideentreprenør (K4) er ikke tatt med. Totalentreprenøren kan vise til dokumentet, og byggherren kan gjøre innsigelse.

## Lesninger som ikke er oppdragsgivers ord

| Punkt | Lesningen |
| --- | --- |
| 3 | Endrer parten et standpunkt fra dokumentet, er det nytt i brevet. Forslaget i presiseringen av 38 A |
| 9 | Et brev som varslet etter én bestemmelse, kan brukes etter en annen. Det gjelder ikke påberopelsen (R6) |
| 11 | Det korte brevet brukes også for å rette datoen på varselet |
| 15 | Innsigelsen etter 34.1.2 gjelder kravpostene som bygger på varselet, og ikke alltid hele kravet. Følger av L5, men endrer OV-U89 punkt 11 og OV-U115 punkt 23 |
| 13 | Datoen for en innsigelse fra en e-post eller et innlegg vises også når byggherren har svart uten den i mellomtiden, til et brev har sagt at den er frafalt |
| 15 | Byggherren kan svare for hvert varsel når en kravpost bygger på flere etter samme bestemmelse, og delene legges sammen. VS-U134 sier det for 34.3.3. Her gjelder det alle (L6) |
| V4 | Har byggherren bedt om dagene på e-post, sperrer ikke løsningen innsigelsen etter 33.6.1 |
| V6 | Nye utgifter kan varsles for seg (svar 11 A, 25.12) |

## Usikkert

- **Skjemaet for ny endringsordre er ikke bygget (OV-U127).** Orkestratoren har avklart at det må ta imot en endringsordre på papir før den første ekte saken (#3000). Til da er den et dokument.
- **EO-U66, EO-U68 og EO-U70 oppheves av L1.** Krevde totalentreprenøren et fast beløp på e-post mot et fradrag, og godtar ikke skjemaet fast beløp, må beløpet skrives i begrunnelsen.
- **33.6.2:** Et krav om dager på e-post stopper ikke forespørselen. Etter kontrakten kan byggherren bare be om dagene så lenge kravet ikke er fremmet. Partene må avklare det selv.
- Mellomoppgaver og designrader som mangler et hjem, står nederst i [endringene](endres.md).

## Ikke kontrollert

- R1–R19 og rettelsene etter sammenligningen er ikke prøvd på nye lesere, og de nye forløpene N34–N41 er ikke besvart av noen.
- Kontrollen mot tegningene er gjort av økta som skrev teksten.
- Rettelsene i den siste runden er ikke kontrollert på nytt mot de 418 kontraktsradene. Radene de berører i de 442 normene, er rettet av økta.
- Rettelsene i `endres.md` etter den uavhengige kontrollen er ikke kontrollert av en ny leser.
- Koden er ikke lest.
