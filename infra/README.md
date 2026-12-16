# Utrullingen til Azure

Utkast til #52. `main.bicep` lager ressursene for ett miljø i en ressursgruppe IKT har
laget, og `azd provision` ruller ut. Plattformen er B-12 i hovedplanen; hostingen er ikke
endelig avgjort med IKT, og spørsmålene står i #78.

## Det som lages

| Ressurs | Merknad |
| --- | --- |
| Container Apps Environment (Consumption) og Container App | To containere i samme pod: nginx (`Dockerfile`, port 8080, HTTP-probe på `/health`) foran TS-serveren (`Dockerfile.ts-serveren`, port 8090, TCP-prober for oppstart, readiness og liveness) over `127.0.0.1:8090`. `MIN_REPLICAS=1` er standard fordi jobbløkka i `server/jobber.ts` krever en kjørende instans; sett `MIN_REPLICAS=0` bare for stille testmiljøer |
| Brukertilordnet Managed Identity | Deles mellom `AcrPull`, `Key Vault Secrets User` og Azure SQL (`AZURE_CLIENT_ID` til `DefaultAzureCredential`). Opprettes før Container App-en for å unngå sirkulær avhengighet |
| Azure SQL, server og basen `koe` | Bare Entra-pålogging. Sorteringen `Latin1_General_100_BIN2_UTF8`. Nivået er `SQL_SKU` (`Basic` for tidlig test, `S0` standard, `S3` for Fabric-speiling). Region følger `AZURE_LOCATION` som standard, men kan overstyres med `SQL_LOCATION` (f.eks. `swedencentral`) hvis abonnementet har regionbegrensning i `norwayeast` |
| Container Registry (Basic) | Container App-en henter bildene med sin Managed Identity (`AcrPull`) |
| Key Vault | Hemmelighetene. Container App-en leser dem direkte som Key Vault-referanser ved oppstart av ny revisjon |
| Log Analytics | Konsoll- og systemlogger fra Container Apps Environment (ingen separat HTTP-tilgangslogg som lagrer webhook-stien, INT-01) |

## Første gang, per miljø

Krever `az` og `azd`, innlogget med `az login` og `azd auth login`, samt registrert
`Microsoft.App` på abonnementet (`az provider register --namespace Microsoft.App --wait`).

```sh
azd env new test
azd env set AZURE_SUBSCRIPTION_ID <abonnement>
azd env set AZURE_RESOURCE_GROUP <ressursgruppen fra IKT>
azd env set SQL_ADMIN_GRUPPE <Entra-gruppen som administrerer basen>
azd env set SQL_ADMIN_GRUPPE_ID <objekt-ID-en til gruppen>
azd env set SQL_SKU Basic
azd env set BILDETAG start
# Valgfritt hvis Azure SQL er sperret i norwayeast på abonnementet:
# azd env set SQL_LOCATION swedencentral
azd provision
```

`BILDETAG` har ingen standardverdi (for å hindre at en kjørende app ved et uhell erstattes
med plassholderen). Første kjøring med `BILDETAG=start` oppretter hele grunnmuren —
inkludert Container App-en med sin endelige `APP_URL` og en midlertidig
plassholder-container — uten å kreve bilder i ACR eller hemmeligheter i Key Vault ennå.

Deretter gjøres disse tre stegene før første ordentlige utrulling:

1. **Hemmelighetene** legges i Key Vault med disse navnene: `catenda-client-secret`,
   `webhook-secret-path` og, med Entra-innloggingen, `entra-client-secret`. Den som
   legger dem inn, trenger rollen «Key Vault Secrets Officer». Registrer også
   tilbakekallsadressen (`<APP_URL>/api/auth/catenda/callback`, og ev.
   `<APP_URL>/api/auth/entra/callback`) og sett `CATENDA_CLIENT_ID` i `azd env`.
2. **Migrasjonene** anvendes med `server/migrer.ts` (`npm run migrer`, #2683), som `dbo`
   (A8 og A9 i #78):

   ```sh
   KOE_MIGRERING_TILKOBLING="Server=tcp:<SQL_SERVER_FQDN>,1433;Database=koe;Authentication=Active Directory Integrated;Encrypt=true" npm run migrer
   ```

   Serveren starter ikke mot en base som ikke er migrert.
3. **Brukeren til identiteten** i basen, som medlem av Entra-administratorgruppen
   (`MANAGED_IDENTITY_NAME` fra utdataene til `azd provision`):

   ```sql
   CREATE USER [<MANAGED_IDENTITY_NAME>] FROM EXTERNAL PROVIDER;
   ALTER ROLE koe_runtime ADD MEMBER [<MANAGED_IDENTITY_NAME>];
   ```

   Serveren nekter å starte som eier av basen. Brukerne hører til utrullingen, ikke
   migrasjonene (`.claude/rules/database.md`).

## Utrulling og skalering

```sh
azd env set BILDETAG "$(git rev-parse HEAD)"
# MIN_REPLICAS=1 er standard; sett til 0 bare når et testmiljø står stille:
# azd env set MIN_REPLICAS 0
azd provision
```

Hooken før provisjoneringen kontrollerer at `BILDETAG` er lik `HEAD` og at arbeidstreet er
rent før den bygger bildene i ACR med den nye taggen, og Bicep ruller ut en ny revisjon av
Container App-en. `azd deploy` brukes ikke, fordi bildene og taggen står i `main.bicep`.
`azd provision --preview` viser hva som endres.

På Windows kjøres `infra/bygg-bilder.ps1` automatisk via `pwsh` (PowerShell 7). Skriptet
bruker `az acr build --no-logs` fordi Azure CLI på Windows (`cp1252`) ellers krasjer når
Vite skriver ut Unicode-tegn i loggstrømmen; kommandoen venter fortsatt til bygget er ferdig.
Uten `pwsh` kan bildene bygges manuelt med `az acr build` før `azd provision`:

```powershell
az acr build --registry <ACR_NAVN> --image "koe-web:<TAG>" --file Dockerfile --no-logs .
az acr build --registry <ACR_NAVN> --image "koe-server:<TAG>" --file Dockerfile.ts-serveren --no-logs .
```

## Verifisert i testmiljøet og det som gjenstår

Følgende er verifisert live mot `Endringsmeldinger_group` (`norwayeast`, med Azure SQL i
`swedencentral`):

- Full `azd provision` med `BILDETAG=start` og påfølgende utrulling med ekte commit-SHA via
  `infra/bygg-bilder.ps1` på Windows.
- `server/migrer.ts` med `Authentication=Active Directory Integrated` mot Azure SQL (både
  førstegangs- og inkrementell migrering).
- `AZURE_CLIENT_ID` + `mssql` (`Authentication=Active Directory Integrated`) fra Container
  Apps mot Azure SQL som `id-koe-test-pjngq7` i `koe_runtime` (uten `dbo`).
- Key Vault-referanser (`catenda-client-secret`, `webhook-secret-path`), to-container-poden
  (`nginx` → `127.0.0.1:8090`), `/health` (`200`), `/` (`200`), `/api/auth/session` (`401`)
  og bakgrunnsjobbløkka i `server/jobber.ts`.

Gjenstår å verifisere:

- Om 10-sekunderspollingen i `server/jobber.ts` holder en `minReplicas: 1`-instans i
  *idle*- eller *active*-takst i praksis (kostnadsoppfølging).
- Komplett Catenda OAuth-innlogging i nettleser og prosjektregistrering med
  `server/registrering.ts` mot testbasen.
- Eget domene og sertifikat (`OFFENTLIG_ADRESSE`, #2684) og eventuell nettverksisolering
  (privat endepunkt / VNet, #78 C7 og #1008) før produksjon.
