"""Registeret over særreglene i dagens kjerne, docs/saerregler/ (#3498).

Kjøres fra repo-roten:
  python3 docs/verktoy/saerregler.py            kontroller registeret mot koden og basen
  python3 docs/verktoy/saerregler.py --skriv    kontroller, og skriv oversikt.md på nytt

Elementene en rad kan dekke:
  K:<fil>:<funksjon>:<kode>   feilkode i kjernen eller serveren
  X:<fil>:<funksjon>          funksjon i kjernen som kaster en feil
  M:<id>                      feilinnføring
  H:<gruppe>:<navn>           hendelsestype eller del av formatet, fra kjernehendelser.toml
  DC, DF, DU, DT, DM, DK      sperre, fremmednøkkel, unik nøkkel, trigger, modul og feilkode i
                              basen, fra katalog.json, som holdes lik basen av katalog.test.ts

Vakttestene står i verktoy/tester/test_saerregler/. Hvordan registeret brukes, står i
docs/saerregler/README.md.
"""

import collections
import functools
import json
import pathlib
import re
import sys
import tomllib

if "verktoy.laster" not in sys.modules:
    sys.path.append(str(pathlib.Path(__file__).resolve().parents[1]))
from verktoy.laster import last

vh = last("vedtakshenvisninger")

ROT = pathlib.Path(__file__).resolve().parents[2]
MAPPE = ROT / "docs" / "saerregler"
OVERSIKT = MAPPE / "oversikt.md"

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
UTENFOR_KJERNEN = ("SR", "SL", "D1", "D2")
UTFALL = ("med videre", "faller", "spørsmål")
STATUS = ("gjenstår", "venter", "bygget", "faller")
STEG_SOM_GJENSTAAR = (6, 7, 8)
TESTFILER_UTEN_TEST_I_NAVNET = ("kjerne/tester/bufferprove.ts", "kjerne/tester/regelendring.ts")
DEKNING = ("mangler", "delvis", "modellen", "prøven", "begge", "utenfor kjernen")
PAAKREVD = ("id", "regel", "utfall")
FELT = {
    *PAAKREVD, "sted", "belegg", "tester", "bygget", "proeves", "endring", "grunn", "foerst", "dekning", "i_det_nye",
    "steg", "mangler", "tema", "dekker",
}  # fmt: skip

_KODE = re.compile(r"'([A-ZÆØÅ][A-ZÆØÅ0-9]*(?:_[A-ZÆØÅ0-9]+)+|REGELBRUDD)'")
_KASTER = re.compile(r"throw new|\bukjent\(|uforstaatt\(")
_FUNKSJON = re.compile(
    r"(?:export )?(?:async )?(?:function\*?|const|let|class) ([\wæøåÆØÅ$]+)"
)
_VEDTAK = re.compile(r"(?<![\w-])(?:[A-ZÆØÅ]{2,3}-U|B-)\d+")


def les(mappe: pathlib.Path = MAPPE) -> tuple[list[dict], list[dict]]:
    """Radene, og gruppene med elementer som ikke er en regel. Hver får delen den står i."""
    regler, ikke = [], []
    for fil in sorted((mappe / "regler").glob("*.toml")):
        data = tomllib.loads(fil.read_text(encoding="utf-8"))
        regler += [r | {"del": fil.stem} for r in data.get("regel", [])]
        ikke += [r | {"del": fil.stem} for r in data.get("ikke_regel", [])]
    return regler, ikke


def i_kildefila(rel: str, tekst: str) -> set[str]:
    """Feilkodene i en fil, og i kjernen også funksjonene som kaster. Et element har funksjonen og
    ikke linjen, så det står når koden rundt endres."""
    ut, funksjon = set(), ""
    for linje in tekst.split("\n"):
        if m := _FUNKSJON.match(linje):
            funksjon = m[1]
        if linje.lstrip().startswith(("*", "//", "/*")):
            continue
        ut |= {f"K:{rel}:{funksjon}:{kode}" for kode in _KODE.findall(linje)}
        if rel.startswith("kjerne/") and _KASTER.search(linje):
            ut.add(f"X:{rel}:{funksjon}")
    return ut


@functools.cache
def feilinnfoeringene(rot: pathlib.Path = ROT) -> frozenset[str]:
    kjernen = (rot / "kjerne/tester/feilinnfoering.ts").read_text(encoding="utf-8")
    serveren = (rot / "server/tester/feilinnfoering.py").read_text(encoding="utf-8")
    return frozenset(
        f"M:{i}"
        for i in [
            *re.findall(r"\n  \{\n    id: '([^']+)'", kjernen),
            *re.findall(r'\n    \("(S\d+\w*)"', serveren),
        ]
    )


def fra_koden(rot: pathlib.Path = ROT) -> set[str]:
    filer = [
        *(f for f in (rot / "kjerne").rglob("*.ts") if "tester" not in f.relative_to(rot).parts),
        *(rot / "server").glob("*.ts"),
    ]
    ut = set()
    for fil in filer:
        ut |= i_kildefila(fil.relative_to(rot).as_posix(), fil.read_text(encoding="utf-8"))
    ut |= feilinnfoeringene(rot)
    register = tomllib.loads((rot / "docs/datamodell/kjernehendelser.toml").read_text(encoding="utf-8"))
    for gruppe, rader in register.items():
        for rad in rader if isinstance(rader, list) else []:
            navn = rad.get("navn") or rad.get("art") or rad.get("hva") or rad["spor"]
            if gruppe == "del" and rad.get("spor"):
                navn += f":{rad['spor']}"
            ut.add(f"H:{gruppe}:{navn}")
    return ut


def fra_basen(rot: pathlib.Path = ROT) -> set[str]:
    katalog = json.loads((rot / "docs/datamodell/katalog.json").read_text(encoding="utf-8"))
    return {
        ":".join(filter(None, (art, objekt, navn)))
        for objekt, regler in katalog["sqlserver"]["regler"].items()
        for art, _, navn in (r.partition(":") for r in regler)
    }


@functools.cache
def _innhold(fil: pathlib.Path) -> str:
    return fil.read_text(encoding="utf-8") if fil.is_file() else ""


def testen_finnes(henvisning: str, rot: pathlib.Path = ROT) -> bool:
    """Om `<fil>: <testnavn>` viser til en test med akkurat det navnet."""
    fil, _, navn = henvisning.partition(": ")
    er_test = ".test." in fil or fil in TESTFILER_UTEN_TEST_I_NAVNET
    tekst = _innhold(rot / fil) if navn and er_test else ""
    return any(f"{q}{navn}{q}" in tekst for q in "'\"`")


def proeven_finnes(henvisning: str) -> bool:
    """En feilinnføring, `M:<id>`, eller en test med navn."""
    if henvisning.startswith("M:"):
        return henvisning in feilinnfoeringene()
    return testen_finnes(henvisning)


def stedet_finnes(sted: str) -> bool:
    """Om fila finnes, og navnet i `<fil>:<navn>` fortsatt står i den."""
    fil, _, navn = sted.partition(":")
    tekst = _innhold(ROT / fil)
    ordet = re.split(r"[: ]", navn)[0].rpartition(".")[2]
    return bool(tekst) and bool(re.search(rf"(?<![\w$]){re.escape(ordet)}(?![\w$])", tekst))


def _er_testfil(henvisning: str) -> bool:
    return henvisning.endswith(".test.ts") and bool(_innhold(ROT / henvisning))


def byggetestene(regel: dict) -> list[str]:
    """Prøvene i `bygget`, også når de står etter navnet på prøven i `proeves`."""
    bygget = regel.get("bygget", [])
    return [t for tester in bygget.values() for t in tester] if isinstance(bygget, dict) else bygget


def _feil_i_proeves(regel: dict) -> str | None:
    proeves, bygget = regel.get("proeves"), regel.get("bygget")
    if proeves is None:
        return "har `bygget` med navn på prøvene, men mangler `proeves`" if isinstance(bygget, dict) else None
    if not proeves or len(set(proeves)) != len(proeves):
        return "`proeves` skal ha minst én prøve, og hver prøve én gang"
    if bygget is not None and not isinstance(bygget, dict):
        return "har `proeves`, så testene i `bygget` skal stå etter navnet på prøven"
    if ukjent := sorted(set(bygget or {}) - set(proeves)):
        return f"`bygget` har {', '.join(ukjent)}, som ikke står i `proeves`"
    return None


def har_proeve(regel: dict) -> bool:
    return bool(regel.get("tester") or regel.get("bygget")) or _har_feilinnfoering(regel)


def _har_feilinnfoering(regel: dict) -> bool:
    return any(e.startswith("M:") for e in regel.get("dekker", []))


def status(regel: dict) -> str:
    """Leses av raden og prøvene, og skrives ikke i raden. Koden endres der den står, så en regel uten
    `endring` er bygget når en prøve viser den. Skal steget fortsatt bygges, venter raden."""
    if regel["utfall"] == "faller":
        return "faller"
    if regel.get("mangler"):
        return "gjenstår"
    if proeves := regel.get("proeves"):
        bygget = regel.get("bygget", {})
        if not all(bygget.get(p) for p in proeves):
            return "gjenstår"
    if regel.get("bygget"):
        return "bygget" if all(proeven_finnes(t) for t in byggetestene(regel)) else "gjenstår"
    if regel["utfall"] != "med videre" or regel.get("endring"):
        return "gjenstår"
    i_kjernen = regel["del"] not in UTENFOR_KJERNEN
    if i_kjernen and not all(stedet_finnes(x) for x in regel.get("sted", [])):
        return "gjenstår"
    feilinnfoeringer = [e for e in regel.get("dekker", []) if e.startswith("M:")]
    if not any(proeven_finnes(t) for t in [*feilinnfoeringer, *regel.get("tester", [])]):
        return "gjenstår"
    return "venter" if i_kjernen and regel.get("steg") in STEG_SOM_GJENSTAAR else "bygget"


def gjeldende_vedtak() -> set[str]:
    kjente, opphevet = vh.vedtak(vh.vr.les())
    return kjente - set(opphevet)


def valider(regler: list[dict], ikke: list[dict], gjeldende: set[str]) -> list[str]:
    """Feilene i radene, tomme når registeret er gyldig."""
    feil = []
    for r in regler:
        navn = f"{r.get('id', 'en rad uten id')} i {r['del']}.toml"
        if mangler := [f for f in PAAKREVD if not r.get(f)]:
            feil.append(f"{navn}: mangler {', '.join(mangler)}")
            continue
        if ukjent := sorted(set(r) - FELT - {"del"}):
            feil.append(f"{navn}: ukjent felt {', '.join(ukjent)}")
        if r["del"] not in DELER or not re.fullmatch(rf"{r['del']}-\d+", r["id"]):
            feil.append(f"{navn}: ID-en skal være på formen {r['del']}-01, og delen skal stå i DELER")
        if "steg" in r and r["steg"] not in STEG_SOM_GJENSTAAR:
            feil.append(f"{navn}: `steg` er 6, 7 eller 8, og står bare på en rad steget skal bygge")
        if r["utfall"] not in UTFALL:
            feil.append(f"{navn}: ukjent utfall {r['utfall']}")
        if r.get("dekning", DEKNING[0]) not in DEKNING:
            feil.append(f"{navn}: ukjent dekning {r['dekning']}")
        if not r.get("belegg") and not r.get("grunn"):
            feil.append(f"{navn}: har verken belegg eller grunn")
        if r["utfall"] == "faller" and not gjeldende & set(
            _VEDTAK.findall(" ; ".join([*r.get("belegg", []), r.get("grunn", "")]))
        ):
            feil.append(f"{navn}: faller, men viser ikke til et vedtak som gjelder")
        if r["utfall"] != "med videre" and not r.get("grunn"):
            feil.append(f"{navn}: mangler grunn")
        if r["utfall"] != "med videre" and r.get("bygget"):
            feil.append(f"{navn}: har `bygget`, men utfallet er {r['utfall']}")
        if r.get("mangler") and r.get("bygget"):
            feil.append(f"{navn}: har både `mangler` og `bygget`")
        if feilen := _feil_i_proeves(r):
            feil.append(f"{navn}: {feilen}")
        # Testene i dagens kjerne forsvinner med den, så der er `tester` fri tekst.
        i_serveren = r.get("tester", []) if r["del"] in UTENFOR_KJERNEN else []
        feil += [
            f"{navn}: viser til en test som ikke finnes: {t}. Skriv hele navnet, som "
            "«<fil>.test.ts: <navnet på testen>», eller en feilinnføring, som «M:F31». Fjern den når den er borte"
            for t in [*byggetestene(r), *(t for t in i_serveren if not _er_testfil(t))]
            if not proeven_finnes(t)
        ]
    antall = collections.Counter(r.get("id") for r in regler)
    feil += [f"{i}: står flere ganger" for i, n in antall.items() if n > 1]
    feil += [f"{r['del']}.toml: en [[ikke_regel]] mangler grunn" for r in ikke if not r.get("grunn")]
    return feil


def avvik(regler: list[dict], ikke: list[dict], elementer: set[str]) -> list[str]:
    """Elementene uten rad, og elementene i registeret som ikke finnes lenger."""
    steder = collections.defaultdict(list)
    for r in [*regler, *ikke]:
        for e in r.get("dekker", []):
            steder[e].append(r.get("id") or f"[[ikke_regel]] i {r['del']}.toml")
    return [
        f"{e}: mangler rad. Før den i `dekker` på raden som har regelen, i docs/saerregler/regler/, lag "
        "en ny rad, eller før den under [[ikke_regel]] med grunnen"
        for e in sorted(elementer - steder.keys())
    ] + [
        f"{e}: finnes ikke lenger, men står i {', '.join(steder[e])}. Er den flyttet eller har den fått nytt "
        "navn, rett den. Er den fjernet, ta den ut, og se om regelen faller"
        for e in sorted(steder.keys() - elementer)
    ]


def _celle(verdi) -> str:
    return re.sub(r"\s+", " ", str(verdi)).replace("|", "\\|")


def _tabell(hode: list[str], rader) -> list[str]:
    return [
        "| " + " | ".join(hode) + " |",
        "|" + " --- |" * len(hode),
        *("| " + " | ".join(_celle(f) for f in rad) + " |" for rad in rader),
        "",
    ]


def _statusrad(navn: str, rader: list[dict]) -> list:
    antall = collections.Counter(status(r) for r in rader)
    uten = sum(status(r) == "gjenstår" and not har_proeve(r) for r in rader)
    return [navn, len(rader), *(antall[s] for s in STATUS), uten]


def _hvorfor(r: dict) -> str:
    if r["utfall"] != "med videre":
        return f"Står fortsatt: {r['mangler']}" if r.get("mangler") else r["grunn"]
    if r.get("mangler"):
        return r["mangler"]
    return "<br>".join(byggetestene(r))


def oversikt(regler: list[dict]) -> str:
    kjernen = [r for r in regler if r["del"] not in UTENFOR_KJERNEN]
    utenfor = [r for r in regler if r["del"] in UTENFOR_KJERNEN]
    ut = [
        "# Særreglene: hva som er bygget, gjenstår og faller",
        "",
        "Skrevet av `docs/verktoy/saerregler.py --skriv`. Rett i [kildene](README.md), ikke her. "
        "Fila er en kartlegging, aldri en regelkilde: Vedtakene står i "
        "[vedtaksfila](../plans/vedtak.md).",
        "",
        "Én regel kan stå i flere rader, så tallene er ikke antallet regler. «Uten test» er radene som "
        "gjenstår uten en feilinnføring eller en oppgitt test i dagens kode. Ingen test blir rød hvis de "
        "blir glemt. «Venter» er en regel som ikke skal endres og har en prøve i dag, men steg 6, 7 eller 8 "
        "er ikke bygget.",
        "",
    ]
    hode = ["", "Rader", *(s.capitalize() for s in STATUS), "Uten test"]
    ut += _tabell(
        hode,
        [_statusrad("**Kjernen**", kjernen), _statusrad("**Serveren og basen**", utenfor)],
    )
    ut += ["## Per del", ""]
    ut += _tabell(
        hode,
        [_statusrad(f"[{n} ({k})](#{k.lower()})", [r for r in regler if r["del"] == k]) for k, n in DELER.items()],
    )
    ut += ["## Steg 6, 7 og 8", "", "Radene stegene som ikke er bygget, skal ta. [Stegene](../vedlegg/maalbilde-kjernen-2026-12/byggestegene.md).", ""]
    ut += _tabell(hode, [_statusrad(f"Steg {n}", [r for r in regler if r.get("steg") == n]) for n in STEG_SOM_GJENSTAAR])
    temaer = collections.defaultdict(list)
    for r in regler:
        for tema in r.get("tema", []):
            temaer[tema].append(r)
    ut += ["## Per tema", "", "En rad kan ha flere temaer, og noen har ingen.", ""]
    ut += _tabell(
        hode,
        sorted((_statusrad(t[0].upper() + t[1:], rader) for t, rader in temaer.items()), key=lambda rad: (-rad[2], rad[0])),
    )
    ut += ["## Må med først", "", "Reglene det er farligst å glemme.", ""]
    ut += _tabell(
        ["ID", "Status", "Hvorfor"],
        [(r["id"], status(r), r["foerst"]) for r in regler if r.get("foerst")],
    )
    ut += ["## Spørsmål som ikke er avgjort", ""]
    ut += _tabell(
        ["ID", "Regelen i dag", "Spørsmålet"],
        [(r["id"], r["regel"], r["grunn"]) for r in regler if r["utfall"] == "spørsmål"],
    )
    ut += ["## Radene", "", "I hver del står det som gjenstår først, og av det radene uten test.", ""]
    for kort, navn in DELER.items():
        ut += [f'<a id="{kort.lower()}"></a>', "", f"### {navn} ({kort})", ""]
        rader = sorted(
            (r for r in regler if r["del"] == kort),
            key=lambda r: (STATUS.index(status(r)), har_proeve(r)),
        )
        ut += _tabell(
            ["ID", "Regelen", "Status", "Testen eller grunnen"],
            (
                (
                    r["id"],
                    r["regel"],
                    status(r) + (", **uten test**" if status(r) == "gjenstår" and not har_proeve(r) else ""),
                    _hvorfor(r),
                )
                for r in rader
            ),
        )
    return "\n".join(ut).rstrip() + "\n"


def main() -> int:
    regler, ikke = les()
    feil = valider(regler, ikke, gjeldende_vedtak()) + avvik(regler, ikke, fra_koden() | fra_basen())
    print("\n".join(feil) or f"{len(regler)} rader: registeret stemmer med koden og basen")
    if feil:
        return 1
    if "--skriv" in sys.argv:
        OVERSIKT.write_text(oversikt(regler), encoding="utf-8")
        print(f"skrev {OVERSIKT.relative_to(ROT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
