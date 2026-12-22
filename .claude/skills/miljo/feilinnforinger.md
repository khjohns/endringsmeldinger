# Feilinnføringene

Del av [miljø-skillen](SKILL.md): kommandoene for feilinnføringene, og en rød jobb i CI.

## Feilinnføringer

`node kjerne/tester/feilinnfoering.ts` kjører feilinnføringene for kjernen, i
parallelle kopier av treet med hver sin testbase. Én kjøring tar lang tid; start
den i bakgrunnen. Med `--ankre` kontrollerer den bare at teksten hver
feilinnføring bytter ut, finnes nøyaktig én gang, og at hvert mål er en del av
navnet på en test, lest med `vitest list`. Det tar sekunder, og
leveranseskillen sier når det kjøres. I CI fordeler workflowen `feilinnfoering.yml` dem på
jobbene i `matrix.del` og kjører dem om natta når kjernen, lagringstestene eller
verktøykjeden er endret, ved manuell start og på PR-er med etiketten
`feilinnfoering`.

En skyøkt kjører ikke hele samlingen for kjernen lokalt som del av leveransen: kjøringen tar lang tid, og økta mister kontekstcachen. Full
lokal kjøring brukes bare til å feilsøke en rød jobb i CI. `--ankre` kjøres fortsatt
lokalt. For serveren kjøres i stedet de ID-ene som gjelder endringen, mot en kopi av
arbeidstreet: `python3 server/tester/feilinnfoering.py /tmp/kopi S39 S40`.

Kjøres fra repoets rot, med SQL Server oppe og `KOE_SQLSERVER_TILKOBLING` satt.
`--ankre` trenger ikke basen.

Med `FEILINNFOERING_UTVALG=1` kjører hver mutasjon bare filene med målene sine, slik CI gjør på en PR og om natta. Uten den kjøres hele samlingen, som ved manuell start med `full_samling`.

### En rød jobb i CI

Slutten av loggen er SQL Server-loggen fra containeren, så den siste delen av loggen viser
ikke feilen. Oppsummeringen står lenger opp. Hent hele loggen som ren tekst med
`gh api repos/khjohns/endringsmeldinger/actions/jobs/<id>/logs > <fil>`.
`scripts/feilinnforingslogg.py` skriver bare ut hver feilinnføring som ikke ble oppdaget,
med endringen og grunnen:

```bash
python3 scripts/feilinnforingslogg.py <lagret fil>
```

Grunnen sier hva som skal rettes:

- `målet feilet ikke: <mål>`: målet består under mutasjonen, også om andre tester
  feilet. Prøver målet fortsatt feilklassen, eller har endringen fjernet det målet
  prøvde? Tas det ut, må et annet mål eller en ny test prøve feilklassen.
- `ikke en assertion: <test>`: en test i en fil med målene kastet en vanlig `Error`, ikke
  `AssertionError`. En slik feil i en annen fil står i linjen `utenfor målfilene` og
  avgjør ikke utfallet (#2108). I en bevis-sak er det en kontrollsak eller en forutsetning
  (`Forutsetning` i `kjerne/tester/kjoerer.ts`). Sjekk om kontrollen er blitt en
  forventning og skal ha `rolle: mal`.
- `suitefeil`: en testfil med målene feilet før testene kjørte, for eksempel på import.
- `tidsavbrudd`: kjøringen ble avbrutt to ganger; da er utfallet ikke avgjort.

Kjør deretter bare de ID-ene som feilet, med `FEILINNFOERING_UTVALG=1`, i bakgrunnen.
