# Brevblanketten – reglene for formen

Krav, varsler og svar mellom partene som blankett i stedet for løpende tekst.
Prototypen er [`brevblankett.html`](brevblankett.html), versjon 2. Åpne den lokalt fra
grenen. «Vis sporbarhet» viser reglene under på elementene.

Formen er valgt av oppdragsgiver i utforskingen 20.12 og er fasit for utformingen.
**Ingenting er vedtatt i vedtaksregisteret, og ingenting er bygget.** Ordlyden i prototypen
er prototypetekst. Vedtakene formen avviker fra, står under «Avvik fra gjeldende vedtak».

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
| BL-3 | **Et subsidiært standpunkt står som en «Hvis …»-rad** som sier vilkåret rett ut, for eksempel «Hvis varselet kom i tide», under innsigelsen den hører til. «Subsidiært*» med fotnote brukes bare når flere innsigelser ligger bak. |
| BL-4 | **En innsigelse som rammer hele kravet, har en egen seksjon** før tallene. Én rute sier at resten bare gjelder dersom innsigelsene ikke fører frem. Hver post har da bare sine egne innsigelser. |
| BL-5 | **Talltabellen har «Krevd» og én kolonne for svaret.** Den får en kolonne til når avsenderen har oppgitt et andre tall for flere rader, som i fristen. Gjelder det andre tallet én rad, står det i en fotnote. Tabellen går ut når den bare har én rad. |
| BL-6 | **Ingen beløp der følgen er at kravet er tapt.** Et beløp eller et antall dager står bare der avsenderen selv har oppgitt det. |
| BL-7 | **Følgen av en innsigelse står som en setning i feltet**, som avsenderens standpunkt. Tallet den gir, står til høyre på samme rad. Har raden ikke noe tall, går teksten helt ut. |
| BL-8 | **Partens egne ord står i egne felt med ledetekst**, skilt fra det løsningen setter inn. Forbehold er en egen seksjon sist. |
| BL-9 | **Blanketten har en nøytral profil**: svart, hvitt og grått, uten logo. Den bruker ikke Terminos profil. Kravet og svaret ser like ut fra begge parter. |
| BL-10 | **Ubesvart forhold står i en egen rute øverst** i svaret, før noe tall. |
| BL-11 | **Et samlet brev har ruten «Svaret i korte trekk» øverst** og så én seksjon per spor. Avslaget på forholdet er den felles forutsetningen for vederlaget og fristen. |
| BL-12 | **Ordlyden ligger tett på kontraktsteksten.** Ledetekstene og følgesetningene bruker ordene i NS 8407, og sier ikke mer enn bestemmelsen. |
| BL-13 | **Blanketten sier bare følgen når kontrakten fastsetter den.** Varselet etter punkt 34.4 står uten følgesetning, «Hvis …»-rad og beløp, og byggherrens begrunnelse er påkrevd. Oppgavene etter punkt 30.3.1 har følgen i tredje ledd, beløpet etter begrensningen og en «Hvis …»-rad. |

## Ordene som er lagt på kontraktsteksten

| Sted | I blanketten | Kontrakten |
| --- | --- | --- |
| Varselet etter punkt 34.1.2 | «Varslet for sent. … kravet på vederlagsjustering er tapt» | Punkt 34.1.2 annet ledd |
| Særskilt varsel | «tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet» | Punkt 34.1.3 tredje ledd |
| Tilbud | «Spesifisert tilbud», «Tilbudet er (ikke) akseptert» | Punkt 34.2.1 og 34.2.2 |
| Enhetspriser | «kontraktens enhetspriser er anvendelige» | Punkt 34.3.1 |
| Regningsarbeid | «det ikke foreligger anvendelige enhetspriser», «Ikke gitt før arbeidet ble igangsatt» | Punkt 34.4 |
| Fristen | «Årsakssammenheng», «fremdriften er hindret som følge av forholdet» | Punkt 33.1 |
| Kravet om antall dager | «Fremsatt for sent … ikke anga og begrunnet antallet dager uten ugrunnet opphold» | Punkt 33.6.1 |

## Omfanget

Oppdragsgiver 20.12: blankettformen gjelder krav, varsler og svar i alle tre spor, også
samlet brev etter #3155. Innlegg og annen fri korrespondanse står som vanlige brev.
Endringsordren og forseringen vurderes for seg.

## Avvik fra gjeldende vedtak

Formen kan ikke bygges før disse er ført på nytt etter
[vedtaksskillen](../../../.claude/skills/vedtak/SKILL.md). Listen er kartlagt i
utforskingen og er ikke uttømmende.

- [LV-U97](../../plans/vedtak.md#lv-u97) og valget 4A i #2738: tabellen står også med én
  rad, og har én kolonne per lag. BL-5 tar tabellen ut ved én rad og bruker fotnote for ett
  tall.
- [LV-U98](../../plans/vedtak.md#lv-u98) punkt 4: brevet sier i en setning hvilke
  standpunkter som er subsidiære. BL-3 og BL-4 bruker «Hvis …»-rader og én felles
  forutsetning.
- [LV-U99](../../plans/vedtak.md#lv-u99): følgen av et manglende varsel etter punkt 34.4
  «som en analogi». BL-13 har ingen følgesetning. Oppdragsgiver 20.12, ordrett: «Jeg er
  for øvrig enig med deg slik du har tegnet ruten for regningsarbeid.»
- [VS-U28](../../plans/vedtak.md#vs-u28): oppgavene etter punkt 30.3 går utenfor
  løsningen. BL-13 gir byggherren en innsigelse etter punkt 30.3.1.
- Setningen for fast sum som ble beholdt 11.12 i #2741. Blanketten sier «Tilbudet er ikke
  akseptert. Byggherren godkjenner fast sum med beløpet nedenfor».
- Brevhodet etter Oslo-brevmalen ([LV-U23](../../plans/vedtak.md#lv-u23),
  [LV-U27](../../plans/vedtak.md#lv-u27) og [LV-U28](../../plans/vedtak.md#lv-u28)).
  BL-9 har et nøytralt hode uten logo.
- Brevform C for øvrig (#2731, #2737–#2739 og #2857), som blanketten erstatter for
  brevtypene i omfanget.

## Uavklart

- **Oppgavene etter punkt 30.3.1.** Raden i `#regningsarbeid` B forutsetter at
  totalentreprenøren kan kreve det påløpte beløpet i løsningen (#1434).
- **Punkt 34.1.3 tredje ledd.** Blanketten sier ikke hvilke utgifter som er «påløpt».
  Byggherren begrunner grensen selv.
- **Sidebrudd i PDF-en.** En innsigelse, følgen og begrunnelsen må holdes sammen.
- **Smal skjerm.** Prototypen er tegnet for A4-bredde og er ikke prøvd på 390 px.

## Ikke tegnet

Påberopelsen og svaret på forholdet alene, et rent varsel uten krav, en ny versjon av et
krav, det samlede brevet fra totalentreprenøren, og tre eller flere nivåer av innsigelser.
