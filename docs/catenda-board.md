# Boardet i Catenda for et prosjekt

Oppskrift for drift: slik får et prosjekt boardet for sakene i Catenda. Boardet heter
«saksliste» i Catenda, og en topic heter «sak» der. Valgene står i arbeidsvalgene 17.12 i
[#3050](https://github.com/khjohns/endringsmeldinger/issues/3050).

Driftsskriptet [`server/driftsskript.ts`](../server/driftsskript.ts) oppretter boardet og setter
opp typene og statusene gjennom Catendas API. Tilgangsstyringen finnes ikke i API-et og settes
i Catenda. Varslene settes av hver bruker.

## Forutsetninger

- Catenda-prosjektet og teamene for byggherren og totalentreprenøren finnes.
- Integrasjonens bruker er medlem av Catenda-prosjektet. Skal skriptet sette opp et board som
  finnes, må integrasjonen ha «Full tilgang» til det. Et board skriptet oppretter, eies av
  integrasjonen.
- Mappen i biblioteket som dokumentene i sakene skal ligge i, finnes. Skriptet avviser en
  registrering uten den (LV-U106), og en mappe eller et bibliotek som ikke finnes i
  Catenda-prosjektet.
- `AUTH_FRONTEND_URL` og `WEBHOOK_SECRET_PATH` har de samme verdiene som i appen, så skriptet kan
  registrere webhookene. Mangler de, blir kontrakten registrert uten.
- `KOE_DRIFT_TILKOBLING` og Catenda-variablene er satt, som for resten av registreringen
  (modulbeskrivelsen i `server/driftsskript.ts`).

## 1. Opprett og sett opp boardet

Et nytt board:

```sh
KOE_DRIFT_TILKOBLING=… node server/driftsskript.ts registrer \
  --prosjekt <prosjekt> --navn "<navn>" --organisasjon <org> \
  --catenda-prosjekt <uuid> --bibliotek <uuid> --mappe <uuid> \
  --opprett-board "Endringsmeldinger" \
  --bh <team> --te <team> --en-totalentreprenoer
```

Et board som finnes: bruk `--board <uuid>` i stedet for `--opprett-board`. Har
Catenda-prosjektet allerede et board med navnet i `--opprett-board`, avviser skriptet og viser
ID-en, så en ny kjøring ikke lager et board til.

Basen prøver hele registreringen før boardet opprettes. Feiler noe etterpå, sier skriptet hvilken
`--board` den samme kommandoen fullføres med.

Skriptet gir boardet typene og statusene i `BOARDETS_OPPSETT`:

| | Navn | Type i Catenda | Farge |
| --- | --- | --- | --- |
| Type | Krav om endringsordre | | Blå (`#2563eb`) |
| Type | Endringsordre | | Lilla (`#7c3aed`) |
| Status | Åpen | Åpen (`open`) | Grønn (`#1f8a3b`) |
| Status | Lukket | Lukket (`closed`) | Grå (`#8a8f98`) |

En status med feil type eller farge rettes. En type får fargen når skriptet oppretter den; en
type som fantes fra før, beholder fargen sin og kan få ny farge i innstillingene i Catenda.

De andre typene og statusene slettes, også standardoppsettet Catenda gir et nytt board (Clash,
Warning, RFI og Info, og Active, In-progress, Resolved, Approved og Rejected). Catenda avviser
slettingen av en type eller status som er i bruk på en topic. Den står da igjen, og skriptet
nevner den. En ny kjøring endrer ingenting når boardet er satt opp.

Mangler boardet en av typene, kan Catenda avvise topicen for en sak av den typen, og brevene i
saken blir ikke levert til Catenda. Kjør da registreringen på nytt med `--board <uuid>`.

Løsningen setter ingen status på en topic, og ingen regel leser statusen. Statusene er
etiketter for dem som arbeider i Catenda.

Etter registreringen oppretter skriptet webhookene for nye og endrede saker som mangler i
Catenda-prosjektet, og slår på igjen en som er slått av. Er de ikke registrert, sier skriptet
hvorfor. Når det er rettet, fullføres de med:

```sh
KOE_DRIFT_TILKOBLING=… node server/driftsskript.ts webhooker <prosjekt>
```

Skriptet viser aldri adressen til webhooken, fordi den har den hemmelige stien (INT-01).

## 2. Sett tilgangsstyringen i Catenda

Åpne boardet i Catenda, «Innstillinger», og så «Tilgangsstyring»:

| Hvem | Tilgang | Lukke saker |
| --- | --- | --- |
| Administratorer | Full tilgang | Ja |
| Alle brukere | Ingen tilgang | Nei |
| Teamet for byggherren | Skrive | Nei |
| Teamet for totalentreprenøren | Skrive | Nei |
| Eier av sakslisten | Full tilgang | Ja |
| Eier av en sak | | Nei |

Bare administratorene og eieren av boardet kan lukke en topic. At en topic lukkes, endrer
ingenting i saken, men kan leses av den andre parten som at kravet er trukket eller avgjort.

Har prosjektet flere team på en side, får hvert av dem samme rad som teamet for den siden.

## 3. Varslene

Varslingsinnstillingene i Catenda («Varslinger», «Innstillinger for varsel») gjelder hver bruker,
i alle sakslister og kanaler (Catenda Hub og e-post). Verken driftsskriptet eller boardet kan
sette dem. Det som avgjør hvem som får vite om en sak, er:

- **En ny topic.** «En ny sak er opprettet» er av som standard. Byggherrens representant får
  derfor ikke varsel fra Catenda om et nytt krav før vedkommende slår den på.
- **En kommentar fra løsningen.** Løsningen tildeler ikke topicen (#3050). Varselet om en ny
  kommentar går derfor til den topicen er «etterspurt av», altså den som opprettet den, og til dem
  som følger topicen.
- **Brevene og vedleggene.** Løsningen laster dem opp i biblioteket. Den som har tilgang til
  mappen og har på «Et dokument eller en mappe er opprettet», som er på som standard, får varsel
  om hver opplasting.

## Det API-et ikke kan

Topic-API-et (developers.catenda.com, lest 17.12) kan ikke sette tilgangsstyringen, varslene
eller følgerne, standardstatusen og standardtypen eller rekkefølgen på typene og statusene. Det
kan heller ikke slette et board. Kopien av spesifikasjonen i
[`tredjepart-api/`](tredjepart-api/) mangler kallene for å opprette og liste boardene.
