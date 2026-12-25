Oppdatert etter utkast 14, med `fire-vedtak.md` som eneste grunnlag.

- [rapport.md](./rapport.md) – 1 435 ord, med funn, tvetydigheter og tolkningsvalg.
- [vedtak.py](./vedtak.py) – beregningsmodellen.
- [sok.py](./sok.py) – søket etter alle elleve egenskapene.
- [forlop.json](./forlop.json) – 347 758 forløp med inntil tre hendelser.

Søket undersøkte **209 725 forløp på 13,06 sekunder**. Alle eksporterte forløp er kontrollert ved ny avspilling.

Det viktigste funnet er at byggherren kan få et trukket krav tilbake uten et nytt utsagn fra totalentreprenøren. Dette avhenger av hvordan punkt 10 og 13 leses sammen.

Kjør søket og kontroller eksporten med

```bash
python3 -B sok.py
python3 -B sok.py --kontroll
```

Søket er uttømmende innenfor de avgrensede hendelsesgruppene som rapporten beskriver.