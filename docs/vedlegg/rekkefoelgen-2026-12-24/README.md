# Prøven: de samme brevene i ulik rekkefølge, mot en uavhengig fasit

Prøvekode til [#3425](https://github.com/khjohns/endringsmeldinger/issues/3425), 24.12.2026. Ikke produksjonskode, og
grenen skal ikke merges. Kjernen er `main` på `696a69d`. Bygger på den første prøven (`claude/proeve-utsagn-med-dato-3425`).

| Fil | Hva |
| --- | --- |
| `fasit.ts` | Fasiten, skrevet av utkast 9 og vedtakene. Importerer ingenting, og fikk sin egen commit (`6d6fe50`) før noen utgave var kjørt |
| `fasit.test.ts` | Fasiten mot eksempler der svaret står i kilden |
| `brevsett.ts`, `brevsett-1.json`, `brevsett-2.json`, `brevsett-3.json` | De faste brevsettene, med rekkefølgene og fasiten. A: alle brevene er lagt til. B: ett eller to er lagt til, og resten er sendt fra løsningen. C: som A, med flere brev samme dag |
| `tell.py` | Teller resultatene |
| `resultater/` | Resultatene, ett sammendrag for hver utgave |
| `kjerne/tester/rekkefoelgenproeve.ts`, `.test.ts` | Kjører forløpene i kjernen |
| `kjerne/tester/moteksemplene.proeve.test.ts` | Moteksemplene fra Codex, og to til |
| `kjerne/utledning/etterdagen.ts` | Utgavene. `KJERNEMODUS` velger |

## Bruk forløpene med en annen modell

JSON-filene trenger ingenting fra kjernen. Hver av dem er en liste med 1200 forløp (500 A, 500 B og 200 C).

```ts
import { readFileSync } from 'node:fs';
import type { Forloep } from './brevsett.ts';
import type { Fasit } from './fasit.ts';
const forloep = JSON.parse(readFileSync('brevsett-1.json', 'utf8')) as (Forloep & { fasit: Fasit })[];
for (const { id, brev, rekker, fasit } of forloep)
  for (const rekke of rekker) {
    const lagtTil = rekke.map((navn) => brev.find((b) => b.navn === navn)!);
  }
```

**Skal modellen være en uavhengig fasit, bør den skrives og kjøres før noen leser `fasit` eller `fasit.ts`.**

| Felt | Betyr |
| --- | --- |
| `dag` | Dagen i oktober brevet ble sendt. `utenfor: true` betyr at det er lagt til etterpå |
| `gjelder` | Navnet på brevet det svarer på, godtar eller trekker. `start` er den første påberopelsen |
| `tall` | Det som er krevd eller godkjent, i kroner for vederlaget og dager for fristen. Er tallene like, er hele kravet godkjent |
| `varselet` | Det byggherren sier om varselet etter punkt 33.4 i svaret på fristkravet. `taust` er at svaret ikke nevner det |
| `rekker` | Rekkefølgene brevene legges til i. Den første er den de ble sendt i |
| `fasit.aapent` | Er lista ikke tom, gir ikke fasiten svar på forløpet, og resten av `fasit` skal ikke brukes |
| `fasit.<spor>.enige` | Det partene er enige om, eller `null`. Forholdet er et eget spørsmål |

Dette står ikke i lista: Påberopelsen `start` og varselet etter punkt 33.4 er sendt fra løsningen 2. oktober. Hvert fristkrav bygger på
det varselet. Hvert vederlagskrav har én kravpost, den samme i alle versjonene, og byggherren har aldri en innsigelse mot varselet for det.

**Fasiten er skrevet før svaret fra oppdragsgiver 24.12 i #3462.** Forløpene der beløpet er godtatt mens innsigelsen er åpen, er åpne i
fasiten, men har nå et svar i utkastet: «enige om beløpet hvis varselet kom i tide». Fasiten er ikke endret etter målingen.

## Kjør prøven

```bash
node docs/vedlegg/rekkefoelgen-2026-12-24/brevsett.ts     # lager de samme brevsettene igjen
npx vitest run --root docs/vedlegg/rekkefoelgen-2026-12-24
KJERNEMODUS=b SETT=A DEL=0/10 UT=/tmp/r/b-A-0.json npx vitest run kjerne/tester/rekkefoelgenproeve.test.ts
python3 docs/vedlegg/rekkefoelgen-2026-12-24/tell.py /tmp/r -v
KJERNEMODUS=b npx vitest run --silent=false kjerne/tester/moteksemplene.proeve.test.ts
```

| `KJERNEMODUS` | Utgaven |
| --- | --- |
| `av` | Dagens kjerne |
| `a` | Vurderingen og utregningen i et svar lagt til regnes på nytt av det som var sendt den dagen |
| `b` | Som a, og svar og aksepter lagt til leses på plassen etter dagen de ble sendt |
| `c` | Avsenderen sier hvilket brev som erstattet det, og det leses foran det |
| `ca` | c og a sammen |
| `d` | Som a, og alle brevene leses etter dagen de ble sendt |

I b, c og d stopper ikke en kontroll av et brev *fra løsningen* saken når kontrollen ikke holder i den nye rekkefølgen.
Slike kontroller telles og skrives ut av `tell.py -v`. Kontrollene av brev som er lagt til, er på.

Leseren av resultatet ble rettet én gang etter første kjøring: Merkelappen «subsidiært» sammenlignes ikke når byggherren
har gjort en innsigelse, fordi teksten da bruker ordet om innsigelsen. Fasiten er ikke endret etter at utgavene ble kjørt.

## Den lille rettingen (e2)

`liten-retting.diff` legges på #3482 (`31491ea` flettet inn i `696a69d`). `e0` i resultatene er den samme uten endringen i
`godtattAvslag`. e0 ble laget etter å ha sett det første settet, og e2 etter å ha sett det andre. Det tredje settet er laget
etterpå og er ikke brukt til å rette noe. Frøene er 34250, 991 og 992 (`node brevsett.ts <frø> <fil>`), for `brevsett-1.json`, `-2` og `-3`.

## Årsakene

`aarsakene.ts` tar bort én mulig årsak fra forløpene som avviker i dag, og `aarsakene.py` teller hva som står igjen. T1–T3 tar bort like
mange tilfeldige brev, for færre brev gir også færre avvik.

## Feilinnføringene

m1: et eldre krav blir gjeldende. m2: et krav sendt etter aksepten faller også bort. m3: enigheten gjelder også etter en ny
versjon av kravet. m1 og m2 gir mange feil i andre rekkefølger, og m3 i den riktige rekkefølgen, så målingen fanger alle tre.
