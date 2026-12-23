#!/bin/sh
# Hookene til `azd provision` (azure.yaml, #52, #2683). Migrerer basen og bygger
# nginx-bildet og TS-serveren i registeret med `az acr build`, med taggen BILDETAG.
#
#   foer   kontrollerer at BILDETAG er lik HEAD og at arbeidstreet er rent, anvender
#          migrasjonene med `npm run migrer:utrulling` og bygger bildene som mangler, før Bicep
#          oppretter en ny revisjon med taggen. Feiler et steg, stopper azd.
#   etter  hoppes over når taggen er «start» (førstegangsoppsett før hemmeligheter
#          er lagt i Key Vault); ellers bygger den bildene som mangler.
#
# Tilkoblingsstrengen til migreringen er KOE_MIGRERING_TILKOBLING når den er satt,
# ellers lages den av SQL_SERVER_FQDN og SQL_DATABASE fra utdataene, med Entra-
# innlogging som identiteten som kjører. Den skrives ikke ut. Verktøyet skriver ut
# tjeneren og basen, og stopper når strengen går til en annen base enn den i utdataene.
#
# FORHAANDSVISNING=1 hopper over begge fasene, for `azd provision --preview`.
#
# UTRULLINGSLOGG er fila utskriften legges til i, når den er satt. Arbeidsflyten i GitHub
# bruker den og viser bare det som kan stå i en offentlig logg.
set -eu

if [ -n "${UTRULLINGSLOGG:-}" ]; then
  exec >>"$UTRULLINGSLOGG" 2>&1
fi

fase="${1:?foer eller etter}"
tag="${BILDETAG:-}"
register="${AZURE_CONTAINER_REGISTRY_NAME:-}"

case "$fase" in
  foer | etter) ;;
  *)
    echo "Ukjent fase «$fase». Bruk foer eller etter." >&2
    exit 1
    ;;
esac

if [ -z "$tag" ]; then
  echo "BILDETAG er ikke satt. Sett BILDETAG=start for førstegangsoppsett, eller en commit-SHA ved utrulling." >&2
  exit 1
fi

if [ "$tag" = start ]; then
  echo "BILDETAG=start (førstegangsoppsett). Sett BILDETAG til en commit-SHA når hemmelighetene er lagt i Key Vault."
  exit 0
fi

if [ "${FORHAANDSVISNING:-}" = 1 ]; then
  echo "FORHAANDSVISNING=1. Hopper over migreringen og byggingen, så forhåndsvisningen ikke endrer basen."
  exit 0
fi

if [ -z "$register" ]; then
  echo "Registeret finnes ikke i azd-miljøet. Kjør først med BILDETAG=start, eller hent utdataene med «azd env refresh»." >&2
  exit 1
fi

kontroller_arbeidstre() {
  head_sha="$(git rev-parse HEAD)"
  if [ "$tag" != "$head_sha" ]; then
    echo "BILDETAG ($tag) er ikke lik HEAD ($head_sha). Sjekk ut riktig commit før utrullingen." >&2
    exit 1
  fi
  endringer="$(git status --porcelain)"
  if [ -n "$endringer" ]; then
    echo "Arbeidstreet har ucommitterte endringer. Commit eller rydd før utrullingen, så basen og bildene svarer til BILDETAG." >&2
    exit 1
  fi
}

migrer() {
  if [ -z "${SQL_SERVER_FQDN:-}" ] || [ -z "${SQL_DATABASE:-}" ]; then
    echo "SQL_SERVER_FQDN og SQL_DATABASE mangler i azd-miljøet. Kjør først med BILDETAG=start, eller hent utdataene med «azd env refresh»." >&2
    exit 1
  fi
  if [ -z "${KOE_MIGRERING_TILKOBLING:-}" ]; then
    KOE_MIGRERING_TILKOBLING="Server=tcp:${SQL_SERVER_FQDN},1433;Database=${SQL_DATABASE};Authentication=Active Directory Integrated;Encrypt=true"
  fi
  export KOE_MIGRERING_TILKOBLING SQL_SERVER_FQDN SQL_DATABASE
  echo "Anvender migrasjonene fra $tag."
  if ! npm run --silent migrer:utrulling; then
    echo "Migreringen feilet. Utrullingen stopper før bildene bygges og taggen endres." >&2
    exit 1
  fi
}

bygg() {
  if az acr repository show --name "$register" --image "$1:$tag" >/dev/null 2>&1; then
    echo "$1:$tag finnes."
  else
    echo "Bygger $1:$tag."
    az acr build --registry "$register" --image "$1:$tag" --file "$2" .
  fi
}

kontroller_arbeidstre
if [ "$fase" = foer ]; then
  migrer
fi
bygg koe-web Dockerfile
bygg koe-server Dockerfile.ts-serveren
