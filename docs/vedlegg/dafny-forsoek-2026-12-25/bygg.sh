#!/usr/bin/env bash
# Kontrollerer bevisene og bygger Modell.dfy til én JavaScript-fil, utenfor repoet.
# Krever .NET 8 (apt-get install dotnet-runtime-8.0) og `npm ci` i repoet.
# Bruk: ./bygg.sh <mappe for verktøyet> <mappe for det som bygges>
set -euo pipefail
her="$(cd "$(dirname "$0")" && pwd)"
repo="$(git -C "$her" rev-parse --show-toplevel)"
verktoy="$1"; ut="$2"
mkdir -p "$verktoy" "$ut"
verktoy="$(cd "$verktoy" && pwd)"; ut="$(cd "$ut" && pwd)"
if [ ! -x "$verktoy/dafny/dafny" ]; then
  curl -sSfL -o "$verktoy/dafny.zip" \
    https://github.com/dafny-lang/dafny/releases/download/v4.11.0/dafny-4.11.0-x64-ubuntu-22.04.zip
  echo "a46a9ff7cdd720f7955854c78e95df13f4cfe6b80691b05f8654fe19e8267179  $verktoy/dafny.zip" | sha256sum -c -
  unzip -q "$verktoy/dafny.zip" -d "$verktoy"
  rm "$verktoy/dafny.zip"
fi
dafny="$verktoy/dafny/dafny"
if [ ! -d "$ut/node_modules/bignumber.js" ]; then
  npm install --silent --no-save --prefix "$ut" bignumber.js@9.3.1
fi

"$dafny" verify --verify-included-files --verification-time-limit 10 "$her/Bevis.dfy"
"$dafny" audit "$her/Bevis.dfy" | tee "$ut/audit.txt"
grep -q '0 findings' "$ut/audit.txt"

"$dafny" translate js --no-verify --include-runtime -o "$ut/modell" "$her/Modell.dfy" > /dev/null
{ cat "$ut/modell.js"; echo 'module.exports = { BigNumber, _dafny, Modell };'; } > "$ut/modell.cjs"
echo "import d from './modell.cjs'; export const { BigNumber, _dafny, Modell } = d;" > "$ut/inngang.mjs"
"$repo/node_modules/.bin/rolldown" "$ut/inngang.mjs" --format esm --minify -o "$ut/kjerne.mjs" --log-level warn
cp "$her"/*.ts "$her"/*.mts "$her"/*.mjs "$ut/" 2>/dev/null || true
wc -c "$ut/kjerne.mjs"
