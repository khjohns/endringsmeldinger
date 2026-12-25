"""python3 -B sok.py [delrom hendelser ...]. Uten argumenter: søk og JSON."""
from collections import Counter
from itertools import permutations, product
from functools import lru_cache
from time import monotonic
import json
import sys
from vedtak import (Sak, DOK, HEL, KRAV, besvart, dokument_id, emne, les,
                    send, utfall, merker, kan_mot, vis)

DOKUMENT = ("@s @r @m @k @l @t @z @i @p @g @d @e mots motr motmA motmX motmL motmL+motmX "
            "motk motl mott motz moti motp holds holdk holdt holdg holdi holdmA+holdmX "
            "holde slipps slippk slippmX")
EN = ("a a2 ay axy a0 =A <A ~A ^A gA lA tA iX iY uX uY gX gY iX+<A "
      "iX+=A uX+<A uX+=A gX+lA iX+iY+<A nei ja P dag ordre papir " + DOKUMENT)
TO = EN + " b bx a+bx a+b =B <B gB tB =A+=B iXA iXB uXA uXB iXA+<A iX+<A+<B tA+tB"
# Lengde, mulige poster, X, Y, alfabet, eventuelt startbrev.
ROM = {
    "en": (3,"A","V7","V6",EN,""),
    "to": (3,"AB","V7","V6",TO,""),
    "A": (3,"A","V7","V6",EN,"a"),
    "AB": (3,"AB","V7","V6",TO,"a+bx"),
    "trekk": (6,"A","V7","-","a dag @k @l @z tA motz motk motl",""),
    "dato": (5,"A","V7","-", "a @k @l @s @r tA dag motk motl mots motr =A slipps",""),
    "dokument": (5,"A","V7","-", "a @m @s @g motmA motmX motmL motmL+motmX mots holdg <A uX nei",""),
    "vilkar": (5,"A","V7","V6","a axy iX+<A iX+iY+<A <A ^A gA lA uX uY gX P nei",""),
    "betinget": (5,"A","V7","V6","a @s @p @m mots motp motmA motmL P nei iX uX gX",""),
    "versjon": (5,"A","V7","V7","a a2 ay =A <A gA tA iX iX+<A uX",""),
    "del": (4,"AB","V7","V7","a+bx b bx =A+=B iX iXA iXA+<A iX+<A+<B uXA gX uX gA gB",""),
    "tap": (5,"A","V5","V6","axy iX iX+<A iY+<A gX uX gA <A",""),
    "bytte": (5,"A","V7","eldre V7","a @v bytt <A gA nY nY+<A iY iY+<A iX+<A",""),
    "sak": (5,"A","V7","-","a nei ja avslag ut grunn frafalt frafalt+<A tA <A gA",""),
    "frist": (4,"F","V2","V3","fxy =F <F gF lF iX iX+iY+=F iH+<F uH gH uX gX gY ordre papir",""),
    "nyfrist": (5,"F","V3","V3","f3 iX+=F iY+=F =F gX uX gF tF",""),
    "alle": (4,"ABF","V1","V4","a+bx+fxy fxy =F =A =B iX iX+=A+=B+=F gX uX delt nei ja papir ordre",""),
    "merknad": (4,"A","V8","-","a <A =A gA iX",""),
}

def start(navn):
    _,poster,x,y,_,foer=ROM[navn]
    s=Sak(poster,(x,y),"?" if navn=="sak" else "ja")
    return send(s,foer) if foer else s

def etikett(s,a,v):
    if (not s.ordre and v.status=="ubesvart" and s.p[a].k==s.forste
            and any(DOK[d].innhold.startswith("svar") for d in s.reg)):
        return "registrert svar"
    return v.status

def eksport(s):
    poster={}
    vs,kr,dager=utfall(s)
    for a,p in s.p.items():
        v=vs[a]
        svar=None
        if p.v:
            svar=dict(nr=p.v.nr,dato=p.v.dato,krav=p.v.krav.nr,
                      rader=dict(p.v.rader),vilkar=p.v.vilkar,ekstra=p.v.ekstra)
        tekst=etikett(s,a,v)
        basis=p.v.krav if v.ak else p.k
        poster[a]=dict(krav=p.k._asdict() if p.k else None,svar=svar,trekk=p.trekk or None,
                       visning=tekst,aktive=s.gjelder(a,basis) if basis else "",
                       bytte=p.bytte or None,godtatt=p.ak if p.ak and v.ak else None,
                       status=v.status,belop=v.belop,gjenstaar=v.vilkar)
    return dict(dag=s.dag,grunn=s.grunn,P=s.P,poster=poster,
                innsigelser={x+a:r._asdict() for (x,a),r in sorted(s.i.items())},
                sum=kr,dager=dager,ordre=s.ordre,merker=merker(s),
                kan_svare=[d for d in merker(s) if kan_mot(s,d)],
                avsluttet=bool(s.ut or s.lukket or s.ordre))

@lru_cache(None)
def varianter(h):
    return tuple("+".join(v) for v in permutations(h.split("+")))

def kontrollsum(s,a):
    """Lag en ny begrunnelse for hvert bidrag uten å bruke vis()."""
    p=s.p[a]
    if s.ordre or p.trekk or not p.k or s.grunn[a=="F"] not in ("ja","frafalt"):
        return None
    k,v=p.k,p.v
    ak=bool(v and p.ak and p.ak[0]==v.nr and p.ak[2]>=k.nr)
    basis=v.krav if ak else k
    for x in basis.bygger+("H" if a=="F" else ""):
        r=s.regel(x,a)
        if s.typer[x] in HEL and r.godtatt and (r.godtatt>=basis.nr or v and v.krav.nr==k.nr):
            return 0
    if not v or (v.ekstra and not s.P):
        return None
    riktig=""
    koblet = {x for x in basis.bygger+("H" if a=="F" else "") if s.regel(x,a).nr>0}
    if koblet.difference(v.vilkar):
        return None
    for x in v.vilkar:
        r=s.regel(x,a)
        if r.godtatt:
            riktig+=x
        elif r.nr>=0:
            return None
    n=dict(v.rader).get(riktig)
    if ak and p.ak[1]==riktig:
        return n
    if v.krav.nr==k.nr and n==k.belop and not riktig:
        return n
    return None

def videre(s):
    if s.ordre:
        return
    if s.ut:
        s=send(s,"grunn")
    if s and s.lukket:
        s=send(s,"ja")
    if not s or s.ut or s.lukket:
        yield "7 åpning"
        return
    for d in merker(s):
        ny=send(s,"slipp"+d)
        if not ny or d in merker(ny):
            yield "7 merke"
    for a,p in s.p.items():
        if p.bytte:
            ny=send(s,"n"+p.bytte+("+="+a if besvart(p) else ""))
            if not ny or ny.p[a].bytte:
                yield "7 bytte"
        if p.k and not p.trekk:
            ny=send(s,"="+a)
            if not ny or not besvart(ny.p[a]) or not send(s,"t"+a):
                yield "7 krav"

def samme_belop(s,d,t,begge,lav):
    # Samme opplysninger som direkte svarbrev, fulgt av T sitt brev.
    h={"s":"<A","r":"!A","p":"^A","mA":"iX+<A"}[d]
    # Etter uttrykkelig frafall eller godtakelse av X skal vi ikke
    # skape en ny innsigelse bare på brevsiden.
    if d=="mA" and s.regel("X","A").nr:
        h="<A"
    b=send(s,h)
    if not b:
        return None
    b=send(b,("lA" if lav else "gA")+("+gX" if begge else ""))
    if not b:
        return None
    def vilkar(u):
        v=u.p["A"].v
        valgt = u.p["A"].ak[1]
        return (dict(v.rader)[valgt],valgt,v.ekstra,vis(u,"A").vilkar,utfall(u)[1])
    return vilkar(b)==vilkar(t)

def sjekk(s,h,t,tall):
    vs,kr,dager=utfall(t)
    fasit={a:kontrollsum(t,a) for a in t.p}
    for a,v in vs.items():
        if (v.belop if v.med() else None)!=fasit[a]:
            yield "6 post"
    if kr!=sum(n or 0 for a,n in fasit.items() if a!="F") or dager!=fasit.get("F"):
        yield "6 sum"
    if h.startswith("@") or h=="papir":
        if (s.p,s.i,s.grunn,s.ordre,utfall(s))!=(t.p,t.i,t.grunn,t.ordre,(vs,kr,dager)):
            yield "1 papir" if h=="papir" else "1 dokument"
        elif any(etikett(s,a,v)!=etikett(t,a,v) for a,v in vs.items()):
            yield "1 visning"
        return
    if h in ("dag","ordre"):
        return
    part,deler=les(h)
    for v in varianter(h)[1:]:
        tall["permutasjoner"]+=1
        ny=send(s,v)
        if not ny or ny.__dict__!=t.__dict__:
            yield "9 brev"
    emner={emne(hh) for hh in deler}
    andre={emne(hh):dokument_id(hh) for hh in deler if hh.startswith("mot")}
    for a,p in s.p.items():
        q=t.p[a]
        if p.trekk and not q.trekk and part=="B":
            if a not in andre or DOK[andre[a]].dato<=p.trekk:
                yield "5 uten nytt krav"
            else:
                yield "5 nytt dokument uten T-brev"
        if a not in emner and not ({"ut","avslag"} & set(deler)):
            bytte=p.bytte in emner and not q.bytte
            if p!=q and not (bytte and q==p._replace(k=p.k._replace(bygger=p.bytte),bytte="")):
                yield "8 annen post"
        if part=="B":
            if p.ak!=q.ak:
                yield "4 godtakelse"
            if p.k!=q.k or p.trekk!=q.trekk:
                if p.bytte and q.k==p.k._replace(bygger=p.bytte):
                    pass
                elif a not in andre or not kan_mot(s,andre[a]):
                    yield "4 T uten kilde"
                elif (q.trekk and andre[a] not in ("t","z")) or (not q.trekk and q.k.belop!=DOK[andre[a]].verdi):
                    yield "4 T feil innhold"
        elif p.v!=q.v:
            if a not in andre or not kan_mot(s,andre[a]) or dict(q.v.rader)[""]!=DOK[andre[a]].verdi:
                yield "4 B uten kilde"
        if p.k and a not in emner and "G" not in emner and emner.intersection("XYH"):
            grunnlag=p.k.bygger+p.bytte+("H" if a=="F" else "")
            if p.ak and p.v and p.ak[0]==p.v.nr:
                grunnlag+=p.v.krav.bygger
            if not emner.intersection(grunnlag) and vis(s,a)!=vs[a]:
                yield "3 annet varsel"
        if p.ak and all((b.startswith("u") and b!="ut") or b=="slippmX" for b in deler):
            if vis(s,a).ak:
                tall["frafall"]+=1
                if not vs[a].ak or vs[a].belop!=vis(s,a).belop:
                    if set(p.ak[1]) & emner:
                        yield "11 tapsrad"
                    else:
                        yield "11 gunstig rad"
    for x,a in s.i.keys() | t.i.keys():
        r,q=s.regel(x,a),t.regel(x,a)
        if r==q:
            continue
        if x not in emner and not (x=="H" and "F" in emner):
            yield "8 annet varsel"
        if part=="T" and (r.nr!=q.nr or r.dato!=q.dato) and x not in andre:
            yield "4 innsigelse"
        if part=="B" and q.godtatt and r.godtatt!=q.godtatt:
            yield "4 aksept av innsigelse"
        if any(b in ("i"+x+"A","u"+x+"A","i"+x+"B","u"+x+"B") and b[2]!=a for b in deler):
            yield "3 delvis"
    if "G" not in emner and (s.grunn,s.P)!=(t.grunn,t.P):
        yield "8 forhold"
    if andre.get("A") in ("s","r","p","mA") and s.p["A"].k==s.forste and s.forste.belop==100:
        test=samme_belop(s,andre["A"],t,"motmX" in deler,"motmL" in deler)
        if test is not None:
            tall["beløpspar"]+=1
            if not test:
                yield "10 vilkår"

def sok(navn,lagre,tall,funn):
    grense,_,_,_,alfabet,_=ROM[navn]
    valg=alfabet.split()
    grupper={}
    faste={}
    n=0
    def ga(s,sti,monster,dok):
        nonlocal n
        if len(sti)<=3:
            lagre(navn,sti,s)
        for feil in videre(s):
            funn(feil,navn,sti)
        if len(dok)>1:
            # Også permutasjoner med et brev mellom registreringene.
            k=monster,dok,s.reg_ak
            fast=k,tuple(sorted(s.reg.items()))
            if fast in faste:
                gammel,annen=faste[fast]
                tall["regpar faste"]+=1
                if gammel.__dict__!=s.__dict__:
                    funn("2 samme brevplass",navn,sti,annen)
            else:
                faste[fast]=s,sti
            if k not in grupper:
                grupper[k]=(s,sti)
            elif grupper[k][0].reg!=s.reg:
                gammel,annen=grupper[k]
                tall["regpar flyttet"]+=1
                if eksport(gammel)!=eksport(s):
                    funn("2 med mellomliggende brev",navn,sti,annen)
        if len(sti)==grense:
            return
        for h in valg:
            t=send(s,h)
            if not t:
                for v in varianter(h)[1:]:
                    tall["avviste permutasjoner"]+=1
                    if send(s,v):
                        funn("9 avvist brev",navn,sti+(h,))
                continue
            n+=1
            ny=sti+(h,)
            for feil in sjekk(s,h,t,tall):
                funn(feil,navn,ny)
            reg=h.startswith("@") or h=="papir"
            ga(t,ny,monster+("@" if reg else h,),dok|{h} if reg else dok)
    ga(start(navn),(),(),frozenset())
    return n

def hoved():
    tid=monotonic()
    tall,feil=Counter(),{}
    indeks,poster={},[]
    def lagre(navn,sti,s):
        tekst=json.dumps(eksport(s),ensure_ascii=False,separators=(",",":"))
        nr=indeks.setdefault(tekst,len(indeks))
        for variant in product(*(varianter(h) for h in sti)):
            poster.append((navn,variant,nr))
    def funn(kode,navn,sti,annen=()):
        if kode not in feil or len(sti)<len(feil[kode][1]):
            feil[kode]=(navn,sti,annen)
    for navn in ROM:
        n=sok(navn,lagre,tall,funn)
        tall["forløp"]+=n
        print(navn,n,flush=True)
    meta=dict(utkast=14,maaned="2026-10",startdag=3,
              koder={"@":"registrer", "@m":["mA","mX"], "hold":"fasthold", "slipp":"frafall",
                     "mot":"svar eller godta", "motmL":"godta 40 hvis X fører fram",
                     "=":"hele", "<":"20 mindre eller 8 dager", "^":"80 gitt P", "~":"uten beløp",
                     "t":"trekk", "i":"innsigelse", "g":"godta innsigelse eller gunstig rad",
                     "l":"godta tapsrad", "u":"frafall", "n":"ingen innsigelse", "H":"ikke hindret",
                     "P":"ekstra vilkår oppfylt", "dag":"neste dag","ut":"trekk påberopelsen",
                     "grunn":"ny påberopelse","delt":"nei vederlag, ja frist",
                     "avslag":"godta avslag og trekk alt","f3":"14 dager med nytt V3"},
              dokumenter={d:v._asdict() for d,v in DOK.items()},
              krav=KRAV,rom={navn:dict(poster=p,X=x,Y=y,start=foer,hendelser=alf.split(),grunn="?" if navn=="sak" else "ja")
                             for navn,(_,p,x,y,alf,foer) in ROM.items()})
    with open("forlop.json","w",encoding="utf-8") as f:
        f.write('{"meta":'+json.dumps(meta,ensure_ascii=False)+',"utfall":[\n')
        f.write(",\n".join(indeks))
        f.write('],\n"forlop":')
        json.dump(poster,f,ensure_ascii=False,separators=(",",":"))
        f.write("}\n")
    print(dict(tall),len(poster),"JSON-forløp",len(indeks),"utfall")
    for kode,(navn,sti,annen) in sorted(feil.items()):
        print(kode,"->",navn,*sti,"/" if annen else "",*annen)
    print(round(monotonic()-tid,2),"sekunder")

def kontroller_json():
    with open("forlop.json", encoding="utf-8") as f:
        data=json.load(f)
    antall=Counter()
    # Prefiksene kommer før utvidelsene. Spill også av alle brevpermutasjoner.
    foer={}
    for navn,sti,nr in data["forlop"]:
        assert len(sti)<=3
        s=send(foer[navn,tuple(sti[:-1])],sti[-1]) if sti else start(navn)
        assert s and json.loads(json.dumps(eksport(s)))==data["utfall"][nr], (navn,sti)
        if len(sti)<3:
            foer[navn,tuple(sti)]=s
        antall[len(sti)]+=1
    print("Kontrollert per lengde",dict(antall))

if __name__=="__main__":
    if len(sys.argv)==1:
        hoved()
    elif sys.argv[1]=="--kontroll":
        kontroller_json()
    else:
        s=start(sys.argv[1])
        tillatt={v for r in ROM.values() for x in r[4].split() for v in varianter(x)}
        for h in sys.argv[2:]:
            if h not in tillatt:
                raise SystemExit("Ukjent hendelse: "+h)
            s=send(s,h)
            if not s:
                raise SystemExit("Ikke tilgjengelig: "+h)
        print(json.dumps(eksport(s),ensure_ascii=False,indent=2))
