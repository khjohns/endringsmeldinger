# Kjernen og modellen, ledd for ledd

Prøven av kjernen på `a7ec08a` og modellen i utkast 10 (`7585a25`) mot de to bildene i [grunnstrukturen](../grunnstrukturen-2026-12-24/README.md), 24.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462)). Resultatet står i kommentaren i issuet. Ikke vedtatt.

| Fil | Hva |
| --- | --- |
| [`forloep.md`](forloep.md) | Forløpene, ventet svar og spørsmålene. Lages av `forloep.ts` med `node skriv.ts`. 60 forløp ble pushet i `754d3c7`, før kjernen og modellen ble åpnet. T01 og T02 kom etterpå, og ingen forventning er endret |
| `kjernen.test.ts.txt` | Forløpene i kjernen. Legges i `kjerne/tester/ledd-for-ledd.test.ts` og kjøres med `LEDD_UT=<fil>` og `--silent=false` |
| [`modellen.proeve.ts`](modellen.proeve.ts) | Forløpene i modellen. Hvordan den kjøres, står øverst i fila |
| [`sammenlign.py`](sammenlign.py) | Sammenligner tallene og ordene. Teksten i «ventet» er lest av økta |

`sammenlign.py` viser også avvik som bare er måten svaret er skrevet på: «bortfalt» i kjernen er 0, navnet mangler når det er én kravpost, og leddet «forholdet» står i «under forutsetning». De er gått gjennom for hånd.

## Feilene som er lagt inn

Alle ble oppdaget av minst ett forløp:

- **I begge:** Forholdet hindrer ikke det som står under. For sent etter 33.4, 33.6.1, 33.6.2, 34.1.2 eller 34.1.3 gir ingen følge.
- **Bare i kjernen:** Et sammenfall forutsetter ikke forholdet. «Ikke hindret» gir ingen følge. En innsigelse faller bort når det neste svaret er taust.
- **Bare i modellen:** For sent etter 32.2 eller 34.3.3 gir ingen følge. 34.1.3 og 34.4 tar hele kravposten. En godtatt innsigelse gir ikke tap. Nei til forholdet godtas uten følge.

For sent etter 32.2 ble først oppdaget med T01. Innsigelsen var omstridt sammen med avslaget i E02, og ingen av de 60 hadde den alene.
