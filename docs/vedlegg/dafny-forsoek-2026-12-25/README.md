# Forsøket med Dafny

25.12.2026, bestilt i [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8068382563). Metodeprøve, ikke vedtak og ikke kode til bruk. Anbefalingen står i issuet. Her står det som må til for å gjenta og kontrollere forsøket.

Reglene er fra [Lean-modellen](https://github.com/khjohns/endringsmeldinger/tree/cf128c5/docs/vedlegg/bevis-hele-brev-2026-12-25) på commit `cf128c5`. Den ble rettet mens forsøket gikk (`2f8078f`), og rettelsene er ikke med her. TE er totalentreprenøren, BH er byggherren.

## Delen som er skrevet

Kravet om vederlaget med flere kravposter, svaret med innsigelser etter 34.1.2, 34.1.3, 34.3.3 og 34.4, godtakelsen, trekket, det nye kravet og dokumentene. Ikke med: forholdet, fristen, varslene et krav bygger på, det korte brevet, forespørselen og endringsordren. `Enighet` er derfor det partene er enige om før forholdet er avklart.

| Fil | Innhold |
| --- | --- |
| [`Modell.dfy`](Modell.dfy) | Reglene. `Utfallet` er det eneste TypeScript kaller |
| [`Bevis.dfy`](Bevis.dfy) | H1, H3 og H5 |
| [`bro.ts`](bro.ts), [`kjerne.d.mts`](kjerne.d.mts) | Broen til TypeScript, skrevet for hånd og ikke bevist |
| [`haandskrevet.ts`](haandskrevet.ts) | De samme reglene i vanlig TypeScript, til sammenligning |
| [`Forloep.lean`](Forloep.lean) | Forløpene med utfallet fra Lean-modellen |
| [`sammenlign.ts`](sammenlign.ts), [`forloep.ts`](forloep.ts), [`nettleser.mjs`](nettleser.mjs) | Sammenligningen i Node og Chromium |
| [`maal.ts`](maal.ts) | Tiden for en sak med 100 og 1000 brev |
| [`feilinnfoering.mjs`](feilinnfoering.mjs) | 14 feil, og hva som fanger dem |

## Slik gjentas det

Kjøres fra denne mappa, etter `npm ci` i repoet. `V` er verktøyet og `U` det som bygges, begge utenfor repoet. Dafny 4.11.0 hentes fra utgivelsen på GitHub med kontrollsum. .NET 8 kommer fra Ubuntu, for `builds.dotnet.microsoft.com` er sperret i skyøkta. Lean 4.15.0 hentes av `kontroller.sh` i mappa med Lean-modellen.

```bash
V=~/.cache/dafny-forsoek; U=$(mktemp -d); LEAN=~/.cache/lean-4.15.0/lean-4.15.0-linux/bin
apt-get update && apt-get install -y --no-install-recommends dotnet-runtime-8.0
./bygg.sh "$V" "$U"                                   # bevis, revisjon og bygging
npx tsc -p tsconfig.json

git fetch origin claude/bevis-15-3498                 # Lean-modellen, uten å flette grenen
git -C ../../.. archive cf128c5 docs/vedlegg/bevis-hele-brev-2026-12-25 | tar x -C "$U"
M="$U/docs/vedlegg/bevis-hele-brev-2026-12-25"; export LEAN_PATH="$U"
for m in Modell Eksempler Korte; do (cd "$M" && "$LEAN/lean" -o "$U/$m.olean" "$m.lean"); done
"$LEAN/lean" --run Forloep.lean uten-endring 4 > "$U/uten.jsonl"  # 5 gir tallene for fem hendelser
"$LEAN/lean" --run Forloep.lean endring 4 > "$U/med.jsonl"
"$LEAN/lean" --run Forloep.lean lange 500 > "$U/lange.jsonl"

node "$U/sammenlign.ts" uten-endring < "$U/uten.jsonl"  # legg til haandskrevet for den andre
node "$U/sammenlign.ts" endring < "$U/med.jsonl"
node "$U/maal.ts"
node nettleser.mjs "$U" "$U/uten.jsonl" "$U/med.jsonl"
node feilinnfoering.mjs "$V" "$U" "$U/uten.jsonl" "$U/med.jsonl" "$U/lange.jsonl"
```

## Bevist

Dafny har kontrollert dette for alle forløp i delen, uansett lengde. `dafny audit` finner ingen `assume` og ingen aksiomer. En `assume` og et aksiom lagt inn med vilje ble funnet.

| Egenskap | Setning |
| --- | --- |
| H1: Bare et gyldig brev endrer utfallet. Dokumentene kan legges til når som helst og i hvilken som helst rekkefølge | `H1_steg`, `H1`, `H1_rekkefoelgen` |
| H3: Et nytt krav er ubesvart, også når det er uendret, til BH svarer i et brev | `H3`, `H3_til_svar`. `H3_eksempel` viser at forutsetningene kan oppfylles |
| H5: BH endrer ikke kravet og godtar ikke for TE. TE endrer ikke svaret, men det er borte når kravet er nytt eller trukket. Sendte brev blir stående | `H5_byggherren`, `H5_totalentreprenoeren`, `H5_brevene` |
| Svaret har alltid like mange ledd som kravet, og ingen funksjon leser utenfor en liste eller går i evig løkke | `SporetHengerSammen`, og kontrollene Dafny gjør selv |

`H1_steg`, `H3` og `H5` for ett brev følger rett av definisjonene.

## Kjørt

- **Mot Lean-modellen:** 150 318 forløp med inntil fem hendelser og 6 000 utdrag av 500 tilfeldige forløp med tolv. Ingen avvik, verken for Dafny eller den håndskrevne. Kravet, svaret, godtakelsen, enigheten og om hendelsen avvises, er sammenlignet. Lean-modellen sier ikke hvorfor noe avvises, så kodene er ikke sammenlignet.
- **I Chromium 159**, med `default-src 'self'`: 16 086 forløp med inntil fire hendelser, ingen avvik.
- **Mot den rettede modellen** (`2f8078f`): Sammenligningen ga avvik med en gang. `enighet` heter der `sammenfall`, og minst én regel for svaret på en kravpost uten beløp er ny.

### Feilene som ble ført inn

De siste to kolonnene er antall forløp med avvik. Menyen for de lange forløpene fikk krav med tre kravposter etter at de korte ikke fanget feil nummer fire.

| Feilen | Fanget av bevisene | Fanget av alle korte forløp (avvik uten + med endring) | Fanget av lange, tilfeldige forløp |
| --- | --- | --- | --- |
| et dokument virker som et brev | ja (H1_steg, H1, H3_til_svar) | ja (1105 + 901) | ja (534) |
| et dokument virker når saken har minst seks brev | ja (H1_steg, SammeSteg, H1, H3_til_svar) | nei | ja (139) |
| et nytt krav beholder svaret når kravet er uendret | ja (H3) | ja (370 + 256) | ja (376) |
| et uendret krav med minst tre kravposter beholder svaret | ja (H3) | nei | ja (243) |
| svaret setter kravet ned til det BH godkjenner | ja (H5_byggherren) | ja (3518 + 1902) | ja (1618) |
| antallet ledd i svaret blir ikke kontrollert | ja (InnholdetAvvises, Utfallet, SporetHengerSammen) | ja (kaster feil + kaster feil) | nei |
| et nytt svar trenger ikke godtas på nytt | nei | ja (52 + 20) | ja (104) |
| TE godtar det subsidiære tallet | nei | ja (187 + 81) | ja (55) |
| BH kan godkjenne mer enn kravet | nei | ja (141 + 99) | nei |
| tap gir ikke null | nei | ja (286 + 0) | nei |
| tallet kan stige når flere innsigelser fører fram | nei | ja (286 + 200) | nei |
| innsigelsen etter 34.1.2 godtas for en endring | nei | ja (0 + 400) | nei |
| en utelatt kravpost blir ikke oppdaget | nei | ja (87 + 83) | nei |
| en dato senere enn brevet godtas | nei | ja (343 + 253) | nei |

## Målt

Skyøkta har fire kjerner. Node 22.24.0, som er i linjen serveren bruker (`^22.19.0`).

| Mål | Dafny | Håndskrevet |
| --- | --- | --- |
| Pakken, minifisert (gzip) | 56,6 kB (17,1 kB), der kjøretiden og `bignumber.js` er 34,0 kB (12,4 kB) | 2,1 kB (1,0 kB) |
| 100 brev i Node, første gang og median | 14 ms og 3,7 ms | 1,1 ms og 0,2 ms |
| 100 brev i Chromium, første gang og median | 16 ms og 3,4 ms | 1,1 ms og 0,1 ms |
| 1000 brev i Node, median | 112 ms | 1,5 ms |

- Beviset tar 3–6 sekunder, og hele `bygg.sh` 8–9 sekunder når Dafny er hentet. Dafny er 62 MB å hente og 148 MB utpakket.
- Beviset gikk gjennom med 20 ulike frø (`dafny measure-complexity --mutations 20`). En tidligere utgave av H1 brukte over 30 sekunder og ble avbrutt. Den måtte deles i to setninger.

## Verifikasjon og grenser

- Oversettelsen fra Dafny til JavaScript er ikke bevist, og heller ikke broen, `bignumber.js` eller Z3, som godkjenner bevisene.
- Dafny kontrollerer ikke tall som kommer fra JavaScript. Et negativt beløp må stoppes i broen.
- H2, H4 og H6–H12 er ikke prøvd i Dafny. Hvor mye arbeid de krever, er ikke kjent.
- Ingen andre har lest reglene eller bevisene her.
