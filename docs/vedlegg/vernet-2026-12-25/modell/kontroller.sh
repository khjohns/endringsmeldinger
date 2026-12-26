#!/usr/bin/env bash
# Kontrollerer alle bevisene og prøvene, og kjører modellen. Bruk: ./kontroller.sh [mappe til Lean, standard ~/.cache/lean-4.15.0]
set -euo pipefail
her="$(cd "$(dirname "$0")" && pwd)"
lean_mappe="${1:-$HOME/.cache/lean-4.15.0}"
ut="$(mktemp -d)"
trap 'rm -rf "$ut"' EXIT
cd "$her"
if grep -nE '\b(sorry|admit|native_decide|axiom|unsafe|implemented_by|extern)\b|debug\.' ./*.lean; then
  echo 'Bevisene skal ikke bruke ordene over.' >&2; exit 1
fi
for navn in $(sed -nE 's/^theorem ([^ ]+).*/\1/p' Bevis*.lean); do
  grep -qx "#print axioms $navn" Aksiomer.lean || { echo "Aksiomer.lean mangler $navn." >&2; exit 1; }
done
./bygg.sh "$ut" "$lean_mappe"
export PATH="$lean_mappe/lean-4.15.0-linux/bin:$PATH"
export LEAN_PATH="$ut"
kontroller() { lean -DwarningAsError=true -o "$ut/$1.olean" "$1.lean"; }
kontroller Proever & proever=$!
for fil in Bevis1 Bevis2 Bevis3 Bevis4 Bevis5 Bevis6 Bevis7; do kontroller $fil; done
wait $proever
mkdir -p resultater
lean -DwarningAsError=true Aksiomer.lean > resultater/aksiomer.txt
if grep -v 'depends on axioms: \[\(propext\|Quot.sound\|Classical.choice\|, \)*\]$' resultater/aksiomer.txt \
    | grep -v 'does not depend on any axioms$'; then
  echo 'Et bevis bruker andre aksiomer enn de tre i Lean.' >&2; exit 1
fi
# Kommandoen feiler når en kontroll er brutt.
{
  echo '# Alle korte forløp'
  echo
  echo '| Sett | Hendelser etter starten, inntil | Gyldige forløp | Hendelser som avvises | Brudd på kontrollene |'
  echo '| --- | --- | --- | --- | --- |'
  mkdir "$ut/o"; jobber=()
  for sett in en-post to-poster frister ny-sak begge tre-poster justerte; do
    "$ut/kjoer" oversikt "$sett" "$([ "$sett" = justerte ] && echo 3 || echo 4)" > "$ut/o/$sett" & jobber+=($!)
  done
  for jobb in "${jobber[@]}"; do wait "$jobb"; done
  cat "$ut"/o/*
  echo
  echo '# Lange, tilfeldige forløp'
  echo
  echo '| Forløp | Hendelser som tas imot | Hendelser som avvises | Brudd på kontrollene |'
  echo '| --- | --- | --- | --- |'
  jobber=()
  for froe in 1 501 1001 1501; do "$ut/kjoer" tilfeldige 500 40 "$froe" oversikt > "$ut/t$froe" & jobber+=($!); done
  for jobb in "${jobber[@]}"; do wait "$jobb"; done
  cat "$ut"/t1 "$ut"/t501 "$ut"/t1001 "$ut"/t1501
} > "$ut/oversikt.md"
mv "$ut/oversikt.md" resultater/oversikt.md
# Forløpene CI kjører mot utfallsdelen. De er de samme hver gang.
KJOER="$ut/kjoer" ./forloep.sh "$ut/forloepene" 3 100
cp "$ut/forloepene/funnene.jsonl" resultater/
cat "$ut"/forloepene/*.jsonl | gzip -9n > resultater/forloepene.jsonl.gz
echo 'Alle bevisene, forløpene og prøvene er kontrollert, og resultater/ er skrevet.'
