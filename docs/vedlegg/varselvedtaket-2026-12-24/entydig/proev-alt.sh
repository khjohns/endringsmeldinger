#!/usr/bin/env bash
# Hele prøven av utkastet som gjelder: eksemplene, de 121 radene, alle forløpene med kravene, og prøven av prøven.
#   ./proev-alt.sh [lengde]       Uten kjernen, som kjøres for seg (se kjernen.proeve.ts).
cd "$(dirname "$0")" || exit 1
ut=$(mktemp)
{
  echo "== Eksemplene"; node eksempler.ts modellen.ts leser-a.ts leser-b.ts
  echo; echo "== De 121 radene, sammenlignet med dagens regler"; node radene.ts modellen.ts leser-a.ts leser-b.ts
  echo; echo "== Leser A mot leser B"; ./alle.sh leser-a.ts leser-b.ts "${1:-4}"
  echo; echo "== Leser A mot modellen"; ./alle.sh leser-a.ts modellen.ts "${1:-4}"
  echo; echo "== Prøven av prøven"; node proev-proeven.ts
} 2>&1 | tee "$ut"
if grep -qE '^IKKE FANGET|^FEIL I|Error|== (Krav som brytes|Uenigheter): [1-9]' "$ut"; then echo; echo "Noe stemmer ikke. Se over."; exit 1; fi
echo; echo "Alt stemmer."
