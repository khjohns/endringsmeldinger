#!/usr/bin/env bash
# Hele prøven av modellen og lesernes svar. Bruker om lag ett og et halvt minutt på fire kjerner.
# Feiler når modellen bryter fasiten, et eksempel, et moteksempel eller et krav, eller når en innlagt feil ikke blir fanget. Lesernes hull bare telles.
#   ./proev-alt.sh [lengde]       Uten kjernen, som kjøres for seg (se kjernen.proeve.ts).
cd "$(dirname "$0")" || exit 1
mappe=$(mktemp -d)
export mappe
nr=0
: > "$mappe/koe"
# Overskriften (tom: som den forrige) og kommandoen. Utdataene vises i denne rekkefølgen.
proev() { nr=$((nr + 1)); local n; n=$(printf '%03d' $nr); [ -n "$1" ] && printf '\n== %s\n' "$1" > "$mappe/$n.a"; printf '%s\t%s\n' "$n" "$2" >> "$mappe/koe"; }
proev "Fasiten for forholdet, trekk og lukking" "node hele.ts | grep -v '^|'"
proev "Moteksemplene" "node moteksempler.ts modellen.ts"
proev "Kravposter uten beløp" "node oppgjoeret.ts; node omdoept.ts 3"
proev "Eksemplene" "node eksempler.ts modellen.ts leser-a.ts leser-b.ts"
proev "De 121 radene, sammenlignet med dagens regler" "node radene.ts modellen.ts leser-a.ts leser-b.ts"
proev "Ett spørsmål om gangen" "node automat.ts 4"
proev "" "node automat.ts 3 like"
overskrift="Egenskapene for hele saken"
for r in B A "B uten godtakelsen" C; do proev "$overskrift" "node egenskaper.ts 3 4 '$r'"; overskrift=; done
for l in "modellen.ts modellen.ts ${1:-4}" "leser-a.ts modellen.ts 3" "leser-b.ts modellen.ts 3"; do
  overskrift="Kravene, $l"
  for s in enighet versjoner varsler påberopelsen følgene fristen "den første modellen"; do
    proev "$overskrift" "node kjoer.ts $l '$s' | grep -v '^\$\|^Til sammen'$([[ $l == leser* ]] && echo " | grep 'forløp,'")"; overskrift=
  done
done
xargs -a "$mappe/koe" -d '\n' -P "$(nproc)" -I{} bash -c 'n=${1%%$'"'\t'"'*}; bash -c "${1#*$'"'\t'"'}" > "$mappe/$n.b" 2>&1' _ {}
{ echo; echo "== Prøven av prøven"; node proev-proeven.ts; } > "$mappe/900.b" 2>&1
cat "$mappe"/*.[ab] > "$mappe/ut"; cat "$mappe/ut"
sed -E '/(modellen.ts|oppgjøret): ([0-9]+) av \2 /d' "$mappe/ut" > "$mappe/feil"
feil=0
grep -qE '^IKKE FANGET|^FEIL|Error|== Krav som brytes: [1-9]|modellen.ts: .*(som i eksemplene|som ventet)|avvik$|^oppgjøret: |, [1-9][0-9]* med et annet svar|^B: .* [1-9][0-9]* av [0-9]+ egenskaper' "$mappe/feil" && feil=1
# En prøve som ikke skrev noe, er også en feil.
for n in $(cut -f1 "$mappe/koe") 900; do [ -s "$mappe/$n.b" ] || { echo "Prøve $n skrev ingenting: $(grep "^$n" "$mappe/koe")"; feil=1; }; done
rm -r "$mappe"
if [ $feil = 1 ]; then echo; echo "Noe stemmer ikke. Se over."; exit 1; fi
echo; echo "Alt stemmer."
