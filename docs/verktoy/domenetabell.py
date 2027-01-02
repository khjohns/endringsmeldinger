"""Kontroller domenetabellen i docs/domenetabell/ og skriv tabellen i README.md.

Radene står i `regler.json`, bevis-sakene i `bevis-saker.json`. Bevis-sakene for
målmodellen (#304, #308) står i `bevis-saker-maalmodell.json` og kjøres bare mot
TS-kjernen i `kjerne/`, i minnet og gjennom testbasen i SQL Server
(`sprakprove/kjernelagring/`).
Tabellen og sporbarheten i README.md lages herfra og rettes ikke for hånd.
Sporbarheten (#455, punkt 6 i #451): en rad kan vise til funksjonene som
gjennomfører regelen (`funksjoner`) og regelkodene kjernen avviser med
(`regelkoder`). Hver regelkode i kjernen står på en rad eller i `koder_uten_rad`
med grunnen. En rad som bygges senere eller venter på bevis-sak eller brukerforløp,
har vedtaket eller arbeidsvalget som utsetter den i `utsatt` (OV-U7, AV-1791), og ingen
bevis-sak for målmodellen før det er på plass. En rad utsatt etter OV-U7 har heller ingen
funksjon eller regelkode før den bygges. Kjøring fra repoets rot:

    python3 docs/verktoy/domenetabell.py          # kontroller; 1 ved feil eller utdatert tabell
    python3 docs/verktoy/domenetabell.py --skriv  # skriv tabellen på nytt

`verktoy/tester/test_domenetabell/` kjører kontrollen i CI. `bevis-saker.json` er et
frosset arkiv som ingen test kjører mot en implementasjon (#49), og som verken teller som
bevis eller vises som bevis-sak i tabellen (#1721, #1791). Arkivet kontrolleres fortsatt
mot radene, og et kjent avvik i det vises i tabellen. Kontrollen viser at
referansene henger sammen, ikke at forventningene er riktige.
"""

import json
import pathlib
import re
import sys

ROT = pathlib.Path(__file__).resolve().parents[2]
KATALOG = ROT / "docs" / "domenetabell"
HOVEDPLAN = ROT / "docs" / "plans" / "2026-09-16-godkjenning-og-varig-levering.md"
VEDTAKSFIL = ROT / "docs" / "plans" / "vedtak.md"
ARKIV = ROT / "docs" / "plans" / "arkiv.md"
TIL_VEDTAKENE = "../plans/vedtak.md"
README = KATALOG / "README.md"
START = "<!-- domenetabell:start -->"
SLUTT = "<!-- domenetabell:slutt -->"
SPOR_START = "<!-- sporbarhet:start -->"
SPOR_SLUTT = "<!-- sporbarhet:slutt -->"

RADFELT = (
    "id",
    "tilfelle",
    "forventet",
    "bh_standpunkt",
    "rettslig_virkning",
    "rettidighet",
    "tidsakse",
    "kilder",
    "tolkningsstatus",
)
# Sporbarheten innføres gradvis (#455), så feltene er valgfrie.
SPORBARHET = ("funksjoner", "regelkoder")
VALGFRIE_RADFELT = SPORBARHET + ("utsatt",)
# Vedtakene og arbeidsvalgene som utsetter en rad (OV-U7, AV-1791). Et nytt som utsetter, føres her.
UTSETTER = {"OV-U7", "AV-1791"}
KILDETYPER = {"vedtak", "standard", "arbeidsvalg"}
# Regelkodene i kjernen er strenglitteraler i disse formene; `_regelkoder_i_kjernen`
# feiler på et kall til `avvis` uten en. Blokkommentarer og linjer som er kommentarer, leses ikke.
REGELKODE = re.compile(r"\b(?:avvis\(\s*|regel:\s*|new \w+\(\s*)'([A-Z][A-Z0-9_]+)'")
AVVIS_KALL = re.compile(r"\bavvis\((?!\s*')")
FUNKSJON = re.compile(r"^(?!/)(?!.*\.\.)(?P<sti>[\w./-]+\.(?:ts|py))#(?P<navn>\w+)$")
TIDSAKSER = {"registrering": "registrering", "sendt_mottatt": "sendt/mottatt"}
ROLLER = {"forutsetning", "mal", "kontroll"}
HANDLINGER = {
    "grunnlag",
    "grunnlag_ny_versjon",
    "grunnlagssvar",
    "vederlagskrav",
    "vederlagskrav_ny_versjon",
    "konsekvensvarsel",
    "vederlagssvar",
    "vederlagssvar_revidert",
    "fristvarsel",
    "fristkrav",
    "fristkrav_spesifisert",
    "fristsvar",
    "foresporsel",
    "aksept",
    "trekk",
    "eo_utkast",
    "eo_utstedelse",
    "eo_aksept",
    "eo_bestridelse",
    "eo_revisjon",
    "eo_tilknytning",
    "eo_frakobling",
}
# Handlingene i bevis-sakene for målmodellen. `regelendring` bytter regelsettet, `rad` er en
# hendelse fra en annen skriver, og `henvisning` er henvisningsraden fra en handling i en annen
# sak (#2998, #2999); ingen av dem er en kommando.
MAALMODELL_HANDLINGER = {
    "krav", "brev", "revisjon", "aksept", "trekk", "trekk_av_bestridelse", "varsel", "regelendring", "rad", "henvisning",
    "registrert_brev", "ikke_i_saken", "korrigering", "innlegg", "retting",
    # #2999: byggherrens utstedelse av en endringsordre som omfatter saken, bare prøvd i en kontroll.
    "utstedelse",
    # #3175: endringsordren i en EO-sak i et forløp med flere saker, som et steg eller en kontroll.
    "utstede_endringsordre",
}
# Kilder en kontroll i målmodellen kan ha utenom regler.json: akseptkriteriet i issuet.
MAALMODELL_KILDER = {"#304"}
KRAV_OM_ENDRINGSORDRE = "krav_om_endringsordre"
SAKSTYPER = {KRAV_OM_ENDRINGSORDRE, "endringsordre"}
HOVED = "hoved"
# Felt `korpus.py` leser uten standardverdi.
PAKREVD = {"eo_tilknytning": {"koe"}, "eo_frakobling": {"koe"}, "eo_revisjon": {"revisjon"}}
# Et forløps forventningsgrunnlag er den svakeste tolkningsstatusen blant radene det beviser.
STYRKE = {"avklart_tolkning": 3, "arbeidshypotese": 2, "modellkonvensjon": 1, "karakterisering": 0}


def les() -> tuple[dict, dict]:
    regler = json.loads((KATALOG / "regler.json").read_text(encoding="utf-8"))
    korpus = json.loads((KATALOG / "bevis-saker.json").read_text(encoding="utf-8"))
    return regler, korpus


def les_maalmodell() -> dict:
    return json.loads((KATALOG / "bevis-saker-maalmodell.json").read_text(encoding="utf-8"))


def _avsnitt(plan: str, fra: str, til: str) -> str:
    start = plan.index(fra)
    return plan[start : plan.index(til, start)]


def _valider_kilder(regler: dict, vedtak: str) -> list[str]:
    feil = []
    for kilde in regler["kilder"]:
        if kilde["type"] not in KILDETYPER:
            feil.append(f"{kilde['id']}: ukjent kildetype {kilde['type']!r}")
            continue
        if kilde["type"] == "arbeidsvalg":
            # Et arbeidsvalg har hjemmet sitt i et issue (#451), ikke i 3.1.
            if not isinstance(kilde.get("issue"), int) or kilde["issue"] < 1:
                feil.append(f"{kilde['id']}: et arbeidsvalg viser til issuet med `issue`")
            if not re.fullmatch(r"\d{4}-\d{2}-\d{2}", str(kilde.get("dato", ""))):
                feil.append(f"{kilde['id']}: et arbeidsvalg har `dato`")
            if not kilde.get("merknad"):
                feil.append(f"{kilde['id']}: et arbeidsvalg sier i `merknad` hva som ble valgt")
            continue
        if kilde["type"] != "vedtak":
            continue
        if kilde["radetikett"] not in vedtak:
            feil.append(f"{kilde['id']}: radetiketten står ikke i vedtaksfila")
        fil, _, anker = kilde["ref"].partition("#")
        if fil != TIL_VEDTAKENE:
            feil.append(f"{kilde['id']}: `ref` viser ikke til vedtaksfila, {TIL_VEDTAKENE} (#1020)")
        elif anker and f'<a id="{anker}"></a>' not in vedtak:
            feil.append(f"{kilde['id']}: ankeret #{anker} finnes ikke i vedtaksfila")
    return feil


def _valider_rader(regler: dict) -> list[str]:
    feil, sett = [], set()
    kilder = {k["id"]: k for k in regler["kilder"]}
    for rad in regler["rader"]:
        navn = rad.get("id", "<uten id>")
        if not set(RADFELT) <= set(rad) <= set(RADFELT + VALGFRIE_RADFELT):
            feil.append(f"{navn}: feltene er {sorted(rad)}, ventet {sorted(RADFELT)} og eventuelt {list(VALGFRIE_RADFELT)}")
            continue
        if navn in sett:
            feil.append(f"{navn}: står to ganger")
        sett.add(navn)
        if rad["tolkningsstatus"] not in regler["tolkningsstatuser"]:
            feil.append(f"{navn}: ukjent tolkningsstatus {rad['tolkningsstatus']!r}")
        if rad["tidsakse"] not in TIDSAKSER:
            feil.append(f"{navn}: ukjent tidsakse {rad['tidsakse']!r}")
        if not rad["kilder"]:
            feil.append(f"{navn}: mangler kilde")
        feil += [f"{navn}: ukjent kilde {k}" for k in rad["kilder"] if k not in kilder]
        # Avklart tolkning følger av et vedtak i 3.1; et arbeidsvalg er ikke et (punkt 9 i #451).
        typer = {kilder[k]["type"] for k in rad["kilder"] if k in kilder}
        if rad["tolkningsstatus"] == "avklart_tolkning" and "vedtak" not in typer:
            feil.append(f"{navn}: avklart tolkning uten et vedtak blant kildene")
        # OV-U7, AV-1791: vedtaket eller arbeidsvalget som utsetter raden, står blant kildene.
        # En rad utsatt etter AV-1791 mangler bare bevis og kan vise til koden som finnes.
        # Ellers er raden ikke bygget og har ingen regelkode eller funksjon (OV-U7).
        if "utsatt" in rad:
            if rad["utsatt"] not in rad["kilder"] or kilder.get(rad["utsatt"], {}).get("type") not in {
                "vedtak",
                "arbeidsvalg",
            }:
                feil.append(f"{navn}: `utsatt` er ikke et vedtak eller arbeidsvalg blant kildene")
            elif rad["utsatt"] not in UTSETTER:
                feil.append(f"{navn}: `utsatt` er {rad['utsatt']}, som ikke utsetter en rad ({', '.join(sorted(UTSETTER))})")
            if rad["utsatt"] != "AV-1791" and rad.get("regelkoder"):
                feil.append(f"{navn}: en utsatt rad har ingen regelkoder")
            if rad["utsatt"] != "AV-1791" and rad.get("funksjoner"):
                feil.append(f"{navn}: en utsatt rad har ingen funksjoner")
    return feil


def _deklarert(sti: pathlib.Path, navn: str) -> bool:
    if sti.suffix == ".py":
        moenster = rf"^\s*(?:async\s+)?(?:def|class)\s+{navn}\b"
    else:
        # På toppnivå i modulen, så en lokal variabel med samme navn ikke teller.
        moenster = (
            r"^(?:export\s+(?:default\s+)?)?(?:(?:declare|abstract|async)\s+)*"
            rf"(?:function\s*\*?\s*|const\s+|let\s+|class\s+){navn}\b"
        )
    return re.search(moenster, sti.read_text(encoding="utf-8"), re.MULTILINE) is not None


def _regelkoder_i_kjernen(rot: pathlib.Path) -> tuple[set[str], list[str]]:
    """Regelkodene i `kjerne/` utenom testene, og kallene til `avvis` uten en strenglitteral."""
    koder, feil = set(), []
    for sti in sorted((rot / "kjerne").rglob("*.ts")):
        if "tester" in sti.relative_to(rot / "kjerne").parts:
            continue
        tekst = re.sub(r"/\*.*?\*/", lambda m: "\n" * m[0].count("\n"), sti.read_text(encoding="utf-8"), flags=re.DOTALL)
        tekst = re.sub(r"^[ \t]*//.*$", "", tekst, flags=re.MULTILINE)
        koder |= set(REGELKODE.findall(tekst))
        for m in AVVIS_KALL.finditer(tekst):
            linje = tekst.count("\n", 0, m.start()) + 1
            feil.append(f"{sti.relative_to(rot)}:{linje}: `avvis` uten regelkoden som strenglitteral")
    return koder, feil


def _valider_sporbarhet(regler: dict, maalmodell: dict, rot: pathlib.Path) -> list[str]:
    """Funksjonene finnes, og hver regelkode i kjernen viser til en rad eller står i
    `koder_uten_rad`. En kode på en rad må være kontrollert (`forventet.regel`) i en
    bevis-sak for målmodellen, i en kontroll som viser til raden i `kilde`, eller som
    ikke viser til noen rad i et forløp som har raden. Koblingen er da prøvd, men i
    det siste tilfellet bare til forløpet."""
    koder, feil = _regelkoder_i_kjernen(rot)
    radider = {r.get("id") for r in regler["rader"]}
    bevist: dict[str, set[str]] = {}
    for forlop in maalmodell["forlop"]:
        for k in forlop["kontroller"]:
            if "regel" not in k["forventet"]:
                continue
            # Viser kontrollen til rader i `kilde`, gjelder koden dem; ellers forløpets rader.
            navngitt = [q for q in k.get("kilde", []) if q in radider]
            feil += [
                f"{forlop['id']}: kontrollen viser til {q}, som ikke står i forløpets rader"
                for q in navngitt
                if q not in forlop["rader"]
            ]
            rader = navngitt or forlop["rader"]
            for r in rader:
                bevist.setdefault(r, set()).add(k["forventet"]["regel"])
    paa_rad = set()
    for rad in regler["rader"]:
        if not set(RADFELT) <= set(rad):
            continue  # Rapportert av _valider_rader.
        navn = rad["id"]
        for felt in SPORBARHET:
            if felt in rad and (not rad[felt] or len(set(rad[felt])) != len(rad[felt])):
                feil.append(f"{navn}: `{felt}` er tom eller har en verdi to ganger")
        for f in rad.get("funksjoner", []):
            m = FUNKSJON.match(f)
            sti = rot / m["sti"] if m else None
            if not m or not sti.is_file():
                feil.append(f"{navn}: funksjonen {f!r} er ikke `sti#navn` med en fil som finnes")
            elif not _deklarert(sti, m["navn"]):
                feil.append(f"{navn}: {m['navn']} er ikke deklarert i {m['sti']}")
        for kode in rad.get("regelkoder", []):
            paa_rad.add(kode)
            if kode not in koder:
                feil.append(f"{navn}: regelkoden {kode} finnes ikke i kjernen")
            elif kode not in bevist.get(navn, set()):
                feil.append(f"{navn}: ingen bevis-sak for raden kontrollerer regelkoden {kode}")
    uten_rad = regler.get("koder_uten_rad", {})
    for kode, grunn in uten_rad.items():
        if kode not in koder:
            feil.append(f"koder_uten_rad: {kode} finnes ikke i kjernen")
        if kode in paa_rad:
            feil.append(f"koder_uten_rad: {kode} står også på en rad")
        if not grunn:
            feil.append(f"koder_uten_rad: {kode} mangler grunn")
    feil += [f"{k}: regelkoden står verken på en rad eller i koder_uten_rad" for k in sorted(koder - paa_rad - set(uten_rad))]
    return feil


def _sakreferanser(verdi) -> list[str]:
    """`$navn` i en handling eller forventning viser til en sak i forløpet."""
    if isinstance(verdi, str):
        return [verdi[1:]] if verdi.startswith("$") else []
    if isinstance(verdi, list):
        return [r for v in verdi for r in _sakreferanser(v)]
    if isinstance(verdi, dict):
        return [r for v in verdi.values() for r in _sakreferanser(v)]
    return []


def _valider_saker(navn: str, forlop: dict) -> list[str]:
    """Hovedsaken heter `hoved`; de andre står i `saker` med sakstype."""
    feil = []
    saker = {HOVED: forlop.get("sakstype", KRAV_OM_ENDRINGSORDRE), **forlop.get("saker", {})}
    if forlop.get("saker", {}).get(HOVED):
        feil.append(f"{navn}: `hoved` er hovedsaken og står ikke i `saker`")
    feil += [f"{navn}: ukjent sakstype {t!r}" for t in saker.values() if t not in SAKSTYPER]
    if forlop["start"] is not None and saker["hoved"] != KRAV_OM_ENDRINGSORDRE:
        feil.append(f"{navn}: prefikset gjelder bare en KOE-sak")
    for del_ in forlop["steg"] + forlop["kontroller"]:
        brukt = [del_.get("sak", HOVED)] + _sakreferanser({k: v for k, v in del_.items() if k != "sak"})
        feil += [f"{navn}: ukjent sak {s!r}" for s in brukt if s not in saker]
    for k in forlop["kontroller"]:
        if "sak" in k.get("prov", {}):
            feil.append(f"{navn}: `sak` står på kontrollen, ikke i `prov`")
        # `avvist` gjelder steget som nettopp ble sendt, og skal leses i samme sak.
        if "avvist" in k["forventet"] and k["rolle"] != "kontroll" and 1 <= k["etter"] <= len(forlop["steg"]):
            steg = forlop["steg"][k["etter"] - 1]
            if steg.get("sak", HOVED) != k.get("sak", HOVED):
                feil.append(f"{navn}: `avvist` etter steg {k['etter']} leses i en annen sak enn steget ble sendt til")
    for del_ in forlop["steg"] + [k["prov"] for k in forlop["kontroller"] if "prov" in k]:
        mangler = PAKREVD.get(del_["handling"], set()) - set(del_)
        feil += [f"{navn}: {del_['handling']} mangler {f!r}" for f in sorted(mangler)]
        koe = del_.get("koe", [])
        for s in _sakreferanser(koe):
            if saker.get(s) != KRAV_OM_ENDRINGSORDRE:
                feil.append(f"{navn}: `koe` viser til {s!r}, som ikke er en KOE-sak")
        if koe and not _sakreferanser(koe):
            feil.append(f"{navn}: `koe` må vise til en sak med `$navn`")
    return feil


def _valider_forlop(regler: dict, korpus: dict, funntekst: str, vedtak: str, maalmodell: set[str]) -> list[str]:
    feil, sett = [], set()
    rader = {r["id"]: r for r in regler["rader"] if "id" in r}  # En rad uten id er rapportert av _valider_rader.
    bevist = set(maalmodell)

    def funnet(avvik, radider):
        """Et avvik uten funn-ID er et vedtatt issue (#235); da er `funn` issuenummeret,
        og issuet har en vedtaksrad i vedtaksfila. `funn` kan også være en vedtaks-ID
        blant kildene til radene avviket gjelder, med issuet som sporer avviket i `issue`."""
        if avvik["funn"].startswith("#"):
            # Raden kan ha fått et anker (README for vedtaksregisteret, «En rad uten anker»).
            return avvik["funn"] == f"#{avvik.get('issue')}" and bool(
                re.search(rf"^\| (<a id=\"[^\"]+\"></a>)?{re.escape(avvik['funn'])}:", vedtak, re.MULTILINE)
            )
        if re.search(rf"^\| {re.escape(avvik['funn'])} \|", funntekst, re.MULTILINE):
            return True
        # Et kjent avvik kan også ha en vedtaks-ID som funn, med issuet i `issue` (#611).
        return (
            f"</a>{avvik['funn']}:" in vedtak
            and isinstance(avvik.get("issue"), int)
            and any(avvik["funn"] in rader[r].get("kilder", ()) for r in radider if r in rader)
        )

    for forlop in korpus["forlop"]:
        navn = forlop["id"]
        if navn in sett:
            feil.append(f"{navn}: står to ganger")
        sett.add(navn)
        if forlop["start"] is not None and forlop["start"] not in korpus["prefikser"]:
            feil.append(f"{navn}: ukjent start {forlop['start']!r}")
        ukjente = [r for r in forlop["rader"] if r not in rader]
        if ukjente or not forlop["rader"]:
            feil.append(f"{navn}: ukjente eller manglende rader {ukjente}")
            continue
        # Det frosne arkivet (`bevis-saker.json`) kjøres ikke etter #49 og teller ikke som bevis (#1721, #1791).
        statuser = [rader[r].get("tolkningsstatus") for r in forlop["rader"]]
        if any(s not in STYRKE for s in statuser):
            continue  # Rapportert av _valider_rader.
        svakeste = min(statuser, key=STYRKE.__getitem__)
        if forlop.get("forventningsgrunnlag") != svakeste:
            feil.append(f"{navn}: forventningsgrunnlaget samsvarer ikke med radenes tolkningsstatus")
        handlinger = [s["handling"] for s in forlop["steg"]]
        handlinger += [k["prov"]["handling"] for k in forlop["kontroller"] if "prov" in k]
        feil += [f"{navn}: ukjent handling {h!r}" for h in handlinger if h not in HANDLINGER]
        feil += _valider_saker(navn, forlop)
        for k in forlop["kontroller"]:
            if k["rolle"] not in ROLLER or not 0 <= k["etter"] <= len(forlop["steg"]):
                feil.append(f"{navn}: ugyldig kontroll {k}")
            if (k["rolle"] == "kontroll") != ("prov" in k):
                feil.append(f"{navn}: en kontrollsak har `prov`, og bare den")
        if not any(k["rolle"] == "mal" for k in forlop["kontroller"]):
            feil.append(f"{navn}: mangler målkontroll")
        avvik = forlop.get("kjent_avvik")
        if avvik and not funnet(avvik, forlop["rader"]):
            feil.append(f"{navn}: funnet {avvik['funn']} står ikke i hovedplanens funnregister, og er ikke et vedtak i 3.1 blant radenes kilder med `issue`")

    for inv in korpus["invarianter"]:
        feil += [f"{inv['id']}: ukjent rad {r}" for r in inv["rader"] if r not in rader]
        for avvik in inv["kjente_avvik"]:
            if avvik["forlop"] not in sett:
                feil.append(f"{inv['id']}: ukjent forløp {avvik['forlop']}")
            if not funnet(avvik, inv["rader"]):
                feil.append(
                    f"{inv['id']}: funnet {avvik['funn']} står ikke i hovedplanens funnregister, "
                    "og er ikke et vedtak i 3.1 blant radenes kilder med `issue`"
                )
    feil += [f"{r}: ingen bevis-sak" for r in rader if r not in bevist and "utsatt" not in rader[r]]
    feil += [f"{r}: er utsatt, men har en bevis-sak" for r in rader if r in bevist and "utsatt" in rader[r]]
    return feil


def valider(
    regler: dict,
    korpus: dict,
    plan: str | None = None,
    maalmodell: dict | None = None,
    rot: pathlib.Path = ROT,
    vedtak: str | None = None,
    arkiv: str | None = None,
) -> list[str]:
    plan = plan if plan is not None else HOVEDPLAN.read_text(encoding="utf-8")
    vedtak = vedtak if vedtak is not None else VEDTAKSFIL.read_text(encoding="utf-8")
    maalmodell = maalmodell if maalmodell is not None else les_maalmodell()
    if any(d.get("formatversjon") != 1 for d in (regler, korpus, maalmodell)):
        return ["formatversjonen er ikke 1"]
    # De avsluttede funnene står i arkivet (#1020).
    arkiv = arkiv if arkiv is not None else ARKIV.read_text(encoding="utf-8")
    funntekst = _avsnitt(plan, "## 4. Funnregister", "## 5. Arbeidspakker") + _avsnitt(
        arkiv, "## 4. Avsluttede funn", "## 5. "
    )
    return (
        _valider_kilder(regler, vedtak)
        + _valider_rader(regler)
        + _valider_forlop(regler, korpus, funntekst, vedtak, _bevist(maalmodell))
        + _valider_maalmodell(regler, korpus, maalmodell)
        + _valider_sporbarhet(regler, maalmodell, rot)
    )


def _bevist(maalmodell: dict) -> set[str]:
    return {r for forlop in maalmodell["forlop"] for r in forlop["rader"]}


def _valider_maalmodell(regler: dict, korpus: dict, maal: dict) -> list[str]:
    """Bevis-sakene for målmodellen: radene finnes, hver kontroll har en kilde, og
    forventningsgrunnlaget er det svakeste blant radene, som i hovedkorpuset."""
    feil = []
    rader = {r["id"]: r for r in regler["rader"] if "id" in r}
    kilder = {k["id"] for k in regler["kilder"]} | set(rader) | MAALMODELL_KILDER
    sett = {f["id"] for f in korpus["forlop"]}
    for forlop in maal["forlop"]:
        navn = forlop["id"]
        if navn in sett:
            feil.append(f"{navn}: står to ganger")
        sett.add(navn)
        if forlop["start"] is not None and forlop["start"] not in maal["prefikser"]:
            feil.append(f"{navn}: ukjent start {forlop['start']!r}")
        ukjente = [r for r in forlop["rader"] if r not in rader]
        if ukjente or not forlop["rader"]:
            feil.append(f"{navn}: ukjente eller manglende rader {ukjente}")
            continue
        statuser = [rader[r].get("tolkningsstatus") for r in forlop["rader"]]
        if all(s in STYRKE for s in statuser) and forlop.get("forventningsgrunnlag") != min(
            statuser, key=STYRKE.__getitem__
        ):
            feil.append(f"{navn}: forventningsgrunnlaget samsvarer ikke med radenes tolkningsstatus")
        handlinger = [s["handling"] for s in forlop["steg"]]
        handlinger += [k["prov"]["handling"] for k in forlop["kontroller"] if "prov" in k]
        feil += [f"{navn}: ukjent handling {h!r}" for h in handlinger if h not in MAALMODELL_HANDLINGER]
        for k in forlop["kontroller"]:
            if k["rolle"] not in ROLLER or not 0 <= k["etter"] <= len(forlop["steg"]):
                feil.append(f"{navn}: ugyldig kontroll {k}")
            if k["rolle"] == "kontroll" and "prov" not in k:
                feil.append(f"{navn}: en kontrollsak har `prov`")
            if not k.get("kilde"):
                feil.append(f"{navn}: kontrollen etter steg {k['etter']} mangler kilde")
            feil += [f"{navn}: ukjent kilde {q}" for q in k.get("kilde", []) if q not in kilder]
        if not any(k["rolle"] == "mal" for k in forlop["kontroller"]):
            feil.append(f"{navn}: mangler målkontroll")
    for prefiks in maal["prefikser"].values():
        feil += [f"prefiks: ukjent handling {h['handling']!r}" for h in prefiks if h["handling"] not in MAALMODELL_HANDLINGER]
    return feil


def _celle(tekst: str) -> str:
    return tekst.replace("|", "\\|").replace("\n", " ")


def _kilde(kilde: dict) -> str:
    if kilde["type"] == "vedtak":
        return f"[{kilde['id']}]({kilde['ref']})"
    if kilde["type"] == "arbeidsvalg":
        return f"[arbeidsvalg i #{kilde['issue']}](https://github.com/khjohns/endringsmeldinger/issues/{kilde['issue']})"
    return f"NS {kilde['punkt']}"


def tabell(regler: dict, korpus: dict, maalmodell: dict | None = None) -> str:
    maalmodell = maalmodell if maalmodell is not None else les_maalmodell()
    kilder = {k["id"]: k for k in regler["kilder"]}
    bevis, avvik = {}, {}
    for forlop in korpus["forlop"]:
        for rad in forlop["rader"]:
            if forlop.get("kjent_avvik"):
                avvik.setdefault(rad, set()).add(forlop["kjent_avvik"]["funn"])
    for forlop in maalmodell["forlop"]:
        for rad in forlop["rader"]:
            bevis.setdefault(rad, []).append(f"{forlop['id']} (målmodellen)")
    for inv in korpus["invarianter"]:
        for a in inv["kjente_avvik"]:
            for forlop in korpus["forlop"]:
                if forlop["id"] == a["forlop"]:
                    for rad in forlop["rader"]:
                        avvik.setdefault(rad, set()).add(a["funn"])
    hode = (
        "| ID | Tilfelle | Forventet | BHs standpunkt (B-13) | Rettslig virkning "
        "| Rettidighet | Tidsakse | Kilder | Tolkningsstatus | Bevis-saker | Kjent avvik |"
    )
    linjer = [hode, "|" + " --- |" * 11]
    for rad in regler["rader"]:
        celler = [
            rad["id"],
            _celle(rad["tilfelle"]),
            _celle(rad["forventet"]),
            _celle(rad["bh_standpunkt"]),
            _celle(rad["rettslig_virkning"]),
            _celle(rad["rettidighet"]),
            TIDSAKSER[rad["tidsakse"]],
            ", ".join(_kilde(kilder[k]) for k in rad["kilder"]),
            rad["tolkningsstatus"].replace("_", " "),
            ", ".join(bevis.get(rad["id"], [])) or (f"utsatt ({rad['utsatt']})" if "utsatt" in rad else "—"),
            ", ".join(sorted(avvik.get(rad["id"], []))) or "—",
        ]
        linjer.append("| " + " | ".join(celler) + " |")
    return "\n".join(linjer)


def sporbarhet(regler: dict) -> str:
    """Regelkodene med radene de viser til, og funksjonene per rad."""
    rader_for: dict[str, list[str]] = {}
    for rad in regler["rader"]:
        for kode in rad.get("regelkoder", []):
            rader_for.setdefault(kode, []).append(rad["id"])
    uten_rad = regler.get("koder_uten_rad", {})
    linjer = ["| Regelkode | Rader | Uten rad fordi |", "| --- | --- | --- |"]
    for kode in sorted(rader_for.keys() | uten_rad.keys()):
        linjer.append(f"| `{kode}` | {', '.join(rader_for.get(kode, [])) or '—'} | {_celle(uten_rad.get(kode, '—'))} |")
    linjer += ["", "| Rad | Gjennomføres av |", "| --- | --- |"]
    for rad in regler["rader"]:
        if "funksjoner" in rad:
            lenker = [f"[`{f.partition('#')[2]}`](../../{f.partition('#')[0]})" for f in rad["funksjoner"]]
            linjer.append(f"| {rad['id']} | {', '.join(lenker)} |")
    return "\n".join(linjer)


def _erstatt(tekst: str, start: str, slutt: str, innhold: str) -> str:
    i = tekst.index(start) + len(start)
    return tekst[:i] + "\n" + innhold + "\n" + tekst[tekst.index(slutt) :]


def med_tabell(readme: str, regler: dict, korpus: dict) -> str:
    readme = _erstatt(readme, START, SLUTT, tabell(regler, korpus))
    return _erstatt(readme, SPOR_START, SPOR_SLUTT, sporbarhet(regler))


def main() -> int:
    regler, korpus = les()
    feil = valider(regler, korpus)
    for linje in feil:
        print(f"feil: {linje}", file=sys.stderr)
    if feil:
        return 1
    readme = README.read_text(encoding="utf-8")
    ny = med_tabell(readme, regler, korpus)
    if "--skriv" in sys.argv[1:]:
        README.write_text(ny, encoding="utf-8")
    elif ny != readme:
        print("feil: tabellen i README.md er utdatert; kjør med --skriv", file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    sys.exit(main())
