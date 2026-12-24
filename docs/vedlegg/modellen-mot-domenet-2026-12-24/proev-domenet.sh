#!/usr/bin/env bash
# Prøver modellen mot det vi vet om domenet (#3462): setningene, bevis-sakene og reglene. Tar noen sekunder.
# Feiler ved et avvik som ikke står i kjente-avvik.json, eller når en regel ikke er sortert.
#   ./proev-domenet.sh [mappa med saken.ts] [-v]
cd "$(dirname "$0")" || exit 1
v=
for a in "$@"; do if [ "$a" = -v ]; then v=-v; else MODELL=$(cd "$OLDPWD" && cd "$a" && pwd) || exit 2; export MODELL; fi; done
feil=0
for f in del1.ts del2.ts regler.ts; do node "$f" $v || feil=1; done
[ $feil = 0 ] && echo && echo "Domenet: ingen nye avvik." || { echo; echo "Domenet: NYE AVVIK, se over."; }
exit $feil
