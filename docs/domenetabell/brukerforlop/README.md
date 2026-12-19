# Brukerforløpene

Et brukerforløp følger en hel sak fra én brukers side til den andres, som «BH
vurderer varslingen og beløpet, og TE leser svaret og tar stilling» (#1330).
Regelbevisene er bevis-sakene i
[`bevis-saker-maalmodell.json`](../bevis-saker-maalmodell.json). Et forløp kan vise til
dem, men henvisningen erstatter ikke kontrollene i forløpet.

[Dekningsoversikten](dekning.md) og startjournalene demoruta laster
(`startjournaler.json`), lages av forløpsfilene. Dekningsoversikten viser også, for hvert
vedtak og hver rad i domenetabellen, hvilke forløp og kontrollpunkter som viser til
den, så et endret vedtak kan følges til forløpene det berører:

```bash
node kjerne/tester/brukerforloep.ts --skriv
```

Vakttesten i `kjerne/tester/brukerforloep.test.ts` feiler når de ikke stemmer med
forløpsfilene, når en kilde ikke finnes i vedtaksfila eller domenetabellen, når en
forståelse mangler kilde, og når en bevis-sak ikke finnes. At et opphevet vedtak ikke står
alene som kilde, kontrollerer `docs/verktoy/vedtakshenvisninger.py`, som for koden.

## Formatet

Ett forløp per fil, `BF-<nummer>.json`, med ID-en som filnavn. ID-en endres ikke.

| Felt | Innhold |
| --- | --- |
| `tittel`, `brukerhistorie` | Hva brukerne gjør og forstår, med partene og handlingene |
| `status` | `kjørbar` eller `planlagt`. Et planlagt forløp har ingen steg, kjøres ikke og etterlignes ikke med en annen handling |
| `utgangspunkt` | `start` er et prefiks fra bevis-sakene eller `null`, og `beskrivelse` sier hvor saken står |
| `saker` | Valgfri. De andre sakene i prosjektet forløpet bruker, med `kode` («KOE-18», «EO-14») og `tittel` (#3057). Forløpets egen sak er KOE-17. En KOE-sak er opprettet fra start, og en EO-sak får `sak_opprettet` når endringsordren utstedes. Et steg eller en kontroll med `sak` gjelder saken med koden. Et forløp med flere saker kjøres bare i minnet og i demoruta, ikke mot testbasen eller i saksruta |
| `steg` | Handlingene, i samme format som bevis-sakene (`Handling` i `kjerne/tester/klient.ts`). `{ "handling": "tiden_gaar", "til": "ÅÅÅÅ-MM-DD" }` lar tid gå til datoen, kl. 08.00 UTC, uten å skrive noe (BF-46 G-1). `{ "handling": "utstede_endringsordre", "sak": "EO-14", "omfatter": ["KOE-17", …] }` sender endringsordren i EO-saken slik serveren skriver den, med `sakstittel`, `beskrivelse` og eventuelt `poster` og `avslag`, der `gjelder` er etikettene til kravene (#3057). Startjournalen har da klokka ved kontrollpunktene etter steget, og demoruta fortsetter derfra. I saksruta skrives stegene før det tilbakedatert i testbasen ([skillen `mockup-nettleser`](../../../.claude/skills/mockup-nettleser/SKILL.md)) |
| `kontrollpunkter` | Navngitte punkter etter et steg (`etter`), med `kontrollsett`, egne `kontroller` og `forstaaelse` med `tekst` og `kilde` |
| `kilder`, `venter_paa` | For et planlagt forløp: vedtakene det bygger på, og issuene det venter på. Et kjørbart forløp har ikke `kilder`; vedtakene står i kontrollene og forståelsen (#1363) |
| `bestilling` | Valgfri. Markdown-fila i samme mappe med ønsket arbeidsmåte, skjermtilstandene i prototypen, forventningene og de åpne spørsmålene, skrevet før byggingen. Metoden står i skillen [`brukerforlop`](../../../.claude/skills/brukerforlop/SKILL.md) |
| `prototype` | Valgfri. `fil` er prototypen, med stien fra denne mappa, og `klikkstier` er veiene gjennom den, som den mekaniske forprøven følger (`prototype.mjs` i skillen [`mockup-nettleser`](../../../.claude/skills/mockup-nettleser/prototype.md#prototypen-for-et-brukerforløp)). En klikksti har `id`, `start` (ankeret), `dekker` (stegene i stegtabellen og G-punktene i bestillingen) og `handlinger`: `klikk` med lenketeksten og `tilstand` med ankeret den fører til, `trykk` med navnet på en knapp som ikke bytter tilstand, `kryss`, `velg` (et alternativ med radioknapp) og `fyll` med etiketten på feltet, og `staar` med en tekst som skal være synlig |
| `bevis_saker` | Bevis-sakene forløpet viser til |
| `visninger` | `demoruta`, `saksruta` og `varden`, der forløpet kan kjøres. Et kjørbart forløp kjøres alltid i minnet, og mot testbasen når det ikke har `saker`. `varden` er den eksperimentelle visningen i demoruta (#1331) og krever `demoruta` |
| `endringer` | Dato, vedtak eller issue og hva som er endret, for hver endring av et forventet resultat |

En kontroll har `rolle`, `kilde` og `forventet`, med stiene kjøreren leser (`les` i
`kjerne/tester/kjoerer.ts`). Forventningen skrives fra vedtakene, etter
[testinstruksjonene](../../../.claude/rules/tester.md). Et kontrollsett i
[`kontrollsett.json`](kontrollsett.json) er kontroller som går igjen, som «TE har mottatt
et svar», med parametre som `{spor}` og `{svar}`.

`forstaaelse` er det brukeren skal forstå ved kontrollpunktet, hver med `tekst` og
`kilde`. Teksten sier hva brukeren ser eller forstår, og kilden er vedtakene eller radene
den bygger på. Den prøves manuelt i demoruta og i brukertest, ikke i CI.

## Demoruta

`/demo/<ID>?punkt=<kontrollpunkt>` viser saksvisningen for forløpet mot en
journal i minnet, fra startjournalen ved kontrollpunktet. Det brukeren gjør derfra,
vurderes og skrives av kjernen i nettleseren med demoaktørene i startjournalen. ID-ene
og tidspunktene er faste per forløp, så en omstart gir samme journal. Ingenting sendes.
Demoruta beviser ikke tilgang, CSRF eller aktørstempling; det gjør bare saksruta mot
TS-serveren, som kjører de samme stegene med `saksrute.ts --forlop <ID>`.

Et forløp med `saker` åpner forløpets egen sak, og `&sak=<sak_id>` en av de andre, ved samme
kontrollpunkt. «Knyttet til» lenker mellom dem. Hver sak er for seg i minnet: det brukeren
sender i én sak, står ikke i de andre, og en annen sak åpnes fra kontrollpunktet (#3057).

Saksvisningen er Varden, fra [konseptet](../../design/konsept-varden/README.md) (#1331).
Den gamle visningen og bryteren i demopanelet er fjernet (#1516).

## Arbeidsregelen

Avdekker en feil eller et nytt vedtak en brukerhistorie som mangler, utvides
forløpene i samme arbeid. Endres et forventet resultat, får forløpet en linje i
`endringer` med dato og vedtak eller issue. Regelen står også i
[leveranseskillen](../../../.claude/skills/leveranse/SKILL.md) og PR-malen.
