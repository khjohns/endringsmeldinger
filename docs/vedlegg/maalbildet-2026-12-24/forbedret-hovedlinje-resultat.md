# Den forbedrede hovedlinjen: resultatet

24.12.2026, trinn 5 i [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462). En vurdering med prøvekode. Ingenting er vedtatt. Forventningene og lesningene av reglene står i [`forbedret-hovedlinje.md`](forbedret-hovedlinje.md), pushet i `d63798c` før noe ble kjørt. HF er den forbedrede hovedlinjen, og M2 er modell 2 med det samme merket.

## Alle reglene, og hver av dem tatt bort

HF er kjørt med lesning 5b og 6b. [Utskriften](resultater/forbedret/samlet.txt) har 7a i alle kolonnene der ikke annet står.

| | M2 | HF, 7b | HF, 7a |
| --- | --- | --- | --- |
| 400 forløp: stille mot et brev | 0 | 0 | 0 |
| 400: dårligere tall for motparten uten et nytt brev | 51 | 22 | 42 |
| 400: summen endres | 84 | 35 | 55 |
| 352 tilfeller: dårligere tall for motparten uten et nytt brev | 56 | 28 | 44 |
| 352: motpartens godtakelse forsvinner | 12 | 0 | 0 |

| Regel | Når den tas bort | Kan den fjernes? |
| --- | --- | --- |
| 1 | De fire brevene, alt på e-post, gir 4 utfall i stedet for 1 | Nei |
| 2 | 94 av 352 i stedet for 44 dårligere tall (med 7a), og 18 godtakelser forsvinner | Nei |
| 3 | 9 av 400 er stille | Nei |
| 4 | Merket blir stående etter at parten har gått fra brevet | Nei |
| 5 | 20 av 352 eldre krav vises ikke som ubesvart | Nei. Lesning b er nødvendig |
| 6 | Ingen mål blir dårligere. Den gjør skade der den brukes, se under | **Andre setning, ja** |
| 7 | 7b gir nøyaktig det samme som uten regelen, fordi regel 3 alt gjør det | **Ja, for innsigelsen.** Setningen om nye brev beholdes |
| 8 | 53 av 400 i stedet for 42 (med 7a) | Som egen regel, ja. Den er en presisering av 2: «eldre etter dagen som nå er oppgitt» |

## Reglene som strider mot hverandre

- **7a mot 2:** BH legger til en innsigelse fra 6.10, og svaret fra 12.10 er taust om varselet. TE går fra 10 til 0 dager uten et nytt brev. Det er det hovedlinjen skulle hindre. All forskjell mellom 7a og 7b på de 352 kommer av innsigelsene (16).
- **6 mot 4, og mot svaret om at den som skrev brevet, avgjør:** TE har svart «ikke nå» på sin egen godtakelse av avslaget. BH viser til brevet, og kravet på 1 200 000 kr faller bort. I 36 av 352 tilfeller får avsenderen et dårligere tall slik.
- **6a mot at motpartens brev er dokumentasjon** (OV-U123 punkt 2 og 4): I 12 av 352 taper motparten på bare å ha lagt til det samme brevet.
- **5a mot det parten sa sist:** Kravet på 1 900 000 kr fra 25. mars vises som ubesvart, selv om TE godtok 400 000 kr 2. april.

## De fire brevene

TE krever 1 200 000 kr 3. mars. BH godkjenner 400 000 kr 20. mars. TE krever 1 900 000 kr 25. mars, og godtar 400 000 kr 2. april.

| | HF | M2 |
| --- | --- | --- |
| Alt på e-post, 24 rekkefølger | 1 utfall | 1 |
| Påberopelsen er sendt fra løsningen, 24 rekkefølger | 4, også etter at alle har svart | 1 |
| … bare de 4 der brevet det vises til, er lagt til først | 2 | 1 |
| … med regelen under | **1:** 400 000 kr, godtatt | **1:** 400 000 kr, godtatt |

M2 ga ett utfall, men et dårlig ett: 1 900 000 kr, ubesvart, med merke om godtakelsen.

**Regelen som mangler i begge:** *Godtar TE et svar, har TE gått fra kravene TE har sendt før godtakelsen på samme post.* Ingen av målene for de 752 andre tilfellene ble endret med alle reglene på. Den er en tolkning av hva TE har sagt, og må avgjøres av oppdragsgiver.

**Rekkefølgen betyr mer enn jeg skrev sist.** Da svarte alle på det siste kravet. Når et brev også kan vise til et eldre krav eller svar, gir HF flere utfall etter at alle har svart i 24 av 137 forløp, og i 20 med regelen over. 16 av de 20 er et trekk av et krav som alt er erstattet, og fire er et svar på et slikt krav. M2 gir alltid ett.

## Varselet for rigg og drift

TE varsler 3. mars på e-post, sender kravet fra løsningen 2. mai, og BH avslår posten som for sent varslet. TE legger til varselet. Utfallet er 0 kr, 150 000 kr hvis varselet kom i tide, i begge modellene og alle lesningene, til BH gir opp innsigelsen. Forskjellen er hva saken sier om varselet: Går det inn, står datoen som TEs opplysning. Blir det stående ved siden av, vises et merke som blir stående også etter at BH har gitt opp innsigelsen. **Varselet bør derfor gå rett inn.** Det endrer ikke tallet. At nye brev ikke sier «ikke varslet», følger da av seg selv, men brevteksten er ikke kjørt.

## Forventningene

V1, V2, V3, V4, V6 og V7 slo til. **V5 var feil:** HF ga ikke ett utfall etter at alle hadde svart. **V8** holdt: Med 7a er forspranget til M2 lite (42 mot 51).

## Grenser

Den samme leseren og de samme forenklingene som i [forrige prøve](tre-modeller-resultat.md#verifikasjon-og-grenser). Regel 5 og 6 er prøvd i en modell, ikke i skjemaer. Koden ligger i [`proeven/forbedret/`](proeven/forbedret/).
