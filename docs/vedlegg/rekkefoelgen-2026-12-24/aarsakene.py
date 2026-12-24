#!/usr/bin/env python3
"""PRØVE (#3425). Hvor mange av forløpene som avviker i dagens kjerne, som fortsatt avviker når en årsak er tatt bort.
aarsakene.py <mappe med r4 og aars_*> <avvik.json>"""
import collections, glob, json, os, re, sys
rot, avvik = sys.argv[1], set(json.load(open(sys.argv[2])))
def tell(mappe, utgave):
    n = collections.defaultdict(collections.Counter)
    per = collections.defaultdict(set)
    for fil in glob.glob(f'{rot}/{mappe}/{utgave}-[AB]-*.json'):
        for f in json.load(open(fil))['ut']:
            i = re.sub('(ny|gammel)$', '', f['id'])
            if i not in avvik or f['aapent']: continue
            for r in f['rekker'][1:] if len(f['rekker']) > 1 else []:
                if 'avvist' in r:
                    if not r['utenfor']: continue
                    per[i].add('avvist')
                tung = [x for x in r['feil'] if x != 'subsidiært']
                per[i].update(tung); per[i].update(['saken feil'] if tung else [])
                if 'subsidiært' in r['feil']: per[i].add('subsidiært')
    for i, x in per.items():
        n[i[0]].update(x); n[i[0]]['minst ett'] += bool(x)
    return n
F = ['minst ett', 'avvist', 'saken feil', 'beløp', 'enighet', 'bortfall', 'forholdet', 'subsidiært']
print('tatt bort | sett | ' + ' | '.join(F))
for m, u, navn in [('r4', 'av', 'ingenting')] + [(f'aars_{a}', 'av', a) for a in ['1', 'T1', '2', 'T2', '3', 'T3', 'ny', '12', '13', '23', '123']] + [('r4', 'a', '4 (a)'), ('aars_1', 'a', '1 og 4'), ('aars_123', 'a', '1–4')]:
    if not os.path.isdir(f'{rot}/{m}'): continue
    n = tell(m, u)
    for s in 'AB': print(f'{navn} | {s} | ' + ' | '.join(str(n[s][x]) for x in F))
