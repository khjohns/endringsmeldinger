"""Henter radene i dekningstabellen fra registrene og skriver kilderader.json (#3498, del B).

Radene for kontrakten står i kontrakt.toml og hentes ikke herfra.
Kjør: python3 docs/vedlegg/dekning-2026-12-25/hent_rader.py [--sjekk]
"""

import json
import sys
import tomllib
from pathlib import Path

HER = Path(__file__).resolve().parent
ROT = HER.parents[2]


def toml(sti):
    return tomllib.loads((ROT / sti).read_text(encoding="utf-8"))


def les_json(sti):
    return json.loads((ROT / sti).read_text(encoding="utf-8"))


def forste_setning(tekst):
    tekst = " ".join((tekst or "").split())
    return tekst.split(". ")[0].rstrip(".")


def handlingene():
    register = toml("docs/datamodell/handlinger.toml")
    for h in register["handling"]:
        yield {"id": f"HANDLING:{h['id']}", "navn": h["navn"], "status": h["status"], "kilde": h["kilde"]}
    for b in register["betegnelse"]:
        yield {"id": f"BETEGNELSE:{b['nivaa']}:{b['noekkel']}", "navn": b["betydning"], "status": b["status"], "kilde": b["kilde"]}


def kjernehendelsene():
    register = toml("docs/datamodell/kjernehendelser.toml")
    noekkel = {"hendelse": "navn", "krav": "spor", "svar": "spor", "standpunkt": "art", "utsagn": "art", "del": "navn", "opplysning": "hva"}
    ukjente = {k for k, v in register.items() if isinstance(v, list)} - noekkel.keys()
    if ukjente:
        sys.exit(f"kjernehendelser.toml har tabeller skriptet ikke kjenner: {sorted(ukjente)}")
    for tabell, felt in noekkel.items():
        sett = {}
        for rad in register[tabell]:
            navn = rad[felt]
            sett[navn] = sett.get(navn, 0) + 1
            nr = f":{sett[navn]}" if sett[navn] > 1 else ""
            yield {"id": f"KJERNE:{tabell}:{navn}{nr}", "navn": forste_setning(rad["beskrivelse"]), "kilde": rad["grunnlag"]}


def bevissakene():
    tilfelle = {r["id"]: r["tilfelle"] for r in les_json("docs/domenetabell/regler.json")["rader"]}
    for fil, merke in (("bevis-saker", "BEVIS"), ("bevis-saker-maalmodell", "BEVIS-MM")):
        for f in les_json(f"docs/domenetabell/{fil}.json")["forlop"]:
            kilder = sorted({k for kontroll in f["kontroller"] for k in kontroll.get("kilde", [])})
            navn = " / ".join(tilfelle.get(r, r).rstrip(".") for r in f["rader"])
            yield {"id": f"{merke}:{f['id']}", "navn": navn, "rader": f["rader"], "kilde": kilder}


def brukerforlopene():
    for sti in sorted((ROT / "docs/domenetabell/brukerforlop").glob("BF-*.json")):
        f = json.loads(sti.read_text(encoding="utf-8"))
        yield {"id": f"FORLOP:{f['id']}", "navn": f["tittel"], "status": f["status"], "kilde": f["kilder"] if "kilder" in f else []}


def radene():
    rader = [*handlingene(), *kjernehendelsene(), *bevissakene(), *brukerforlopene()]
    ider = [r["id"] for r in rader]
    dobbelt = sorted({i for i in ider if ider.count(i) > 1})
    if dobbelt:
        sys.exit(f"Samme ID to ganger: {dobbelt}")
    return rader


def main():
    ut = HER / "kilderader.json"
    tekst = json.dumps(radene(), ensure_ascii=False, indent=1) + "\n"
    if "--sjekk" in sys.argv:
        if not ut.exists() or ut.read_text(encoding="utf-8") != tekst:
            sys.exit("kilderader.json er ikke lik registrene. Kjør hent_rader.py.")
        return
    ut.write_text(tekst, encoding="utf-8")
    print(len(json.loads(tekst)), "rader")


if __name__ == "__main__":
    main()
