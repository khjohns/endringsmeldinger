# Hookene til `azd provision` på Windows (azure.yaml, #52, #2683). Migrerer basen og
# bygger nginx-bildet og TS-serveren i registeret med `az acr build`, med taggen
# BILDETAG. Fasene og tilkoblingsstrengen er beskrevet i infra/utrulling.sh.
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('foer', 'etter')]
  [string]$Fase
)

$ErrorActionPreference = 'Stop'

$tag = if ($env:BILDETAG) { $env:BILDETAG.Trim() } else { '' }
$register = $env:AZURE_CONTAINER_REGISTRY_NAME

if (-not $tag) {
  Write-Error 'BILDETAG er ikke satt. Sett BILDETAG=start for førstegangsoppsett, eller en commit-SHA ved utrulling.'
  exit 1
}

if ($tag -eq 'start') {
  Write-Host 'BILDETAG=start (førstegangsoppsett). Sett BILDETAG til en commit-SHA når hemmelighetene er lagt i Key Vault.'
  exit 0
}

if ($env:FORHAANDSVISNING -eq '1') {
  Write-Host 'FORHAANDSVISNING=1. Hopper over migreringen og byggingen, så forhåndsvisningen ikke endrer basen.'
  exit 0
}

if (-not $register) {
  Write-Error 'Registeret finnes ikke i azd-miljøet. Kjør først med BILDETAG=start, eller hent utdataene med «azd env refresh».'
  exit 1
}

function Kontroller-Arbeidstre {
  $headSha = (git rev-parse HEAD).Trim()
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
  if ($tag -ne $headSha) {
    Write-Error "BILDETAG ($tag) er ikke lik HEAD ($headSha). Sjekk ut riktig commit før utrullingen."
    exit 1
  }
  $endringer = git status --porcelain
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
  if ($endringer) {
    Write-Error 'Arbeidstreet har ucommitterte endringer. Commit eller rydd før utrullingen, så basen og bildene svarer til BILDETAG.'
    exit 1
  }
}

function Migrer-Basen {
  if (-not $env:KOE_MIGRERING_TILKOBLING) {
    if (-not $env:SQL_SERVER_FQDN -or -not $env:SQL_DATABASE) {
      Write-Error 'SQL_SERVER_FQDN og SQL_DATABASE mangler i azd-miljøet, og KOE_MIGRERING_TILKOBLING er ikke satt. Kjør først med BILDETAG=start, eller hent utdataene med «azd env refresh».'
      exit 1
    }
    $env:KOE_MIGRERING_TILKOBLING = "Server=tcp:$($env:SQL_SERVER_FQDN),1433;Database=$($env:SQL_DATABASE);Authentication=Active Directory Integrated;Encrypt=true"
  }
  Write-Host "Anvender migrasjonene fra $tag."
  npm run --silent migrer
  if ($LASTEXITCODE -ne 0) {
    Write-Error 'Migreringen feilet. Utrullingen stopper før bildene bygges og taggen endres.'
    exit 1
  }
}

function Bygg-Bilde([string]$Navn, [string]$Fil) {
  az acr repository show --name $register --image "${Navn}:${tag}" *> $null
  if ($LASTEXITCODE -eq 0) {
    Write-Host "${Navn}:${tag} finnes."
    return
  }
  Write-Host "Bygger ${Navn}:${tag}."
  # `--no-logs` unngår at Azure CLI på Windows (`python.exe -I` + cp1252) krasjer med
  # UnicodeEncodeError når Vite skriver ut `✓` i loggstrømmen; kommandoen venter fortsatt på bygget.
  az acr build --registry $register --image "${Navn}:${tag}" --file $Fil --no-logs .
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
}

Kontroller-Arbeidstre
if ($Fase -eq 'foer') {
  Migrer-Basen
}
Bygg-Bilde 'koe-web' 'Dockerfile'
Bygg-Bilde 'koe-server' 'Dockerfile.ts-serveren'
