# Prøveoppsettet for modellen (#3462)

Forsøkskode til trinn 2 og 4. Ikke en del av løsningen, og ikke ment for merge.

| Fil | Hva |
| --- | --- |
| `rader.jsonl` | 159 forløp hentet fra testene av beslutningstabellene på `ca3c2b8`, med utfallet i raden |
| `fasit.ts` | Kopi av `kjerne/tester/innsigelsesfasit.ts` på `ca3c2b8`, der nøkkelen kan byttes (`V`) |
| `noeklene.ts` | Trinn 2: dagens regel mot andre nøkler |
| `alt.ts` | Alternativet: innsigelsen følger varselet. Skrevet uten reglene i fasiten |
| `alternativ.ts` | Alternativet mot radene, uten punkt 34.4 |
| `egne-forloep.ts` | Tolv forløp laget for å velte alternativet |

```bash
node --experimental-strip-types noeklene.ts
node --experimental-strip-types alternativ.ts
AVGR="med forbehold" node --experimental-strip-types alternativ.ts
KJENT=1 node --experimental-strip-types alternativ.ts
node --experimental-strip-types egne-forloep.ts
```

- `AVGR="med forbehold"`: Svaret følger varselet til en ny kravpost bare når byggherren har svart for hele
  varselet, og grunnen er oppgitt.
- `KJENT=1`: Hver kravpost får en oppgitt grunn, én for hvert varsel. Da ser forløp der den samme grunnen er varslet to
  ganger, ut som to grunner.
- Utfallene: `STÅR` med brevet innsigelsen først sto i, `SPØR` når byggherren må ta stilling, `NYTT` for et ubesvart
  varsel uten en eldre innsigelse, og `-` når ingen innsigelse gjelder.
- Enigheten, rettede datoer og svar som legges til uten å nevne varselet, er ikke med i oppsettet.
