# Brevblanketten – reglene for formen

Krav, varsler og svar mellom partene som blankett i stedet for løpende tekst.
Prototypen er [`brevblankett.html`](brevblankett.html), versjon 7. Åpne den lokalt fra
grenen slik at nettleseren finner skriftfilene i `src/lib/skrift`.
«Vis sporbarhet» viser reglene på elementene. «Vis stillinger» legger til
eksempelstillinger under navnene. Utgangspunktet er bare navn.
Ved A4-utskrift begynner hvert brev på en ny side. Hver side viser dokumentkoden
og «Side x av y» for det enkelte brevet. Tilstand 6 viser bare utsnitt uten brevnummer
og sidetall. Bruk JavaScript for automatisk nummerering og oppdeling i sider.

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
| BL-9 | **Begge parter bruker IBM Plex Sans** i svart, hvitt og grått uten logo. Dokumentene bruker samme oppsett for krav og svar. Avsenderen fremgår av «Fra» og underskriften. |
| BL-10 | **Forbeholdet om ubesvart forhold står i en egen rute først** i svaret, før standpunktene og tallene ([GR-U45](../../plans/vedtak.md#gr-u45)). Det sier at standpunktene gjelder under forutsetning av at forholdet gir grunnlag for kravet, og sier ikke at byggherren ikke har svart ([GR-U43](../../plans/vedtak.md#gr-u43)). |
| BL-11 | **Et samlet brev har ruten «Sammendrag» øverst** og så én seksjon per spor. Avslaget på forholdet er den felles forutsetningen for vederlaget og fristen. |
| BL-12 | **Ordlyden ligger tett på kontraktsteksten.** Ledetekstene og følgesetningene bruker ordene i NS 8407, og sier ikke mer enn bestemmelsen. |
| BL-13 | **Blanketten sier bare følgen når kontrakten fastsetter den.** Varselet etter punkt 34.4 står uten følgesetning, «Hvis …»-rad og beløp, og byggherren sier selv i begrunnelsen hva byggherren gjør gjeldende ([LV-U109](../../plans/vedtak.md#lv-u109)). Oppgavene etter punkt 30.3.1 har følgen i tredje ledd, beløpet etter begrensningen og en «Hvis …»-rad ([OV-U141](../../plans/vedtak.md#ov-u141)). |
| BL-14 | **Prosjektnavn og kontrakt står over tittelen.** «Sak» viser kode og emne. «Brev» viser brevets dokumentkode. Dato, «Fra» og «Til» står i samme rute. «Svarer på» viser hvilke brev svaret gjelder, med dokumentkode og dato. |
| BL-15 | **Underskriften viser hvem som står bak brevet.** Byggherrens svar viser «Utarbeidet av» og «Godkjent av» under organisasjonsnavnet. Godkjenneren står som avsender. «Dokumentet er elektronisk godkjent» vises bare ved slik godkjenning. Totalentreprenøren kan ha én eller flere underskrivere. Stilling vises bare når den er oppgitt. |
| BL-16 | **Vedlegg og kopi følger underskriften** når de finnes. Bunnteksten viser avsenderens organisasjon og postadresse, «Arkivsak» for byggherrens saksnummer i Websak og brevets dokumentkode. Sendetidspunktet hører til i løsningen utenfor arket. |
| BL-17 | **Delene nummereres fortløpende i hvert brev.** Hvert nummer får fast plass foran overskriften. Interne henvisninger bruker «del» og henter nummeret fra overskriften, også i «Sammendrag». «Punkt» viser til kontrakten. Sammendrag, underskrift, vedlegg og kopi har ingen delnumre. |
| BL-18 | **Overskriften navngir emnet.** Begge parter bruker «Forholdet», «Vederlagsjustering» og «Fristforlengelse». Bruk «Varsler» ved flere varsler, «Varsel om fristforlengelse» ved et slikt enkeltvarsel og «Vilkår for fristforlengelse» om vilkårene. «Innsigelser mot hele kravet» skilles fra «De enkelte kravpostene». Forutsetningene for svaret står fortsatt før tallene. |
| BL-19 | **Det fremgår hvem som gjør hva og når.** Tidligere svar og varsler står i fortid med brevnummer og dato. Parten fremsetter nye krav, varsler og svar i nåtid. Innsigelser og omstridte følger uttrykker partens standpunkt. Tabellene kan bruke korte svar når det er tydelig hvem som svarer. |

## Erklæringer i versjon 7

- I eksempel 1 bekreftet byggherren tidligere at pålegget innebar en endring.
  Nå aksepterer byggherren tilbudet. Det er to forskjellige handlinger.
- I eksempel 2 og 4 gjelder svaret bare dersom forholdet gir grunnlag for kravet.
  I eksempel 4 skilles det tidligere varselet etter punkt 33.4 fra kravet om antall dager
  etter punkt 33.6.1.
- I eksempel 3 og 5 bestrider byggherren å ha risikoen for forholdet. I eksempel 5
  nevner tittelen begge kravene som besvares. Sammendraget og delene viser når
  de subsidiære standpunktene gjelder.
- I eksempel 6 A gjelder innsigelsen tidspunktet for varselet. I 6 B gjelder den
  hvor ofte oppgavene ble levert. Bare den siste ruten oppgir en kontraktsfestet følge.

## Ordene som er lagt på kontraktsteksten

| Sted | I blanketten | Kontrakten |
| --- | --- | --- |
| Varselet etter punkt 34.1.2 | «Byggherren gjør gjeldende at varselet kom for sent …» | Punkt 34.1.2 annet ledd |
| Særskilt varsel | «tapt retten til å påberope seg de påløpte utgiftene som grunnlag for kravet» | Punkt 34.1.3 tredje ledd |
| Tilbud | «Spesifisert tilbud». «Byggherren har ikke akseptert tilbudet» står bare når byggherren ikke tar stilling til beløpet (OV-U115 punkt 24) | Punkt 34.2.1 og 34.2.2 |
| Enhetspriser | «kontraktens enhetspriser er anvendelige» | Punkt 34.3.1 |
| Regningsarbeid | «det ikke foreligger anvendelige enhetspriser», «totalentreprenøren ikke varslet før arbeidet ble igangsatt» | Punkt 34.4 |
| Fristen | «Årsakssammenheng», «forholdet har hindret fremdriften» | Punkt 33.1 |
| Kravet om antall dager | «Byggherren gjør gjeldende at kravet om antall dager kom for sent.» | Punkt 33.6.1 |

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
  sier «Byggherren godkjenner fast sum med beløpet og forbeholdene som fremgår av svaret».
- Oppstillingen ellers (ruter, rader, tabell og fotnoter) er design etter
  [vedtaksskillen](../../../.claude/skills/vedtak/SKILL.md), «Ordlyden i visningen og
  brevene», og erstatter oppstillingen i brevform C (#2731) for brevtypene i omfanget.

## Typografi og utskrift i versjon 7

Overskrifter og standpunkter står i IBM Plex Sans SemiBold (600), ledetekster og
tallkolonner i Medium (500) og brødtekst i Regular (400). Skriftfilene følger
[IBMs utgave](https://github.com/IBM/plex/tree/master/packages/plex-sans/fonts/complete/woff2)
og [lisensen i prosjektet](../../../src/lib/skrift/IBMPlexSans-OFL.txt).
En strek skiller underskriften fra innholdet. Navnet på organisasjonen står på hvit bunn.

Prototypen fordeler rutene på A4-sider ved utskrift. Tabellen og fotnoten holdes
sammen, og underskriften følger siste rute. En enkelt rute som er høyere enn
en hel side, er ikke dekket av eksemplene.

## Hode og underskrift i versjon 7

Prototypen viser forslaget i #3156. [LV-U88](../../plans/vedtak.md#samlevedtak-brevhodet)
ligger til grunn for opplysningene i hodet. På blanketten brukes «Brev» og «Svarer på»
i stedet for «Vår ref.» og «Deres ref.». Arkivsaken står i bunnteksten.
Felles skrift og fravær av logo gjelder blankettene. Ordinære brev beholder sin profil.
Avvikene fra [LV-U26](../../plans/vedtak.md#lv-u26), LV-U88 og
[LV-U102](../../plans/vedtak.md#lv-u102) må følges opp i vedtaksregisteret før bygging.

Byggherrens to navn følger [GFK-U34](../../plans/vedtak.md#samlevedtak-godkjenningskjeden-2).
Brukeren kan selv oppgi stillingen. Manglende stilling hindrer ikke sending
([LV-U65](../../plans/vedtak.md#lv-u65)). Navn og eventuell stilling lagres med
brevet ved sending. Prototypen viser resultatet med oppdiktede data.

## Uavklart

- **Kravet om påløpt beløp.** Raden i `#regningsarbeid` B gjelder først når #1434 er avgjort.
- **Punkt 34.1.3 tredje ledd.** Blanketten sier ikke hvilke utgifter som er «påløpt».
  Byggherren begrunner grensen selv.
- **Sidebrudd i appens PDF.** En innsigelse, følgen og begrunnelsen må holdes sammen.

## Ikke tegnet

Påberopelsen og svaret på forholdet alene, et rent varsel uten krav, en ny versjon av et
krav, det samlede brevet fra totalentreprenøren, og tre eller flere nivåer av innsigelser.
