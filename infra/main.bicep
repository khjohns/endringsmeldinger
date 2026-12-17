// Ressursene for ett miljø (test eller produksjon) i en ressursgruppe IKT har laget
// (#52, B-12 i hovedplanen). Kjøres med `azd provision`; se infra/README.md.

targetScope = 'resourceGroup'

@description('Navnet på azd-miljøet, for eksempel test eller produksjon.')
param environmentName string

param location string = resourceGroup().location

@description('Regionen for Azure SQL-server og database. Tom verdi bruker samme region som øvrige ressurser (location).')
param sqlLocation string = ''

@description('Taggen på bildene i registeret. "start" oppretter grunnmuren med en midlertidig plassholder før bilder og hemmeligheter er på plass; ordinær utrulling setter commit-SHA-en.')
param bildetag string

@description('Minste antall replikaer for Container App-en. 1 er standard (jobbløkka i server/jobber.ts krever en kjørende instans); sett til 0 bare for stille testmiljøer.')
@minValue(0)
@maxValue(10)
param minReplicas int = 1

@description('Største antall replikaer for Container App-en.')
@minValue(1)
@maxValue(10)
param maxReplicas int = 2

@description('Nivået på basen. Basic er nok til tidlig test. S0–S2 kan ikke speiles til Fabric; S3 er det minste DTU-nivået som kan.')
@allowed(['Basic', 'S0', 'S1', 'S2', 'S3'])
param sqlSku string = 'S0'

@description('Visningsnavnet på Entra-gruppen som administrerer SQL-serveren.')
param sqlAdminGruppe string

@description('Objekt-ID-en til Entra-gruppen som administrerer SQL-serveren.')
param sqlAdminGruppeId string

@description('Slipper tjenester i Azure gjennom brannmuren til basen (A13 i #78). Gjelder alle tenanter.')
param tillatAzureTjenester bool = true

@description('Adressen brukerne åpner (https://...). Tom gir standardadressen til Container App-en. Styrer AUTH_FRONTEND_URL og tilbakekallsadressen i Catenda.')
param offentligAdresse string = ''

@description('Egendefinert vertsnavn bundet til Container App-en (uten https://), for eksempel test.oslo.termino.no eller oslo.termino.no. Kan settes før offentligAdresse byttes, så appen svarer på begge adressene i overgangen.')
param egendefinertDomene string = ''

@description('Navn på administrert sertifikat i Container Apps-miljøet, eller full ressurs-ID for et eksisterende sertifikat. Tom gir bindingType Disabled før sertifikatet er opprettet.')
param egendefinertSertifikat string = ''

param catendaClientId string = ''
param catendaNettadresse string = ''
param entraClientId string = ''
param entraAuthority string = ''
param hrTenantId string = ''

@description('Kontaktperson eller team for ressursene (vises som tag i Azure).')
param eier string = ''

var token = toLower(uniqueString(subscription().id, resourceGroup().id, environmentName))
var sqlRegion = empty(sqlLocation) ? location : sqlLocation
var erStart = bildetag == 'start'
var containerAppNavn = 'ca-koe-${environmentName}-${take(token, 6)}'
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

// Brukertilordnet identitet opprettes før Container App-en, så AcrPull og
// Key Vault-tilgang kan tildeles uten sirkulær avhengighet.
resource identitet 'Microsoft.ManagedIdentity/userAssignedIdentities@2023-01-31' = {
  name: 'id-koe-${environmentName}-${take(token, 6)}'
  location: location
  tags: tagger
}

resource sqlServer 'Microsoft.Sql/servers@2023-08-01-preview' = {
  name: 'sql-koe-${environmentName}-${take(token, 6)}'
  location: sqlRegion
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
  name: 'TillatAzureTjenester'
  properties: {
    startIpAddress: '0.0.0.0'
    endIpAddress: '0.0.0.0'
  }
}

// Sorteringen er B-12 (merknaden 13.10 i hovedplanen) og kan bare settes når basen lages.
resource base 'Microsoft.Sql/servers/databases@2023-08-01-preview' = {
  parent: sqlServer
  name: 'koe'
  location: sqlRegion
  tags: tagger
  sku: {
    name: sqlSku
    tier: sqlSku == 'Basic' ? 'Basic' : 'Standard'
  }
  properties: {
    collation: 'Latin1_General_100_BIN2_UTF8'
  }
}

var rolleAcrPull = '7f951dda-4ed3-4680-a7ca-43fe172d538d'
var rolleKeyVaultSecretsUser = '4633458b-17de-408a-b874-0445c86b69e6'

resource acrPull 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: register
  name: guid(register.id, identitet.id, rolleAcrPull)
  properties: {
    principalId: identitet.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', rolleAcrPull)
  }
}

resource hemmelighetsleser 'Microsoft.Authorization/roleAssignments@2022-04-01' = {
  scope: hvelv
  name: guid(hvelv.id, identitet.id, rolleKeyVaultSecretsUser)
  properties: {
    principalId: identitet.properties.principalId
    principalType: 'ServicePrincipal'
    roleDefinitionId: subscriptionResourceId('Microsoft.Authorization/roleDefinitions', rolleKeyVaultSecretsUser)
  }
}

resource miljoe 'Microsoft.App/managedEnvironments@2024-03-01' = {
  name: 'cae-koe-${environmentName}-${take(token, 6)}'
  location: location
  tags: tagger
  properties: {
    appLogsConfiguration: {
      destination: 'log-analytics'
      logAnalyticsConfiguration: {
        customerId: logg.properties.customerId
        sharedKey: logg.listKeys().primarySharedKey
      }
    }
    workloadProfiles: [
      {
        name: 'Consumption'
        workloadProfileType: 'Consumption'
      }
    ]
  }
}

var hemmelighet = 'https://${hvelv.name}${environment().suffixes.keyvaultDns}/secrets'
var renOffentligAdresse = endsWith(offentligAdresse, '/')
  ? take(offentligAdresse, length(offentligAdresse) - 1)
  : offentligAdresse
var adresse = empty(renOffentligAdresse)
  ? 'https://${containerAppNavn}.${miljoe.properties.defaultDomain}'
  : renOffentligAdresse
var egendefinertSertifikatId = empty(egendefinertSertifikat)
  ? ''
  : startsWith(egendefinertSertifikat, '/')
    ? egendefinertSertifikat
    : resourceId('Microsoft.App/managedEnvironments/managedCertificates', miljoe.name, egendefinertSertifikat)
var egendefinerteDomener = empty(egendefinertDomene)
  ? []
  : empty(egendefinertSertifikatId)
    ? [
        {
          name: egendefinertDomene
          bindingType: 'Disabled'
        }
      ]
    : [
        {
          name: egendefinertDomene
          bindingType: 'SniEnabled'
          certificateId: egendefinertSertifikatId
        }
      ]

var appHemmeligheter = concat(
  [
    {
      name: 'catenda-client-secret'
      keyVaultUrl: '${hemmelighet}/catenda-client-secret'
      identity: identitet.id
    }
    {
      name: 'webhook-secret-path'
      keyVaultUrl: '${hemmelighet}/webhook-secret-path'
      identity: identitet.id
    }
  ],
  empty(entraClientId)
    ? []
    : [
        {
          name: 'entra-client-secret'
          keyVaultUrl: '${hemmelighet}/entra-client-secret'
          identity: identitet.id
        }
      ]
)

var serverensMiljoe = concat(
  [
    { name: 'AZURE_CLIENT_ID', value: identitet.properties.clientId }
    // Kubelet TCP-proben på port 8090 kobler mot pod-IP, ikke 127.0.0.1; ingress eksponerer bare 8080.
    { name: 'KOE_LYTTEADRESSE', value: '0.0.0.0' }
    {
      name: 'KOE_DATALAG_TILKOBLING'
      value: 'Server=tcp:${sqlServer.properties.fullyQualifiedDomainName},1433;Database=${base.name};Authentication=Active Directory Integrated;Encrypt=true'
    }
    { name: 'AUTH_FRONTEND_URL', value: adresse }
    { name: 'CATENDA_LOGIN_REDIRECT_URI', value: '${adresse}/api/auth/catenda/callback' }
    { name: 'CATENDA_CLIENT_ID', value: catendaClientId }
    { name: 'CATENDA_CLIENT_SECRET', secretRef: 'catenda-client-secret' }
    { name: 'WEBHOOK_SECRET_PATH', secretRef: 'webhook-secret-path' }
  ],
  empty(entraClientId)
    ? []
    : [
        { name: 'ENTRA_CLIENT_ID', value: entraClientId }
        { name: 'ENTRA_CLIENT_SECRET', secretRef: 'entra-client-secret' }
        { name: 'ENTRA_AUTHORITY', value: entraAuthority }
        { name: 'ENTRA_REDIRECT_URI', value: '${adresse}/api/auth/entra/callback' }
      ],
  empty(catendaNettadresse) ? [] : [{ name: 'CATENDA_NETTADRESSE', value: catendaNettadresse }],
  empty(hrTenantId) ? [] : [{ name: 'HR_TENANT_ID', value: hrTenantId }]
)

var startContainere = [
  {
    name: 'start'
    image: 'mcr.microsoft.com/k8se/quickstart:latest'
    resources: {
      cpu: json('0.25')
      memory: '0.5Gi'
    }
  }
]

var appContainere = [
  {
    name: 'ruteren'
    image: '${register.properties.loginServer}/koe-web:${bildetag}'
    resources: {
      cpu: json('0.25')
      memory: '0.5Gi'
    }
    env: [
      { name: 'KOE_TS_SERVEREN', value: '127.0.0.1:8090' }
    ]
    probes: [
      {
        type: 'Readiness'
        httpGet: {
          path: '/health'
          port: 8080
        }
        initialDelaySeconds: 2
        periodSeconds: 10
      }
      {
        type: 'Liveness'
        httpGet: {
          path: '/health'
          port: 8080
        }
        initialDelaySeconds: 10
        periodSeconds: 30
      }
    ]
  }
  {
    name: 'serveren'
    image: '${register.properties.loginServer}/koe-server:${bildetag}'
    resources: {
      cpu: json('0.25')
      memory: '0.5Gi'
    }
    env: serverensMiljoe
    probes: [
      {
        type: 'Startup'
        tcpSocket: {
          port: 8090
        }
        initialDelaySeconds: 2
        periodSeconds: 5
        failureThreshold: 12
      }
      {
        type: 'Readiness'
        tcpSocket: {
          port: 8090
        }
        initialDelaySeconds: 2
        periodSeconds: 10
      }
      {
        type: 'Liveness'
        tcpSocket: {
          port: 8090
        }
        initialDelaySeconds: 10
        periodSeconds: 30
      }
    ]
  }
]

resource containerApp 'Microsoft.App/containerApps@2024-03-01' = {
  name: containerAppNavn
  location: location
  tags: tagger
  dependsOn: [acrPull, hemmelighetsleser]
  identity: {
    type: 'UserAssigned'
    userAssignedIdentities: {
      '${identitet.id}': {}
    }
  }
  properties: {
    managedEnvironmentId: miljoe.id
    workloadProfileName: 'Consumption'
    configuration: {
      activeRevisionsMode: 'Single'
      ingress: {
        external: true
        targetPort: erStart ? 80 : 8080
        transport: 'auto'
        allowInsecure: false
        customDomains: egendefinerteDomener
      }
      registries: erStart
        ? []
        : [
            {
              server: register.properties.loginServer
              identity: identitet.id
            }
          ]
      secrets: erStart ? [] : appHemmeligheter
    }
    template: {
      containers: erStart ? startContainere : appContainere
      scale: {
        // Jobbløkka i serverprosessen (server/jobber.ts) krever minReplicas >= 1 for
        // kontinuerlig polling; 1 er standard, og 0 velges eksplisitt for stille testmiljøer.
        minReplicas: erStart ? 0 : minReplicas
        maxReplicas: erStart ? 1 : maxReplicas
        rules: [
          {
            name: 'http-skalering'
            http: {
              metadata: {
                concurrentRequests: '50'
              }
            }
          }
        ]
      }
    }
  }
}

output AZURE_CONTAINER_REGISTRY_NAME string = register.name
output AZURE_CONTAINER_REGISTRY_ENDPOINT string = register.properties.loginServer
output AZURE_KEY_VAULT_NAME string = hvelv.name
output CONTAINER_APP_NAME string = containerApp.name
output CONTAINER_APP_ENVIRONMENT_NAME string = miljoe.name
output CONTAINER_APP_FQDN string = containerApp.properties.configuration.ingress.fqdn
output CUSTOM_DOMAIN_VERIFICATION_ID string = containerApp.properties.customDomainVerificationId
output APP_URL string = adresse
output MANAGED_IDENTITY_NAME string = identitet.name
output MANAGED_IDENTITY_CLIENT_ID string = identitet.properties.clientId
output SQL_SERVER_FQDN string = sqlServer.properties.fullyQualifiedDomainName
output SQL_DATABASE string = base.name
