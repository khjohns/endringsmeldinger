"""Kjør uten argumenter for full gjennomgang, eller gi delrom og hendelser."""
import sys
from collections import Counter
from time import monotonic
from vedtak import (Sak, POST, DOK, HEL, merker, send, vis, etikett, resultat)

# Maksimal lengde, varseltyper, alfabet. Ugyldige overganger teller ikke.
ROM = {
    "dokument": (5, "V7 -", "a =A <A @k @l @s @r @t @i @d tA dag motk motl mots motr mott holdk holds holdt holdi slipps slippk papir"),
    "versjon": (6, "V7 V7", "a a2 ay =A <A ~A +A tA iX gX uX"),
    "delt": (5, "V7 V7", "a b bx ab =A =B <B +B iX iXA uX uXA uXB gX iY"),
    "to": (6, "V5 V6", "axy =A ?A +A -A iX iY gX gY uX uY"),
    "begrenset": (5, "V6 V7", "axy =A ?A +A -A iX iY gX gY uX uY"),
    "merknad": (4, "V8 -", "a =A <A +A iX"),
    "bytte": (6, "V7 eldre_V7", "a =A <A +A @v bytt nY iY iX uX"),
    "frist": (5, "V2 V3", "fxy =F <F +F -F iX iY gX gY uX uY tF ordre papir @k"),
    "nyfrist": (6, "V3 V3", "f3 =F +F -F iX gX uX iY gY tF"),
    "sak": (5, "V7 -", "a =A <A +A tA nei ja grunn ut avslag frafalt"),
    "felles": (5, "V7 V4", "a bx ab f =A =B =F <A +A tA iX iXA gX uX iY nei ja @k @s motk mots papir"),
    "blandet": (5, "V1 V4", "ab fxy =A =B =F iX iY gX uX tB @s mots papir"),
}

def start(navn):
    return Sak(typer=tuple(ROM[navn][1].split()), grunn="?" if navn == "sak" else "ja")

def grunnlag(s, a):
    """Uavhengig kontroll fra krav, svarrader og brev, uten bruk av vis/med."""
    p = s.p(a)
    v = p.svar
    if p.trekk or not p.krav or not v:
        return None
    if not s.ordre and s.grunn not in {"ja", "frafalt"}:
        return None
    bekreftet = (p.aksept and p.aksept[0] == v.nr and p.aksept[-1] > p.krav.nr)
    if v.krav.nr != p.krav.nr and not bekreftet:
        return None
    tap = False
    uavklart = False
    rad = ""
    for x in v.krav.bygger:
        r = s.regel(x)
        if a in r.vent:
            return None
        if a in r.rammer:
            rad += x
            if not r.godtatt:
                uavklart = True
            elif s.type(x) in HEL:
                tap = True
    if tap:
        return 0
    if uavklart:
        return None
    belop = dict(v.rader).get(rad)
    if bekreftet and p.aksept[1] == rad:
        return belop
    if not rad and belop == p.krav.belop and v.krav.nr == p.krav.nr:
        return belop
    return None

def part(h):
    if h.startswith("@") or h == "dag":
        return ""
    if h.startswith(("hold", "slipp", "mot")):
        eier = DOK[h[-1]][0]
        return ("B" if eier == "T" else "T") if h.startswith("mot") else eier
    if h in ("ja", "nei", "frafalt", "papir", "ordre") or h[0] in "=<~?" or h[:2] in ("iX", "iY", "uX", "uY", "nY"):
        return "B"
    return "T"

def ytring(s, a, hvem):
    p = s.p(a)
    if hvem == "T":
        return (p.krav, p.trekk, p.aksept, p.bytte)
    return p.svar

def sjekk(s, h, t):
    """Returner alle feilkoder for én overgang."""
    ut = resultat(t)
    if h.startswith("@") or h == "papir":
        if resultat(s) != ut or s.poster != t.poster or s.regler != t.regler:
            yield "1 papir" if h == "papir" else "1 beregning"
        if any(etikett(s, a) != etikett(t, a) for a in POST) and h != "papir":
            yield "1 visning"
    if h[:2] in ("iX", "iY", "uX", "uY", "gX", "gY") or h == "holdi":
        x = "X" if h == "holdi" else h[1]
        for a in POST:
            p = s.p(a)
            if not p.krav:
                continue
            avhengig = set(p.krav.bygger + p.bytte)
            if p.svar and p.aksept and p.aksept[0] == p.svar.nr and p.aksept[-1] >= p.krav.nr:
                avhengig.update(p.svar.krav.bygger)
            if x not in avhengig and (p != t.p(a) or vis(s, a) != vis(t, a)):
                yield "3 utenfor"
    hvem = part(h)
    if hvem:
        if hvem == "T":
            if any(r.rammer != q.rammer or r.vent != q.vent or r.dato != q.dato
                   for r, q in zip(s.regler, t.regler)):
                yield "4 varsel"
            if t.grunn in ("ja", "nei", "frafalt") and t.grunn != s.grunn and not s.frafalt:
                yield "4 grunn"
        elif any(q.godtatt and not r.godtatt for r, q in zip(s.regler, t.regler)):
            yield "4 godtatt innsigelse"
        annen = "T" if hvem == "B" else "B"
        for a in POST:
            forrige = ytring(s, a, annen)
            neste = ytring(t, a, annen)
            if forrige != neste:
                p = s.p(a)
                # Et bytte er allerede bedt om av T selv.
                if annen == "T" and p.bytte and t.p(a).krav.bygger == p.bytte:
                    continue
                yield "4 " + annen + " virksom"
                if (p.krav if annen == "T" else p.svar):
                    yield "4 " + annen + " erstattet"
                if annen == "T" and not p.trekk and t.p(a).trekk:
                    yield "4 T trekk"
                # Kontroller kilden separat fra hvilket standpunkt som vises.
                if not h.startswith("mot") or h[-1] not in merker(s):
                    yield "4 uten kilde"
                else:
                    eier, _, emne, slag, verdi = DOK[h[-1]]
                    q = t.p(a)
                    if (eier != annen or emne != a
                        or slag == "krav" and q.krav.belop != verdi
                        or slag == "svar" and dict(q.svar.rader)[""] != verdi
                        or slag == "trekk" and not q.trekk):
                        yield "4 feil innhold"
            if s.p(a).trekk and t.p(a).krav and not t.p(a).trekk and hvem != "T":
                yield "5 uten brev"
                if h.startswith("mot") and DOK[h[-1]][1] <= s.p(a).trekk:
                    yield "5 uten senere dato"
                else:
                    yield "5 senere dokument"
    fasit = [grunnlag(t, a) for a in POST]
    for v, belop in zip(ut[3], fasit):
        teller = v.status in ("godtatt", "sammenfall") and not v.hvis
        if teller != (belop is not None) or (teller and v.verdi != belop):
            yield "6 post"
    if ut[4] != sum(b or 0 for b in fasit[:2]) or ut[5] != fasit[2]:
        yield "6 sum"

def videre(s):
    """Prøv konkrete utveier, også i siste lag. Stengt ved ordre er et mål."""
    if s.ordre:
        return
    for d in merker(s):
        t = send(s, "slipp" + d)
        if t is None or d in merker(t):
            yield "7 merke"
    if s.grunn == "trukket":
        s = send(s, "grunn")
    if s and s.lukket:
        s = send(s, "ja")
    if not s or s.lukket or s.grunn == "trukket":
        yield "7 åpne"
        return
    for a in POST:
        p = s.p(a)
        if p.bytte:
            r = s.regel(p.bytte)
            t = send(s, ("u" if r.rammer else "n") + p.bytte)
            if not t or t.p(a).bytte:
                # Prøv også et nytt, ordinært beløpssvar.
                if send(s, "=" + a).p(a).bytte:
                    yield "7 uten innsigelse"
                t = send(s, "i" + p.bytte)
                if not t or t.p(a).bytte:
                    yield "7 bytte"
        if p.krav and not p.trekk:
            for x in p.krav.bygger:
                if a in s.regel(x).vent:
                    u = send(s, "u" + x + a) or send(s, "u" + x)
                    if not u or a in u.regel(x).vent:
                        yield "7 delvis"
            t = send(s, "=" + a)
            if not t or t.p(a).svar.krav.nr != p.krav.nr or not send(s, "t" + a):
                yield "7 krav"

def sok(navn):
    dybde, _, alfabet = ROM[navn]
    bokstaver = alfabet.split()
    antall, feil, rekkefolge = Counter(), {}, {}
    sammenliknet = 0

    def funn(kode, sti):
        if kode not in feil or len(sti) < len(feil[kode]):
            feil[kode] = sti

    def ga(s, sti, monster, dokumenter):
        nonlocal sammenliknet
        antall[len(sti)] += 1
        if len(dokumenter) >= 2:
            # Hold registreringsplassene, brevene og datoene fast.
            nokkel = monster, dokumenter
            if nokkel in rekkefolge:
                sammenliknet += 1
                gammel, annen = rekkefolge[nokkel]
                if gammel != s:
                    funn("2 rekkefølge", sti)
                    funn("2 andre løp", annen)
            else:
                rekkefolge[nokkel] = s, sti
        for kode in videre(s):
            funn(kode, sti)
        if len(sti) == dybde:
            return
        for h in bokstaver:
            t = send(s, h)
            if t is None:
                continue
            ny = sti + (h,)
            for kode in sjekk(s, h, t):
                funn(kode, ny)
            dok = h.startswith("@") or h == "papir"
            ga(t, ny, monster + ("@" if dok else h,),
               dokumenter | {h} if dok else dokumenter)
    ga(start(navn), (), (), frozenset())
    return antall, sammenliknet, feil

def spor(navn, sti):
    s = start(navn)
    print(navn, *sti)
    print("Varseltyper X og Y", *s.typer)
    for h in sti:
        if h not in ROM[navn][2].split():
            raise ValueError("Utenfor alfabetet: " + h)
        t = send(s, h)
        if not t:
            raise ValueError("Ikke tilgjengelig: " + h)
        s = t
        status = "stengt" if s.ordre else "avsluttet" if s.lukket or s.grunn == "trukket" else "åpen"
        print(f"{s.dag:02}.10.2026 {h:9} forhold={s.grunn}, sak={status}")
        for a in POST:
            p = s.p(a)
            if not p.krav:
                continue
            v, k, b = vis(s, a), p.krav, p.svar
            enhet = "dager" if a == "F" else "kr"
            print(f"  {a} krav #{k.nr} av {k.dato}.10. på {k.belop} {enhet} ({k.bygger})",
                  "venter på " + p.bytte if p.bytte else "")
            if b:
                rader = ", ".join((r + " står" if r else "ingen står") + " → " +
                                  (str(n) if n is not None else "ikke oppgitt") for r,n in b.rader)
                print(f"    Svar #{b.nr} av {b.dato}.10. på #{b.krav.nr}, {rader}")
            print("   ", etikett(s, a), "" if v.verdi is None else str(v.verdi) + " " + enhet,
                  *v.hvis)
        for x, r in zip("XY", s.regler):
            if r.rammer or r.vent:
                print(" ", x, "innsigelse", "".join(sorted(r.rammer)), "godtatt", r.godtatt,
                      "må avklares", "".join(sorted(r.vent)))
        if s.reg:
            print("  Registrert", [DOK[d][1] if s.ordre else (d, DOK[d]) for d in sorted(s.reg)])
        print("  Merker", " ".join(merker(s)) or "ingen")
        kr, dager = resultat(s)[4:]
        print("  Sum", kr, "kr. Sammenfall i dager", "–" if dager is None else dager)
        if s.ordre:
            print("  Endringsordre av", s.ordre[0], "oktober gir", s.ordre[1], "dager")
        elif s.p("F").krav:
            print("  Ikke i en endringsordre ennå")

if __name__ == "__main__":
    if len(sys.argv) > 1:
        spor(sys.argv[1], sys.argv[2:])
    else:
        tid = monotonic()
        kortest, total = {}, 0
        for navn in ROM:
            antall, par, feil = sok(navn)
            n = sum(antall.values()) - 1
            total += n
            print(navn, n, [antall[i] for i in range(1, ROM[navn][0]+1)],
                  "sammenlikninger", par, flush=True)
            for kode, sti in feil.items():
                if kode not in kortest or len(sti) < len(kortest[kode][1]):
                    kortest[kode] = navn, sti
        print(total, "ikke-tomme forløp.", round(monotonic()-tid, 2), "sekunder")
        print("Ingen utslag for", [i for i in range(1, 8)
                                     if not any(k.startswith(str(i)) for k in kortest)])
        for kode, (navn, sti) in sorted(kortest.items()):
            print(kode, "->", navn, *sti)
