"""Teller når rekkefølgen brevene registreres i, betyr noe for utfallet.

Leser forløpene fra Kjoer.lean (standard inn). Forløp med de samme brevene hører sammen. Hvert av dem
sammenlignes med det der brevene er registrert i datorekkefølge.
"""

import collections
import json
import sys


def utfallet(r):
    return json.dumps([sorted(r["poster"], key=lambda p: p["post"]), r["forholdet"]])


def tell(rader):
    grupper = collections.defaultdict(list)
    for r in rader:
        grupper[json.dumps(sorted(r["brev"], key=lambda b: b["nr"]))].append(r)
    flere = ulike = uten_spor = 0
    for gruppe in grupper.values():
        fasit = next(utfallet(r) for r in gruppe if [b["nr"] for b in r["brev"]] == sorted(b["nr"] for b in r["brev"]))
        flere += len({utfallet(r) for r in gruppe}) > 1
        for r in gruppe:
            if utfallet(r) != fasit:
                ulike += 1
                uten_spor += not r["merker"] and not r["medDatoen"]
    return len(grupper), flere, sum(map(len, grupper.values())), ulike, uten_spor


def main():
    etter_kanal = collections.defaultdict(list)
    for linje in sys.stdin:
        r = json.loads(linje)
        etter_kanal[r["brev"][0]["kanal"]].append(r)
    for kanal, rader in etter_kanal.items():
        sett, flere, forlop, ulike, uten_spor = tell(rader)
        print(
            f"kravet {kanal}: {sett} brevsett, {flere} med flere utfall. "
            f"{forlop} forløp, {ulike} ulike datorekkefølgen, {uten_spor} av dem uten merke og dato"
        )


if __name__ == "__main__":
    main()
