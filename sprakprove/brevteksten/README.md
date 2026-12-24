# Prøven av hva brevteksten bygger på (#3486)

Prøvekode til vurderingen i [#3486](https://github.com/khjohns/endringsmeldinger/issues/3486). Den skal ikke flettes.

- [`setningene.md`](setningene.md): hver setning og hvert tall i brevene, med gruppen.
- `funnene.test.ts`: forløpene der brevet er feil i dag. `it.fails` er grønn så lenge brevet er feil.
- `rekkefoelgen.test.ts`: de samme eldre svarene lagt til i alle rekkefølger, og det neste brevet sammenliknet.
- `forloep-*.test.ts`: de andre forløpene som er kjørt. De skriver brevene til fila i `UT` og prøver ikke noe selv.

```bash
npx vitest run --project node sprakprove/brevteksten/funnene
UT=/tmp/brevene.txt npx vitest run --project node sprakprove/brevteksten
```
