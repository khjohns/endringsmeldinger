# Registeret over særreglene

Registeret viser hvilke regler dagens kjerne, server og base har, og hva som skjer med hver av dem når den nye kjernen bygges ([#3498](https://github.com/khjohns/endringsmeldinger/issues/3498)): om den gjenstår, er bygget eller faller. Formålet er at ingen regel går tapt.

**Det er en kartlegging, aldri en regelkilde.** Vedtakene står i [vedtaksfila](../plans/vedtak.md). En rad viser til vedtaket i `belegg` og `grunn`, og sier noe annet enn vedtaket, er det raden som er feil. Byggemåten er ikke vedtatt her.

| Fila | Innholdet |
| --- | --- |
| [oversikt.md](oversikt.md) | Antallet per del og tema, det som må med først, spørsmålene og alle radene. Generert |
| `regler/*.toml` | Kildene, en fil per del. Rett her |
| [saerregler.py](../verktoy/saerregler.py) | Kontrollerer registeret og skriver oversikten |

```bash
python3 docs/verktoy/saerregler.py            # kontroller
python3 docs/verktoy/saerregler.py --skriv    # kontroller, og skriv oversikten på nytt
```

## Statusen

Statusen skrives ikke i raden. Skriptet leser den slik:

| Status | Når |
| --- | --- |
| Faller | `utfall = "faller"`. Raden må vise til et vedtak som gjelder |
| Bygget | `bygget` har prøvene som viser regelen. Eller: Raden har ingen `endring`, og en feilinnføring i `dekker` eller en test med navn i `tester` viser regelen i dag |
| Venter | Som det siste, men i kjernen og i steg 6, 7 eller 8. Regelen har en prøve i dag, men steget er ikke bygget |
| Gjenstår | Ellers, også når `utfall = "spørsmål"`, og når raden har `mangler` |

**Koden endres der den står**, både i kjernen, serveren og basen. En regel som ikke skal endres, er derfor bygget når en prøve viser den, og ingen trenger å føre noe ([#3666](https://github.com/khjohns/endringsmeldinger/issues/3666)). Skriptet kontrollerer at feilinnføringen eller testen finnes i koden nå, og for kjernen at stedene i `sted` finnes. Har raden bare navnet på en testfil, gjenstår det å finne testen. En prøve i `bygget` er `"<fil>.test.ts: <navnet på testen>"` eller en feilinnføring, `"M:F31"`. Har raden `proeves`, må hver prøve ha minst én.

**En rad med `endring` er bygget først når noen har lest koden og prøven** og ført den i `bygget`. Navnet på en test eller en feilinnføring er ikke nok.

**Uten test** er radene uten en feilinnføring og uten noe i `tester`. De er lettest å miste, for ingen test blir rød. Merket forsvinner når en test føres opp.

## Feltene

| Feltet | Innholdet |
| --- | --- |
| `regel`, `sted` | Regelen slik den er i dag, og hvor den står. Uten `sted` er den vedtatt, men ikke bygget i dagens kode |
| `belegg`, `grunn` | Vedtaket eller punktet i NS 8407, og forklaringen når det trengs |
| `tester` | Testene i dagens kode. For serveren og basen må de finnes, med hele navnet eller bare fila |
| `utfall`, `endring` | `med videre`, `faller` eller `spørsmål`, og hva som blir annerledes i den nye kjernen |
| `bygget` | Testene eller feilinnføringene som viser regelen med endringen |
| `mangler` | Hva som mangler når raden er lest mot koden: «Ikke bygget», «Delvis bygget» eller «Prøven mangler», og hvorfor. Feltet tas ut når det er rettet. I en rad som faller, sier det hvor regelen fortsatt står |
| `steg` | 6, 7 eller 8: [steget](../vedlegg/maalbilde-kjernen-2026-12/byggestegene.md) som skal bygge regelen. Skriv det på en ny rad som hører til et av dem, og ta det ut når steget er bygget og radene er lest |
| `proeves` | Valgfritt. Prøvene regelen trenger, når den kan være riktig ett sted og mangle et annet, for eksempel `["kjernen", "lagringen", "brevet", "visningen"]`. Da står testene i `bygget` etter navnet på prøven: `bygget = { kjernen = ["…"], brevet = ["…"] }`. Mangler én, gjenstår raden |
| `foerst` | Hvorfor regelen er farlig å glemme |
| `dekning`, `i_det_nye` | Hva modellen (`be6559c`) og prøven av kjernen hadde 25.12.2026. Vedlikeholdes ikke |
| `tema` | Temaene raden står under i oversikten |
| `dekker` | Elementene i koden og basen raden har. Formene står i skriptet |

`[[ikke_regel]]` har elementene som ikke er en regel, med grunnen.

## Hvem som oppdaterer, og når

Økta som endrer koden, oppdaterer registeret i samme PR. Vakten i CI (`verktoy/tester/test_saerregler/`) feiler ellers.

| Hva PR-en gjør | Hva som føres |
| --- | --- |
| Legger til en feilkode, en feilinnføring, en funksjon i kjernen som kaster, en hendelsestype eller en regel i basen | Elementet i `dekker` på raden som har regelen, en ny rad, eller `[[ikke_regel]]` med grunnen |
| Fjerner eller flytter noe av dette | Elementet tas ut eller rettes. Er regelen borte, vurderes `utfall` |
| Bygger en regel med `endring` eller `mangler` | Prøven i `bygget`, og `mangler` tas ut |
| Fører et vedtak som endrer en regel | `utfall`, `endring` og `belegg` på radene det gjelder. Vakten finner bare en rad som faller etter et vedtak som er opphevet |

En ny regel i basen kommer først med når `katalog.json` er tatt på nytt med `docs/verktoy/katalog.py`. `server/tester/katalog.test.ts` er rød til det er gjort.

**Vakten viser ikke** om en rad beskriver regelen riktig, eller om en ny regel uten noen av elementene over mangler. En ny bruk av den samme feilkoden i den samme funksjonen vises heller ikke. Uten feilkode i serveren vises en ny regel der bare gjennom feilinnføringen.

For en sperre som er fjernet, kan `sted` vise hvor den sto. Elementene i `dekker` skal finnes i dagens kode. Kontroller `H:` mot [hendelsesregisteret](../datamodell/kjernehendelser.toml), også når bare registeret er endret. For `M:` kontrollerer vakten bare at ID-en finnes. Prøv at feilinnføringen fortsatt rammer regelen og at prøven avslører feilen.

## Når den gamle kjernen er slettet

1. Før den slettes, er ingen rad `gjenstår`, og ingen er `spørsmål`.
2. PR-en som sletter den, sletter også `docs/saerregler/`, skriptet, vakten og `regler` i `katalog.json`, med henvisningene hit. Da eier den nye kjernen reglene, og testene og feilinnføringene beviser dem. Registeret står i Git.

## Hvor radene kommer fra

**Steg 1–5 er lest mot koden 1.1.2027, på `1549e128a`** ([#3666](https://github.com/khjohns/endringsmeldinger/issues/3666)): radene med `endring`, radene uten en navngitt prøve, radene der stedet var borte, og radene som faller og fortsatt hadde et sted i koden. De andre radene i steg 1–5 har status etter skriptet, og 32 av dem er lest som stikkprøve. Steg 6–8 er ikke lest. Fordelingen på stegene er fra [stegene-radene.md](../vedlegg/maalbilde-kjernen-2026-12/stegene-radene.md).

Koden er lest på `0974fc9`, og vedtakene på `ab836d5`. Radene er rettet etter VS-U156 og FO-U12, som kom etterpå. Svarene 71–73 (VS-U157, VS-U158 og OV-U153) og to arbeidsvalg er ført [25.12](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076666159), og svarene 75 A, V30, V31 og V33 (VS-U160 og VS-U161) og 76 D, 77 D, 78 C, 79 A, 80 A og 81 A (VS-U163 til VS-U167) [26.12](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089715637). Sammenligningen med Codex, avvikene i prøven og svakhetene i kartleggingen står i [resultatet](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8076526105) og i [arbeidsfilene](https://github.com/khjohns/endringsmeldinger/tree/224f2c8/docs/vedlegg/saerregler-kjernen-2026-12).
