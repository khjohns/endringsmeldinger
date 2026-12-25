#!/usr/bin/env bash
# Henter Lean 4.15.0 (om lag 1,4 GB utpakket) utenfor repoet, kontrollerer alle bevisene og kjører
# modellen. Bruk: ./kontroller.sh [mappe til Lean, standard ~/.cache/lean-4.15.0]
set -euo pipefail
her="$(cd "$(dirname "$0")" && pwd)"
lean_mappe="${1:-$HOME/.cache/lean-4.15.0}"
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
ut="$(mktemp -d)"
trap 'rm -rf "$ut"' EXIT
export LEAN_PATH="$ut"
cd "$her"
if grep -nE '\b(sorry|admit|native_decide|axiom|unsafe|implemented_by|extern)\b|debug\.' ./*.lean; then
  echo 'Bevisene skal ikke bruke ordene over.' >&2; exit 1
fi
# Hver linje i rekkefolge.txt er filer som kan kontrolleres samtidig.
while read -r linje; do
  jobber=()
  for fil in $linje; do
    echo "== $fil"
    lean -DwarningAsError=true -o "$ut/$fil.olean" "$fil.lean" &
    jobber+=($!)
  done
  for jobb in "${jobber[@]}"; do wait "$jobb"; done
done < rekkefolge.txt
mkdir -p resultater
lean -DwarningAsError=true Aksiomer.lean > resultater/aksiomer.txt
if grep -v 'depends on axioms: \[\(propext\|Quot.sound\|Classical.choice\|, \)*\]$' resultater/aksiomer.txt \
    | grep -v 'does not depend on any axioms$'; then
  echo 'Et bevis bruker andre aksiomer enn de tre i Lean.' >&2; exit 1
fi
# Alle korte forløp, ett sett per prosess. Kommandoen feiler når en kontroll er brutt.
jobber=()
for sett in to-poster en-post frister; do
  lean --run Kjoer.lean oversikt "$sett" > "$ut/$sett.md" &
  jobber+=($!)
done
for jobb in "${jobber[@]}"; do wait "$jobb"; done
cat "$ut/to-poster.md" "$ut/en-post.md" "$ut/frister.md" > resultater/oversikt.md
lean --run Kjoer.lean forloep to-poster 1 > resultater/to-poster-1.jsonl
echo 'Alle bevisene, forløpene og prøvene er kontrollert, og resultater/ er skrevet.'
