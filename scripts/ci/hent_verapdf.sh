#!/usr/bin/env bash
# Henter veraPDF, som server/tester/verapdf.test.ts kontrollerer brevene med (#3318), og skriver
# stien. Krever Java. Lisensen er GPLv3 eller MPL 2.0; programmet kjøres bare i testene.
#
#   export VERAPDF_JAR="$(scripts/ci/hent_verapdf.sh)"
set -euo pipefail

versjon=1.28.2
sum=687d4d8bcfec48c9f7e931cf78ed061f1eeccfba55d4cdc000ba9b4d8aa46ce6
mappe="$HOME/.cache/verapdf"
jar="$mappe/verapdf-$versjon.jar"
fil="org/verapdf/apps/greenfield-apps/$versjon/greenfield-apps-$versjon.jar"
# Maven Central svarer 429 når mange henter fra samme adresse. Google har et speil av den.
kilder=(
  "https://repo1.maven.org/maven2/$fil"
  "https://maven-central.storage-download.googleapis.com/maven2/$fil"
)

# Stien er det eneste på standard ut. sha256sum i Ubuntu 26.04 skriver dit også med --status.
riktig() { [[ -f "$1" ]] && echo "$sum  $1" | sha256sum --check --status > /dev/null 2>&1; }

hent() {
  local runde kilde
  for runde in 1 2 3; do
    for kilde in "${kilder[@]}"; do
      if curl --fail --silent --show-error --location --max-time 120 --output "$1" "$kilde"; then
        riktig "$1" && return
        echo "Fila fra $kilde har feil sjekksum" >&2
      fi
    done
    sleep $((runde * 10))
  done
  echo "::error title=veraPDF::Fikk ikke hentet veraPDF $versjon fra noen kilde" >&2
  return 1
}

if ! riktig "$jar"; then
  mkdir -p "$mappe"
  ny="$(mktemp "$mappe/ny.XXXXXX")"
  trap 'rm -f "$ny"' EXIT
  hent "$ny"
  mv "$ny" "$jar"
fi
echo "$jar"
