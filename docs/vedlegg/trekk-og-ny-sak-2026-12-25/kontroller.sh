#!/usr/bin/env bash
# Prøver alternativene i en kopi av Lean-modellen. Bruk: ./kontroller.sh <mappa med modellen på e86aabf>
# Modellens egen kontroller.sh henter Lean 4.15.0 til ~/.cache/lean-4.15.0 når den ikke er der.
set -euo pipefail
her="$(cd "$(dirname "$0")" && pwd)"
modellen="$(cd "$1" && pwd)"
ut="$(mktemp -d)"
trap 'rm -rf "$ut"' EXIT
for navn in A B brytere; do cp -r "$modellen" "$ut/$navn"; done
patch -s -d "$ut/B" -p0 < "$her/alternativ-b.patch"
patch -s -d "$ut/brytere" -p0 < "$her/brytere.patch"
# Alle bevisene, prøvene og de korte forløpene for B.
(cd "$ut/B" && ./kontroller.sh)
export PATH="$HOME/.cache/lean-4.15.0/lean-4.15.0-linux/bin:$PATH"
bygg() {
  for fil in Modell Eksempler Korte; do (cd "$ut/$1" && LEAN_PATH="$ut/$1" lean -o "$ut/$1/$fil.olean" "$fil.lean"); done
}
for navn in A B brytere; do bygg "$navn" & done; wait
for navn in A B; do echo "== Forløpene i $navn"; LEAN_PATH="$ut/$navn" lean --run "$her/Forloep.lean"; done
LEAN_PATH="$ut/B" lean "$her/Arv.lean"
LEAN_PATH="$ut/brytere" lean "$her/AlternativC.lean"
echo '== Reglene som slås av'
for m in A B C E; do
  LEAN_PATH="$ut/brytere" lean --run "$her/Regler.lean" "$m" 3 avsluttetKanTrekkes nyttAvslagAapnerIkke &
done; wait
