#!/usr/bin/env python3
"""Samler det proev.ts skrev for hvert sett, og skriver resultater/oversikt.md. Bruk: python3 samle.py <utmappa fra alle.sh>"""
import collections, json, pathlib, re, sys

D = [json.loads(f.read_text()) for f in sorted(pathlib.Path(sys.argv[1]).glob("*.json"))]


def samlet(felt):
    m = {}
    for d in D:
        for tekst, x in d[felt].items():
            for u, eks in x["utfall"].items():
                m.setdefault(tekst, {}).setdefault(u, eks)
    return m


def flat(u):
    ut = {}
    for k, v in json.loads(u).items():
        for a, b in v.items() if isinstance(v, dict) else [("", v)]:
            ut[f"{k} {a}".strip()] = json.dumps(b)
    return ut


def typen(tekst):
    t = tekst.split("\n=====\n")[0]
    if m := re.search(r"godtar byggherrens svar på (påberopelsen|kravet om justering av vederlaget|kravet om fristforlengelse)", t):
        return f"TE godtar svaret på {m[1]}"
    if t.startswith("Totalentreprenøren trekker"):
        return "TE trekker"
    if "Byggherren ber etter" in t:
        return "BH spør etter 33.6.2"
    if "Byggherren" in t and "Totalentreprenørens b" not in t.split("=====")[0]:
        spor = [n for n, r in [("vederlaget", r"\d Vederlagsjustering"), ("fristen", "Årsakssammenheng")] if re.search(r, t)]
        return "BH svarer om " + (" og ".join(spor) or "forholdet")
    return "TE påberoper, krever eller varsler"


sum_ = lambda felt: sum(x["antall"] for d in D for x in d[felt])
t = collections.Counter()
for d in D:
    t.update(d["teller"])
ut = ["# Resultatet av del 1 og 2", "", "Skrevet av `samle.py`. TE er totalentreprenøren, BH er byggherren.", ""]
ut += ["| Sett | Hendelser | Sendt i kjernen | Brev | Svar lest av teksten | Teksten sier noe annet | Feil i henvisninger |", "| --- | --- | --- | --- | --- | --- | --- |"]
for d in D:
    n = lambda f: sum(x["antall"] for x in d[f])
    c = d["teller"]
    ut.append(f"| {d['sett']} | {c['hendelser']} | {c['sendt']} | {c['brev']} | {c['svarLest']} | {n('tekstUlik')} | {n('henvisningsfeil')} |")
ut.append(f"| Samlet | {t['hendelser']} | {t['sendt']} | {t['brev']} | {t['svarLest']} | {sum_('tekstUlik')} | {sum_('henvisningsfeil')} av {t['henvisninger']} |")
ut += ["", "## Tabellen og teksten i det samme brevet", ""]
indre = collections.Counter()
for d in D:
    for x in d["indre"]:
        indre[x["hva"]] += x["antall"]
ut += [f"- {n} kravposter: {h}" for h, n in indre.most_common()]
ut += ["", "## Modellen og kjernen har ulikt utfall", ""]
for d in D:
    for felt, xs in {f: [x for x in d["utfallUlikt"] if x["hva"].startswith(f + ":")] for f in sorted({x["hva"].split(":")[0] for x in d["utfallUlikt"]})}.items():
        ut.append(f"- {sum(x['antall'] for x in xs)} steg i {d['sett']}, {felt}. Først i nr. {xs[0]['eks'].split()[-1]}: {xs[0]['hva'].split(': ', 1)[1]}")
ut += ["", "## Tekster med mer enn ett utfall", "", "Tekstene er sammenlignet uten datoer, brevnumre og beløp. «Med kildene» er brevet og de brevene det viser til.", ""]
for felt, navn in [("alene", "Brevet alene"), ("medKildene", "Brevet med kildene"), ("aleneEtterVedtakene", "Brevet alene, med utfallet i modellen"), ("medKildeneEtterVedtakene", "Brevet med kildene, med utfallet i modellen")]:
    m = samlet(felt)
    flere = {k: v for k, v in m.items() if len(v) > 1}
    ut += [f"### {navn}: {len(flere)} av {len(m)} tekster", ""]
    if felt == "alene":
        ut += ["Ulike tekster: " + ", ".join(f"{n} {k}" for k, n in collections.Counter(map(typen, m)).most_common()) + ".", ""]
    grupper = collections.defaultdict(list)
    for tekst, v in flere.items():
        fl = [flat(u) for u in v]
        grupper[typen(tekst), ", ".join(f for f in fl[0] if len({x.get(f) for x in fl}) > 1)].append(list(v.values()))
    for (typ, ulikt), g in sorted(grupper.items(), key=lambda x: -len(x[1])):
        ut.append(f"- {len(g)}: {typ}. Ulikt: {ulikt}. Eksempel: {g[0][0]} og {g[0][1]}.")
    ut.append("")
ut += [f"### Hele brevvekslingen: {sum(len(d['traaden']) for d in D)} av {sum(d['antallTraader'] for d in D)}", ""]
ut += ["## Ikke prøvd", ""]
for felt, navn in [("ikkeOversatt", "Kan ikke oversettes"), ("avvisninger", "Avvisningen er ulik")]:
    c = collections.Counter()
    for d in D:
        for x in d[felt]:
            c[x["hva"]] += x["antall"]
    ut += [f"- {navn}: {n} {h}" for h, n in c.most_common()]
mappe = pathlib.Path(__file__).parent / "resultater"
mappe.mkdir(exist_ok=True)
(mappe / "oversikt.md").write_text("\n".join(ut) + "\n")
