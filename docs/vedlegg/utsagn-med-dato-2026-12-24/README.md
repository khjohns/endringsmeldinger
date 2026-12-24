# Prøven: saken som en mengde utsagn med dato

Prøvekode til vurderingen i [#3425](https://github.com/khjohns/endringsmeldinger/issues/3425), 24.12.2026.
Ikke produksjonskode, og grenen skal ikke merges. Bygger på `main` (`696a69d`).

`KJERNEMODUS` velger hvordan kjernen leser saken (`kjerne/utledning/etterdagen.ts`):

| Modus | Hva den gjør |
| --- | --- |
| `av` | Dagens kjerne |
| `sortert` | Leser brevene i den rekkefølgen de ble sendt |
| `relasjoner` | I tillegg leses `erstatter` og `paaberopelse` på nytt av saken før brevet |
| `toklokker` | I tillegg kontrolleres brevene i den rekkefølgen de ble lagt til, som i dag |
| `nylest` | I tillegg regnes vurderingen i et svar lagt til på nytt, i stedet for å fryses |
| `dagen` | I tillegg prøves et brev som legges til, mot saken slik den sto dagen det ble sendt. Uten kontrollen i journalens rekkefølge |

```bash
# Tilfeldige forløp med opptil seks brev, i opptil åtte tilfeldige rekkefølger. SAMMEDAG=s gir brev fra samme dag
KJERNEMODUS=dagen FROE=11 SEKUNDER=50 UT=/tmp/ut.json npx vitest run kjerne/tester/utsagnmeddato.test.ts
# Forløpene i #3448, #3449, #3450 og #3481
npx vitest run kjerne/tester/utsagnmeddato-issuene.test.ts --reporter=verbose
# De faste journalene
node kjerne/tester/utsagnmeddato-journalsett.ts nylest
# Kjernetestene
KJERNEMODUS=nylest npx vitest run kjerne/tester --exclude '**/utsagnmeddato*'
```

[Testene som er røde med `nylest`](roede-tester-nylest.txt) er listet for seg.
