#!/usr/bin/env python3
"""Skriver ut feilinnføringene som ikke ble oppdaget, fra en lagret CI-logg.

Formål: lese en rød feilinnføringsjobb uten å lese hele loggen (#2833). Ansvarlig: khjohns.
Avhengigheter: bare standardbiblioteket.

  python3 scripts/feilinnforingslogg.py <lagret logg> [<lagret logg> ...]

Skriptet skriver linjen for hver feilinnføring som ikke ble oppdaget, med endringen og
grunnen under, og sammendraget. Tidsstempelet GitHub setter foran hver linje, er
fjernet. Hvordan loggen hentes, står i .claude/skills/miljo/feilinnforinger.md, og
testene i verktoy/tester/test_skript/test_feilinnforingslogg.py.
"""

from __future__ import annotations

import re
import sys
from collections.abc import Iterable, Iterator

GRUNN = ("  målet feilet ikke", "  ikke en assertion", "  suitefeil", "  tidsavbrudd")


def uoppdagede(linjer: Iterable[str]) -> Iterator[str]:
    blokk = False
    for linje in linjer:
        linje = re.sub(r"^\S+Z ", "", linje)
        if re.match(r"F\d+\w* .*: IKKE", linje) or "mutasjonene ble oppdaget" in linje:
            blokk = True
            yield linje
        elif blokk and (linje.startswith(GRUNN) or re.match(r"  \S+\.ts: ", linje)):
            yield linje[:200]
        elif not linje.startswith("  "):
            blokk = False


def main(argv: list[str] | None = None) -> int:
    stier = sys.argv[1:] if argv is None else argv
    if not stier:
        print("Bruk: python3 scripts/feilinnforingslogg.py <lagret logg> [...]", file=sys.stderr)
        return 2
    for sti in stier:
        with open(sti, encoding="utf-8") as fil:
            for linje in uoppdagede(fil.read().split("\n")):
                print(linje)
    return 0


if __name__ == "__main__":
    sys.exit(main())
