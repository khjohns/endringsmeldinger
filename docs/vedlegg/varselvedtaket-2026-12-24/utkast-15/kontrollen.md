# Kontrollen av utkast 15

25.12.2026, for [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462). Teksten står i [to vedtak](to-vedtak.md). **Lest og prøvd på papiret, ikke kjørt.** Modellen er ikke lest, som bestilt. Rettspraksis og teori er ikke lest.

## Lengden

| | Tegn i alt | Punkter |
| --- | --- | --- |
| Utkast 14 | 17 994 | 25 og åtte rader |
| Utkast 15 | 11 928 | 18 og åtte rader |

De fire vedtakene som erstattes, er om lag 165 000 tegn med tilleggene.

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
- Alle de usikre stedene hos C er rettet etterpå, i «Felles» og punkt 2, 7, 10, 12, 13, 15 og 17 og under tabellen. **De rettede setningene er ikke prøvd på en ny Claude-leser.**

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

**Svakheten:** Den samme økta skrev forløpene, fasiten og teksten, og rettet svarene.

## Kontrollene

| Kontrollen | Resultatet |
| --- | --- |
| Tabellen og punktene mot NS 8407 og konkurransegrunnlaget del II, og de 418 kontraktsradene | 2 feil og 8 hull. Rettet, unntatt spørsmål 46 og sideentreprenøren. 263 rader gjelder ikke temaet |
| [De 442 normene](regellista.md) | 9 rader med 5 hull. Rettet |
| [De andre vedtakene](endres.md) | 11 motsigelser. Ti er rettet eller ført, og én gjelder byggerekkefølgen |

Bestemmelsene om varslene (punkt 5, 12.2.2 og 31.3–34.4) er også lest av økta som skrev teksten. Varselet etter 33.4 og 34.1.2 er nå varselet om at totalentreprenøren *vil kreve* fristforlengelse eller vederlagsjustering, og ikke «varselet om forholdet».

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
| 11 | Det korte brevet brukes også for å rette datoen på varselet |
| 15 | Innsigelsen etter 34.1.2 gjelder kravpostene som bygger på varselet, og ikke alltid hele kravet. Følger av L5, men endrer OV-U89 punkt 11 og OV-U115 punkt 23 |
| 16 | Etter en ny versjon kan byggherren igjen svare bare på varselet |
| V4 | Har byggherren bedt om dagene på e-post, sperrer ikke løsningen innsigelsen etter 33.6.1 |
| V6 | Nye utgifter kan varsles for seg (svar 11 A, 25.12) |

## Usikkert

- **Skjemaet for ny endringsordre er ikke bygget (OV-U127).** Til det er på plass, kan en endringsordre på papir bare ligge i saken som et dokument.
- **EO-U66, EO-U68 og EO-U70 oppheves av L1.** Krevde totalentreprenøren et fast beløp på e-post mot et fradrag, og godtar ikke skjemaet fast beløp, må beløpet skrives i begrunnelsen.
- **33.6.2:** Et krav om dager på e-post stopper ikke forespørselen. Etter kontrakten kan byggherren bare be om dagene så lenge kravet ikke er fremmet. Partene må avklare det selv.
- Mellomoppgaver og designrader som mangler et hjem, står nederst i [endringene](endres.md).

## Ikke kontrollert

- Rettelsene etter kontrollene er ikke kontrollert på nytt mot normene og kontraktsradene.
- Tabellen over de fire vedtakene og de 88 tilleggene er skrevet av økta og ikke kontrollert av en uavhengig leser.
- Koden er ikke lest.
