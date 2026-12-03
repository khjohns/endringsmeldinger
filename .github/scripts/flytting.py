"""Hvilke versjoner endringene i kjernen krever: regelversjonsvakten (#309).

Leser `git diff --name-status -M FRA HEAD` for kjernen utenom testene på stdin og
skriver én linje per krav, `REGELVERSJON<TAB>sti` eller
`PROJEKSJONSVERSJON<TAB>sti`. En fil som bare er flyttet, skrives som
`flyttet<TAB>sti`. Omfanget står bare her: REGELVERSJON dekker `REGELVERSJON`,
PROJEKSJONSVERSJON resten av kjernen (B-14, MM-U11, #330). Frysingen og teksten i et spor
(`kjerne/spor/<spor>/frysing.ts` og `tekst.ts`) dekkes som `frosset/` (#1783). Ordlyden
(`kjerne/frosset/ordlyd.ts` og `ordlyd.ts` i fristen og vederlaget) krever bare
PROJEKSJONSVERSJON (MM-U58, #2298). Ordlyden for forholdet har kodene og hjemlene i
`FORHOLDSGRUPPER` og dekkes som `frosset/` til #2596 er løst.

En omdøpt eller endret fil er bare flyttet når teksten utenfor import- og
eksportsetningene med sti er byte-lik, og hver relativ sti i dem peker på den
samme fila, regnet gjennom omdøpingene. I setningene ses det bort fra blanktegn
og et komma før `}`, som prettier legger til når en import brytes over flere
linjer. En import med doble anførselstegn eller noe etter stien er tekst og må
være lik. Er teksten ikke lik, sammenlignes den på samme måte uten kommentarer
(`kommentarer.py`, #1549), så en fil der bare kommentarene er endret, også
regnes som flyttet. Kjenner ikke git igjen omdøpingen, er fila slettet og ny,
og begge teller som endret.

En endret fil krever versjonene for både den gamle og den nye plassen. En fil
som bare er flyttet, krever versjonen som dekket den gamle plassen og ikke den
nye, så det vakten dekker, ikke krymper ved en flytting.

Bruk: git -c core.quotePath=false diff --name-status -M FRA HEAD \\
  -- kjerne/ ':(exclude)kjerne/tester' | python3 flytting.py FRA
"""

import posixpath
import re
import sys

from kommentarer import tekst, uten_kommentarer

REGELVERSJON = ("kjerne/regler/", "kjerne/frosset/")
# Rollefilene i et spor som hører til frosset/ (#1783).
FROSSET_I_SPORET = re.compile(r"kjerne/spor/[^/]+/(?:frysing|tekst|ordlyd)\.ts")
# MM-U58: en endring som bare gjelder ordene, gir ikke ny regelversjon (#2298). Forholdet er
# unntatt til #2596 er løst.
ORDLYD = re.compile(r"kjerne/(?:frosset|spor/(?:frist|vederlag))/ordlyd\.ts")


def dekker(versjon: str, sti: str) -> bool:
    if versjon == "REGELVERSJON":
        if ORDLYD.fullmatch(sti):
            return False
        return sti.startswith(REGELVERSJON) or FROSSET_I_SPORET.fullmatch(sti) is not None
    return sti.startswith("kjerne/") and not sti.startswith("kjerne/regler/")


SETNING = re.compile(r"^(?:import|export)\b[^;'\"]*?\bfrom\s*'([^']*)';|^import\s*'([^']*)';", re.MULTILINE)


def normalisert(innhold: str, sti: str, omdoept: dict[str, str]) -> list[str]:
    """Teksten mellom setningene, og hver setning uten blanktegn med målet løst."""
    deler, start = [], 0
    for m in SETNING.finditer(innhold):
        deler.append(innhold[start:m.start()])
        spes = m.group(1) if m.group(1) is not None else m.group(2)
        hode = innhold[m.start():m.end()].replace(f"'{spes}'", "")
        hode = re.sub(r",(\s*)\}", r"\1}", re.sub(r"\s+", "", hode))
        if spes.startswith("."):
            maal = posixpath.normpath(posixpath.join(posixpath.dirname(sti), spes))
            spes = omdoept.get(maal, omdoept.get(maal + ".ts", maal)).removesuffix(".ts")
        deler.append(f"{hode}<{spes}>")
        start = m.end()
    deler.append(innhold[start:])
    return deler


def main() -> int:
    fra = sys.argv[1]
    linjer = [l.split("\t") for l in sys.stdin.read().splitlines() if l.strip()]
    omdoept = {l[1]: l[2] for l in linjer if l[0].startswith("R")}
    for l in linjer:
        status = l[0][0]
        if status in "RM":
            gammel, ny = (l[1], l[2]) if status == "R" else (l[1], l[1])
            for_, etter = tekst(fra, gammel), tekst("HEAD", ny)
            lik = normalisert(for_, gammel, omdoept) == normalisert(etter, ny, {})
            if not lik:
                for_, etter = uten_kommentarer(for_, gammel), uten_kommentarer(etter, ny)
                lik = None not in (for_, etter) and normalisert(for_, gammel, omdoept) == normalisert(etter, ny, {})
        else:
            gammel = ny = l[-1]
            lik = False
        krav = False
        for versjon in ("REGELVERSJON", "PROJEKSJONSVERSJON"):
            if lik and dekker(versjon, gammel) and not dekker(versjon, ny):
                print(f"{versjon}\t{gammel}")
                krav = True
            elif not lik and (dekker(versjon, gammel) or dekker(versjon, ny)):
                print(f"{versjon}\t{ny if dekker(versjon, ny) else gammel}")
                krav = True
        if not krav:
            print(f"flyttet\t{ny}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
