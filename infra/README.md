# Utrullingen til Azure

Utkast til #52. `main.bicep` lager ressursene for ett miljø i en ressursgruppe IKT har
laget, og `azd provision` ruller ut. Plattformen er B-12 i hovedplanen; hostingen er ikke
avgjort, og spørsmålene til IKT står i #78.

## Det som lages

| Ressurs | Merknad |
| --- | --- |
| App Service-plan (Linux) og webapp | To containere: nginx (`Dockerfile`, port 8080) foran TS-serveren (`Dockerfile.ts-serveren`, port 8090) på samme vert. «Always On» for jobbløkka |
| Azure SQL, server og basen `koe` | Bare Entra-pålogging. Sorteringen `Latin1_General_100_BIN2_UTF8`. Nivået er `SQL_SKU` (`Basic` for tidlig test, `S0` standard, `S3` for Fabric-speiling) |
| Container Registry (Basic) | Webappen henter bildene med sin managed identity (AcrPull) |
| Key Vault | Hemmelighetene. Webappen leser dem som Key Vault-referanser |
| Log Analytics | Konsollen og plattformloggen fra webappen. Ikke HTTP-loggen, som ville lagret hemmeligheten i stien til webhooken (INT-01) |

## Første gang, per miljø

Krever `az` og `azd`, innlogget med `az login` og `azd auth login`.

```sh
azd env new test
azd env set AZURE_SUBSCRIPTION_ID <abonnement>
azd env set AZURE_RESOURCE_GROUP <ressursgruppen fra IKT>
azd env set SQL_ADMIN_GRUPPE <Entra-gruppen som administrerer basen>
azd env set SQL_ADMIN_GRUPPE_ID <objekt-ID-en til gruppen>
azd env set CATENDA_CLIENT_ID <klient-ID>
azd env set BILDETAG "$(git rev-parse HEAD)"
azd provision
```

Den første provisjoneringen lager registeret, bygger bildene etterpå og starter appen på
nytt. Appen starter likevel ikke før stegene under er gjort.

1. **Hemmelighetene** legges i Key Vault med disse navnene: `catenda-client-secret`,
   `webhook-secret-path` og, med Entra-innloggingen, `entra-client-secret`. Den som
   legger dem inn, trenger rollen «Key Vault Secrets Officer». En referanse som ikke
   løses, blir stående som tekst i appen — la `CATENDA_CLIENT_ID` stå tom til
   `catenda-client-secret` er lagt inn i hvelvet.
2. **Migrasjonene** anvendes med runneren i `server/migrering.ts`, som `dbo` (A8 og A9 i
   #78). Det finnes ikke noe kommandolinjeverktøy for runneren ennå. Serveren starter ikke
   mot en base som ikke er migrert.
3. **Brukeren til webappen** i basen, som medlem av Entra-administratorgruppen:

   ```sql
   CREATE USER [<WEBAPP_NAME>] FROM EXTERNAL PROVIDER;
   ALTER ROLE koe_runtime ADD MEMBER [<WEBAPP_NAME>];
   ```

   Serveren nekter å starte som eier av basen. Brukerne hører til utrullingen, ikke
   migrasjonene (`.claude/rules/database.md`).

## Senere utrullinger

```sh
azd env set BILDETAG "$(git rev-parse HEAD)"
azd provision
```

Hooken før provisjoneringen bygger bildene med den nye taggen, og Bicep setter taggen på
webappen. `azd deploy` brukes ikke, fordi bildene og taggen står i `main.bicep`.
`azd provision --preview` viser hva som endres.

## Ikke prøvd

`infra/main.bicep` kompilerer med `az bicep build`, men ressursene er ikke provisjonert mot Azure ennå. Hooks i `azure.yaml` gjelder `posix` (Linux/GitHub Actions) og kjøres ikke automatisk på Windows.

- Om managed identity når TS-serveren når den kjører som sidecar. Tilkoblingsstrengen
  bruker `Authentication=Active Directory Integrated`, som `mssql` gjør om til
  `azure-active-directory-default`, og det krever at identiteten er tilgjengelig i
  containeren.
- Om sidecar-containere virker på nivået B1.
- Hvordan Catenda og Entra godtar standardadressen til webappen som tilbakekallsadresse.
  Med eget domene settes `OFFENTLIG_ADRESSE`.
