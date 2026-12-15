#!/bin/sh
# Bygger nginx-bildet og TS-serveren i registeret med `az acr build`, med taggen
# BILDETAG. Kalles av azd før og etter provisjoneringen (azure.yaml).
#
#   foer   bygger når registeret finnes og taggen ikke er «start», så bildene
#          finnes før Bicep oppretter en ny revisjon i Container App-en.
#   etter  hoppes over når taggen er «start» (førstegangsoppsett før hemmeligheter
#          er lagt i Key Vault); ellers bygger den dersom registeret ble laget nå.
set -eu

fase="${1:?foer eller etter}"
tag="${BILDETAG:-start}"
register="${AZURE_CONTAINER_REGISTRY_NAME:-}"

if [ "$tag" = start ]; then
  echo "BILDETAG=start (førstegangsoppsett). Sett BILDETAG til en commit-SHA når hemmelighetene er lagt i Key Vault."
  exit 0
fi

if [ -z "$register" ]; then
  echo "Registeret finnes ikke ennå. Kjør først med BILDETAG=start, eller bygg etter provisjoneringen."
  exit 0
fi

bygg() {
  if az acr repository show --name "$register" --image "$1:$tag" >/dev/null 2>&1; then
    echo "$1:$tag finnes."
  else
    echo "Bygger $1:$tag."
    az acr build --registry "$register" --image "$1:$tag" --file "$2" .
  fi
}

bygg koe-web Dockerfile
bygg koe-server Dockerfile.ts-serveren
