#!/usr/bin/env bash
# Kjører forløpene for hullene mot modellen i 1b40c27, og hindringen i en kopi der hindringen er lagt til.
# Trenger Lean 4.15.0, som kontroller.sh i bevis-streng-2026-12-25 henter. Endrer ikke modellen.
set -euo pipefail
her="$(cd "$(dirname "$0")" && pwd)"
export PATH="${LEAN:-$HOME/.cache/lean-4.15.0/lean-4.15.0-linux/bin}:$PATH"
tmp="$(mktemp -d)"; trap 'rm -rf "$tmp"' EXIT
rot="$(git -C "$her" rev-parse --show-toplevel)"
git -C "$rot" cat-file -e 1b40c27 2>/dev/null || git -C "$rot" fetch -q origin claude/bevis-streng-3462
git -C "$rot" archive 1b40c27 docs/vedlegg/bevis-streng-2026-12-25 | tar -x -C "$tmp" --strip-components=3
cp -r "$tmp" "$tmp-h"; trap 'rm -rf "$tmp" "$tmp-h"' EXIT

cd "$tmp"; mkdir ut; export LEAN_PATH="$tmp/ut"
for f in Modell Eksempler; do lean -o "ut/$f.olean" "$f.lean"; done
lean "$her/Hull.lean"

# Hindringen (33.1) er en forutsetning med følgen «tapt». To linjer i modellen er endret.
cd "$tmp-h"; mkdir -p ut; export LEAN_PATH="$tmp-h/ut"
sed -i 's/inductive Punkt | p32_2 | p33_4/inductive Punkt | p32_2 | p33_1 | p33_4/; s/  | .p32_2 | .p33_4 | .p33_6_2/  | .p32_2 | .p33_1 | .p33_4 | .p33_6_2/' Modell.lean
while read -r linje; do
  jobber=(); for f in $linje; do lean -DwarningAsError=true -o "ut/$f.olean" "$f.lean" > "$f.logg" 2>&1 & jobber+=($!); done
  for j in "${jobber[@]}"; do wait "$j"; done
done < rekkefolge.txt
echo "Alle bevisene E1–E12 holder med hindringen"
lean "$her/Hindring.lean"
