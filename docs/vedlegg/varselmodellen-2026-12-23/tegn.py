"""Tegner bildene i mappa. Kjør `python3 tegn.py`, og så `node render.cjs`. Formen står i mal.md."""

import re
from pathlib import Path
from html import escape
UT = Path(__file__).parent
W = 720
BLAA, SAND, ROED, GRAA, INK = '#e4edf8', '#fbf1d9', '#b3261e', '#5b6470', '#16202c'
BK, SK = '#2b568c', '#8a6a14'
def bredde(t, s, fet=False): return sum(.30 if c in ' \u00a0.,:;iljtf|!()-' else .86 if c in 'mwMW%' else .68 if c.isupper() else .565 for c in t) * s * (1.05 if fet else 1)
def fast(t): return re.sub(r'(?<=\d) (?=\d{3}|kr|tonn|dager)|(?<=\d\.) (?=okt|nov|des)|(?<=punkt) ', '\u00a0', t)
def bryt(t, s, w, fet=False):
    ut, l = [], ''
    for o in fast(t).split(' '):
        n = (l + ' ' + o).strip()
        if bredde(n, s, fet) > w and l: ut.append(l); l = o
        else: l = n
    return ut + [l]
class T:
    def __init__(s, tittel, under):
        s.d = []; s.y = 50
        for l in bryt(tittel, 40, 670, True): s.t(24, s.y, l, 40, fet=True); s.y += 46
        for l in bryt(under, 27, 670): s.t(24, s.y - 4, l, 27, GRAA); s.y += 34
        s.y += 10; s.navn = tittel
    def t(s, x, y, t, st=28, f=INK, fet=False, a='start'):
        s.d.append(f'<text x="{x}" y="{y:.0f}" font-size="{st}" fill="{f}"{" font-weight=\"700\"" if fet else ""} text-anchor="{a}">{escape(t)}</text>')
    def r(s, x, y, w, h, fyll, kant, st=2, stiplet=False, rx=8):
        s.d.append(f'<rect x="{x}" y="{y:.0f}" width="{w}" height="{h:.0f}" rx="{rx}" fill="{fyll}" stroke="{kant}" stroke-width="{st}"{" stroke-dasharray=\"8 6\"" if stiplet else ""}/>')
    def l(s, x1, y1, x2, y2, f='#aab3bd', st=4, stiplet=False):
        s.d.append(f'<line x1="{x1}" y1="{y1:.0f}" x2="{x2}" y2="{y2:.0f}" stroke="{f}" stroke-width="{st}"{" stroke-dasharray=\"5 8\"" if stiplet else ""}/>')
    def tidslinje(s, hend):
        x0, start = 143, s.y + 20
        plass = len(s.d); s.d.append('')
        for dato, hvem, linjer in hend:
            topp = s.y
            rader = []
            for i, l in enumerate(linjer):
                roed = l.startswith('!'); l = l.lstrip('!')
                rader += [(q, i == 0, roed) for q in bryt(l, 28, 495, i == 0)]
            h = 24 + 35 * len(rader)
            s.t(24, topp + 41, dato, 28, fet=True)
            fyll, kant, st = {'TE': (BLAA, BK, False), 'BH': (SAND, SK, False), '': ('#fff', '#6c7580', True)}[hvem]
            s.r(168, topp, 528, h, fyll, kant, 2, st)
            s.d.append(f'<circle cx="{x0}" cy="{topp+32:.0f}" r="10" fill="{"#fff" if hvem == "" else kant}" stroke="{kant}" stroke-width="4"/>')
            for i, (q, fet, roed) in enumerate(rader): s.t(186, topp + 41 + 35 * i, q, 28, ROED if roed else INK, fet)
            slutt = topp + 32; s.y += h + 16
        s.d[plass] = f'<line x1="{x0}" y1="{start:.0f}" x2="{x0}" y2="{slutt:.0f}" stroke="#aab3bd" stroke-width="4"/>'
        s.y += 10
    def regler(s, tittel, rader, fyll='#fff', kant='#2f3b48', lab=134):
        topp = s.y; plass = len(s.d); s.d.append(''); y = topp + 44
        s.t(42, y, tittel, 30, fet=True); y += 46
        for navn, tekst in rader:
            nl = bryt(navn, 26, lab - 10, True); tl = bryt(tekst, 28, 640 - lab)
            for i, q in enumerate(nl): s.t(42, y + 33 * i, q, 26, GRAA, True)
            for i, q in enumerate(tl): s.t(42 + lab, y + 34 * i, q, 28)
            y += 34 * max(len(nl), len(tl)) + 14
        s.r(24, topp, 672, y - topp - 8, fyll, kant, 2)
        s.d[plass] = s.d.pop(); s.y = y + 12
    def nb(s, tekst, st=27, f=GRAA):
        for l in bryt(tekst, st, 670): s.t(24, s.y + 26, l, st, f); s.y += 35
        s.y += 14
    def forklaring(s):
        y = s.y + 4
        for x, w, f, k, d, n in ((24, 0, BLAA, BK, 0, 'Totalentreprenøren'), (302, 0, SAND, SK, 0, 'Byggherren'), (484, 0, '#fff', '#6c7580', 1, 'Det som skjer')):
            s.r(x, y, 26, 26, f, k, 2, bool(d), 4); s.t(x + 36, y + 22, n, 25, GRAA)
        s.y += 52
    def lagre(s, fil):
        h = s.y + 10
        open(f'{UT}/{fil}.svg', 'w').write(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {h:.0f}" width="{W}" height="{h:.0f}" font-family="Inter, Arial, Helvetica, sans-serif">\n<title>{escape(s.navn)}</title>\n<rect width="{W}" height="{h:.0f}" fill="#fff"/>\n' + '\n'.join(s.d) + '\n</svg>\n')
GRAAFLATE = '#f2f4f6'

def matrise(s, kolonner, rader, st=23):
    n = len(kolonner); x0 = 16; b = (W - 32) / n
    for i, (navn, pkt) in enumerate(kolonner):
        cx = x0 + b * (i + .5)
        for j, q in enumerate(navn.split('|')): s.t(cx, s.y + 24 + 27 * j, q, st, fet=True, a='middle')
        s.t(cx, s.y + 82, 'pkt. ' + pkt, 21, GRAA, a='middle')
    s.y += 98; y = s.y; pos = {}; ruter, tekster = [], []
    for dato, tekst, hvem, merker in rader:
        inn = bredde(dato, 25, True) + 14; ord_ = fast(tekst).split(' '); l1 = ''
        while ord_ and bredde(l1 + ' ' + ord_[0], 25) < 660 - inn: l1 = (l1 + ' ' + ord_.pop(0)).strip()
        tl = bryt(' '.join(ord_), 25, 660) if ord_ else []
        h = 44 + 31 * len(tl) + (46 if merker else 0)
        ruter.append((x0, y, W - 32, h - 6, {'TE': BLAA, 'BH': SAND, '': '#fff'}[hvem], hvem == ''))
        tekster += [(28, y + 30, dato, True), (28 + inn, y + 30, l1, False)] + [(28, y + 61 + 31 * j, q, False) for j, q in enumerate(tl)]
        for i, m in merker.items(): pos.setdefault(i, []).append((y + h - 32, m))
        y += h
    for r in ruter: s.r(*r[:4], r[4], '#c3cbd3', 1.5, r[5], 6)
    for i, p in pos.items():
        cx = x0 + b * (i + .5)
        for (y1, m1), (y2, m2) in zip(p, p[1:]):
            if m1 == 'start' or m2 == 'start':
                if m2 in ('mot', 'ok'): continue
                s.l(f'{cx:.0f}', y1, f'{cx:.0f}', y2, ROED if m2 == 'sent' else BK, 6, m2 == 'sent')
        for my, m in p:
            if m == 'start': s.d.append(f'<path d="M{cx:.0f} {my-15:.0f}l15 15l-15 15l-15 -15z" fill="#fff" stroke="{INK}" stroke-width="4"/>')
            if m == 'varsel': s.d.append(f'<circle cx="{cx:.0f}" cy="{my:.0f}" r="15" fill="{BK}"/>')
            if m == 'sent': s.d.append(f'<circle cx="{cx:.0f}" cy="{my:.0f}" r="12" fill="#fff" stroke="{ROED}" stroke-width="7"/>')
            if m == 'mot': s.d.append(f'<path d="M{cx-12:.0f} {my-12:.0f}l24 24M{cx+12:.0f} {my-12:.0f}l-24 24" stroke="{ROED}" stroke-width="7"/>')
    for x, ty, t, fet in tekster: 
        f = next(r[4] for r in ruter if r[1] <= ty <= r[1] + r[3])
        if t: s.d.append(f'<text x="{x:.0f}" y="{ty:.0f}" font-size="25" fill="{INK}" stroke="{f}" stroke-width="9" stroke-linejoin="round" paint-order="stroke"{" font-weight=\"700\"" if fet else ""}>{escape(t)}</text>')
    s.y = y + 8
def tegnforklaring(s):
    y = s.y + 16
    for x, art, n in ((34, 'start', 'Fristen starter'), (364, 'varsel', 'Varslet i tide')): merke(s, x, y, art); s.t(x + 26, y + 9, n, 25)
    y += 42
    for x, art, n in ((34, 'sent', 'Varslet for sent'), (364, 'mot', 'Byggherren innvender')): merke(s, x, y, art); s.t(x + 26, y + 9, n, 25)
    s.y = y + 36
def merke(s, cx, my, m):
    if m == 'start': s.d.append(f'<path d="M{cx} {my-13:.0f}l13 13l-13 13l-13 -13z" fill="#fff" stroke="{INK}" stroke-width="4"/>')
    if m == 'varsel': s.d.append(f'<circle cx="{cx}" cy="{my:.0f}" r="13" fill="{BK}"/>')
    if m == 'sent': s.d.append(f'<circle cx="{cx}" cy="{my:.0f}" r="10" fill="#fff" stroke="{ROED}" stroke-width="6"/>')
    if m == 'mot': s.d.append(f'<path d="M{cx-11} {my-11:.0f}l22 22M{cx+11} {my-11:.0f}l-22 22" stroke="{ROED}" stroke-width="6"/>')


K, L = 'Kontrakten', 'Løsningen'
s = T('0. Forholdet', 'Punkt 32.2 og 32.3. Et pålegg fra byggherren uten endringsordre. Ikke fjellet: det er svikt.')
s.forklaring()
s.tidslinje([
 ('1. okt', '', ['Totalentreprenøren mottar pålegget', 'Om en annen fundamentering']),
 ('5. okt', 'TE', ['Varsler at pålegget er en endring', 'Krever endringsordre']),
 ('9. okt', 'BH', ['Avslår kravet på endringsordre', 'Må også begrunne avslaget']),
])
s.regler('Hvis varselet først kom 26. oktober', [('Følge', 'byggherren kan si at retten til å påberope endringen er tapt'), ('Ellers', 'svarer byggherren subsidiært på om pålegget er en endring')], '#fff', ROED)
s.regler('Hvis svaret først kom 14. desember', [('Følge', 'pålegget regnes som en endring'), ('Men', 'totalentreprenøren må selv si fra skriftlig uten ugrunnet opphold (punkt 5). Ellers regnes svaret som gitt i tide')], '#fff', ROED)
s.regler(K, [('Frist', 'uten ugrunnet opphold etter at pålegget er mottatt'), ('Gjelder', 'pålegget'), ('For sent', 'retten til å påberope endringen tapes'), ('Svar', 'byggherren må utstede endringsordre, avslå eller frafalle pålegget, uten ugrunnet opphold'), ('Innsigelse', 'skriftlig uten ugrunnet opphold (punkt 5)'), ('Videre', 'vederlaget trenger ikke eget varsel. Fristen og de særskilte kravene gjør det')], lab=158)
s.regler(L + ' i dag', [('Likt', 'innsigelsen står i ny versjon og følger med til et tidligere varsel'), ('Likt', 'totalentreprenøren sier i et innlegg at svaret kom for sent'), ('Mangler', 'ingen av partene får vite om fristen for svaret, eller at et sent svar må påtales')], GRAAFLATE)
s.lagre('0-forholdet')

s = T('1. Justerte enhetspriser', 'Punkt 34.3.3. Graving, 200 tonn. Prisen i kontrakten er 1 000 kr per tonn.')
s.forklaring()
s.tidslinje([
 ('8. okt', '', ['Stein i massen', 'Det finnes en grunn til ny pris']),
 ('26. okt', 'TE', ['Krever 1 300 kr per tonn', '260 000 kr. Kravet er også varselet']),
 ('2. nov', 'BH', ['!Varselet kom for sent', 'Måtte bare forstå 1 100 kr per tonn: 220 000 kr. Ellers godtas 260 000 kr']),
])
s.regler(K, [('Frist fra', 'grunnen til justeringen finnes'), ('For sent', 'bare det byggherren måtte forstå'), ('Svar', 'byggherren må svare. Ellers tapes innsigelsene'), ('Gjelder', 'grunnen, og alle kravpostene den berører')])
s.regler(L + ' i dag', [('Ulikt', 'innsigelsen gjøres for hver kravpost'), ('Ulikt', 'en ny grunn kan ikke varsles i neste versjon av kravet'), ('Status', 'begge er avgjort 23. desember (#3410), men ikke bygget')], GRAAFLATE)
s.lagre('1-enhetspriser')

s = T('2. Regningsarbeid', 'Punkt 34.4. Pigging av fjell. Det finnes ingen enhetspris.')
s.forklaring()
s.tidslinje([
 ('12. okt', 'TE', ['Varsler regningsarbeid', 'Varselet gjelder piggingen']),
 ('15. okt', '', ['Piggingen starter', 'Fristen er ute']),
 ('26. okt', 'TE', ['Krever regningsarbeid', 'Overslag: 90 000 kr']),
 ('2. nov', 'BH', ['Godtar regningsarbeid', 'Har ingen innsigelse mot varselet']),
 ('Siden', 'TE', ['Sender oppgaver hver uke', 'Byggherren kontrollerer dem innen 14 dager']),
])
s.regler(K, [('Frist til', 'arbeidet settes i gang'), ('For sent', 'kontrakten sier ikke hva som skjer'), ('Svar', 'byggherren trenger ikke svare på varselet'), ('Gjelder', 'arbeidet')])
s.regler(L + ' i dag', [('Likt', 'brevet nevner ingen følge når varselet mangler'), ('Mangler', 'dagen arbeidet startet står ikke i varselet eller kravet'), ('Ulikt', 'nytt arbeid kan få en innsigelse byggherren gjorde før arbeidet var nevnt')], GRAAFLATE)
s.lagre('2-regningsarbeid')

s = T('3. Vederlagsjusteringen', 'Punkt 34.1.2. Fjell der det skulle vært løsmasser. Kravet om spunt trekkes.')
s.forklaring()
s.tidslinje([
 ('1. okt', '', ['Totalentreprenøren blir klar over fjellet']),
 ('5. okt', 'TE', ['Varsler vederlagsjustering', 'Beløpet er ikke kjent ennå']),
 ('26. okt', 'TE', ['Krever vederlagsjustering', 'Blant annet et tilbud om spunt på 80 000 kr']),
 ('2. nov', 'BH', ['Avslår tilbudet om spunt', 'Har ingen innsigelse mot varselet']),
 ('16. nov', 'TE', ['Trekker spunten', 'Varselet av 5. oktober står']),
])
s.regler('Hvis varselet først kom 26. oktober', [('Følge', 'byggherren kunne sagt at hele kravet er tapt: 0 kr'), ('Frist', 'byggherren må si det uten ugrunnet opphold. Ellers regnes varselet som gitt i tide (punkt 5)')], '#fff', ROED)
s.regler(K, [('Frist fra', 'totalentreprenøren er, eller burde vært, klar over forholdet'), ('For sent', 'hele kravet tapes'), ('Svar', 'byggherren trenger ikke svare på varselet'), ('Gjelder', 'alt vederlag for forholdet'), ('Unntak', 'gjelder ikke endringer. Et pålegg varsles etter punkt 32.2')])
s.regler('Tilbudet om spunt (punkt 34.2.1)', [('Svar', 'byggherren skal ta stilling innen rimelig tid'), ('For sent', 'kontrakten sier ikke hva som skjer'), ('Pass på', 'uten aksept gjelder enhetspriser eller regning. Regning må varsles før arbeidet starter')])
s.regler(L + ' i dag', [('Vedtatt', 'innsigelsen står til byggherren gir den opp'), ('Ulikt', 'står den i svaret på kravet, er den borte i neste versjon. Rettes i #3331'), ('Mangler', 'byggherrens to frister vises ikke'), ('Mangler', 'byggherren kan ikke alltid svare bare på varselet når kravet er varselet')], GRAAFLATE)
s.lagre('3-vederlagsjustering')

s = T('4. Det særskilte kravet', 'Punkt 34.1.3. Arbeidslaget mister tid på annet arbeid.')
s.forklaring()
s.tidslinje([
 ('20. okt', '', ['Totalentreprenøren blir klar over at det vil koste mer']),
 ('16. nov', 'TE', ['Krever 40 000 kr', 'For nedsatt produktivitet. Kravet er også varselet']),
 ('20. nov', 'BH', ['!Varselet kom for sent', 'Godkjenner 10 000 kr. Ellers 40 000 kr']),
])
s.regler('Hvorfor 10 000 kr?', [('Før', 'byggherren mener at 30 000 kr var påløpt da varselet kom, og er tapt'), ('Etter', '10 000 kr påløp etterpå, og kan kreves'), ('Usikkert', 'kontrakten sier ikke klart hvor grensen går. Byggherren oppgir beløpet')], '#fff', ROED)
s.regler(K, [('Frist fra', 'totalentreprenøren er, eller burde vært, klar over at utgiftene kommer'), ('Særskilt', 'varselet av 5. oktober om vederlagsjustering er ikke nok'), ('For sent', 'utgiftene som er påløpt, kan ikke kreves'), ('Svar', 'byggherren trenger ikke svare på varselet, men må si fra uten ugrunnet opphold hvis det kom for sent (punkt 5)'), ('Gjelder', 'bare de særskilte utgiftene, både ved endring og ved svikt'), ('Rigg og drift', 'krever ikke eget varsel. Kommunens kontraktsvilkår endrer standarden')])
s.regler(L + ' i dag', [('Likt', 'datoen utgiftene ble kjent, kan oppgis'), ('Vedtatt', 'er hele kravet tapt etter 34.1.2, er også dette tapt'), ('Ulikt', 'innsigelsen i svaret på kravet er borte i neste versjon. Rettes i #3331'), ('Mangler', 'byggherren kan ikke svare bare på varselet når kravet er varselet')], GRAAFLATE)
s.lagre('4-saerskilt-krav')


s = T('5a. Vederlaget samlet: varslene', 'Det som har skjedd, avgjør hva som må varsles.')
s.regler('Et pålegg fra byggherren', [('Varsel', 'om endring (punkt 32.2)'), ('Frist fra', 'pålegget er mottatt'), ('For sent', 'kan ikke påberope endringen'), ('Svar', 'byggherren må svare. Ellers regnes pålegget som en endring'), ('Vederlag', 'trenger ikke eget varsel')])
s.regler('Svikt og andre forhold, som fjellet', [('Varsel', 'om vederlagsjustering (punkt 34.1.2)'), ('Frist fra', 'totalentreprenøren er, eller burde vært, klar over forholdet'), ('For sent', 'hele kravet tapes'), ('Svar', 'byggherren trenger ikke svare, men må si fra uten ugrunnet opphold hvis varselet kom for sent (punkt 5)')])
s.regler('I tillegg, i begge tilfeller', [('Pris', 'justerte enhetspriser (34.3.3)'), ('Regning', 'før arbeidet starter (34.4)'), ('Særskilt', 'nedsatt produktivitet (34.1.3)')])
s.regler('Slik virker de på hverandre', [('Brevet', 'ett brev kan være flere varsler. Det kan være i tide for ett og for sent for et annet'), ('Dekker', 'ved svikt og andre forhold regnes de tre siste også som varsel om vederlagsjustering. Det er vedtatt, og står ikke i kontrakten'), ('Dekker ikke', 'varsel om vederlagsjustering er ikke nok for de tre siste'), ('Innsigelse', 'gjelder ett varsel. Den etter 34.1.2, og den etter 32.2 ved pålegg, rammer alt vederlag')], GRAAFLATE, lab=158)
s.lagre('5a-vederlaget-varslene')

s = T('5b. Vederlaget samlet: eksempelet', 'Hvert varsel har sin egen frist. Streken går fra fristen til varselet.')
tegnforklaring(s)
matrise(s, [('Hele|kravet', '34.1.2'), ('Regnings-|arbeid', '34.4'), ('Enhets-|priser', '34.3.3'), ('Særskilt|krav', '34.1.3')], [
 ('1. okt', 'Fjellet oppdages', '', {0: 'start'}),
 ('5. okt', 'Varsel om vederlagsjustering', 'TE', {0: 'varsel'}),
 ('8. okt', 'Stein i massen', '', {2: 'start'}),
 ('12. okt', 'Varsel om pigging', 'TE', {1: 'varsel'}),
 ('15. okt', 'Piggingen starter', '', {1: 'start'}),
 ('20. okt', 'Arbeidslaget mister tid', '', {3: 'start'}),
 ('26. okt', 'Krav: graving 260 000 kr, pigging etter regning og spunt 80 000 kr', 'TE', {2: 'sent'}),
 ('2. nov', 'Svar: graving 220 000 kr, pigging godtatt og spunt avslått', 'BH', {2: 'mot'}),
 ('16. nov', 'Ny versjon: Spunten trekkes. Tapt tid, 40 000 kr, er ny', 'TE', {3: 'sent'}),
 ('20. nov', 'Svar: 10 000 kr for tapt tid', 'BH', {3: 'mot'}),
])
s.nb('For regningsarbeid viser ruten når fristen går ut. Varselet må komme før den.')
s.lagre('5b-vederlaget-eksempelet')
