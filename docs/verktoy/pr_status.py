"""Statusen for en PR i noen få linjer, med en sluttlinje et skript kan lese (#2650).

Kjøres fra repo-roten:

    python3 docs/verktoy/pr_status.py 2647
    python3 docs/verktoy/pr_status.py 2647 --vent

Skriptet henter alt med `gh api` (REST), fordi GraphQL, `gh pr` og GitHub-MCP ikke
virker i skyøkta. De påkrevde jobbene leses fra regelsettet på `main`, og bare de
teller. En jobb kan ha flere kjøringer på samme commit. Statusen er den nyeste
kjøringen med navnet som ikke er avbrutt eller hoppet over. Finnes bare slike, er jobben
avbrutt og kan startes på nytt med run-ID-en.

Sluttlinjen og utgangskoden gjelder de påkrevde jobbene på head:

- `RØD` (1): en jobb har feilet;
- `VENTER` (3): en jobb kjører eller finnes ikke ennå på committen;
- `AVBRUTT` (4): en jobb er bare avbrutt eller hoppet over;
- `KLAR` (0): alle er grønne.

Utkast, etiketten `feilinnfoering` og avstanden til `main` står på linjene over
sluttlinjen og endrer den ikke. Utgangskode 2 er et kall som feilet.

`--vent` spør hvert 30. sekund, til jobbene finnes på committen og ingen av dem kjører,
og gir opp etter `--maks-minutter`.
"""

import argparse
import json
import re
import subprocess
import sys
import time
from collections.abc import Callable
from dataclasses import dataclass, field

REPO = "khjohns/endringsmeldinger"
ETIKETT_KJERNE = "feilinnfoering"
UTGANGSKODER = {"KLAR": 0, "RØD": 1, "VENTER": 3, "AVBRUTT": 4}
IKKE_TELLENDE = {"cancelled", "skipped"}
GRONNE = {"success", "neutral"}

Hent = Callable[[str], object]


class KallFeilet(Exception):
    pass


def gh_api(sti: str) -> object:
    svar = subprocess.run(
        ["gh", "api", sti], check=False, capture_output=True, text=True
    )
    if svar.returncode != 0:
        raise KallFeilet(f"gh api {sti}: {svar.stderr.strip() or svar.returncode}")
    return json.loads(svar.stdout)


def hent_sider(hent: Hent, sti: str, nokkel: str | None = None) -> list:
    """Alle sidene, med `per_page=100&page=N`, fordi `--paginate` kan stoppe etter
    første side (miljø-skillen)."""
    skille = "&" if "?" in sti else "?"
    alle: list = []
    side = 1
    while True:
        svar = hent(f"{sti}{skille}per_page=100&page={side}")
        rader = svar[nokkel] if nokkel else svar
        alle.extend(rader)
        if len(rader) < 100:
            return alle
        side += 1


def paakrevde_jobber(hent: Hent) -> list[str]:
    regler = hent(f"repos/{REPO}/rules/branches/main")
    navn: list[str] = []
    for regel in regler:
        if regel.get("type") != "required_status_checks":
            continue
        for sjekk in regel["parameters"]["required_status_checks"]:
            if sjekk["context"] not in navn:
                navn.append(sjekk["context"])
    return navn


def run_id(kjoering: dict) -> str | None:
    treff = re.search(r"/actions/runs/(\d+)/", kjoering.get("details_url") or "")
    return treff.group(1) if treff else None


@dataclass
class Jobb:
    navn: str
    tilstand: str  # grønn, rød, kjører, avbrutt eller mangler
    run_id: str | None = None
    job_id: int | None = None


def jobbstatus(navn: str, kjoeringer: list[dict]) -> Jobb:
    mine = [k for k in kjoeringer if k["name"] == navn]
    if not mine:
        return Jobb(navn, "mangler")
    tellende = [k for k in mine if k.get("conclusion") not in IKKE_TELLENDE]
    nyeste = max(tellende or mine, key=lambda k: k["id"])
    jobb = Jobb(navn, "", run_id(nyeste), nyeste["id"])
    if not tellende:
        jobb.tilstand = "avbrutt"
    elif nyeste["status"] != "completed":
        jobb.tilstand = "kjører"
    elif nyeste.get("conclusion") in GRONNE:
        jobb.tilstand = "grønn"
    else:
        jobb.tilstand = "rød"
    return jobb


@dataclass
class Status:
    nummer: int
    head: str
    merknader: list[str] = field(default_factory=list)
    jobber: list[Jobb] = field(default_factory=list)

    def av(self, tilstand: str) -> list[Jobb]:
        return [j for j in self.jobber if j.tilstand == tilstand]

    @property
    def sluttlinje(self) -> str:
        if self.av("rød"):
            return "RØD"
        if self.av("kjører") or self.av("mangler"):
            return "VENTER"
        if self.av("avbrutt"):
            return "AVBRUTT"
        return "KLAR"


def hent_status(nummer: int, hent: Hent) -> Status:
    pr = hent(f"repos/{REPO}/pulls/{nummer}")
    head = pr["head"]["sha"]
    status = Status(nummer, head)

    if pr.get("merged"):
        status.merknader.append("merget")
    elif pr["state"] != "open":
        status.merknader.append("lukket")
    if pr.get("draft"):
        status.merknader.append("utkast")

    filer = hent_sider(hent, f"repos/{REPO}/pulls/{nummer}/files")
    etiketter = {e["name"] for e in pr.get("labels", [])}
    if (
        any(f["filename"].startswith("kjerne/") for f in filer)
        and ETIKETT_KJERNE not in etiketter
    ):
        status.merknader.append(f"rører kjerne/ uten etiketten {ETIKETT_KJERNE}")

    if pr["state"] == "open":
        sammenligning = hent(f"repos/{REPO}/compare/{pr['base']['ref']}...{head}")
        bak = sammenligning.get("behind_by", 0)
        if bak:
            status.merknader.append(f"bak {pr['base']['ref']} med {bak} commits")

    kjoeringer = hent_sider(
        hent, f"repos/{REPO}/commits/{head}/check-runs", "check_runs"
    )
    status.jobber = [jobbstatus(n, kjoeringer) for n in paakrevde_jobber(hent)]
    return status


def _med_run(jobb: Jobb) -> str:
    return f"{jobb.navn} (run {jobb.run_id})" if jobb.run_id else jobb.navn


def linjer(status: Status) -> list[str]:
    hode = f"PR #{status.nummer}, head {status.head[:7]}"
    if status.merknader:
        hode += ": " + ", ".join(status.merknader)
    tall = ", ".join(
        f"{len(status.av(t))} {ord}"
        for t, ord in (
            ("grønn", "grønne"),
            ("rød", "røde"),
            ("kjører", "kjører"),
            ("avbrutt", "avbrutt"),
            ("mangler", "ikke startet"),
        )
        if status.av(t)
    )
    ut = [hode, f"påkrevde jobber: {tall or 'ingen i regelsettet'}"]
    for jobb in status.av("rød"):
        ut.append(f"rød: {_med_run(jobb)}, job {jobb.job_id}")
    if status.av("kjører"):
        ut.append("kjører: " + ", ".join(j.navn for j in status.av("kjører")))
    if status.av("mangler"):
        ut.append("ikke startet: " + ", ".join(j.navn for j in status.av("mangler")))
    per_run: dict[str | None, list[str]] = {}
    for jobb in status.av("avbrutt"):
        per_run.setdefault(jobb.run_id, []).append(jobb.navn)
    for rid, navn in per_run.items():
        if rid is None:
            ut.append("avbrutt, uten run-ID: " + ", ".join(navn))
        else:
            ut.append(
                f"avbrutt, kan startes på nytt: run {rid} ({', '.join(navn)}): "
                f"gh api -X POST repos/{REPO}/actions/runs/{rid}/rerun-failed-jobs"
            )
    ut.append(status.sluttlinje)
    return ut


def vent(
    nummer: int,
    hent: Hent,
    intervall: float,
    maks_sekunder: float,
    sov: Callable[[float], None] = time.sleep,
) -> Status:
    """Spør til de påkrevde jobbene finnes på head og ingen av dem kjører. Head hentes
    på nytt hver gang, så en ny push gir de nye jobbene."""
    brukt = 0.0
    while True:
        status = hent_status(nummer, hent)
        if status.sluttlinje != "VENTER" or brukt >= maks_sekunder:
            return status
        sov(intervall)
        brukt += intervall


def main(argv: list[str] | None = None, hent: Hent = gh_api) -> int:
    parser = argparse.ArgumentParser(
        description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter
    )
    parser.add_argument("nummer", type=int, help="PR-nummeret")
    parser.add_argument(
        "--vent",
        action="store_true",
        help="spør hvert 30. sekund til ingen påkrevd jobb venter",
    )
    parser.add_argument("--maks-minutter", type=float, default=60)
    args = parser.parse_args(argv)
    try:
        if args.vent:
            status = vent(args.nummer, hent, 30, args.maks_minutter * 60)
        else:
            status = hent_status(args.nummer, hent)
    except KallFeilet as feil:
        print(feil, file=sys.stderr)
        return 2
    print("\n".join(linjer(status)))
    return UTGANGSKODER[status.sluttlinje]


if __name__ == "__main__":
    sys.exit(main())
