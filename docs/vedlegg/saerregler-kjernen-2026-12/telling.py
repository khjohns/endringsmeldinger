"""Teller om lista over særreglene dekker kjernen, serveren og basen.

Kjøres fra roten i repoet:
  python3 docs/vedlegg/saerregler-kjernen-2026-12/telling.py            tell, og avslutt med kode 1 når noe mangler
  python3 docs/vedlegg/saerregler-kjernen-2026-12/telling.py --skriv    tell og skriv markdownfilene på nytt

Elementene fra koden leses på nytt hver gang. Elementene fra basen er lest av katalogen i en
testbase bygget fra `database/` på 0974fc9 og står i basen.tsv. Radene fra kartleggingen står i
kartleggingen.tsv.
"""

import collections
import re
import sys
from pathlib import Path

import tomllib

HER = Path(__file__).resolve().parent
ROT = HER.parents[2]
KODE = re.compile(r"'([A-ZÆØÅ][A-ZÆØÅ0-9]*(?:_[A-ZÆØÅ0-9]+)+|REGELBRUDD)'")
UTFALL = ("med videre", "faller", "spørsmål")
DELER = {
    "FH": "Forholdet, bortfallet og saken på en tidligere dag",
    "VK": "Vederlaget: kravet, svaret og utregningen",
    "VT": "Vederlaget: det som fryses, leses og står i brevet",
    "FT": "Fristen",
    "KO": "Hva partene kan sende",
    "SK": "Skrivingen og kontrollen av den lagrede saken",
    "LF": "Formatet, leseren og hendelsestypene",
    "EB": "Endringsordren, bestridelsen, tellingen og rapporten",
    "UT": "Varslene, innsigelsene og stillingen i saken",
    "TK": "Brevet og blanketten",
    "SR": "Serveren: tilgang, saker, fullmakt og godkjenning",
    "SL": "Serveren: levering, Catenda og drift",
    "D1": "Basen: journalen, brevene og godkjenningen",
    "D2": "Basen: brukere, Catenda, levering og drift",
}


def kodelinjer(fil):
    for nr, linje in enumerate(fil.read_text().split("\n"), 1):
        if not linje.lstrip().startswith(("*", "//", "/*")):
            yield nr, linje


def fra_koden():
    """Elementene i koden, som ID -> art, og testene hver feilinnføring i kjernen har som mål."""
    ut, maal = {}, {}
    for fil in sorted((ROT / "kjerne").rglob("*.ts")):
        rel = str(fil.relative_to(ROT))
        if "/tester/" in rel:
            continue
        for nr, linje in kodelinjer(fil):
            for kode in KODE.findall(linje):
                ut[f"K:{rel}:{nr}:{kode}"] = "sted med feilkode i kjernen"
            if re.search(r"throw new|\bukjent\(|uforstaatt\(", linje):
                ut[f"X:{rel}:{nr}"] = "sted som kaster i kjernen"
            if m := re.match(
                r"export (?:async )?(?:function|const) ([\wæøåÆØÅ]+)", linje
            ):
                ut[f"F:{rel}:{m[1]}"] = "eksportert funksjon eller konstant i kjernen"
    for fil in sorted((ROT / "server").glob("*.ts")):
        rel = str(fil.relative_to(ROT))
        for nr, linje in kodelinjer(fil):
            for kode in KODE.findall(linje):
                ut[f"K:{rel}:{nr}:{kode}"] = "sted med feilkode i serveren"
    tekst = (ROT / "kjerne/tester/feilinnfoering.ts").read_text()
    for blokk in re.split(r"\n  \{\n(?=    id: ')", tekst)[1:]:
        ident = re.match(r"    id: '([^']+)'", blokk)[1]
        ut[f"M:{ident}"] = "feilinnføring i kjernen"
        if m := re.search(r"\n    mal: \[(.*?)\]", blokk, re.DOTALL):
            maal[f"M:{ident}"] = re.findall(
                r"'((?:[^'\\]|\\.)*)'|\"([^\"]*)\"|`([^`]*)`", m[1]
            )
    for m in re.finditer(
        r'\n    \("(S\d+\w*)"', (ROT / "server/tester/feilinnfoering.py").read_text()
    ):
        ut[f"M:{m[1]}"] = "feilinnføring i serveren og basen"
    register = tomllib.loads((ROT / "docs/datamodell/kjernehendelser.toml").read_text())
    for gruppe, rader in register.items():
        for rad in rader if isinstance(rader, list) else []:
            navn = rad.get("navn") or rad.get("art") or rad.get("hva") or rad["spor"]
            if gruppe == "del" and rad.get("spor"):
                navn += f":{rad['spor']}"
            ut[f"H:{gruppe}:{navn}"] = "hendelsestype eller del av formatet"
    return ut, {k: ["".join(t) for t in v] for k, v in maal.items()}


def fra_fil(navn):
    linjer = (HER / navn).read_text().splitlines()
    return dict(linje.split("\t") for linje in linjer if linje)


def les_regler():
    regler, ikke = [], []
    for kort in DELER:
        data = tomllib.loads((HER / "regler" / f"{kort}.toml").read_text())
        regler += [r | {"del": kort} for r in data.get("regel", [])]
        ikke += [r | {"del": kort} for r in data.get("ikke_regel", [])]
    return regler, ikke


def celle(verdi):
    if isinstance(verdi, list):
        verdi = "<br>".join(verdi)
    return re.sub(r"\s+", " ", str(verdi)).replace("|", "\\|") or "–"


def tester(regel, maal):
    alle = dict.fromkeys(regel["tester"])
    for element in regel["dekker"]:
        alle.update(dict.fromkeys(maal.get(element, [])))
    return list(alle)


def har_proeve(regel, maal):
    return bool(tester(regel, maal)) or any(e.startswith("M:") for e in regel["dekker"])


def skriv(regler, ikke, maal):
    for kort, navn in DELER.items():
        ut = [
            f"# {navn} ({kort})",
            "",
            f"Skrevet av `telling.py` fra [regler/{kort}.toml](regler/{kort}.toml). Rett der.",
            "",
        ]
        ut += hode(
            "ID",
            "Regelen",
            "Stedet",
            "Belegget",
            "Testen",
            "Utfallet",
            "Endringen og grunnen",
            "I modellen og prøven",
            "Dekker",
        )
        for r in (r for r in regler if r["del"] == kort):
            proever = tester(r, maal)
            vist = proever[:3] + (
                [f"og {len(proever) - 3} til"] if len(proever) > 3 else []
            )
            utfall = f"**{r['utfall']}**" + (
                ", endret" if r["endring"] and r["utfall"] == "med videre" else ""
            )
            merknad = "<br>".join(t for t in (r["endring"], r["grunn"]) if t)
            felter = (
                r["id"],
                r["regel"],
                r["sted"],
                r["belegg"] or "Ingen",
                vist or "Ingen",
                utfall,
                merknad,
                i_det_nye(r),
                ", ".join(korte(r["dekker"])),
            )
            ut.append(rad(felter))
        ut += ["", "## Ikke en regel", "", *hode("Grunnen", "Antall elementer")]
        ut += [
            f"| {celle(r['grunn'])} | {len(r['dekker'])} |"
            for r in ikke
            if r["del"] == kort
        ]
        (HER / f"{kort.lower()}.md").write_text("\n".join(ut) + "\n")
    skriv_temaene(regler)
    skriv_manglene(regler)


def hode(*navn):
    return [rad(navn), "|" + " --- |" * len(navn)]


def rad(felter):
    return "| " + " | ".join(celle(f) for f in felter) + " |"


def i_det_nye(regel):
    return " – ".join(
        filter(
            None,
            (
                regel.get("dekning", ""),
                regel.get("mangler", ""),
                regel.get("i_det_nye", ""),
            ),
        )
    )


def etter(regler, noekkel):
    grupper = collections.defaultdict(list)
    for r in regler:
        for navn in noekkel(r):
            grupper[navn].append(r)
    return sorted(grupper.items(), key=lambda g: (-len(g[1]), g[0]))


def skriv_temaene(regler):
    ut = [
        "# Temaene i bestillingen",
        "",
        "Skrevet av `telling.py`. En regel kan ha flere temaer.",
    ]
    for tema, rader in etter(regler, lambda r: r["tema"]):
        ut += [
            "",
            f"## {tema[0].upper()}{tema[1:]} ({len(rader)})",
            "",
            *hode("ID", "Regelen", "Utfallet", "I modellen og prøven"),
        ]
        ut += [
            rad((r["id"], r["regel"], r["utfall"], r.get("dekning", ""))) for r in rader
        ]
    (HER / "temaene.md").write_text("\n".join(ut) + "\n")


def skriv_manglene(regler):
    mangler = [r for r in regler if r.get("dekning") in ("mangler", "delvis")]
    ut = [
        "# Det den nye kjernen mangler",
        "",
        "Skrevet av `telling.py`: reglene som skal med videre eller er et spørsmål, og som verken modellen eller prøven har, eller bare har en del av.",
    ]
    for tema, rader in etter(mangler, lambda r: [r["mangler"]]):
        ut += [
            "",
            f"## {tema[0].upper()}{tema[1:]} ({len(rader)})",
            "",
            *hode(
                "ID",
                "Regelen, slik den er i dag",
                "Endringen",
                "Dekningen",
                "Hva som mangler",
            ),
        ]
        ut += [
            rad(
                (
                    r["id"],
                    r["regel"],
                    r["endring"],
                    r["dekning"],
                    r.get("i_det_nye", ""),
                )
            )
            for r in rader
        ]
    (HER / "mangler.md").write_text("\n".join(ut) + "\n")


def korte(dekker):
    synlige = [e[2:] for e in dekker if e[:2] in ("M:", "R:", "H:")]
    andre = len(dekker) - len(synlige)
    return synlige + ([f"{andre} steder"] if andre else [])


def main():
    kode, maal = fra_koden()
    elementer = kode | fra_fil("basen.tsv") | fra_fil("kartleggingen.tsv")
    regler, ikke = les_regler()
    i_regel = collections.Counter(e for r in regler for e in r["dekker"])
    i_ikke = collections.Counter(e for r in ikke for e in r["dekker"])
    feil = [
        f"{e}: finnes ikke"
        for e in sorted((i_regel | i_ikke).keys() - elementer.keys())
    ]
    feil += [
        f"{i}: står flere ganger"
        for i, n in collections.Counter(r["id"] for r in regler).items()
        if n > 1
    ]
    feil += [
        f"{r['id']}: utfallet er ikke gyldig"
        for r in regler
        if r["utfall"] not in UTFALL
    ]
    feil += [
        f"{r['id']}: mangler grunn"
        for r in regler
        if r["utfall"] != "med videre" and not r["grunn"]
    ]
    feil += [
        f"{r['id']}: uten belegg og uten grunn"
        for r in regler
        if not r["belegg"] and not r["grunn"]
    ]
    feil += [
        f"{r['del']}: en rad med «ikke en regel» mangler grunn"
        for r in ikke
        if not r["grunn"]
    ]
    udekket = [e for e in elementer if e not in i_regel and e not in i_ikke]

    print(
        f"{'Element':48}{'Alle':>7}{'I en regel':>12}{'Ikke regel':>12}{'Mangler':>9}"
    )
    for art in dict.fromkeys(elementer.values()):
        ids = [e for e, a in elementer.items() if a == art]
        n = sum(e in i_regel for e in ids)
        m = sum(e in i_ikke and e not in i_regel for e in ids)
        print(f"{art:48}{len(ids):>7}{n:>12}{m:>12}{len(ids) - n - m:>9}")
    print(
        f"\n{'Del':6}{'Regler':>8}"
        + "".join(f"{u:>13}" for u in UTFALL)
        + f"{'endret':>9}{'uten belegg':>13}{'uten prøve':>12}"
    )
    for kort in (*DELER, "Alle"):
        rader = [r for r in regler if kort in ("Alle", r["del"])]
        tall = [sum(r["utfall"] == u for r in rader) for u in UTFALL]
        endret = sum(bool(r["endring"]) and r["utfall"] == "med videre" for r in rader)
        uten = sum(not r["belegg"] for r in rader)
        uprovd = sum(not har_proeve(r, maal) for r in rader)
        print(
            f"{kort:6}{len(rader):>8}"
            + "".join(f"{t:>13}" for t in tall)
            + f"{endret:>9}{uten:>13}{uprovd:>12}"
        )
    if dekning := collections.Counter(r["dekning"] for r in regler if r.get("dekning")):
        print(
            "\nI modellen og prøven:",
            ", ".join(f"{k} {v}" for k, v in dekning.most_common()),
        )
    for linje in (*feil, *(f"{e}: mangler" for e in udekket)):
        print(linje)
    if "--skriv" in sys.argv:
        skriv(regler, ikke, maal)
    return bool(feil or udekket)


if __name__ == "__main__":
    sys.exit(main())
