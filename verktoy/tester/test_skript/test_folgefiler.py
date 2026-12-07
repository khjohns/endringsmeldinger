"""Oppslaget i følgefilene til en regelendring (`docs/verktoy/folgefiler.py`, #2745).

De fleste testene bygger et lite tre i tmp_path med én fil av hver følgefil, i formen de
har i repoet. Den siste prøver verktøyet mot følgefilene i repoet, mot en telling med
`fil:` i feilinnføringene og `funksjoner` i domenetabellen.
"""

import json
import pathlib
import re

from verktoymoduler import last

REPO = pathlib.Path(__file__).resolve().parents[3]

LESBART_TS = """\
const ELDRE = 'spor/a.ts:eldre';

export const RADENE: Lesbar[] = [
  ['spor/a.ts:hent', 'relasjon', 'dag'],
  [
    'Utledning',
    'utsagn',
    'journal',
    [
      'spor/b.ts:annen',
      ELDRE,
    ],
  ],
  ['spor/b.ts:annen', 'relasjon', 'dag'],
  ['spor/a.ts', 'relasjon', 'eldre annet'],
  ['spor/b.ts:ytre.indre', 'relasjon', 'x'],
];
"""

KILDE_TS = """\
export function hent(x) {
  return x + 1;
}

export function eldre(y) {
  return y * 2;
}
"""

KLASSE_TS = """\
function foer() {}

export class Journalen {
  utdypning() {
    return 'brevet';
  }
}
"""

FEILINNFORING_TS = """\
const K = 'kjerne';
const MUTASJONER: Mutasjon[] = [
  {
    id: 'F1',
    feilklasse: 'hent legger ikke til',
    fil: `${K}/spor/a.ts`,
    endringer: [['return x + 1;', 'return x;']],
  },
  {
    id: 'F2',
    feilklasse: 'eldre dobler ikke',
    fil: `${K}/spor/a.ts`,
    endringer: [["return y * 2;", 'return y;']],
  },
  {
    id: 'F3',
    feilklasse: 'koden avvises ikke',
    fil: `${K}/spor/b.ts`,
    endringer: [
      [
        "kast('KODE_A')",
        'undefined',
      ],
    ],
  },
  {
    id: 'F4',
    feilklasse: 'utdypningen er tom',
    fil: 'src/x.ts',
    endringer: [["return 'brevet';", "return '';"]],
  },
  {
    id: 'F5',
    feilklasse: 'eldre er ikke eksportert',
    fil: `${K}/spor/a.ts`,
    endringer: [['export function eldre(y) {', 'function eldre(y) {']],
  },
];
"""


def _tre(rot: pathlib.Path) -> pathlib.Path:
    domene = rot / "docs" / "domenetabell"
    (domene / "brukerforlop").mkdir(parents=True)
    regler = {
        "kilder": [{"id": "XX-U1", "type": "vedtak"}, {"id": "AV-1", "type": "audit"}],
        "koder_uten_rad": {"KODE_UTEN": "forklaring"},
        "rader": [
            {"id": "RA-01", "regelkoder": ["KODE_A"], "funksjoner": None, "kilder": ["XX-U1", "AV-1"]},
            {"id": "RA-02", "regelkoder": None, "funksjoner": ["kjerne/spor/a.ts#hent"], "kilder": []},
            {"id": "RA-03", "regelkoder": None, "funksjoner": ["kjerne/spor/a.ts#eldre", "kjerne/spor/b.ts#annen"], "kilder": []},
            {"id": "RA-04", "regelkoder": ["KODE_B"], "funksjoner": ["kjerne/spor/a.ts#hent"], "kilder": []},
        ],
    }
    (domene / "regler.json").write_text(json.dumps(regler, indent=2))
    bevis = {
        "forlop": [
            {"id": "F-1", "rader": ["RA-01"], "kontroller": []},
            {"id": "F-2", "rader": [], "kontroller": [{"etter": 3, "kilde": ["RA-02"]}]},
            {"id": "F-3", "rader": ["RA-03"], "kontroller": []},
        ]
    }
    (domene / "bevis-saker-maalmodell.json").write_text(json.dumps(bevis, indent=2))
    forlop = {
        "id": "BF-01",
        "bevis_saker": ["F-1"],
        "kontrollpunkter": [
            {"id": "start", "kontroller": [{"kilde": ["RA-01"]}], "forstaaelse": []},
            {"id": "svart", "kontroller": [], "forstaaelse": [{"kilde": ["XX-U1"]}]},
            {"id": "annet", "kontroller": [{"kilde": ["AV-1"]}], "forstaaelse": []},
            {"id": "via-sett", "kontrollsett": [{"sett": "s", "med": {}}]},
        ],
    }
    (domene / "brukerforlop" / "BF-01.json").write_text(json.dumps(forlop, indent=2))
    sett = {"sett": {"s": {"kontroller": [{"kilde": ["RA-02"]}]}}}
    (domene / "brukerforlop" / "kontrollsett.json").write_text(json.dumps(sett))
    tester = rot / "kjerne" / "tester"
    (tester / "lesbart").mkdir(parents=True)
    (tester / "lesbart" / "radene.ts").write_text(LESBART_TS)
    (tester / "feilinnfoering.ts").write_text(FEILINNFORING_TS)
    (rot / "kjerne" / "spor").mkdir()
    (rot / "kjerne" / "spor" / "a.ts").write_text(KILDE_TS)
    (rot / "src").mkdir()
    (rot / "src" / "x.ts").write_text(KLASSE_TS)
    return rot


def _ider(grupper) -> dict[str, list[str]]:
    return {tittel.split(" ")[0]: [t[2] for t in treff] for tittel, treff in grupper}


def test_regelkoden_gir_raden_og_det_som_viser_til_raden_og_vedtaket(tmp_path):
    folgefiler = last("folgefiler")
    treff = _ider(folgefiler.sok(_tre(tmp_path), ["KODE_A"]))
    assert treff == {
        "Radene": ["RA-01"],
        "Bevis-sakene,": ["F-1"],
        # Vedtaket XX-U1 tas med, ikke auditen AV-1, som ikke er et vedtak.
        "Brukerforløpene,": ["BF-01", "BF-01 start", "BF-01 svart"],
        "LESBART": [],
        "Feilinnføringene": ["F3"],
    }


def test_regelkode_uten_rad_vises_med_linja_i_koder_uten_rad(tmp_path):
    folgefiler = last("folgefiler")
    grupper = folgefiler.sok(_tre(tmp_path), ["KODE_UTEN"])
    [(sti, linje, id_, _)] = grupper[0][1]
    assert id_ == "koder_uten_rad.KODE_UTEN"
    linjene = (tmp_path / sti).read_text().split("\n")
    assert '"KODE_UTEN"' in linjene[linje - 1]


def test_fil_og_funksjon_treffer_bare_funksjonen_ikke_resten_av_fila(tmp_path):
    folgefiler = last("folgefiler")
    treff = _ider(folgefiler.sok(_tre(tmp_path), ["kjerne/spor/a.ts#eldre"]))
    assert treff["Radene"] == ["RA-03"]
    assert treff["Bevis-sakene,"] == ["F-3"]
    # Konstanten ELDRE står i leserlista til raden for journal.
    assert treff["LESBART"] == ["Utledning · utsagn · journal", "spor/a.ts · relasjon · eldre annet"]
    assert treff["Feilinnføringene"] == ["F2", "F5"]


def test_funksjonsnavnet_alene_og_stien_til_fila(tmp_path):
    folgefiler = last("folgefiler")
    rot = _tre(tmp_path)
    assert _ider(folgefiler.sok(rot, ["hent"]))["Feilinnføringene"] == ["F1"]
    assert _ider(folgefiler.sok(rot, ["hent"]))["LESBART"] == ["spor/a.ts:hent · relasjon · dag"]
    sti = _ider(folgefiler.sok(rot, ["kjerne/spor/a.ts"]))
    assert sti["Radene"] == ["RA-02", "RA-03", "RA-04"]
    assert sti["Feilinnføringene"] == ["F1", "F2", "F5"]
    assert _ider(folgefiler.sok(rot, ["a.ts"]))["Feilinnføringene"] == ["F1", "F2", "F5"]
    assert _ider(folgefiler.sok(rot, ["kjerne/spor"]))["Feilinnføringene"] == ["F1", "F2", "F3", "F5"]


def test_linja_i_lesbart_er_linja_med_treffet(tmp_path):
    folgefiler = last("folgefiler")
    grupper = dict(folgefiler.sok(_tre(tmp_path), ["annen"]))
    assert [(t[1], t[2]) for t in grupper["LESBART"]] == [
        (10, "Utledning · utsagn · journal"),
        (14, "spor/b.ts:annen · relasjon · dag"),
    ]


def test_ukjent_nokkel_sier_ingen_treff_i_hver_gruppe(tmp_path, capsys):
    folgefiler = last("folgefiler")
    assert folgefiler.main(["finnesIkke", "--rot", str(_tre(tmp_path))]) == 0
    ut = capsys.readouterr().out
    assert ut.count("ingen treff") == 5
    assert ut.count(": 0") == 5


def test_grensen_sier_hvor_mange_som_er_utelatt_og_alle_viser_dem(tmp_path):
    folgefiler = last("folgefiler")
    grupper = [("Gruppa", [("a.json", n, f"R-{n}", "") for n in range(1, 5)])]
    kort = folgefiler.skriv(grupper, 3)
    assert "a.json:3  R-3" in kort and "R-4" not in kort
    assert "1 til er utelatt" in kort
    alle = folgefiler.skriv(grupper, None)
    assert "a.json:4  R-4" in alle and "utelatt" not in alle


def test_mot_repoet_stemmer_med_en_telling_av_fil_og_funksjoner():
    folgefiler = last("folgefiler")
    tekst = (REPO / folgefiler.FEILINNFORING).read_text(encoding="utf-8")
    ventet = len(re.findall(r"fil: `\$\{K\}/spor/frist/", tekst))
    grupper = dict(folgefiler.sok(REPO, ["kjerne/spor/frist"]))
    assert ventet > 0
    assert len(grupper["Feilinnføringene"]) == ventet

    regler = json.loads((REPO / folgefiler.REGLER).read_text(encoding="utf-8"))
    funksjon = next(f for rad in regler["rader"] for f in rad.get("funksjoner") or [])
    ventet_rader = [rad["id"] for rad in regler["rader"] if funksjon in (rad.get("funksjoner") or [])]
    grupper = dict(folgefiler.sok(REPO, [funksjon]))
    assert [t[2] for t in grupper["Radene i domenetabellen (regler.json)"]] == ventet_rader
    for sti, linje, id_, _ in grupper["Radene i domenetabellen (regler.json)"]:
        assert f'"id": "{id_}"' in (REPO / sti).read_text(encoding="utf-8").split("\n")[linje - 1]


def test_fil_og_funksjon_treffer_en_fra_streng_som_nevner_funksjonen(tmp_path):
    folgefiler = last("folgefiler")
    rot = _tre(tmp_path)
    tekst = (rot / folgefiler.FEILINNFORING).read_text()
    (rot / folgefiler.FEILINNFORING).write_text(tekst.replace("return y * 2;", "eldre(y);"))
    treff = _ider(folgefiler.sok(rot, ["kjerne/spor/a.ts#eldre"]))
    assert treff["Feilinnføringene"] == ["F2", "F5"]
    assert _ider(folgefiler.sok(rot, ["kjerne/spor/b.ts#eldre"]))["Feilinnføringene"] == []


def test_kontrollpunkt_med_kontrollsett_treffer_gjennom_kildene_i_settet(tmp_path):
    folgefiler = last("folgefiler")
    treff = _ider(folgefiler.sok(_tre(tmp_path), ["kjerne/spor/a.ts#hent"]))
    assert treff["Radene"] == ["RA-02", "RA-04"]
    assert treff["Brukerforløpene,"] == ["BF-01 via-sett"]


def test_regelkoden_folger_funksjonene_i_raden_til_lesbart_og_feilinnforingene(tmp_path):
    folgefiler = last("folgefiler")
    treff = _ider(folgefiler.sok(_tre(tmp_path), ["KODE_B"]))
    assert treff["Radene"] == ["RA-04"]
    assert treff["LESBART"] == ["spor/a.ts:hent · relasjon · dag"]
    assert treff["Feilinnføringene"] == ["F1"]


def test_feilinnforing_utenfor_kjernen_og_i_en_klasse(tmp_path):
    folgefiler = last("folgefiler")
    rot = _tre(tmp_path)
    assert _ider(folgefiler.sok(rot, ["src/x.ts#Journalen"]))["Feilinnføringene"] == ["F4"]
    assert _ider(folgefiler.sok(rot, ["foer"]))["Feilinnføringene"] == []


def test_nokkel_med_spesialtegn_gir_ikke_feil(tmp_path):
    folgefiler = last("folgefiler")
    grupper = folgefiler.sok(_tre(tmp_path), ["kjerne/spor/a.ts#hent("])
    assert [len(treff) for _, treff in grupper] == [0, 0, 0, 0, 0]


def test_rad_id_gir_raden_og_funksjonene_i_den_ikke_andre_rader(tmp_path):
    folgefiler = last("folgefiler")
    treff = _ider(folgefiler.sok(_tre(tmp_path), ["RA-02"]))
    assert treff["Radene"] == ["RA-02"]
    assert treff["Bevis-sakene,"] == ["F-2"]
    assert treff["Feilinnføringene"] == ["F1"]


def test_rekkefolgen_paa_nokler_endrer_ikke_treffene(tmp_path):
    folgefiler = last("folgefiler")
    rot = _tre(tmp_path)
    forst = _ider(folgefiler.sok(rot, ["kjerne/spor/a.ts", "KODE_A"]))
    sist = _ider(folgefiler.sok(rot, ["KODE_A", "kjerne/spor/a.ts"]))
    assert forst == sist
    # Funksjonen b.ts#annen i RA-03 kommer bare med for en regelkode eller rad-ID som traff RA-03.
    assert "spor/b.ts:annen · relasjon · dag" not in forst["LESBART"]


def test_indre_funksjon_i_lesbart_treffer_navnet(tmp_path):
    folgefiler = last("folgefiler")
    rot = _tre(tmp_path)
    assert _ider(folgefiler.sok(rot, ["indre"]))["LESBART"] == ["spor/b.ts:ytre.indre · relasjon · x"]
    assert _ider(folgefiler.sok(rot, ["kjerne/spor/b.ts#indre"]))["LESBART"] == ["spor/b.ts:ytre.indre · relasjon · x"]


def test_anker_paa_en_deklarasjon_tilskrives_den_funksjonen(tmp_path):
    folgefiler = last("folgefiler")
    rot = _tre(tmp_path)
    assert _ider(folgefiler.sok(rot, ["hent"]))["Feilinnføringene"] == ["F1"]
    assert _ider(folgefiler.sok(rot, ["eldre"]))["Feilinnføringene"] == ["F2", "F5"]
