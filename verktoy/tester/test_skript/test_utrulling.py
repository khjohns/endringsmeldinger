"""Hookene til `azd provision` i infra/utrulling.sh (#2683).

Forventningene står i akseptkriteriene i #2683 og i arbeidsvalget 17.12: migreringen
kjører før bildene bygges, og utrullingen stopper når den feiler. Hvert tilfelle
kjører skriptet i et eget git-repo, med `az` og `npm` som stubber som skriver kallene
til en logg.
"""

import os
import re
import subprocess
from pathlib import Path

import pytest

INFRA = Path(__file__).resolve().parents[3] / "infra"
SKRIPT = INFRA / "utrulling.sh"
FQDN = "sql-koe-test.database.windows.net"

STUBB = """#!/bin/sh
echo "$(basename "$0") $* tilkobling=${KOE_MIGRERING_TILKOBLING:-}" >> "$STUBBLOGG"
case "$(basename "$0") $*" in
  "az acr repository show"*) exit "${STUBB_BILDE_FINNES:-1}" ;;
  "npm run --silent migrer:utrulling") exit "${STUBB_MIGRERING_KODE:-0}" ;;
esac
exit 0
"""


def _git(repo: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@t", *args],
        cwd=repo, check=True, capture_output=True, text=True,
    ).stdout.strip()


@pytest.fixture
def repo(tmp_path: Path) -> tuple[Path, str]:
    arbeidstre = tmp_path / "repo"
    arbeidstre.mkdir()
    _git(arbeidstre, "init", "-q")
    (arbeidstre / "README.md").write_text("a\n")
    _git(arbeidstre, "add", "-A")
    _git(arbeidstre, "commit", "-qm", "start")
    stubber = tmp_path / "bin"
    stubber.mkdir()
    for navn in ("az", "npm"):
        (stubber / navn).write_text(STUBB)
        (stubber / navn).chmod(0o755)
    return arbeidstre, _git(arbeidstre, "rev-parse", "HEAD")


def _kjor(repo: Path, fase: str, **miljo: str) -> tuple[subprocess.CompletedProcess, list[str]]:
    logg = repo.parent / "kall.log"
    grunnmiljo = {k: v for k, v in os.environ.items() if not k.startswith(("GIT_", "KOE_", "SQL_"))}
    svar = subprocess.run(
        ["sh", str(SKRIPT), fase], cwd=repo, capture_output=True, text=True,
        env={
            **grunnmiljo,
            "PATH": f"{repo.parent / 'bin'}{os.pathsep}{os.environ['PATH']}",
            "STUBBLOGG": str(logg),
            "AZURE_CONTAINER_REGISTRY_NAME": "crkoe",
            "SQL_SERVER_FQDN": FQDN,
            "SQL_DATABASE": "koe",
            **miljo,
        },
    )
    kall = logg.read_text().splitlines() if logg.exists() else []
    return svar, kall


def _migreringer(kall: list[str]) -> list[str]:
    return [k for k in kall if k.startswith("npm run --silent migrer:utrulling")]


def _bygg(kall: list[str]) -> list[str]:
    return [k for k in kall if k.startswith("az acr build")]


def test_foer_migrerer_med_tilkobling_fra_utdataene_foer_bildene_bygges(repo):
    sti, sha = repo
    svar, kall = _kjor(sti, "foer", BILDETAG=sha)
    assert svar.returncode == 0, svar.stderr
    forventet = (
        f"Server=tcp:{FQDN},1433;Database=koe;"
        "Authentication=Active Directory Integrated;Encrypt=true"
    )
    assert _migreringer(kall) == [f"npm run --silent migrer:utrulling tilkobling={forventet}"]
    forste_bygg = kall.index(_bygg(kall)[0])
    assert kall.index(_migreringer(kall)[0]) < forste_bygg
    assert len(_bygg(kall)) == 2


def test_feilet_migrering_stopper_foer_bildene_bygges(repo):
    sti, sha = repo
    svar, kall = _kjor(sti, "foer", BILDETAG=sha, STUBB_MIGRERING_KODE="1")
    assert svar.returncode != 0
    assert "Migreringen feilet" in svar.stderr
    assert _bygg(kall) == []


def test_migreringen_kjorer_ogsa_naar_bildene_finnes(repo):
    sti, sha = repo
    svar, kall = _kjor(sti, "foer", BILDETAG=sha, STUBB_BILDE_FINNES="0")
    assert svar.returncode == 0, svar.stderr
    assert len(_migreringer(kall)) == 1
    assert _bygg(kall) == []


def test_tilkoblingsstrengen_skrives_ikke_ut(repo):
    sti, sha = repo
    hemmelig = "Server=tcp:annen,1433;Database=koe;Password=ikke-i-loggen"
    for kode in ("0", "1"):
        svar, kall = _kjor(
            sti, "foer", BILDETAG=sha, KOE_MIGRERING_TILKOBLING=hemmelig,
            STUBB_MIGRERING_KODE=kode,
        )
        assert _migreringer(kall)[-1] == f"npm run --silent migrer:utrulling tilkobling={hemmelig}"
        assert "ikke-i-loggen" not in svar.stdout + svar.stderr
        assert FQDN not in svar.stdout + svar.stderr


def test_mangler_utdataene_og_tilkoblingen_stopper_uten_migrering(repo):
    sti, sha = repo
    svar, kall = _kjor(sti, "foer", BILDETAG=sha, SQL_SERVER_FQDN="")
    assert svar.returncode != 0
    assert "SQL_SERVER_FQDN og SQL_DATABASE mangler" in svar.stderr
    assert kall == []


def test_egen_tilkobling_uten_utdataene_stopper_uten_migrering(repo):
    """#3335: uten utdataene kan ikke basen i strengen kontrolleres."""
    sti, sha = repo
    svar, kall = _kjor(
        sti, "foer", BILDETAG=sha, SQL_DATABASE="",
        KOE_MIGRERING_TILKOBLING="Server=tcp:annen,1433;Database=koe",
    )
    assert svar.returncode != 0
    assert "SQL_SERVER_FQDN og SQL_DATABASE mangler" in svar.stderr
    assert kall == []


def test_bildetag_ulik_head_stopper_uten_migrering(repo):
    sti, sha = repo
    svar, kall = _kjor(sti, "foer", BILDETAG="0" * 40)
    assert svar.returncode != 0
    assert "er ikke lik HEAD" in svar.stderr
    assert kall == []


def test_urent_arbeidstre_stopper_uten_migrering(repo):
    sti, sha = repo
    (sti / "README.md").write_text("endret\n")
    svar, kall = _kjor(sti, "foer", BILDETAG=sha)
    assert svar.returncode != 0
    assert "ucommitterte endringer" in svar.stderr
    assert kall == []


def test_start_hopper_over_migreringen(repo):
    sti, _ = repo
    svar, kall = _kjor(sti, "foer", BILDETAG="start", AZURE_CONTAINER_REGISTRY_NAME="")
    assert svar.returncode == 0, svar.stderr
    assert kall == []


def test_etter_bygger_uten_aa_migrere(repo):
    sti, sha = repo
    svar, kall = _kjor(sti, "etter", BILDETAG=sha)
    assert svar.returncode == 0, svar.stderr
    assert _migreringer(kall) == []
    assert len(_bygg(kall)) == 2


def test_forhaandsvisning_hopper_over_migreringen_og_byggingen(repo):
    sti, sha = repo
    svar, kall = _kjor(sti, "foer", BILDETAG=sha, FORHAANDSVISNING="1")
    assert svar.returncode == 0, svar.stderr
    assert kall == []


def test_vilkaaret_gir_bare_rollene_utrullingen_tildeler():
    """#3335: identiteten kan tildele og fjerne rollene i main.bicep, og ingen andre."""
    guid = r"[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}"
    bicep = (INFRA / "main.bicep").read_text()
    rollene = dict(re.findall(rf"^var (rolle\w+) = '({guid})'", bicep, re.M))
    tildelt = re.findall(r"Microsoft.Authorization/roleDefinitions', (\w+)\)", bicep)
    assert len(tildelt) == bicep.count("'Microsoft.Authorization/roleAssignments@")
    vilkaar = (INFRA / "vilkaar-rolletildeling.txt").read_text()
    grupper = re.findall(r"GuidEquals \{([^}]*)\}", vilkaar)
    assert len(grupper) == 2
    for gruppe in grupper:
        assert set(re.findall(guid, gruppe)) == {rollene[navn] for navn in tildelt}
