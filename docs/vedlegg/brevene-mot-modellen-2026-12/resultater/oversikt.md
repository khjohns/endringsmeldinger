# Resultatet av del 1 og 2

Skrevet av `samle.py`. TE er totalentreprenøren, BH er byggherren.

| Sett | Hendelser | Sendt i kjernen | Brev | Svar lest av teksten | Teksten sier noe annet | Feil i henvisninger |
| --- | --- | --- | --- | --- | --- | --- |
| begge | 963 | 598 | 941 | 620 | 0 | 0 |
| en-post | 2421 | 1177 | 1242 | 642 | 0 | 0 |
| frister | 842 | 242 | 242 | 40 | 0 | 0 |
| svar-frist-spurt | 1160 | 1157 | 1157 | 1122 | 0 | 0 |
| svar-frist | 1158 | 1155 | 1155 | 1122 | 0 | 0 |
| svar-samlet | 1682 | 1541 | 2917 | 2963 | 0 | 0 |
| svar-vederlag-foerst | 770 | 768 | 768 | 384 | 0 | 0 |
| svar-vederlag | 2309 | 2303 | 2303 | 1155 | 0 | 0 |
| to-poster | 2680 | 1467 | 1468 | 879 | 0 | 0 |
| Samlet | 13985 | 10408 | 12193 | 8927 | 0 | 0 av 21699 |

## Tabellen og teksten i det samme brevet

- 1024 kravposter: tabellen for kravposten sier «Enhetspriser», og delen under sier «justerte enhetspriser»

## Modellen og kjernen har ulikt utfall

- 3 steg i begge, fristen avklart. Først i nr. 206: modellen false, kjernen true
- 8 steg i begge, fristen sammenfall. Først i nr. 206: modellen null, kjernen ["14 dager"]
- 4 steg i begge, vederlaget avklart. Først i nr. 206: modellen false, kjernen true
- 4 steg i begge, vederlaget sammenfall. Først i nr. 206: modellen null, kjernen ["500000 kr"]
- 1 steg i en-post, vederlaget avklart. Først i nr. 1898: modellen false, kjernen true
- 3 steg i en-post, vederlaget sammenfall. Først i nr. 1176: modellen null, kjernen ["500000 kr"]
- 4 steg i svar-samlet, fristen svar. Først i nr. 1073: modellen null, kjernen [["ellers → 14 dager"]]
- 6 steg i svar-samlet, forholdet staar. Først i nr. 1030: modellen false, kjernen true
- 1 steg i svar-samlet, vederlaget sammenfall. Først i nr. 1073: modellen null, kjernen ["500000 kr"]
- 1 steg i svar-samlet, fristen sammenfall. Først i nr. 1073: modellen null, kjernen ["14 dager"]
- 4 steg i svar-samlet, vederlaget svar. Først i nr. 1116: modellen null, kjernen [["ellers → 400000 kr"]]
- 6 steg i svar-samlet, fristen krav. Først i nr. 1030: modellen null, kjernen ["14 dager"]
- 6 steg i svar-samlet, vederlaget krav. Først i nr. 1030: modellen null, kjernen ["500000 kr"]
- 97 steg i svar-vederlag-foerst, vederlaget sammenfall. Først i nr. 460: modellen ["0 kr","0 kr","0 kr"], kjernen ["0 kr","0 kr","0 kr","0 kr"]
- 1 steg i svar-vederlag, vederlaget avklart. Først i nr. 28: modellen true, kjernen false
- 291 steg i svar-vederlag, vederlaget sammenfall. Først i nr. 461: modellen ["0 kr","0 kr","0 kr"], kjernen ["0 kr","0 kr","0 kr","0 kr"]
- 19 steg i to-poster, forholdet staar. Først i nr. 58: modellen false, kjernen true
- 167 steg i to-poster, vederlaget sammenfall. Først i nr. 21: modellen ["300000 kr","regning"], kjernen null
- 10 steg i to-poster, vederlaget svar. Først i nr. 650: modellen null, kjernen [["ellers → 300000 kr"],["ellers → regning"]]
- 61 steg i to-poster, vederlaget avklart. Først i nr. 21: modellen true, kjernen false
- 23 steg i to-poster, vederlaget krav. Først i nr. 58: modellen null, kjernen ["300000 kr","regning"]

## Tekster med mer enn ett utfall

Tekstene er sammenlignet uten datoer, brevnumre og beløp. «Med kildene» er brevet og de brevene det viser til.

### Brevet alene: 7 av 2469 tekster

Ulike tekster: 1706 BH svarer om vederlaget, 610 BH svarer om fristen, 83 TE påberoper, krever eller varsler, 39 BH svarer om vederlaget og fristen, 20 BH svarer om forholdet, 4 TE trekker, 2 TE godtar svaret på kravet om fristforlengelse, 2 TE godtar svaret på kravet om justering av vederlaget, 2 TE godtar svaret på påberopelsen, 1 BH spør etter 33.6.2.

- 1: TE godtar svaret på kravet om fristforlengelse. Ulikt: fristen krav, fristen svar, fristen sammenfall, fristen avklart. Eksempel: begge 24 og begge 68.
- 1: TE godtar svaret på kravet om justering av vederlaget. Ulikt: vederlaget krav, vederlaget svar, vederlaget sammenfall, vederlaget avklart. Eksempel: begge 25 og begge 53.
- 1: TE godtar svaret på kravet om justering av vederlaget. Ulikt: vederlaget krav, vederlaget svar, vederlaget sammenfall. Eksempel: begge 39 og begge 341.
- 1: TE godtar svaret på kravet om fristforlengelse. Ulikt: fristen svar, fristen sammenfall. Eksempel: begge 312 og begge 354.
- 1: BH svarer om forholdet. Ulikt: avsluttet, forholdet staar. Eksempel: en-post 5 og en-post 601.
- 1: TE påberoper, krever eller varsler. Ulikt: forholdet avklart. Eksempel: svar-samlet 45 og svar-samlet 776.
- 1: TE godtar svaret på påberopelsen. Ulikt: avsluttet, forholdet staar, vederlaget krav, vederlaget svar, vederlaget sammenfall, fristen krav, fristen svar, fristen sammenfall. Eksempel: svar-samlet 514 og svar-samlet 1030.

### Brevet med kildene: 13 av 7692 tekster

- 8: TE godtar svaret på kravet om justering av vederlaget. Ulikt: vederlaget avklart. Eksempel: begge 185 og begge 199.
- 2: TE godtar svaret på kravet om fristforlengelse. Ulikt: fristen avklart. Eksempel: begge 170 og begge 198.
- 1: BH svarer om forholdet. Ulikt: avsluttet, forholdet staar. Eksempel: en-post 365 og en-post 601.
- 1: TE påberoper, krever eller varsler. Ulikt: forholdet avklart. Eksempel: svar-samlet 45 og svar-samlet 776.
- 1: TE godtar svaret på påberopelsen. Ulikt: vederlaget krav, vederlaget svar, vederlaget sammenfall, fristen krav. Eksempel: svar-samlet 1030 og to-poster 650.

### Brevet alene, med utfallet i modellen: 12 av 2469 tekster

- 4: BH svarer om vederlaget. Ulikt: vederlaget sammenfall. Eksempel: en-post 747 og en-post 1176.
- 1: TE godtar svaret på kravet om fristforlengelse. Ulikt: fristen krav, fristen svar, fristen sammenfall, fristen avklart. Eksempel: begge 24 og begge 68.
- 1: TE godtar svaret på kravet om justering av vederlaget. Ulikt: vederlaget krav, vederlaget svar, vederlaget sammenfall, vederlaget avklart. Eksempel: begge 25 og begge 53.
- 1: TE godtar svaret på kravet om justering av vederlaget. Ulikt: vederlaget krav, vederlaget svar, vederlaget sammenfall. Eksempel: begge 39 og begge 341.
- 1: TE godtar svaret på kravet om fristforlengelse. Ulikt: fristen svar, fristen sammenfall. Eksempel: begge 312 og begge 354.
- 1: BH svarer om forholdet. Ulikt: avsluttet, forholdet staar. Eksempel: en-post 5 og en-post 601.
- 1: BH svarer om vederlaget. Ulikt: vederlaget sammenfall, vederlaget avklart. Eksempel: en-post 1810 og en-post 1898.
- 1: TE påberoper, krever eller varsler. Ulikt: forholdet avklart. Eksempel: svar-samlet 45 og svar-samlet 776.
- 1: TE godtar svaret på påberopelsen. Ulikt: avsluttet. Eksempel: svar-samlet 514 og svar-samlet 1030.

### Brevet med kildene, med utfallet i modellen: 21 av 7692 tekster

- 8: TE godtar svaret på kravet om justering av vederlaget. Ulikt: vederlaget avklart. Eksempel: begge 185 og begge 199.
- 8: BH svarer om vederlaget. Ulikt: vederlaget sammenfall. Eksempel: en-post 1088 og en-post 1176.
- 2: TE godtar svaret på kravet om fristforlengelse. Ulikt: fristen avklart. Eksempel: begge 170 og begge 198.
- 1: BH svarer om forholdet. Ulikt: avsluttet, forholdet staar. Eksempel: en-post 365 og en-post 601.
- 1: BH svarer om vederlaget. Ulikt: vederlaget sammenfall, vederlaget avklart. Eksempel: en-post 1810 og en-post 1898.
- 1: TE påberoper, krever eller varsler. Ulikt: forholdet avklart. Eksempel: svar-samlet 45 og svar-samlet 776.

### Hele brevvekslingen: 0 av 10380

## Ikke prøvd

- Kan ikke oversettes: 564 bytter varselet eller datoen
- Kan ikke oversettes: 322 en endringsordre
- Kan ikke oversettes: 270 svaret har ikke ett ledd for hver post
- Kan ikke oversettes: 121 et dokument lagt til
- Kan ikke oversettes: 112 innsigelsen etter 34.1.2 bare mot noen av postene
- Kan ikke oversettes: 52 trekker en post saken ikke har hatt
- Kan ikke oversettes: 40 varselet står i et dokument
- Kan ikke oversettes: 19 ber om tilbud for et tilbud
- Kan ikke oversettes: 17 beløp for en post uten beløp
- Kan ikke oversettes: 10 innsigelsen bare mot noen av fristene
- Avvisningen er ulik: 94 bare kjernen avviser: VEDERLAGSKRAV_SENDT
- Avvisningen er ulik: 44 bare modellen avviser
- Avvisningen er ulik: 28 bare kjernen avviser: FORHOLD_ER_ENDRINGSORDRE
- Avvisningen er ulik: 28 bare kjernen avviser: UGYLDIG_VURDERING
- Avvisningen er ulik: 17 bare kjernen avviser: PAABEROPELSE_IKKE_SENDT
- Avvisningen er ulik: 17 bare kjernen avviser: FRISTKRAV_SENDT
- Avvisningen er ulik: 8 bare kjernen avviser: VARSEL_REGISTRERT
- Avvisningen er ulik: 1 bare kjernen avviser: FORHOLD_AVVIST
- Avvisningen er ulik: 1 bare kjernen avviser: INGEN_FORESPORSEL
