#!/usr/bin/env bash
# Kjører settene hver for seg og samtidig.   ./alle.sh <leser a> <leser b> [lengde]
cd "$(dirname "$0")" || exit 1
for s in enighet versjoner varsler påberopelsen følgene fristen 'den første modellen'; do node kjoer.ts "$1" "$2" "${3:-4}" "$s" > "/tmp/entydig-$s.txt" 2>&1 & done
wait
cat /tmp/entydig-{enighet,versjoner,varsler,påberopelsen,følgene,fristen,"den første modellen"}.txt | grep -v '^$\|^Til sammen'
