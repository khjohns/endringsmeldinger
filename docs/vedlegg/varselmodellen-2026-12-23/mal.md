# Mal for hver tråd i varselmodellen

Til [#3414](https://github.com/khjohns/endringsmeldinger/issues/3414). Del 1 til 5 er tegnet etter den, unntatt feltet for byggherrens svarplikt, som er nytt.

**Rekkefølgen:** Les kontrakten først, også kontraktsgrunnlaget del II, som endrer noen av punktene. Legg så
vedtakene og koden oppå. Skriv kontrakten med egne ord.

## Feltene

| Nr. | Felt | Spørsmålet |
| --- | --- | --- |
| 01 | Fristen regnes fra | Hva utløser varselet? Oppstod, ble kjent, burde vært kjent, settes i gang eller etterspurt |
| 02 | Varselet gjelder | Hva dekker varselet: forholdet, arbeidet, grunnen, utgiftene eller dagene? |
| 03 | For sent | Hva taper den som varsler? Skriv det når kontrakten ikke sier noe |
| 04 | Innsigelsen | Hva står den mot, og hvor lenge? |
| 05 | Byggherrens svarplikt | Hva utløser den, hva er fristen og følgen, og hva må totalentreprenøren gjøre for å bruke den? |
| 06 | Andre varsler | Hvilke virker det på, og hvilke kan være det samme brevet? |
| 07 | Avvik i koden | Hva gjør `main`, og hva gjør `claude/sperren-3324` annerledes? |

**ID-en** er `VM-<tråd>-<nr.>`, for eksempel `VM-EP-01`. Trådene er EP (34.3.3), RA (34.4), VJ (34.1.2), SK (34.1.3),
FO (32.2) og FR (33.4 og 33.6). **Kolonnene:** ID, kontrakten, vedtaket med ID, koden, og kontrollen: *kjørt*, *lest*
eller *ikke kontrollert*. Merk vår tolkning av kontrakten som tolkning.

## Eksempelet

Totalentreprenøren finner fjell der det skulle vært løsmasser. Alt er tenkt, i 2026. Saken gjelder svikt, så punkt 34.1.2 gjelder og ikke 32.2.

| Dato | Hva som skjer |
| --- | --- |
| 1.10 | Totalentreprenøren blir klar over fjellet |
| 5.10 | Påberopelsen, varselet om vederlagsjustering (34.1.2) og varselet om fristforlengelse (33.4), i samme brev |
| 8.10 | Stein i massen: grunnen til ny pris finnes |
| 12.10 | Varsel om pigging som regningsarbeid (34.4). Piggingen starter 15.10 |
| 20.10 | Totalentreprenøren blir klar over at arbeidslaget mister tid |
| 26.10 | Kravet: P1 graving, 200 tonn, 1 300 kr i stedet for 1 000 kr per tonn (260 000 kr). P2 pigging, overslag 90 000 kr. P3 spunt, fast sum 80 000 kr. Kravet er selv varselet for P1, **for sent** |
| 2.11 | Svaret: P1 220 000 kr, ellers 260 000 kr. P2 godtatt. P3 avslått. Dagene kan nå beregnes |
| 16.11 | Ny versjon: P3 **trekkes**. Nedsatt produktivitet, 40 000 kr, er ny, og kravet er selv varselet, **for sent** |
| 20.11 | Svaret: 10 000 kr, ellers 40 000 kr |
| 23.11 | Krav om 10 dager, **for sent** etter 33.6.1 |
| 30.11 | Svaret: 4 dager, ellers 10 |
| 10.12 | En e-post av 9.10 om steinen legges til |

**Byggherrens sene svar** er en variant: Svaret på det tråden gjelder, kommer først 14.12.

## Tegningen

720 bred, stående, og minst 25 i skriftstørrelse. Tidslinja øverst, så «Kontrakten» og «Løsningen i dag» med «Likt», «Ulikt» og
«Mangler». Blå er totalentreprenøren, gul er byggherren, og stiplet er det som skjer. Rødt står alltid sammen med ord. Bruk `T`,
`tidslinje`, `regler` og `matrise` i [tegn.py](tegn.py), og [render.cjs](render.cjs) for PNG. Se på bildet før du leverer.

**Ordene:** «varselet kom for sent», «gir opp innsigelsen», «trenger ikke svare» (ikke «må ikke svare»), og «grunnen» om
det som utløser 34.3.3. «Forholdet» er bare det totalentreprenøren påberoper.
