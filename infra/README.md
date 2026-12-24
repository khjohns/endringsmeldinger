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

1. **Hemmelighetene** legges i Key Vault med disse navnene: `catenda-client-secret` og
   `webhook-secret-path`. Den som legger dem inn, trenger rollen «Key Vault Secrets
   Officer». Registrer også tilbakekallsadressen (`<APP_URL>/api/auth/catenda/callback`)
   og sett `CATENDA_CLIENT_ID` i `azd env`.
2. **Migrasjonene** anvendes for hånd denne første gangen, med `server/migrer.ts`, fordi
   brukeren i steg 3 trenger rollen `koe_runtime` som migrasjonene lager. Identiteten som
   migrerer, må være `dbo` i basen, altså medlem av `SQL_ADMIN_GRUPPE` (A8 og A9 i #78):

   ```sh
   KOE_MIGRERING_TILKOBLING="Server=tcp:<SQL_SERVER_FQDN>,1433;Database=koe;Authentication=Active Directory Integrated;Encrypt=true" npm run migrer
   ```

   Ved senere utrullinger anvender hooken de nye migrasjonene (se «Utrulling og skalering»).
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

Hooken før provisjoneringen (`infra/utrulling.sh`, på Windows `infra/utrulling.ps1`)
gjør tre ting i denne rekkefølgen, og stopper utrullingen når ett av dem feiler:

1. Kontrollerer at `BILDETAG` er lik `HEAD` og at arbeidstreet er rent, så basen og bildene
   svarer til samme commit. Det gjelder også en ny provisjonering der bildene finnes.
2. Anvender migrasjonene med `npm run migrer:utrulling` (krever `npm ci` og Node 22.19 eller nyere).
   Tilkoblingsstrengen lages av `SQL_SERVER_FQDN` og `SQL_DATABASE` i `azd env`, med
   `Authentication=Active Directory Integrated`, så `mssql` logger inn som identiteten som
   kjører (`DefaultAzureCredential`). Den inneholder ingen hemmelighet og skrives ikke ut. En
   annen streng, for eksempel med en annen innlogging, kan settes med
   `azd env set KOE_MIGRERING_TILKOBLING ...`. Tjeneren og basen skrives ut før migreringen.
   Går strengen til en annen tjener eller base enn `SQL_SERVER_FQDN` og `SQL_DATABASE`,
   stopper utrullingen.
3. Bygger bildene som mangler i ACR med den nye taggen.

Deretter ruller Bicep ut en ny revisjon av Container App-en. Basen migreres altså før den
nye koden tar over, og den gamle revisjonen kjører mot den nye basen mens bildene bygges.
Jobben «Forrige versjon mot den nye basen» i CI prøver om den tåler det
([`database.md`](../.claude/rules/database.md)). Er den rød, kan innlogging og sending feile
til den nye revisjonen kjører.
Sjekklisten for en utrulling står i [skillen `utrulling`](../.claude/skills/utrulling/SKILL.md).
`azd deploy` brukes ikke, fordi bildene og taggen står i `main.bicep`.
`azd provision --preview` viser hva som endres. Kjør den med `FORHAANDSVISNING=1`
(`FORHAANDSVISNING=1 azd provision --preview`, i PowerShell `$env:FORHAANDSVISNING = '1'`
først og fjernet etterpå), så hooken hopper over migreringen hvis azd kjører den også ved
forhåndsvisning. Sett den aldri med `azd env set`.

Maskinen som migrerer, må nå Azure SQL. Brannmurregelen `TillatAzureTjenester`
(`tillatAzureTjenester`) slipper inn trafikk fra Azure, også GitHub-kjørerne. Lokalt trengs
en regel for egen adresse.

På Windows kjøres `infra/utrulling.ps1` automatisk via `pwsh` (PowerShell 7). Skriptet
bruker `az acr build --no-logs` fordi Azure CLI på Windows (`cp1252`) ellers krasjer når
Vite skriver ut Unicode-tegn i loggstrømmen; kommandoen venter fortsatt til bygget er ferdig.
Uten `pwsh` kan migreringen kjøres og bildene bygges manuelt før `azd provision`:

```powershell
$env:KOE_MIGRERING_TILKOBLING = "Server=tcp:<SQL_SERVER_FQDN>,1433;Database=koe;Authentication=Active Directory Integrated;Encrypt=true"
npm run migrer
az acr build --registry <ACR_NAVN> --image "koe-web:<TAG>" --file Dockerfile --no-logs .
az acr build --registry <ACR_NAVN> --image "koe-server:<TAG>" --file Dockerfile.ts-serveren --no-logs .
```

## Utrulling fra GitHub

Arbeidsflyten «Utrulling til Azure» (`.github/workflows/utrulling.yml`) kjører de samme
stegene som `azd provision` lokalt, med `BILDETAG` lik commiten på `main`, eller lik en eldre
commit i feltet `commit` (se «Å gå tilbake»). Den startes bare
for hånd, under Actions, og aldri ved push, merge eller PR. Den logger inn i Azure med en
føderert identitet (OIDC), så ingen nøkkel er lagret i GitHub, og går i GitHub-miljøet
med samme navn som azd-miljøet (`test`). azd-miljøet lages på nytt i hver kjøring fra
verdiene i GitHub-miljøet, og utdataene fra forrige provisjonering hentes med
`azd env refresh`. Første gang, med `BILDETAG=start`, kjøres derfor lokalt.

Oppsettet gjøres én gang per miljø, av noen med rettigheter i Entra, i abonnementet og i
repoet:

1. **Identiteten.** Lag enten en appregistrering i Entra (for eksempel `koe-utrulling-test`,
   uten klienthemmelighet), eller — dersom `allowedToCreateApps` er avslått i tenanten — en
   brukertilordnet Managed Identity i ressursgruppen (`az identity create -n id-koe-utrulling-test -g <ressursgruppe>`).
   Noter klient-ID-en og tenant-ID-en (for en Managed Identity også `principalId`, som er
   tjenesteprinsipalens objekt-ID).
2. **Den fødererte legitimasjonen.** Knytt en føderert legitimasjon til identiteten med
   utsteder `https://token.actions.githubusercontent.com`, subjektet
   `repo:khjohns/endringsmeldinger:environment:test` og mottaker `api://AzureADTokenExchange`,
   så bare en jobb i det miljøet kan logge inn.

   For en appregistrering:

   ```sh
   az ad app federated-credential create --id <klient-ID> --parameters '{
     "name": "github-endringsmeldinger-test",
     "issuer": "https://token.actions.githubusercontent.com",
     "subject": "repo:khjohns/endringsmeldinger:environment:test",
     "audiences": ["api://AzureADTokenExchange"]
   }'
   ```

   For en brukertilordnet Managed Identity:

   ```sh
   az identity federated-credential create \
     --name github-endringsmeldinger-test \
     --identity-name id-koe-utrulling-test \
     --resource-group <ressursgruppe> \
     --issuer https://token.actions.githubusercontent.com \
     --subject repo:khjohns/endringsmeldinger:environment:test \
     --audiences api://AzureADTokenExchange
   ```

3. **Rollene i Azure** for tjenesteprinsipalen til identiteten, på ressursgruppen:
   «Contributor» (ressursene og `az acr build`) og «Role Based Access Control
   Administrator» (rolletildelingene i `main.bicep`). Den siste gis med vilkåret i
   [`vilkaar-rolletildeling.txt`](vilkaar-rolletildeling.txt), så identiteten bare kan tildele
   og fjerne rollene `AcrPull` og «Key Vault Secrets User». Uten vilkåret kan den gi seg selv
   og andre en hvilken som helst rolle på ressursgruppen. Tildeler `main.bicep` en ny rolle,
   legges ID-en inn i vilkåret, og rollen til identiteten fjernes og gis på nytt før utrullingen.

   For en appregistrering opprettes tjenesteprinsipalen først (objekt-ID-en på
   applikasjonssiden i Entra er applikasjonens ID, ikke tjenesteprinsipalens):

   ```sh
   # Opprett tjenesteprinsipal og les ut objekt-ID-en dens (eller `az ad sp show --id <klient-ID> --query id -o tsv` hvis den finnes):
   az ad sp create --id <klient-ID> --query id -o tsv
   ```

   En Managed Identity har allerede tjenesteprinsipal (`principalId` fra steg 1). Bruk
   tjenesteprinsipalens objekt-ID i rolletildelingene:

   ```sh
   az role assignment create --assignee-object-id <tjenesteprinsipal-objekt-ID> --assignee-principal-type ServicePrincipal --role Contributor --scope <ressursgruppens ID>
   az role assignment create --assignee-object-id <tjenesteprinsipal-objekt-ID> --assignee-principal-type ServicePrincipal --role "Role Based Access Control Administrator" --scope <ressursgruppens ID> --condition "$(cat infra/vilkaar-rolletildeling.txt)" --condition-version "2.0"
   ```

   Den siste kommandoen er for bash. I PowerShell på Windows er `az` en `.cmd`-fil, som kan
   kutte argumentet ved et linjeskift. Der settes vilkåret på én linje først:

   ```powershell
   $vilkaar = ((Get-Content -Raw infra/vilkaar-rolletildeling.txt) -replace '\r?\n', ' ').Trim()
   az role assignment create --assignee-object-id <tjenesteprinsipal-objekt-ID> --assignee-principal-type ServicePrincipal --role "Role Based Access Control Administrator" --scope <ressursgruppens ID> --condition $vilkaar --condition-version "2.0"
   ```

   Er rollen alt gitt, viser kommandoen under vilkåret den har. Er `vilkaar` tomt eller ulikt
   fila, fjernes tildelingen med `az role assignment delete --ids <id>` før den gis på nytt med
   kommandoen over. Les alltid vilkåret tilbake med kommandoen under etterpå. Kontroller at hele
   vilkåret er likt fila, bortsett fra linjeskiftene, og at bare tildelingen med vilkåret står
   igjen:

   ```sh
   az role assignment list --assignee <tjenesteprinsipal-objekt-ID> --role "Role Based Access Control Administrator" --scope <ressursgruppens ID> --include-inherited --query "[].{id:id, scope:scope, vilkaar:condition}"
   ```

4. **Basen.** Legg tjenesteprinsipalen (`<tjenesteprinsipal-objekt-ID>`) inn i
   `SQL_ADMIN_GRUPPE`, så migreringen kjører som `dbo` (A8 og A9 i #78).
5. **GitHub-miljøet.** Under Settings, Environments, lag miljøet `test`. Sett «Required
   reviewers» til deg selv, og «Deployment branches and tags» til bare `main`. Legg inn
   disse verdiene i miljøet. Loggen fra arbeidsflyten er offentlig, og GitHub maskerer bare
   hemmeligheter. Verdiene som peker ut abonnementet, leietakeren og ressursene, legges derfor
   inn som hemmeligheter, og arbeidsflyten stopper når en av dem står som variabel:

   | Navn | Type | Verdi |
   | --- | --- | --- |
   | `AZURE_CLIENT_ID` | Hemmelighet | Klient-ID-en til identiteten |
   | `AZURE_TENANT_ID` | Hemmelighet | Tenant-ID-en |
   | `AZURE_SUBSCRIPTION_ID` | Hemmelighet | Som i `azd env` |
   | `AZURE_RESOURCE_GROUP`, `SQL_ADMIN_GRUPPE`, `SQL_ADMIN_GRUPPE_ID` | Hemmelighet | Som i `azd env`. Arbeidsflyten stopper når en av dem mangler |
   | `EGENDEFINERT_SERTIFIKAT`, `EIER` | Hemmelighet | Som i `azd env` |
   | `CATENDA_CLIENT_ID` | Variabel | Som i `azd env`. Arbeidsflyten stopper når den mangler |
   | `AZURE_LOCATION`, `SQL_SKU`, `SQL_LOCATION`, `MIN_REPLICAS`, `MAX_REPLICAS`, `OFFENTLIG_ADRESSE`, `EGENDEFINERT_DOMENE`, `CATENDA_NETTADRESSE` | Variabel | Som i `azd env` |

   Legg inn hver verdi som står i `.azure/test/.env` lokalt. azd-miljøet i arbeidsflyten
   lages bare av disse verdiene, så en verdi som mangler, får standardverdien i
   `main.parameters.json` og kan fjerne en innstilling fra appen som kjører, for eksempel
   det egendefinerte domenet.

   Står verdiene fra før som variabler, flyttes de med `gh`. Variabelen slettes bare når
   hemmeligheten er lagret. En variabel som ikke finnes, hoppes over:

   ```sh
   for navn in AZURE_CLIENT_ID AZURE_TENANT_ID AZURE_SUBSCRIPTION_ID AZURE_RESOURCE_GROUP \
     SQL_ADMIN_GRUPPE SQL_ADMIN_GRUPPE_ID EGENDEFINERT_SERTIFIKAT EIER; do
     verdi="$(gh variable get "$navn" --env test 2>/dev/null)" || continue
     gh secret set "$navn" --env test --body "$verdi" && gh variable delete "$navn" --env test
   done
   ```

   ```powershell
   foreach ($navn in 'AZURE_CLIENT_ID', 'AZURE_TENANT_ID', 'AZURE_SUBSCRIPTION_ID',
     'AZURE_RESOURCE_GROUP', 'SQL_ADMIN_GRUPPE', 'SQL_ADMIN_GRUPPE_ID', 'EGENDEFINERT_SERTIFIKAT',
     'EIER') {
     $verdi = gh variable get $navn --env test 2>$null
     if ($LASTEXITCODE -ne 0 -or -not $verdi) { continue }
     gh secret set $navn --env test --body $verdi
     if ($LASTEXITCODE -eq 0) { gh variable delete $navn --env test }
   }
   ```

   Utskriften fra azd og hooken går gjennom `.github/scripts/utrullingslogg.mjs`, som bare
   viser kjente linjer. Feilmeldingen fra Azure vises ikke. Den står under «Deployments» i
   ressursgruppen, og for et bygg i registeret under «Runs».

Kjør så «Utrulling til Azure» fra Actions med «Run workflow» på `main`, og la feltet `commit`
stå tomt. Et nytt miljø får
et nytt valg i `options` i arbeidsflyten og sitt eget GitHub-miljø og sin egen fødererte
legitimasjon.

## Å gå tilbake

Når hver del brukes, står i [skillen `utrulling`](../.claude/skills/utrulling/SKILL.md). Her
står kommandoene. Verdiene i `<…>` hentes med `azd env get-values` og skrives ikke i repoet
eller i et issue. Kommandoene er kontrollert mot hjelpeteksten i Azure CLI, men ikke kjørt i
Azure.

### Lese tilstanden

```sh
# Bildene som kjører. Taggen er commiten.
az containerapp show --name <app> --resource-group <ressursgruppe> --query "properties.template.containers[].image" --output tsv
# Revisjonene, også de som ikke er aktive
az containerapp revision list --name <app> --resource-group <ressursgruppe> --all --query "[].{revisjon:name, aktiv:properties.active, laget:properties.createdTime}" --output table
# Hvor langt tilbake basen kan gjenopprettes
az sql db show --name <base> --server <tjener> --resource-group <ressursgruppe> --query earliestRestoreDate --output tsv
# Klokka i UTC. I PowerShell: (Get-Date).ToUniversalTime().ToString("s")
date -u +%Y-%m-%dT%H:%M:%S
# Migrasjonene mellom versjonen som kjører, og den nye
git diff --name-only --diff-filter=A <commit som kjører> <ny commit> -- database/migrasjoner
# Prosedyrene, funksjonene og triggerne som er endret mellom dem
git diff --name-only <commit som kjører> <ny commit> -- database/objekter
# Loggen fra serveren i den nyeste revisjonen
az containerapp logs show --name <app> --resource-group <ressursgruppe> --container serveren --tail 100
```

Spørringene kjøres mot basen som databaseeieren og endrer ingenting. Radsikkerheten skjuler
sakene også for eieren, så radene telles i katalogen:

```sql
SELECT TOP (3) filnavn, anvendt FROM koe_migrering.historikk ORDER BY versjon DESC;

SELECT t.name AS tabell, SUM(p.rows) AS rader
  FROM sys.tables t JOIN sys.partitions p ON p.object_id = t.object_id AND p.index_id IN (0, 1)
 WHERE t.schema_id = SCHEMA_ID(N'koe') AND t.name IN (N'projects', N'sak_metadata', N'hendelse', N'app_users')
 GROUP BY t.name ORDER BY t.name;

SELECT m.name FROM sys.database_role_members r
  JOIN sys.database_principals m ON m.principal_id = r.member_principal_id
 WHERE r.role_principal_id = USER_ID(N'koe_runtime');
```

### Bytte tilbake til den forrige versjonen av løsningen

**Gå bare tilbake til versjonen som kjørte rett før.** En eldre versjon er ikke prøvd mot basen.
Den stoppes når basen har fått migrasjoner i to utrullinger etter den, men ikke når en av
utrullingene var uten en ny migrasjon. Da kan den starte og feile, for eksempel ved innlogging.
Skal en eldre versjon kjøre, må basen gjenopprettes.

Se også at jobben «Forrige versjon mot den nye basen» er grønn i PR-ene som ble rullet ut.

**Har en utrulling med en ny migrasjon stoppet etter migreringen, eller er den rullet tilbake,**
teller den likevel. Får neste utrulling også en ny migrasjon, er basen to foran versjonen som
kjører. Den kan da ikke starte på nytt eller rulles ut igjen, og en feil rettes med en ny
versjon. Kan den stoppede commiten rulles ut på nytt først, gjelder det ikke.

Har basen en migrasjon den forrige versjonen ikke har, blir prosedyrene stående som i den nye.
Er bare prosedyrene endret, får basen tilbake teksten fra den forrige versjonen.

Kjør «Utrulling til Azure» fra Actions med «Run workflow» på `main`, og lim inn den forrige
commiten i feltet `commit` (#3361). Feltet tar en full SHA på 40 tegn for en commit som har vært
den nyeste på `main`: merge-commiten, ikke en commit fra en PR. Den må også ha hooken som
migrerer basen, fra 17.12.2026. En annen verdi avvises før innloggingen i Azure.

- Arbeidsflyten og filteret for loggen er de på `main`. Hooken, migreringen, Bicep-malen og
  Dockerfilene er de i den eldre commiten, så innstillinger i Azure som er kommet til i malen
  senere, kan bli fjernet.
- For en commit fra før `baeb031e5` (23.12.2026) viser ikke loggen linjene fra migreringen og
  byggingen. Stopper utrullingen der, står det bare at steget feilet. Historikken i basen
  viser hvilke filer som er anvendt.
- Bruk ikke «Re-run» på en gammel kjøring. Den bruker arbeidsflyten slik den var da, og kan
  mangle kontrollene og filteret for loggen.

Uten GitHub kjøres det lokalt, med innlogging og brannmurregel som ved en lokal utrulling:

```sh
git fetch origin main
git checkout --detach <forrige commit>
npm ci
azd env set BILDETAG <forrige commit>
azd provision
```

### Brevene som går tapt

Kjør denne mot basen med feilen, som databaseeieren. Ingen andre kan kjøre den. Tidspunktet er
det samme som i `az sql db restore`, i UTC og på den samme formen. En annen form avvises:

```sql
EXEC koe_drift.brev_etter_tidspunkt '2027-01-31T13:45:00';
```

Den endrer ingenting og viser ikke navn på personer, titler på saker eller innholdet i brevene.
Svaret er to tabeller:

1. **Brevene**, for alle kontraktene. `brev` er filnavnet i Catenda, og de fire `catenda_`-kolonnene
   er stedet. `side` er parten som sendte brevet, `TE`
   (totalentreprenøren) eller `BH` (byggherren).
   - `gaar_tapt` er `kanskje` for et brev fra det siste minuttet før tidspunktet. Det kan være
     lagret i basen etter tidspunktet. Kjør den samme spørringen mot kopien når den er laget. Et brev
     som også står der, er ikke tapt.
   - `levering` er `ikke levert` når løsningen ikke har fått bekreftet at brevet er kommet til Catenda.
     Se likevel etter det der.
   - `registrert brev` er et brev som er sendt utenfor løsningen og registrert med vedlegg. Bare
     vedleggene ligger i Catenda.
2. **Et antall per kontrakt**: brevene, brevene som ikke er levert, rettingene av registrerte brev
   som ikke selv er et brev, og de nye sakene. Alle kontraktene er med, også de uten brev.

Interne notater, utkast, vedlegg som ikke er sendt, og svar til godkjenning er ikke med.

### Gjenopprette basen

Gjenopprettingen lager en ny base på samme tjener og overskriver ikke den gamle
([gjenoppretting](https://learn.microsoft.com/en-us/azure/azure-sql/database/recovery-using-backups?view=azuresql)).
Basen kan gjenopprettes 7 dager tilbake når ikke noe annet er satt
([sikkerhetskopiene](https://learn.microsoft.com/en-us/azure/azure-sql/database/automated-backups-overview?view=azuresql)).
Navnet på basen står i `main.bicep`, så kopien får navnet til basen den erstatter.

1. Stopp løsningen, så ingen skriver mens basene bytter navn:

   ```sh
   az containerapp revision deactivate --name <app> --resource-group <ressursgruppe> --revision <aktiv revisjon>
   ```

2. Lag kopien. Tidspunktet er i UTC, på formen `2027-01-31T13:45:00`. Hjelpeteksten nevner
   ikke tidssonen, så steg 3 er kontrollen:

   ```sh
   az sql db restore --name <base> --dest-name <kopi> --time <tidspunkt> --server <tjener> --resource-group <ressursgruppe>
   ```

3. Kontroller kopien med spørringene over.
4. Bytt navnene. Den gamle basen beholdes:

   ```sh
   az sql db rename --name <base> --new-name <base med feilen> --server <tjener> --resource-group <ressursgruppe>
   az sql db rename --name <kopi> --new-name <base> --server <tjener> --resource-group <ressursgruppe>
   ```

5. Start versjonen som passer til basen. Kjører den forrige versjonen fortsatt som nyeste
   revisjon, fordi utrullingen stoppet før Bicep, aktiveres den igjen. Ellers brukes
   «Bytte tilbake til den forrige versjonen av løsningen». Skal en versjon kjøre som er nyere enn
   tidspunktet basen er gjenopprettet til, rulles den ut på nytt, så migreringen kjøres. Serveren
   ser ikke selv om prosedyrene i basen er eldre.

   ```sh
   az containerapp revision activate --name <app> --resource-group <ressursgruppe> --revision <forrige revisjon>
   ```

### Slette kopien etter en øvelse

Les navnet én gang til før du svarer ja. Kommandoen spør, så ikke bruk `--yes`:

```sh
az sql db delete --name <kopi> --server <tjener> --resource-group <ressursgruppe>
```

## Eget domene og sertifikat (#2684)

Container App-en kan knyttes til et egendefinert underdomene (for eksempel `test.oslo.termino.no`
i test og `oslo.termino.no` i produksjon) med et gratis, automatisk fornyet administrert
TLS-sertifikat (*Managed Certificate*) i Azure Container Apps.

1. **Opprett to DNS-oppføringer** hos DNS-leverandøren med verdiene fra `azd env get-values`
   (`CONTAINER_APP_FQDN` og `CUSTOM_DOMAIN_VERIFICATION_ID`):

   | Type | Navn | Verdi |
   | --- | --- | --- |
   | `CNAME` | `<subdomene>` (f.eks. `test.oslo` eller `oslo`) | `<CONTAINER_APP_FQDN>` |
   | `TXT` | `asuid.<subdomene>` (f.eks. `asuid.test.oslo`) | `<CUSTOM_DOMAIN_VERIFICATION_ID>` |

2. **Legg til vertsnavnet og opprett sertifikatet én gang** når DNS er synlig:

   ```powershell
   az containerapp hostname add -n <CONTAINER_APP_NAME> -g <AZURE_RESOURCE_GROUP> --hostname <domene>
   az containerapp hostname bind -n <CONTAINER_APP_NAME> -g <AZURE_RESOURCE_GROUP> --hostname <domene> --environment <CONTAINER_APP_ENVIRONMENT_NAME> --validation-method CNAME
   ```

   Les ut navnet på det opprettede sertifikatet (feltet `certificateId`, siste segment etter `/`):

   ```powershell
   az containerapp hostname list -n <CONTAINER_APP_NAME> -g <AZURE_RESOURCE_GROUP> -o table
   ```

3. **Lagre domenet og sertifikatet i `azd env`** (og i tilsvarende GitHub-miljø hvis
   «Utrulling fra GitHub» brukes) så fremtidige `azd provision`-kjøringer bevarer domene- og
   TLS-bindingen i `infra/main.bicep` (bruker man et eget sertifikat opplastet av IKT i stedet
   for Managed Certificate, kan full ressurs-ID som begynner med `/` oppgis):

   ```powershell
   azd env set EGENDEFINERT_DOMENE <domene>
   azd env set EGENDEFINERT_SERTIFIKAT <sertifikatnavn>
   ```

   Så lenge `OFFENTLIG_ADRESSE` står tom, svarer appen på **både** `<domene>` og standardadressen
   `*.azurecontainerapps.io`, mens innloggingen fortsetter på standardadressen. Det gjør at HTTPS
   og ev. brannmur-/webfilteråpning kan verifiseres før overgangen.

4. **Bytt offentlig adresse og oppdater Catenda samtidig** (sesjonskapselen `__Host-koe_session`
   er bundet til verten, B18-01):

   ```powershell
   azd env set OFFENTLIG_ADRESSE https://<domene>
   azd provision
   ```

   Oppdater samtidig i Catenda:
   - Tilbakekallsadressen i Catenda-applikasjonen: `https://<domene>/api/auth/catenda/callback`
   - Webhook-adressen på prosjektet: `https://<domene>/webhook/catenda/<webhook-secret-path>`

## Verifisert i testmiljøet og det som gjenstår

Følgende er verifisert live mot `Endringsmeldinger_group` (`norwayeast`, med Azure SQL i
`swedencentral`):

- Full `azd provision` med `BILDETAG=start` og påfølgende utrulling med ekte commit-SHA via
  bildebyggingen i hooken på Windows.
- `server/migrer.ts` med `Authentication=Active Directory Integrated` mot Azure SQL (både
  førstegangs- og inkrementell migrering).
- `AZURE_CLIENT_ID` + `mssql` (`Authentication=Active Directory Integrated`) fra Container
  Apps mot Azure SQL som `id-koe-test-pjngq7` i `koe_runtime` (uten `dbo`).
- Key Vault-referanser (`catenda-client-secret`, `webhook-secret-path`), to-container-poden
  (`nginx` → `127.0.0.1:8090`), `/health` (`200`), `/` (`200`), `/api/auth/session` (`401`)
  og bakgrunnsjobbløkka i `server/jobber.ts`.
- Komplett Catenda OAuth-innlogging i nettleser og Catenda-webhook ende-til-ende
  (`POST /webhook/catenda/...` → `200`, `utfall: "sak_opprettet"`, kommentar med lenke skrevet
  tilbake på topicen i Catenda).
- Eget underdomene `test.oslo.termino.no` bundet til `ca-koe-test-pjngq7` med administrert
  TLS-sertifikat (`SniEnabled`, `/health` `200`, `/` `200`, `/api/auth/session` `401`).
- Vaktene i `infra/utrulling.ps1` på Windows (`BILDETAG=start`, `FORHAANDSVISNING=1` og
  `BILDETAG` ulik `HEAD`) og at `azd provision --preview` (azd 1.40.1) ikke kjører hookene.

Gjenstår å verifisere:

- Prosjektregistrering med `server/driftsskript.ts` mot testbasen.
- Bytte av `OFFENTLIG_ADRESSE`, tilbakekallsadresse og webhook i Catenda til eget domene når
  `*.termino.no` er åpnet i Microsoft Defender SmartScreen (#2684).
- Ende-til-ende-kjøring av arbeidsflyten «Utrulling til Azure» og migreringen i hooken når
  `id-koe-utrulling-test` er lagt inn i `SQL_ADMIN_GRUPPE` (#2683).
- Om 10-sekunderspollingen i `server/jobber.ts` holder en `minReplicas: 1`-instans i
  *idle*- eller *active*-takst i praksis (kostnadsoppfølging).
- Eventuell nettverksisolering (privat endepunkt / VNet, #78 C7 og #1008) før produksjon.
