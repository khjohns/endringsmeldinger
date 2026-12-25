"""Regner ut tabellene i ../byggemaaten.md og ../stegene-radene.md av lista over særreglene.

Kjør: python3 moduler.py [--skriv]. Lista leses fra grenen claude/saerregler-3498 (hentes først).
"""
import collections
import re
import subprocess
import sys
import tomllib
from pathlib import Path

HER = Path(__file__).parent
REPO = HER.parents[3]
GREN = 'origin/claude/saerregler-3498'
MAPPE = 'docs/vedlegg/saerregler-kjernen-2026-12/regler'

# Modulene som slutter å kompilere når typene i formatet og stillingen i saken byttes (tsc i en kopi, 25.12).
# Tallet er typefeil. En modul som ikke står her, kompilerer uendret.
TYPEFEIL = {}
for linje in (HER / 'typefeil.txt').read_text().splitlines():
    antall, fil = linje.split()
    TYPEFEIL[fil] = int(antall)

# Modulene der det de er bygget rundt, faller: innsigelsen som følger varselet, dokumentet som virker, varselet valgt
# etter datoen, de eldre formatene og regnestykket for enigheten.
SKRIVES = {
    'format/format.ts', 'spor/forhold/format.ts', 'spor/frist/format.ts', 'spor/vederlag/format.ts',
    'utledning/innsigelser.ts', 'utledning/bortfallet.ts', 'utledning/gjeldende.ts', 'utledning/varslene.ts',
    'utledning/varselsdatoene.ts', 'utledning/dagene.ts', 'utledning/registreringen.ts', 'utledning/aksepten.ts',
    'utledning/godtattavslag.ts', 'utledning/slikdensto.ts', 'utledning/rettingen.ts', 'utledning/utfylling.ts',
    'utledning/typer.ts', 'kommandoer/rettingen.ts', 'frosset/standpunkt.ts',
}


def regler():
    filer = subprocess.run(['git', 'ls-tree', '--name-only', GREN, MAPPE + '/'], cwd=REPO, capture_output=True, text=True, check=True).stdout.split()
    ut = []
    for fil in filer:
        tekst = subprocess.run(['git', 'show', f'{GREN}:{fil}'], cwd=REPO, capture_output=True, text=True, check=True).stdout
        ut += [dict(r, liste=Path(fil).stem) for r in tomllib.loads(tekst)['regel']]
    return ut


def utfallet(r):
    if r['utfall'] == 'faller':
        return 'faller'
    return 'spørsmål' if r['utfall'] == 'spørsmål' else 'endres' if r.get('endring') else 'likt'


def modulen(r):
    return next((s.split(':')[0].removeprefix('kjerne/') for s in r['sted'] if s.startswith('kjerne/')), None)


STEG = {
    1: 'Formatet og utfallet', 2: 'Rammen for brevene', 3: 'Forholdet', 4: 'Vederlaget', 5: 'Fristen',
    6: 'Dokumentene, datoene og den nye saken', 7: 'Endringsordren og bestridelsen',
    8: 'Visningen, sakslisten og rapporten', 9: 'Serveren og basen', 10: 'Skjemaene',
    0: 'Utenfor (forseringen og godkjenningen)',
}
ETTER_LISTE = {'FH': 3, 'KO': 2, 'SK': 2, 'TK': 2, 'VK': 4, 'VT': 4, 'FT': 5, 'LF': 1, 'UT': 1, 'EB': 7, 'SR': 9, 'SL': 9, 'D1': 9, 'D2': 9}
ETTER_TEMA = {
    'journalen og formatet': 1, 'oppgjørsformene og kravpostene': 4, 'dokumenter, innlegg og vedlegg': 6,
    'datoene og rettingen av dem': 6, 'bestridelse og fradrag': 7, 'endringsordren og flere saker': 7,
    'fristdatoen og fullmakten': 7, 'rapporten, sakslisten og visningen': 8, 'forholdslista': 8,
    'skjemaene og hva som tilbys': 10, 'forsering': 0,
}
ETTER_MODUL = [
    (r'^kjerne/spor/vederlag/', 4), (r'^kjerne/regler/vederlag', 4), (r'^kjerne/spor/frist/', 5), (r'^kjerne/regler/frist', 5),
    (r'^kjerne/spor/forhold/', 3), (r'^kjerne/regler/forhold', 3),
    (r'^kjerne/utledning/(registreringen|rettingen|varselsdatoene|dagene)', 6), (r'^kjerne/kommandoer/(vedlegg|rettingen)', 6),
    (r'^kjerne/(utledning/(visning|rapport|telling|kjedene|slikdenvises)|spor/\w+/visning)', 8),
    (r'^kjerne/(kommandoer|utledning)/(endringsordre|bestridelse|bestridelsen|oppgjoeret|poster)', 7),
]


def steget(r):
    """Temaet i lista går foran, så modulen regelen står i, og til slutt hvilken del av lista den er fra."""
    if r['liste'] not in ('SR', 'SL', 'D1', 'D2'):
        if r.get('mangler') in ETTER_TEMA:
            return ETTER_TEMA[r['mangler']]
        if 'forsering' in r.get('tema', []):
            return 0
        if r['liste'] in ('KO', 'SK', 'UT', 'TK', 'LF'):
            for monster, steg in ETTER_MODUL:
                if re.match(monster, r['sted'][0] if r['sted'] else ''):
                    return steg
    elif {'forsering', 'godkjenning'} & set(r.get('tema', [])):
        return 0
    return ETTER_LISTE[r['liste']]


def omraader(ider):
    """FH-01, FH-02, FH-03 blir FH-01–03."""
    ut = []
    for liste in dict.fromkeys(i.split('-')[0] for i in ider):
        tall = sorted(int(i.split('-')[1]) for i in ider if i.startswith(liste + '-'))
        deler, start, forrige = [], tall[0], tall[0]
        for t in tall[1:] + [None]:
            if t is not None and t == forrige + 1:
                forrige = t
                continue
            deler.append(f'{start}' if start == forrige else f'{start}–{forrige}')
            start = forrige = t
        ut.append(f'**{liste}** ' + ', '.join(deler))
    return ' · '.join(ut)


def main():
    rader = regler()
    filer = sorted(p.relative_to(REPO / 'kjerne').as_posix() for p in (REPO / 'kjerne').rglob('*.ts') if 'tester' not in p.parts)
    per = collections.defaultdict(collections.Counter)
    for r in rader:
        if m := modulen(r):
            per[m][utfallet(r)] += 1
    klasse = {}
    for f in filer:
        if f in SKRIVES:
            klasse[f] = 'Skrives på nytt'
        elif f in TYPEFEIL or per[f]['endres'] or per[f]['faller']:
            klasse[f] = 'Kopieres og endres'
        else:
            klasse[f] = 'Kopieres uendret'
    linjer = {f: len((REPO / 'kjerne' / f).read_text().splitlines()) for f in filer}
    sam = ['| | Moduler | Linjer | Rader som er like | Rader som endres | Rader som faller |', '| --- | --- | --- | --- | --- | --- |']
    for k in ('Kopieres uendret', 'Kopieres og endres', 'Skrives på nytt'):
        ff = [f for f in filer if klasse[f] == k]
        c = sum((per[f] for f in ff), collections.Counter())
        sam.append(f"| **{k}** | {len(ff)} | {sum(linjer[f] for f in ff):,} | {c['likt'] + c['spørsmål']} | {c['endres']} | {c['faller']} |".replace(',', ' '))
    c = sum(per.values(), collections.Counter())
    sam.append(f"| **Til sammen** | {len(filer)} | {sum(linjer.values()):,} | {c['likt'] + c['spørsmål']} | {c['endres']} | {c['faller']} |".replace(',', ' '))
    tab = ['| Modulen | Linjer | Hvordan | Like | Endres | Faller | Typefeil |', '| --- | --- | --- | --- | --- | --- | --- |']
    tab += [f"| `{f}` | {linjer[f]} | {klasse[f]} | {per[f]['likt'] + per[f]['spørsmål']} | {per[f]['endres']} | {per[f]['faller']} | {TYPEFEIL.get(f, 0)} |" for f in filer]
    ider = collections.defaultdict(list)
    tall = collections.defaultdict(collections.Counter)
    for r in rader:
        s = steget(r)
        ider[s].append(r['id'])
        tall[s][utfallet(r)] += 1
        tall[s]['mangler'] += r.get('dekning') in ('mangler', 'delvis')
    steg = ['| Steget | Rader | Like | Endres | Faller | Spørsmål | Mangler eller delvis i modellen og prøven |', '| --- | --- | --- | --- | --- | --- | --- |']
    steg += [f"| {s or '–'}. {STEG[s]} | {len(ider[s])} | {tall[s]['likt']} | {tall[s]['endres']} | {tall[s]['faller']} | {tall[s]['spørsmål']} | {tall[s]['mangler']} |".replace('–. ', '') for s in STEG]
    t = sum(tall.values(), collections.Counter())
    steg.append(f"| **Til sammen** | {len(rader)} | {t['likt']} | {t['endres']} | {t['faller']} | {t['spørsmål']} | {t['mangler']} |")
    assert sum(map(len, ider.values())) == len(rader) == len({i for v in ider.values() for i in v})
    print('\n'.join(sam + [''] + steg))
    if '--skriv' in sys.argv:
        for fil, merke, nytt in (
            ('byggemaaten.md', 'sammendraget', sam), ('byggemaaten.md', 'modulene', tab), ('stegene-radene.md', 'stegene', steg),
            ('stegene-radene.md', 'radene', [f'### {f"Steg {s}: " if s else ""}{STEG[s]} ({len(ider[s])})\n\n{omraader(ider[s])}\n' for s in STEG]),
        ):
            sti = HER.parent / fil
            tekst = sti.read_text()
            ny, n = re.subn(f'(<!-- {merke} -->).*?(<!-- /{merke} -->)', lambda m: m[1] + '\n\n' + '\n'.join(nytt).rstrip() + '\n\n' + m[2], tekst, flags=re.S)
            assert n == 1, (fil, merke)
            sti.write_text(ny)


if __name__ == '__main__':
    main()
