"""Vedtaksregisteret, docs/vedtaksregister/vedtak.toml, og vedtaksfila docs/plans/vedtak.md.

Registeret er kilden vedtaksfila lages av (#413). Vedtaksfila er autoritativ for
vedtakene; til #1020 var den avsnitt 3.1 i hovedplanen. Fordelingen står i
docs/vedtaksregister/README.md.

    python3 docs/verktoy/vedtaksregister.py            # kontroller registeret og skriv vedtaksfila
    python3 docs/verktoy/vedtaksregister.py --sjekk    # bare kontroller, skriv ingenting
    python3 docs/verktoy/vedtaksregister.py --forhold  # list forholdene i de importerte postene (#423)
    python3 docs/verktoy/vedtaksregister.py --gjeldende HF-U4   # regelen som gjelder nå (#2727)
    python3 docs/verktoy/vedtaksregister.py --maaling           # størrelsen på svarene for ID-ene i koden
    python3 docs/verktoy/vedtaksregister.py --vis KA-U1 MM-U34  # radene ordrett
    python3 docs/verktoy/vedtaksregister.py --kjede KA-U1       # forholdene, til vedtakene som gjelder nå

Innholdet i vedtaksfila er 3.1 slik den sto i hovedplanen, «3.1» i navnene her. Bare
lenkene til ankre i hovedplanen er skrevet om, så de går til planen. Kontrollene mot
main leser 3.1 i den formen den hadde i planen (logisk()), så omskrivingen ikke
gjelder som endring.

Det er to former for poster. En importert post har cellene fra 3.1 ordrett:
`vedtak`, `vedtatt` og `folge`, og eventuelt `anker`. En ny post har `id`, `dato`,
`hvem`, `kilde`, `sporsmal`, alternativene, `valgt`, `svar` og eventuelt `forhold`,
`folge` og `sitat`; raden lages av dem. Kontrollene av kodenavn og sitater gjelder
de nye postene. Begge former har `klasse`, og eventuelt `designdel`, `beslutningsdel`,
`bindende_i` og `flyttet_til` (#1534); vedtaksfila viser dem i en egen kolonne.

En importert post kan også ha `forhold`: de forholdene Følge sier uttrykkelig (#423).
De står allerede i teksten, så verktøyet skriver dem ikke; kontrollen holder dem lik
teksten. `--forhold` lister forholdene som står bare én vei, og formuleringene som
ikke leses.
"""

import argparse
import collections
import datetime
import functools
import hashlib
import os
import pathlib
import re
import subprocess
import sys

import tomllib

ROT = pathlib.Path(__file__).resolve().parents[2]
REGISTER = ROT / "docs" / "vedtaksregister" / "vedtak.toml"
HOVEDPLAN = ROT / "docs" / "plans" / "2026-09-16-godkjenning-og-varig-levering.md"
HOVEDPLAN_I_GIT = "docs/plans/2026-09-16-godkjenning-og-varig-levering.md"
VEDTAKSFIL = ROT / "docs" / "plans" / "vedtak.md"
VEDTAKSFIL_I_GIT = "docs/plans/vedtak.md"
ARKIV = ROT / "docs" / "plans" / "arkiv.md"
ARKIV_I_GIT = "docs/plans/arkiv.md"
VEDTAKSHODE = f"""\
# Vedtatte premisser og beslutninger

<!-- Generert av docs/verktoy/vedtaksregister.py fra docs/vedtaksregister/vedtak.toml. Rett ikke for hånd. -->

**Denne fila er autoritativ for vedtakene.** Et vedtak er det som står her på `main`.
Før #1020 sto vedtakene i avsnitt 3.1 i
[hovedplanen]({HOVEDPLAN.name}#31-vedtatte-premisser-og-beslutninger), og en henvisning
til «3.1» gjelder denne fila. Fila lages av
[vedtaksregisteret](../vedtaksregister/README.md) og rettes bare der. Resten av
beslutningsregisteret, føringene og de åpne beslutningene, står i hovedplanen.

Byggestatusen i Følge er ført for hånd og kan være foreldet. Den gjeldende lages av
koden og issuene med `python3 docs/verktoy/byggestatus.py` (#1021).
"""

OVERSKRIFT = "### 3.1 Vedtatte premisser og beslutninger\n"
NESTE = "### 3.2 "
TABELLHODE = "| Beslutning | Vedtatt | Følge |\n| --- | --- | --- |\n"
# Vedtaksfila har klassen i en egen kolonne. 3.1 i den logiske formen har den ikke, så
# kontrollene mot main leser radene slik de sto før klassene (#1534).
TABELLHODE_MED_KLASSE = (
    "| Beslutning | Klasse | Vedtatt | Følge |\n| --- | --- | --- | --- |\n"
)
BRUKERFORLOP = "../domenetabell/brukerforlop/"

# NS 8407-teksten er opphavsrettsbeskyttet og ligger i det private repoet
# khjohns/kontrakt, ikke i dette repoet eller historikken (#424). Sjekksummen
# låser versjonen, så et resultat kan gjentas fra commiten her.
NS_8407_MILJO = "NS8407_TEKST"
NS_8407_KLONE = ROT.parent / "kontrakt" / "NS_8407.md"
NS_8407_SHA256 = "bf9c5876707d03d2f799454561227ce88a09b6e2872e0a4ef736cfd0e51214c6"
NS_8407_HJELP = (
    "Klon khjohns/kontrakt ved siden av repoet, "
    f"eller sett {NS_8407_MILJO} til fila."
)

# Forholdene Følge i de importerte postene kan si uttrykkelig (#423), med den passive formen.
FORHOLD_I_FOLGE = {
    "presiserer": "Presisert",
    "utvider": "Utvidet",
    "snevrer inn": "Snevret inn",
    "endrer": "Endret",
    "opphever": "Opphevet",
}
# «samler» og «bygger på» kom med klassene (svar 4 og 5 04.11 i #1534). Et samlevedtak
# samler et vedtak uten å oppheve det, så en henvisning til det gamle gjelder samlevedtaket.
# «bygger på» er et vedtak som forutsetter et annet uten å presisere, utvide eller endre det.
FORHOLD = FORHOLD_I_FOLGE | {"samler": "Samlet", "bygger på": "Lagt til grunn"}
# Forholdene som kan føres i en ny post etter merge: de sier hvordan vedtaket står til et
# senere eller eldre vedtak, ikke noe nytt om innholdet (svar 14 i PR #1537).
FORHOLD_ETTER_MERGE = {"opphever", "samler", "bygger på"}

# Klassen og delene (svar 1 og 2 04.11 i #1534, svar 20 i PR #1537). Testen som avgjør
# klassen, står i vedtaksskillen, «Hva et vedtak er».
KLASSER = ("vedtak", "beslutning", "design")
KLASSEFELT = {"klasse", "designdel", "beslutningsdel", "bindende_i", "flyttet_til"}
# En del kan bare stå i en klasse som er høyere i testen enn delen.
DEL_I_KLASSE = {"designdel": {"vedtak", "beslutning"}, "beslutningsdel": {"vedtak"}}
# Den bindende setningen i en design- eller beslutningspost står i et annet vedtak
# (arbeidsvalget for kontroll 2 04.11 i #1534). En vedtakspost har den selv.
BINDENDE_I_KLASSE = {"beslutning", "design"}
# Punktet i bestillingen for et brukerforløp, med bokstaven når forløpet har en, som BF-02A
# (reviewet av PR #1542), eller ankeret med vedtakets ID i systemfila (arbeidsvalg 04.11 fra
# økta som følger #1534). Lenkekontrollen feiler når ankeret ikke finnes.
SYSTEMFIL = ".interface-design/system.md"
FLYTTET_TIL = re.compile(rf"BF-\d{{2}}[A-Z]?\.md#u-\d+|{re.escape(SYSTEMFIL)}#[a-z]{{2,3}}-u\d+")
IMPORTERT = {"anker", "vedtak", "vedtatt", "folge", "forhold"} | KLASSEFELT
NY = {
    "id",
    "dato",
    "hvem",
    "kilde",
    "sporsmal",
    "alternativ",
    "valgt",
    "svar",
    "forhold",
    "folge",
    "sitat",
} | KLASSEFELT
NY_PAAKREVD = {"id", "dato", "hvem", "kilde", "sporsmal", "alternativ", "valgt", "svar"}
SITATKILDER = ("ns8407", "hovedplanen")
# Filer som er omdøpt eller slettet. Et sitat fra dem står slik det ble skrevet.
HISTORISKE_FILER = ("AGENTS.md",)  # nå CLAUDE.md (#1765)
ID = re.compile(r"[A-ZÆØÅ]+(-[A-Z0-9]+)+")
VEDTAKS_ID = re.compile(r"[A-ZÆØÅ]+-U\d+")
ANKER = re.compile(r'<a id="([^"]+)"></a>')
KODENAVN = (
    (re.compile(r"`"), "backtick"),
    (re.compile(r"\b[a-zæøå][a-zæøå0-9]*_[a-zæøå0-9_]+\b"), "snake_case"),
    (re.compile(r"\b[a-zæøå]+[A-ZÆØÅ][A-Za-zÆØÅæøå0-9]*\b"), "camelCase"),
    (re.compile(r"\b[A-ZÆØÅ][A-ZÆØÅ0-9]*_[A-ZÆØÅ0-9_]+\b"), "STORE_BOKSTAVER"),
    (re.compile(r"\b\w+\(\)"), "funksjonskall"),
    (re.compile(r"\w\.(py|ts|toml|json|sql|svelte)\b"), "filnavn"),
)


# --------------------------------------------------------------------------
# Lesing av 3.1
# --------------------------------------------------------------------------


def avsnitt(plan: str) -> tuple[int, int]:
    """Start og slutt for innholdet i 3.1, uten overskriften."""
    start = plan.index(OVERSKRIFT) + len(OVERSKRIFT)
    return start, plan.index(NESTE, start)


def les_rad(linje: str) -> dict:
    if not (linje.startswith("| ") and linje.endswith(" |")):
        raise ValueError(f"ikke en tabellrad: {linje[:80]}")
    celler = linje[2:-2].split(" | ")
    if len(celler) != 3:
        raise ValueError(f"raden har {len(celler)} celler: {linje[:80]}")
    vedtak, vedtatt, folge = celler
    post = {}
    treff = ANKER.match(vedtak)
    if treff:
        post["anker"] = treff.group(1)
        vedtak = vedtak[treff.end() :]
    return post | {"vedtak": vedtak, "vedtatt": vedtatt, "folge": folge}


def les_avsnitt(tekst: str) -> dict:
    """Innholdet i 3.1 som register med importerte poster. Kaster ValueError ved ukjent form."""
    deler = re.split(r"^#### ", tekst, flags=re.MULTILINE)
    register = {"format": 1, "innledning": deler[0], "gruppe": []}
    for del_ in deler[1:]:
        tittel, _, kropp = del_.partition("\n")
        if not kropp.startswith("\n" + TABELLHODE):
            raise ValueError(f"gruppen «{tittel}» begynner ikke med tabellen")
        linjer = kropp[1 + len(TABELLHODE) :].split("\n")
        rader = []
        while linjer and linjer[0].startswith("|"):
            rader.append(les_rad(linjer.pop(0)))
        rest = "\n".join(linjer)
        if not rest.startswith("\n"):
            raise ValueError(f"gruppen «{tittel}» har ikke en tom linje etter tabellen")
        gruppe = {"tittel": tittel}
        if rest[1:]:
            gruppe["etter"] = rest[1:]
        gruppe["vedtak"] = rader
        register["gruppe"].append(gruppe)
    return register


# --------------------------------------------------------------------------
# Registeret
# --------------------------------------------------------------------------


def les(sti: pathlib.Path = REGISTER) -> dict:
    with sti.open("rb") as f:
        return tomllib.load(f)


def poster(register: dict) -> list[dict]:
    return [p for g in register["gruppe"] for p in g["vedtak"]]


def _nye(register: dict | None) -> list[dict]:
    return [p for p in poster(register or {"gruppe": []}) if er_ny(p)]


def _skrevne_forhold(post: dict) -> list[dict]:
    """Forholdene verktøyet skriver. I en importert post står de fem eldre allerede i Følge
    (#423); «samler» og «bygger på» skrives som i en ny post."""
    if er_ny(post):
        return post.get("forhold", [])
    return [f for f in post.get("forhold", []) if f["art"] not in FORHOLD_I_FOLGE]


def er_ny(post: dict) -> bool:
    return "vedtatt" not in post


def linje(tekst: str) -> str:
    """Teksten i registeret er brutt over flere linjer; i tabellen er den én."""
    return tekst.replace("\n", " ")


def anker(post: dict) -> str | None:
    return post["id"].lower() if er_ny(post) else post.get("anker")


def etikett(post: dict) -> str:
    """Det en lenke til vedtaket viser: teksten foran det første kolonet, som «KA-U1» eller «B-03, dokumentet»."""
    return post["id"] if er_ny(post) else linje(post["vedtak"]).split(": ", 1)[0]


def _dato(dato: datetime.date) -> str:
    return dato.strftime("%d.%m")


def _lenke(post: dict) -> str:
    return f"[{etikett(post)}](#{anker(post)})"


def _valgt(post: dict) -> dict:
    return next(a for a in post["alternativ"] if a["navn"] == post["valgt"])


def vedtakscelle(post: dict) -> str:
    if not er_ny(post):
        tekst = linje(post["vedtak"])
        return f'<a id="{post["anker"]}"></a>{tekst}' if "anker" in post else tekst
    tekst = f'<a id="{anker(post)}"></a>{post["id"]}: {linje(_valgt(post)["tekst"])}'
    forkastet = [
        f"«{linje(a['tekst'])}»" for a in post["alternativ"] if a.get("forkastet")
    ]
    if forkastet:
        tekst += " Forkastet: " + "; ".join(forkastet)
    return tekst


def vedtattcelle(post: dict) -> str:
    if not er_ny(post):
        return post["vedtatt"]
    return f"{_dato(post['dato'])}, {post['hvem']} ({', '.join(post['kilde'])})"


class Indeks(tuple):
    """(alle, senere) fra indeks(), med `opphevet`: postene som opphever hvert vedtak, med
    datoen når den finnes, og `fra_importerte`: de importerte postene med et forhold som Følge
    sier selv, unntatt «opphever», begge etter ankeret til vedtaket."""

    opphevet: dict
    fra_importerte: dict


def indeks(register: dict) -> Indeks:
    """Vedtakene etter anker, og forholdene verktøyet skriver etter ankeret de viser til. En
    importert post har ingen dato."""
    alle = {anker(p): p for p in poster(register) if anker(p)}
    senere = {}
    opphevet = {}
    fra_importerte = {}
    for p in poster(register):
        for f in p.get("forhold", []):
            if not er_ny(p) and f["art"] in FORHOLD_I_FOLGE and f["art"] != "opphever":
                kilder = fra_importerte.setdefault(f["vedtak"], [])
                if not any(q is p for q in kilder):
                    kilder.append(p)
        for f in _skrevne_forhold(p):
            senere.setdefault(f["vedtak"], []).append(
                (p.get("dato"), f["art"], anker(p) or etikett(p), p)
            )
        for f in p.get("forhold", []):
            if f["art"] == "opphever":
                opphevet.setdefault(f["vedtak"], []).append((p.get("dato"), p))
    ix = Indeks((alle, senere))
    ix.opphevet = opphevet
    ix.fra_importerte = fra_importerte
    return ix


def _dato_eller_tidlig(dato: datetime.date | None) -> datetime.date:
    return dato or datetime.date.min


def _av(dato: datetime.date | None, p: dict) -> str:
    return f"{_dato(dato)} av {_lenke(p)}" if dato else f"av {_lenke(p)}"


def opphevet_av(a: str, ix: Indeks) -> str | None:
    """«opphevet 30.10 av [OV-U69](#ov-u69)» for et vedtak som er opphevet, ellers None."""
    av = sorted(ix.opphevet.get(a, []), key=lambda t: (_dato_eller_tidlig(t[0]), anker(t[1])))
    return "opphevet " + _liste_med_og([_av(d, p) for d, p in av]) if av else None


def folgecelle(post: dict, register: dict, ix: Indeks | None = None) -> str:
    """Forholdene verktøyet skriver, så `folge`. Et forhold fra et vedtak som er opphevet, er
    merket med opphevelsen (M2 A 04.11 i #1534): i passiv form i parentes, og for et forhold
    som Følge i en importert post sier selv, som en egen setning."""
    ix = ix if isinstance(ix, Indeks) else indeks(register)
    alle, senere = ix
    deler = [
        f"{f['art'].capitalize()} {_lenke(alle[f['vedtak']])}."
        for f in _skrevne_forhold(post)
    ]
    for dato, art, _, p in sorted(
        senere.get(anker(post), []),
        key=lambda t: (_dato_eller_tidlig(t[0]), t[1], t[2]),
    ):
        merke = opphevet_av(anker(p), ix) if art != "opphever" else None
        deler.append(
            f"{FORHOLD[art]} {_av(dato, p)}" + (f" ({merke})." if merke else ".")
        )
    deler += [
        f"{_lenke(p)} er {merke}."
        for p in (ix.fra_importerte.get(anker(post), []) if anker(post) else [])
        if (merke := opphevet_av(anker(p), ix))
    ]
    if post.get("folge"):
        deler.append(linje(post["folge"]))
    return " ".join(deler)


def _liste_med_og(deler: list[str]) -> str:
    return " og ".join(deler) if len(deler) < 3 else ", ".join(deler[:-1]) + " og " + deler[-1]


def klassecelle(post: dict, ix: tuple[dict, dict]) -> str:
    """Klassen, delene posten har, vedtakene der den bindende setningen står, og punktet i
    brukerforløpet posten er flyttet til."""
    alle = ix[0]
    deler = [d for d in ("designdel", "beslutningsdel") if d in post]
    tekst = post["klasse"] + (f" med {_liste_med_og(deler)}" if deler else "")
    if post.get("bindende_i"):
        lenker = [_lenke(alle[a]) for a in post["bindende_i"]]
        tekst += f". Bindende i {_liste_med_og(lenker)}"
    if post.get("flyttet_til"):
        fil, punkt = post["flyttet_til"].split("#")
        if fil == SYSTEMFIL:
            tekst += f". Flyttet til [system.md {punkt.upper()}](../../{fil}#{punkt})"
        else:
            tekst += f". Flyttet til [{fil.removesuffix('.md')} {punkt.upper()}]({BRUKERFORLOP}{fil}#{punkt})"
    return tekst


def rad(
    post: dict, register: dict, ix: tuple[dict, dict] | None = None, klasse: bool = False
) -> str:
    ix = ix if isinstance(ix, Indeks) else indeks(register)
    celler = [vedtakscelle(post), vedtattcelle(post), folgecelle(post, register, ix)]
    if klasse:
        celler.insert(1, klassecelle(post, ix))
    return "| " + " | ".join(celler) + " |"


def markdown(register: dict, klasse: bool = False) -> str:
    """Innholdet i 3.1, fra linjen etter overskriften til «### 3.2». Med `klasse` har
    tabellene klassekolonnen, som i vedtaksfila."""
    ix = indeks(register)
    tekst = register["innledning"]
    hode = TABELLHODE_MED_KLASSE if klasse else TABELLHODE
    for g in register["gruppe"]:
        tekst += f"#### {g['tittel']}\n\n{hode}"
        tekst += "".join(rad(p, register, ix, klasse) + "\n" for p in g["vedtak"])
        tekst += "\n" + g.get("etter", "")
    return tekst


def logisk(register: dict) -> str:
    """3.1 slik den sto i hovedplanen, med overskriften og grensen mot 3.2. Lenkene er ikke
    skrevet om. Kontrollene mot main leser denne formen."""
    return OVERSKRIFT + markdown(register) + NESTE + "\n"


# En lenke i 3.1 til et anker i hovedplanen: bare ankeret, eller filnavnet til planen
# relativt til docs/plans/ eller fra roten av repoet.
LENKE_TIL_PLANANKER = re.compile(
    rf"(\]\(\s*<?)(?:(?:\./|/docs/plans/)?{re.escape(HOVEDPLAN.name)})?#([^)\s>]+)"
)


def vedtaksfil(register: dict) -> str:
    """Vedtaksfila: hodet og 3.1. En lenke til et anker i 3.1 går til ankeret i fila, og en
    lenke til et annet anker i hovedplanen går dit."""
    tekst = markdown(register, klasse=True)
    return VEDTAKSHODE + lenker_i_vedtaksfila(tekst, set(ankre_i(tekst)))


def lenker_i_vedtaksfila(tekst: str, ankre: set[str]) -> str:
    """En lenke til et anker i `ankre` går til ankeret i vedtaksfila, og en lenke til et annet
    anker i hovedplanen går dit."""

    def til_planen(m: re.Match) -> str:
        fragment = m.group(2)
        if fragment in ankre:
            return f"{m.group(1)}#{fragment}"
        return f"{m.group(1)}{HOVEDPLAN.name}#{fragment}"

    return LENKE_TIL_PLANANKER.sub(til_planen, tekst)


# --------------------------------------------------------------------------
# Forholdene Følge i en importert post sier uttrykkelig (#423)
# --------------------------------------------------------------------------

PASSIV = {navn.lower(): art for art, navn in FORHOLD_I_FOLGE.items()}
_LENKE = r"\[[^\]]+\]\(#[^)]+\)"
LENKE = re.compile(_LENKE)
_LISTE = rf"{_LENKE}(?:, {_LENKE})*(?: og {_LENKE})?"
_DATO = r"(?: \d{2}\.\d{2}| \d{4}-\d{2}-\d{2})?"


def _verb(former, stor: bool = False) -> str:
    """Ett verb, eller flere med «og»: «Presiserer og utvider». Det første kan ha stor forbokstav."""
    alle = "|".join(former)
    foerste = "|".join(f.capitalize() for f in former) if stor else alle
    return rf"(?:{foerste})(?: og (?:{alle}))*(?!\w)"


AKTIV_FOERST = re.compile(rf"({_verb(FORHOLD_I_FOLGE, True)})(?: også)? ({_LISTE})?")
AKTIV_SENERE = re.compile(rf",? og ({_verb(FORHOLD_I_FOLGE)})(?: også)? ({_LISTE})")
PASSIV_FOERST = re.compile(rf"({_verb(PASSIV, True)}){_DATO}(?: av ({_LISTE}))?")
PASSIV_SENERE = re.compile(rf",? og (?:({_verb(PASSIV)}){_DATO} )?av ({_LISTE})")
VERBFORMER = re.compile(
    r"(?i)\b(?:presiser(?:er|t|te|es)|utvid(?:er|et|es|a)|snevr(?:er|et|es) inn"
    r"|endr(?:er|et|es|a)|opphev(?:er|et|es))\b"
)
HENVISNING = re.compile(r"\b[A-ZÆØÅ]+\d*(?:-[A-Z]*\d+)+\b")


def _ledd(tekst: str) -> list[str]:
    """Setningene og leddene, delt ved punktum, kolon og semikolon utenfor (), [] og «»."""
    deler, start, dybde = [], 0, 0
    for i, tegn in enumerate(tekst):
        if tegn in "([«":
            dybde += 1
        elif tegn in ")]»":
            dybde = max(0, dybde - 1)
        elif dybde == 0 and tegn in ".:;" and tekst[i + 1 : i + 2] in (" ", "*", ""):
            deler.append(tekst[start : i + 1])
            start = i + 1
    deler.append(tekst[start:])
    return [d.strip(" *") for d in deler if d.strip(" *")]


def _arter(verb: str, retning: str) -> list[str]:
    return [v if retning == "aktiv" else PASSIV[v] for v in verb.lower().split(" og ")]


def les_forhold(folge: str) -> tuple[list[tuple[str, str, str]], list[str]]:
    """Forholdene Følge sier uttrykkelig, som (retning, art, anker), og leddene den ikke kan lese.

    Et ledd leses bare når det begynner med verbet: «Presiserer [KA-U12](#ka-u12)» (aktiv) eller
    «Presisert 10.10 av [KA-U17](#ka-u17)» (passiv). Da er subjektet vedtaket selv. Senere i
    leddet leses «og presiserer [X](#x)», og i et passivt ledd «og utvidet av [X](#x)» og
    «og av [X](#x)». Lenkene etter verbet er en liste: «[A](#a), [B](#b) og [C](#c)». Annen
    tekst tolkes ikke. Et ledd med en form av verbene og en henvisning som ikke er lest, som
    «er presisert 09.10 av [KA-U12](#ka-u12)» eller «Presiserer KA-U8», er ulest.
    """
    funn, uleste = [], []
    for ledd in _ledd(linje(folge)):
        lest = []
        for retning, foerst, senere in (
            ("aktiv", AKTIV_FOERST, AKTIV_SENERE),
            ("passiv", PASSIV_FOERST, PASSIV_SENERE),
        ):
            start = foerst.match(ledd)
            if not start:
                continue
            arter = _arter(start.group(1), retning)
            for m in [start] + list(senere.finditer(ledd, start.end())):
                if m.group(1):
                    arter = _arter(m.group(1), retning)
                if m.group(2):
                    lest.append(m.span(2))
                    funn += [
                        (retning, art, a)
                        for a in re.findall(r"\]\(#([^)]+)\)", m.group(2))
                        for art in arter
                    ]
            break
        if not VERBFORMER.search(ledd):
            continue
        rest = ledd
        for fra, til in lest:
            rest = rest[:fra] + " " * (til - fra) + rest[til:]
        if LENKE.search(rest) or HENVISNING.search(
            re.sub(r"\[[^\]]*\]\([^)]*\)", " ", rest)
        ):
            uleste.append(ledd)
    return funn, uleste


def uttrykkelige_forhold(register: dict) -> tuple[dict, list[str], list[str]]:
    """Forholdene Følge i de importerte postene sier uttrykkelig, det som ikke kan føres, og
    feilene.

    Nøkkelen er (posten som presiserer, utvider, …, arten, ankeret til vedtaket den gjelder),
    og verdien hvor forholdet står: {"aktiv"} hos posten selv, {"passiv"} hos vedtaket den
    gjelder, eller begge. Et forhold føres hos posten i aktiv form, som i en ny post. Det som
    ikke kan føres, er et ledd som ikke leses, og en passiv form i en rad uten anker; det
    listes for oppdragsgiver. En lenke som ikke er til et vedtak, til vedtaket selv eller,
    i passiv form, til en ny post, er en feil.
    """
    ps = poster(register)
    alle = {anker(p): i for i, p in enumerate(ps) if anker(p)}
    forhold, avvik, feil = {}, [], []
    for i, p, navn in _importerte(ps):
        funn, uleste = les_forhold(p["folge"])
        avvik += [f"{navn}: ikke entydig: «{ledd}»" for ledd in uleste]
        for retning, art, a in funn:
            if a not in alle:
                feil.append(f"{navn}: «{art}» viser til #{a}, som ikke er et vedtak")
                continue
            if a == anker(p):
                feil.append(f"{navn}: forholdet viser til vedtaket selv")
                continue
            if retning == "aktiv":
                noekkel = (i, art, a)
            elif er_ny(ps[alle[a]]):
                feil.append(
                    f"{navn}: «{FORHOLD_I_FOLGE[art]} av #{a}» står i teksten, men #{a} er en ny post"
                )
                continue
            elif not anker(p):
                avvik.append(
                    f"{navn}: «{FORHOLD_I_FOLGE[art]} av #{a}» står i en rad uten anker og kan ikke føres"
                )
                continue
            else:
                noekkel = (alle[a], art, anker(p))
            forhold.setdefault(noekkel, set()).add(retning)
    return forhold, avvik, feil


def _importerte(ps: list[dict]):
    """De importerte postene, med indeksen i `ps` og navnet i meldingene."""
    return [(i, p, anker(p) or etikett(p)) for i, p in enumerate(ps) if not er_ny(p)]


def _en_vei(ps: list[dict], funnet: dict) -> set[tuple[str, str, str, str]]:
    """Forholdene som står bare én vei, i formen til EN_VEI."""
    return {
        (anker(ps[i]) or etikett(ps[i]), art, a, *staar)
        for (i, art, a), staar in funnet.items()
        if len(staar) == 1
    }


def _en_vei_tekst(post: str, art: str, vedtak: str, staar: str) -> str:
    return (
        f"{post} {art} #{vedtak}: står bare hos {post if staar == 'aktiv' else vedtak}"
    )


def forholdfeil(register: dict) -> list[str]:
    """Forholdene i de importerte postene er de Følge sier uttrykkelig, og de står begge veier,
    unntatt dem i EN_VEI. Forutsetter et gyldig register."""
    ps = poster(register)
    funnet, _, feil = uttrykkelige_forhold(register)
    per_post = collections.defaultdict(collections.Counter)
    for i, art, a in funnet:
        per_post[i][art, a] += 1
    for i, p, navn in _importerte(ps):
        foert = collections.Counter(
            (f["art"], f["vedtak"])
            for f in p.get("forhold", [])
            if f["art"] in FORHOLD_I_FOLGE
        )
        # Et forhold som er fjernet etter merge, kan fortsatt stå med ord i Følge.
        lest = collections.Counter(
            {
                (art, a): n
                for (art, a), n in per_post[i].items()
                if (anker(p), art, a) not in FORHOLD_FJERNET_ETTER_MERGE
            }
        )
        feil += [
            f"{navn}: forholdet «{art} #{a}» står i registeret, men ikke uttrykkelig i Følge"
            for art, a in foert - lest
        ]
        feil += [
            f"{navn}: Følge sier «{art} #{a}», men forholdet står ikke i registeret"
            for art, a in lest - foert
        ]
    en_vei = _en_vei(ps, funnet)
    feil += [_en_vei_tekst(*v) for v in sorted(en_vei - EN_VEI)]
    feil += [
        f"{v[0]} {v[1]} #{v[2]}: står i EN_VEI, men ikke bare én vei i Følge"
        for v in sorted(EN_VEI - en_vei)
    ]
    return feil


# Forholdene som står bare én vei i Følge, som (posten, arten, vedtaket den gjelder, der
# forholdet står). Lagt fram for oppdragsgiver i PR-en for #423; listen rettes ikke i
# stillhet.
EN_VEI = frozenset(
    {
        ("b-19", "endrer", "b-18", "passiv"),
        ("eo-u1", "presiserer", "gr-u3", "passiv"),
        ("eo-u5", "presiserer", "eo-u2", "passiv"),
        # Ført 04.11 i steg 3b i #1534: raden 23.09 fikk ankeret, og Følge der sier forholdet (M2 A).
        ("eo-u6", "endrer", "ubegrenset-fullmakt", "passiv"),
        # Ført 27.11 for FO-U10 i #1534: raden 18.09 fikk ankeret, og Følge der sier forholdet.
        ("fo-u6", "endrer", "forsering-utenfor-godkjenning", "passiv"),
        # Ført 27.11 for VS-U97 i #1534: raden 24.09 fikk ankeret, og Følge der sier forholdene.
        ("vs-u10", "presiserer", "passivitet-uten-konklusjon", "passiv"),
        ("vs-u2", "utvider", "passivitet-uten-konklusjon", "passiv"),
        # Ført 05.11 for KA-U52 i #1534: de to radene 05.10 fikk ankrene, og Følge der sier forholdene.
        ("ka-u1", "presiserer", "oppdatert-krav", "passiv"),
        ("ka-u2", "presiserer", "ny-kravversjon", "passiv"),
        ("ka-u7", "endrer", "ny-kravversjon", "passiv"),
        ("ka-u7", "endrer", "oppdatert-krav", "passiv"),
        ("gr-u10", "presiserer", "gr-u2", "passiv"),
        ("gr-u10", "presiserer", "gr-u7", "passiv"),
        ("gr-u13", "endrer", "gr-u10", "passiv"),
        ("gr-u13", "endrer", "gr-u12", "passiv"),
        # Ført 26.11 for GR-U41 i #1534: raden 05.10 fikk ankeret, og Følge der sier forholdet.
        ("gr-u3", "presiserer", "frafalt-status", "passiv"),
        ("gr-u7", "presiserer", "ka-u5", "passiv"),
        ("ka-u10", "presiserer", "mm-u3", "passiv"),
        ("ka-u11", "presiserer", "gr-u9", "passiv"),
        ("ka-u12", "presiserer", "eo-u5", "passiv"),
        ("ka-u12", "presiserer", "ka-u11", "passiv"),
        ("ka-u13", "snevrer inn", "ka-u7", "passiv"),
        ("ka-u14", "presiserer", "ka-u13", "passiv"),
        ("ka-u15", "presiserer", "gr-u7", "passiv"),
        ("ka-u15", "presiserer", "ka-u12", "passiv"),
        ("ka-u25", "presiserer", "ka-u22", "passiv"),
        ("ka-u26", "presiserer", "ka-u11", "passiv"),
        ("ka-u29", "presiserer", "ka-u11", "passiv"),
        ("ka-u29", "utvider", "mm-u7", "passiv"),
        ("lv-u4", "presiserer", "ka-u22", "passiv"),
        ("mm-u11", "presiserer", "mm-u9", "passiv"),
        ("mm-u12", "presiserer", "mm-u9", "passiv"),
        ("mm-u13", "presiserer", "mm-u11", "passiv"),
        ("mm-u18", "presiserer", "hf-u1", "aktiv"),
        ("mm-u7", "presiserer", "mm-u1", "passiv"),
        ("mm-u8", "presiserer", "mm-u1", "passiv"),
        ("mm-u9", "opphever", "mm-u4", "passiv"),
        ("mm-u9", "opphever", "mm-u5", "passiv"),
        ("mm-u9", "opphever", "mm-u6", "passiv"),
        # Ført 12.11 for KA-U78 i #1745: raden 05.10 fikk ankeret, og Følge der sier forholdet.
        ("vs-u13", "utvider", "b-13-frist-uten-fremdriftshindring", "passiv"),
    }
)


TEKST = (str, "tekst")
TYPER_NY = {
    "id": TEKST,
    "hvem": TEKST,
    "sporsmal": TEKST,
    "valgt": TEKST,
    "svar": TEKST,
    "folge": TEKST,
    "kilde": (list, 'en liste med issue eller PR, som ["#413"]'),
    "alternativ": (list, "en liste med tabeller"),
    "forhold": (list, "en liste med tabeller"),
    "sitat": (list, "en liste med tabeller"),
    "klasse": TEKST,
    "designdel": TEKST,
    "beslutningsdel": TEKST,
    "bindende_i": (list, 'en liste med ankre, som ["vs-u3"]'),
    "flyttet_til": TEKST,
}
DELER = {
    "alternativ": (
        {"navn": TEKST, "tekst": TEKST},
        {"forkastet": (bool, "true eller false"), "anbefalt": (bool, "true eller false")},
    ),
    "forhold": ({"art": TEKST, "vedtak": TEKST}, {}),
    "sitat": ({"kilde": TEKST, "tekst": TEKST}, {"utdrag": (bool, "true eller false")}),
}
IMPORTERT_PAAKREVD = {"vedtak", "vedtatt", "folge"}
TYPER_IMPORTERT = dict.fromkeys(IMPORTERT, TEKST) | {
    f: TYPER_NY[f] for f in ("forhold", *KLASSEFELT)
}
DELER_IMPORTERT = {"forhold": DELER["forhold"]}


def _typefeil(navn: str, o: dict, typer: dict) -> list[str]:
    return [
        f"{navn}: {f} skal være {forklaring}"
        for f, (type_, forklaring) in typer.items()
        if f in o and not isinstance(o[f], type_)
    ]


def _klassefeil(p: dict, navn: str) -> list[str]:
    """Klassen er påkrevd i hver post (kontroll 1 04.11 i #1534), og delene og det andre hjemmet
    passer til klassen."""
    if "klasse" not in p:
        return [f"{navn}: mangler klasse; bruk {', '.join(KLASSER)} (testen i vedtaksskillen)"]
    klasse = p["klasse"]
    if klasse not in KLASSER:
        return [f"{navn}: ukjent klasse «{klasse}»; bruk {', '.join(KLASSER)}"]
    feil = [
        f"{navn}: en post med klassen {klasse} har ingen {del_}; hele posten er {klasse}"
        for del_, klasser in DEL_I_KLASSE.items()
        if del_ in p and klasse not in klasser
    ]
    if "bindende_i" in p and klasse not in BINDENDE_I_KLASSE:
        feil.append(
            f"{navn}: bindende_i hører til en design- eller beslutningspost; "
            "i et vedtak står den bindende setningen i posten selv"
        )
    if isinstance(p.get("bindende_i"), list) and (
        not p["bindende_i"] or not all(isinstance(a, str) for a in p["bindende_i"])
    ):
        feil.append(f"{navn}: bindende_i skal være {TYPER_NY['bindende_i'][1]}")
    if isinstance(p.get("flyttet_til"), str) and not FLYTTET_TIL.fullmatch(p["flyttet_til"]):
        feil.append(
            f"{navn}: flyttet_til «{p['flyttet_til']}» er ikke et punkt i et brukerforløp, som BF-06.md#u-12, eller et anker i systemfila, som .interface-design/system.md#mm-u22"
        )
    return feil


def _formfeil(p, navn: str) -> list[str]:
    """Felt og typer i én post. Semantikken prøves først når formen holder."""
    if not isinstance(p, dict):
        return [f"{navn}: posten er ikke en tabell"]
    felt = set(p)
    if not er_ny(p):
        feil = [
            f"{navn}: ukjent felt {f} i en importert post"
            for f in sorted(felt - IMPORTERT)
        ]
        feil += [f"{navn}: mangler {f}" for f in sorted(IMPORTERT_PAAKREVD - felt)]
        feil += _typefeil(navn, p, TYPER_IMPORTERT)
        feil += [] if feil else _klassefeil(p, navn)
        return feil + _delfeil(p, navn, DELER_IMPORTERT)
    feil = [f"{navn}: mangler {f}" for f in sorted(NY_PAAKREVD - felt)]
    feil += [f"{navn}: ukjent felt {f}" for f in sorted(felt - NY)]
    feil += _typefeil(navn, p, TYPER_NY)
    if "dato" in p and (
        not isinstance(p["dato"], datetime.date)
        or isinstance(p["dato"], datetime.datetime)
    ):
        feil.append(
            f"{navn}: dato skal være en TOML-dato uten klokkeslett, som 2026-10-12"
        )
    if isinstance(p.get("kilde"), list) and (
        not p["kilde"] or not all(isinstance(k, str) for k in p["kilde"])
    ):
        feil.append(f"{navn}: kilde skal være {TYPER_NY['kilde'][1]}")
    feil += [] if _typefeil(navn, p, TYPER_NY) else _klassefeil(p, navn)
    return feil + _delfeil(p, navn, DELER)


def _liste(o: dict, felt: str) -> list:
    return o[felt] if isinstance(o.get(felt), list) else []


def _nevner(navn: str, tekst: str, *, uten_store_bokstaver: bool = False) -> bool:
    flagg = re.IGNORECASE if uten_store_bokstaver else 0
    return bool(re.search(rf"(?<!\w){re.escape(navn)}(?!\w)", tekst, flagg))


# Spørsmålsnummeret foran et alternativ, som «2b» i «2b-A». Et tall i en dato eller en ID,
# som «26.10-C» eller «OV-U49-C», er ikke et spørsmålsnummer.
_SPORSMALSNUMMER = re.compile(r"(?<![\w.,–-])(\d+[a-zæøå]?)[-–]$", re.IGNORECASE)


def _omtaler(navn: str, tekst: str) -> list[str | None]:
    """Spørsmålsnummeret foran hver omtale av alternativet i teksten, eller None uten nummer."""
    nummer = []
    for m in re.finditer(rf"(?<!\w){re.escape(navn)}(?!\w)", tekst):
        foran = _SPORSMALSNUMMER.search(tekst[: m.start()])
        nummer.append(foran.group(1).lower() if foran else None)
    return nummer


def _velger_ogsaa(alternativ: dict, svar: str, valgt: list[str | None]) -> bool:
    """Svaret nevner et annet alternativ i spørsmålet som et mulig valg. `valgt` er
    spørsmålsnumrene foran omtalene av det valgte alternativet. En omtale med et annet
    spørsmålsnummer, som «2b-A» i svaret på spørsmål 2, gjelder et annet spørsmål. Et
    forkastet alternativ regnes ikke som valgt; at svaret faktisk forkaster det,
    kontrolleres når svaret føres."""
    if alternativ.get("forkastet"):
        return False
    return any(n is None or n in valgt for n in _omtaler(alternativ["navn"], svar))


_TIL_ANBEFALINGEN = re.compile(
    r"(?:^|[.!?:\n])\s*[«\"]?\s*ja til (?:alle )?anbefaling(?:en|ene)(?!\w)", re.IGNORECASE
)
_FORBEHOLD_ORD = (
    r"(?:ikke|ikkje|nei|men|unntatt|untatt|unntak|utenom|bortsett|feil|forbehold|bare|kun|dersom|hvis"
    r"|med\s+mindre|så\s+nær\s+som)"
)
_FORBEHOLD = re.compile(rf"(?<!\w){_FORBEHOLD_ORD}(?!\w)", re.IGNORECASE)
_FORBEHOLD_FOERST = re.compile(rf"\s*[«\"]?\s*({_FORBEHOLD_ORD})(?!\w)", re.IGNORECASE)
_FORKORTELSER = ("jf", "pkt", "nr", "ca", "ev", "evt", "sml", "bl.a", "f.eks", "osv", "mv")
# Et punktum slutter setningen bare foran stor forbokstav eller slutten, og ikke etter
# en forkortelse, så «jf. pkt. 2, men ikke punkt 3» er én setning (#861).
_SETNINGSSLUTT = re.compile(
    "".join(rf"(?<!\b{re.escape(f)})" for f in _FORKORTELSER)
    + r"\.(?=\s+[«\"]?[A-ZÆØÅ]|\s*$)|[!?]|\n"
)
# Det en senere setning kan ta forbehold om: et punkt, anbefalingen, et alternativ.
# Et alternativ nevnes med navnet sitt, så det leses av postens egne navn (#925).
_GJELDER_ANBEFALINGEN = re.compile(
    r"(?<!\w)(?:punkt\w*|anbefaling\w*|alternativ\w*|del(?:en|ene)?)(?!\w)", re.IGNORECASE
)


def _forbeholdet(svar: str, alternativer: list[str]) -> str | None:
    """Ordet som hindrer at svaret slutter seg til anbefalingen, eller None (#604, #759).

    Ordet leses i setningen med «Ja til anbefalingen» og foran den. I en senere setning
    leses det når setningen begynner med ordet, som «Men ikke for punkt 3», eller når
    setningen gjelder et punkt, anbefalingen eller et av `alternativer`, som «Punkt 3
    skal ikke med» (#861). «Det er ikke nødvendig å vente» er ikke et forbehold, og
    heller ikke «Vedlegg B er ikke oppdatert» når B ikke er et alternativ (#925).
    Et alternativ med mer enn ett tegn kjennes igjen uten hensyn til store og små
    bokstaver; en enkelt bokstav må ha samme form, så «i» og «a» ikke regnes som
    alternativ I og A (#958).

    Regelen leser ordet, ikke meningen, så en senere setning om et punkt eller
    anbefalingen med et forbeholdsord gir forbehold også når ordet ikke er et
    forbehold, som «Punkt 3 er ikke kontroversielt». Det er med vilje: feilen gir
    rød kontroll, og da må svaret nevne alternativet. En snevrere regel kunne
    sluppet gjennom et ekte forbehold som tilslutning (#925 punkt 2).
    """
    treff = _TIL_ANBEFALINGEN.search(svar)
    if not treff:
        return None
    slutt = _SETNINGSSLUTT.search(svar, treff.end())
    grense = slutt.start() if slutt else len(svar)
    ord_ = _FORBEHOLD.search(svar, treff.start(), grense) or _FORBEHOLD.search(svar, 0, treff.start())
    if ord_:
        return ord_.group(0)
    for setning in _SETNINGSSLUTT.split(svar[grense:]):
        if ord_ := _FORBEHOLD_FOERST.match(setning):
            return ord_.group(1)
        gjelder = _GJELDER_ANBEFALINGEN.search(setning) or any(
            _nevner(navn, setning, uten_store_bokstaver=len(navn) > 1) for navn in alternativer
        )
        if gjelder and (ord_ := _FORBEHOLD.search(setning)):
            return ord_.group(0)
    return None


def _slutter_seg_til_anbefalingen(svar: str, alternativer: list[str]) -> bool:
    """Et svar som begynner en setning med «Ja til anbefalingen» eller «Ja til alle anbefalingene» (#486).

    En setning kan også begynne etter et kolon eller et anførselstegn. Et ord som avviser
    eller tar forbehold, som «ikke», «men» eller «dersom», gjør at det ikke regnes som
    tilslutning (#604, `_forbeholdet`). Da må svaret nevne alternativet.
    """
    return bool(_TIL_ANBEFALINGEN.search(svar)) and _forbeholdet(svar, alternativer) is None


def _delfeil(p: dict, navn: str, deler: dict) -> list[str]:
    feil = []
    for liste, (paakrevd, valgfrie) in deler.items():
        for i, o in enumerate(_liste(p, liste), 1):
            if not isinstance(o, dict):
                feil.append(f"{navn}: {liste} {i} er ikke en tabell")
                continue
            feil += [
                f"{navn}: {liste} {i} mangler {f}"
                for f in sorted(set(paakrevd) - set(o))
            ]
            feil += [
                f"{navn}: {liste} {i}: ukjent felt {f}"
                for f in sorted(set(o) - set(paakrevd) - set(valgfrie))
            ]
            feil += _typefeil(f"{navn}: {liste} {i}", o, paakrevd | valgfrie)
    return feil


def valider(register: dict) -> list[str]:
    """Feilene i formen på registeret, tomme når det er gyldig."""
    feil = []
    if register.get("format") != 1:
        feil.append("format: skal være 1")
    ukjente = set(register) - {"format", "innledning", "gruppe"}
    feil += [f"{s}: ukjent nøkkel" for s in sorted(ukjente)]
    if not isinstance(register.get("innledning"), str):
        feil.append("innledning: skal være tekst")
    grupper = register.get("gruppe")
    if not isinstance(grupper, list) or not all(isinstance(g, dict) for g in grupper):
        return feil + ["gruppe: skal være en liste med tabeller"]
    for g in grupper:
        tittel = g.get("tittel")
        feil += [
            f"gruppe {tittel}: ukjent felt {f}"
            for f in sorted(set(g) - {"tittel", "etter", "vedtak"})
        ]
        feil += _typefeil(
            f"gruppe {tittel}",
            g,
            {"tittel": TEKST, "etter": TEKST, "vedtak": (list, "en liste")},
        )
        if "tittel" not in g:
            feil.append("en gruppe mangler tittel")
        for i, p in enumerate(_liste(g, "vedtak"), 1):
            feil += _formfeil(p, f"gruppe {tittel}, vedtak {i}")
    if feil:
        return feil

    ankre = set()
    for p in poster(register):
        navn = p.get("id") or p.get("anker") or linje(p["vedtak"])[:40]
        if er_ny(p):
            if not ID.fullmatch(p["id"]):
                feil.append(f"{navn}: ID-en har ikke formen AB-U1")
            navnene = [a["navn"] for a in p["alternativ"]]
            if len(set(navnene)) != len(navnene):
                feil.append(f"{navn}: to alternativer har samme navn")
            if p["valgt"] not in navnene:
                feil.append(f"{navn}: valgt «{p['valgt']}» er ikke et alternativ")
            anbefalte = [a["navn"] for a in p["alternativ"] if a.get("anbefalt")]
            if len(anbefalte) > 1:
                feil.append(f"{navn}: mer enn ett alternativ er anbefalt")
            feil += [
                f"{navn}: alternativ {a['navn']} er både anbefalt og forkastet"
                for a in p["alternativ"]
                if a.get("anbefalt") and a.get("forkastet")
            ]
            slutter_seg = _slutter_seg_til_anbefalingen(p["svar"], navnene)
            valgt = _omtaler(p["valgt"], p["svar"])
            if not valgt and not (anbefalte == [p["valgt"]] and slutter_seg):
                grunn = ""
                if forbehold := _forbeholdet(p["svar"], navnene):
                    grunn = f", og «{forbehold}» gjør at svaret ikke slutter seg til anbefalingen"
                elif slutter_seg:
                    if not anbefalte:
                        grunn = ", og ingen alternativer er merket anbefalt"
                    elif p["valgt"] not in anbefalte:
                        grunn = ", og det valgte alternativet er ikke det anbefalte"
                    else:
                        grunn = ", og mer enn ett alternativ er anbefalt"
                feil.append(
                    f"{navn}: svaret nevner ikke det valgte alternativet «{p['valgt']}»{grunn}"
                )
            andre = [
                a["navn"]
                for a in p["alternativ"]
                if a["navn"] != p["valgt"] and _velger_ogsaa(a, p["svar"], valgt)
            ]
            if andre:
                feil.append(
                    f"{navn}: svaret nevner også alternativ {', '.join(andre)}; "
                    "før svaret som et eget alternativ"
                )
            if any(
                a["navn"] == p["valgt"] and a.get("forkastet") for a in p["alternativ"]
            ):
                feil.append(f"{navn}: det valgte alternativet er forkastet")
            for s in p.get("sitat", []):
                k = s["kilde"]
                if k not in SITATKILDER and k not in HISTORISKE_FILER and not _fil_i_treet(k):
                    feil.append(
                        f"{navn}: sitatkilden «{k}» er verken {' eller '.join(SITATKILDER)} eller en fil i treet"
                    )
        for f in p.get("forhold", []):
            if f["art"] not in FORHOLD:
                feil.append(
                    f"{navn}: ukjent forhold «{f['art']}»; bruk {', '.join(FORHOLD)}"
                )
        a = anker(p)
        if a:
            if a in ankre:
                feil.append(f"{navn}: ankeret «{a}» står to ganger")
            ankre.add(a)
    if feil:
        return feil
    for p in poster(register):
        navn = anker(p) or linje(p["vedtak"])[:40]
        if _skrevne_forhold(p) and not anker(p):
            feil.append(
                f"{navn}: en rad uten anker kan ikke ha «samler» eller «bygger på»; gi raden et anker"
            )
        for f in p.get("forhold", []):
            if f["vedtak"] not in ankre:
                feil.append(
                    f"{navn}: forholdet viser til «{f['vedtak']}», som ikke er ankeret til et vedtak"
                )
            elif f["vedtak"] == anker(p):
                feil.append(f"{navn}: forholdet viser til vedtaket selv")
        for a in p.get("bindende_i", []):
            if a not in ankre:
                feil.append(f"{navn}: bindende_i viser til «{a}», som ikke er ankeret til et vedtak")
            elif a == anker(p):
                feil.append(f"{navn}: bindende_i viser til posten selv")
    if feil:
        return feil
    feil += bindende_i_opphevet(register)
    klasse = {anker(p): p.get("klasse") for p in poster(register) if anker(p)}
    feil += [
        f"{anker(p) or etikett(p)}: den bindende setningen står i {a}, som har klassen "
        f"«{klasse[a]}»; den må stå i et vedtak"
        for p in poster(register)
        for a in p.get("bindende_i", [])
        if klasse[a] != "vedtak"
    ]
    if feil:
        return feil
    ix = indeks(register)
    for p in poster(register):
        navn = anker(p) or linje(p["vedtak"])[:40]
        for celle in (
            vedtakscelle(p),
            klassecelle(p, ix),
            vedtattcelle(p),
            folgecelle(p, register, ix),
        ):
            if re.search(r"(?<!\\)\|", celle):
                feil.append(f"{navn}: en celle har | uten \\; tabellen brytes")
            if "  " in celle or celle != celle.strip():
                feil.append(
                    f"{navn}: en celle har dobbelt mellomrom eller mellomrom i kanten"
                )
    return feil


def opphevet_og_samlet(register: dict) -> tuple[dict, set[str]]:
    """Vedtakene som er opphevet, med ankrene til vedtakene som opphever dem, og ankrene til
    vedtakene som er samlet av et samlevedtak som ikke selv er opphevet. Om en post gjelder,
    regnes ut av forholdene (svar 1 04.11 i #1534)."""
    opphevet = {}
    for p in poster(register):
        for f in p.get("forhold", []):
            if f["art"] == "opphever":
                opphevet.setdefault(f["vedtak"], []).append(anker(p) or etikett(p))
    samlet = {
        f["vedtak"]
        for p in poster(register)
        if anker(p) not in opphevet
        for f in p.get("forhold", [])
        if f["art"] == "samler"
    }
    return opphevet, samlet


def bindende_i_opphevet(register: dict) -> list[str]:
    """Et vedtak i bindende_i er gjeldende eller samlet. Er det opphevet uten å være samlet, har
    den bindende setningen mistet hjemmet sitt (arbeidsvalget for kontroll 2 04.11 i #1534)."""
    opphevet, samlet = opphevet_og_samlet(register)
    return [
        f"{anker(p) or etikett(p)}: den bindende setningen står i {a}, som er opphevet av "
        f"{', '.join(opphevet[a])} og ikke samlet; før den inn i et gjeldende vedtak"
        for p in poster(register)
        for a in p.get("bindende_i", [])
        if a in opphevet and a not in samlet
    ]


# Et gjeldende vedtak som presiserer, utvider, snevrer inn, endrer eller bygger på et opphevet
# vedtak, er en motsigelse (svar 5 04.11 i #1534; «snevrer inn» etter arbeidsvalg 04.11 fra
# økta som følger #1534).
FORHOLD_TIL_OPPHEVET = ("presiserer", "utvider", "snevrer inn", "endrer", "bygger på")
# Radene er kjente avvik for forhold som ikke kan endres etter merge (oppdragsgiver 16.11, #1988).
KJENTE_FORHOLD_TIL_OPPHEVET: frozenset = frozenset(
    {
        ("lv-u53", "endrer", "lv-u52", "#1988"),
        ("lv-u56", "endrer", "lv-u52", "#1988"),
        # HF-U11 presiserer VS-U12 etter forholdet i F6 (#504), som oppdragsgiver svarte ja på.
        # VS-U90 opphever VS-U12 (S-5 A i BF-03, #2442).
        ("hf-u11", "presiserer", "vs-u12", "#2442"),
        # EO-U83 opphever EO-U63, og EO-U81 opphever EO-U69 (svar 3 A og 1 A 01.01.2027, #3425).
        ("eo-u72", "presiserer", "eo-u63", "#3425"),
        ("eo-u73", "endrer", "eo-u63", "#3425"),
        ("ov-u150", "endrer", "eo-u69", "#3425"),
    }
)
_AVVIKSISSUE = re.compile(r"#\d+(?:, steg \d+)?")


def samlevedtakene(register: dict, opphevet: dict) -> set[str]:
    """Ankrene til de gjeldende samlevedtakene: postene med forholdet «samler»."""
    return {
        anker(p) or etikett(p)
        for p in poster(register)
        if (anker(p) or etikett(p)) not in opphevet
        and any(f["art"] == "samler" for f in p.get("forhold", []))
    }


def forhold_til_opphevet(register: dict) -> dict[tuple[str, str, str], list[str]]:
    """(posten, arten, vedtaket) for hvert gjeldende vedtak med et forhold i
    FORHOLD_TIL_OPPHEVET til et opphevet vedtak, med vedtakene som opphever det. Et forhold
    til et vedtak som et gjeldende samlevedtak opphever, leses som et forhold til
    samlevedtaket, som har tatt innholdet (svar 4 A 04.11 i #1534, S1 A i vedtaks-PR-en
    for samlevedtaket for endringsordren)."""
    opphevet, _ = opphevet_og_samlet(register)
    samlevedtak = samlevedtakene(register, opphevet)
    return {
        (anker(p) or etikett(p), f["art"], f["vedtak"]): opphevet[f["vedtak"]]
        for p in poster(register)
        if (anker(p) or etikett(p)) not in opphevet
        for f in p.get("forhold", [])
        if f["art"] in FORHOLD_TIL_OPPHEVET
        and f["vedtak"] in opphevet
        and not (samlevedtak - {anker(p) or etikett(p)}).intersection(opphevet[f["vedtak"]])
    }


def forhold_til_opphevet_feil(
    register: dict, kjente: frozenset = KJENTE_FORHOLD_TIL_OPPHEVET
) -> list[str]:
    """Et nytt forhold fra et gjeldende vedtak til et opphevet vedtak, en rad i lista som ikke
    lenger finnes, og en rad med feil form."""
    funnet = forhold_til_opphevet(register)
    feil = [
        f"KJENTE_FORHOLD_TIL_OPPHEVET: raden {rad} må ha posten, arten, vedtaket og issuet"
        for rad in sorted(kjente)
        if len(rad) != 4 or not _AVVIKSISSUE.fullmatch(rad[3])
    ]
    lista = {rad[:3] for rad in kjente}
    feil += [
        f"{post}: {art} {vedtak}, som er opphevet av {', '.join(av)}; et gjeldende vedtak kan "
        "ikke presisere, utvide, snevre inn, endre eller bygge på et opphevet vedtak"
        for (post, art, vedtak), av in sorted(funnet.items())
        if (post, art, vedtak) not in lista
    ]
    feil += [
        f"KJENTE_FORHOLD_TIL_OPPHEVET: {post} {art} {vedtak} finnes ikke lenger; fjern raden"
        for post, art, vedtak in sorted(lista - set(funnet))
    ]
    return feil


# Varslene. Et samlevedtak varsles etter størrelsen og når et nytt tillegg skal leses for
# motstrid (punkt 3 i kriteriene i #2726, oppdragsgiver 11.12), ikke etter antallet endringer.
ENDRINGER = ("endrer", "snevrer inn", "utvider", "presiserer")
APP = re.compile(r"(?<![\w-])app(?:en|ens|er|ene|ers)?(?![\w-])", re.IGNORECASE)
SITERT = re.compile(r"«[^»]*»|‹[^›]*›|\"[^\"]*\"|“[^”]*”")
# Grensene i kriteriet «Svaret er for stort» under punkt 2 i #2726: over 30 000 tegn eller
# mer enn åtte tillegg, talt smalt (oppdragsgiver 06.12).
TEGNGRENSE = 30_000
TILLEGGSGRENSE = 8
OVERSKRIFTSNIVAA = re.compile(r"^(#{1,6}) ")


def app_utenfor_sitat(tekst: str) -> bool:
    return bool(APP.search(SITERT.sub("", linje(tekst))))


def uten_endret_innhold(tekst: str) -> str:
    """Teksten uten avsnittene «Endret innhold», fram til neste overskrift på samme eller
    høyere nivå."""
    ut, hopper = [], None
    for l in tekst.split("\n"):
        if m := OVERSKRIFTSNIVAA.match(l):
            if hopper is not None and len(m.group(1)) <= hopper:
                hopper = None
            if hopper is None and "Endret innhold" in l:
                hopper = len(m.group(1))
        if hopper is None:
            ut.append(l)
    return "\n".join(ut)


def egne_tillegg(svar: "Svar") -> list[dict]:
    """Tilleggene på selve posten i svaret, med kjedene fra dem, uten tilleggene på
    forgjengerne (den smale tellingen i #2726)."""
    egne, ut = {id(svar.post)}, []
    for t, _, x in svar.tillegg:
        if id(x) in egne:
            egne.add(id(t))
            ut.append(t)
    return ut


def samlevarsler(register: dict, gammel_register: dict | None) -> list[str]:
    """Varslene for hvert gjeldende samlevedtak. Størrelsen: svaret fra --gjeldende er over
    TEGNGRENSE uten «Endret innhold», eller har flere enn TILLEGGSGRENSE egne tillegg.
    Motstrid: et tillegg som ikke står på main, kommer på et samlevedtak som har andre
    tillegg. Om de sier ulike ting om det samme, kan bare leses."""
    g = Graf(register)
    ix = indeks(register)
    ankre = set(ankre_i(markdown(register, klasse=True)))
    paa_main = {p["id"] for p in _nye(gammel_register)} if gammel_register is not None else None
    ut = []
    for p in poster(register):
        if not (er_samlevedtak(p) and g.gjelder(p)):
            continue
        svar = gjeldende(register, p, g)
        tillegg = egne_tillegg(svar)
        tegn = len(uten_endret_innhold(gjeldende_tekst(svar, g, ix, ankre)))
        if tegn > TEGNGRENSE or len(tillegg) > TILLEGGSGRENSE:
            ut.append(
                f"{etikett(p)}: svaret fra --gjeldende er {_tall(tegn)} tegn uten «Endret innhold» "
                f"og har {len(tillegg)} tillegg på samlevedtaket; grensen er {_tall(TEGNGRENSE)} tegn "
                f"og {TILLEGGSGRENSE} tillegg (punkt 2 i #2726). Etter størrelsen skrives et nytt "
                "samlevedtak først når punktforankringen er innført uten at det hjalp (punkt 3)"
            )
        if paa_main is None:
            continue
        nye = [t for t in tillegg if er_ny(t) and t["id"] not in paa_main]
        if nye and len(tillegg) > 1:
            ut.append(
                f"{etikett(p)}: tilleggene {_liste_med_og([etikett(t) for t in tillegg])} på "
                f"samlevedtaket, der {_liste_med_og([etikett(t) for t in nye])} ikke står på main; "
                "les dem mot hverandre for motstrid før vedtaks-PR-en merges (punkt 3 i #2726)"
            )
    return ut


def varsler(register: dict, gammel_register: dict | None) -> list[str]:
    """Varslene, som ikke gjør registeret ugyldig: «app» utenfor sitattegn i den valgte teksten
    i en post som ikke står på main, og samlevarsler."""
    ut = []
    if gammel_register is not None:
        paa_main = {p["id"] for p in _nye(gammel_register)}
        ut += [
            f"{p['id']}: «app» utenfor sitattegn i vedtaksteksten; se språkreglene i docs/sprak.md"
            for p in _nye(register)
            if p["id"] not in paa_main and app_utenfor_sitat(_valgt(p)["tekst"])
        ]
    return ut + samlevarsler(register, gammel_register)


def _fil_i_treet(sti: str) -> bool:
    """En relativ sti til en fil i repoet, ikke utenfor."""
    fil = (ROT / sti).resolve()
    return (
        not pathlib.PurePath(sti).is_absolute()
        and fil.is_relative_to(ROT)
        and fil.is_file()
    )


def kodenavn(post: dict) -> list[str]:
    """Kodenavnene i vedtaksteksten til en ny post: det valgte alternativet og de forkastede."""
    tekster = [_valgt(post)["tekst"]] + [
        a["tekst"] for a in post["alternativ"] if a.get("forkastet")
    ]
    return [
        f"{art}: {m.group(0)}"
        for t in tekster
        for monster, art in KODENAVN
        for m in monster.finditer(linje(t))
    ]


# --------------------------------------------------------------------------
# Kildene sitatene og grunnlaget leses fra
# --------------------------------------------------------------------------


def _git(*argumenter: str) -> str | None:
    resultat = subprocess.run(
        ["git", "-C", str(ROT), *argumenter],
        capture_output=True,
        text=True,
        encoding="utf-8",
        check=False,
    )
    return resultat.stdout if resultat.returncode == 0 else None


def ns_8407() -> str | None:
    """NS 8407-teksten, eller None når ../kontrakt/ mangler og NS8407_TEKST ikke er satt.

    Peker NS8407_TEKST på noe som ikke er en fil, eller er teksten en annen versjon
    enn NS_8407_SHA256, er det en feil. En relativ sti leses fra repoets rot.
    """
    valgt = os.environ.get(NS_8407_MILJO)
    sti = ROT / valgt if valgt else NS_8407_KLONE
    if not sti.is_file():
        if valgt:
            raise SystemExit(f"{NS_8407_MILJO} peker ikke på en fil: {sti}")
        return None
    data = sti.read_bytes()
    if (sjekksum := hashlib.sha256(data).hexdigest()) != NS_8407_SHA256:
        raise SystemExit(
            f"NS 8407-teksten i {sti} har sjekksum {sjekksum}, ikke {NS_8407_SHA256}."
        )
    return data.decode("utf-8")


def git_fil(commit: str, sti: str) -> str | None:
    """Fila slik den var i commiten, eller None når historikken mangler."""
    return _git("show", f"{commit}:{sti}")


def grunnlag() -> str | None:
    """Commiten radene sammenliknes med, eller None når historikken mangler.

    VEDTAK_GRUNNLAG velger den. I CI er sjekket ut en flettecommit, og grunnlaget er
    forelderen på main. Ellers er det der grenen gikk ut fra origin/main.
    """
    if valgt := os.environ.get("VEDTAK_GRUNNLAG"):
        kommando = ["rev-parse", "--verify", f"{valgt}^{{commit}}"]
    elif os.environ.get("GITHUB_BASE_REF"):
        kommando = ["rev-parse", "--verify", "HEAD^1^{commit}"]
    else:
        kommando = ["merge-base", "HEAD", "origin/main"]
    resultat = _git(*kommando)
    return resultat.strip() if resultat is not None else None


def normaliser(tekst: str) -> str:
    return " ".join(tekst.split())


def uten_rad(plan: str, anker_: str) -> str:
    """Planen uten raden med ankeret, så et vedtak ikke er kilde for sitatene i seg selv."""
    return "\n".join(
        rad
        for rad in plan.split("\n")
        if not rad.startswith(f'| <a id="{anker_}"></a>')
    )


def sitatfeil(register: dict, hent, merget: frozenset = frozenset()) -> list[str]:
    """Sitater i de nye postene som ikke står ordrett i posten eller i kilden.

    `hent(kilde)` gir teksten sitatet prøves mot: NS 8407 for «ns8407», ellers
    fila slik den er på main, og en tom tekst når fila ikke finnes der. Gir den
    None, mangler historikken, og bare sitatet i posten prøves. Postene i `merget`
    er prøvd da de ble ført; kilden kan endres senere, og sitatet kan ikke.
    """
    feil = []
    for p in poster(register):
        if not er_ny(p) or p["id"] in merget:
            continue
        i_posten = normaliser(
            " ".join([p["sporsmal"], p["svar"]] + [a["tekst"] for a in p["alternativ"]])
        )
        for s in p.get("sitat", []):
            sitat = normaliser(s["tekst"])
            if sitat not in i_posten:
                feil.append(
                    f"{p['id']}: sitatet «{sitat[:60]}» står ikke i spørsmålet, svaret eller et alternativ"
                )
            kilde = hent(s["kilde"])
            if kilde is None:
                continue
            if s["kilde"] == "hovedplanen":
                kilde = uten_rad(kilde, anker(p))
            tekst = setningstekst(kilde)
            if sitat not in tekst:
                feil.append(
                    f"{p['id']}: sitatet «{sitat[:60]}» står ikke ordrett i {s['kilde']} på main"
                )
            elif not s.get("utdrag") and not hele_setninger(sitat, tekst):
                feil.append(
                    f"{p['id']}: sitatet «{sitat[:60]}» er ikke hele setninger i {s['kilde']}; "
                    "ta med hele setningen, eller sett utdrag = true"
                )
    return feil


SETNINGSSTART = ".!?«|:;¶"
SETNINGSSLUTT = ".!?»|¶"


def setningstekst(kilde: str) -> str:
    """Kilden med mellomrom normalisert. Avsnitt, overskrifter og punkter blir ¶, så de teller
    som setningsgrenser; et sitatmerke (>) i starten av en linje fjernes."""
    tekst = re.sub(r"(?m)^\s*>\s*$", "", kilde)
    tekst = re.sub(r"(?m)^\s*>\s?", "", tekst)
    tekst = re.sub(r"(?m)^\s*#+\s+(.*)$", r" ¶ \1 ¶ ", tekst)
    tekst = re.sub(r"(?m)^\s*(?:[-*]|\d+\.)\s+", " ¶ ", tekst)
    return normaliser(re.sub(r"\n\s*\n", " ¶ ", tekst))


# Det som står mellom en grense og setningen uten å være tekst: fet skrift og et anker.
FORMATERING = re.compile(r'(?:\*\*|<a id="[^"]*"></a>|\s)+$')
FORMATERING_ETTER = re.compile(r"^(?:\*\*|\s)+")


def hele_setninger(sitat: str, tekst: str) -> bool:
    """Sitatet begynner ved setningsstart, «, kolon, semikolon eller en cellegrense, og slutter
    ved punktum, », eller en cellegrense, et sted i teksten. Fet skrift og et anker mellom
    grensen og sitatet hoppes over."""
    start = 0
    while (i := tekst.find(sitat, start)) >= 0:
        foer = FORMATERING.sub("", tekst[:i])
        etter = FORMATERING_ETTER.sub("", tekst[i + len(sitat) :])
        if (not foer or foer[-1] in SETNINGSSTART or sitat[0] == "«") and (
            not etter or sitat[-1] in SETNINGSSLUTT or etter[0] in SETNINGSSLUTT
        ):
            return True
        start = i + 1
    return False


def kilder_paa(commit: str | None):
    """Sitatkildene: NS 8407 fra ns_8407(), og hovedplanen og filene slik de er i commiten.

    «hovedplanen» er hovedplanen, vedtaksfila og arkivet, som var deler av den (#1020)."""

    @functools.cache
    def hent(kilde: str) -> str | None:
        if kilde == "ns8407":
            return ns_8407()
        if commit is None:
            return None
        if kilde == "hovedplanen":
            return "\n\n".join(
                git_fil(commit, sti) or ""
                for sti in (HOVEDPLAN_I_GIT, VEDTAKSFIL_I_GIT, ARKIV_I_GIT)
            )
        return git_fil(commit, kilde) or ""

    return hent


def ankre_i(plan: str) -> list[str]:
    return ANKER.findall(plan)


def doble_ankre(plan: str) -> list[str]:
    ankre = collections.Counter(ankre_i(plan))
    return sorted(
        f"ankeret «{a}» står {n} ganger i hovedplanen og vedtaksfila"
        for a, n in ankre.items()
        if n > 1
    )


def _avsnitt_i(plan: str) -> dict:
    """3.1 i planen som register med importerte poster."""
    return les_avsnitt(plan[slice(*avsnitt(plan))])


def _rader(plan: str) -> list[dict]:
    return poster(_avsnitt_i(plan))


def _noekkel(p: dict) -> tuple:
    return (p.get("anker"), linje(p["vedtak"]), p["vedtatt"])


def _par(gamle: list[dict], nye: list[dict]) -> list[tuple[dict, dict | None]]:
    """Hver rad i `gamle` med raden i `nye` den står som, eller None når den er endret eller
    fjernet. En rad uten anker kan få et anker, så et forhold kan vise til den (svar 14 i
    PR #1537). Den står da som raden med samme vedtak og vedtaksdato."""
    ledige = collections.defaultdict(list)
    for p in nye:
        ledige[_noekkel(p)].append(p)
    par, uparet = [], []
    for g in gamle:
        if ledige[_noekkel(g)]:
            par.append((g, ledige[_noekkel(g)].pop(0)))
        else:
            uparet.append(g)
    med_nytt_anker = collections.defaultdict(list)
    for (a, *resten), ps in ledige.items():
        if a is not None:
            med_nytt_anker[tuple(resten)].extend(ps)
    for g in uparet:
        a, *resten = _noekkel(g)
        kandidater = med_nytt_anker[tuple(resten)] if a is None else []
        par.append((g, kandidater.pop(0) if kandidater else None))
    return par


def endrede_rader(gammel_plan: str, plan: str) -> list[str]:
    """Rader i 3.1 i den gamle planen der ankeret, vedtaket eller datoen ikke står uendret i den nye."""
    return [
        f"{g.get('anker') or linje(g['vedtak'])[:60]}: vedtaket, ankeret eller vedtaksdatoen er endret eller fjernet"
        for g, n in _par(_rader(gammel_plan), _rader(plan))
        if n is None
    ]


def _avsnittene(tekst: str) -> list[str]:
    return re.split(r"\n(?:[ \t]*>)?[ \t]*\n", tekst.rstrip("\n"))


def _bare_lagt_til(gammel: str, ny: str) -> bool:
    """Hvert avsnitt i den gamle teksten står uendret i den nye, i samme rekkefølge, så ny
    tekst er hele nye avsnitt. Et avsnitt i en merknad skilles med en linje med bare >."""
    if not gammel.strip():
        return True
    avsnitt_ = iter(_avsnittene(ny))
    return all(any(g == n for n in avsnitt_) for g in _avsnittene(gammel))


_OPPHEVET = rf"opphevet(?: \d{{2}}\.\d{{2}})? av {_LENKE}(?:(?:, | og )(?:\d{{2}}\.\d{{2}} )?av {_LENKE})*"
# Det verktøyet skriver først i Følge: forholdene i aktiv form som Følge i en importert post ikke
# sier selv, forholdene fra senere vedtak i passiv form, og merknaden om et vedtak som er opphevet.
HENVISNINGER = re.compile(
    rf"^(?:(?:(?:{'|'.join(FORHOLD.values())})(?: \d{{2}}\.\d{{2}})? av {_LENKE}"
    rf"(?: \({_OPPHEVET}\))?\."
    rf"|(?:Samler|Bygger på) {_LENKE}\."
    rf"|{_LENKE} er {_OPPHEVET}\.)(?: |$))*"
)


def folge_bare_lagt_til(gammel: str, ny: str, anker_: str | None = None) -> bool:
    """Følge i en importert rad: henvisningene verktøyet setter først, kan bli flere, og
    resten står ordrett, eventuelt med tekst lagt til etter. En henvisning til et forhold i
    FORHOLD_FJERNET_ETTER_MERGE kan falle bort."""
    gamle_h = HENVISNINGER.match(gammel).group(0)
    nye_h = HENVISNINGER.match(ny).group(0)
    if any(
        not _lenke_fjernet_med_forhold(anker_, lenke)
        for lenke in collections.Counter(LENKE.findall(gamle_h))
        - collections.Counter(LENKE.findall(nye_h))
    ):
        return False
    rest_gammel, rest_ny = gammel[len(gamle_h) :], ny[len(nye_h) :]
    tillegg = rest_ny[len(rest_gammel) :]
    return rest_ny.startswith(rest_gammel) and (not tillegg or not tillegg[0].isalnum())


def endret_rundt_vedtakene(
    gammel_plan: str, plan: str, nye_ankre: frozenset = frozenset()
) -> list[str]:
    """Det som bærer vedtaksinnhold rundt radene i 3.1: innledningen, teksten etter tabellene
    og gruppetitlene kan bare få hele avsnitt lagt til, en rad blir i gruppen sin, lenkene i
    Følge blir stående, og Følge i en importert rad får bare tekst lagt til. Radene med
    ankrene i `nye_ankre` er nye poster; der lages Følge av `folge`, som kan endres."""
    gammel = _avsnitt_i(gammel_plan)
    ny = _avsnitt_i(plan)
    feil = []
    if not _bare_lagt_til(gammel["innledning"], ny["innledning"]):
        feil.append("innledningen til 3.1: tekst er endret eller fjernet")
    nye_grupper = {g["tittel"]: g for g in ny["gruppe"]}
    for g in gammel["gruppe"]:
        if g["tittel"] not in nye_grupper:
            feil.append(f"gruppen «{g['tittel']}» er fjernet eller har fått ny tittel")
        elif not _bare_lagt_til(
            g.get("etter", ""), nye_grupper[g["tittel"]].get("etter", "")
        ):
            feil.append(
                f"teksten etter gruppen «{g['tittel']}»: tekst er endret eller fjernet"
            )
    tittel_naa = {id(p): g["tittel"] for g in ny["gruppe"] for p in g["vedtak"]}
    tittel_foer = {id(p): g["tittel"] for g in gammel["gruppe"] for p in g["vedtak"]}
    for p, naa in _par(poster(gammel), poster(ny)):
        if naa is None:
            continue
        navn = p.get("anker") or p["vedtak"][:60]
        if tittel_naa[id(naa)] != tittel_foer[id(p)]:
            feil.append(f"{navn}: raden er flyttet fra gruppen «{tittel_foer[id(p)]}»")
        borte = collections.Counter(LENKE.findall(p["folge"])) - collections.Counter(
            LENKE.findall(naa["folge"])
        )
        feil += [
            f"{navn}: lenken {lenke} er fjernet fra Følge"
            for lenke in borte
            if not _lenke_fjernet_med_forhold(p.get("anker"), lenke)
        ]
        if p.get("anker") not in nye_ankre and not folge_bare_lagt_til(
            p["folge"], naa["folge"], p.get("anker")
        ):
            feil.append(
                f"{navn}: Følge er endret; i en importert rad kan bare tekst legges til"
            )
    return feil


def mot_grunnlag(
    register: dict,
    gammel_plan: str,
    gammel_register: dict | None,
    soketekst: str | None = None,
) -> list[str]:
    """Det en ny post ikke kan gjøre mot main: føres i importert form, ta en ID som er i bruk,
    eller endre spørsmålet, alternativene eller svaret til en post som er merget.

    `gammel_plan` har 3.1 på main, og `soketekst` er teksten en ny ID ikke kan stå i fra før:
    hovedplanen og arkivet på main. En ID på formen til et nytt vedtak (`XX-U<n>`) er brukt i
    3.1 bare når en rad står under den. Er den bare nevnt i teksten til en annen post, er den
    holdt av for en vedtaks-PR og ledig (OV-U124 i KA-U87). En ID på en annen form, som en
    funn-, punkt- eller forløps-ID, kan ikke stå noe sted i 3.1. Uten `soketekst` prøves bare 3.1."""
    feil = []
    importerte = [p for p in poster(register) if not er_ny(p)]
    paret = {id(n) for _, n in _par(_rader(gammel_plan), importerte) if n is not None}
    feil += [
        f"{p.get('anker') or linje(p['vedtak'])[:60]}: en importert post som ikke står i 3.1 på main; "
        "et nytt vedtak føres som ny post"
        for p in importerte
        if id(p) not in paret
    ]
    gamle_nye = {p["id"]: p for p in _nye(gammel_register)}
    rader = _rader(gammel_plan)
    radenes_ider = {p["anker"].upper() for p in rader if "anker" in p} | {
        m.group() for p in rader if (m := ID.match(etikett(p)))
    }
    for p in _nye(register):
        tekst = (soketekst or "") + ("" if VEDTAKS_ID.fullmatch(p["id"]) else "\n" + gammel_plan)
        if p["id"] not in gamle_nye and (
            p["id"] in radenes_ider
            or re.search(rf"(?<![\w-]){re.escape(p['id'])}(?![\w-])", tekst)
        ):
            feil.append(f"{p['id']}: ID-en står i hovedplanen, arkivet eller vedtaksfila på main fra før")
    naa = {p["id"]: p for p in _nye(register)}
    for id_, gammel in gamle_nye.items():
        if id_ not in naa:
            feil.append(f"{id_}: posten er fjernet fra registeret")
        elif _innholdet(gammel) != _innholdet(naa[id_]) and not _felt_rettet(id_, gammel, naa[id_]):
            feil.append(
                f"{id_}: spørsmålet, alternativene, svaret eller et annet felt enn folge, "
                "forholdene og klassen er endret etter merge"
            )
        else:
            feil += _forhold_etter_merge(id_, gammel, naa[id_])
    return feil


def _innholdet(post: dict) -> dict:
    """Feltene i en ny post som står etter merge. `folge` kan endres, og klassen kan rettes
    etter en uavhengig kontroll (svar 8 04.11 i #1534)."""
    return {k: v for k, v in post.items() if k not in KLASSEFELT | {"folge", "forhold"}}


# Feltet oppdragsgiver har bestemt at en merget post skal få rettet, med sjekksummen (SHA-256) av
# den nye teksten og kilden. Unntaket gjelder bare den ene teksten i det ene feltet.
FELT_RETTET_ETTER_MERGE = {
    "lv-u44": (
        "sporsmal",
        "33d940b1e8df7e20ebf2a6f3c391dda8d763435ee76baee0bbfd3d2d7f772a60",
        "svar 35 23.12, #1540",
    ),
}


def _felt_rettet(id_: str, gammel: dict, naa: dict) -> bool:
    """Det eneste som er endret i posten, er feltet i FELT_RETTET_ETTER_MERGE, og det har den
    bestemte teksten."""
    if id_.lower() not in FELT_RETTET_ETTER_MERGE:
        return False
    felt, sjekksum, _ = FELT_RETTET_ETTER_MERGE[id_.lower()]
    foer, etter = _innholdet(gammel), _innholdet(naa)
    endret = {k for k in foer.keys() | etter.keys() if foer.get(k) != etter.get(k)}
    return endret == {felt} and hashlib.sha256(etter.get(felt, "").encode()).hexdigest() == sjekksum


# Forhold oppdragsgiver har bestemt at en merget post skal få, som (posten, arten, vedtaket),
# med kilden. Teksten i posten sa forholdet med ord, uten lenke.
FORHOLD_FOERT_ETTER_MERGE = {
    ("eo-u17", "endrer", "ubegrenset-fullmakt"): "M2 A 04.11, #1534",
    ("vs-u65", "bygger på", "hf-u29"): "svar 5 A 05.11 og README-regelen (svar 4 A 04.11), orkestratoren 12.11, #1534",
    ("gfk-u34", "endrer", "gfk-u9"): "E3 i GFK-U34, svar 12 A 04.12, #818",
}

# Forhold oppdragsgiver har bestemt at en merget post skal miste, som (posten, arten, vedtaket),
# med kilden. Lenkene forholdet ga i Følge hos begge postene, faller bort med det.
FORHOLD_FJERNET_ETTER_MERGE = {
    ("vs-u56", "utvider", "ka-u58"): "oppfølgingsspørsmål 2 A 10.11 til KA-U72, #1749",
    ("ka-u45", "bygger på", "ov-u48"): "E2, V2 A 04.11, #1534",
    ("ka-u45", "bygger på", "ov-u49"): "E2, V2 A 04.11, #1534",
    ("ov-u80", "utvider", "ov-u48"): "E2, V2 A 04.11, #1534",
    ("ov-u80", "utvider", "ov-u49"): "E2, V2 A 04.11, #1534",
    ("mm-u8", "bygger på", "mm-u4"): "E1 og E9 i MM-U50, svar 1 A 05.11, #1534",
    ("hf-u9", "snevrer inn", "eo-u2"): "raden for HF-U9 i EO-U34, OV-U92 (b) og OV-U93, #1603",
    ("hf-u9", "snevrer inn", "eo-u5"): "raden for HF-U9 i EO-U34, OV-U92 (b) og OV-U93, #1603",
    ("ov-u43", "utvider", "eo-u5"): "E12 i EO-U34, OV-U92 (b) og OV-U93, #1603",
    ("ov-u2", "bygger på", "eo-u6"): "E11 i EO-U34, OV-U92 (b) og OV-U93, #1603",
    ("ov-u6", "bygger på", "eo-u6"): "E11 i EO-U34, OV-U92 (b) og OV-U93, #1603",
    ("ov-u6", "bygger på", "eo-u9"): "E11 i EO-U34, OV-U92 (b) og OV-U93, #1603",
    ("lv-u31", "presiserer", "hf-u14"): "E6 i HF-U23, OV-U92 (b) og OV-U93, #1603",
    ("hf-u22", "presiserer", "hf-u17"): "E5 i HF-U23, OV-U92 (b) og OV-U93, #1603",
    ("hf-u7", "bygger på", "ka-u26"): "E1 i KA-U49, OV-U92 (b) og OV-U93, #1603",
    ("ka-u12", "presiserer", "eo-u5"): "E9 i EO-U38, OV-U92 (b) og OV-U93, #1534",
    ("ov-u3", "bygger på", "eo-u2"): "E9 i EO-U38, OV-U92 (b) og OV-U93, #1534",
    ("ov-u3", "bygger på", "eo-u5"): "E9 i EO-U38, OV-U92 (b) og OV-U93, #1534",
    ("ov-u55", "snevrer inn", "eo-u5"): "E9 i EO-U38, OV-U92 (b) og OV-U93, #1534",
    ("gfk-u2", "presiserer", "eo-u6"): "E9 i EO-U38, OV-U92 (b) og OV-U93, #1534",
    ("hf-u12", "presiserer", "eo-u9"): "E9 i EO-U38, OV-U92 (b) og OV-U93, #1534",
    ("eo-u35", "snevrer inn", "mm-u21"): "E13 i EO-U39, svar 4 A 05.11, OV-U92 (b), #1534",
    ("eo-u36", "presiserer", "eo-u16"): "E13 i EO-U39, svar 4 A 05.11, OV-U92 (b), #1534",
    ("eo-u37", "snevrer inn", "eo-u16"): "E13 i EO-U39, svar 4 A 05.11, OV-U92 (b), #1534",
    ("vs-u65", "bygger på", "hf-u25"): "svar 5 A 05.11 og README-regelen (svar 4 A 04.11), orkestratoren 12.11, #1534",
    ("gr-u22", "endrer", "gr-u2"): "E2 i GR-U40, svar 1 A 14.11, OV-U92 (b), #1534",
    ("gr-u22", "snevrer inn", "ka-u22"): "E3 i GR-U40, svar 1 A og 3 A 14.11, OV-U92 (b), #1534",
    ("ov-u55", "snevrer inn", "mm-u21"): "E4 i GR-U40, svar 1 A 14.11, OV-U92 (b), #1534",
    ("mm-u34", "endrer", "ov-u51"): "hovedregelen i MM-U55, svar 4 A 14.11, OV-U92 (b), #1534",
    ("mm-u34", "endrer", "ka-u26"): "OV-U96, svar A 14.11, OV-U92 (b), #1534",
    ("mm-u34", "endrer", "ka-u28"): "OV-U96, svar A 14.11, OV-U92 (b), #1534",
    ("mm-u34", "endrer", "ov-u48"): "OV-U96, svar A 14.11, OV-U92 (b), #1534",
    ("mm-u34", "endrer", "ov-u49"): "OV-U96, svar A 14.11, OV-U92 (b), #1534",
    ("gr-u10", "presiserer", "gr-u2"): "OV-U96, svar A 14.11, OV-U92 (b), #1534",
    ("hf-u9", "presiserer", "gr-u2"): "OV-U96, svar A 14.11, OV-U92 (b), #1534",
    ("gr-u7", "presiserer", "ka-u5"): "OV-U96, svar A 14.11, OV-U92 (b), #1534",
    ("mm-u30", "presiserer", "mm-u29"): "OV-U96, svar A 14.11, OV-U92 (b), #1534",
    ("ov-u43", "presiserer", "mm-u28"): "OV-U96, svar A 14.11, OV-U92 (b), #1534",
}


def forhold_fjernet_feil(register: dict, liste: dict | None = None) -> list[str]:
    """En rad i FORHOLD_FJERNET_ETTER_MERGE uten kilde med issue, med en post som ikke finnes,
    eller med et forhold som fortsatt står i registeret."""
    liste = FORHOLD_FJERNET_ETTER_MERGE if liste is None else liste
    etter_navn = {anker(p): p for p in poster(register) if anker(p)}
    feil = []
    for (post, art, vedtak), kilde in sorted(liste.items()):
        rad = f"FORHOLD_FJERNET_ETTER_MERGE: {post} {art} {vedtak}"
        if not re.search(r"#\d+", kilde):
            feil.append(f"{rad}: kilden må ha issuet")
        if post not in etter_navn or vedtak not in etter_navn:
            feil.append(f"{rad}: posten eller vedtaket finnes ikke i registeret")
        elif {"art": art, "vedtak": vedtak} in etter_navn[post].get("forhold", []):
            feil.append(f"{rad}: forholdet står fortsatt i registeret; fjern forholdet eller raden")
    return feil


def _lenke_fjernet_med_forhold(anker_: str | None, lenke: str) -> bool:
    maal = lenke[lenke.index("(#") + 2 : -1]
    par = {(post, vedtak) for post, _, vedtak in FORHOLD_FJERNET_ETTER_MERGE}
    return (anker_, maal) in par or (maal, anker_) in par


def _forhold_etter_merge(id_: str, gammel: dict, naa: dict) -> list[str]:
    """Etter merge kan en post få forholdene i FORHOLD_ETTER_MERGE, og et forhold kan bli
    «opphever» eller «samler» når et senere vedtak har tatt innholdet (svar 14 i PR #1537).
    Ellers står forholdene, unntatt dem i FORHOLD_FOERT_ETTER_MERGE, og forholdene i
    FORHOLD_FJERNET_ETTER_MERGE kan fjernes."""
    foer = collections.Counter((f["art"], f["vedtak"]) for f in gammel.get("forhold", []))
    etter = collections.Counter((f["art"], f["vedtak"]) for f in naa.get("forhold", []))
    lagt_til, borte = etter - foer, foer - etter
    feil = [
        f"{id_}: forholdet «{art} {a}» er lagt til etter merge; bare "
        f"{', '.join(sorted(FORHOLD_ETTER_MERGE))} kan legges til"
        for art, a in lagt_til
        if art not in FORHOLD_ETTER_MERGE
        and (id_.lower(), art, a) not in FORHOLD_FOERT_ETTER_MERGE
    ]
    # Et «opphever» står: blir det «samler», gjelder det opphevede vedtaket igjen.
    erstattet = {a for art, a in lagt_til if art in ("opphever", "samler")}
    feil += [
        f"{id_}: forholdet «{art} {a}» er fjernet etter merge"
        for art, a in borte
        if (a not in erstattet or art == "opphever")
        and (id_.lower(), art, a) not in FORHOLD_FJERNET_ETTER_MERGE
    ]
    return feil


# Byggestatus ført for hånd, med stor forbokstav: «Ikke bygget», «Delvis bygget», «Del 2
# bygget» og «Bygget». «Sperren er ikke bygget» gjelder en del av vedtaket, og «Bygges i
# #411» viser til issuet; ingen av dem er status (#1021).
BYGGESTATUS = re.compile(r"(?<![\w-])(?:(?:Ikke|Delvis|Del \d+) bygget|Bygget)(?![\w-])")


def byggestatus_i(folge: str) -> list[str]:
    """Byggestatusen Følge sier, i rekkefølgen den står."""
    return BYGGESTATUS.findall(" ".join(folge.split()))


def ny_byggestatus(gammel_register: dict, register: dict) -> list[str]:
    """Byggestatus lagt til i `folge` etter main. Den lages av docs/verktoy/byggestatus.py
    av koden og issuene (oppdragsgiver 20.10, #1021); teksten som står der fra før, blir
    stående."""

    def noekkel(p: dict) -> str:
        """En importert rad kan få et anker (svar 14 i PR #1537), så den kjennes på teksten."""
        return p["id"] if er_ny(p) else linje(p["vedtak"])

    gamle = {
        noekkel(p): collections.Counter(byggestatus_i(p.get("folge", "")))
        for p in poster(gammel_register)
    }
    return [
        f"{etikett(p)}: byggestatus ført for hånd i folge («{next(iter(ny))}»); "
        "den lages av docs/verktoy/byggestatus.py"
        for p in poster(register)
        if (
            ny := collections.Counter(byggestatus_i(p.get("folge", "")))
            - gamle.get(noekkel(p), collections.Counter())
        )
    ]


def historiske_feil(register: dict, plan: str, commit: str | None) -> list[str]:
    """Kontrollene av hovedplanen og registeret, mot main når commiten finnes. Tom når alt holder.

    `plan` er hovedplanen. Et anker står én gang i den og vedtaksfila til sammen, så en lenke
    til det kan skrives om entydig. 3.1 på main er registeret der i logisk form: vakttesten
    holdt 3.1, og senere vedtaksfila, lik det. Uten commit prøves bare de doble ankrene og at
    sitatene står i posten.
    """
    alle_ankre = doble_ankre(plan + "\n" + vedtaksfil(register))
    gammel_plan = git_fil(commit, HOVEDPLAN_I_GIT) if commit else None
    gammel_tekst = git_fil(commit, REGISTER.relative_to(ROT).as_posix()) if commit else None
    if gammel_plan is None or gammel_tekst is None:
        return alle_ankre + sitatfeil(register, kilder_paa(None))
    gammel_register = tomllib.loads(gammel_tekst)
    gammel = logisk(gammel_register)
    ny = logisk(register)
    merget = frozenset(p["id"] for p in _nye(gammel_register))
    return (
        alle_ankre
        + endrede_rader(gammel, ny)
        + endret_rundt_vedtakene(
            gammel, ny, frozenset(anker(p) for p in _nye(register))
        )
        + mot_grunnlag(
            register,
            gammel,
            gammel_register,
            "\n".join([gammel_plan, git_fil(commit, ARKIV_I_GIT) or ""]),
        )
        + sitatfeil(register, kilder_paa(commit), merget)
        + ny_byggestatus(gammel_register, register)
    )


# --------------------------------------------------------------------------
# Oppslag: én post eller en kjede ordrett, uten å lese hele registeret
# --------------------------------------------------------------------------


def finn(register: dict, navn: str) -> dict | None:
    """Posten med ankeret eller etiketten `navn`, uten hensyn til store og små bokstaver."""
    navn = navn.strip().lower()
    return next(
        (
            p
            for p in poster(register)
            if anker(p) == navn or etikett(p).lower() == navn
        ),
        None,
    )


# Forholdene som tar innholdet i et vedtak videre til et nyere. Kjeden følger dem til
# vedtakene som gjelder nå; de andre forholdene tas med ett ledd fra vedtaket som slås opp.
ERSTATTER = {"endrer", "opphever", "samler"}


def kjede(register: dict, post: dict) -> list[tuple[dict, str, dict]]:
    """Forholdene posten henger sammen med, som (posten med forholdet, arten, vedtaket det
    gjelder): hvert forhold til eller fra posten, og videre framover bare forholdene i
    ERSTATTER, så kjeden ender i vedtakene som gjelder nå. Bakover tas bare ett ledd; et eldre
    vedtak slås opp for seg."""
    ps = poster(register)
    alle = {anker(p): p for p in ps if anker(p)}
    kanter = [
        (p, f["art"], alle[f["vedtak"]])
        for p in ps
        for f in p.get("forhold", [])
        if f["vedtak"] in alle
    ]
    funnet = [k for k in kanter if k[0] is post or k[2] is post]
    sett, stabel = {id(post)}, [post]
    while stabel:
        q = stabel.pop()
        for k in kanter:
            if k[2] is not q or k[1] not in ERSTATTER:
                continue
            if not any(k is f for f in funnet):
                funnet.append(k)
            if id(k[0]) not in sett:
                sett.add(id(k[0]))
                stabel.append(k[0])
    return sorted(
        funnet,
        key=lambda k: (_dato_eller_tidlig(k[0].get("dato")), etikett(k[0]), k[1], etikett(k[2])),
    )


def vis(
    post: dict, register: dict, ix: Indeks | None = None, ankre: set[str] | None = None
) -> str:
    """Raden slik vedtaksfila har den, med lenkene skrevet om som der, én celle per linje og
    uten ankeret. `ankre` er ankrene i vedtaksfila, også dem i teksten mellom tabellene."""
    ix = ix if isinstance(ix, Indeks) else indeks(register)
    if ankre is None:
        ankre = set(ankre_i(markdown(register, klasse=True)))
    beslutning = re.sub(r'^<a id="[^"]+"></a>', "", vedtakscelle(post))
    tekst = (
        f"## {etikett(post)}\n"
        f"Beslutning: {beslutning}\n"
        f"Klasse: {klassecelle(post, ix)}\n"
        f"Vedtatt: {vedtattcelle(post)}\n"
        f"Følge: {folgecelle(post, register, ix)}\n"
    )
    return lenker_i_vedtaksfila(tekst, ankre)


def oppslag(register: dict, navn: list[str], kjede_fra: str | None) -> int:
    """`--vis` skriver radene ordrett. `--kjede` skriver bare forholdene, med merke for et
    vedtak som er opphevet eller samlet; radene hentes med `--vis`, så svaret holdes lite."""
    mangler = [n for n in [*navn, *([kjede_fra] if kjede_fra else [])] if not finn(register, n)]
    if mangler:
        print("Finnes ikke i registeret:", *mangler, sep="\n  ")
        return 1
    if kjede_fra:
        start = finn(register, kjede_fra)
        opphevet, samlet = opphevet_og_samlet(register)

        def navn_med_merke(p: dict) -> str:
            merke = (
                " (opphevet)" if anker(p) in opphevet else " (samlet)" if anker(p) in samlet else ""
            )
            return etikett(p) + merke

        forhold = kjede(register, start)
        print(f"Kjeden fra {navn_med_merke(start)}: {len(forhold)} forhold")
        for p, art, v in forhold:
            dato = f", {_dato(p['dato'])}" if p.get("dato") else ""
            print(f"  {navn_med_merke(p)} {art} {navn_med_merke(v)}{dato}")
    if navn:
        ix = indeks(register)
        ankre = set(ankre_i(markdown(register, klasse=True)))
        print("\n".join(vis(finn(register, n), register, ix, ankre) for n in navn), end="")
    return 0


# --------------------------------------------------------------------------
# Regelen som gjelder nå: --gjeldende og --maaling (#2727)
# --------------------------------------------------------------------------

# Posten sier selv i Følge hvor teksten til et samlevedtak står under tabellen.
BLOKK_I_FOLGE = re.compile(r"Teksten står under tabellen, i \[[^\]]*\]\(#([^)\s]+)\)")
OVERSKRIFT_MED_ANKER = re.compile(r'^(#+) <a id="([^"]+)"></a>', re.MULTILINE)
OVERSKRIFT_I_TEKST = re.compile(r"^(#+) ", re.MULTILINE)
ID_I_OVERSKRIFT = re.compile(r"\(([A-ZÆØÅ]+(?:-[A-Z0-9]+)+)\)\s*$")
# Samlevedtakene med teksten i den valgte teksten i posten, ikke i en blokk under tabellen.
SAMLEVEDTAK_MED_TEKSTEN_I_POSTEN = frozenset({"hf-u24", "ka-u50", "mm-u48", "mm-u49", "ov-u91"})
# Spørsmålet tas med når den valgte teksten svarer på det og ikke kan leses alene: den
# begynner med «Ja», «Nei» eller «Som» (et annet alternativ), eller er kortere enn KORT_SVAR.
SVARER_PAA_SPORSMALET = re.compile(r"(?:Ja|Nei|Som)\b")
KORT_SVAR = 80


def _navn(p: dict) -> str:
    return anker(p) or etikett(p)


def blokkene(register: dict) -> dict[str, list[str]]:
    """Blokkene i `etter` etter ankeret i overskriften: fra overskriften til neste overskrift
    på samme eller høyere nivå i gruppen."""
    ut: dict[str, list[str]] = {}
    for g in register["gruppe"]:
        etter = g.get("etter", "")
        alle = list(OVERSKRIFT_I_TEKST.finditer(etter))
        for m in OVERSKRIFT_MED_ANKER.finditer(etter):
            nivaa = len(m.group(1))
            slutt = next(
                (n.start() for n in alle if n.start() > m.start() and len(n.group(1)) <= nivaa),
                len(etter),
            )
            ut.setdefault(m.group(2), []).append(etter[m.start() : slutt].rstrip() + "\n")
    return ut


def blokkankre(post: dict) -> list[str]:
    """Ankrene til blokkene posten sier at teksten står i."""
    return list(dict.fromkeys(BLOKK_I_FOLGE.findall(linje(post.get("folge", "")))))


def er_samlevedtak(post: dict) -> bool:
    """En post som samler, eller som har teksten i en blokk under tabellen, som en ny versjon
    av et samlevedtak som opphever den forrige (HF-U29)."""
    return any(f["art"] == "samler" for f in post.get("forhold", [])) or bool(blokkankre(post))


def blokken(post: dict, blokker: dict[str, list[str]]) -> str | None:
    """Blokken til et samlevedtak, når posten viser til nøyaktig én som finnes nøyaktig én gang."""
    ankre = blokkankre(post)
    if len(ankre) == 1 and len(blokker.get(ankre[0], [])) == 1:
        return blokker[ankre[0]][0]
    return None


def blokkfeil(register: dict) -> list[str]:
    """Et samlevedtak som ikke er opphevet, har en entydig blokk under tabellen eller teksten i
    posten (SAMLEVEDTAK_MED_TEKSTEN_I_POSTEN), så --gjeldende finner regelteksten (#2727)."""
    opphevet, _ = opphevet_og_samlet(register)
    blokker = blokkene(register)
    feil = []
    samlevedtak = {_navn(p): p for p in poster(register) if er_samlevedtak(p)}
    for navn in sorted(SAMLEVEDTAK_MED_TEKSTEN_I_POSTEN - samlevedtak.keys()):
        feil.append(f"{navn} står i SAMLEVEDTAK_MED_TEKSTEN_I_POSTEN, men er ikke et samlevedtak")
    for navn, p in samlevedtak.items():
        if navn in opphevet:
            continue
        ankre = blokkankre(p)
        if navn in SAMLEVEDTAK_MED_TEKSTEN_I_POSTEN:
            if ankre:
                feil.append(
                    f"{etikett(p)}: viser til blokken #{ankre[0]} og står i "
                    "SAMLEVEDTAK_MED_TEKSTEN_I_POSTEN; ta den ut av lista"
                )
            continue
        if len(ankre) != 1:
            feil.append(
                f"{etikett(p)}: samlevedtaket har verken teksten i posten eller én blokk under "
                "tabellen; skriv «Teksten står under tabellen, i [tittel](#anker)» i folge"
                if not ankre
                else f"{etikett(p)}: Følge viser til flere blokker: {', '.join(ankre)}"
            )
            continue
        funnet = blokker.get(ankre[0], [])
        if len(funnet) != 1:
            feil.append(
                f"{etikett(p)}: blokken #{ankre[0]} står {len(funnet)} ganger under tabellene"
            )
            continue
        m = ID_I_OVERSKRIFT.search(funnet[0].split("\n", 1)[0])
        if m and m.group(1) != etikett(p):
            feil.append(f"{etikett(p)}: overskriften til blokken #{ankre[0]} har {m.group(1)}")
    return feil


class Graf:
    """Forholdene mellom postene begge veier, og om hver post gjelder, regnet én gang for
    mange oppslag."""

    def __init__(self, register: dict):
        ps = poster(register)
        alle = {anker(p): p for p in ps if anker(p)}
        self.inn: dict[int, list[tuple[dict, str]]] = collections.defaultdict(list)
        self.ut: dict[int, list[tuple[str, dict]]] = collections.defaultdict(list)
        for p in ps:
            for f in p.get("forhold", []):
                if (v := alle.get(f["vedtak"])) is not None:
                    self.inn[id(v)].append((p, f["art"]))
                    self.ut[id(p)].append((f["art"], v))
        self.opphevet, self.samlet = opphevet_og_samlet(register)
        self.blokker = blokkene(register)
        self.uleste = [
            (p, ledd) for p in ps if not er_ny(p) for ledd in les_forhold(p["folge"])[1]
        ]

    def gjelder(self, p: dict) -> bool:
        return _navn(p) not in self.opphevet and _navn(p) not in self.samlet

    def status(self, p: dict) -> str:
        return (
            "opphevet" if _navn(p) in self.opphevet
            else "samlet" if _navn(p) in self.samlet
            else "gjeldende"
        )

    def etterfoelgere(self, q: dict) -> list[tuple[dict, str]]:
        """Postene som tar innholdet i q videre: hvert samlevedtak som samler eller opphever det."""
        return [
            (p, art)
            for p, art in self.inn[id(q)]
            if art == "samler" or (art == "opphever" and er_samlevedtak(p))
        ]


class Svar:
    """Svaret fra --gjeldende for én post."""

    def __init__(self, post: dict):
        self.post = post
        self.maal: list[dict] = []
        self.vei: list[tuple[dict, str, dict]] = []
        self.falt_bort: list[tuple[dict, list[dict]]] = []
        self.forgjengere: list[dict] = []
        self.tillegg: list[tuple[dict, str, dict]] = []
        # (samlevedtaket, arten, posten det gjelder, tillegget det har samlet eller None)
        self.nevnt: list[tuple[dict, str, dict, dict | None]] = []
        self.usikker: list[str] = []

    def poster(self) -> list[dict]:
        """Postene svaret har teksten til."""
        return self.maal + [p for p, _, _ in self.tillegg]


def _fram(g: Graf, post: dict, svar: Svar) -> Svar:
    """Fører inn i svar postene innholdet er tatt videre til, veien dit og det som er falt bort."""
    sett, koe = set(), [post]
    while koe:
        q = koe.pop(0)
        if id(q) in sett:
            continue
        sett.add(id(q))
        if g.gjelder(q):
            svar.maal.append(q)
            continue
        neste = g.etterfoelgere(q)
        if not neste:
            svar.falt_bort.append((q, [p for p, art in g.inn[id(q)] if art == "opphever"]))
        for p, art in neste:
            svar.vei.append((p, art, q))
            koe.append(p)
    return svar


def gjeldende(register: dict, post: dict, graf: Graf | None = None) -> Svar:
    """Regelen som gjelder nå for posten (#2727): postene innholdet er tatt videre til gjennom
    `samler`, og `opphever` fra et samlevedtak, fram til poster som verken er opphevet eller
    samlet, og de gjeldende postene som endrer, presiserer, utvider eller snevrer inn dem eller
    en forgjenger, fulgt framover. Et annet samlevedtak blant tilleggene nevnes bare, også det
    et tillegg er samlet i."""
    g = graf or Graf(register)
    svar = Svar(post)
    _fram(g, post, svar)

    forgjengere = {id(q): q for _, _, q in svar.vei}
    for t in svar.maal:
        for art, q in g.ut[id(t)]:
            if art == "samler" or (art == "opphever" and er_samlevedtak(t)):
                forgjengere.setdefault(id(q), q)
    svar.forgjengere = [q for q in forgjengere.values() if not any(q is m for m in svar.maal)]

    vist = {id(p) for p in svar.maal} | set(forgjengere)
    koe = svar.maal + svar.forgjengere
    while koe:
        x = koe.pop(0)
        for p, art in sorted(
            g.inn[id(x)], key=lambda t: (_dato_eller_tidlig(t[0].get("dato")), etikett(t[0]))
        ):
            if art not in ENDRINGER or id(p) in vist:
                continue
            vist.add(id(p))
            if not g.gjelder(p):
                for m in _fram(g, p, Svar(p)).maal:
                    if id(m) not in vist:
                        vist.add(id(m))
                        svar.nevnt.append((m, art, x, p))
                continue
            if er_samlevedtak(p):
                svar.nevnt.append((p, art, x, None))
                continue
            svar.tillegg.append((p, art, x))
            koe.append(p)

    for p in svar.poster():
        if (
            er_samlevedtak(p)
            and _navn(p) not in SAMLEVEDTAK_MED_TEKSTEN_I_POSTEN
            and blokken(p, g.blokker) is None
        ):
            svar.usikker.append(f"{etikett(p)}: blokken med teksten til samlevedtaket lar seg ikke finne")
    i_svaret = {id(p) for p in svar.poster()}
    kjent = {anker(p) for p in svar.maal + svar.forgjengere + [t for t, _, _ in svar.tillegg] if anker(p)}
    for p, ledd in g.uleste:
        if id(p) in i_svaret:
            svar.usikker.append(f"{etikett(p)}: Følge sier med ord, uten forhold: «{ledd}»")
        elif g.gjelder(p):
            nevner = {a.lower() for a in HENVISNING.findall(ledd)} | set(
                re.findall(r"\]\(#([^)]+)\)", ledd)
            )
            if nevner & kjent and anker(p) not in kjent:
                svar.usikker.append(
                    f"{etikett(p)} (gjeldende): Følge nevner {', '.join(sorted(a.upper() for a in nevner & kjent))} "
                    f"med ord, uten forhold: «{ledd}»"
                )
    return svar


def _sporsmal_trengs(post: dict) -> bool:
    if not er_ny(post):
        return False
    tekst = linje(_valgt(post)["tekst"]).strip()
    return bool(SVARER_PAA_SPORSMALET.match(tekst)) or len(tekst) < KORT_SVAR


def _med_status(ps: list[dict], g: Graf) -> str:
    return _liste_med_og([f"{etikett(p)} ({g.status(p)})" for p in ps])


def _postteksten(post: dict, g: Graf, ix: Indeks, overskrift: str) -> str:
    """Klassen, vedtatt, det valgte alternativet uten de forkastede, spørsmålet der svaret ikke
    kan leses alene, og blokken til et samlevedtak."""
    beslutning = (
        f"{post['id']}: {linje(_valgt(post)['tekst'])}" if er_ny(post) else linje(post["vedtak"])
    )
    deler = [
        f"## {overskrift}",
        f"Klasse: {klassecelle(post, ix)}",
        f"Vedtatt: {vedtattcelle(post)}",
        f"Beslutning: {beslutning}",
    ]
    if _sporsmal_trengs(post):
        deler.append(f"Spørsmål: {linje(post['sporsmal']).strip()}")
    if er_samlevedtak(post) and (blokk := blokken(post, g.blokker)):
        deler.append(f"Teksten står under tabellen:\n\n{blokk}")
    return "\n".join(deler) + "\n"


def gjeldende_tekst(
    svar: Svar, g: Graf, ix: Indeks, ankre: set[str], vist: set[int] | None = None
) -> str:
    """Svaret som tekst. En post som står i `vist`, er skrevet tidligere i samme kjøring og
    skrives ikke på nytt."""
    vist = set() if vist is None else vist
    p = svar.post
    samlet_i = [s for s, art in g.inn[id(p)] if art == "samler"]
    opphevet_av = [s for s, art in g.inn[id(p)] if art == "opphever"]
    status = g.status(p)
    if samlet_i or opphevet_av:
        status = "; ".join(
            ([f"samlet i {_med_status(samlet_i, g)}"] if samlet_i else [])
            + ([f"opphevet av {_med_status(opphevet_av, g)}"] if opphevet_av else [])
        )
        if g.gjelder(p):
            status = f"gjeldende ({status})"
    deler = [f"# {etikett(p)}: {status}\n"]
    if svar.vei:
        deler.append(
            "Fulgt: " + "; ".join(f"{etikett(a)} {art} {etikett(b)}" for a, art, b in svar.vei) + "\n"
        )
    for q, av in svar.falt_bort:
        deler.append(
            f"Regelen i {etikett(q)} er falt bort: opphevet av {_med_status(av, g)}, uten at innholdet "
            "er samlet. Slå opp den som opphevet, for det som gjelder i stedet.\n"
        )
    if svar.maal:
        deler.append(f"Gjelder nå: {_liste_med_og([etikett(m) for m in svar.maal])}\n")
    for m in svar.maal:
        deler.append(f"## {etikett(m)}\nStår over.\n" if id(m) in vist else _postteksten(m, g, ix, etikett(m)))
        vist.add(id(m))
    for t, art, v in svar.tillegg:
        overskrift = f"Tillegg: {etikett(t)} {art} {etikett(v)}"
        if id(v) not in {id(m) for m in svar.poster()}:
            overskrift += f" ({g.status(v)})"
        deler.append(f"## {overskrift}\nStår over.\n" if id(t) in vist else _postteksten(t, g, ix, overskrift))
        vist.add(id(t))
    if svar.nevnt:
        deler.append(
            "## Andre samlevedtak, slås opp for seg\n"
            + "".join(
                f"- {etikett(s)} {art} {etikett(v)}\n"
                if via is None
                else f"- {etikett(s)}, som har tatt inn {etikett(via)}, som {art} {etikett(v)}\n"
                for s, art, v, via in svar.nevnt
            )
        )
    if svar.usikker:
        deler.append("## Usikker dekning\n" + "".join(f"- {u}\n" for u in svar.usikker))
    return lenker_i_vedtaksfila("\n".join(deler), ankre)


def _henvisningene():
    """vedtakshenvisninger.py, som laster denne modulen, og derfor lastes først ved bruk."""
    if "verktoy.laster" not in sys.modules:
        sys.path.append(str(pathlib.Path(__file__).resolve().parents[1]))
    from verktoy.laster import last

    return last("vedtakshenvisninger")


def poster_for_id(register: dict, navn: str, vh=None) -> list[dict]:
    """Postene en ID er vedtaket for: posten med ankeret eller etiketten, ellers radene med en
    B-ID foran i etiketten, som B-13 (vedtaks_ider i vedtakshenvisninger.py)."""
    if p := finn(register, navn):
        return [p]
    vh = vh or _henvisningene()
    return [p for p in poster(register) if navn.strip().upper() in vh.vedtaks_ider(p)]


class Oppslag:
    """Det som trengs for mange oppslag med --gjeldende, regnet én gang."""

    def __init__(self, register: dict, plan: str | None = None):
        self.register = register
        self.graf = Graf(register)
        self.ix = indeks(register)
        self.ankre = set(ankre_i(markdown(register, klasse=True)))
        self.vh = _henvisningene()
        plan = plan if plan is not None else HOVEDPLAN.read_text(encoding="utf-8")
        self.aapne = self.vh.aapne_beslutninger(plan)
        self.avgjorte = self.vh.avgjorte_beslutninger(plan)

    def svar(self, navn: str, vist: set[int] | None = None) -> tuple[str | None, list[Svar]]:
        """Teksten og svarene for ID-en, eller (None, []) når den verken er en post eller en
        B-ID i 3.4."""
        ps = poster_for_id(self.register, navn, self.vh)
        if not ps:
            b = navn.strip().upper()
            if b in self.aapne:
                return f"# {b}: åpen beslutning i 3.4 i hovedplanen, ikke en post i registeret\n", []
            if b in self.avgjorte:
                tekst = (
                    f"# {b}: avgjort i 3.4 i hovedplanen, som viser til vedtakene som avgjorde "
                    "den; ikke en post i registeret\n"
                )
                return tekst, []
            return None, []
        svarene = [gjeldende(self.register, p, self.graf) for p in ps]
        tekst = "\n".join(gjeldende_tekst(s, self.graf, self.ix, self.ankre, vist) for s in svarene)
        if len(ps) > 1:
            tekst = f"# {navn.strip().upper()}: vedtaket for {len(ps)} rader\n\n{tekst}"
        return tekst, svarene


def oppslag_gjeldende(register: dict, navn: list[str]) -> int:
    o = Oppslag(register)
    vist: set[int] = set()
    tekster, mangler = [], []
    for n in navn:
        tekst, _ = o.svar(n, vist)
        if tekst is None:
            mangler.append(n)
        else:
            tekster.append(tekst)
    if mangler:
        print("Finnes ikke i registeret:", *mangler, sep="\n  ")
        return 1
    print("\n".join(tekster), end="")
    return 0


STOERRELSER = ((5_000, "under 5 kB"), (20_000, "5–20 kB"), (50_000, "20–50 kB"), (100_000, "50–100 kB"))
ANTALL = ((0, "0 poster"), (1, "1 post"), (3, "2–3 poster"), (10, "4–10 poster"))


def stoerrelsesklasse(byte: int) -> str:
    return next((navn for grense, navn in STOERRELSER if byte < grense), "100 kB eller mer")


def antallsklasse(antall: int) -> str:
    return next((navn for grense, navn in ANTALL if antall <= grense), "over 10 poster")


def maaling(register: dict, plan: str | None = None) -> tuple[list[tuple[str, int, int, str]], list[str]]:
    """For hver vedtaks-ID det vises til i kjerne/, server/ og src/: størrelsen på svaret fra
    --gjeldende i byte, antall poster med tekst i det, og statusen. Og ID-ene uten svar."""
    o = Oppslag(register, plan)
    ider = sorted({i for _, t in o.vh.filer() for i in o.vh.HENVISNING.findall(t)})
    rader, uten_svar = [], []
    for i in ider:
        tekst, svarene = o.svar(i)
        if not tekst:
            uten_svar.append(i)
            continue
        status = _liste_med_og(
            sorted({"falt bort" if not s.maal else o.graf.status(s.post) for s in svarene})
        ) or "beslutning i 3.4"
        antall = len({id(p) for s in svarene for p in s.poster()})
        rader.append((i, len(tekst.encode("utf-8")), antall, status))
    return rader, uten_svar


def _tall(n: int) -> str:
    return f"{n:,}".replace(",", " ")


def maaling_tekst(rader: list[tuple[str, int, int, str]], uten_svar: list[str]) -> str:
    if not rader:
        return "Ingen vedtaks-ID har svar fra --gjeldende.\nUten svar: " + ", ".join(uten_svar) + "\n"
    stoerrelser = sorted(r[1] for r in rader)
    deler = [
        f"{len(rader)} vedtaks-ID-er i kjerne/, server/ og src/ har svar fra --gjeldende.",
        (
            f"Størrelsen: median {_tall(stoerrelser[len(stoerrelser) // 2])} byte, største "
            f"{_tall(stoerrelser[-1])} byte, til sammen {_tall(sum(stoerrelser))} byte."
        ),
        "",
        "Fordelingen etter størrelse:",
    ]
    for navn in [n for _, n in STOERRELSER] + ["100 kB eller mer"]:
        deler.append(f"  {navn}: {sum(1 for r in rader if stoerrelsesklasse(r[1]) == navn)}")
    deler.append("Fordelingen etter antall poster med tekst:")
    for navn in [n for _, n in ANTALL] + ["over 10 poster"]:
        deler.append(f"  {navn}: {sum(1 for r in rader if antallsklasse(r[2]) == navn)}")
    deler.append("Fordelingen etter status:")
    for status, n in collections.Counter(r[3] for r in rader).most_common():
        deler.append(f"  {status}: {n}")
    if uten_svar:
        deler.append("Uten svar: " + ", ".join(uten_svar))
    deler += ["", "ID, byte, poster, status:"]
    deler += [f"  {i} {b} {n} {s}" for i, b, n, s in sorted(rader, key=lambda r: (-r[1], r[0]))]
    return "\n".join(deler) + "\n"


def main() -> int:
    tolk = argparse.ArgumentParser(description=__doc__.split("\n\n")[0])
    tolk.add_argument(
        "--sjekk", action="store_true", help="kontroller bare, skriv ingenting"
    )
    tolk.add_argument(
        "--forhold",
        action="store_true",
        help="list forholdene i de importerte postene som står bare én vei og det som ikke "
        "leses, og kontroller forholdene",
    )
    tolk.add_argument(
        "--vis",
        nargs="+",
        metavar="ID",
        help="skriv radene for vedtakene ordrett, slik vedtaksfila har dem",
    )
    tolk.add_argument(
        "--kjede",
        metavar="ID",
        help="list forholdene til og fra vedtaket, og videre framover det som endrer, "
        "opphever eller samler det, med merke for det som er opphevet eller samlet",
    )
    tolk.add_argument(
        "--gjeldende",
        nargs="+",
        metavar="ID",
        help="skriv regelen som gjelder nå: postene innholdet er samlet i, teksten, også blokken "
        "til et samlevedtak, tilleggene og det dekningen er usikker for",
    )
    tolk.add_argument(
        "--maaling",
        action="store_true",
        help="skriv størrelsen på svaret fra --gjeldende og antall poster i det for hver "
        "vedtaks-ID i kjerne/, server/ og src/, med fordelingen",
    )
    valg = tolk.parse_args()

    oppslagene = [v for v in (valg.vis, valg.kjede, valg.gjeldende, valg.maaling) if v]
    if oppslagene and (valg.sjekk or valg.forhold):
        tolk.error(
            "--vis, --kjede, --gjeldende og --maaling er oppslag og kan ikke kombineres med "
            "--sjekk eller --forhold"
        )
    if len(oppslagene) > 1 and (valg.gjeldende or valg.maaling):
        tolk.error("--gjeldende og --maaling kjøres hver for seg")
    register = les()
    if valg.gjeldende:
        return oppslag_gjeldende(register, valg.gjeldende)
    if valg.maaling:
        print(maaling_tekst(*maaling(register)), end="")
        return 0
    if valg.vis or valg.kjede:
        return oppslag(register, valg.vis or [], valg.kjede)
    plan = HOVEDPLAN.read_text(encoding="utf-8")
    feil = valider(register)
    if not feil and valg.forhold:
        forhold, avvik, _ = uttrykkelige_forhold(register)
        en_vei = _en_vei(poster(register), forhold)
        print(f"{len(forhold)} uttrykkelige forhold i de importerte postene")
        print(
            "Står bare én vei:",
            *(_en_vei_tekst(*v) for v in sorted(en_vei)),
            sep="\n  ",
        )
        print("Leses ikke:", *avvik, sep="\n  ")
        if feil := forholdfeil(register):
            print("Forholdene holder ikke:", *feil, sep="\n  ")
            return 1
        return 0
    if not feil:
        feil = (
            forholdfeil(register)
            + forhold_til_opphevet_feil(register)
            + forhold_fjernet_feil(register)
            + blokkfeil(register)
            + [
                f"{p['id']}: kodenavn i vedtaksteksten, {k}"
                for p in _nye(register)
                for k in kodenavn(p)
            ]
        )
    if feil:
        print("Registeret er ikke gyldig:", *feil, sep="\n  ")
        return 1
    ny = vedtaksfil(register)
    naa = VEDTAKSFIL.read_text(encoding="utf-8") if VEDTAKSFIL.exists() else None
    commit = grunnlag()
    if (
        commit is None
        or git_fil(commit, HOVEDPLAN_I_GIT) is None
        or git_fil(commit, REGISTER.relative_to(ROT).as_posix()) is None
    ):
        commit = None
        print(
            "Kontrollene mot main er hoppet over: historikken mangler. Kjør git fetch --unshallow origin main."
        )
    if ns_8407() is None:
        print(f"Sitatene fra NS 8407 er hoppet over: teksten mangler. {NS_8407_HJELP}")
    gammel_tekst = git_fil(commit, REGISTER.relative_to(ROT).as_posix()) if commit else None
    for v in varsler(register, tomllib.loads(gammel_tekst) if gammel_tekst else None):
        print(f"Varsel: {v}")
    feil = historiske_feil(register, plan, commit)
    if feil:
        print("Registeret eller planen holder ikke:", *feil, sep="\n  ")
        return 1
    if ny == naa:
        print(f"Vedtaksfila er lik registeret: {len(poster(register))} poster")
        return 0
    if valg.sjekk:
        print(
            "Vedtaksfila er ikke lik registeret. Kjør python3 docs/verktoy/vedtaksregister.py."
        )
        return 1
    VEDTAKSFIL.write_text(ny, encoding="utf-8")
    print(f"skrev {VEDTAKSFIL.relative_to(ROT)}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
