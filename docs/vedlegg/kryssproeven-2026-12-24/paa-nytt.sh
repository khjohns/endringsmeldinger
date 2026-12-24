#!/usr/bin/env bash
# Prøver en ny utgave av modellen mot målingen, den tredje fasiten og resultatene fra kjernen. Om lag et halvt minutt.
#   ./paa-nytt.sh <commit>   (uten: `bd75c36`). Uten -v i VIS: bare tallene. VIS=-v gir forløpene.
set -euo pipefail
her=$(cd "$(dirname "$0")" && pwd); S=$(mktemp -d); trap 'rm -rf "$S"' EXIT
export MODELLEN=${1:-bd75c36} KILDER=$S/kilder
cd "$her"
./hent.sh "$KILDER"
./forloepene.sh "$S"
tar -C "$S" -xzf resultater/kjernen.tar.gz
echo "Modellen på $MODELLEN"
echo; echo "## 1. Målingens forløp"; node del1.ts ${VIS:-}
echo; echo "## 2. Forløpene målingen ikke svarer på"; node utelatt.ts
echo; echo "## 3. Alle forløp med opptil fem brev"; node alle.ts 5 vederlag ${VIS:-}; node alle.ts 5 frist ${VIS:-}
echo; echo "## 4. B og B′"; node avkallet.ts
echo; echo "## 5. Den tredje fasiten"; node tredje.ts "$S/r"
echo; echo "## 6. Kjernen der B og B′ er ulike"; python3 bmerket.py "$S/kavk.json" "$S/r"
echo; echo "## 7. Den lille rettingen mot dagens kjerne"; node ny-feil.ts "$S"
echo; echo "## 8. Kjernen mot modellen"; K=$KILDER/maaling
node kjernen.ts "$S/r" 1=$K/sett-1.json 2=$K/sett-2.json 3=$K/sett-3.json k4v="$S/k4v.json" k4f="$S/k4f.json" kavk="$S/kavk.json" ${VIS:-}
