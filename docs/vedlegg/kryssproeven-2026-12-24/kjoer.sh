#!/usr/bin/env bash
# Kjører kjernen i tre utgaver på målingens sett og de korte forløpene. kjoer.sh <arbeidsmappe>, om lag 15 minutter på fire kjerner.
# BARE=<regex> velger jobbene (utgave,sett,nummer,del).
set -euo pipefail
rot=$(git rev-parse --show-toplevel); her=$(cd "$(dirname "$0")" && pwd); S=$(mkdir -p "$1" && cd "$1" && pwd); maaling=9d5c5dc
V=docs/vedlegg/rekkefoelgen-2026-12-24
export KILDER=$S/kilder S
"$her/hent.sh" "$KILDER"
mkdir -p "$S/r"
"$her/forloepene.sh" "$S"
# av: main på 696a69d. pr3482: med #3482. e2: med den lille rettingen i tillegg.
for u in av pr3482 e2; do
  git worktree add -q --detach "$S/w-$u" 696a69d
  ln -s "$rot/node_modules" "$S/w-$u/node_modules"
  cd "$S/w-$u"
  [ $u = av ] || git -c user.name=proeve -c user.email=proeve@example.invalid merge -q --no-edit 31491ea
  [ $u != e2 ] || git show $maaling:$V/liten-retting.diff | git apply
  git diff 696a69d $maaling -- kjerne/tester/brevsak.ts | git apply
  mkdir -p $V
  for f in $V/fasit.ts $V/brevsett.ts kjerne/tester/rekkefoelgenproeve.ts kjerne/tester/rekkefoelgenproeve.test.ts; do git show $maaling:$f > $f; done
  python3 -I "$her/leseren.py" .
  sed -i 's/}, 300_000);/}, 1_500_000);/' kjerne/tester/rekkefoelgenproeve.test.ts
  cd "$rot"
done
en() { IFS=, read -r u sett nr del <<<"$1"; case $nr in k*|tredje) B=$S/$nr.json;; *) B=$KILDER/maaling/sett-$nr.json;; esac
  cd "$S/w-$u" && BREVSETT=$B SETT=$sett DEL=$del UT=$S/r/$u-$sett-$nr-${del%/*}.json npx vitest run --testTimeout=1500000 kjerne/tester/rekkefoelgenproeve.test.ts > /dev/null; }
export -f en
for u in av pr3482 e2; do for n in 1 2 3; do echo "$u,A,$n,0/1"; echo "$u,B,$n,0/1"; done; echo "$u,A,kavk,0/1"; echo "$u,A,tredje,0/1"; for n in k4v k4f; do for d in 0 1 2 3; do echo "$u,A,$n,$d/4"; done; done; done | grep -E "${BARE:-.}" | xargs -P4 -I{} bash -c 'en {}'
# Resultatene pakkes, så modellen kan prøves på nytt uten å kjøre kjernen (paa-nytt.sh).
[ -n "${BARE:-}" ] || tar -C "$S" --sort=name --mtime=@0 --owner=0 --group=0 -czf "$her/resultater/kjernen.tar.gz" r
