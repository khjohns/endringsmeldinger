"""Finner stedene i følgefilene som en regelendring i kjernen berører (#2745).

Kjøres fra repo-roten:

    python3 docs/verktoy/folgefiler.py innsigelsenMotFristvarselet
    python3 docs/verktoy/folgefiler.py ANNEN_REGELVERSJON kjerne/spor/frist/kommando.ts
    python3 docs/verktoy/folgefiler.py kjerne/utledning/utled.ts#utledSporene --alle

En nøkkel er en regelkode (`STORE_BOKSTAVER`), en rad-ID i domenetabellen (`KA-01`),
`fil#funksjon`, et funksjonsnavn eller en sti under `kjerne/` (fil eller mappe).

Svaret er gruppert per følgefil, med `sti:linje` og ID-en til treffet, ikke innholdet:

- radene i `regler.json` med regelkoden, rad-ID-en eller funksjonen;
- bevis-sakene som har en av radene i `rader` eller i kilden til en kontroll;
- brukerforløpene der et kontrollpunkt viser til en av radene eller et vedtak radene
  bygger på, og der `bevis_saker` har en av bevis-sakene;
- radene i `LESBART` der eieren eller en leser er stedet;
- feilinnføringene der `fil` er stedet, eller der en fra-streng står i funksjonen eller
  nevner navnet.

Verktøyet leser bare. Det bruker standardbiblioteket og leser TypeScript som tekst.
"""

import argparse
import json
import pathlib
import re
import sys

ROT = pathlib.Path(__file__).resolve().parents[2]
REGLER = "docs/domenetabell/regler.json"
BEVIS = "docs/domenetabell/bevis-saker-maalmodell.json"
FORLOP = "docs/domenetabell/brukerforlop"
LESBART = "kjerne/tester/lesbart"
FEILINNFORING = "kjerne/tester/feilinnfoering.ts"
GRENSE = 15

STRENG = re.compile(r"""'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`""", re.DOTALL)
TOPPFUNKSJON = re.compile(
    r"^(?:export\s+)?(?:default\s+)?(?:async\s+)?(?:abstract\s+)?(?:function\*?\s+|const\s+|let\s+|class\s+)(\w+)"
)


class Nokkel:
    """Én nøkkel fra kommandolinja, tolket etter formen."""

    def __init__(self, tekst: str):
        self.tekst = tekst
        self.fil, _, self.funksjon = tekst.partition("#")
        self.art = "fil#funksjon" if self.funksjon else "sti"
        if not self.funksjon and "/" not in tekst and not tekst.endswith(".ts"):
            self.fil = ""
            if re.fullmatch(r"[A-Z][A-Z0-9]*(_[A-Z0-9]+)+|[A-Z][A-Z0-9]{3,}", tekst):
                # Kan også være en konstant i kjernen, så navnet prøves som funksjon.
                self.art, self.funksjon = "regelkode", tekst
            elif re.fullmatch(r"[A-Z]{2,4}-\w+", tekst):
                self.art = "rad"
            else:
                self.art, self.funksjon = "funksjon", tekst

    def treffer_fil(self, fil: str) -> bool:
        """Om `fil` er fila nøkkelen peker på, eller ligger i mappa. Uten sti: alle."""
        if not self.fil:
            return True
        return fil == self.fil or fil.endswith("/" + self.fil) or fil.startswith(self.fil.rstrip("/") + "/")

    def treffer_sted(self, fil: str, funksjon: str | None = None) -> bool:
        """Om stedet er det nøkkelen peker på. Et sted uten funksjon er hele fila."""
        if not (self.fil or self.funksjon) or not self.treffer_fil(fil):
            return False
        if funksjon is None:
            return bool(self.fil)
        # En indre funksjon heter `ytre.indre` i LESBART.
        return not self.funksjon or self.funksjon in funksjon.split(".")


def _linje(tekst: str, posisjon: int) -> int:
    return tekst.count("\n", 0, posisjon) + 1


def _linje_for_id(tekst: str, id_: str, fra: int = 0) -> int:
    treff = re.search(r'"id":\s*' + re.escape(json.dumps(id_)), tekst[fra:])
    return _linje(tekst, fra + treff.start()) if treff else 0


def _sted(streng: str, prefiks: str = "") -> tuple[str, str | None]:
    """`spor/x.ts:navn(args)` eller `kjerne/spor/x.ts#navn` som (fil, funksjon)."""
    fil, _, funksjon = streng.partition("#" if "#" in streng else ":")
    return prefiks + fil, (funksjon.split("(")[0] or None)


def regler(rot: pathlib.Path, nokler: list[Nokkel]) -> tuple[list, set[str], set[str], set[str]]:
    """Radene som treffer, og ID-ene, vedtakene og funksjonene i radene en regelkode
    eller rad-ID traff, som LESBART og feilinnføringene søkes etter."""
    tekst = (rot / REGLER).read_text(encoding="utf-8")
    data = json.loads(tekst)
    vedtak = {k["id"] for k in data["kilder"] if k.get("type") == "vedtak"}
    treff, rader, kilder, funksjoner = [], set(), set(), set()
    for rad in data["rader"]:
        grunner = []
        for n in nokler:
            if n.art == "rad" and rad["id"] == n.tekst:
                grunner.append("rad-ID")
            elif n.art == "regelkode" and n.tekst in (rad.get("regelkoder") or []):
                grunner.append(f"regelkode {n.tekst}")
            else:
                grunner += [f"funksjon {f}" for f in rad.get("funksjoner") or [] if n.treffer_sted(*_sted(f))]
                continue
            funksjoner |= set(rad.get("funksjoner") or [])
        if grunner:
            rader.add(rad["id"])
            kilder |= set(rad["kilder"]) & vedtak
            treff.append((REGLER, _linje_for_id(tekst, rad["id"]), rad["id"], "; ".join(grunner)))
    uten_rad = tekst.find('"koder_uten_rad"')
    for n in nokler:
        if n.art == "regelkode" and n.tekst in data["koder_uten_rad"]:
            linje = _linje(tekst, tekst.find(json.dumps(n.tekst), uten_rad))
            treff.append((REGLER, linje, f"koder_uten_rad.{n.tekst}", "regelkode uten rad"))
    return treff, rader, kilder, funksjoner


def bevis_saker(rot: pathlib.Path, rader: set[str]) -> tuple[list, set[str]]:
    tekst = (rot / BEVIS).read_text(encoding="utf-8")
    treff, saker = [], set()
    for sak in json.loads(tekst)["forlop"]:
        felles = rader & set(sak.get("rader") or [])
        grunner = [f"rader: {', '.join(sorted(felles))}"] if felles else []
        for k in sak.get("kontroller") or []:
            felles = rader & set(k.get("kilde") or [])
            if felles:
                grunner.append(f"kontroll etter {k.get('etter')}: {', '.join(sorted(felles))}")
        if grunner:
            saker.add(sak["id"])
            treff.append((BEVIS, _linje_for_id(tekst, sak["id"]), sak["id"], "; ".join(grunner)))
    return treff, saker


def brukerforlop(rot: pathlib.Path, rader: set[str], vedtak: set[str], saker: set[str]) -> list:
    sett = json.loads((rot / FORLOP / "kontrollsett.json").read_text(encoding="utf-8"))["sett"]
    treff = []
    for sti in sorted((rot / FORLOP).glob("BF-*.json")):
        relativ = sti.relative_to(rot).as_posix()
        tekst = sti.read_text(encoding="utf-8")
        data = json.loads(tekst)
        felles = saker & set(data.get("bevis_saker") or [])
        if felles:
            treff.append((relativ, _linje(tekst, tekst.find('"bevis_saker"')), data["id"], f"bevis_saker: {', '.join(sorted(felles))}"))
        start = tekst.find('"kontrollpunkter"')
        for punkt in data.get("kontrollpunkter") or []:
            kontroller = punkt.get("kontroller", []) + punkt.get("forstaaelse", [])
            for bruk in punkt.get("kontrollsett") or []:
                kontroller += sett[bruk["sett"]]["kontroller"]
            kilder = {kilde for k in kontroller for kilde in k.get("kilde") or []}
            grunner = [f"rad {i}" for i in sorted(kilder & rader)] + [f"vedtak {i}" for i in sorted(kilder & vedtak)]
            if grunner:
                linje = _linje_for_id(tekst, punkt["id"], max(start, 0))
                treff.append((relativ, linje, f"{data['id']} {punkt['id']}", ", ".join(grunner)))
    return treff


def _rader_i_lesbart(tekst: str):
    """Hver rad i en `Lesbar[]` som [(linje, streng)], med konstantene på modulnivå satt inn."""
    linjer = tekst.split("\n")
    konstanter: dict[str, list[str]] = {}
    i = 0
    while i < len(linjer):
        navn = re.match(r"^const (\w+)\s*=", linjer[i])
        if not (navn or linjer[i].startswith("  [")):
            i += 1
            continue
        slutt = i
        if not re.search(r"\][,;]?\s*$|';\s*$", linjer[i]):
            stopp = re.compile(r"^\];" if navn else r"^  \],?")
            while slutt + 1 < len(linjer) and not stopp.match(linjer[slutt]):
                slutt += 1
        blokk = "\n".join(linjer[i : slutt + 1])
        if navn:
            konstanter[navn.group(1)] = [s[1:-1] for s in STRENG.findall(blokk.split("=", 1)[1])]
        else:
            rad = []
            for treff in re.finditer(STRENG.pattern + r"|\b[A-Z][A-Z0-9_]+\b", blokk, re.DOTALL):
                linje = i + 1 + blokk.count("\n", 0, treff.start())
                verdi = treff.group(0)
                if verdi[0] in "'\"`":
                    verdi = re.sub(
                        r"\$\{(\w+)\}",
                        lambda m: konstanter.get(m.group(1), [m.group(0)])[0],
                        verdi,
                    )
                    rad.append((linje, verdi[1:-1]))
                else:
                    rad += [(linje, s) for s in konstanter.get(verdi, [])]
            yield rad
        i = slutt + 1


def _steder_i_raden(rad: list[tuple[int, str]]):
    """(linje, fil, funksjon) for eieren og leserne. En eier som er en fil, eier feltene."""
    (linje, eier), _, (feltlinje, felt) = rad[:3]
    if ":" in eier:
        yield (linje, *_sted(eier, "kjerne/"))
    elif ".ts" in eier:
        yield from ((feltlinje, "kjerne/" + eier, navn) for navn in felt.split())
    for linje, leser in rad[3:]:
        if ".ts" in leser:
            yield (linje, *_sted(leser, "kjerne/"))


def lesbart(rot: pathlib.Path, nokler: list[Nokkel]) -> list:
    treff = []
    for sti in sorted((rot / LESBART).glob("*.ts")):
        relativ = sti.relative_to(rot).as_posix()
        for rad in _rader_i_lesbart(sti.read_text(encoding="utf-8")):
            if len(rad) < 3:
                continue
            linjer = [linje for linje, fil, felt in _steder_i_raden(rad) if any(n.treffer_sted(fil, felt) for n in nokler)]
            if linjer:
                treff.append((relativ, linjer[0], " · ".join(s for _, s in rad[:3]), ""))
    return treff


def _toppfunksjon(kilde: str, fra: str) -> str | None:
    forste = next((rad.strip() for rad in fra.split("\n") if rad.strip()), "")
    posisjon = kilde.find(fra) if fra.strip() else -1
    if posisjon < 0 and forste:
        posisjon = kilde.find(forste)
    if posisjon < 0:
        return None
    linjeslutt = kilde.find("\n", posisjon)
    for linje in reversed(kilde[: linjeslutt if linjeslutt >= 0 else None].split("\n")):
        navn = TOPPFUNKSJON.match(linje)
        if navn:
            return navn.group(1)
    return None


def _avkod(streng: str) -> str:
    innhold = streng[1:-1]
    return re.sub(r"\\(.)", lambda m: {"n": "\n", "t": "\t"}.get(m.group(1), m.group(1)), innhold)


def feilinnforinger(rot: pathlib.Path, nokler: list[Nokkel]) -> list:
    tekst = (rot / FEILINNFORING).read_text(encoding="utf-8")
    kilder: dict[str, str] = {}
    treff = []
    for blokk in re.finditer(r"^  \{\n(.*?)^  \},?$", tekst, re.DOTALL | re.MULTILINE):
        innhold = blokk.group(1)
        id_ = re.search(r"^    id: '([^']+)'", innhold, re.MULTILINE)
        fil = re.search(r"^    fil: [`'](\$\{K\}/)?([^`']+)[`']", innhold, re.MULTILINE)
        if not (id_ and fil):
            continue
        fil = ("kjerne/" if fil.group(1) else "") + fil.group(2)
        endringer = re.search(r"^    endringer: (.*?)(?=^    \w+:|\Z)", innhold, re.DOTALL | re.MULTILINE)
        fra_strenger = [_avkod(s) for s in _fra(endringer.group(1) if endringer else "")]
        if fil not in kilder:
            kildesti = rot / fil
            kilder[fil] = kildesti.read_text(encoding="utf-8") if kildesti.is_file() else ""
        funksjoner = {_toppfunksjon(kilder[fil], f) for f in fra_strenger} - {None}
        grunner = []
        for n in nokler:
            navn = n.funksjon
            if n.fil and not n.funksjon and n.treffer_fil(fil):
                grunner.append(f"fil {fil}")
            elif n.funksjon in funksjoner and n.treffer_sted(fil, n.funksjon):
                grunner.append(f"i {n.funksjon} ({fil})")
            elif navn and n.treffer_fil(fil) and any(
                re.search(rf"(?<![\w$]){re.escape(navn)}(?![\w$])", f) for f in fra_strenger
            ):
                grunner.append(f"fra-strengen nevner {navn} ({fil})")
        if grunner:
            treff.append((FEILINNFORING, _linje(tekst, blokk.start()), id_.group(1), "; ".join(grunner)))
    return treff


def _fra(endringer: str) -> list[str]:
    """Den første strengen i hvert par i `endringer: [[fra, til], ...]`."""
    fra, dybde, forrige_dybde = [], 0, None
    posisjon = 0
    while posisjon < len(endringer):
        tegn = endringer[posisjon]
        streng = STRENG.match(endringer, posisjon)
        if streng:
            if dybde == 2 and forrige_dybde != 2:
                fra.append(streng.group(0))
            forrige_dybde = dybde
            posisjon = streng.end()
            continue
        if tegn == "[":
            dybde += 1
            forrige_dybde = None
        elif tegn == "]":
            dybde -= 1
        posisjon += 1
    return fra


def sok(rot: pathlib.Path, tekster: list[str]) -> list[tuple[str, list]]:
    nokler = [Nokkel(t) for t in tekster]
    regeltreff, rader, vedtak, funksjoner = regler(rot, nokler)
    bevistreff, saker = bevis_saker(rot, rader)
    nokler += [Nokkel(f) for f in sorted(funksjoner)]
    return [
        ("Radene i domenetabellen (regler.json)", regeltreff),
        ("Bevis-sakene, gjennom radene", bevistreff),
        ("Brukerforløpene, gjennom radene, vedtakene og bevis-sakene", brukerforlop(rot, rader, vedtak, saker)),
        ("LESBART", lesbart(rot, nokler)),
        ("Feilinnføringene", feilinnforinger(rot, nokler)),
    ]


def skriv(grupper: list[tuple[str, list]], grense: int | None) -> str:
    ut = []
    for tittel, treff in grupper:
        ut.append(f"{tittel}: {len(treff)}")
        if not treff:
            ut.append("  ingen treff")
        for sti, linje, id_, grunn in treff[:grense]:
            ut.append(f"  {sti}:{linje}  {id_}" + (f"  ({grunn})" if grunn else ""))
        if grense is not None and len(treff) > grense:
            ut.append(f"  … {len(treff) - grense} til er utelatt; --alle viser dem")
    return "\n".join(ut)


def main(argv: list[str] | None = None) -> int:
    parser = argparse.ArgumentParser(description=__doc__.split("\n")[0])
    parser.add_argument("nokler", nargs="+", metavar="nøkkel")
    parser.add_argument("--alle", action="store_true", help="vis alle treffene i hver gruppe")
    parser.add_argument("--rot", type=pathlib.Path, default=ROT, help=argparse.SUPPRESS)
    args = parser.parse_args(argv)
    print(skriv(sok(args.rot, args.nokler), None if args.alle else GRENSE))
    return 0


if __name__ == "__main__":
    sys.exit(main())
