"""Registeret over særreglene, docs/saerregler/ (#3498).

Her prøves at hver feilkode, feilinnføring, hendelsestype og regel i basen har rad eller
grunn, at radene er gyldige, og at oversikt.md er generert.
"""

import pytest

from verktoymoduler import last

sr = last("saerregler")

TEST = "server/tester/katalog.test.ts: SQL Server-delen er lik katalogen i en base bygget fra migrasjonene"


@pytest.fixture(scope="module")
def register():
    return sr.les()


@pytest.fixture(scope="module")
def elementer():
    return sr.fra_koden() | sr.fra_basen()


def _rad(**felt):
    return {
        "id": "FH-01", "del": "FH", "regel": "R", "belegg": ["MM-U2"], "utfall": "med videre",
    } | felt  # fmt: skip


def test_hvert_element_i_koden_og_basen_har_rad_eller_grunn(register, elementer):
    assert sr.avvik(*register, elementer) == []


def test_radene_er_gyldige(register):
    assert sr.valider(*register, sr.gjeldende_vedtak()) == []


def test_oversikten_er_generert(register):
    assert sr.OVERSIKT.read_text(encoding="utf-8") == sr.oversikt(register[0]), (
        "oversikt.md er utdatert. Kjør python3 docs/verktoy/saerregler.py --skriv"
    )


def test_hver_art_leses_av_koden_og_basen(elementer):
    arter = {e.partition(":")[0] for e in elementer}
    assert arter == {"K", "X", "M", "H", "DC", "DF", "DU", "DT", "DM", "DK"}
    assert any(e.startswith("K:kjerne/") for e in elementer)
    assert any(e.startswith("K:server/") for e in elementer)


def test_feilinnfoeringene_i_kjernen_leses_alle(elementer):
    tekst = (sr.ROT / "kjerne/tester/feilinnfoering.ts").read_text(encoding="utf-8")
    assert sum(e[:2] == "M:" and e[2] != "S" for e in elementer) <= tekst.count("    id: ")
    assert sum(e.startswith("M:") for e in elementer) > 1000


def test_en_ny_feilkode_mangler_rad_og_meldingen_sier_hva_som_gjoeres():
    kode = "export function ny() {\n  // 'IKKE_DENNE'\n  throw new Regelbrudd('NY_KODE');\n}\n"
    elementer = sr.i_kildefila("kjerne/ny.ts", kode)
    assert elementer == {"K:kjerne/ny.ts:ny:NY_KODE", "X:kjerne/ny.ts:ny"}
    feil = sr.avvik([_rad(dekker=["X:kjerne/ny.ts:ny"])], [], elementer)
    assert len(feil) == 1
    assert feil[0].startswith("K:kjerne/ny.ts:ny:NY_KODE: mangler rad. Før den i `dekker`")


def test_et_element_er_det_samme_naar_linjene_over_endres():
    kode = "function f() {\n  throw new Regelbrudd('EN_KODE');\n}\n"
    assert sr.i_kildefila("kjerne/a.ts", kode) == sr.i_kildefila("kjerne/a.ts", "\n\n" + kode)


def test_et_element_som_er_fjernet_meldes_med_raden():
    feil = sr.avvik([_rad(dekker=["M:F1"])], [{"del": "FH", "dekker": ["M:F2"]}], set())
    assert "M:F1: finnes ikke lenger, men står i FH-01" in feil[0]
    assert "M:F2: finnes ikke lenger, men står i [[ikke_regel]] i FH.toml" in feil[1]


@pytest.mark.parametrize(
    ("rad", "melding"),
    [
        (_rad(regel=""), "mangler regel"),
        (_rad(status="bygget"), "ukjent felt status"),
        (_rad(id="VK-01"), "ID-en skal være på formen FH-01"),
        (_rad(utfall="senere"), "ukjent utfall senere"),
        (_rad(dekning="litt"), "ukjent dekning litt"),
        (_rad(steg=3), "`steg` er 6, 7 eller 8"),
        (_rad(bygget=["M:F0finnesikke"]), "viser til en test som ikke finnes"),
        (_rad(mangler="M", bygget=[TEST]), "både `mangler` og `bygget`"),
        (_rad(belegg=[]), "har verken belegg eller grunn"),
        (_rad(utfall="faller", belegg=["MM-U99"], grunn="G"), "viser ikke til et vedtak som gjelder"),
        (_rad(utfall="spørsmål"), "mangler grunn"),
        (_rad(utfall="spørsmål", grunn="G", bygget=[TEST]), "har `bygget`, men utfallet er spørsmål"),
        (_rad(bygget=[TEST + " x"]), "viser til en test som ikke finnes"),
        (_rad(bygget=["server/tester/katalog.test.ts"]), "viser til en test som ikke finnes"),
        (_rad(bygget={"brevet": [TEST]}), "mangler `proeves`"),
        (_rad(proeves=[]), "minst én prøve"),
        (_rad(proeves=["brevet", "brevet"]), "hver prøve én gang"),
        (_rad(proeves=["brevet"], bygget=[TEST]), "etter navnet på prøven"),
        (_rad(proeves=["brevet"], bygget={"breven": [TEST]}), "breven, som ikke står i `proeves`"),
        (_rad(proeves=["brevet"], bygget={"brevet": [TEST + " x"]}), "viser til en test som ikke finnes"),
        (_rad(id="SR-01", **{"del": "SR"}, tester=[TEST[:-3]]), "viser til en test som ikke finnes"),
        (_rad(id="SR-01", **{"del": "SR"}, tester=["server/tester/borte.test.ts"]), "viser til en test som ikke finnes"),
    ],
)  # fmt: skip
def test_en_ugyldig_rad_avvises(rad, melding):
    assert any(melding in f for f in sr.valider([rad], [], {"MM-U2"})), melding


def test_en_gyldig_rad_godtas_og_en_id_staar_en_gang():
    assert sr.valider([_rad(bygget=[TEST])], [], {"MM-U2"}) == []
    assert sr.valider([_rad(proeves=["kjernen", "brevet"], bygget={"brevet": [TEST]})], [], {"MM-U2"}) == []
    assert sr.valider([_rad(tester=["kjerne/tester/x.test.ts linje 3"])], [], {"MM-U2"}) == []
    assert sr.valider([_rad(), _rad()], [], {"MM-U2"}) == ["FH-01: står flere ganger"]


@pytest.mark.parametrize(
    ("rad", "status"),
    [
        (_rad(tester=[TEST]), "bygget"),
        (_rad(tester=[TEST], mangler="Prøven mangler."), "gjenstår"),
        (_rad(dekker=["M:F31"]), "bygget"),
        (_rad(tester=[TEST], dekker=["M:F31"], steg=6), "venter"),
        (_rad(tester=[TEST], steg=6, endring="E"), "gjenstår"),
        (_rad(tester=["server/tester/katalog.test.ts"], steg=6), "gjenstår"),
        (_rad(tester=["server/tester/katalog.test.ts"]), "gjenstår"),
        (_rad(bygget=[TEST], steg=6, endring="E"), "bygget"),
        (_rad(dekker=["M:F0finnesikke"]), "gjenstår"),
        (_rad(dekker=["M:F31"], endring="E"), "gjenstår"),
        (_rad(dekker=["M:F31"], sted=["kjerne/format/leser.ts:finnesIkke"]), "gjenstår"),
        (_rad(dekker=["M:F31"], sted=["kjerne/borte.ts:kalenderdag"]), "gjenstår"),
        (_rad(dekker=["M:F31"], sted=["kjerne/format/leser.ts:kalenderdag"]), "bygget"),
        (_rad(bygget=["M:F31"], endring="E"), "bygget"),
        (_rad(bygget=[TEST]), "bygget"),
        (_rad(bygget=[TEST, "server/tester/borte.test.ts: x"]), "gjenstår"),
        (_rad(proeves=["kjernen", "brevet"], bygget={"kjernen": [TEST], "brevet": [TEST]}), "bygget"),
        (_rad(proeves=["kjernen", "brevet"], bygget={"kjernen": [TEST]}), "gjenstår"),
        (_rad(proeves=["kjernen", "brevet"], bygget={"kjernen": [TEST], "brevet": []}), "gjenstår"),
        (_rad(proeves=["kjernen", "brevet"]), "gjenstår"),
        (_rad(**{"del": "SR"}, dekker=["M:S1"], proeves=["lagringen", "visningen"]), "gjenstår"),
        (_rad(utfall="faller"), "faller"),
        (_rad(**{"del": "SR"}, dekker=["M:S1"]), "bygget"),
        (_rad(**{"del": "SR"}, tester=[TEST]), "bygget"),
        (_rad(**{"del": "SR"}, tester=["server/tester/katalog.test.ts"]), "gjenstår"),
        (_rad(**{"del": "SR"}, dekker=["M:S1"], endring="E"), "gjenstår"),
        (_rad(**{"del": "SR"}, dekker=["M:S1"], utfall="spørsmål"), "gjenstår"),
        (_rad(**{"del": "SR"}), "gjenstår"),
    ],
)  # fmt: skip
def test_statusen_leses_av_raden_og_testene(rad, status):
    assert sr.status(rad) == status
