"""Utkast 14. Ett kall til send er én hendelse. Datoer i oktober 2026."""
from typing import NamedTuple
from itertools import combinations
from functools import lru_cache

HEL = {"V1", "V2", "V4", "V5", "hinder"}
KRAV = {"a": ("A",100,"X"), "a2": ("A",120,"X"), "ay": ("A",100,"Y"),
        "axy": ("A",100,"XY"), "a0": ("A",100,""), "b": ("B",200,"Y"),
        "bx": ("B",200,"X"), "f": ("F",14,"Y"), "fxy": ("F",14,"XY")}

class Dokument(NamedTuple):
    eier: str
    dato: int
    emne: str
    innhold: str
    verdi: int | None = None

# m er ett dokument med to standpunkter. Svarene gjelder første A.
DOK = {
    "k": Dokument("T",3,"A","krav",120), "l": Dokument("T",4,"A","krav",120),
    "z": Dokument("T",4,"A","trekk"),
    "t": Dokument("T",3,"A","trekk"), "g": Dokument("T",3,"A","godtakelse"),
    "s": Dokument("B",3,"A","svar",80), "r": Dokument("B",3,"A","svar",60),
    "p": Dokument("B",3,"A","svar hvis P",80),
    "i": Dokument("B",3,"X","innsigelse"),
    "mA": Dokument("B",3,"A","svar hvis X ikke fører fram",80),
    "mX": Dokument("B",3,"X","innsigelse"),
    "v": Dokument("T",1,"Y","varsel"), "d": Dokument("B",3,"A","dokumentasjon"),
    "e": Dokument("B",3,"A","ufordelt",80),
}

class Krav(NamedTuple):
    nr: int
    dato: int
    belop: int
    bygger: str

class Svar(NamedTuple):
    nr: int
    dato: int
    krav: Krav
    vilkar: str          # hver bokstav kan føre fram eller falle bort
    rader: tuple         # nøkkel = nøyaktig de som fører fram
    ekstra: bool = False

class Post(NamedTuple):
    k: Krav | None = None
    v: Svar | None = None
    ak: tuple = ()       # svarnummer, rad, brevnummer
    trekk: int = 0
    bytte: str = ""

class Regel(NamedTuple):
    nr: int = 0          # positiv for innsigelse, negativ for frafall
    dato: int = 0
    godtatt: int = 0     # brevnummer

class Sak:
    def __init__(self, poster="AB", typer=("V7","V7"), grunn="ja"):
        self.p = dict.fromkeys(poster, Post())
        self.typer = dict(zip("XY", typer), H="hinder")
        self.dag, self.nr = 3, 0
        self.grunn = (grunn, grunn)  # vederlag, frist
        self.P = self.lukket = self.ut = self.avslag = False
        self.sperre = 0
        self.ordre = ()
        self.forste = self.reg_ak = None
        self.i, self.reg, self.siste = {}, {}, {}
        self.brukt = frozenset()

    def kopi(self):
        ny = object.__new__(Sak)
        ny.__dict__ = self.__dict__.copy()
        ny.p, ny.i, ny.reg, ny.siste = self.p.copy(), self.i.copy(), self.reg.copy(), self.siste.copy()
        return ny

    def regel(self, x, a):
        return self.i.get((x,a), TOM)

    def rett(self, a):
        return self.grunn[a == "F"] in ("ja","frafalt","ordre")

    def gjelder(self, a, k):
        return "".join(x for x in k.bygger + ("H" if a == "F" else "")
                       if self.regel(x,a).nr > 0)

TOM = Regel()

def merker(s):
    if s.ordre:
        return ()
    synlig = []
    for d, registrert_etter in s.reg.items():
        doc = DOK[d]
        if d in s.brukt or d in ("v","d"):
            continue
        dato, nr = s.siste.get((doc.eier,doc.emne),(0,0))
        if nr > registrert_etter or dato > doc.dato:
            continue
        if doc.innhold == "krav" and s.p["A"].trekk > doc.dato:
            continue
        if doc.innhold == "innsigelse" and all(s.regel("X",a).nr > 0 for a in s.p):
            continue
        synlig.append(d)
    return tuple(sorted(synlig))

def kan_mot(s,d):
    doc = DOK[d]
    if s.ut or s.ordre:
        return False
    if d in ("i","mX"):
        for p in s.p.values():
            if besvart(p) and "X" in p.k.bygger and not (
                d=="mX" and "mA" in s.brukt and "X" in p.v.vilkar):
                return False
    return (d in merker(s) and d not in ("g","e")
            and s.siste.get((doc.eier,doc.emne),(0,0))[0] < doc.dato)

def registrer(s,d):
    deler = ("mA","mX") if d == "m" else (d,)
    doc = DOK[deler[0]]
    if deler[0] in s.reg or doc.dato > s.dag:
        return None
    if d in ("s","r","m","p","t","z","e") and (not s.forste or s.forste.dato > doc.dato):
        return None
    if d == "m" and "X" not in s.forste.bygger:
        return None
    t = s.kopi()
    if d == "g":
        v = s.p["A"].v
        if not v or v.dato > doc.dato or dict(v.rader)[""] is None:
            return None
        t.reg_ak = v.nr
    t.reg.update(dict.fromkeys(deler, s.nr))
    return t

@lru_cache(None)
def rader(vilkar):
    return tuple("".join(r) for n in range(len(vilkar)+1) for r in combinations(vilkar,n))

def nytt_svar(s,a,k,stil,nevnt,ekstra=False,dok=""):
    # Punkt 5: et enslig tall ved stående innsigelse er bare den gunstige raden.
    vil = s.gjelder(a,k)
    if dok == "mA" and "X" not in vil and not s.regel("X",a).nr:
        vil = "X" + vil
    tall = {"=":k.belop, "<":8 if a=="F" else k.belop-20, "~":None,
            "^":80, "!":60, "r":60, "s":80, "p":80, "e":80, "mA":80, "o":9 if a=="F" else 70}
    tabell = []
    for rad in rader(vil):
        if not rad:
            belop = tall[stil]
        elif any(s.typer[x] in HEL for x in rad):
            belop = 0
        elif stil == "~" or not set(rad) <= nevnt:
            belop = None
        else:
            belop = (6 if a=="F" else 40) if len(rad)==1 else 20
        tabell.append((rad,belop))
    return Svar(s.nr,s.dag,k,vil,tuple(tabell),ekstra)

def besvart(p):
    return bool(p.k and p.v and p.v.krav.nr == p.k.nr)

def krav(t,a,belop,bygger,dato):
    k = Krav(t.nr,dato,belop,bygger)
    t.p[a] = t.p[a]._replace(k=k,trekk=0,bytte="")
    if a=="A" and not t.forste:
        t.forste = k
    t.lukket = False

def trekk(t,a):
    t.p[a] = t.p[a]._replace(trekk=t.dag,bytte="")

def godta(t,a,rad):
    p = t.p[a]
    if not p.v or p.v.nr <= t.sperre or dict(p.v.rader).get(rad) is None:
        return False
    t.p[a] = p._replace(ak=(p.v.nr,rad,t.nr),trekk=0)
    t.lukket = False
    return True

# Les hele brevet mot førtilstanden. Ett standpunkt per emne og avsender.
@lru_cache(None)
def hvem(h):
    if h.startswith(("mot","hold","slipp")):
        eier = DOK[dokument_id(h)].eier
        return ("B" if eier=="T" else "T") if h.startswith("mot") else eier
    if h in KRAV or h in ("grunn","ut","avslag","bytt","f3") or h[0] in "gtl":
        return "T"
    return "B"

def dokument_id(h):
    if h=="motmL":
        return "mA"
    return h[3:] if h.startswith("mot") else h[4:] if h.startswith("hold") else h[5:]

@lru_cache(None)
def emne(h):
    if h in KRAV:
        return KRAV[h][0]
    if h in ("ja","nei","delt","grunn","ut","avslag","frafalt","P"):
        return "G"
    if h.startswith(("mot","hold","slipp")):
        return DOK[dokument_id(h)].emne
    if h in ("bytt","f3"):
        return "A" if h=="bytt" else "F"
    return h[1]

@lru_cache(None)
def les(h):
    deler = tuple(h.split("+"))
    if len(set(map(hvem,deler)))!=1 or len(set(map(emne,deler)))!=len(deler):
        return None
    return hvem(deler[0]),deler

def send(s,h):
    if h.startswith("@"):
        return registrer(s,h[1:])
    if s.ordre:
        return None
    if h=="dag":
        if s.dag>=4:
            return None
        t=s.kopi()
        t.dag+=1
        return t
    if h in ("ordre","papir"):
        t=s.kopi()
        t.nr+=1
        t.ordre=(s.dag,9,70*sum(a!="F" and bool(p.k) for a,p in s.p.items()))
        t.grunn=("ordre","ordre")
        for a,p in s.p.items():
            if p.k:
                t.p[a]=p._replace(v=nytt_svar(t,a,p.k,"o",set()),bytte="")
        return t
    plan=les(h)
    if not plan or (s.ut and h!="grunn"):
        return None
    part,deler=plan
    t=s.kopi()
    t.nr+=1
    svar, varsler, aksept = {}, {}, {}
    for delh in deler:
        a=emne(delh)
        t.siste[part,a]=(s.dag,t.nr)
        if delh.startswith(("hold","mot","slipp")):
            d=dokument_id(delh)
            mot=delh.startswith("mot")
            if d not in merker(s) or (mot and not kan_mot(s,d)):
                return None
            if delh.startswith("slipp"):
                if d in ("i","mX"):
                    varsler["X"]=("u","",False)
                continue
            if mot:
                t.brukt |= {d}
            if d in ("k","l"):
                krav(t,"A",120,"X",DOK[d].dato)
                if mot:
                    svar["A"]=("<",t.p["A"].k,"")
            elif d in ("t","z"):
                trekk(t,"A")
            elif d=="g":
                if not s.p["A"].v or s.reg_ak != s.p["A"].v.nr:
                    return None
                aksept["A"]=""
            elif d in ("i","mX"):
                varsler["X"]=("i","",mot)
            else:
                svar["A"]=(d,s.forste,d)
                if mot:
                    aksept["A"]="X" if delh=="motmL" else ""
        elif delh in KRAV:
            if a not in s.p or (a=="F" and s.typer["Y"]=="V3" and s.p[a].k):
                return None
            krav(t,*KRAV[delh],s.dag)
        elif delh=="f3":
            k=s.p["F"].k
            if k and k.bygger=="Y":
                return None
            krav(t,"F",14,"Y" if k else "X",s.dag)
        elif delh=="bytt":
            p=s.p["A"]
            if "v" not in s.reg or not p.k or p.k.bygger!="X" or p.trekk or p.bytte:
                return None
            t.p["A"]=p._replace(bytte="Y")
        elif delh=="P":
            t.P=True
        elif delh=="grunn":
            t.ut=False
            if s.grunn[0]!="frafalt":
                t.grunn=("?","?")
        elif delh in ("ut","avslag"):
            if delh=="ut":
                if s.grunn==("ja","ja"):
                    return None
                t.ut,t.sperre=True,t.nr
            elif not s.avslag or s.lukket:
                return None
            else:
                t.lukket=True
                t.grunn=("nei","nei")
            for b,p in s.p.items():
                if p.k:
                    trekk(t,b)
                    t.siste["T",b]=(s.dag,t.nr)
        elif a=="G":
            if s.grunn[0]=="frafalt":
                return None
            t.grunn=("nei","ja") if delh=="delt" else (delh,delh)
            t.avslag=delh=="nei"
            if delh in ("ja","frafalt"):
                t.lukket=False
        elif a in "XYH":
            varsler[a]=(delh[0],delh[2:],False)
        else:
            p=s.p[a]
            if not p.k or p.k.nr<=s.sperre:
                return None
            if delh[0] in "=<~^!":
                svar[a]=(delh[0],p.k,"")
            elif delh[0]=="t" and not p.trekk:
                trekk(t,a)
            elif delh[0] in "gl" and p.v:
                rad="" if delh[0]=="g" else p.v.vilkar
                if not rad and delh[0]=="l":
                    return None
                aksept[a]=rad
            else:
                return None

    if "frafalt" in deler and any(p.k and a not in svar for a,p in s.p.items()):
        return None
    # Innsigelser og frafall får virkning før vi beregner svarradene i brevet.
    for x,(op,delpost,mot) in varsler.items():
        if x=="Y" and s.typer[x]=="eldre V7" and "v" not in s.reg:
            return None
        if s.typer[x]=="V3" and not any(p.k and x in p.k.bygger for p in s.p.values()):
            return None
        if x=="H" and "F" not in s.p:
            return None
        if x=="H" and op=="i" and "F" not in svar:
            return None
        maal=delpost or ("F" if x=="H" else s.p)
        if delpost and (not s.p[delpost].k or x not in s.p[delpost].k.bygger):
            return None
        if op=="u" and not (any(s.regel(x,b).nr>0 for b in maal)
                            or any(DOK[d].emne==x for d in merker(s))
                            or any(p.v and x in p.v.vilkar for p in s.p.values())):
            return None
        if op=="g" and not any(s.regel(x,b).nr>0 for b in maal):
            return None
        if op=="n" and not any(p.bytte==x for p in s.p.values()):
            return None
        for b in maal:
            p=s.p[b]
            r=s.regel(x,b)
            if op=="g":
                if r.nr>0:
                    t.i[x,b]=r._replace(godtatt=t.nr)
                continue
            if s.typer[x]=="V8":
                t.i[x,b]=Regel(0,s.dag)
                continue
            if p.k and (x in p.k.bygger or x==p.bytte or x=="H"):
                allerede = mot and "motmX" in deler and "mA" in s.brukt and p.v and x in p.v.vilkar
                if besvart(p) and (op=="i" or x==p.bytte) and b not in svar and not allerede:
                    return None
                if p.bytte==x:
                    t.p[b]=t.p[b]._replace(k=p.k._replace(bygger=x),bytte="")
                    if b in svar:
                        stil,_,d=svar[b]
                        svar[b]=(stil,t.p[b].k,d)
            nr=t.nr if op=="i" else -t.nr
            if op=="n" and r.nr==0:
                nr=0  # ingen innsigelse, ingen erklæring om rettidig varsel
            t.i[x,b]=Regel(nr,s.dag,t.nr if mot else 0)

    if "F" in svar and "H" not in varsler:
        t.i.pop(("H","F"),None)
    for a,(stil,k,d) in svar.items():
        nevnt={x for x,(op,scope,_) in varsler.items() if op=="i" and (not scope or a==scope)}
        if d=="mA":
            nevnt.add("X")
        v=nytt_svar(t,a,k,stil,nevnt,stil in ("^","p"),d)
        t.p[a]=t.p[a]._replace(v=v)
    for a,rad in aksept.items():
        if not godta(t,a,rad):
            return None
    return t

class Vis(NamedTuple):
    status: str
    belop: int | None = None
    vilkar: tuple = ()
    ak: bool = False

    def med(self):
        return self.status in ("sammenfall","godtatt") and not self.vilkar

def vis(s,a):
    p=s.p[a]
    k,v=p.k,p.v
    if not k:
        return Vis("tom")
    if s.ordre:
        return Vis("ordre",dict(v.rader)[""])
    if p.trekk:
        return Vis("trukket")
    ak=bool(v and p.ak and p.ak[0]==v.nr and p.ak[2]>=k.nr)
    basis=v.krav if ak else k
    vil=[] if s.rett(a) else ["frist" if a=="F" else "vederlag"]
    for x in s.gjelder(a,basis):
        r=s.regel(x,a)
        if s.typer[x] in HEL and r.godtatt and (r.godtatt>=basis.nr or besvart(p)):
            return Vis("sammenfall",0,tuple(vil))
    if not ak and not besvart(p):
        return Vis("ubesvart")
    if v.ekstra and not s.P:
        vil.append("P")
    rad=p.ak[1] if ak else ""
    avhengig = "".join(dict.fromkeys(v.vilkar+s.gjelder(a,basis)))
    for x in avhengig:
        r=s.regel(x,a)
        if (r.nr<0 and x in rad) or (r.godtatt and x not in rad):
            ak=False
    if not ak:
        rad="".join(x for x in avhengig if s.regel(x,a).godtatt)
    for x in avhengig:
        r=s.regel(x,a)
        if r.nr>=0 and not r.godtatt:
            vil.append(("+" if x in rad else "-")+x)
    verdi=dict(v.rader).get(rad)
    if ak:
        return Vis("godtatt",verdi,tuple(vil),True)
    if v.krav.nr!=k.nr:
        return Vis("ubesvart")
    if v.krav.nr==k.nr and verdi==k.belop and not s.gjelder(a,k):
        return Vis("sammenfall",verdi,tuple(vil))
    return Vis("svar",verdi,tuple(vil))

def utfall(s):
    viser={a:vis(s,a) for a in s.p}
    return (viser,sum(v.belop for a,v in viser.items() if a!="F" and v.med()),
            next((v.belop for a,v in viser.items() if a=="F" and v.med()),None))
