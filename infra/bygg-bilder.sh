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
tag="${BILDETAG:-}"
register="${AZURE_CONTAINER_REGISTRY_NAME:-}"

if [ -z "$tag" ]; then
  echo "BILDETAG er ikke satt. Sett BILDETAG=start for førstegangsoppsett, eller en commit-SHA ved utrulling." >&2
  exit 1
fi

if [ "$tag" = start ]; then
  echo "BILDETAG=start (førstegangsoppsett). Sett BILDETAG til en commit-SHA når hemmelighetene er lagt i Key Vault."
  exit 0
fi

if [ -z "$register" ]; then
  echo "Registeret finnes ikke ennå. Kjør først med BILDETAG=start, eller bygg etter provisjoneringen."
  exit 0
fi

kontrollert=0
kontroller_arbeidstre() {
  if [ "$kontrollert" -eq 1 ]; then
    return 0
  fi
  head_sha="$(git rev-parse HEAD)"
  if [ "$tag" != "$head_sha" ]; then
    echo "BILDETAG ($tag) er ikke lik HEAD ($head_sha). Sjekk ut riktig commit før bygging." >&2
    exit 1
  fi
  if [ -n "$(git status --porcelain)" ]; then
    echo "Arbeidstreet har ucommitterte endringer. Commit eller rydd før bygging, så bildet svarer til BILDETAG." >&2
    exit 1
  fi
  kontrollert=1
}

bygg() {
  if az acr repository show --name "$register" --image "$1:$tag" >/dev/null 2>&1; then
    echo "$1:$tag finnes."
  else
    kontroller_arbeidstre
    echo "Bygger $1:$tag."
    az acr build --registry "$register" --image "$1:$tag" --file "$2" .
  fi
}

bygg koe-web Dockerfile
bygg koe-server Dockerfile.ts-serveren
