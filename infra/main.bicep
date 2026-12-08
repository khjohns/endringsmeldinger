// Ressursene for ett miljø (test eller produksjon) i en ressursgruppe IKT har laget
// (#52, B-12 i hovedplanen). Kjøres med `azd provision`; se infra/README.md.

targetScope = 'resourceGroup'

@description('Navnet på azd-miljøet, for eksempel test eller produksjon.')
param environmentName string

param location string = resourceGroup().location

@description('Taggen på bildene i registeret. Utrullingen setter commit-SHA-en.')
param bildetag string

@description('Nivået på planen for App Service.')
param appServiceSku string = 'B1'

@description('Nivået på basen. Basic er nok til tidlig test. S0–S2 kan ikke speiles til Fabric; S3 er det minste DTU-nivået som kan.')
@allowed(['Basic', 'S0', 'S1', 'S2', 'S3'])
param sqlSku string = 'S0'

@description('Visningsnavnet på Entra-gruppen som administrerer SQL-serveren.')
param sqlAdminGruppe string

@description('Objekt-ID-en til Entra-gruppen som administrerer SQL-serveren.')
param sqlAdminGruppeId string

@description('Slipper tjenester i Azure gjennom brannmuren til basen (A13 i #78). Gjelder alle tenanter.')
param tillatAzureTjenester bool = true

@description('Adressen brukerne åpner. Tom gir standardadressen til webappen.')
param offentligAdresse string = ''

param catendaClientId string = ''
param catendaNettadresse string = ''
param entraClientId string = ''
param entraAuthority string = ''
param hrTenantId string = ''

@description('Kontaktperson eller team for ressursene (vises som tag i Azure).')
param eier string = ''

var token = toLower(uniqueString(subscription().id, resourceGroup().id, environmentName))
var tagger = union(
  {
    'azd-env-name': environmentName
    system: 'endringsmeldinger'
    miljo: environmentName
    kilde: 'github.com/khjohns/endringsmeldinger'
  },
  empty(eier) ? {} : { eier: eier }
)

resource logg 'Microsoft.OperationalInsights/workspaces@2023-09-01' = {
  name: 'log-koe-${environmentName}-${take(token, 6)}'
  location: location
  tags: tagger
  properties: {
    sku: { name: 'PerGB2018' }
    retentionInDays: 30
  }
}

resource register 'Microsoft.ContainerRegistry/registries@2023-07-01' = {
  name: 'crkoe${environmentName}${take(token, 6)}'
  location: location
  tags: tagger
  sku: { name: 'Basic' }
  properties: {
    adminUserEnabled: false
  }
}

resource hvelv 'Microsoft.KeyVault/vaults@2023-07-01' = {
  name: 'kv-koe-${take(environmentName, 4)}-${take(token, 6)}'
  location: location
  tags: tagger
  properties: {
    tenantId: tenant().tenantId
    sku: { family: 'A', name: 'standard' }
    enableRbacAuthorization: true
    enableSoftDelete: true
    softDeleteRetentionInDays: 90
  }
}

resource sqlServer 'Microsoft.Sql/servers@2023-08-01-preview' = {
  name: 'sql-koe-${environmentName}-${take(token, 6)}'
  location: location
  tags: tagger
  // Speilingen til Fabric krever serverens egen identitet.
  identity: { type: 'SystemAssigned' }
  properties: {
    minimalTlsVersion: '1.2'
    publicNetworkAccess: 'Enabled'
    administrators: {
      administratorType: 'ActiveDirectory'
      azureADOnlyAuthentication: true
      login: sqlAdminGruppe
      sid: sqlAdminGruppeId
      tenantId: tenant().tenantId
      principalType: 'Group'
    }
  }
}

resource sqlBrannmur 'Microsoft.Sql/servers/firewallRules@2023-08-01-preview' = if (tillatAzureTjenester) {
  parent: sqlServer
  name: 'AllowAllWindowsAzureIps'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

// Sorteringen er B-12 (merknaden 13.10 i hovedplanen) og kan bare settes når basen lages.
resource base 'Microsoft.Sql/servers/databases@2023-08-01-preview' = {
  parent: sqlServer
  name: 'koe'
  location: location
  tags: tagger
  sku: {
    name: sqlSku
    tier: sqlSku == 'Basic' ? 'Basic' : 'Standard'
  }
  properties: {
    collation: 'Latin1_General_100_BIN2_UTF8'
  }
}

resource plan 'Microsoft.Web/serverfarms@2024-04-01' = {
  name: 'asp-koe-${environmentName}-${take(token, 6)}'
  location: location
  tags: tagger
  kind: 'linux'
  sku: { name: appServiceSku }
  properties: {
    reserved: true
  }
}

var hemmelighet = 'https://${hvelv.name}${environment().suffixes.keyvaultDns}/secrets'

resource webapp 'Microsoft.Web/sites@2024-04-01' = {
  name: 'app-koe-${environmentName}-${take(token, 6)}'
  location: location
  tags: tagger
  kind: 'app,linux,container'
  identity: { type: 'SystemAssigned' }
  properties: {
    serverFarmId: plan.id
    httpsOnly: true
    clientAffinityEnabled: false
    keyVaultReferenceIdentity: 'SystemAssigned'
    siteConfig: {
      linuxFxVersion: 'sitecontainers'
      // Jobbløkka i serverprosessen krever en instans som alltid kjører (server/jobber.ts).
      alwaysOn: true
      acrUseManagedIdentityCreds: true
      ftpsState: 'Disabled'
      minTlsVersion: '1.2'
      http20Enabled: true
      healthCheckPath: '/health'
    }
  }
}

var adresse = empty(offentligAdresse) ? 'https://${webapp.properties.defaultHostName}' : offentligAdresse

// Appinnstillingene er kilden; hver container får bare dem den er tildelt under.
// En Key Vault-referanse som ikke løses, blir stående som tekst, og serveren avviser
// den for webhooken (hemmelighetFra i server/webhook.ts).
var grunninnstillinger = {
  KOE_LYTTEADRESSE: '0.0.0.0'
  KOE_DATALAG_TILKOBLING: 'Server=tcp:${sqlServer.properties.fullyQualifiedDomainName},1433;Database=${base.name};Authentication=Active Directory Integrated;Encrypt=true'
  AUTH_FRONTEND_URL: adresse
  CATENDA_LOGIN_REDIRECT_URI: '${adresse}/api/auth/catenda/callback'
  CATENDA_CLIENT_ID: catendaClientId
  CATENDA_CLIENT_SECRET: '@Microsoft.KeyVault(SecretUri=${hemmelighet}/catenda-client-secret)'
  WEBHOOK_SECRET_PATH: '@Microsoft.KeyVault(SecretUri=${hemmelighet}/webhook-secret-path)'
}

// Entra-innloggingen er alt eller ingenting (entraFraMiljoe i server/entra.ts).
var entrainnstillinger = empty(entraClientId) ? {} : {
  ENTRA_CLIENT_ID: entraClientId
  ENTRA_CLIENT_SECRET: '@Microsoft.KeyVault(SecretUri=${hemmelighet}/entra-client-secret)'
  ENTRA_AUTHORITY: entraAuthority
  ENTRA_REDIRECT_URI: '${adresse}/api/auth/entra/callback'
}

var valgfrie = union(
  empty(catendaNettadresse) ? {} : { CATENDA_NETTADRESSE: catendaNettadresse },
  empty(hrTenantId) ? {} : { HR_TENANT_ID: hrTenantId }
)

var serverensInnstillinger = union(grunninnstillinger, entrainnstillinger, valgfrie)

var serverensInnstillingNavn = concat(
  [
    'KOE_LYTTEADRESSE'
    'KOE_DATALAG_TILKOBLING'
    'AUTH_FRONTEND_URL'
    'CATENDA_LOGIN_REDIRECT_URI'
    'CATENDA_CLIENT_ID'
    'CATENDA_CLIENT_SECRET'
    'WEBHOOK_SECRET_PATH'
  ],
  empty(entraClientId) ? [] : [
    'ENTRA_CLIENT_ID'
    'ENTRA_CLIENT_SECRET'
    'ENTRA_AUTHORITY'
    'ENTRA_REDIRECT_URI'
  ],
  empty(catendaNettadresse) ? [] : ['CATENDA_NETTADRESSE'],
  empty(hrTenantId) ? [] : ['HR_TENANT_ID']
)

resource innstillinger 'Microsoft.Web/sites/config@2024-04-01' = {
  parent: webapp
  name: 'appsettings'
  properties: union(serverensInnstillinger, { KOE_TS_SERVEREN: '127.0.0.1:8090' })
}

resource ruteren 'Microsoft.Web/sites/sitecontainers@2024-04-01' = {
  parent: webapp
  name: 'ruteren'
  dependsOn: [innstillinger, acrPull]
  properties: {
    image: '${register.properties.loginServer}/koe-web:${bildetag}'
    isMain: true
    targetPort: '8080'
    authType: 'SystemIdentity'
    environmentVariables: [
      { name: 'KOE_TS_SERVEREN', value: 'KOE_TS_SERVEREN' }
    ]
  }
}

resource serveren 'Microsoft.Web/sites/sitecontainers@2024-04-01' = {
  parent: webapp
  name: 'serveren'
  dependsOn: [innstillinger, acrPull]
  properties: {
    image: '${register.properties.loginServer}/koe-server:${bildetag}'
    isMain: false
    targetPort: '8090'
    authType: 'SystemIdentity'
    environmentVariables: [for navn in serverensInnstillingNavn: { name: navn, value: navn }]
  }
}

resource loggTilArbeidsomraade 'Microsoft.Insights/diagnosticSettings@2021-05-01-preview' = {
  scope: webapp
  name: 'til-log-analytics'
  properties: {
    workspaceId: logg.id
    // Ikke AppServiceHTTPLogs: den lagrer stien, og stien til webhooken har
    // hemmeligheten (INT-01, nginx.conf).
    logs: [
      { category: 'AppServiceConsoleLogs', enabled: true }
      { category: 'AppServicePlatformLogs', enabled: true }
    ]
  }
}

var rolleAcrPull = '7f951dda-4ed3-4680-a7ca-43fe172d538d'
var rolleKeyVaultSecretsUser = '4633458b-17de-408a-b874-0445c86b69e6'

resource acrPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: register
  name: guid(register.id, webapp.id, rolleAcrPull)
  properties: {
    principalId: webapp.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', rolleAcrPull)
  }
}

resource hemmelighetsleser 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: hvelv
  name: guid(hvelv.id, webapp.id, rolleKeyVaultSecretsUser)
  properties: {
    principalId: webapp.identity.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', rolleKeyVaultSecretsUser)
  }
}

output AZURE_CONTAINER_REGISTRY_NAME string = register.name
output AZURE_CONTAINER_REGISTRY_ENDPOINT string = register.properties.loginServer
output AZURE_KEY_VAULT_NAME string = hvelv.name
output WEBAPP_NAME string = webapp.name
output WEBAPP_URL string = adresse
output SQL_SERVER_FQDN string = sqlServer.properties.fullyQualifiedDomainName
output SQL_DATABASE string = base.name
