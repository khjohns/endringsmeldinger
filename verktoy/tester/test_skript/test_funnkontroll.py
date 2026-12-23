"""Funnkontrollen som arbeidsflyten «Funnkontroll» kjører på PR-beskrivelsen (#1951).

Leveranseskillen krever et gyldig tilfelle og et representativt avvik for en
kontroll som kjører i CI. Issuene, kommentarene og commitene slås opp i en fil, ikke
i GitHub, og skriptet kjøres med hendelsesfila slik arbeidsflyten gjør.
"""

import json
import subprocess
import sys

import pytest

from verktoymoduler import MAPPE, last

SKRIPT = MAPPE / "funnkontroll.py"

OPPSLAG = {
    "issues": [1905, 1925, 1940],
    "kommentarer": {"6875558236": 1925},
    "commits": ["1fc3849e0000000000000000000000000000abcd"],
}

HOLDER = """## Endring

Del av #1940. Closes #1950.

## Funn og utfall

| Funn | Kilde | Utfall |
| --- | --- | --- |
| Meldingen gjentok lista | `/code-review` | Rettet i `1fc3849e` |
| Skallet er ikke felles | `/design-review` | Krav i [#1925](https://github.com/khjohns/endringsmeldinger/issues/1925#issuecomment-6875558236) |
| `Fristdager` står to steder | `/simplify` | Oppfølgingsissue #1905 |
| Testen mangler en kant | Kontrollen av rettingene | Avvist: testkode |
| Avvist med henvisning | `/code-review` | Avvist: #1950 ber om noe annet |
| Ordet i knappen | `/design-review` | Spørsmål under «Åpne spørsmål» |
| Rekkefølgen | `/design-review` | Avgjort av oppdragsgiver 13.11: «B: som nå» |
| Overskriftene | `/design-review` | Ingen funn: `h2` → `h3` uten hopp |

### Avvik fra prototypen

| Avvik | Grunnlag | Forslag |
| --- | --- | --- |
| Bryteren er ikke bygget | Vederlagssvaret har den ikke | #1940 |
| Radioknapper | Felles komponent | Godkjent av oppdragsgiver 14.11 |
| Hele raden er lenke | Tittelen er lenken | Godtatt av oppdragsgiver 12.11 (#1950) |
| Datoen manglet | Kjernen ga ikke datoen | Rettet i `1fc3849e` |

## Åpne spørsmål

1. Skal knappen hete «Send»?
"""


def _kjoer(tmp_path, tekst: str, nr: int = 1960) -> subprocess.CompletedProcess:
    hendelse = tmp_path / "hendelse.json"
    hendelse.write_text(
        json.dumps({"pull_request": {"number": nr, "body": tekst}}), encoding="utf-8"
    )
    oppslag = tmp_path / "oppslag.json"
    oppslag.write_text(json.dumps(OPPSLAG), encoding="utf-8")
    return subprocess.run(
        [
            sys.executable,
            str(SKRIPT),
            "--hendelse",
            str(hendelse),
            "--oppslag",
            str(oppslag),
            "--uten-git",
            "--fort-videre",
        ],
        capture_output=True,
        text=True,
    )


def test_beskrivelse_med_godkjente_utfall_holder(tmp_path):
    svar = _kjoer(tmp_path, HOLDER)
    assert svar.returncode == 0, svar.stderr
    fort = json.loads(svar.stdout)
    assert [r["funn"] for r in fort] == [
        "Skallet er ikke felles",
        "`Fristdager` står to steder",
    ]
    assert fort[0]["henvisninger"] == [{"issue": 1925, "kommentar": 6875558236}]


def test_beskrivelse_uten_tabellene_holder(tmp_path):
    svar = _kjoer(tmp_path, "## Endring\n\nBare tekst.\n")
    assert svar.returncode == 0, svar.stderr


def _bytt_utfall(utfall: str) -> str:
    return HOLDER.replace("Oppfølgingsissue #1905", utfall)


@pytest.mark.parametrize(
    ("utfall", "melding"),
    [
        ("Rettet", "«rettet» uten commit"),
        ("Rettet i `deadbee1`", "commiten deadbee1 finnes ikke"),
        ("Ikke rettet. Det er to felt", "ikke ett stoppregelen tillater"),
        ("Tas med når forløpet blir kjørbart", "ikke ett stoppregelen tillater"),
        ("Avvist", "«avvist» uten begrunnelse"),
        ("Oppfølgingsissue #1999", "#1999 finnes ikke"),
        ("Oppfølgingsissue #1950", "lukkes av PR-en"),
        ("Oppfølgingsissue #1960", "PR-en selv"),
        ("Krav i #1925", "skal lenke til kommentaren"),
        (
            "Krav i [#1940](https://github.com/khjohns/endringsmeldinger/issues/1940#issuecomment-6875558236)",
            "står i #1925, ikke i #1940",
        ),
        (
            "Krav i [#1925](https://github.com/khjohns/endringsmeldinger/issues/1925#issuecomment-1)",
            "finnes ikke",
        ),
        ("", "utfallet mangler"),
        (
            "Spørsmål: ført i overleveringen i #1905",
            "overleveringen er ikke noe utfall",
        ),
    ],
)
def test_utfall_stoppregelen_ikke_tillater_avvises(tmp_path, utfall, melding):
    svar = _kjoer(tmp_path, _bytt_utfall(utfall))
    assert svar.returncode == 1
    assert melding in svar.stderr
    assert "`Fristdager` står to steder" in svar.stderr


def test_spoersmaal_uten_aapne_spoersmaal_avvises(tmp_path):
    tekst = HOLDER.split("## Åpne spørsmål")[0]
    svar = _kjoer(tmp_path, tekst)
    assert svar.returncode == 1
    assert "«Åpne spørsmål» er tom eller mangler" in svar.stderr
    assert "Ordet i knappen" in svar.stderr


@pytest.mark.parametrize(
    "forslag",
    [
        "Kommer med U-2",
        "Beholdes. Godkjennes av oppdragsgiver",
        "Legges fram for oppdragsgiver 14.11",
    ],
)
def test_avvik_uten_issue_eller_godkjenning_avvises(tmp_path, forslag):
    svar = _kjoer(tmp_path, HOLDER.replace("Godkjent av oppdragsgiver 14.11", forslag))
    assert svar.returncode == 1
    assert "avvikstabellen, «Radioknapper»" in svar.stderr


def test_funn_og_utfall_med_tekst_uten_tabell_avvises(tmp_path):
    tekst = "## Funn og utfall\n\nFunnene står i bestillingen.\n\n## Åpne spørsmål\n\nIngen.\n"
    svar = _kjoer(tmp_path, tekst)
    assert svar.returncode == 1
    assert "ingen tabell" in svar.stderr


def test_tabell_i_kodeblokk_kontrolleres_ikke():
    funnkontroll = last("funnkontroll")
    tekst = "## Funn og utfall\n\n```\n| Funn | Kilde | Utfall |\n| --- | --- | --- |\n| a | b | |\n```\n"
    assert funnkontroll.kontroller(tekst, 1, None, None).feil == [
        "«Funn og utfall» har tekst, men ingen tabell med én rad per funn"
    ]


def test_rebaset_commit_finnes_i_github_men_ikke_i_git():
    funnkontroll = last("funnkontroll")
    oppslag = funnkontroll.FilOppslag(
        {"commits": ["b48f815342782c753d26aca9021c13d6bb48aaee"]}
    )
    finnes = funnkontroll.commitoppslag(oppslag, git=False)
    assert finnes("b48f815")
    assert not finnes("cb4d6f1")


def _kontroller(tekst: str, oppslag: dict | None = None):
    funnkontroll = last("funnkontroll")
    filoppslag = funnkontroll.FilOppslag(oppslag or OPPSLAG)
    return funnkontroll.kontroller(
        tekst, 1960, filoppslag, funnkontroll.commitoppslag(filoppslag, git=False)
    )


def _funn(utfall: str, hode: str = "| Funn | Kilde | Utfall |") -> str:
    kolonner = hode.count("|") - 1
    rad = "| Funnet |" + " Kilde |" * (kolonner - 2) + f" {utfall} |"
    return f"## Funn og utfall\n\n{hode}\n|{' --- |' * kolonner}\n{rad}\n"


@pytest.mark.parametrize(
    "utfall",
    ["Spørsmål til oppdragsgiver om punkt 31.3", "Venter på oppdragsgiver, jf. § 33.8"],
)
def test_et_punkt_i_ns_8407_er_ikke_en_dato_for_svaret(utfall):
    assert "«Åpne spørsmål» er tom" in " ".join(_kontroller(_funn(utfall)).feil)


@pytest.mark.parametrize(
    "lenke",
    [
        "https://github.com/khjohns/endringsmeldinger/commit/1fc3849e",
        "https://github.com/khjohns/endringsmeldinger/pull/1960/commits/1fc3849e",
    ],
)
def test_commit_som_lenke_godtas(lenke):
    assert _kontroller(_funn(f"Rettet i {lenke}")).feil == []


def test_rettet_avvik_med_commit_som_ikke_finnes_avvises():
    tekst = "### Avvik fra prototypen\n\n| Avvik | Status |\n| --- | --- |\n| x | Rettet i `deadbee1` |\n"
    assert "commiten deadbee1 finnes ikke" in " ".join(_kontroller(tekst).feil)


@pytest.mark.parametrize(
    "hode", ["| Nr | Funn | Utfall |", "| Funn | Kilde | **Utfall** |"]
)
def test_annet_tabellhode_under_funn_og_utfall_kontrolleres(hode):
    assert "utfallet mangler" in " ".join(_kontroller(_funn("", hode)).feil)


def test_tabell_under_funn_og_utfall_uten_kolonnen_utfall_avvises():
    tekst = "## Funn og utfall\n\n| Funn | Kilde |\n| --- | --- |\n| a | b |\n"
    assert "ingen kolonne «Utfall»" in " ".join(_kontroller(tekst).feil)


def test_avvik_med_godkjenning_i_grunnlaget_holder():
    tekst = "### Avvik fra prototypen\n\n| Avvik | Grunnlag | Forslag |\n| --- | --- | --- |\n| Panelet | Mønsteret fra #1940 (godkjent 14.11) | Beholdes |\n"
    assert _kontroller(tekst).feil == []


def test_avvik_med_henvisning_bare_i_grunnlaget_avvises():
    tekst = "### Avvik fra prototypen\n\n| Avvik | Grunnlag | Forslag |\n| --- | --- | --- |\n| Bryteren | Som i #1940 | |\n"
    assert "i siste kolonne" in " ".join(_kontroller(tekst).feil)


def test_foering_i_lukket_issue_avvises():
    oppslag = {**OPPSLAG, "lukkede": [1905]}
    feil = _kontroller(_funn("Oppfølgingsissue #1905"), oppslag).feil
    assert "#1905 er lukket" in " ".join(feil)


def test_ingen_funn_som_tekst_under_funn_og_utfall_holder():
    assert _kontroller("## Funn og utfall\n\nIngen funn.\n").feil == []


def test_issue_lukket_med_lenke_er_ingen_foering():
    tekst = (
        "Closes https://github.com/khjohns/endringsmeldinger/issues/1905\n\n"
        + _funn("Oppfølgingsissue #1905")
    )
    assert "lukkes av PR-en" in " ".join(_kontroller(tekst).feil)


def test_dato_med_aarstall_er_en_dato_for_svaret():
    assert _kontroller(_funn("Avgjort av oppdragsgiver 14.11.2026: «B»")).feil == []


def test_commitlenke_i_pr_gir_ingen_henvisning_til_et_kortere_nummer():
    funnkontroll = last("funnkontroll")
    lenke = "https://github.com/khjohns/endringsmeldinger/pull/1950/commits/abc1234"
    assert funnkontroll.henvisninger(f"Delvis rettet i {lenke}") == []


def test_ikke_godkjent_er_ingen_godkjenning():
    tekst = "### Avvik fra prototypen\n\n| Avvik | Grunnlag | Forslag |\n| --- | --- | --- |\n| Panelet | Ikke godkjent 14.11 | Beholdes |\n"
    assert "i siste kolonne" in " ".join(_kontroller(tekst).feil)


def test_krav_i_kommentar_i_lukket_issue_avvises():
    oppslag = {**OPPSLAG, "lukkede": [1925]}
    lenke = "https://github.com/khjohns/endringsmeldinger/issues/1925#issuecomment-6875558236"
    feil = _kontroller(_funn(f"Krav i [#1925]({lenke})"), oppslag).feil
    assert "#1925 er lukket" in " ".join(feil)


def test_avvikstabell_under_funn_og_utfall_er_ingen_funntabell_uten_utfall():
    tekst = (
        "## Funn og utfall\n\n### Avvik fra prototypen\n\n"
        "| Avvik | Grunnlag | Forslag |\n| --- | --- | --- |\n| Panelet | x | #1940 |\n"
    )
    assert _kontroller(tekst).feil == []


def test_tabell_med_utfall_utenfor_seksjonen_kontrolleres_ikke():
    tekst = _funn("Avvist: testkode") + (
        "\n## Verifikasjon\n\n| Feilklasse | Utfall |\n| --- | --- |\n| F1 | |\n"
    )
    assert _kontroller(tekst).feil == []


@pytest.mark.parametrize(
    "utfall", ["Rettet i beskrivelsen", "Rettet i denne beskrivelsen: under «Eierskap»"]
)
def test_retting_i_beskrivelsen_trenger_ingen_commit(utfall):
    assert _kontroller(_funn(utfall)).feil == []


def test_rettet_med_annen_tekst_uten_commit_avvises_fortsatt():
    assert "«rettet» uten commit" in " ".join(
        _kontroller(_funn("Rettet: radioknapper")).feil
    )


KORT_SIFFERSHA = "1794187"
OPPSLAG_MED_SIFFERSHA = {
    **OPPSLAG,
    "commits": [*OPPSLAG["commits"], KORT_SIFFERSHA + "0" * 33],
}


def test_kort_sha_av_bare_sifre_godtas_naar_commiten_finnes():
    utfall = f"Rettet i {KORT_SIFFERSHA}"
    assert _kontroller(_funn(utfall), OPPSLAG_MED_SIFFERSHA).feil == []


def test_tall_som_ikke_er_en_commit_er_ingen_sha_for_rettet():
    assert "«rettet» uten commit" in " ".join(
        _kontroller(_funn(f"Rettet, beløp {KORT_SIFFERSHA}")).feil
    )


def test_kort_sha_av_bare_sifre_uten_verifisering_telles_ikke():
    funnkontroll = last("funnkontroll")
    assert funnkontroll.commits(f"Rettet i {KORT_SIFFERSHA}") == []
    assert funnkontroll.commits(f"Rettet i {KORT_SIFFERSHA}", lambda sha: True) == [
        KORT_SIFFERSHA
    ]


def test_kort_sha_av_bare_sifre_i_backticks_telles_uten_verifisering():
    """Arbeidsvalget i #2833: backticks skiller en SHA fra et beløp."""
    funnkontroll = last("funnkontroll")
    assert funnkontroll.commits(f"Rettet i `{KORT_SIFFERSHA}`") == [KORT_SIFFERSHA]
    assert funnkontroll.commits(f"Rettet i `{KORT_SIFFERSHA}") == []


def test_rettet_med_siffersha_i_backticks_godtas_uten_git_og_uten_oppslag():
    funnkontroll = last("funnkontroll")
    tekst = _funn(f"Rettet i `{KORT_SIFFERSHA}`")
    assert funnkontroll.kontroller(tekst, 1960, None, None).feil == []
    assert "«rettet» uten commit" in " ".join(
        funnkontroll.kontroller(_funn(f"Rettet i {KORT_SIFFERSHA}"), 1960, None, None).feil
    )


def test_tall_i_backticks_med_oppslag_telles_bare_naar_commiten_finnes():
    """Med oppslag avgjør oppslaget, så et beløp i backticks gir ikke «finnes ikke» (#2579)."""
    assert _kontroller(_funn(f"Rettet i `{KORT_SIFFERSHA}`"), OPPSLAG_MED_SIFFERSHA).feil == []
    feil = " ".join(_kontroller(_funn(f"Rettet, beløp `{KORT_SIFFERSHA}`")).feil)
    assert "«rettet» uten commit" in feil
    assert "finnes ikke" not in feil


PRIORITETSHODE = "| Funn | Kilde | Prioritet | Utfall |"


def _med_prioritet(prioritet: str, utfall: str) -> str:
    rad = f"| Funnet | `/code-review` | {prioritet} | {utfall} |"
    return f"## Funn og utfall\n\n{PRIORITETSHODE}\n| --- | --- | --- | --- |\n{rad}\n"


@pytest.mark.parametrize(
    "prioritet, utfall",
    [
        ("P0", "Rettet i `1fc3849e`"),
        ("P1", "Oppfølgingsissue #1905"),
        ("P2 → P3", "Avvist: ingen kaller treffer det"),
        ("**P3**", "Avvist: stil"),
        ("P3", "Rettet i `1fc3849e`"),
        ("P3", "Avvist: `Valg` (større endring); `kategoriAv` (ulike spørsmål)"),
        ("P3", "Avvist her: årsaken er ført i #1905"),
    ],
)
def test_prioritet_som_stoppregelen_tillater_holder(prioritet, utfall):
    assert _kontroller(_med_prioritet(prioritet, utfall)).feil == []


@pytest.mark.parametrize(
    "prioritet, utfall, melding",
    [
        ("P3", "Oppfølgingsissue #1905", "et P3-funn avvises"),
        ("P2 → P3", "Oppfølgingsissue #1905", "et P3-funn avvises"),
        ("P1", "Avvist: kan vente", "et P1-funn avvises ikke"),
        ("P3 → P0", "Avvist: kan vente", "et P0-funn avvises ikke"),
        ("P2", "Oppfølgingsissue #1905", "et P2-funn prøves"),
        ("", "Avvist: stil", "prioriteten mangler"),
        ("høy", "Rettet i `1fc3849e`", "prioriteten mangler"),
    ],
)
def test_prioritet_stoppregelen_ikke_tillater_avvises(prioritet, utfall, melding):
    assert melding in " ".join(_kontroller(_med_prioritet(prioritet, utfall)).feil)


def test_p3_som_er_ført_videre_sendes_ikke_til_agenten():
    resultat = _kontroller(_med_prioritet("P3", "Oppfølgingsissue #1905"))
    assert len(resultat.feil) == 1
    assert resultat.fort_videre == []


def test_tabell_uten_kolonnen_prioritet_kontrolleres_som_foer():
    assert _kontroller(_funn("Avvist: stil")).feil == []
