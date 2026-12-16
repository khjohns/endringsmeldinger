# Bygger nginx-bildet og TS-serveren i registeret med `az acr build`, med taggen
# BILDETAG. Kalles av azd før og etter provisjoneringen (azure.yaml) på Windows.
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

if (-not $register) {
  Write-Host 'Registeret finnes ikke ennå. Kjør først med BILDETAG=start, eller bygg etter provisjoneringen.'
  exit 0
}

$script:kontrollert = $false
function Kontroller-Arbeidstre {
  if ($script:kontrollert) {
    return
  }
  $headSha = (git rev-parse HEAD).Trim()
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
  if ($tag -ne $headSha) {
    Write-Error "BILDETAG ($tag) er ikke lik HEAD ($headSha). Sjekk ut riktig commit før bygging."
    exit 1
  }
  $endringer = git status --porcelain
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
  if ($endringer) {
    Write-Error 'Arbeidstreet har ucommitterte endringer. Commit eller rydd før bygging, så bildet svarer til BILDETAG.'
    exit 1
  }
  $script:kontrollert = $true
}

function Bygg-Bilde([string]$Navn, [string]$Fil) {
  az acr repository show --name $register --image "${Navn}:${tag}" *> $null
  if ($LASTEXITCODE -eq 0) {
    Write-Host "${Navn}:${tag} finnes."
    return
  }
  Kontroller-Arbeidstre
  Write-Host "Bygger ${Navn}:${tag}."
  # `--no-logs` unngår at Azure CLI på Windows (`python.exe -I` + cp1252) krasjer med
  # UnicodeEncodeError når Vite skriver ut `✓` i loggstrømmen; kommandoen venter fortsatt på bygget.
  az acr build --registry $register --image "${Navn}:${tag}" --file $Fil --no-logs .
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
}

Bygg-Bilde 'koe-web' 'Dockerfile'
Bygg-Bilde 'koe-server' 'Dockerfile.ts-serveren'
