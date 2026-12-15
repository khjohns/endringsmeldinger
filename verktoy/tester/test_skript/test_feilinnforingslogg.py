"""Uttrekket i scripts/feilinnforingslogg.py: feilinnføringene som ikke ble oppdaget, med
endringen og grunnen, fra en lagret CI-logg (#2833). Linjene har formen fra
kjerne/tester/feilrapport.ts og feilinnfoering.ts."""

import importlib.util
from pathlib import Path

SKRIPT = Path(__file__).resolve().parents[3] / "scripts/feilinnforingslogg.py"
_spec = importlib.util.spec_from_file_location("feilinnforingslogg", SKRIPT)
feilinnforingslogg = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(feilinnforingslogg)

T = "2026-12-01T10:00:00.1234567Z "

ROD = [
    T + "",
    T + "F12 regel: oppdaget",
    T + "  kjerne/regler/frist.ts: a → b",
    T + "  feilet: fristen avvises",
    T + "",
    T + "F2280a beregning: IKKE OPPDAGET",
    T + "  kjerne/utled.ts: x + 1 → x",
    T + "  feilet: en annen test",
    T + "    AssertionError: forventet 1",
    T + "  ikke en assertion: utledningen gir summen",
    T + "  målet feilet ikke på en assertion: utledningen gir summen",
    T + "",
    T + "F2280b frist: IKKE AVGJORT (tidsavbrudd)",
    T + "  kjerne/regler/frist.ts: < → <=",
    T + "  tidsavbrudd: fristen løper",
    T + "",
    T + "Ikke alle mutasjonene ble oppdaget: 1 overlevde, 1 fikk tidsavbrudd to ganger.",
    T + "SQL Server-loggen: Starting up database 'master'.",
]


def test_rod_logg_gir_de_uoppdagede_med_endring_og_grunn():
    assert list(feilinnforingslogg.uoppdagede(ROD)) == [
        "F2280a beregning: IKKE OPPDAGET",
        "  kjerne/utled.ts: x + 1 → x",
        "  ikke en assertion: utledningen gir summen",
        "  målet feilet ikke på en assertion: utledningen gir summen",
        "F2280b frist: IKKE AVGJORT (tidsavbrudd)",
        "  kjerne/regler/frist.ts: < → <=",
        "  tidsavbrudd: fristen løper",
        "Ikke alle mutasjonene ble oppdaget: 1 overlevde, 1 fikk tidsavbrudd to ganger.",
    ]


def test_gronn_logg_gir_bare_sammendraget():
    gronn = [T + "F12 regel: oppdaget", T + "  kjerne/regler/frist.ts: a → b", T + "Alle mutasjonene ble oppdaget."]
    assert list(feilinnforingslogg.uoppdagede(gronn)) == ["Alle mutasjonene ble oppdaget."]


def test_lang_grunn_kortes_til_200_tegn():
    lang = [T + "F1 x: IKKE OPPDAGET", T + "  suitefeil: " + "a" * 300]
    assert [len(linje) for linje in feilinnforingslogg.uoppdagede(lang)] == [19, 200]


def test_main_leser_fila_og_skriver_linjene(tmp_path, capsys):
    logg = tmp_path / "logg.txt"
    logg.write_text("\n".join(ROD), encoding="utf-8")
    assert feilinnforingslogg.main([str(logg)]) == 0
    assert capsys.readouterr().out.splitlines()[0] == "F2280a beregning: IKKE OPPDAGET"


def test_main_uten_fil_gir_bruken(capsys):
    assert feilinnforingslogg.main([]) == 2
    assert "Bruk:" in capsys.readouterr().err
