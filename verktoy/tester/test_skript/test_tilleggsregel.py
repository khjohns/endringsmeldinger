"""Regelen for en migrasjon som bare legger til (DL-U16, #1057 del 3).

Forventningen er vedtaket: en migrasjon markert …_tillegg.sql kan være anvendt
når forrige utgivelse starter, så den skal ikke fjerne, endre eller stramme inn
noe som finnes. Formene som godtas, står i .github/scripts/tilleggsregel.py.
"""

import importlib.util
import re
import sys
from pathlib import Path

import pytest

SKRIPTER = Path(__file__).resolve().parents[3] / ".github/scripts"
sys.path.insert(0, str(SKRIPTER))
import tilleggsregel  # noqa: E402

GODTATT = {
    "ny tabell med nøkkel, trigger, indeks og predikat": """
CREATE TABLE koe.ny (
  id uniqueidentifier NOT NULL CONSTRAINT ny_pk PRIMARY KEY,
  prosjekt_id nvarchar(100) NOT NULL,
  sak uniqueidentifier NULL REFERENCES koe.sak_metadata (sak_id) ON DELETE NO ACTION
);
GO
CREATE TRIGGER koe.ny_uforanderlig ON koe.ny INSTEAD OF UPDATE, DELETE AS
  THROW 51001, N'Uforanderlig', 1;
GO
CREATE UNIQUE INDEX ny_sak ON koe.ny (sak);
ALTER SECURITY POLICY koe_sikkerhet.tilgang
  ADD FILTER PREDICATE koe_sikkerhet.medlem(prosjekt_id) ON koe.ny,
  ADD BLOCK PREDICATE koe_sikkerhet.skriver(prosjekt_id) ON koe.ny AFTER INSERT;
GRANT SELECT, INSERT ON koe.ny TO koe_runtime;
""",
    "ny prosedyre med DML i kroppen": """
-- DROP i en kommentar teller ikke
CREATE PROCEDURE koe_api.ny @x int AS
BEGIN
  UPDATE koe.ny SET sak = NULL WHERE 1 = 0;
  DELETE koe.ny WHERE 1 = 0;
END
GO
GRANT EXECUTE ON koe_api.ny TO koe_runtime;
""",
    "kolonne som kan være NULL, og en med DEFAULT": """
ALTER TABLE koe.hendelse ADD merknad nvarchar(200) NULL;
ALTER TABLE koe.hendelse ADD
  teller int NOT NULL CONSTRAINT hendelse_teller DEFAULT 0,
  kilde nvarchar(20) NULL;
""",
    "fremmednøkkel fra en kolonne fila legger til": """
CREATE TABLE koe.nytt_vern (id int NOT NULL PRIMARY KEY);
ALTER TABLE koe.toemmingsvern ADD nytt_vern int NULL;
GO
ALTER TABLE koe.toemmingsvern ADD CONSTRAINT vern_ny FOREIGN KEY (nytt_vern) REFERENCES koe.nytt_vern (id);
""",
    "en ny sakskode og sakstype som rader (#2996, #1782)": """
INSERT koe.kodeliste (kode) VALUES (N'pf');
INSERT koe.sakstype (sakstype, kode) VALUES (N'ny_sakstype', N'pf');
""",
    "tekst med forbudte ord": "INSERT INTO koe.ny (id) VALUES (N'DROP TABLE koe.hendelse');\n",
    "kolonner med navn som er nøkkelord": "CREATE TABLE koe.ny (a int, [close] int, [state] int);\n",
    "navn i [] og \"\" er samme tabell som uten (#1093)": """
CREATE TABLE [koe].[ny] (a int);
CREATE UNIQUE INDEX u ON koe."ny" (a);
""",
    "fremmednøkkel med NO ACTION fra en ny kolonne (svar A på spørsmål 8 i #1791)": """
ALTER TABLE koe.toemmingsvern ADD [ny vern] int NULL;
GO
ALTER TABLE koe.toemmingsvern ADD CONSTRAINT vern_ny FOREIGN KEY ([ny vern]) REFERENCES koe.ny (id)
  ON DELETE NO ACTION ON UPDATE NO ACTION;
""",
    "kolonner med navn som er setningsord": (
        "CREATE TABLE koe.ny (a int, [throw] int);\nALTER TABLE koe.hendelse ADD [throw] int NULL;\n"),
    "en ny tabell kan ha CASCADE": (
        "CREATE TABLE koe.ny (a int REFERENCES koe.sak_metadata (sak_id) ON DELETE CASCADE);\n"),
}

AVVIST = {
    "DROP TABLE": ("DROP TABLE koe.hendelse;", "DROP"),
    "DROP COLUMN": ("ALTER TABLE koe.hendelse DROP COLUMN merknad;", "DROP"),
    "ALTER COLUMN": ("ALTER TABLE koe.hendelse ALTER COLUMN merknad nvarchar(10);", "ALTER"),
    "UPDATE av rader": ("UPDATE koe.hendelse SET merknad = N'';", "UPDATE"),
    "DELETE av rader": ("DELETE koe.hendelse;", "DELETE"),
    "CREATE OR ALTER": ("CREATE OR ALTER PROCEDURE koe_api.x AS SELECT 1;", "CREATE OR ALTER"),
    "dynamisk SQL": ("EXEC (N'SELECT 1');", "EXEC"),
    "sp_rename": ("EXEC sp_rename N'koe.a', N'b';", "EXEC"),
    "REVOKE": ("REVOKE SELECT ON koe.hendelse FROM koe_runtime;", "REVOKE"),
    "NOT NULL uten DEFAULT": ("ALTER TABLE koe.hendelse ADD x int NOT NULL;", "NOT NULL uten DEFAULT"),
    "skranke på en eksisterende tabell": (
        "ALTER TABLE koe.hendelse ADD CONSTRAINT k CHECK (versjon > 0);", "en skranke på koe.hendelse"),
    "unik indeks på en eksisterende tabell": (
        "CREATE UNIQUE INDEX u ON koe.hendelse (event_id);", "en unik indeks på koe.hendelse"),
    "trigger på en eksisterende tabell": (
        "CREATE TRIGGER koe.t ON koe.hendelse AFTER INSERT AS THROW 51001, N'x', 1;",
        "en trigger på koe.hendelse"),
    "predikat på en eksisterende tabell": (
        "ALTER SECURITY POLICY koe_sikkerhet.tilgang ADD FILTER PREDICATE koe_sikkerhet.medlem(p) ON koe.hendelse;",
        "et predikat på koe.hendelse"),
    "policyen slått av": ("ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = OFF);", "STATE"),
    "to setninger uten ;": (
        "CREATE TABLE koe.a (x int)\nALTER TABLE koe.hendelse ADD y int NOT NULL", "ALTER etter starten"),
    "fremmednøkkel fra en eksisterende kolonne": (
        "ALTER TABLE koe.hendelse ADD FOREIGN KEY (sak_id) REFERENCES koe.sak_metadata (sak_id);",
        "en fremmednøkkel på koe.hendelse"),
    "ukjent setning": ("IF 1 = 1 SELECT 1;", "setningen som begynner med «IF"),
    "DROP etter GRANT uten ;": (
        "GRANT SELECT ON koe.ny TO koe_runtime\nDROP TABLE koe.hendelse;", "GRANT i en form"),
    "DELETE etter et alias som heter AFTER": (
        "INSERT INTO koe.ny (x) SELECT 1 AS AFTER DELETE FROM koe.hendelse;", "DELETE"),
    "ny setning uten ; som ikke er en av formene": (
        "INSERT INTO koe.ny VALUES (1)\nENABLE TRIGGER koe.t ON koe.hendelse;", "ENABLE etter starten"),
    "unik kolonne på en eksisterende tabell": (
        "ALTER TABLE koe.hendelse ADD c int NULL CONSTRAINT u UNIQUE;", "en kolonne på koe.hendelse med en skranke"),
    "CHECK på en ny kolonne i en eksisterende tabell": (
        "ALTER TABLE koe.hendelse WITH NOCHECK ADD c int NULL CONSTRAINT k CHECK (ISNULL(c, 0) > 5);",
        "en kolonne på koe.hendelse med en skranke"),
    "fremmednøkkel fra en kolonne med DEFAULT": (
        "ALTER TABLE koe.hendelse ADD c int NULL DEFAULT 0;\n"
        "ALTER TABLE koe.hendelse ADD CONSTRAINT fk FOREIGN KEY (c) REFERENCES koe.x (id);",
        "en fremmednøkkel på koe.hendelse fra en kolonne med DEFAULT"),
    "beregnet kolonne på en eksisterende tabell": (
        "ALTER TABLE koe.hendelse ADD d AS (1 / 0) PERSISTED;", "en beregnet kolonne"),
    "DENY etter GRANT uten ;": (
        "GRANT CONNECT TO a DENY SELECT ON koe.hendelse TO koe_runtime;", "GRANT i en form"),
    "REVOKE etter GRANT uten ;": (
        "GRANT CONNECT TO a REVOKE SELECT ON SCHEMA::koe TO koe_runtime;", "GRANT i en form"),
    "unik indeks på en eksisterende tabell med navn i tre deler": (
        "CREATE TABLE db.koe.x (a int);\nCREATE UNIQUE INDEX u ON db.koe.hendelse (event_id);",
        "en unik indeks på db.koe.hendelse"),
    "indeks som erstatter en eksisterende": (
        "CREATE INDEX hendelse_idx ON koe.hendelse (sak_id) WITH (DROP_EXISTING = ON);", "DROP_EXISTING"),
    # Kilde: punkt 1 i #1093.
    "et navn fila skriver, kan ikke være leserens navn for et navn i []": (
        "CREATE TABLE koe._lest_navn_1 (a int); CREATE UNIQUE INDEX u ON koe.[x y] (a);",
        "satt av til leseren"),
    "DELETE rett foran et navn i []": (
        "CREATE TABLE koe.ny (a int) DELETE[koe].[hendelse];", "DELETE"),
    "EXEC rett foran et navn i []": (
        "CREATE TABLE koe.ny (a int) EXEC[sys].[sp_executesql] N'DROP TABLE koe.hendelse';", "EXEC"),
    "]] i et navn skjuler ikke en DROP": (
        "CREATE TABLE koe.ny ([a]]'] int); DROP TABLE koe.hendelse; -- '", "DROP"),
    "\"\" i et navn skjuler ikke en DROP": (
        "CREATE TABLE koe.ny (\"a\"\"'\" int); DROP TABLE koe.hendelse; -- '", "DROP"),
    "en tabell som heter [koe.hendelse], er ikke koe.hendelse": (
        "CREATE TABLE [koe.hendelse] (a int); CREATE UNIQUE INDEX u ON koe.hendelse (event_id);",
        "en unik indeks på koe.hendelse"),
    "en beregnet kolonne med navn i []": (
        "ALTER TABLE koe.hendelse ADD [d x] AS (1/0);", "en beregnet kolonne"),
    "en kolonne som heter [default], er NOT NULL uten DEFAULT": (
        "ALTER TABLE koe.hendelse ADD [default] int NOT NULL;", "NOT NULL uten DEFAULT"),
    "en tekst som ikke er avsluttet": ("INSERT INTO koe.ny VALUES ('a);", "teksten kan ikke leses"),
}

# Svar A på spørsmål 8 i #1791: bare NO ACTION for en fremmednøkkel fra en ny kolonne på en
# eksisterende tabell.
REFERANSEHANDLINGER = ["ON DELETE CASCADE", "ON UPDATE CASCADE", "ON DELETE SET NULL",
                       "ON UPDATE SET DEFAULT", "ON DELETE NO ACTION ON UPDATE CASCADE"]


@pytest.mark.parametrize("handling", REFERANSEHANDLINGER)
def test_en_fremmednoekkel_fra_en_ny_kolonne_paa_en_eksisterende_tabell_avvises_uten_no_action(handling):
    for tekst in (
        f"ALTER TABLE koe.hendelse ADD c int NULL REFERENCES koe.x (id) {handling};",
        "ALTER TABLE koe.hendelse ADD c int NULL;\n"
        f"ALTER TABLE koe.hendelse ADD CONSTRAINT fk FOREIGN KEY (c) REFERENCES koe.x (id) {handling};",
    ):
        funn = tilleggsregel.kontroller(tekst)
        assert any("annen referansehandling enn NO ACTION" in f for f in funn), (tekst, funn)



@pytest.mark.parametrize("tekst", GODTATT.values(), ids=GODTATT.keys())
def test_en_migrasjon_som_bare_legger_til_godtas(tekst):
    assert tilleggsregel.kontroller(tekst) == []


@pytest.mark.parametrize("tekst,grunn", AVVIST.values(), ids=AVVIST.keys())
def test_en_migrasjon_som_fjerner_endrer_eller_strammer_inn_avvises(tekst, grunn):
    funn = tilleggsregel.kontroller(tekst)
    assert any(grunn in f for f in funn), funn


def _vakt(monkeypatch, foerste_ekte_sak):
    spek = importlib.util.spec_from_file_location("migrasjonsvakt", SKRIPTER / "migrasjonsvakt.py")
    modul = importlib.util.module_from_spec(spek)
    spek.loader.exec_module(modul)
    monkeypatch.setattr(modul, "FOERSTE_EKTE_SAK", foerste_ekte_sak)
    return modul


@pytest.mark.parametrize("navn,feiler", [
    ("20261201000000_ny.sql", True),
    ("20261201000000_ny_fjerning.sql", False),
    ("20261101000000_foer.sql", False),
])
def test_etter_foerste_ekte_sak_er_en_ny_sqlserver_migrasjon_markert(monkeypatch, navn, feiler):
    vakt = _vakt(monkeypatch, "20261115000000")
    funn = vakt.to_trinn("database/migrasjoner", navn, navn[:14])
    assert bool(funn) is feiler, funn


def test_uten_foerste_ekte_sak_kreves_ingen_markering(monkeypatch):
    vakt = _vakt(monkeypatch, None)
    assert vakt.to_trinn("database/migrasjoner", "20261201000000_ny.sql", "20261201000000") == []


def test_hvert_ord_regelen_leser_som_et_setningsord_er_et_noekkelord_for_navnene():
    for moenster in (tilleggsregel.FORBUDT, tilleggsregel.SETNINGSORD):
        for ord_ in re.findall(r"[A-Z_]+", moenster.pattern):
            assert ord_ in tilleggsregel.NOEKKELORD, ord_
