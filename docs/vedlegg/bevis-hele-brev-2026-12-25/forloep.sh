#!/usr/bin/env bash
# Skriver alle korte forløp og de lange, tilfeldige som JSON, én fil per sett. Kjør kontroller.sh først, den henter Lean.
# Bruk: ./forloep.sh <mappe> [hendelser i de korte, standard 4] [antall tilfeldige, standard 200] [første frø, standard 1] [mappe til Lean]
set -euo pipefail
ut="$(mkdir -p "$1" && cd "$1" && pwd)"
dybde="${2:-4}"; antall="${3:-200}"; froe="${4:-1}"
export PATH="${5:-$HOME/.cache/lean-4.15.0}/lean-4.15.0-linux/bin:$PATH"
cd "$(dirname "${BASH_SOURCE[0]}")"
oleaner="$(mktemp -d)"
trap 'rm -rf "$oleaner"' EXIT
export LEAN_PATH="$oleaner"
for fil in Modell Eksempler Korte Json Tilfeldig; do lean -o "$oleaner/$fil.olean" "$fil.lean"; done
jobber=()
for sett in en-post to-poster frister krevd-foer ny-sak begge tre-poster; do
  lean --run Kjoer.lean korte "$sett" "$dybde" > "$ut/$sett.jsonl" & jobber+=($!)
done
lean --run Kjoer.lean tilfeldige "$antall" 40 "$froe" json > "$ut/tilfeldige.jsonl" & jobber+=($!)
for jobb in "${jobber[@]}"; do wait "$jobb"; done
