#!/usr/bin/env bash
# Skriver forløpene i JSON: fire av settene i Korte.lean og dem i Brevsett.lean.
# Bruk: ./brevsett.sh <mappa bevis-hele-brev-2026-12-25> <utmappe> [hendelser i de korte, standard 3]
set -euo pipefail
her="$(cd "$(dirname "$0")" && pwd)"
modell="$(cd "$1" && pwd)"; mkdir -p "$2"; ut="$(cd "$2" && pwd)"; dybde="${3:-3}"
export PATH="$HOME/.cache/lean-4.15.0/lean-4.15.0-linux/bin:$PATH"
command -v lean > /dev/null || { echo 'Kjør kontroller.sh i mappa til modellen først. Den henter Lean.' >&2; exit 1; }
ole="$(mktemp -d)"; trap 'rm -rf "$ole"' EXIT
export LEAN_PATH="$ole"
cd "$modell"
for fil in Modell Eksempler Korte Json Tilfeldig; do lean -o "$ole/$fil.olean" "$fil.lean"; done
jobber=()
# Settet tre-poster begynner med varsler i dokumenter, og kan ikke sendes i dagens kjerne.
for sett in en-post to-poster frister begge; do
  lean --run Kjoer.lean korte "$sett" "$dybde" > "$ut/$sett.jsonl" & jobber+=($!)
done
for sett in "svar-vederlag-foerst 2" "svar-vederlag 3" "svar-samlet 2" "svar-frist 3" "svar-frist-spurt 3"; do
  read -r navn k <<< "$sett"
  lean --run "$her/Brevsett.lean" "$navn" "$k" > "$ut/$navn.jsonl" & jobber+=($!)
done
for j in "${jobber[@]}"; do wait "$j"; done
