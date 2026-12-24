# Prøven av om vedtaket er entydig

Resultatet står i [entydig.md](../entydig.md), og modellen med bevisene i [modellen.md](../modellen.md). Krever Node 22, uten bygging.

```bash
./proev-alt.sh        # alt under, unntatt kjernen. Feiler når noe ikke stemmer
```

| Fil | Hva |
| --- | --- |
| `format.ts`, `bestilling-leser.md` | Formatet og bestillingen leserne får, sammen med vedtaket |
| `leser-a.ts`, `leser-b.ts` | De uavhengige lesningene fra siste runde |
| `modellen.ts` | Modellen slik økta mener den. Ikke en uavhengig lesning |
| `forloep.ts`, `kjoer.ts`, `alle.sh` | Lager forløpene, sammenligner to lesninger og prøver kravene |
| `eksempler.ts` | Radene i [eksemplene](../eksempler.md) |
| `radene.ts`, `rader.jsonl`, `dagens-fasit.ts` | De 121 radene fra beslutningstabellene, mot dagens regler |
| `proev-proeven.ts` | Legger inn én feil om gangen, og viser at den blir fanget |
| `utfallet.ts` | Hvor ofte en kravpost ikke er avklart, og hvorfor |
| `kjernen.ts`, `kjernen.proeve.ts`, `kjernen.config.ts` | De samme forløpene i dagens kjerne. Kommandoen står øverst i `kjernen.proeve.ts` |

**Endres vedtaksteksten,** rettes `modellen.ts` og eksemplene, og nye lesere får bestillingen. En leser som har sett en eldre runde, er ikke uavhengig.
