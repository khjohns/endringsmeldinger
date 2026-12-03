#!/usr/bin/env bash
# Henter nginx-bildet som server/tester/ruter.test.ts starter, før testene, med nye
# forsøk fra hent_bilde.sh (#2608). Taggen leses fra Dockerfile, samme kilde som testen.
set -euo pipefail

rot="$(cd "$(dirname "$0")/../.." && pwd)"
tagg="$(awk '/^FROM nginx:[^ ]+$/ { print $2; exit }' "$rot/Dockerfile")"
if [[ -z "$tagg" ]]; then
  echo "::error title=Ruterbildet::Fant ingen FROM nginx: i Dockerfile" >&2
  exit 1
fi
bilde="mirror.gcr.io/library/$tagg"
"$rot/scripts/ci/hent_bilde.sh" "$bilde" "$bilde"
