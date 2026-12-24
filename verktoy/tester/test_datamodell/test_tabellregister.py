"""Tabellregisteret i docs/datamodell/ skal være uttømmende og oppdatert (spor M, 1a).

Tabellene i SQL Server sammenliknes med katalog.json i
`test_katalogen_har_de_samme_tabellene_som_registeret`
(`test_relasjoner_og_dataflyt.py`, #558, #647, #673), og
`server/tester/katalog.test.ts` holder katalog.json lik en base bygget fra
migrasjonene.
"""

import pathlib
import re

import pytest

from verktoymoduler import last

ROT = pathlib.Path(__file__).resolve().parents[3]

dm = last("datamodell")


@pytest.fixture(scope="module")
def register():
    return dm.les()


def test_registeret_er_gyldig(register):
    assert dm.valider(register, dm.funnregisteret()) == []


def test_registeret_har_bare_tabellene_i_sql_server(register):
    """#49: tabellene i PostgreSQL og SQLite er tatt ut med Python-stien."""
    assert {t["lagring"] for t in register["tabell"]} == {"SQL Server"}
    assert dm.LAGRING == ("SQL Server",)


def test_vakta_melder_tabell_som_mangler_og_oppforing_som_er_til_overs(register):
    """Vakta selv: én tabell fjernet fra registeret, én oppføring lagt til."""
    endret = {
        **register,
        "tabell": [t for t in register["tabell"] if t["navn"] != "koe.hendelse"]
        + [{**register["tabell"][0], "navn": "koe.finnes_ikke"}],
    }
    faktiske = {t["navn"] for t in register["tabell"]}
    uten_oppforing, uten_tabell = dm.avvik(endret, "SQL Server", faktiske)
    assert uten_oppforing == ["koe.hendelse"]
    assert uten_tabell == ["koe.finnes_ikke"]


def test_vakta_melder_en_lagring_som_ikke_lenger_finnes(register):
    """#49: en ny oppføring i PostgreSQL avvises, så Python-stien ikke kommer tilbake i registeret."""
    endret = {"tabell": [{**register["tabell"][0], "lagring": "PostgreSQL"}]}
    assert any("lagring 'PostgreSQL' er ikke en av" in feil for feil in dm.valider(endret))


def test_en_tabell_i_bruk_uten_skriver_avvises(register):
    endret = {
        "tabell": [{**register["tabell"][0], "skrivere": [], "status": "i bruk"}],
    }
    assert any("uten skriver" in feil for feil in dm.valider(endret))


def test_en_funn_id_som_ikke_finnes_i_hovedplanen_avvises(register):
    endret = {"tabell": [{**register["tabell"][0], "funn": ["ZZ-99"]}]}
    assert any("ZZ-99" in feil for feil in dm.valider(endret, dm.funnregisteret()))


def test_et_avsluttet_funn_i_arkivet_godtas(register):
    """#1020: de avsluttede funnene er flyttet til arkivet, og ID-ene er fortsatt etablert."""
    endret = {"tabell": [{**register["tabell"][0], "funn": ["AP-01"]}]}
    assert not any("AP-01" in feil for feil in dm.valider(endret, dm.funnregisteret()))


def test_markdown_er_generert_fra_registeret(register):
    assert dm.MARKDOWN.read_text(encoding="utf-8") == dm.markdown(register), (
        "tabeller.md er utdatert. Kjør /tmp/venv/bin/python docs/verktoy/datamodell.py fra repo-roten."
    )


def test_excel_er_generert_fra_registeret(register):
    assert dm.excel_verdier(dm.EXCEL) == dm.ark(register, dm.kh.les()), (
        "tabellbeskrivelse.xlsx er utdatert. Kjør /tmp/venv/bin/python docs/verktoy/datamodell.py fra repo-roten."
    )


def test_excel_har_ikts_kolonner_og_de_fire_oppdragsgiver_valgte():
    """Kilde: oppdragsgivers svar 29.09 (gjennomføringsnotatet for spor M, 1a)."""
    overskrift = dm.excel_verdier(dm.EXCEL)["Tabeller"][0]
    assert overskrift == [
        "Tabellnavn",
        "Beskrivelse",
        "Er dette en transaksjonstabell?",
        "Hvor fra appen lagres og redigeres",
        "Er dette en grunndatatabell?",
        "Tabell der data hentes inn, f.eks. via Catenda-API-et",
        "Beskrivelse av relasjon til en annen tabell",
        "Lagring",
        "Type",
        "Status",
        "Personopplysninger",
    ]


def skrivere_uten_fil(register: dict, objekter: set[str]) -> list[str]:
    """Prosedyrene og triggerne i `skrivere` som ikke har en fil i `database/objekter/`."""
    return [
        f"{tabell['navn']}: {navn}"
        for tabell in register["tabell"]
        for skriver in tabell.get("skrivere", [])
        for navn in re.findall(r"`(koe\w*\.\w+)`", skriver)
        if navn not in objekter
    ]


def test_skriverne_i_sql_server_har_en_fil(register):
    """Et navn som ikke finnes lenger, gled fra basen to ganger (#682, #700)."""
    objekter = {fil.stem for fil in (ROT / "database" / "objekter").glob("*.sql")}
    assert skrivere_uten_fil(register, objekter) == []


def test_vakta_melder_en_skriver_uten_fil():
    register = {"tabell": [{"navn": "koe.sak", "skrivere": ["`koe_api.a` og `koe_api.b`, kalt fra `server/a.ts`"]}]}
    assert skrivere_uten_fil(register, {"koe_api.a"}) == ["koe.sak: koe_api.b"]
