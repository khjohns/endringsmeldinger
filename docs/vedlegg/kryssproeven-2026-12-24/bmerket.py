"""Hva kjernen gjør i forløpene der B og B′ er ulike: bmerket.py <kavk.json> <mappa med resultatene>"""
import collections, json, sys
forloep = {f['id']: f for f in json.load(open(sys.argv[1]))}
for u in ('av', 'pr3482', 'e2'):
    n = collections.Counter()
    for y in json.load(open(f'{sys.argv[2]}/{u}-A-kavk-0.json'))['ut']:
        f = forloep[y['id']]
        spor = next(b['spor'] for b in f['brev'] if b['art'] == 'krav')
        for r, o in zip(y['rekker'], f['rekker']):
            g = next(b for b in f['brev'] if b['art'] == 'aksept' and b['spor'] == 'forhold')
            e = next(b for b in f['brev'] if b['art'] == 'aksept' and b['spor'] != 'forhold' and b['dag'] > g['dag'])
            plass = 'avkallet lagt til før godtakelsen av beløpet' if o.index(g['navn']) < o.index(e['navn']) else 'avkallet lagt til etter'
            s = next(b for b in f['brev'] if b['navn'] == e['gjelder'])
            nytt = 'byggherren svarte etter avkallet' if s['dag'] > g['dag'] else 'byggherren svarte før avkallet'
            staar = r['lest'][spor]['krav'] is not None
            n[nytt, plass, r.get('avvist', 'godtatt').split(':')[-1].strip(), 'kravet står' if staar else 'kravet borte'] += 1
    print(u, sum(n.values()), 'rekkefølger')
    for k, v in sorted(n.items()): print('  ', v, *k, sep=' | ')
