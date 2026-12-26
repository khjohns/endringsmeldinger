#!/usr/bin/env bash
# Kjører forløpene i dagens modell (A) og i modellen uten vernet (B). Bruk: ./kjoer.sh [mappe til Lean]
# Kjør kontroller.sh i en av modellene først, så Lean er hentet.
set -euo pipefail
cd "$(dirname "$0")"
lean="${1:-$HOME/.cache/lean-4.15.0}/lean-4.15.0-linux/bin/lean"
for x in A B; do
  ut="$(mktemp -d)"
  [ $x = A ] && modell=../../bevis-hele-brev-2026-12-25 || modell=../modell
  cp "$modell/Modell.lean" "$modell/Eksempler.lean" "$ut"
  { cat start-$x.lean; cat felles.lean; } > "$ut/Forloepene.lean"
  (cd "$ut"; export LEAN_PATH="$ut"; "$lean" -o Modell.olean Modell.lean; "$lean" -o Eksempler.olean Eksempler.lean; "$lean" --run Forloepene.lean) > "resultat-$x.txt"
done
