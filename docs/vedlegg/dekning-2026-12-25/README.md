# Dekningen av kontrakten og løsningen

25.12.2026, for [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498), del B. Kartlegging, ikke vedtak. Tabellen viser hva som er i modellen, hva som er sikret på en annen måte, hva som bevisst er utenfor, og hva som er et hull.

| Fil | Innhold |
| --- | --- |
| [hull.md](hull.md) | **Les denne først.** Hullene, rangert, med forløp, rettelser og spørsmål |
| [hull-mot-formatet.md](hull-mot-formatet.md) | Hullene prøvd på nytt mot vedtakene, modellen og formatet, og det som mangler i det som lagres |
| [dekning.md](dekning.md) | Alle radene med utfall |
| [kontrakt.toml](kontrakt.toml) | Radene for NS 8407 og konkurransegrunnlaget del II, ledd for ledd |
| [utfall.toml](utfall.toml) | Utfallet for radene som hentes fra registrene |
| [kilderader.json](kilderader.json) | Radene fra registrene, skrevet av [hent_rader.py](hent_rader.py) |
| [hull.toml](hull.toml) | Kilden til hull.md |
| [dekning.py](dekning.py) | Kontrollerer filene og skriver de to visningene |
| [lean/](lean) | Forløpene for hullene, kjørt i modellen |

```
python3 docs/vedlegg/dekning-2026-12-25/hent_rader.py [--sjekk]
python3 docs/vedlegg/dekning-2026-12-25/dekning.py [--sjekk]
docs/vedlegg/dekning-2026-12-25/lean/kjoer.sh
```

**Grunnlaget:** utkast 13 (`477e78d`), modellen (`1b40c27`), registrene på `db822af`, og kontrakten i det private repoet. Kontraktsteksten er opphavsrettsbeskyttet. Radene har bare punktnummeret og egne ord. Et søk etter seks like ord på rad mot de to dokumentene ga bare treff på korte henvisninger og på tekst som alt står i registrene.

## Utfallene

- **I modellen:** Raden har en definisjon i `Modell.lean` og en egenskap som er bevist. Egenskapen gjelder regelen raden bruker, ikke at raden er rettslig riktig.
- **Sikret på en annen måte:** Raden har et vedtak som gjelder nå, og en test. Testene er funnet ved navn og beskrivelse. Av dem er bare bevis-sakene i målmodellen kjørt (`kjerne/tester/forloep.test.ts`).
- **Bevisst utenfor:** Raden har en grunn og vedtaket eller svaret som bestemte det. «Må bekreftes» betyr at vedtaket er brukt på en bestemmelse det ikke nevner. D18 er spørsmålet som avgjør dem samlet.
- **HULL:** Ingen av delene er funnet.
- **«Forventningen endres»** står i merknaden når utkast 13 gir et annet svar enn registeret.

## Det vakten i CI må sammenligne

`dekning.py` og `hent_rader.py` med `--sjekk` gjør det første og det tredje av dette for filene her. Vakten er ikke bygget.

1. **Registrene mot tabellen:** Hver ID i `handlinger.toml`, `kjernehendelser.toml`, de to filene med bevis-saker og `brukerforlop/BF-*.json` har nøyaktig ett utfall, og ingen utfall mangler rad i et register. Vakten leser registrene direkte, ikke `kilderader.json`, så en ny rad feiler.
2. **Kontrakten mot tabellen:** CI har ikke kontraktsteksten. En liste med bare punktnumrene i NS 8407 og del II må derfor ligge i repoet, og hvert nummer har en rad eller står i `ikke_relevant`. Her er det kontrollert for hånd: Alle 232 punktene i NS 8407 er med.
3. **Henvisningene:** Definisjonen finnes i `Modell.lean`, egenskapen i `resultater/aksiomer.txt`, vedtaket gjelder nå, og testfila eller bevis-saken finnes. Et planlagt brukerforløp er ikke en test. Punktet finnes i teksten, og hullet i `hull.toml`.
4. **Endringer i teksten og modellen:** Når de får en ny versjon, må de berørte radene sees på igjen. Vakten kan bare si hvilke rader som viser til et punkt eller en definisjon som er endret.
5. **Port 3:** Ingen rad er HULL eller «må bekreftes» før den første ekte saken.

## Kontrollen

En subagent som ikke hadde laget radene, kontrollerte 42 tilfeldige rader mot kontrakten, vedtakene og testene: 34 av dem fra kontrakten og 8 fra registrene. **2 hadde feil utfall, 7 hadde en svak merknad, test eller henvisning, og 33 var riktige.** De 9 er rettet. Kontrollen fant i tillegg to hull (H14 og H15), ett ledd uten rad (34.2.2 annet ledd om orienteringen) og en rad uten vedtak (35.1 tredje ledd), som også er rettet.

De andre radene er ikke kontrollert. Er andelen den samme der, har om lag 40 av dem feil utfall. Tallet er usikkert, for utvalget er lite.
