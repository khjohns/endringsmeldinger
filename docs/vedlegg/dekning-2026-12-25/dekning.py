"""Kontrollerer dekningstabellen og skriver visningen dekning.md (#3498, del B).

Leser kilderader.json, utfall.toml, kontrakt.toml og hull.toml.
Kjør: python3 docs/vedlegg/dekning-2026-12-25/dekning.py [--sjekk]
Modellen leses fra Git, fordi den ligger på en annen gren. MODELL er versjonen utfallene er satt mot.
"""

import json
import re
import subprocess
import sys
import tomllib
from collections import Counter
from pathlib import Path

HER = Path(__file__).resolve().parent
ROT = HER.parents[2]
MODELL = "1b40c27:docs/vedlegg/bevis-streng-2026-12-25"
UTFALL = {
    "modell": ("definisjon", "egenskap"),
    "annen": ("vedtak", "test"),
    "utenfor": ("grunn", "bestemt_av"),
    "hull": ("hull_id", "mangler", "hull"),
}
NAVN = {"modell": "I modellen", "annen": "Sikret på en annen måte", "utenfor": "Bevisst utenfor", "hull": "HULL"}
KILDER = [
    ("NS:", "NS 8407"),
    ("DII:", "Konkurransegrunnlaget del II"),
    ("HANDLING:", "Handlingene"),
    ("BETEGNELSE:", "Betegnelsene"),
    ("KJERNE:", "Kjernehendelsene"),
    ("BEVIS:", "Bevis-sakene"),
    ("BEVIS-MM:", "Bevis-sakene i målmodellen"),
    ("FORLOP:", "Brukerforløpene"),
]
VEDTAK = re.compile(r"\b(?:[A-Z]{2,4}-U?\d+|TFR-\d+|S-\d+)\b")


def toml(navn):
    return tomllib.loads((HER / navn).read_text(encoding="utf-8"))


def fra_modellen(fil):
    svar = subprocess.run(["git", "-C", str(ROT), "show", f"{MODELL}/{fil}"], capture_output=True, text=True, check=True)
    return svar.stdout


def gjeldende(ider):
    skript = ROT / "docs/verktoy/vedtaksregister.py"
    svar = subprocess.run([sys.executable, str(skript), "--gjeldende", *sorted(ider)], capture_output=True, text=True, cwd=ROT)
    funnet = set()
    for linje in svar.stdout.splitlines():
        if linje.startswith("Gjelder nå:"):
            funnet |= set(VEDTAK.findall(linje))
    return funnet


def kontroller(kilde, utfall, kontrakt, hull):
    feil = []
    ider = [r["id"] for r in utfall]
    feil += [f"{i}: står to ganger" for i, n in Counter(ider + [r["id"] for r in kontrakt]).items() if n > 1]
    kildeider = {r["id"] for r in kilde}
    feil += [f"{i}: står i et register, men har ikke et utfall" for i in sorted(kildeider - set(ider))]
    feil += [f"{i}: har et utfall, men står ikke i et register" for i in sorted(set(ider) - kildeider)]

    modellen = fra_modellen("Modell.lean")
    bevisene = fra_modellen("resultater/aksiomer.txt")
    forlop = {r["id"].split(":")[1] for r in kilde if r["id"].startswith("BEVIS") or r.get("status") == "kjørbar"}
    hullider = {h["id"] for h in hull}
    vedtak = set()
    for r in [*utfall, *kontrakt]:
        i = r["id"]
        if r["utfall"] not in UTFALL:
            feil.append(f"{i}: ukjent utfall {r['utfall']}")
            continue
        feil += [f"{i}: mangler {f}" for f in UTFALL[r["utfall"]] if not r.get(f)]
        andre = {f for u, felt in UTFALL.items() if u != r["utfall"] for f in felt}
        feil += [f"{i}: har {f}, som hører til et annet utfall" for f in sorted(andre & r.keys())]
        for d in r.get("definisjon", []):
            if not re.search(rf"(?<![\w']){re.escape(d.split('.')[-1])}(?![\w'])", modellen):
                feil.append(f"{i}: {d} finnes ikke i modellen")
        for e in r.get("egenskap", []):
            if f"'Streng.{e}'" not in bevisene and f"'Streng.{e}_" not in bevisene:
                feil.append(f"{i}: {e} er ikke bevist")
        for t in r.get("test", []):
            if not (ROT / t).is_file() and t.split(":")[-1] not in forlop:
                feil.append(f"{i}: testen {t} finnes ikke, eller forløpet kan ikke kjøres")
        if r["utfall"] == "hull" and r.get("hull_id") not in hullider:
            feil.append(f"{i}: hullet {r.get('hull_id')} finnes ikke")
        feil += [f"{i}: ukjent punkt {p}" for p in r.get("punkt", []) if not re.fullmatch(r"V[1-8]|[1-9]|1\d|2[0-5]", p)]
        vedtak |= {v for f in ("vedtak", "bestemt_av") for t in r.get(f, []) for v in VEDTAK.findall(t)}
    feil += [f"vedtaket {v} gjelder ikke nå" for v in sorted(vedtak - gjeldende(vedtak))]
    return feil


def celle(verdi):
    if isinstance(verdi, list):
        verdi = ", ".join(verdi)
    return str(verdi or "").replace("|", "\\|").replace("\n", " ")


def grunnlag(r):
    if r["utfall"] == "modell":
        return f"`{'`, `'.join(r['definisjon'])}`. Egenskap: {celle(r['egenskap'])}"
    if r["utfall"] == "annen":
        return f"{celle(r['vedtak'])}. Test: {', '.join(Path(t).name for t in r['test'])}"
    if r["utfall"] == "utenfor":
        kilder = [re.sub(r"https://\S+issuecomment-(\d+)", r"[svaret \1](\g<0>)", b) for b in r["bestemt_av"]]
        return f"{r['grunn']} Bestemt i {', '.join(kilder)}{' (må bekreftes)' if r.get('bekreftes') else ''}"
    return f"**{r['hull_id']}** (mangler {r['mangler']}): {r['hull']}"


def visning(kilde, utfall, kontrakt, hull, rot):
    navn = {r["id"]: r["navn"] for r in kilde}
    rader = [*kontrakt, *utfall]
    ut = [
        "<!-- Generert av dekning.py. Rett i TOML-filene, ikke her. -->",
        "",
        "# Dekningstabellen",
        "",
        "Hver rad har ett utfall. Hullene står i [hull.md](hull.md), og metoden i [README](README.md).",
        "",
        "| Kilden | Rader | I modellen | Sikret på en annen måte | Bevisst utenfor | HULL |",
        "| --- | --- | --- | --- | --- | --- |",
    ]
    for pre, tittel in [*KILDER, ("", "**Alle**")]:
        n = Counter(r["utfall"] for r in rader if r["id"].startswith(pre))
        ut.append(f"| {tittel} | {sum(n.values())} | " + " | ".join(str(n[u]) for u in UTFALL) + " |")
    for pre, tittel in KILDER:
        ut += ["", f"## {tittel}", "", "| ID | Raden | Utfallet | Grunnlaget | Utkast 13 | Merknad |", "| --- | --- | --- | --- | --- | --- |"]
        for r in rader:
            if r["id"].startswith(pre):
                merknad = ("Forventningen endres. " if r.get("endres") else "") + r.get("merknad", "")
                raden = r.get("om") or navn[r["id"]]
                raden = raden if len(raden) < 160 else raden[:157] + "…"
                ut.append(f"| {r['id'][len(pre):]} | {celle(raden)} | {NAVN[r['utfall']]} | {celle(grunnlag(r))} | {celle(r.get('punkt'))} | {celle(merknad)} |")
    return "\n".join(ut) + "\n"


def hullvisning(utfall, kontrakt, hull, rot):
    rader = [*kontrakt, *utfall]
    ut = [
        "<!-- Generert av dekning.py fra hull.toml. -->",
        "",
        "# Hullene i dekningen, rangert",
        "",
        "D-hullene kan endre teksten i utkast 13 og bør lukkes før vedtakene føres. H-hullene kan vente. TE er totalentreprenøren, BH er byggherren. «Kjørt» er kjørt i modellen ([resultatet](lean/resultat.txt)).",
        "",
        "## Fellesnevnerne",
        "",
        "| ID | Årsaken | Hullene | Løsningen |",
        "| --- | --- | --- | --- |",
    ]
    for r in rot:
        ider = ", ".join(h["id"] for h in hull if h.get("rot") == r["id"])
        ut.append(f"| {r['id']} | **{r['navn']}.** {r['tekst']} | {ider} | {r['losning']} |")
    for gruppe, tittel in (("D", "Kan endre teksten før vedtakene føres"), ("H", "Kan vente")):
        ut += ["", f"## {tittel}"]
        for h in hull:
            if h["id"][0] != gruppe:
                continue
            berorte = [r["id"] for r in rader if r.get("hull_id") == h["id"]]
            ut += ["", f"### {h['id']} {h['navn']}", "", f"Endrer: {h['endrer']}." + (f" Årsak: {h['rot']}." if "rot" in h else ""), "", h["forlop"], ""]
            if "sporsmal" in h:
                ut += [f"**Spørsmål til oppdragsgiver:** {h['sporsmal']}", "", f"- **A:** {h['a']}", f"- **B:** {h['b']}"]
            else:
                ut.append(f"**Rettelsen:** {h['rettelse']}")
            if berorte:
                ut += ["", "Rader: " + ", ".join(f"`{b}`" for b in berorte)]
    return "\n".join(ut) + "\n"


def main():
    kilde = json.loads((HER / "kilderader.json").read_text(encoding="utf-8"))
    utfall, kontrakt, hullfil = toml("utfall.toml")["rad"], toml("kontrakt.toml")["rad"], toml("hull.toml")
    feil = kontroller(kilde, utfall, kontrakt, hullfil["hull"])
    if feil:
        sys.exit("\n".join(feil))
    filer = {
        "dekning.md": visning(kilde, utfall, kontrakt, hullfil["hull"], hullfil["rot"]),
        "hull.md": hullvisning(utfall, kontrakt, hullfil["hull"], hullfil["rot"]),
    }
    for navn, tekst in filer.items():
        if "--sjekk" in sys.argv:
            if (HER / navn).read_text(encoding="utf-8") != tekst:
                sys.exit(f"{navn} er ikke lik TOML-filene. Kjør dekning.py.")
        else:
            (HER / navn).write_text(tekst, encoding="utf-8")
    print(Counter(r["utfall"] for r in [*utfall, *kontrakt]))


if __name__ == "__main__":
    main()
