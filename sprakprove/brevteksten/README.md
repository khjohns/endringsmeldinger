# Prøven av hva brevteksten bygger på (#3486)

Prøvekode til vurderingen i [#3486](https://github.com/khjohns/endringsmeldinger/issues/3486). Den skal ikke flettes.

- [`setningene.md`](setningene.md): hver setning og hvert tall i brevene, med gruppen.
- `funnene.test.ts`: forløpene der brevet er feil i dag. `it.fails` er grønn så lenge brevet er feil.
- `rekkefoelgen.test.ts`: de samme eldre svarene lagt til i alle rekkefølger, og det neste brevet sammenliknet.
- `forloep-*.test.ts`: de andre forløpene som er kjørt. De skriver brevene til fila i `UT` og prøver ikke noe selv.
- `forslaget.ts`: regelen og tekstene i forslaget, lest bare av journalen. `forslaget.test.ts` prøver dem mot
  alle rekkefølgene av to og tre eldre svar og mot forløpene i skissen.
- [`skisse/`](skisse/): dagens skjema og brev ved siden av forslaget, på 390 og 1440 px. `BF-90`–`BF-93` er
  forløpene. Kopier dem til `docs/domenetabell/brukerforlop/`, og kjør `node kjerne/tester/brukerforloep.ts --skriv`
  før `node sprakprove/brevteksten/skisse/skisse.mjs`. Fjern dem igjen etterpå.

```bash
npx vitest run --project node sprakprove/brevteksten/funnene
UT=/tmp/brevene.txt npx vitest run --project node sprakprove/brevteksten
```
