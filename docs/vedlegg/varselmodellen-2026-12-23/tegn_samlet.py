"""Tegner alt samlet (7a og 7b). Kjør `python3 tegn_samlet.py`, og så `node render.cjs 7`. Formen står i mal.md."""

from tegn import BLAA, GRAA, GRAAFLATE, INK, SAND, SK, T, bryt, matrise, tegnforklaring

KOL = ((38, 170), (222, 190), (426, 258))


def tabell(s, hoder, grupper, st=25):
    for (x, _), h in zip(KOL, hoder):
        s.t(x, s.y + 22, h, 24, GRAA, True)
    s.y += 36
    for navn, rader in grupper:
        s.t(24, s.y + 34, navn, 30, fet=True)
        s.y += 50
        for celler, svar in rader:
            linjer = [bryt(c, st, w, i == 0) for i, (c, (_, w)) in enumerate(zip(celler, KOL))]
            n = max(map(len, linjer))
            h = 24 + 31 * n + (38 if svar else 0)
            s.r(24, s.y, 672, h, BLAA, '#c3cbd3', 1.5)
            for i, (l, (x, _)) in enumerate(zip(linjer, KOL)):
                for j, q in enumerate(l):
                    s.t(x, s.y + 33 + 31 * j, q, st, INK, i == 0)
            if svar:
                s.r(34, s.y + 16 + 31 * n, 652, 34, SAND, SK, 1.5, rx=6)
                s.t(46, s.y + 41 + 31 * n, svar, 23)
            s.y += h + 8
        s.y += 10


if __name__ == '__main__':
    s = T('7a. Alle varslene', 'Hvert varsel har sin egen frist, og fristene regnes fra ulike ting.')
    tabell(s, ('Varsel', 'Frist fra', 'For sent'), (
        ('Forholdet', ((('Endring, 32.2', 'pålegget er mottatt', 'endringen kan ikke påberopes'), 'Byggherren må svare. Ellers er pålegget en endring'),)),
        ('Vederlaget', (
            (('Justering, 34.1.2', 'forholdet er kjent', 'hele kravet tapes'), None),
            (('Enhetspris, 34.3.3', 'grunnen finnes', 'bare det byggherren måtte forstå'), 'Byggherren må svare. Ellers tapes innsigelsene'),
            (('Regning, 34.4', 'før arbeidet starter', 'kontrakten sier det ikke'), None),
            (('Særskilt, 34.1.3', 'utgiftene er kjent', 'påløpte utgifter tapes'), None),
        )),
        ('Fristen', (
            (('Varselet, 33.4', 'forholdet er kjent (tolkning)', 'hele fristkravet tapes'), None),
            (('Dagene, 33.6.1', 'dagene kan beregnes', 'bare det byggherren måtte forstå'), 'Byggherren må svare. Ellers tapes innsigelsene'),
        )),
    ))
    s.regler('Likt for alle', [
        ('Si fra', 'den som mener at et varsel eller svar kom for sent, må si det skriftlig uten ugrunnet opphold. Ellers regnes det som gitt i tide (punkt 5)'),
        ('Kjent', 'betyr også når det burde vært kjent'),
        ('Begge', 'det gjelder også totalentreprenøren når byggherren svarer for sent'),
        ('Dagene', 'er et krav og ikke et varsel. Der må byggherren si fra i svaret på kravet (33.7)'),
        ('Samme brev', 'kan være flere varsler, og i tide for bare noen av dem'),
    ])
    s.regler('Slik henger de sammen', [
        ('Endring', 'er forholdet en endring, trenger vederlaget ikke varselet etter 34.1.2. De andre må fortsatt gis'),
        ('Svikt', 'varslene om pris, regning og særskilte utgifter er også varsel etter 34.1.2. Det er vedtatt'),
        ('Fristen', 'må alltid varsles for seg. Et varsel om penger er ikke nok'),
    ], GRAAFLATE)
    s.lagre('7a-alle-varslene')

    s = T('7b. Eksempelet samlet', 'Fjellet fra oktober til desember. Streken går fra fristen til varselet.')
    tegnforklaring(s)
    matrise(s, [('Hele|kravet', '34.1.2'), ('Reg-|ning', '34.4'), ('Enhets-|pris', '34.3.3'), ('Sær-|skilt', '34.1.3'), ('Frist-|varsel', '33.4'), ('Da-|gene', '33.6.1')], [
        ('1. okt', 'Fjellet oppdages', '', {0: 'start', 4: 'start'}),
        ('5. okt', 'Varsel om vederlag og frist', 'TE', {0: 'varsel', 4: 'varsel'}),
        ('8. okt', 'Stein i massen', '', {2: 'start'}),
        ('12. okt', 'Varsel om pigging', 'TE', {1: 'varsel'}),
        ('15. okt', 'Piggingen starter', '', {1: 'start'}),
        ('20. okt', 'Arbeidslaget mister tid', '', {3: 'start'}),
        ('26. okt', 'Krav om vederlag, med ny pris for graving', 'TE', {2: 'sent'}),
        ('2. nov', 'Svar: prisen er varslet for sent. Dagene kan nå beregnes', 'BH', {2: 'mot', 5: 'start'}),
        ('16. nov', 'Ny versjon: tapt tid er ny, spunten trekkes', 'TE', {3: 'sent'}),
        ('20. nov', 'Svar: tapt tid er varslet for sent', 'BH', {3: 'mot'}),
        ('23. nov', 'Krav om 10 dager', 'TE', {5: 'sent'}),
        ('30. nov', 'Svar: dagene kom for sent', 'BH', {5: 'mot'}),
    ])
    s.nb('For regning viser ruten når fristen går ut. Varselet må komme før den. Hva som er for sent, er tenkt.')
    s.lagre('7b-eksempelet-samlet')

    s = T('7c. Den nye regelen', 'Hva skjer med innsigelsen når totalentreprenøren endrer noe?')
    s.regler('En innsigelse sier alltid', [('Varselet', 'dette varselet kom for sent'), ('Regnet fra', 'dette: pålegget, forholdet, dagene, utgiftene, grunnen eller arbeidet')], lab=158)
    s.regler('Når noe endres', [
        ('Alt er det samme', 'innsigelsen står. Den gjentas i neste brev, med henvisning til det første'),
        ('Nytt arbeid eller ny grunn', 'viser den til det samme varselet, sier byggherren ja eller nei til om innsigelsen gjelder'),
        ('Nytt varsel', 'gjelder det det samme forholdet eller arbeidet, sier byggherren også ja eller nei'),
        ('Alt er nytt', 'innsigelsen vises, men hindrer ikke noe'),
    ], lab=170)
    s.nb('Har byggherren alt svart eller avgrenset innsigelsen, gjelder det.')
    s.nb('Når en e-post ikke nevner innsigelsen:', 30, INK)
    s.forklaring()
    s.tidslinje([
        ('2. nov', 'BH', ['Varselet kom for sent', 'Kravet er 80 000 kr']),
        ('20. nov', 'BH', ['E-post: 80 000 kr godkjennes', 'Innsigelsen er ikke nevnt']),
        ('24. nov', 'TE', ['Godtar', 'Ingen enighet ennå']),
        ('26. nov', 'BH', ['Svarer på om innsigelsen står', 'Brevet viser til 2. november']),
    ])
    s.regler('Svaret 26. november', [('Gir opp', 'partene er enige om 80 000 kr'), ('Står', 'svaret er 0 kr, eller 80 000 kr hvis varselet kom i tide. Totalentreprenøren kan godta eller ikke')], GRAAFLATE)
    s.lagre('7c-den-nye-regelen')
