# Brevblanketten – reglene for formen

Krav, varsler og svar mellom partene som blankett i stedet for løpende tekst.
Prototypen er [`brevblankett.html`](brevblankett.html), versjon 4. Åpne den lokalt fra
grenen. «Vis sporbarhet» viser reglene under på elementene.

Formen er valgt av oppdragsgiver i utforskingen 20.12 og er fasit for utformingen.
**Ingenting er bygget.** Ordlyden i prototypen er prototypetekst. Vedtakene formen bygger
på, står under «Vedtakene».

## Tilstandene

| Anker | Hva den viser |
| --- | --- |
| [`#enkelt-krav`](brevblankett.html#enkelt-krav) | Én kravpost, akseptert tilbud, ingen innsigelser |
| [`#vederlag-ubesvart`](brevblankett.html#vederlag-ubesvart) | Tre kravposter og en særskilt post, forholdet er ubesvart, innsigelser mot to poster |
| [`#vederlag-felles-innsigelse`](brevblankett.html#vederlag-felles-innsigelse) | Samme poster, avslått forhold og sent varsel etter punkt 34.1.2 |
| [`#frist`](brevblankett.html#frist) | To frister, og kravet om antall dager kom for sent |
| [`#samlet-svar`](brevblankett.html#samlet-svar) | Forholdet, vederlaget og fristen i ett svar (#3155) |
| [`#regningsarbeid`](brevblankett.html#regningsarbeid) | Regningsarbeid: varselet etter punkt 34.4 uten følgesetning (A), og oppgavene etter punkt 30.3.1 (B) |

## Reglene

| ID | Regel |
| --- | --- |
| BL-1 | **Kravposten er enheten** i vederlaget, og fristen i fristforlengelsen. Hver har sin rute, og svaret gjentar linjen fra kravet øverst i ruten: nummer, navn, oppgjør og det krevde. |
| BL-2 | **Bare det som er valgt, står.** Blanketten har ingen avkrysningsruter og ingen tomme felt. Standpunktet står i halvfet først i feltet. |
| BL-3 | **Et subsidiært standpunkt står som en «Hvis …»-rad** som sier hvilken innsigelse standpunktet forutsetter ikke fører frem, for eksempel «Hvis varselet etter punkt 34.1.3 kom i tide», under innsigelsen den hører til ([LV-U107](../../plans/vedtak.md#lv-u107)). «Subsidiært*» med fotnote brukes bare når flere innsigelser ligger bak. |
| BL-4 | **En innsigelse som rammer hele kravet, har en egen seksjon** før tallene. Én rute sier at resten bare gjelder dersom innsigelsene ikke fører frem. Hver post har da bare sine egne innsigelser. |
| BL-5 | **Talltabellen har «Krevd» og én kolonne for svaret.** Den får en kolonne til når avsenderen har oppgitt et andre tall for flere rader, som i fristen. Gjelder det andre tallet én rad, står det i en fotnote. Tabellen går ut når den bare har én rad, og tallet står da i ruten ([LV-U108](../../plans/vedtak.md#lv-u108)). |
| BL-6 | **Ingen beløp der følgen er at kravet er tapt.** Et beløp eller et antall dager står bare der avsenderen selv har oppgitt det (LV-U108). |
| BL-7 | **Følgen av en innsigelse står som en setning i feltet**, som avsenderens standpunkt. Tallet den gir, står til høyre på samme rad. Har raden ikke noe tall, går teksten helt ut. |
| BL-8 | **Partens egne ord står i egne felt med ledetekst**, skilt fra det løsningen setter inn. Forbehold er en egen seksjon sist. |
| BL-9 | **Blanketten har en nøytral profil**: svart, hvitt og grått, uten logo. Den bruker ikke Terminos profil. Kravet og svaret ser like ut fra begge parter. |
| BL-10 | **Forbeholdet om ubesvart forhold står i en egen rute først** i svaret, før standpunktene og tallene ([GR-U45](../../plans/vedtak.md#gr-u45)). Det sier at standpunktene gjelder under forutsetning av at forholdet gir grunnlag for kravet, og sier ikke at byggherren ikke har svart ([GR-U43](../../plans/vedtak.md#gr-u43)). |
| BL-11 | **Et samlet brev har ruten «Svaret i korte trekk» øverst** og så én seksjon per spor. Avslaget på forholdet er den felles forutsetningen for vederlaget og fristen. |
| BL-12 | **Ordlyden ligger tett på kontraktsteksten.** Ledetekstene og følgesetningene bruker ordene i NS 8407, og sier ikke mer enn bestemmelsen. |
| BL-13 | **Blanketten sier bare følgen når kontrakten fastsetter den.** Varselet etter punkt 34.4 står uten følgesetning, «Hvis …»-rad og beløp, og byggherren sier selv i begrunnelsen hva byggherren gjør gjeldende ([LV-U109](../../plans/vedtak.md#lv-u109)). Oppgavene etter punkt 30.3.1 har følgen i tredje ledd, beløpet etter begrensningen og en «Hvis …»-rad ([OV-U141](../../plans/vedtak.md#ov-u141)). |

## Ordene som er lagt på kontraktsteksten

| Sted | I blanketten | Kontrakten |
| --- | --- | --- |
| Varselet etter punkt 34.1.2 | «Varslet for sent. … kravet på vederlagsjustering er tapt» | Punkt 34.1.2 annet ledd |
| Særskilt varsel | «tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet» | Punkt 34.1.3 tredje ledd |
| Tilbud | «Spesifisert tilbud». «Tilbudet er ikke akseptert» står bare når byggherren ikke tar stilling til beløpet (OV-U115 punkt 24) | Punkt 34.2.1 og 34.2.2 |
| Enhetspriser | «kontraktens enhetspriser er anvendelige» | Punkt 34.3.1 |
| Regningsarbeid | «det ikke foreligger anvendelige enhetspriser», «Ikke gitt før arbeidet ble igangsatt» | Punkt 34.4 |
| Fristen | «Årsakssammenheng», «fremdriften er hindret som følge av forholdet» | Punkt 33.1 |
| Kravet om antall dager | «Fremsatt for sent … ikke anga og begrunnet antallet dager uten ugrunnet opphold» | Punkt 33.6.1 |

## Omfanget

Oppdragsgiver 20.12: blankettformen gjelder krav, varsler og svar i alle tre spor, også
samlet brev etter #3155. Innlegg og annen fri korrespondanse står som vanlige brev.
Endringsordren og forseringen vurderes for seg.

## Vedtakene

Oppdragsgiver svarte 20.12 på seks spørsmål om blanketten. Spørsmålene og svaret står
ordrett i #3158.

- [LV-U107](../../plans/vedtak.md#lv-u107): brevet sier forutsetningen, ikke laget (BL-3
  og BL-4).
- [LV-U108](../../plans/vedtak.md#lv-u108): tall bare der parten har oppgitt dem (BL-5 og
  BL-6).
- [LV-U109](../../plans/vedtak.md#lv-u109): varselet etter punkt 34.4 står uten følge, og
  begrunnelsen er valgfri (BL-13).
- [OV-U141](../../plans/vedtak.md#ov-u141): innsigelsen etter punkt 30.3.1, fra kravet om
  påløpt beløp er vedtatt (BL-13).
- [GR-U45](../../plans/vedtak.md#gr-u45): forbeholdet om ubesvart forhold står først
  (BL-10).
- Fast sum med et annet beløp enn tilbudet: budskapet i KA-U87 punkt 8 står. Blanketten
  sier «Fast sum godkjent med beløpet og forbeholdene som fremgår av svaret».
- Oppstillingen ellers (ruter, rader, tabell og fotnoter) er design etter
  [vedtaksskillen](../../../.claude/skills/vedtak/SKILL.md), «Ordlyden i visningen og
  brevene», og erstatter oppstillingen i brevform C (#2731) for brevtypene i omfanget.

## Uavklart

- **Profilen.** BL-9 har et nøytralt hode uten logo og avviker fra Oslo-brevmalen
  ([LV-U23](../../plans/vedtak.md#lv-u23), [LV-U27](../../plans/vedtak.md#lv-u27) og
  [LV-U28](../../plans/vedtak.md#lv-u28)). Oppdragsgiver holdt spørsmålet utenfor
  vedtaksrunden 20.12.
- **Kravet om påløpt beløp.** Raden i `#regningsarbeid` B gjelder først når #1434 er avgjort.
- **Punkt 34.1.3 tredje ledd.** Blanketten sier ikke hvilke utgifter som er «påløpt».
  Byggherren begrunner grensen selv.
- **Sidebrudd i PDF-en.** En innsigelse, følgen og begrunnelsen må holdes sammen.
- **Smal skjerm.** Prototypen er tegnet for A4-bredde og er ikke prøvd på 390 px.

## Ikke tegnet

Påberopelsen og svaret på forholdet alene, et rent varsel uten krav, en ny versjon av et
krav, det samlede brevet fra totalentreprenøren, og tre eller flere nivåer av innsigelser.
