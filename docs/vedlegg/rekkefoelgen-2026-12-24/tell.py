#!/usr/bin/env python3
"""PRØVE (#3425). Teller resultatene: tell.py <mappe med utgave-SETT-del.json> [-v]
Et forløp telles når minst én rekkefølge har feilen. Bare forløp fasiten svarer på, og som blir riktige når brevene
legges til i den rekkefølgen de ble sendt, er med. Kolonnene kan overlappe."""
import collections, glob, json, sys
F = ['beløp', 'enighet', 'bortfall', 'forholdet']
grupper = collections.defaultdict(list); talt = collections.defaultdict(collections.Counter)
for fil in sorted(glob.glob(sys.argv[1] + '/*.json')):
    u, s, _ = fil.split('/')[-1][:-5].split('-'); d = json.load(open(fil))
    grupper[s, u] += d['ut']; talt[s, u].update({k.split(' viser til ')[0] if '#' not in k else k: 0 for k, _ in d['talt']})
    for k, v in d['talt']: talt[s, u][k.split(' viser til ')[0]] += v
print('sett utgave | svar/åpne | kan ikke i riktig rekkefølge | målt | avvist | saken feil | stille feil | ' + ' | '.join(F) + ' | bare «subsidiært» | rekkefølger med avvist, saken feil / alle')
for (s, u), ut in sorted(grupper.items()):
    svar = [f for f in ut if not f['aapent']]
    galt = lambda r: 'avvist' in r or bool(r['feil'])
    grunn = [f for f in svar if galt(f['rekker'][0])]
    ok = [f for f in svar if not galt(f['rekker'][0])]
    n = collections.Counter(); alle = av = fe = umulig = 0
    for f in ok:
        x = set()
        for r in f['rekker'][1:]:
            # Kan et brev fra løsningen ikke sendes i denne rekkefølgen, ville ikke parten fått sendt det.
            if 'avvist' in r and not r['utenfor']: umulig += 1; continue
            tung = set(r['feil']) - {'subsidiært'}
            alle += 1; av += 'avvist' in r; fe += bool(tung)
            if 'avvist' in r: x.add('avvist')
            if tung: x |= tung | {'saken feil'}
            if tung and 'avvist' not in r: x.add('stille')
            if 'subsidiært' in r['feil'] : x.add('subsidiært')
        if x - {'subsidiært'}: x.add('noe'); x.discard('subsidiært')
        n.update(x)
    p = lambda x: f'{n[x]} ({100*n[x]/len(ok):.1f} %)'
    print(f"{s} {u:5s}| {len(svar)}/{len(ut)-len(svar)} | {len(grunn)} | {len(ok)} | {p('avvist')} | {p('saken feil')} | {p('stille')} | " + ' | '.join(str(n[x]) for x in F) + f" | {n['subsidiært']} | {av}, {fe} / {alle}" + (f' (og {umulig} umulige)' if umulig else ''))
    if '-v' in sys.argv:
        def navn(r): return (r.get('avvist') or 'godtatt') + ' -> ' + ('+'.join(r['feil']) or 'riktig')
        g = collections.Counter(navn(f['rekker'][0]) for f in grunn); print('   riktig rekkefølge:', dict(g))
        g = collections.Counter(navn(r) for f in ok for r in f['rekker'][1:] if galt(r) and r.get('utenfor', True)); print('   annen rekkefølge:', dict(g.most_common(24)))
        if talt[s, u]: print('   kontroller som ikke holder:', dict(talt[s, u]))
