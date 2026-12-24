#!/usr/bin/env bash
# Henter kildene kryssprøven leser, uendret og fra faste commiter, til mappa i $1.
set -euo pipefail
ut=$1; modellen=${MODELLEN:-bd75c36}; maalingen=${MAALINGEN:-9d5c5dc}
mkdir -p "$ut/modell" "$ut/maaling"
for f in saken utsagn format; do git show "$modellen:docs/vedlegg/varselvedtaket-2026-12-24/entydig/$f.ts" > "$ut/modell/$f.ts"; done
for f in fasit.ts brevsett.ts brevsett.json; do git show "$maalingen:docs/vedlegg/rekkefoelgen-2026-12-24/$f" > "$ut/maaling/$f"; done
cd "$ut/maaling"
node brevsett.ts 991 sett-2.json > /dev/null
node brevsett.ts 992 sett-3.json > /dev/null
cp brevsett.json sett-1.json
