#!/usr/bin/env bash
# Prøver forrige versjon av løsningen mot den nye basen (DL-U22): testene i <commit>
# kjøres med koden derfra mot en base som er oppgradert med database/ i dette treet.
#
#   KOE_SQLSERVER_TILKOBLING=... scripts/ci/forrige_versjon.sh <commit> [testfil ...]
#
# Bare testene som får basen fra malen, kjøres. De andre bygger basen fra filene i sitt
# eget tre og ville bare prøvd forrige versjon mot seg selv.
set -euo pipefail

commit="$(git rev-parse --verify "$1^{commit}")"
shift
rot="$(git rev-parse --show-toplevel)"
kopi="$(mktemp -d)/forrige"
git -C "$rot" worktree add -q --detach "$kopi" "$commit"
trap 'git -C "$rot" worktree remove --force "$kopi"' EXIT

if git -C "$rot" diff --quiet "$commit" -- package-lock.json; then
  ln -s "$rot/node_modules" "$kopi/node_modules"
else
  (cd "$kopi" && HUSKY=0 npm ci)
fi
# Gir malen sin egen sum, så den vanlige malen for committen ikke skrives over.
echo "// $kopi" >> "$kopi/server/tester/sqlserver.ts"

node "$rot/scripts/ci/forrige_mal.ts" "$kopi"

cd "$kopi"
if [ $# -eq 0 ]; then
  mapfile -t tester < <(grep -lE "/testbase\.ts'|kopierMigrertTestbase" server/tester/*.test.ts | grep -v testmal)
  set -- "${tester[@]}" sprakprove/
fi
npx vitest run "$@"
