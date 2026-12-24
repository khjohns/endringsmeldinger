# Prøven: de samme brevene i ulik rekkefølge, mot en uavhengig fasit

Prøvekode til [#3425](https://github.com/khjohns/endringsmeldinger/issues/3425), 24.12.2026. Ikke produksjonskode, og
grenen skal ikke merges. Kjernen er `main` på `696a69d`. Bygger på den første prøven (`claude/proeve-utsagn-med-dato-3425`).

| Fil | Hva |
| --- | --- |
| `fasit.ts` | Fasiten, skrevet av utkast 9 og vedtakene. Importerer ingenting, og fikk sin egen commit (`6d6fe50`) før noen utgave var kjørt |
| `fasit.test.ts` | Fasiten mot eksempler der svaret står i kilden |
| `brevsett.ts`, `brevsett.json` | De faste brevsettene og rekkefølgene. A: alle brevene er lagt til. B: ett eller to er lagt til, og resten er sendt fra løsningen. C: som A, med flere brev samme dag |
| `tell.py` | Teller resultatene |
| `resultater/` | Resultatene, ett sammendrag for hver utgave |
| `kjerne/tester/rekkefoelgenproeve.ts`, `.test.ts` | Kjører forløpene i kjernen |
| `kjerne/tester/moteksemplene.proeve.test.ts` | Moteksemplene fra Codex, og to til |
| `kjerne/utledning/etterdagen.ts` | Utgavene. `KJERNEMODUS` velger |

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
