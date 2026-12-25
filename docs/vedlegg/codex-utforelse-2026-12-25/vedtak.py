"""En avgrenset, ren overgangsfunksjon. Datoer er dager i oktober 2026."""
from typing import NamedTuple
from itertools import combinations
from functools import lru_cache

POST = "ABF"
ALLE = frozenset(POST)
HEL = {"V1", "V2", "V4", "V5"}
# id -> avsender, dokumentdato, emne, handling, verdi
DOK = {
    "k": ("T", 3, "A", "krav", 120),
    "l": ("T", 4, "A", "krav", 120),
    "t": ("T", 3, "A", "trekk", None),
    "s": ("B", 3, "A", "svar", 60),
    "r": ("B", 3, "A", "svar", 80),
    "i": ("B", 3, "X", "innsigelse", None),
    "v": ("T", 1, "Y", "varsel", None),
    "d": ("T", 2, "A", "dokumentasjon", None),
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
    # Hver rad gir beløpet hvis nøyaktig disse innsigelsene står.
    rader: tuple

class Post(NamedTuple):
    krav: Krav | None = None
    trekk: int = 0
    svar: Svar | None = None
    aksept: tuple = ()       # svarnummer, valgte innsigelser, dato, brevnummer
    bytte: str = ""          # kort brev, venter på svar
    nevnt: bool = False      # har det vært innsigelse mot posten?

class Regel(NamedTuple):
    rammer: frozenset = frozenset()
    vent: frozenset = frozenset()
    godtatt: bool = False
    dato: int = 0

class Sak(NamedTuple):
    typer: tuple = ("V7", "V7")
    dag: int = 3
    nr: int = 0
    grunn: str = "ja"
    lukket: bool = False     # godtatt avslag, alle trukket
    frafalt: bool = False
    sperre: int = 0         # svar før trekk av påberopelsen er historiske
    ordre: tuple = ()        # dato og fastsatte dager
    poster: tuple = (Post(),) * 3
    regler: tuple = (Regel(), Regel())
    forste: Krav | None = None  # fast referanse for eksterne svar på A
    reg: frozenset = frozenset()
    avklart: frozenset = frozenset()
    siste: tuple = (0,) * 10 # siste eget brev per emne og part

    def p(self, a):
        return self.poster[POST.index(a)]

    def sett(self, a, **endring):
        i = POST.index(a)
        return self._replace(poster=self.poster[:i] + (self.poster[i]._replace(**endring),)
                             + self.poster[i+1:])

    def regel(self, x):
        return self.regler["XY".index(x)]

    def type(self, x):
        return self.typer["XY".index(x)]

def indeks(part, emne):
    return (5 if part == "B" else 0) + "ABFXY".index(emne)

def brev(s, part, emner):
    datoer = list(s.siste)
    for a in emner:
        datoer[indeks(part, a)] = s.dag
    return s._replace(siste=tuple(datoer))

@lru_cache(8192)
def merker(s):
    if s.ordre:
        return ()
    return tuple(sorted(d for d in s.reg - s.avklart
                        if DOK[d][3] not in ("varsel", "dokumentasjon")
                        and s.siste[indeks(DOK[d][0], DOK[d][2])] <= DOK[d][1]))

def aktive(s, a, k):
    return "".join(x for x in k.bygger if a in s.regel(x).rammer)

def svar(s, a, stil, versjon=None):
    """Nytt svar, normalt på nåværende versjon. Ingen automatisk aksept."""
    p = s.p(a)
    k = versjon or p.krav
    inn = aktive(s, a, k)
    rader = []
    for n in range(len(inn) + 1):
        for rad in combinations(inn, n):
            if any(s.type(x) in HEL for x in rad):
                verdi = 0
            elif stil == "~" or (rad and (stil == "?" or isinstance(stil, int))):
                verdi = None
            elif rad:
                verdi = (6 if a == "F" else 40) if len(rad) == 1 else 20
            elif stil == "<":
                verdi = 8 if a == "F" else k.belop - 20
            else:
                verdi = k.belop if stil in ("=", "?") else int(stil)
            rader.append(("".join(rad), verdi))
    return brev(s.sett(a, svar=Svar(s.nr, s.dag, k, tuple(rader))), "B", a)

def krev(s, a, verdi, bygger):
    k = Krav(s.nr, s.dag, verdi, bygger)
    if a == "A" and not s.forste:
        s = s._replace(forste=k)
    return brev(s.sett(a, krav=k, trekk=0, bytte="",
                       nevnt=any(a in s.regel(x).rammer for x in bygger)),
                "T", a)._replace(lukket=False)

def trekk(s, emner):
    for a in emner:
        if s.p(a).krav:
            s = s.sett(a, trekk=s.dag, bytte="")
    return brev(s, "T", emner)

def varselbrev(s, op, x, delpost):
    """i = innsigelse, u = frafall, n = svar uten innsigelse, g = godta."""
    r = s.regel(x)
    if s.type(x) == "V3" and (not s.p("F").krav or x not in s.p("F").krav.bygger):
        return None
    if s.typer == ("V7", "eldre_V7") and x == "Y" and "v" not in s.reg:
        return None
    berort = {a for a in POST if (p := s.p(a)).krav and
              (x in p.krav.bygger or x == p.bytte)}
    valgt = frozenset(delpost) if delpost else ALLE
    if delpost and (delpost not in berort or (op == "i" and len(berort) < 2)):
        return None
    if op == "g":
        if not r.rammer or r.godtatt:
            return None
        ny = r._replace(godtatt=True)
    elif op == "i":
        if s.type(x) == "V8":
            return brev(s, "B", x)  # bare merknad
        ny = Regel(r.rammer | valgt, (ALLE - valgt - r.rammer) if delpost else frozenset(),
                   False, s.dag)
    elif op == "u":
        if not (valgt & (r.rammer | r.vent)):
            return None
        ny = r._replace(rammer=r.rammer-valgt, vent=r.vent-valgt)
    else:
        if r.rammer or not any(s.p(a).bytte == x for a in berort):
            return None
        ny = r
    s = s._replace(regler=(ny, s.regel("Y")) if x == "X" else (s.regel("X"), ny))
    if op == "g":
        return brev(s, "T", x)
    # Pkt. 23. Et stille svar nevner ikke varselet.
    if op != "n" or any(s.p(a).nevnt for a in berort):
        s = brev(s, "B", x)
    for a in sorted(berort & valgt):
        p = s.p(a)
        nevnt = p.nevnt or op == "i"
        if p.bytte == x and (nevnt or op != "n"):
            s = s.sett(a, krav=p.krav._replace(bygger=x), bytte="")
        if nevnt:
            s = s.sett(a, nevnt=True)
        if p.svar and p.svar.krav.nr == p.krav.nr:
            s = svar(s, a, "=")
    return s

KRAV = {"a": ("A", 100, "X"), "a2": ("A", 120, "X"), "ay": ("A", 100, "Y"),
        "axy": ("A", 100, "XY"), "b": ("B", 200, "Y"), "bx": ("B", 200, "X"),
        "f": ("F", 14, "Y"), "fxy": ("F", 14, "XY")}

def send(s, h):
    if h.startswith("@"):
        d = h[1:]
        _, dato, a, slag, _ = DOK[d]
        if d in s.reg or dato > s.dag:
            return None
        # De eksterne svarene viser alle til første A i disse søkene.
        if slag in ("svar", "trekk") and (not s.forste or s.forste.dato > dato):
            return None
        return s._replace(reg=s.reg | {d})
    if s.ordre:
        return None
    if h == "dag":
        return s._replace(dag=4) if s.dag == 3 else None
    if h in ("papir", "ordre"):
        return s._replace(ordre=(s.dag, 9), lukket=False)
    s = s._replace(nr=s.nr+1)
    if h.startswith(("hold", "slipp", "mot")):
        d = h[-1]
        if d not in merker(s):
            return None
        part, _, a, slag, verdi = DOK[d]
        s = s._replace(avklart=s.avklart | {d})
        if h.startswith("slipp"):
            return brev(s, part, a)
        mot = h.startswith("mot")
        if s.grunn == "trukket":
            return None
        if slag == "krav":
            # Dokumentet blir virksomt via brevet, uten et fiktivt eget brev.
            t = krev(s, a, verdi, "X")
            return svar(t._replace(siste=s.siste), a, "<") if mot else t
        if slag == "svar":
            t = svar(s, a, verdi, s.forste)
            if mot:
                return brev(t._replace(siste=s.siste).sett(a, aksept=(s.nr, "", s.dag, s.nr),
                            trekk=0), "T", a)._replace(lukket=False)
            return t
        if slag == "trekk":
            t = trekk(s, a)
            return brev(t._replace(siste=s.siste), "B", a) if mot else t
        if mot:
            return None
        return varselbrev(s, "i", a, "")
    if h == "grunn":
        return s._replace(grunn="frafalt" if s.frafalt else "?")
    if s.grunn == "trukket":
        return None
    if h == "ut":
        s = trekk(s, POST)
        return s._replace(grunn="trukket", sperre=s.nr)
    if h in ("ja", "nei", "frafalt"):
        if s.grunn == "frafalt" or s.grunn == h:
            return None
        return s._replace(grunn=h, frafalt=h == "frafalt", lukket=s.lukket and h == "nei")
    if h == "avslag":
        return trekk(s, POST)._replace(lukket=True) if s.grunn == "nei" and not s.lukket else None
    if h == "ab":
        return krev(krev(s, *KRAV["a"]), *KRAV["bx"])
    if h == "f3":
        # Hver av de to versjonene bruker sitt eget V3-varsel.
        k = s.p("F").krav
        if k and k.bygger == "Y":
            return None
        return krev(s, "F", 14, "Y" if k else "X")
    if h in KRAV:
        if h == "fxy" and s.p("F").krav:
            return None
        return krev(s, *KRAV[h])
    if h == "bytt":
        p = s.p("A")
        if "v" in s.reg and p.krav and p.krav.bygger == "X" and not p.bytte and not p.trekk:
            return brev(s.sett("A", bytte="Y"), "T", "AY")
        return None
    if h[0] in "iugn":
        return varselbrev(s, h[0], h[1], h[2:])
    op, a = h
    p = s.p(a)
    if not p.krav:
        return None
    if p.krav.nr < s.sperre:
        return None
    if op in "=<~?":
        return svar(s, a, op)
    if op == "t":
        return None if p.trekk else trekk(s, a)
    if op in "+-" and p.svar and p.svar.nr > s.sperre:
        v = p.svar
        rad = "" if op == "+" else aktive(s, a, v.krav)
        if op == "-" and not rad or dict(v.rader).get(rad) is None:
            return None
        if p.aksept[:2] == (v.nr, rad) and not p.trekk and p.aksept[-1] >= p.krav.nr:
            return None
        # Tidspunktet for godtakelsen må kunne sammenliknes med et nyere krav.
        return brev(s.sett(a, aksept=(v.nr, rad, s.dag, s.nr), trekk=0),
                    "T", a)._replace(lukket=False)
    return None

class Vis(NamedTuple):
    status: str
    verdi: int | None = None
    hvis: tuple = ()

@lru_cache(32768)
def vis(s, a):
    p = s.p(a)
    k, v = p.krav, p.svar
    if not k:
        return Vis("ingen krav")
    if p.trekk:
        return Vis("trukket")
    ak = p.aksept
    godtatt = v and ak and ak[0] == v.nr and ak[-1] >= k.nr
    if not godtatt and (not v or v.krav.nr != k.nr):
        return Vis("ubesvart")
    basis = v.krav if godtatt else k
    inn = aktive(s, a, basis)
    fast = "".join(x for x in inn if s.regel(x).godtatt)
    vilkar = []
    if not s.ordre and s.grunn not in ("ja", "frafalt"):
        vilkar.append("rett")
    for x in basis.bygger:
        if a in s.regel(x).vent:
            vilkar.append("avklar " + x)
    if any(s.type(x) in HEL for x in fast):
        return Vis("sammenfall", 0, tuple(vilkar))
    rader = dict(v.rader)
    if godtatt and set(fast) <= set(ak[1]) <= set(inn):
        for x in inn:
            if x not in fast:
                vilkar.append(x + (" står" if x in ak[1] else " i tide"))
        return Vis("godtatt", rader[ak[1]], tuple(vilkar))
    if not inn and rader[""] == basis.belop and basis.nr == k.nr:
        return Vis("sammenfall", basis.belop, tuple(vilkar))
    return Vis("svar", rader.get(fast) if fast == inn else None, tuple(vilkar))

def med(v):
    return v.status in ("godtatt", "sammenfall") and not v.hvis

@lru_cache(8192)
def resultat(s):
    visning = tuple(vis(s, a) for a in POST)
    return (s.grunn, s.lukket, s.ordre, visning,
            sum(v.verdi for v in visning[:2] if med(v)),
            visning[2].verdi if med(visning[2]) else None)

def etikett(s, a):
    v = vis(s, a)
    if not s.ordre and v.status == "ubesvart" and s.p(a).krav == s.forste and any(
            DOK[d][2:4] == (a, "svar") for d in s.reg):
        return "bare registrert svar"
    return v.status
