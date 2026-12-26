#!/usr/bin/env bash
# Skriver forløpene som JSON, én fil per sett: funnene, alle korte forløp og de lange, tilfeldige.
# Bruk: ./forloep.sh <mappe> [hendelser i de korte, standard 4] [antall tilfeldige, standard 200] [første frø, standard 1] [mappe til Lean]
set -euo pipefail
ut="$(mkdir -p "$1" && cd "$1" && pwd)"
dybde="${2:-4}"; antall="${3:-200}"; froe="${4:-1}"
her="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
if [ -z "${KJOER:-}" ]; then
  bygget="$(mktemp -d)"
  trap 'rm -rf "$bygget"' EXIT
  "$her/bygg.sh" "$bygget" "${5:-$HOME/.cache/lean-4.15.0}"
  KJOER="$bygget/kjoer"
fi
"$KJOER" funnene > "$ut/funnene.jsonl"
for sett in en-post to-poster frister ny-sak begge tre-poster justerte; do
  # Settet med justerte enhetspriser har så mange svar at det er ett steg kortere.
  "$KJOER" korte "$sett" "$([ "$sett" = justerte ] && echo $((dybde - 1)) || echo "$dybde")" > "$ut/$sett.jsonl"
done
"$KJOER" tilfeldige "$antall" 40 "$froe" json > "$ut/tilfeldige.jsonl"
