"""CI-vakten i .github/scripts/journalvakt.py mot konstruerte differ (#1058).

Forventningen er punktet i #1058: settet kan bare utvides, og kan lages på nytt med en
uttrykkelig beslutning i PR-en fram til den første reelle hendelsen.
"""

import importlib.util
import json
import os
import subprocess
import sys
from pathlib import Path

import pytest

SKRIPTER = Path(__file__).resolve().parents[3] / ".github/scripts"
MAPPE = "docs/domenetabell/journalsett"
GRUNN = {"dato": "2027-01-10", "issue": "#1", "grunn": "Formatet starter på nytt."}


def _git(repo: Path, *args: str) -> str:
    return subprocess.run(
        ["git", "-c", "user.name=t", "-c", "user.email=t@t", *args],
        cwd=repo, check=True, capture_output=True, text=True,
    ).stdout.strip()


def _skriv(repo: Path, filer: dict[str, str | None]) -> None:
    for navn, innhold in filer.items():
        fil = repo / MAPPE / navn
        if innhold is None:
            fil.unlink()
            continue
        fil.parent.mkdir(parents=True, exist_ok=True)
        fil.write_text(innhold)
    _git(repo, "add", "-A")
    _git(repo, "commit", "-qm", "endring")


@pytest.fixture
def vakten(tmp_path: Path, monkeypatch: pytest.MonkeyPatch):
    """Repoet, basen og modulen, kjørt fra repoet."""
    _git(tmp_path, "init", "-q")
    _skriv(tmp_path, {"1.jsonl": "{}\n", "1.lesning.json": "{}\n", "omstarter.json": "[]\n"})
    monkeypatch.chdir(tmp_path)
    monkeypatch.syspath_prepend(str(SKRIPTER))
    for navn in [n for n in os.environ if n.startswith("GIT_")]:
        monkeypatch.delenv(navn)
    spek = importlib.util.spec_from_file_location("journalvakt", SKRIPTER / "journalvakt.py")
    modul = importlib.util.module_from_spec(spek)
    spek.loader.exec_module(modul)
    return tmp_path, _git(tmp_path, "rev-parse", "HEAD"), modul


def test_en_ny_fil_og_en_ny_lesning_passerer(vakten):
    repo, base, modul = vakten
    _skriv(repo, {"2.jsonl": "{}\n", "1.lesning.json": '{"a": 1}\n'})
    assert modul.kontroller(base) == []


@pytest.mark.parametrize("innhold", ['{"a": 1}\n', "{}\n{}\n", None])
def test_en_merget_fil_som_er_endret_utvidet_eller_fjernet_feiler(vakten, innhold):
    repo, base, modul = vakten
    _skriv(repo, {"1.jsonl": innhold})
    assert [f for f in modul.kontroller(base) if "1.jsonl er endret eller fjernet" in f]


def test_en_ny_omstart_lar_settet_lages_paa_nytt(vakten):
    repo, base, modul = vakten
    _skriv(repo, {"1.jsonl": None, "2.jsonl": "{}\n", "omstarter.json": json.dumps([GRUNN])})
    assert modul.kontroller(base) == []


def test_en_omstart_i_basen_gjelder_ikke_neste_endring(vakten):
    repo, _, modul = vakten
    _skriv(repo, {"omstarter.json": json.dumps([GRUNN])})
    base = _git(repo, "rev-parse", "HEAD")
    _skriv(repo, {"1.jsonl": None})
    assert [f for f in modul.kontroller(base) if "1.jsonl er endret eller fjernet" in f]


def test_en_omstart_uten_grunn_feiler(vakten):
    repo, base, modul = vakten
    _skriv(repo, {"1.jsonl": None, "omstarter.json": json.dumps([{**GRUNN, "grunn": " "}])})
    assert [f for f in modul.kontroller(base) if "dato, issue og grunn" in f]


def test_en_omstart_etter_foerste_ekte_sak_feiler(vakten, monkeypatch):
    repo, base, modul = vakten
    monkeypatch.setattr(modul.migrasjonsvakt, "FOERSTE_EKTE_SAK", "20270101000000")
    _skriv(repo, {"1.jsonl": None, "omstarter.json": json.dumps([GRUNN])})
    assert [f for f in modul.kontroller(base) if "etter første ekte sak" in f]


def test_skriptet_gir_feilkoden(vakten):
    repo, base, _ = vakten
    kall = [sys.executable, str(SKRIPTER / "journalvakt.py"), base]
    assert subprocess.run(kall, cwd=repo, capture_output=True, check=False).returncode == 0
    _skriv(repo, {"1.jsonl": None})
    assert subprocess.run(kall, cwd=repo, capture_output=True, check=False).returncode == 1
