# Hvordan den nye kjernen bygges

25.12.2026. En vurdering, ikke et vedtak. Kjernen er målt på `0002b1c`, radene er fra [lista over særreglene](https://github.com/khjohns/endringsmeldinger/blob/claude/saerregler-3498/docs/vedlegg/saerregler-kjernen-2026-12/README.md), og prøven er [prøven av kjernen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075340008).

**Anbefalingen: Bygg ved siden av, i en ny mappe, og flytt over én modul om gangen. Bytt samlet.** Det er en endring av å starte med en kopi av hele kjernen. En hel kopi virker bare til formatet endres. Da slutter 65 av de 101 modulene å kompilere samtidig, og kopien er like rød som dagens kjerne ville vært.

## Målingen

Jeg byttet typene for kravet, svaret og stillingen i saken i en kopi, og kjørte typesjekken.

| | Slutter å kompilere |
| --- | --- |
| Moduler i kjernen | 65 av 101 |
| Testfiler i kjernen | 69 |
| Filer i visningen | 49, og 36 testfiler |
| Filer i serveren | 1, og 2 testfiler |

Det er et minstetall, for en regel kan være feil selv om den kompilerer. Med radene i lista blir det slik:

<!-- sammendraget -->
<!-- /sammendraget -->

- **En rad er talt i den første modulen den står i.** «Faller» i en modul som kopieres, er regler som slettes der.
- **89 % av reglene som er like, står i moduler som likevel må endres.** De må flyttes med omhu, og ikke skrives på nytt.
- **Bare 4 % av linjene kan kopieres uendret.** «Start med en kopi» betyr altså «endre nesten alt, med den gamle teksten foran seg».

## Måtene

| | A. Alt skrives på nytt | B. Hele kjernen kopieres først | **C. Modul for modul i en ny mappe (anbefalt)** | D. Dagens kjerne endres der den står | E. Som D, på en egen gren |
| --- | --- | --- | --- | --- | --- |
| **De 732 reglene i kjernen som er like** | Må skrives igjen. 294 av alle radene har ingen test som sier fra | Følger med | Følger med når modulen flyttes | Følger med | Følger med |
| **CI underveis** | Grønn | Kopien er rød fra formatet er byttet til alt er rettet | Grønn i hvert steg, for bare det som er flyttet, er der | `main` er rød, eller hver PR må ha begge formene. Prøven målte 653 røde tester for dokumentene og 45 filer for svaret | Rød i hele perioden. Nye feil vises ikke |
| **Hvor feilen vises** | Ved byttet | Ved byttet | I steget, mot modellen, lista og de samme forløpene | I hver PR | Ved flettingen |
| **Rettinger to steder** | Alle | Alle | Bare i moduler som er flyttet | Ingen | Git fletter, med konflikter |
| **Kan stoppes underveis** | Ja, men alt er bortkastet | Som A | Som A | Ja. Det som er gjort, virker | Som A |

**A faller** på de 732 reglene. **B faller** på målingen. **E faller** fordi ingen kan se om et steg er riktig når alt er rødt.

**C mot D er det egentlige valget.** I D får dere forbedringene etter hvert. Men formatet kan ikke byttes i deler uten å lagre begge formene i mellomtiden, og vedtakene om varslene, svaret og dokumentene henger sammen.

**Det sterkeste argumentet mot C:** Nesten alt må endres uansett, så gevinsten ved en egen mappe er bare grønn CI. Prisen er to kjerner i hele perioden, og ingen ser resultatet i den ekte saksruta før byttet. Vi anbefaler C likevel, fordi grønn CI er det som viser at en regel ikke er borte. For å dempe prisen vises den nye kjernen i demoruta fra steg 4.

## To kjerner side om side

Prøvd: Jeg kopierte `kjerne/` til `nykjerne/` og kjørte arkitekturtesten i kopien. 593 av 596 tester ble grønne uten endringer. De tre røde har mappenavnet i den forventede teksten. Kjernen har ingen importer gjennom `#kjerne`, så kopien leser aldri den gamle.

| Hva | Hvordan |
| --- | --- |
| **Mappa** | `nykjerne/`, med samme mapper som i dag. Den har ikke en modul før den er flyttet. Verken `kjerne/` eller `nykjerne/` importerer den andre |
| **Importene** | `#nykjerne/*` ved siden av `#kjerne/*` i `package.json`. Bare demoruta og testene leser den nye før byttet |
| **Flyttingen** | To commits i hver PR: først kopien uten endringer, så endringene. Da viser reviewet hva som er endret, også når modulen er lang |
| **Arkitekturtesten og `LESBART`** | Følger med i `nykjerne/tester/`. Radene i `LESBART` flyttes med modulen som leser feltet. De 6 400 linjene kopieres ikke samlet |
| **Feilinnføringene** | En feilinnføring flyttes med modulen den endrer. Faller regelen, sier lista hvorfor. En telling i CI viser hvor mange av de 1 254 som gjenstår |
| **CI** | `nykjerne/` legges til i typesjekken, `vite.config.ts`, `eslint.config.js`, feilinnføringene og de seks skriptene i `docs/verktoy/` som leser kjernen |
| **Versjonene** | Regelversjonsvakten gjelder `kjerne/` til byttet. Da økes begge versjonene én gang |
| **De faste journalene** | `nykjerne/` får sitt eget sett, laget av de samme handlingene |
| **Vakten for flyttede moduler** | En fil i `nykjerne/` sier for hver av de 101 modulene om den står for tur, er flyttet eller faller. Endres en modul i `kjerne/` som er flyttet, må PR-en også endre den nye, eller si hvorfor ikke. De 15 som er uendret, må være like i begge |
| **Rettinger** | Kjernen har fått om lag tre PR-er per dag de siste to dagene. Fra steg 1 rettes `kjerne/` bare når demoen eller en prøve stopper. Resten tas i steget som flytter modulen |
| **Byttet** | `kjerne/` slettes, `nykjerne/` får navnet, og `#nykjerne` blir `#kjerne` i visningen og serveren, i én PR |

## Modulene

«Typefeil» er fra målingen. Tabellen lages av `python3 proeven/moduler.py --skriv`. Skillet mellom «endres» og «skrives på nytt» er min vurdering: På nytt skrives formatet og det som er bygget rundt en regel som faller, som at innsigelsen følger varselet, eller at et dokument virker.

<!-- modulene -->
<!-- /modulene -->

## Ikke kontrollert

- C er ikke prøvd med en ekte flytting. Prøven av kjernen skrev alt på nytt, for en del av reglene.
- Typebyttet i målingen er grovt og ikke det ferdige formatet.
- Størrelsen på arbeidet i visningen er bare målt i typefeil.
