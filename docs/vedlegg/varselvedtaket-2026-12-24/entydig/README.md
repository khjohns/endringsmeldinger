# Prøven av modellen og av om vedtaket er entydig

Resultatet står i [entydig.md](../entydig.md), og modellen med bevisene i [modellen.md](../modellen.md). Krever Node 22, uten bygging.

```bash
./proev-alt.sh        # alt under, unntatt kjernen. Feiler når noe ikke stemmer
```

| Fil | Hva |
| --- | --- |
| `format.ts`, `bestilling-leser.md` | Formatet og bestillingen leserne får, sammen med vedtaket |
| `leser-a.ts`, `leser-b.ts` | De uavhengige lesningene fra siste runde |
| `utsagn.ts`, `saken.ts` | Modellen for hele saken: de tre slagene utsagn, og definisjonene. Ikke en uavhengig lesning |
| `modellen.ts` | Oversetter forløpene til leserne til utsagn, og svaret tilbake |
| `fasit.ts`, `hele.ts`, `reglene.ts` | Fasiten for forholdet, trekk og lukking, kjørt med reglene A, B, C og D |
| `egenskaper.ts` | Egenskapene for hele saken, på alle forløp med opptil fire brev |
| `oppgjoeret.ts`, `omdoept.ts` | Kravposter etter enhetspriser og regning, og at verdien på et svar ikke trenger å være et tall |
| `automat.ts` | Ett spørsmål om gangen som en automat |
| `moteksempler.ts` | Moteksemplene fra Codex og bestillingen |
| `forloep.ts`, `kjoer.ts`, `alle.sh` | Lager forløpene, sammenligner to lesninger og prøver kravene |
| `eksempler.ts` | Radene i [eksemplene](../eksempler.md) |
| `radene.ts`, `rader.jsonl`, `dagens-fasit.ts` | De 121 radene fra beslutningstabellene, mot dagens regler |
| `proev-proeven.ts` | Legger inn én feil om gangen, og viser at den blir fanget |
| `utfallet.ts` | Hvor ofte en kravpost ikke er avklart, og hvorfor |
| `kjernen.ts`, `kjernen.proeve.ts`, `kjernen.config.ts` | De samme forløpene i dagens kjerne. Kommandoen står øverst i `kjernen.proeve.ts` |

**Endres vedtaksteksten,** rettes `saken.ts` og eksemplene, og nye lesere får bestillingen. En leser som har sett en eldre runde, er ikke uavhengig.
