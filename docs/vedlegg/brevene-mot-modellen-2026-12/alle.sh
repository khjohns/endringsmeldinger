#!/usr/bin/env bash
# Kjører proev.ts på alle forløpene fra brevsett.sh, og samler resultatet. Bruk: ./alle.sh <mappa med .jsonl> <utmappe>
set -euo pipefail
cd "$(dirname "$0")"; mkdir -p "$2"
jobber=()
for fil in "$1"/*.jsonl; do node proev.ts "$fil" "$2" & jobber+=($!); done
for j in "${jobber[@]}"; do wait "$j"; done
