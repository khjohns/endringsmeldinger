#!/usr/bin/env bash
# Hele prøven av utkastet som gjelder: eksemplene, de 121 radene, alle forløpene med kravene, og prøven av prøven.
# Feiler når modellen bryter et eksempel eller et krav, eller når en innlagt feil ikke blir fanget. Lesernes hull bare telles.
#   ./proev-alt.sh [lengde]       Uten kjernen, som kjøres for seg (se kjernen.proeve.ts).
cd "$(dirname "$0")" || exit 1
ut=$(mktemp)
{
  echo "== Eksemplene"; node eksempler.ts modellen.ts leser-a.ts leser-b.ts
  echo; echo "== De 121 radene, sammenlignet med dagens regler"; node radene.ts modellen.ts leser-a.ts leser-b.ts
  echo; echo "== Kravene i modellen"; ./alle.sh modellen.ts modellen.ts "${1:-4}"
  for l in "leser-a.ts leser-b.ts" "leser-a.ts modellen.ts" "leser-b.ts modellen.ts"; do
    echo; echo "== $l (gruppene: ./alle.sh $l)"; # shellcheck disable=SC2086
    ./alle.sh $l "${1:-4}" | grep 'forløp,'
  done
  echo; echo "== Prøven av prøven"; node proev-proeven.ts
} 2>&1 | tee "$ut"
if grep -qE '^IKKE FANGET|^FEIL I|Error|== Krav som brytes: [1-9]|modellen.ts: .*som i eksemplene' <(sed '/modellen.ts: \([0-9]*\) av \1 som/d' "$ut"); then echo; echo "Noe stemmer ikke. Se over."; exit 1; fi
echo; echo "Alt stemmer."
