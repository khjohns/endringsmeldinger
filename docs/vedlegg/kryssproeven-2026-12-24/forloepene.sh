#!/usr/bin/env bash
# Lager forløpene til kjernen som ikke er i målingens sett. forloepene.sh <arbeidsmappe>, med KILDER satt.
set -euo pipefail
her=$(cd "$(dirname "$0")" && pwd)
node "$her/korte.ts" 4 vederlag "$1/k4v.json" > /dev/null; node "$her/korte.ts" 4 frist "$1/k4f.json" > /dev/null
node "$her/avkallet.ts" "$1/kavk.json" > /dev/null; node "$her/tredje.ts" skriv "$1/tredje.json"
