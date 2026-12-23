#!/usr/bin/env bash
# Henter veraPDF, som server/tester/pdfa.test.ts kontrollerer brevene med (#3318), og skriver
# stien. Krever Java. Lisensen er GPLv3 eller MPL 2.0; programmet kjøres bare i testene.
#
#   export VERAPDF_JAR="$(scripts/ci/hent_verapdf.sh)"
set -euo pipefail

versjon=1.28.2
sum=687d4d8bcfec48c9f7e931cf78ed061f1eeccfba55d4cdc000ba9b4d8aa46ce6
mappe="${VERAPDF_MAPPE:-$HOME/.cache/verapdf}"
jar="$mappe/verapdf-$versjon.jar"
kilde="https://repo1.maven.org/maven2/org/verapdf/apps/greenfield-apps/$versjon/greenfield-apps-$versjon.jar"

riktig() { echo "$sum  $1" | sha256sum --check --status 2>/dev/null; }

if ! riktig "$jar"; then
  mkdir -p "$mappe"
  ny="$(mktemp "$mappe/ny.XXXXXX")"
  trap 'rm -f "$ny"' EXIT
  # Maven Central svarer 429 når mange henter fra samme adresse.
  curl --fail --silent --show-error --location --retry 8 --retry-delay 15 --retry-all-errors \
    --output "$ny" "$kilde"
  if ! riktig "$ny"; then
    echo "::error title=veraPDF::Fila fra Maven Central har feil sjekksum" >&2
    exit 1
  fi
  mv "$ny" "$jar"
fi
echo "$jar"
