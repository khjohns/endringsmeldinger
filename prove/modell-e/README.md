# Prøven av modell E (#3373)

Ikke for merge. Dette er en prøve og måleskriptene fra vurderingen 23.12 i #3373.
Grenen slettes når modell E er bygget.

`modeller.ts` bytter radsikkerheten i en testbase:

- `skalar`: modell E. Hvert predikat i policyen kaller en skalar funksjon med `INLINE = OFF`,
  som kaller dagens regel uendret.
- `felt`: modell B, bare til sammenligning. Den er ufullstendig for godkjenneren.

`lagfil.ts` skriver modell E som en migrasjonsfil i `database/migrasjoner/`. Med den besto 12
testfiler i `server/tester` (738 tester).

| Skript | Hva det måler |
| --- | --- |
| `modellene.ts <paa\|av\|skalar>` | Prosessortiden for sending, saksliste, sak og jobb, med og uten planer |
| `begrenset.ts <paa\|skalar\|varm> <kjerner> <grense i ms> <sending\|levering>` | Det samme med begrenset prosessor |
| `setningene.ts` | Tiden og antall operatorer per setning |
| `ventinger.ts <kjerner> [jobb]` | Hvilken setning basen arbeider med underveis |
| `ett_predikat_til.ts <paa\|skalar> [ekstra]` | Marginen med ett oppslag til i `sak_synlig` |
| `skjermingen.ts <paa\|skalar>` | Sju tilfeller av tilgangen mot journalen |
| `stor_saksliste.ts <paa\|skalar>` | Sakslisten med 400 saker |

Kjør dem fra roten av repoet mot en egen container, for `begrenset.ts` og `ventinger.ts`
endrer grensen for prosessoren i containeren som `KONT` navngir:

```bash
KOE_SQLSERVER_PORT=14332 scripts/testbase/docker_sqlserver.sh start   # skriver ut KOE_SQLSERVER_TILKOBLING
KONT=koe-sqlserver-14332 node prove/modell-e/begrenset.ts skalar 0.06 15000 sending
KOE_SQLSERVER_PORT=14332 scripts/testbase/docker_sqlserver.sh stopp
```
