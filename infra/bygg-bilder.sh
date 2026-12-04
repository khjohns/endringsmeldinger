#!/bin/sh
# Bygger nginx-bildet og TS-serveren i registeret med `az acr build`, med taggen
# BILDETAG. Kalles av azd før og etter provisjoneringen (azure.yaml).
#
#   foer   bygger når registeret finnes og taggen mangler, så bildet finnes når
#          Bicep setter taggen på appen.
#   etter  bygger når registeret ble laget nå, og starter appen på nytt så den
#          henter bildene. Gjelder første provisjonering.
set -eu

fase="${1:?foer eller etter}"
tag="${BILDETAG:-start}"
register="${AZURE_CONTAINER_REGISTRY_NAME:-}"

if [ -z "$register" ]; then
  echo "Registeret finnes ikke ennå. Bildene bygges etter provisjoneringen."
  exit 0
fi

bygget=0
bygg() {
  if az acr repository show --name "$register" --image "$1:$tag" >/dev/null 2>&1; then
    echo "$1:$tag finnes."
  else
    echo "Bygger $1:$tag."
    az acr build --registry "$register" --image "$1:$tag" --file "$2" .
    bygget=1
  fi
}

bygg koe-web Dockerfile
bygg koe-server Dockerfile.ts-serveren

if [ "$fase" = etter ] && [ "$bygget" = 1 ]; then
  az webapp restart --resource-group "${AZURE_RESOURCE_GROUP:?}" --name "${WEBAPP_NAME:?}"
fi
