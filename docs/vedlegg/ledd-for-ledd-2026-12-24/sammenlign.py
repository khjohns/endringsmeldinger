"""Sammenligner tallene og ordene i forloep.ts med det kjernen eller modellen ga: sammenlign.py <ut.jsonl> [forløp ...].

Teksten i «ventet» sammenlignes ikke, men skrives ut så den kan leses."""
import json,sys
fil=sys.argv[1]; kun=set(sys.argv[2:])
def norm(v): 
    if isinstance(v,dict):
        return {k:v[k] for k in sorted(v)}
    return v
def slaa(v,under):  # subsidiært gjelder bare postene det nevner
    return v
for l in open(fil):
    d=json.loads(l); f=d['fikk']; id=d['id']
    if kun and id not in kun: continue
    if isinstance(f,str): print(f"!! {id}/{d['etter']} {d['spor']}: {f[:230]}"); continue
    if 'vises' not in f: print(f"-- {id}/{d['etter']} {d['spor']}: VENTET {d.get('vises')} {d.get('ventet')} | FIKK {json.dumps(f,ensure_ascii=False)[:400]}"); continue
    av=[]
    if 'naa' in d and norm(d['naa'])!=norm(f['naa']): av.append('naa')
    h=[x['verdi'] for x in d.get('hvis',[])]
    def med(v,w): 
        return all(w.get(k)==x for k,x in v.items()) if isinstance(v,dict) and isinstance(w,dict) else v==w
    if 'hvis' in d or f['hvis']:
        fh=[]
        for x in f['hvis']:
            if x not in fh: fh.append(x)
        fh=[x for x in fh if x!=0] if len(fh)>len(h) else fh
        if len(h)!=len(fh) or not all(med(a,b) for a,b in zip(h,fh)): av.append('hvis')
    for v in d.get('vises',[]):
        x='godkjent' if v=='godkjent i en del' else v
        if x not in f['vises']: av.append('vises:'+v)
    lv=set(x for y in d.get('hvis',[]) for x in y['forutsetter'])
    if lv and lv!=set(f['ledd']): av.append('ledd')
    print(f"{'OK' if not av else 'XX'} {id}/{d['etter']} {d['spor']} {av}")
    if av or d.get('ventet'):
        print('     ventet',json.dumps({k:d[k] for k in('naa','hvis','vises','ventet') if k in d},ensure_ascii=False))
        print('     fikk  ',json.dumps(f,ensure_ascii=False)[:600])
