# Rettingene som gjenstår i modellen

25.12.2026 (#3462). Overlevering til økta som retter F1–F17 etter [kontrollen](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8060780872). Slettes når rettingene er gjort.

## Tilstanden

- `911eff9` er grønn: `./kontroller.sh` godtar alle bevisene. Svar 13 (F6) og 15 A (F3) er tatt inn der. Kontrollen leste `4f4572f`.
- **Kjørt:** F1, F2, F4, F7, F8, F9, F10, F14 og F17 gir alle det feilaktige utfallet kontrollen beskriver ([`FunnFoerRetting.lean`](FunnFoerRetting.lean)). Ingen av funnene er feil. I F8 vises kravet verken med merket eller datoen, fordi trekket regnes som det samme standpunktet.
- **Ikke begynt:** rettingene i `Modell.lean`, og bevisene etter dem.

## Utforming (forslag, ikke prøvd)

| Nr. | Endringen i `Modell.lean` |
| --- | --- |
| F1 | `trekkerPaaberopelsen` går også inn i rekken for hver post (`Utsagn.angaar u e`), og virker der som et trekk. For en post uten krav endrer det ingenting. En godtakelse av avslaget gjør det ikke, for der sier totalentreprenøren selv hvilke krav som er frafalt |
| F2, T8 | `iTide`, `frafallerInnsigelsen` og `godtarInnsigelsen` får også `Gjelder`. `varselstilling` blir en `foldl` over rekken: Et utsagn som ikke sier noe om posten, endrer ikke stillingen, men gjør `ubesvart` til `uavklart` (T1). Skill `ubesvart` fra `ingen` |
| F4, spørsmål 21 A | I den samme `foldl`: En ny innsigelse når den er godtatt, er fortsatt godtatt. `stilling` blir også en `foldl` (tilstand: siste krav, siste svar med kravet det gjaldt, og stillingen). Det samme svaret etter en godtakelse endrer ikke `godtatt`. Krever `DecidableEq V` i `steg` |
| F7 | `unntatt p` for en post som ikke bygger på varselet ennå: sant når innsigelsen står ved siden av for alle postene som bygger på det |
| Spørsmål 20 A, T6 | Utsagn om forholdet får `unntatt` per post, som varslene, og `Utfall.forhold` og `forholdsvarsler` leses per post. En innsigelse etter 32.2 måles også mot det siste om forholdet. **E1 mister da unntaket M1** |
| F8 | Et krav fra før avslutningen får alltid merket, også når `harSagtNyere` er sann |
| F9 | Saken er avsluttet bare når ingen post har et krav som står |
| F10, 17 A | `summen` gjelder bare vederlag. Dagene vises per frist, og endringsordren har dager per frist (`List (Post × Nat)`). Byggherren kan også registrere den. `E11_fristen` må endres |
| F14, T4 | Et krav et svar i rekken viser til, og et svar en godtakelse viser til, settes inn etter datoen uten merke når det registreres. `godtar` trenger en henvisning til svaret (`Option BrevNr`). Unntak i E1, og M4 faller bort når godtakelsen har henvisningen |
| F17 | `Svar.finn`: En oppgjørsform gjelder uansett hvilke varsler som kom for sent. Er innsigelsen godtatt, er det sammenfall om formen |
| T7 | Et svar på en erstattet versjon, og en eldre innsigelse som alt er med, vises med datoen og får ikke merket. *Dette er rettet i teksten, men modellen gir merket i dag. Avklar med orkestratoren* |

**Utvidelsene:** `Svar.paa : Option BrevNr` (uten henvisning gjelder det siste kravet). `Varsel.grunn : Bool` for N5: En henvisning til et varsel uten grunnen flytter ikke datoen. For en frist er versjonen selv varselet etter 33.6.1 (`⟨nr, .p33_6_1⟩`), og da leser én regel slaget, som må sies i E10. Et forhold som er en endringsordre, er `godkjennerForholdet` uten et varsel, og trenger bare et eksempel.

**Rettet dato** kan defineres på forløpet, ikke i `steg`: Har motparten ikke svart, er det forløpet uten dokumentet, med dokumentet lagt til på nytt med riktig dato. Da gjelder alle bevisene uendret, for de gjelder alle forløp. Har motparten svart, er forløpet uendret, med et merke.

## Nye egenskaper som ville fanget feilene

- **F1:** Er det siste totalentreprenøren har sagt om en post, et trekk, er posten trukket og ute av summen så lenge ingen senere brev fra dem krever posten eller godtar et svar. `E6_trukket` sier det i dag bare for brev fra byggherren, og bare om et trekk av posten selv.
- **F2:** Sier byggherren noe om varselet bare for én post, er stillingen for en annen post uendret når de alt har sagt noe om den. Ellers kan den bare bli uavklart.
- **F4:** Gjentar byggherren en godtatt innsigelse eller et godtatt svar, er utfallet uendret.

## Bevisene det koster

- `Like` i `E12.lean` og `E12_andre_poster` må ha strengere forutsetninger: F7, F9 og spørsmål 20 gjør at dokumenter om andre poster kan bety noe gjennom et felles varsel, forholdet eller avslutningen. Lag et moteksempel for hver.
- `svaret_i_stillingen` (E5) blir en invariant for `foldl`. `E8` må ta forholdsvarslene per post.
- `Eksempler.lean` skal stå uendret, unntatt der et svar er endret: M1, M4, M6 og M7.
