"""Regner ut tabellene i ../byggemaaten.md og ../stegene-radene.md av registeret over særreglene (docs/saerregler/).

Kjør: python3 moduler.py [--skriv].
"""
import collections
import re
import sys
import tomllib
from pathlib import Path

HER = Path(__file__).parent
REPO = HER.parents[3]
MAPPE = REPO / 'docs/saerregler/regler'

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
    return [dict(r, liste=fil.stem) for fil in sorted(MAPPE.glob('*.toml')) for r in tomllib.loads(fil.read_text())['regel']]


def utfallet(r):
    if r['utfall'] == 'faller':
        return 'faller'
    return 'spørsmål' if r['utfall'] == 'spørsmål' else 'endres' if r.get('endring') else 'likt'


def modulen(r):
    return next((s.split(':')[0].removeprefix('kjerne/') for s in r.get('sted', []) if s.startswith('kjerne/')), None)


SERVEREN = ('SR', 'SL', 'D1', 'D2')
STEG = {
    1: 'Den første hele saken (1a og 1b)', 2: 'Dokumentene, datoene og den avsluttede saken', 3: 'Vederlaget', 4: 'Fristen', 5: 'Flere saker',
    6: 'Endringsordren, fristdatoen og fullmakten', 7: 'Endringsordren på papir', 8: 'Bestridelsen, fradragene og rapporten',
    -1: 'Serveren og basen, uten endring', 0: 'Godkjenningen og forseringssaken',
}
# Lest rad for rad: Temaet i registeret er forsering, men regelen gjelder opprettelsen, trekket eller valget av forsering.
LEST = {
    'D1-34': 1, 'D1-39': 1, 'D2-39': 1, 'EB-66': 1, 'LF-24': 1, 'SL-36': 1, 'KO-24': 3, 'FT-98': 4, 'UT-91': 4, 'SR-179': 4, 'UT-92': 6,
}
# Det første som passer, gjelder: temaet i registeret, modulen regelen står i, delen av registeret, og til slutt ordene i den.
TEMAET = [
    ('papirordre', 7), ('bestridelse og fradrag', 8), ('endringsordren og flere saker', 6), ('fristdatoen og fullmakten', 6), ('fullmakt', 6),
    ('rapporten, sakslisten og visningen', 8), ('forholdslista', 8), ('flere saker', 5), ('dokumenter, innlegg og vedlegg', 2),
    ('datoene og rettingen av dem', 2), ('oppgjørsformene og kravpostene', 3),
]
MODULEN = [
    (r'(spor|regler)/vederlag', 3), (r'(spor|regler)/frist', 4), (r'(spor|regler)/forhold', 1),
    (r'utledning/(registreringen|rettingen|varselsdatoene|dagene)|kommandoer/(vedlegg|rettingen)', 2),
    (r'(kommandoer|utledning|innganger)/(endringsordre|poster)', 6), (r'(bestridelse|oppgjoeret)', 8), (r'utledning/(rapport|telling|kjedene)', 8),
]
DELEN = {'VK': 3, 'VT': 3, 'FT': 4, 'EB': 6, 'FH': 1}
ORDENE = [
    (r'papir', 7), (r'bestrid|fradrag', 8), (r'endringsordre', 6), (r'annen sak|andre saker|flere saker|to saker|den nye saken', 5),
    (r'vederlag|beløp|krone| kr\b|enhetspris|regningsarbeid|oppgjørsform|kravpost|34\.', 3),
    (r'fristforleng|fristen for|\bdager\b|forespørsel|33\.', 4),
    (r'dokument|registrert (brev|korr|krav|svar|varsel)|vedlegg|innlegg|\bfil\b|filen|rettet|retting|utenfor løsningen', 2),
]


def steget(r):
    """Steget der regelen først kan prøves i et forløp."""
    if r['id'] in LEST:
        return LEST[r['id']]
    tema = set(r.get('tema', []))
    if 'forsering' in tema or ('godkjenning' in tema and r['liste'] in SERVEREN):
        return 0
    if r['liste'] in SERVEREN and r['utfall'] == 'med videre' and not r.get('endring'):
        return -1
    sted = (r.get('sted') or [''])[0]
    return next((s for t, s in TEMAET if t in tema), None) \
        or next((s for m, s in MODULEN if re.search(m, sted)), None) \
        or DELEN.get(r['liste']) \
        or next((s for m, s in ORDENE if re.search(m, r['regel'], re.I)), 1)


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
    # Uten rader og typefeil, men svarer på varselet alene, som VS-U146 punkt 16 begrenser.
    klasse['kommandoer/standpunkter.ts'] = 'Kopieres og endres'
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
        tall[s]['uten test'] += r['utfall'] != 'faller' and not r.get('tester') and not any(x.startswith('M:') for x in r.get('dekker', []))
    steg = ['| Steget | Rader | Like | Endres | Faller | Spørsmål | Mangler eller delvis i modellen og prøven | Uten test |', '| --- | --- | --- | --- | --- | --- | --- | --- |']
    steg += [f"| {s if s > 0 else '–'}. {STEG[s]} | {len(ider[s])} | {tall[s]['likt']} | {tall[s]['endres']} | {tall[s]['faller']} | {tall[s]['spørsmål']} | {tall[s]['mangler']} | {tall[s]['uten test']} |".replace('–. ', '') for s in STEG]
    t = sum(tall.values(), collections.Counter())
    steg.append(f"| **Til sammen** | {len(rader)} | {t['likt']} | {t['endres']} | {t['faller']} | {t['spørsmål']} | {t['mangler']} | {t['uten test']} |")
    assert sum(map(len, ider.values())) == len(rader) == len({i for v in ider.values() for i in v})
    print('\n'.join(sam + [''] + steg))
    if '--skriv' in sys.argv:
        for fil, merke, nytt in (
            ('byggemaaten.md', 'sammendraget', sam), ('byggemaaten.md', 'modulene', tab), ('stegene-radene.md', 'stegene', steg),
            ('stegene-radene.md', 'radene', [f'### {f"Steg {s}: " if s > 0 else ""}{STEG[s]} ({len(ider[s])})\n\n{omraader(ider[s])}\n' for s in STEG]),
        ):
            sti = HER.parent / fil
            tekst = sti.read_text()
            ny, n = re.subn(f'(<!-- {merke} -->).*?(<!-- /{merke} -->)', lambda m: m[1] + '\n\n' + '\n'.join(nytt).rstrip() + '\n\n' + m[2], tekst, flags=re.S)
            assert n == 1, (fil, merke)
            sti.write_text(ny)


if __name__ == '__main__':
    main()
