"""Den offentlige loggen fra «Utrulling til Azure» (#3358, svaret fra oppdragsgiver 23.12).

Filteret og steget i arbeidsflyten kjøres med oppdiktede navn og ID-er, som aldri skal stå
i utskriften. Verken Azure eller GitHub er med.
"""

import json
import os
import re
import subprocess
from pathlib import Path

import pytest

ROT = Path(__file__).resolve().parents[3]
FILTER = ROT / ".github" / "scripts" / "utrullingslogg.mjs"
ARBEIDSFLYT = (ROT / ".github" / "workflows" / "utrulling.yml").read_text()
SHA = "a" * 40
FIL = "20270101120000_proeve.sql"
OBJEKT = "koe_api.opprett_sak.sql"
SKJULTE = ("Oppdiktet-Abonnement", "11111111-2222-3333-4444-555555555555", "abc123xyz", "gruppe-x", "kontrakt-x")
NAVN, ID, SUFFIKS, GRUPPE, KONTRAKT = SKJULTE

AZD = f"""Initialize bicep provider
Subscription: {NAVN} ({ID})
Creating/Updating resources
  https://portal.azure.com/#blade/%2Fsubscriptions%2F{ID}%2FresourceGroups%2F{GRUPPE}
  (✓) Done: Container Registry: cr{SUFFIKS} (870ms)
  (x) Failed: Azure SQL Server: sql-{SUFFIKS} (29.232s)
  (✓) Done: Retrieving Azure deployment ({GRUPPE}-1)
"""


def _post(sted: str, **felt) -> str:
    return json.dumps({"tidspunkt": "2027-01-01T12:00:00Z", "nivaa": "warn", "sted": sted, **felt}, ensure_ascii=False)


def _filtrer(tekst: str) -> str:
    return subprocess.run(["node", str(FILTER)], input=tekst, check=True, capture_output=True, text=True).stdout


def _uten_skjulte(ut: str) -> None:
    for verdi in SKJULTE:
        assert verdi not in ut


def _steg(navn: str) -> str:
    """Skriptet i steget `navn`, uten innrykket."""
    treff = re.search(rf"- name: {re.escape(navn)}\n(?:(?!      - ).*\n)*?        run: \|\n((?:          .*\n|\n)+)", ARBEIDSFLYT)
    assert treff, navn
    return re.sub(r"^          ", "", treff[1], flags=re.MULTILINE)


def test_navn_og_id_er_fra_azd_vises_ikke_men_stegene_gjoer_det():
    ut = _filtrer(AZD + "SUCCESS: Your application was provisioned in Azure in 1 minute 24 seconds.\n")
    _uten_skjulte(ut)
    assert ut.splitlines() == [
        "Initialize bicep provider",
        "Creating/Updating resources",
        "Done: Container Registry (870ms)",
        "Failed: Azure SQL Server (29.232s)",
        "SUCCESS: Your application was provisioned in Azure in 1 minute 24 seconds.",
        "3 linjer er ikke vist, fordi de kan ha navn eller ID-er fra Azure.",
    ]


def test_en_feil_fra_azure_vises_med_koden_og_uten_meldingen():
    ut = _filtrer(f'ERROR: deployment failed for {GRUPPE}\n  "code": "SkuNotAvailable", "message": "{SUFFIKS}"\n')
    _uten_skjulte(ut)
    assert "ERROR: Steget feilet." in ut
    assert "Feilkode fra Azure: SkuNotAvailable" in ut


def test_fila_migreringen_stoppet_paa_vises_uten_det_basen_svarte():
    ut = _filtrer(
        _post("Migrerer basen som rulles ut", tjener=f"sql-{SUFFIKS}", base=GRUPPE)
        + "\n"
        + _post(
            "Migreringen ble avvist",
            feilet_fil=FIL,
            aarsak=f"{FIL}, sats 1: Rett fristene i {KONTRAKT}. Ingenting er lagret.",
        )
        + "\n"
    )
    _uten_skjulte(ut)
    assert json.loads(ut.splitlines()[1]) == {
        "sted": "Migreringen ble avvist", "feilet_fil": FIL,
        "aarsak": "Ingenting er lagret.",
    }


def test_et_ukjent_utfall_av_commit_vises():
    aarsak = (
        "Svaret på COMMIT gikk tapt. Om migreringen er lagret, kunne ikke leses. "
        "Kjør den på nytt. Det som er lagret, hoppes over."
    )
    assert aarsak in (ROT / "server" / "migrering.ts").read_text(encoding="utf-8")
    assert json.loads(_filtrer(_post("Migreringen ble avvist", aarsak=aarsak)))["aarsak"] == aarsak


def test_filene_til_objektene_vises_som_migrasjonene():
    ut = _filtrer(_post("Migreringen er fullført", antall=2, filer=[FIL, OBJEKT, f"{GRUPPE}.sql"]))
    assert json.loads(ut) == {"sted": "Migreringen er fullført", "antall": 2, "filer": [FIL, OBJEKT]}


def test_feilnummeret_fra_basen_og_fila_vises():
    ut = _filtrer(_post("Migreringen feilet", feilet_fil=FIL, feilnummer=1505, kallstakk=[GRUPPE]))
    assert json.loads(ut) == {"sted": "Migreringen feilet", "feilet_fil": FIL, "feilnummer": 1505}


def test_feil_commit_vises_med_filene_som_mangler():
    ut = _filtrer(_post("Migreringen ble avvist", aarsak=f"{FIL} er anvendt, men finnes ikke i mappa."))
    assert json.loads(ut)["aarsak"] == f"{FIL} er anvendt, men finnes ikke i mappa."


@pytest.mark.parametrize("kode", [0, 7])
def test_steget_viser_hooken_og_azd_og_beholder_utgangskoden(tmp_path: Path, kode: int):
    # Stubben for azd kjører den ekte hooken og viser ikke utskriften, som azd gjør.
    hook = tmp_path / "bin" / "azd"
    hook.parent.mkdir()
    hook.write_text(
        f'#!/bin/sh\nBILDETAG=feil-{SUFFIKS} AZURE_CONTAINER_REGISTRY_NAME=cr{SUFFIKS} '
        f'sh {ROT}/infra/utrulling.sh foer >/dev/null 2>&1\ncat <<E\n{AZD}E\nexit {kode}\n'
    )
    hook.chmod(0o755)
    (tmp_path / FILTER.name).write_text(FILTER.read_text())
    svar = subprocess.run(
        ["bash", "-e", "-c", _steg("Provisjoner med migrering og bygging i hooken")],
        cwd=ROT, capture_output=True, text=True,
        env={**os.environ, "PATH": f"{hook.parent}{os.pathsep}{os.environ['PATH']}", "RUNNER_TEMP": str(tmp_path)},
    )
    assert svar.returncode == kode
    _uten_skjulte(svar.stdout + svar.stderr)
    assert "BILDETAG er ikke lik HEAD." in svar.stdout
    assert "Done: Container Registry (870ms)" in svar.stdout


def test_steget_stopper_naar_en_hemmelighet_staar_som_variabel():
    steg = _steg("Kontroller at verdiene fra Azure er hemmeligheter")
    for variabler, kode in (("  ", 0), ("  EIER ", 1)):
        svar = subprocess.run(["bash", "-e", "-c", steg], capture_output=True, text=True, env={**os.environ, "VARIABLER": variabler})
        assert svar.returncode == kode
        assert ("EIER" in svar.stdout) == bool(kode)


def test_hver_hemmelighet_kontrolleres_og_leses_aldri_som_variabel():
    hemmelige = set(re.findall(r"secrets\.(\w+)", ARBEIDSFLYT))
    assert {"AZURE_SUBSCRIPTION_ID", "AZURE_TENANT_ID", "AZURE_RESOURCE_GROUP"} <= hemmelige
    assert hemmelige == set(re.findall(r"vars\.(\w+) != '' &&", ARBEIDSFLYT))
    lest = set(re.findall(r"vars\.(\w+)(?! != '' &&)\b", ARBEIDSFLYT))
    assert not hemmelige & lest


def test_en_utrulling_uten_endringer_vises_som_vellykket():
    ut = _filtrer("  (-) Skipped: Didn't find new changes.\nSUCCESS: There are no changes to provision for your application.\n")
    assert ut.splitlines() == [
        "Skipped: Didn't find new changes.",
        "SUCCESS: There are no changes to provision for your application.",
    ]


@pytest.mark.parametrize(
    "linje",
    [
        f"InvalidTemplateDeployment: the template {SUFFIKS} is not valid",
        f"ERROR: deployment failed: {GRUPPE}: InvalidTemplateDeployment: {SUFFIKS}",
        f"Code: InvalidTemplateDeployment, target {GRUPPE}",
    ],
)
def test_feilkoden_vises_i_formene_azd_bruker(linje: str):
    ut = _filtrer(linje + "\n")
    _uten_skjulte(ut)
    assert "Feilkode fra Azure: InvalidTemplateDeployment" in ut


def test_et_navn_etter_ordet_code_vises_ikke():
    ut = _filtrer("error code: kontrakt-x not found\nCode: Oppdiktet-Abonnement\n")
    assert "kontrakt" not in ut and "Oppdiktet" not in ut


@pytest.mark.parametrize(
    ("aarsak", "vist"),
    [
        (f"{FIL} er anvendt og bare legger til, men finnes ikke i mappa og kommer foran 20270102120000.", None),
        ("Migreringen stoppet utenfor en fil: Fikk ikke applåsen for migreringen på 60 s.", "Fikk ikke applåsen for migreringen på 60 s."),
        (f"Runneren kjøres som {GRUPPE}, ikke som databaseeieren dbo.", "ikke som databaseeieren dbo."),
    ],
)
def test_grunnen_til_en_avvisning_vises(aarsak: str, vist: str | None):
    ut = _filtrer(_post("Migreringen ble avvist", aarsak=aarsak))
    _uten_skjulte(ut)
    assert json.loads(ut)["aarsak"] == (vist or aarsak)
