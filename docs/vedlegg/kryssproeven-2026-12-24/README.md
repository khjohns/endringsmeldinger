# Kryssprøven: modellen mot målingen

Prøvekode til [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462), 24.12.2026. Ikke produksjonskode, og grenen skal
ikke merges. Prøver modellen (`claude/varselvedtaket-3462`) mot fasiten i målingen og kjernen (`claude/proeve-rekkefoelgen-3425`).

| Fil | Hva |
| --- | --- |
| `hent.sh` | Henter modellen (`MODELLEN`, uten: `bd75c36`) og målingen fra faste commiter, uendret |
| `oversett.ts` | Oversetter brevene til utsagnene i modellen, og leser modellen og fasiten i samme format. Også reglene A og B med et vilkår til |
| `del1.ts`, `utelatt.ts` | De to fasitene på målingens tre sett, og forløpene målingen ikke svarte på |
| `alle.ts` | De to fasitene på alle forløp på opptil fem brev, også dem målingen aldri lager |
| `korte.ts` | De korte forløpene til kjernen, i alle rekkefølger |
| `leseren.py`, `kjoer.sh` | Kjører kjernen i tre utgaver: `av` (`main`), `pr3482` og `e2` (den lille rettingen) |
| `kjernen.ts` | Kjernen mot modellen: avvist, feil sak og feil visning, og hvilken regel som forklarer avviket |
| `avkallet.ts`, `bmerket.py` | Forløpene der totalentreprenøren godtar et beløp etter at avslaget er godtatt, i modellen og i kjernen |
| `tredje.ts` | Den tredje fasiten: Codex sin lesning av 22 forløp |
| `ny-feil.ts` | Der den lille rettingen gir feil og dagens kjerne riktig |
| `paa-nytt.sh`, `forloepene.sh` | Prøver en ny utgave av modellen mot alt over |
| `regel-b.diff` | Ligger oppå den lille rettingen: Et svar på kravet holder det ikke lenger i live. Kjørt på det første settet (`resultater/regel-b.txt`) |
| `sl-12-og-25.json`, `innsigelsene.json` | Forløpene i kommentaren |

```bash
./hent.sh /tmp/k && KILDER=/tmp/k node del1.ts -v
KILDER=/tmp/k node alle.ts 5 vederlag -v
./kjoer.sh /tmp/kryss
```

**En ny utgave av modellen** prøves med én kommando, på om lag ti sekunder. Kjernen kjøres ikke på nytt: Resultatene ligger i
`resultater/kjernen.tar.gz`. Modellen må eksportere `sak`, `gyldige`, `posten`, `oppgitt` og `frafaltDa`.

```bash
./paa-nytt.sh <commit>          # bare tallene
VIS=-v ./paa-nytt.sh <commit>   # med forløpene
```

## Valgene i oversettelsen

- En godtakelse av et beløp gjelder bare beløpet, og ikke innsigelsen (svaret fra oppdragsgiver 24.12).
- Alle fristkravene bygger på det samme varselet etter punkt 33.4. Vederlagskravet har ikke noe varsel.
- Et trekk i kjernen gjelder hele kravet, og i modellen én versjon. Bortfallet av eldre versjoner sammenlignes derfor ikke i del 2.
- «Ingen av reglene» i `resultater/del2.txt` sier bare at verken OV-U146 punkt 1 eller KA-U88 punkt 7 forklarer avviket. Det kan være et valg som ikke er tatt.
- De fem avvikene i sett B med den lille rettingen er ikke feil: Et brev fra løsningen kan ikke sendes der, men tellingen ser bare den første avvisningen.
