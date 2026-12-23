"""Tegner fristen (6a til 6c). Kjør `python3 tegn_fristen.py`, og så `node render.cjs 6`. Formen står i mal.md."""

from tegn import GRAAFLATE, K, L, ROED
from tegn import T as Tegningen


class T(Tegningen):
    def lagre(s, fil):
        # «30. nov» er bred, så tidslinja står litt til høyre.
        s.d = [x.replace('cx="143"', 'cx="148"').replace('x1="143"', 'x1="148"').replace('x2="143"', 'x2="148"') for x in s.d]
        super().lagre(fil)


s = T('6a. Varselet om fristen', 'Punkt 33.4. Fjell der det skulle vært løsmasser. Fristkravet trekkes.')
s.forklaring()
s.tidslinje([
 ('1. okt', '', ['Totalentreprenøren blir klar over fjellet']),
 ('5. okt', 'TE', ['Varsler fristforlengelse', 'Dagene er ikke kjent ennå']),
 ('23. nov', 'TE', ['Krever 10 dager', 'Kravet viser til varselet av 5. oktober']),
 ('7. des', 'TE', ['Trekker fristkravet', 'Varselet av 5. oktober står']),
])
s.regler('Hvis varselet først kom 23. november', [('Følge', 'byggherren kunne sagt at hele fristkravet er tapt: 0 dager. Ellers 10 dager'), ('Videre', 'innsigelsen står også når kravet kommer i ny versjon')], '#fff', ROED)
s.regler(K, [('Frist fra', 'står ikke i punkt 33.4. Vår tolkning: forholdet er, eller burde vært, kjent'), ('For sent', 'hele fristkravet tapes'), ('Svar', 'byggherren trenger ikke svare på varselet, men må si fra hvis det kom for sent'), ('Gjelder', 'all fristforlengelse for forholdet, også ved endringer')])
s.regler(L + ' i dag', [('Likt', 'innsigelsen står til byggherren gir den opp'), ('Ulikt', 'varselet kan ikke sendes i samme brev som vederlaget. Vedtatt, men ikke bygget'), ('Ulikt', 'etter et trekk avvises et nytt fristkrav. Endres i #3331')], GRAAFLATE)
s.lagre('6a-varselet-om-fristen')

s = T('6b. Dagene', 'Punkt 33.6. Varselet kom i tide, men dagene kommer for sent.')
s.forklaring()
s.tidslinje([
 ('5. okt', 'TE', ['Varsler fristforlengelse', 'Dagene er ikke kjent ennå']),
 ('2. nov', '', ['Dagene kan beregnes']),
 ('23. nov', 'TE', ['Krever 10 dager', 'Med begrunnelse']),
 ('30. nov', 'BH', ['!Dagene kom for sent', 'Måtte bare forstå 4 dager. Ellers godtas 10 dager']),
 ('7. des', 'TE', ['Sender kravet på nytt', '10 dager, med bedre begrunnelse']),
])
s.regler('Hvis byggherren ber om dagene', [('Svar', 'dagene, eller hvorfor de ikke kan beregnes'), ('Taushet', 'hele fristkravet tapes'), ('Dagene', 'er de oppgitt, kan ikke byggherren si at de kom for sent etter punkt 33.6.1')], '#fff', ROED)
s.regler(K, [('Frist fra', 'dagene kan beregnes'), ('For sent', 'bare dagene byggherren måtte forstå'), ('Svar', 'byggherren må svare på kravet (6c)'), ('Gjelder', 'dagene, ikke varselet')])
s.regler(L + ' i dag', [('Ulikt', 'innsigelsen gjelder ikke det nye kravet. Legges det til et svar som ikke nevner den, er partene enige om 10 dager')], GRAAFLATE)
s.lagre('6b-dagene')

s = T('6c. Byggherrens svarplikt', 'Punkt 33.7. Her er det byggherren som svarer for sent.')
s.forklaring()
s.tidslinje([
 ('23. nov', 'TE', ['Krever 10 dager', 'Med begrunnelse']),
 ('14. des', 'BH', ['Godkjenner 4 dager', 'Tre uker etter kravet']),
 ('16. des', 'TE', ['!Svaret kom for sent', 'Totalentreprenøren skriver det i et innlegg']),
])
s.regler('Hvis totalentreprenøren ikke sier fra', [('Følge', 'svaret regnes som gitt i tide, og byggherren beholder innsigelsene')], '#fff', ROED)
s.regler(K, [('Frist fra', 'byggherren har fått et begrunnet krav med antall dager'), ('For sent', 'innsigelsene mot kravet tapes'), ('Si fra', 'skriftlig og uten ugrunnet opphold etter at svaret kom (punkt 5)'), ('Gjelder', 'kravet. Varselet alene gir ingen svarplikt')])
s.regler(L + ' i dag', [('Likt', 'innlegget er skriftlig, har dato og viser til svaret'), ('Mangler', 'totalentreprenøren får ikke vite at det må sies fra')], GRAAFLATE)
s.lagre('6c-byggherrens-svarplikt')
