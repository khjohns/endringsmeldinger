#!/usr/bin/env bash
# Hele prøven av modellen og av teksten i utkast 9. Bruker om lag to minutter.
# Feiler når modellen bryter fasiten, et eksempel, et moteksempel eller et krav, eller når en innlagt feil ikke blir fanget. Lesernes hull bare telles.
#   ./proev-alt.sh [lengde]       Uten kjernen, som kjøres for seg (se kjernen.proeve.ts).
cd "$(dirname "$0")" || exit 1
ut=$(mktemp)
mappe=$(mktemp -d)
{
  echo "== Fasiten for forholdet, trekk og lukking"; node hele.ts | grep -v '^|'
  echo; echo "== Moteksemplene"; node moteksempler.ts modellen.ts
  echo; echo "== Kravposter uten beløp"; node oppgjoeret.ts; node omdoept.ts 3
  echo; echo "== Eksemplene"; node eksempler.ts modellen.ts leser-a.ts leser-b.ts
  echo; echo "== De 121 radene, sammenlignet med dagens regler"; node radene.ts modellen.ts leser-a.ts leser-b.ts
  echo; echo "== Ett spørsmål om gangen"; node automat.ts 4
} > "$mappe/1" 2>&1 &
{ echo; echo "== Egenskapene for hele saken"; for r in A B "B uten godtakelsen" C; do node egenskaper.ts 3 4 "$r" & done; wait; } > "$mappe/2" 2>&1 &
wait
{
  echo; echo "== Kravene i modellen"; ./alle.sh modellen.ts modellen.ts "${1:-4}"
  for l in "leser-a.ts modellen.ts" "leser-b.ts modellen.ts"; do
    echo; echo "== $l med opptil tre brev (gruppene: ./alle.sh $l 3)"; # shellcheck disable=SC2086
    ./alle.sh $l 3 | grep 'forløp,'
  done
} > "$mappe/3" 2>&1
{ echo; echo "== Prøven av prøven"; node proev-proeven.ts; } > "$mappe/4" 2>&1
cat "$mappe"/[1-4] | tee "$ut"
if grep -qE '^IKKE FANGET|^FEIL|Error|== Krav som brytes: [1-9]|modellen.ts: .*(som i eksemplene|som ventet)|avvik$|^oppgjøret: |, [1-9][0-9]* med et annet svar|^B: .* [1-9][0-9]* av 11 egenskaper' <(sed -E '/(modellen.ts|oppgjøret): ([0-9]+) av \2 /d' "$ut"); then echo; echo "Noe stemmer ikke. Se over."; exit 1; fi
echo; echo "Alt stemmer."
