"""Statusen docs/verktoy/pr_status.py gir for en PR, med faste svar fra GitHub (#2650).

Forventningene har kilde i #2650 og bestillingen fra orkestratoren. `gh api` er
byttet ut med et oppslag i pr_status_svar.json, så testene viser hva
skriptet leser ut av svarene, ikke at kallene virker mot GitHub.
"""

import copy
import json
import pathlib

import pytest

from verktoymoduler import last

SVAR = json.loads(
    (pathlib.Path(__file__).with_name("pr_status_svar.json")).read_text("utf-8")
)
REPO = "khjohns/endringsmeldinger"


@pytest.fixture
def pr_status():
    return last("pr_status")


@pytest.fixture
def svar():
    return copy.deepcopy(SVAR)


def oppslag(svar: dict, kall: list[str] | None = None):
    head = svar["pr"]["head"]["sha"]
    stier = {
        f"repos/{REPO}/pulls/7": "pr",
        f"repos/{REPO}/pulls/7/files?per_page=100&page=1": "filer",
        f"repos/{REPO}/compare/main...{head}": "sammenligning",
        f"repos/{REPO}/rules/branches/main": "regler",
        f"repos/{REPO}/commits/{head}/check-runs?per_page=100&page=1": "kjoeringer",
    }

    def hent(sti: str):
        if kall is not None:
            kall.append(sti)
        return copy.deepcopy(svar[stier[sti]])

    return hent


def kjoering(id: int, navn: str, status: str, konklusjon: str | None, run: int):
    return {
        "id": id,
        "name": navn,
        "status": status,
        "conclusion": konklusjon,
        "details_url": f"https://github.com/eier/repo/actions/runs/{run}/job/{id}",
    }


def kjor(pr_status, svar, capsys, *argv):
    kode = pr_status.main(["7", *argv], hent=oppslag(svar))
    return kode, capsys.readouterr().out.splitlines()


def test_avbrutt_kjoering_erstattet_av_nyere_og_hoppet_over_etter_grønn_gir_klar(
    pr_status, svar, capsys
):
    kode, ut = kjor(pr_status, svar, capsys)
    assert ut == ["PR #7, head abc1234", "påkrevde jobber: 2 grønne", "KLAR"]
    assert kode == 0


def test_jobb_med_bare_avbrutte_og_hoppede_kjøringer_gir_avbrutt_med_run_id(
    pr_status, svar, capsys
):
    svar["kjoeringer"]["check_runs"] = [
        kjoering(1, "Frontend (vitest)", "completed", "cancelled", 11),
        kjoering(2, "Frontend (vitest)", "completed", "skipped", 12),
        kjoering(3, "Lint og typesjekk", "completed", "success", 12),
    ]
    kode, ut = kjor(pr_status, svar, capsys)
    assert ut[-2] == (
        "avbrutt, kan startes på nytt: run 12 (Frontend (vitest)): "
        f"gh api -X POST repos/{REPO}/actions/runs/12/rerun-failed-jobs"
    )
    assert ut[-1] == "AVBRUTT"
    assert kode == 4


def test_feilet_jobb_gir_rød_selv_om_en_annen_kjører(pr_status, svar, capsys):
    svar["kjoeringer"]["check_runs"] = [
        kjoering(1, "Frontend (vitest)", "completed", "failure", 11),
        kjoering(2, "Lint og typesjekk", "in_progress", None, 11),
    ]
    kode, ut = kjor(pr_status, svar, capsys)
    assert "rød: Frontend (vitest) (run 11), job 1" in ut
    assert "kjører: Lint og typesjekk" in ut
    assert ut[-1] == "RØD"
    assert kode == 1


def test_påkrevd_jobb_som_ikke_finnes_på_committen_gir_venter(pr_status, svar, capsys):
    svar["kjoeringer"]["check_runs"] = [
        kjoering(1, "Frontend (vitest)", "completed", "success", 11),
        kjoering(2, "En jobb som ikke er påkrevd", "completed", "failure", 11),
    ]
    kode, ut = kjor(pr_status, svar, capsys)
    assert ut[1:] == [
        "påkrevde jobber: 1 grønne, 1 ikke startet",
        "ikke startet: Lint og typesjekk",
        "VENTER",
    ]
    assert kode == 3


def test_utkast_bak_main_og_kjerne_uten_etikett_står_i_hodet_og_endrer_ikke_sluttlinjen(
    pr_status, svar, capsys
):
    svar["pr"]["draft"] = True
    svar["filer"] = [{"filename": "kjerne/regler.ts"}]
    svar["sammenligning"]["behind_by"] = 3
    kode, ut = kjor(pr_status, svar, capsys)
    assert ut[0] == (
        "PR #7, head abc1234: utkast, rører kjerne/ uten etiketten feilinnfoering, "
        "bak main med 3 commits"
    )
    assert ut[-1] == "KLAR"
    assert kode == 0


def test_kjerne_med_etiketten_gir_ingen_merknad(pr_status, svar, capsys):
    svar["filer"] = [{"filename": "kjerne/regler.ts"}]
    svar["pr"]["labels"] = [{"name": "feilinnfoering"}]
    _, ut = kjor(pr_status, svar, capsys)
    assert ut[0] == "PR #7, head abc1234"


def test_filene_hentes_side_for_side(pr_status, svar):
    side1 = [{"filename": f"docs/{n}.md"} for n in range(100)]
    side2 = [{"filename": "kjerne/regler.ts"}]
    sider = {1: side1, 2: side2}
    grunn = oppslag(svar)

    def hent(sti: str):
        if "/files?" in sti:
            return sider[int(sti.rsplit("page=", 1)[1])]
        return grunn(sti)

    status = pr_status.hent_status(7, hent)
    assert "rører kjerne/ uten etiketten feilinnfoering" in status.merknader


def test_vent_spør_til_jobbene_finnes_og_er_ferdige(pr_status, svar):
    tilstander = [
        [],
        [
            kjoering(1, "Frontend (vitest)", "queued", None, 11),
            kjoering(2, "Lint og typesjekk", "in_progress", None, 11),
        ],
        [
            kjoering(1, "Frontend (vitest)", "completed", "success", 11),
            kjoering(2, "Lint og typesjekk", "completed", "success", 11),
        ],
    ]
    sovn: list[float] = []

    def hent(sti: str):
        if "/check-runs" in sti:
            svar["kjoeringer"]["check_runs"] = tilstander[len(sovn)]
        return oppslag(svar)(sti)

    status = pr_status.vent(7, hent, 30, 3600, sov=sovn.append)
    assert status.sluttlinje == "KLAR"
    assert sovn == [30, 30]


def test_vent_gir_opp_etter_makstiden(pr_status, svar):
    svar["kjoeringer"]["check_runs"] = []
    sovn: list[float] = []
    status = pr_status.vent(7, oppslag(svar), 30, 60, sov=sovn.append)
    assert status.sluttlinje == "VENTER"
    assert sovn == [30, 30]


def test_lukket_pr_sammenlignes_ikke_med_main(pr_status, svar):
    svar["pr"]["state"] = "closed"
    svar["pr"]["merged"] = True
    kall: list[str] = []
    status = pr_status.hent_status(7, oppslag(svar, kall))
    assert status.merknader == ["merget"]
    assert not any("/compare/" in sti for sti in kall)


def test_kall_som_feiler_gir_utgangskode_2(pr_status, capsys):
    def hent(sti: str):
        raise pr_status.KallFeilet("gh api: 404")

    assert pr_status.main(["7"], hent=hent) == 2
    assert "404" in capsys.readouterr().err
