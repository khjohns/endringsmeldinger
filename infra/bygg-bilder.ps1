# Bygger nginx-bildet og TS-serveren i registeret med `az acr build`, med taggen
# BILDETAG. Kalles av azd før og etter provisjoneringen (azure.yaml) på Windows.
param(
  [Parameter(Mandatory = $true)]
  [ValidateSet('foer', 'etter')]
  [string]$Fase
)

$ErrorActionPreference = 'Stop'
# `az acr build` strømmer UTF-8-logg fra Linux-containeren (bl.a. `✓` fra Vite);
# uten UTF-8 krasjer Python i Azure CLI på Windows med `UnicodeEncodeError` (cp1252).
$env:PYTHONUTF8 = '1'
$env:PYTHONIOENCODING = 'utf-8'
[Console]::OutputEncoding = [System.Text.UTF8Encoding]::new($false)

$tag = if ($env:BILDETAG) { $env:BILDETAG } else { 'start' }
$register = $env:AZURE_CONTAINER_REGISTRY_NAME

if ($tag -eq 'start') {
  Write-Host 'BILDETAG=start (førstegangsoppsett). Sett BILDETAG til en commit-SHA når hemmelighetene er lagt i Key Vault.'
  exit 0
}

if (-not $register) {
  Write-Host 'Registeret finnes ikke ennå. Kjør først med BILDETAG=start, eller bygg etter provisjoneringen.'
  exit 0
}

function Bygg-Bilde([string]$Navn, [string]$Fil) {
  az acr repository show --name $register --image "${Navn}:${tag}" *> $null
  if ($LASTEXITCODE -eq 0) {
    Write-Host "${Navn}:${tag} finnes."
    return
  }
  Write-Host "Bygger ${Navn}:${tag}."
  az acr build --registry $register --image "${Navn}:${tag}" --file $Fil .
  if ($LASTEXITCODE -ne 0) {
    exit $LASTEXITCODE
  }
}

Bygg-Bilde 'koe-web' 'Dockerfile'
Bygg-Bilde 'koe-server' 'Dockerfile.ts-serveren'
