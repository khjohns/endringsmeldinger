"""Commiten «Utrulling til Azure» ruller ut (#3361).

Forventningene er resultat 1–4 i #3361. Stegene fra arbeidsflyten kjøres i et eget
git-repo, med `azd` som en stubb som skriver kallene til en logg.
"""

import os
import re
import subprocess
from pathlib import Path

import pytest

ROT = Path(__file__).resolve().parents[3]
ARBEIDSFLYT = (ROT / ".github" / "workflows" / "utrulling.yml").read_text()
UTSJEKK = "Sjekk ut commiten som rulles ut"
FILTER = ".github/scripts/utrullingslogg.mjs"
HOOK = "infra/utrulling.sh"


def _steg(navn: str) -> str:
    """Skriptet i steget `navn`, uten innrykket."""
    treff = re.search(rf"- name: {re.escape(navn)}\n(?:(?!      - ).*\n)*?        run: \|\n((?:          .*\n|\n)+)", ARBEIDSFLYT)
    assert treff, navn
    return re.sub(r"^          ", "", treff[1], flags=re.MULTILINE)


def _git(repo: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@t", *args],
        cwd=repo, check=True, capture_output=True, text=True,
    ).stdout.strip()


def _commit(repo: Path, tekst: str) -> str:
    (repo / FILTER).write_text(tekst)
    _git(repo, "add", "-A")
    _git(repo, "commit", "-qm", tekst)
    return _git(repo, "rev-parse", "HEAD")


@pytest.fixture
def repo(tmp_path: Path) -> tuple[Path, dict[str, str]]:
    """`main` med en commit fra før hooken, en eldre og en nyeste, en merget og en umerget gren."""
    rot = tmp_path / "repo"
    (rot / FILTER).parent.mkdir(parents=True)
    _git(rot, "init", "-q", "-b", "main")
    uten_hook = _commit(rot, "uten hook")
    _git(rot, "checkout", "-q", "-b", "merget")
    (rot / HOOK).parent.mkdir()
    (rot / HOOK).write_text("")
    mellomcommit = _commit(rot, "mellomcommit")
    _commit(rot, "eldre")
    _git(rot, "checkout", "-q", "main")
    _git(rot, "merge", "-q", "--no-ff", "-m", "merge", "merget")
    eldre = _git(rot, "rev-parse", "HEAD")
    _git(rot, "checkout", "-q", "-b", "gren")
    umerget = _commit(rot, "umerget")
    _git(rot, "checkout", "-q", "main")
    nyeste = _commit(rot, "nyeste")
    _git(rot, "tag", "-a", "utgave", "-m", "utgave", eldre)
    return rot, {
        "uten_hook": uten_hook,
        "mellomcommit": mellomcommit,
        "eldre": eldre,
        "umerget": umerget,
        "nyeste": nyeste,
        "tagg": _git(rot, "rev-parse", "utgave"),
        "tre": _git(rot, "rev-parse", f"{eldre}^{{tree}}"),
    }


def _kjor(repo: Path, skript: str, **miljo: str) -> subprocess.CompletedProcess:
    return subprocess.run(
        ["bash", "-e", "-c", skript], cwd=repo, capture_output=True, text=True,
        env={
            **{k: v for k, v in os.environ.items() if not k.startswith("GIT")},
            "RUNNER_TEMP": str(repo.parent),
            "GITHUB_OUTPUT": str(repo.parent / "utdata"),
            **miljo,
        },
    )


def _utsjekk(repo: Path, onsket: str, nyeste: str) -> tuple[subprocess.CompletedProcess, str]:
    svar = _kjor(repo, _steg(UTSJEKK), ONSKET=onsket, GITHUB_SHA=nyeste, LC_ALL="C")
    utdata = repo.parent / "utdata"
    return svar, utdata.read_text() if utdata.exists() else ""


@pytest.mark.parametrize(("felt", "ventet"), [("", "nyeste"), ("eldre", "eldre"), ("nyeste", "nyeste")])
def test_commiten_i_feltet_sjekkes_ut_og_et_tomt_felt_gir_main(repo, felt: str, ventet: str):
    rot, sha = repo
    svar, utdata = _utsjekk(rot, sha.get(felt, ""), sha["nyeste"])
    assert svar.returncode == 0, svar.stdout + svar.stderr
    assert _git(rot, "rev-parse", "HEAD") == sha[ventet]
    assert utdata == f"commit={sha[ventet]}\n"
    assert _git(rot, "status", "--porcelain") == ""


def test_filteret_for_loggen_er_det_paa_main(repo):
    rot, sha = repo
    _utsjekk(rot, sha["eldre"], sha["nyeste"])
    assert (rot / FILTER).read_text() == "eldre"
    assert (rot.parent / "utrullingslogg.mjs").read_text() == "nyeste"


@pytest.mark.parametrize(
    "verdi",
    [
        "{eldre} ",
        " {eldre}",
        "{eldre}\n",
        "{eldre}\ncommit={umerget}",
        "{eldre_kort}",
        "{eldre_store}",
        "main",
        "utgave",
        "HEAD~1",
        " ",
        "--help",
        "$(touch innbrudd)",
        "`touch innbrudd`",
        '"; touch innbrudd; "',
        "'; touch innbrudd; '",
        "{eldre}; touch innbrudd",
    ],
)
def test_en_verdi_som_ikke_er_en_full_sha_avvises_uten_aa_kjoeres(repo, verdi: str):
    rot, sha = repo
    onsket = verdi.format(**sha, eldre_kort=sha["eldre"][:12], eldre_store="A" + sha["eldre"][1:].upper())
    svar, utdata = _utsjekk(rot, onsket, sha["nyeste"])
    assert svar.returncode == 1
    assert "skal være en full SHA" in svar.stdout
    assert utdata == ""
    assert _git(rot, "rev-parse", "HEAD") == sha["nyeste"]
    assert not list(rot.parent.rglob("innbrudd"))


@pytest.mark.parametrize("verdi", ["umerget", "mellomcommit", "tagg", "tre", "ukjent"])
def test_en_sha_som_aldri_har_vaert_main_avvises(repo, verdi: str):
    rot, sha = repo
    svar, utdata = _utsjekk(rot, sha.get(verdi, "f" * 40), sha["nyeste"])
    assert svar.returncode == 1
    assert "har ikke vært nyeste commit på main" in svar.stdout
    assert utdata == ""
    assert _git(rot, "rev-parse", "HEAD") == sha["nyeste"]


def test_en_commit_uten_hooken_som_migrerer_avvises(repo):
    rot, sha = repo
    svar, utdata = _utsjekk(rot, sha["uten_hook"], sha["nyeste"])
    assert svar.returncode == 1
    assert "har ikke hooken som migrerer basen" in svar.stdout
    assert utdata == ""
    assert _git(rot, "rev-parse", "HEAD") == sha["nyeste"]


def test_feltet_leses_bare_som_miljoevariabel_i_steget_som_kontrollerer_det():
    assert re.findall(r"^.*inputs\.commit.*$", ARBEIDSFLYT, re.MULTILINE) == ["          ONSKET: ${{ inputs.commit }}"]


def test_kontrollen_kommer_foer_pakkene_og_innloggingen():
    steder = [ARBEIDSFLYT.index(t) for t in (f"- name: {UTSJEKK}", "- run: npm ci", "- uses: azure/login", "azd env new")]
    assert steder == sorted(steder)
    assert "if: always()" not in ARBEIDSFLYT and "continue-on-error" not in ARBEIDSFLYT


def test_jobben_kjoerer_bare_fra_main_og_i_github_miljoeet():
    assert "    if: github.repository == 'khjohns/endringsmeldinger' && github.ref == 'refs/heads/main'\n" in ARBEIDSFLYT
    assert "    environment: ${{ inputs.miljo }}\n" in ARBEIDSFLYT


def test_bildetag_er_commiten_som_er_sjekket_ut(repo):
    rot, sha = repo
    assert "          BILDETAG: ${{ steps.utsjekk.outputs.commit }}\n" in ARBEIDSFLYT
    _utsjekk(rot, sha["eldre"], sha["nyeste"])
    stubb = rot.parent / "bin" / "azd"
    stubb.parent.mkdir()
    stubb.write_text('#!/bin/sh\necho "$*" >> "$STUBBLOGG"\n')
    stubb.chmod(0o755)
    (rot.parent / "utrullingslogg.mjs").write_text("process.stdin.resume();\n")
    logg = rot.parent / "kall.log"
    svar = _kjor(
        rot, _steg("Opprett azd-miljøet fra GitHub-miljøet"),
        PATH=f"{stubb.parent}{os.pathsep}{os.environ['PATH']}", STUBBLOGG=str(logg),
        AZD_MILJO="test", AZURE_SUBSCRIPTION_ID="x", AZURE_LOCATION="x", AZURE_RESOURCE_GROUP="x",
        SQL_ADMIN_GRUPPE="x", SQL_ADMIN_GRUPPE_ID="x", CATENDA_CLIENT_ID="x",
        GITHUB_SHA=sha["nyeste"], BILDETAG=sha["eldre"],
    )
    assert svar.returncode == 0, svar.stdout + svar.stderr
    assert f"env set BILDETAG {sha['eldre']}" in logg.read_text().splitlines()
