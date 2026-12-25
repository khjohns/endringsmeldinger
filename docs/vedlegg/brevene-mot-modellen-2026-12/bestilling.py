#!/usr/bin/env python3
"""Skriver blankettene og spørsmålene til leseren, én leser for hver modell, og sammenligner svarene deres med fasiten.

python3 bestilling.py skriv <mappa fra utvalg.ts> <utfil>
python3 bestilling.py les <mappa fra utvalg.ts> <svar.json> ...
"""
import collections, json, pathlib, re, sys

HER = pathlib.Path(__file__).parent


def les(sti):
    return json.loads(pathlib.Path(sti).read_text())


def dokumentet(brev):
    spoersmaalene = (HER / "spoersmaalene.md").read_text().replace("{antall}", str(len(brev)))
    deler = [f"## {b['id']}, type `{b['type']}`\n\n```text\n{b['tekst']}\n```\n" for b in brev]
    return f"# Les brevene og svar\n\n{spoersmaalene}\n" + "\n".join(deler)


def jevn(v):
    if isinstance(v, str):
        v = v.strip().lower().replace("\u00a0", " ")
        return re.sub(r"(?<=\d) (?=\d)", "", v)
    return v


def feltene(type_, x):
    """Feltene som sammenlignes, som flate navn med verdier."""
    if type_ == "godtar":
        return {"godtar": [jevn(v) for v in x.get("godtar", [])], "betinget": jevn(x.get("betinget_av_forholdet"))}
    ut = {"forholdet": jevn(x["forholdet"]), "32.2 for sent": jevn(x["varsel_32_2_for_sent"])}
    for k in x["krav"]:
        n = k["gjelder"]
        ut[f"{n}: innsigelsene"] = sorted(jevn(p) for p in k["punkter"])
        ut[f"{n}: hvis innsigelsene fører frem"] = [jevn(p["innsigelsene_foerer_frem"]) for p in k["poster"]]
        ut[f"{n}: hvis ingen fører frem"] = [jevn(p["ingen_foerer_frem"]) for p in k["poster"]]
        ut[f"{n}: hva godtakelsen gir"] = [jevn(v) for v in k["godtar"]]
        ut[f"{n}: betinget"] = jevn(k["betinget_av_forholdet"])
        ut[f"{n}: enige allerede"] = jevn(k["enige_allerede"])
    return ut


def main():
    if sys.argv[1] == "skriv":
        brev = les(pathlib.Path(sys.argv[2]) / "blankettene.json")
        pathlib.Path(sys.argv[3]).write_text(dokumentet(brev))
        return
    mappe = pathlib.Path(sys.argv[2])
    fasit = {f["id"]: f for f in les(mappe / "fasit.json")}
    riktig, alle, feil = collections.Counter(), collections.Counter(), []
    for fil in sys.argv[3:]:
        for s in les(fil):
            f = fasit[s["id"]]
            ventet, svart = feltene(f["type"], f["fasit"]), feltene(f["type"], s)
            for felt, v in ventet.items():
                navn = f"{f['type']}: {felt.split(': ')[-1]}"
                alle[navn] += 1
                if svart.get(felt) == v:
                    riktig[navn] += 1
                else:
                    feil.append((s["id"], f["eks"], felt, v, svart.get(felt)))
    for navn, n in alle.items():
        print(f"{riktig[navn]:4} av {n:3}  {navn}")
    for x in feil:
        print("  ", *x, sep=" | ")


if __name__ == "__main__":
    main()
