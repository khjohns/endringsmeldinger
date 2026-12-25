#!/usr/bin/env bash
# Henter Lean 4.15.0 (om lag 1,4 GB utpakket) utenfor repoet, og bygger programmet som kjører forløpene.
# Bruk: ./bygg.sh <mappe for .olean og programmet kjoer> [mappe til Lean, standard ~/.cache/lean-4.15.0]
set -euo pipefail
ut="$(cd "$1" && pwd)"
lean_mappe="${2:-$HOME/.cache/lean-4.15.0}"
sum=8eceac177fe2e2828f71add0d458e6a91187ce6d4f67d0f0364061b9e3dca59b
if [ ! -x "$lean_mappe/lean-4.15.0-linux/bin/lean" ]; then
  mkdir -p "$lean_mappe"
  curl -sSfL -o "$lean_mappe/lean.zip" \
    https://github.com/leanprover/lean4/releases/download/v4.15.0/lean-4.15.0-linux.zip
  echo "$sum  $lean_mappe/lean.zip" | sha256sum -c -
  unzip -q "$lean_mappe/lean.zip" -d "$lean_mappe"
  rm "$lean_mappe/lean.zip"
fi
export PATH="$lean_mappe/lean-4.15.0-linux/bin:$PATH"
export LEAN_PATH="$ut"
cd "$(dirname "${BASH_SOURCE[0]}")"
jobber=()
# Filene på samme linje bygger ikke på hverandre.
for linje in Modell Eksempler 'Korte Funnene' Json Tilfeldig Kjoer; do
  lag=()
  for fil in $linje; do
    lean -DwarningAsError=true -o "$ut/$fil.olean" -c "$ut/$fil.c" "$fil.lean" & lag+=($!)
  done
  for jobb in "${lag[@]}"; do wait "$jobb"; done
  for fil in $linje; do leanc -O1 -c "$ut/$fil.c" -o "$ut/$fil.o" & jobber+=($!); done
done
for jobb in "${jobber[@]}"; do wait "$jobb"; done
leanc -o "$ut/kjoer" "$ut"/*.o
