# Endringsordreblanketten – reglene for formen

Byggherrens endringsordre i en EO-sak. Prototypen er
[`endringsordreblankett.html`](endringsordreblankett.html), versjon 2. Den er et utkast og er
ikke godkjent i sin helhet. Spørsmålene er besvart («Avklart 22.12.2026»), og det nye i versjon 2
står under [«Endringer»](#endringer). Formen på brevet med endringsordren er avgrenset hit fra
[#3156](https://github.com/khjohns/endringsmeldinger/issues/3156) (svar 7 A i
[#3172](https://github.com/khjohns/endringsmeldinger/issues/3172)).

Blanketten bygger på [brevblanketten](brevblankett.md). BL-2, BL-8, BL-9 og BL-12 til BL-20
gjelder også her. Reglene under (EB) sier hva som er eget for endringsordren. Prototypen
gjelder brevet. Skjemaet, godkjenningen og registreringen av en endringsordre sendt utenfor
løsningen står i [BF-06](../../domenetabell/brukerforlop/BF-06.md).

**Hvem den er for.** Totalentreprenøren skal se hva som skal gjøres, hva det gir og hvilke krav
som er besvart. Etter kontraktsgrunnlaget Del II, «Godkjente endrings- og tilleggsarbeider»,
skal den signerte endringsordren også ligge ved fakturaen, og hver endringsordre faktureres for
seg. Brevet må derfor kunne leses uten saken. Hver post er én linje fakturaen kan kontrolleres
mot.

## Tilstandene

| Anker | Hva den viser |
| --- | --- |
| [`#uten-sak`](endringsordreblankett.html#uten-sak) | Ingen KOE-sak, fast sum og et fradrag |
| [`#en-sak`](endringsordreblankett.html#en-sak) | Én sak med én post. Fortsetter eksempel 1 i brevblanketten |
| [`#flere-saker`](endringsordreblankett.html#flere-saker) | Tre saker, alle oppgjørsformene unntatt justerte enhetspriser, samlede poster, et avslag og en post som gjengir en enighet |
| [`#ikke-endring`](endringsordreblankett.html#ikke-endring) | Bare forhold som ikke er en endring: én sak med poster og én uten |
| [`#erstatter`](endringsordreblankett.html#erstatter) | Poster og et avslag som erstatter bestridte utsagn i EO-14. Fradraget er bestridt i en egen KOE |
| [`#uten-oppgjoer`](endringsordreblankett.html#uten-oppgjoer) | Bare pålegget: totalentreprenøren har påberopt forholdet, men ikke sendt krav |
| [`#endring-og-svikt`](endringsordreblankett.html#endring-og-svikt) | En sak som er en endring, og en sak som ikke er det, i samme endringsordre |
| [`#lang`](endringsordreblankett.html#lang) | 18 poster, så vederlagstabellen går over flere sider |
| [`#utsnitt`](endringsordreblankett.html#utsnitt) | A fradrag uten beløp, B 0 kr og 0 dager ved siden av et avslag, C to poster som erstatter én, D særskilt vederlagsjustering, E en post og et avslag som erstatter én post, F et avslag som erstatter en post, G en erstatning uten tillegg |

«Vis smal form» i verktøylinja viser brevene i bredden de har ved siden av brevtråden på en skjerm
på 1440 px.

## Reglene

| ID | Regel | Grunnlag |
| --- | --- | --- |
| EB-1 | **Pålegget først, så sakene, vederlaget og fristen.** Brevet har ikke noe sammendrag. Postene står én gang. | EO-U49 punkt 17 og 20, LV-U108 |
| EB-2 | **Pålegget og beskrivelsen leses som én setning** i én rute. Endringsordren har én beskrivelse, også for flere saker, og den viser ikke til totalentreprenørens krav. Omfatter endringsordren også en sak som ikke er en endring, gjelder EB-14. | EO-U49 punkt 17 og 20 |
| EB-3 | **Konsekvensene hører til endringen** og står i samme rute. Er spørsmålet ikke besvart, står de ikke. | BF-06 |
| EB-4 | **«Omfatter» i hodet viser sakene og står der brevblanketten har «Svarer på» (BL-14).** Uten KOE-sak står feltet ikke. Kodene til kravene står i delen om sakene. | EO-U49 punkt 5 og 20, LV-U88 punkt 9 |
| EB-5 | **Hver sak har én blokk** med påberopelsen, kravet og én opplysning om forholdet: byggherrens tidligere svar med kilde, at byggherren er enig nå, eller den faste teksten i EB-14. «Krav i» viser hvert brev med et gjeldende krav. Er det flere, står det over hvert brev hva det gjelder. Er det ikke sendt krav, står «Ikke sendt», og brevet sier ikke mer om det. Er alle kravene i saken trukket, står «Trukket». | EO-U49 punkt 19, BL-20, svar 2 A 22.12 |
| EB-6 | **Hver post har én blokk.** Nummeret, det posten gjelder, kravposten den svarer på, oppgjørsformen med punktet og beløpet står i samme rad. Overslag, begrunnelse og beløpene etter EB-15 står rett under. En post om den særskilte vederlagsjusteringen har hjemmelen under navnet. Posten gjentas ikke i en egen rute. | EO-U49 punkt 23 |
| EB-7 | **«Krevd» står ikke.** Endringsordren gir et tilbud, og en post kan svare på flere krav med ulik oppgjørsform. | U-33 i BF-06, KA-U91 |
| EB-8 | **Uten beløp står oppgjøret i beløpskolonnen:** «Etter enhetspriser» eller «Etter regning». Et overslag står under posten som en opplysning. Anslaget for fullmakten står aldri i brevet. | EO-U49 punkt 24, GFK-U35 |
| EB-9 | **Summen gjelder postene med beløp**, og brevet navngir postene som ikke er med. Den står bare når minst to poster har beløp. Den står ikke når en post erstatter en annen, fordi samlet beløp og tillegg da gir hver sin sum. | EO-U64, EO-U59 |
| EB-10 | **Leseren ser om en post er et tilbud eller gjengir en enighet.** Er alle postene i delen tilbud, sier én setning det under tabellen. Gjengir minst én post en enighet, står det under navnet på hver post i delen: «Byggherrens tilbud» eller «Gjengir enigheten i …». Setningen under tabellen utgår da. Bare en post om fristen kan gjengi en enighet. | EO-U49 punkt 21, EO-U52 |
| EB-11 | **Hvert krav har en post eller et avslag.** Avslagene står i en egen rute uten eget beløp. Har delen ingen poster, står de rett under overskriften. En post på 0 kr eller 0 dager står i tabellen med tallet. | EO-U46, EO-U48, EO-U49 punkt 69 og 70 |
| EB-12 | **Et fradrag har eget nummer og sier at det er et fradrag.** Beløpet har minustegn. Uten beløp står «Fradrag etter enhetspriser». | GFK-U37, GFK-U38 |
| EB-13 | **Hver forlengelse navngir fristen.** Dagene i flere poster legges ikke sammen, og brevet sier det. | EO-U49 punkt 26 |
| EB-14 | **Et forhold som ikke er en endring, har den faste teksten.** Den nevner bare det saken har poster for. Delen heter da «Beskrivelse». Gjelder ingen av sakene en endring, står pålegget bare når byggherren har svart ja på at endringsordren også pålegger en endring. Et fradrag for arbeid som går ut, krever et ja. Står pålegget sammen med et slikt forhold, sier det «endringen som er beskrevet her», så følgene av forholdet ikke leses som pålagt. | EO-U22, EO-U47, svarene 22.12 |
| EB-15 | **Tillegget kan avstemmes i brevet.** En post som erstatter en annen, viser samlet beløp, det tidligere beløpet med posten og endringsordren det står i, og tillegget. Erstatter en post flere utsagn, står hvert av dem med beløpet sitt på en egen linje. Erstatter flere poster eller avslag samme utsagn, står beløpene på egne linjer nederst i tabellen. Erstatter bare avslag en post, står de i ruten med avslaget. Et avslag har ikke noe eget beløp og teller som 0 kr. Kan tillegget ikke regnes, står bare det posten erstatter, uten det tidligere beløpet. Det samme gjelder en post om fristen. Et fradrag som står, sier at det ikke er et nytt fradrag. | EO-U49 punkt 39 og 40, EO-U57, EO-U58, EO-U61, EO-U63 |
| EB-16 | **Alltid to underskrifter hos byggherren, og ikke noe felt for totalentreprenøren.** Totalentreprenøren godtar ikke en endringsordre, og et tomt felt ville sett ut som en mangel. | EO-U49 punkt 3, EO-U40 |
| EB-17 | **PNS og begrunnelse står ved posten** når de er oppgitt. | Oppdragsgiver 22.12, #3145 |
| EB-18 | **En tabell som er høyere enn en side, deles mellom postene.** Kolonnenavnene gjentas. En post står samlet med henvisningene, begrunnelsen og beløpene sine. Summen og linjene under tabellen står på samme side som siste post. Tabellen med sakene deles på samme måte. | [`blankettpdf.ts`](../../../server/blankettpdf.ts) |
| EB-19 | **I smal form står oppgjørsformen og fristen under navnet på posten**, så kolonnene for navnet og beløpet får plassen. Rekkefølgen og innholdet er det samme. Grensen er 560 px, som i de andre blankettene. | [`Blankettdel.svelte`](../../../src/lib/components/varden/Blankettdel.svelte) |

Postens navn er kravpostens betegnelse når posten svarer på én kravpost. Svarer den på flere,
skriver byggherren hva posten gjelder, og hver kravpost står under med betegnelsen sin. En post
om fristen har tittelen til saken.

## Vedtakene

Slått opp 22.12.2026 med `vedtaksregister.py --gjeldende`.
[EO-U49](../../plans/vedtak.md#eo-u49) er samlevedtaket som gjelder. EO-U34, EO-U38 og EO-U39
er opphevet av det. EO-U50 til EO-U52, EO-U56 til EO-U61, EO-U63 og EO-U64 er føyd til siden.
EO-U65 til EO-U70 gjelder kravet mot et fradrag og den særskilte vederlagsjusteringen. De endrer
ikke formen på brevet.

**[Skissen v12](endringsordre-v12.html) er foreldet for brevet.** Der kan et krav stå med
«Ingen post». Etter EO-U48 stopper sendingen til hvert krav har en post eller er avslått.
Skissen har heller ikke avslag, tillegg eller den faste teksten for forhold som ikke er en
endring.

## Ordene som skiller seg fra kjernen

Kjernens tekst står i `ENDRINGSORDRENS_ORD` i
[`ordlyd.ts`](../../../kjerne/frosset/ordlyd.ts).

| I kjernen | I blanketten | Hvorfor |
| --- | --- | --- |
| Byggherren pålegger totalentreprenøren endringen som er beskrevet her, etter NS 8407 punkt 31.3. | Byggherren pålegger totalentreprenøren følgende endring (NS 8407 punkt 31.3): | Setningen fører rett inn i beskrivelsen. Omfatter endringsordren også en sak som ikke er en endring, står kjernens ord med punktet i parentes (EB-14). |
| I sak KOE-38 («Fjell i byggegropen, fløy C») påberoper totalentreprenøren uforutsette forhold ved grunnen. | Totalentreprenøren påberoper uforutsette forhold ved grunnen (punkt 23.1). | Teksten står i raden til saken. Punktet står med, som i de andre blankettene. |
| Endringen har konsekvenser for SHA og annet. | Endringen har konsekvenser for SHA. Den har også andre konsekvenser. | «Konsekvenser for annet» sier ikke noe. |
| Postene er byggherrens tilbud, unntatt en post som gjengir en enighet. | «Byggherrens tilbud» eller «Gjengir enigheten i …» under navnet på hver post. | Leseren slipper å lete etter unntaket. |
| Posten erstatter V1 i endringsordre EO-14, som totalentreprenøren bestrider i sak KOE-41. Tillegget mot det posten erstatter, er 70 000 kr. | Erstatter V1 i endringsordre EO-14, tidligere beløp: 650 000 kr. Tillegg: 70 000 kr. | Delen om sakene sier hva KOE-41 bestrider. Med det tidligere beløpet kan leseren kontrollere tillegget. |
| et avslag i endringsordre EO-14 | avslaget på KOE-34 P3 i endringsordre EO-14 | En endringsordre kan ha flere avslag. |

## Avklart 22.12.2026

Oppdragsgivers svar på spørsmålene i versjon 1. Tre av dem føres i
vedtaksregisteret i [#3289](https://github.com/khjohns/endringsmeldinger/pull/3289).

| Spørsmål | Svar | Føres |
| --- | --- | --- |
| Skal endringsordren ha samme profil som de andre blankettene, uten logo og med IBM Plex Sans? | «Ja» | LV-U116 i [#3289](https://github.com/khjohns/endringsmeldinger/pull/3289), utvider [LV-U112](../../plans/vedtak.md#lv-u112) |
| Skal pålegget utgå når ingen av sakene gjelder en endring? Et eventuelt pålegg sendes da i en egen endringsordre. | «Enig». Endret av svar 3 under: byggherren svarer i skjemaet om endringsordren også pålegger en endring | EO-U71 i [#3289](https://github.com/khjohns/endringsmeldinger/pull/3289), presiserer punkt 17, 19 og 20 i [EO-U49](../../plans/vedtak.md#eo-u49) |
| Skal PNS og begrunnelse stå ved posten, begge valgfrie, også begrunnelsen for et avslag? | «ja» | [#3145](https://github.com/khjohns/endringsmeldinger/issues/3145) |
| Kan kodene til kravene stå ved hver sak i stedet for i hodet? | «ja» | LV-U117 i [#3289](https://github.com/khjohns/endringsmeldinger/pull/3289), snevrer inn punkt 9 i [LV-U88](../../plans/vedtak.md#lv-u88) |

### Spørsmålene etter gjennomgangen av versjon 1

Stilt og besvart 22.12.2026 i gjennomgangen av versjon 1. Oppdragsgiver svarte «A, A. Lag
versjon 2, og se over en siste gang før vi fører vedtak». Spørsmålene og alternativene ordrett:

1. «Hvordan skal pålegget stå når endringsordren gjelder både en endring og svikt?»
   - **Valgt, A:** «Byggherren pålegger totalentreprenøren endringen som er beskrevet her.» Teksten
     ved saken om svikt sier fortsatt at den ikke er en endring. Dette følger vedtaket om én
     beskrivelse.
   - Forkastet, B: «To felt, ett for pålegget og ett for følgene av svikten. Det er tydeligere, men
     endrer punkt 20 i EO-U49.»
2. «Hva skal brevet si når totalentreprenøren ikke har sendt noe krav?» Bakgrunnen var: «Saken
   lukkes av endringsordren, så et senere krav må sendes i en ny KOE.»
   - **Valgt, A:** «Bare «Ikke sendt» under «Krav i». Løsningen forklarer resten når
     totalentreprenøren åpner saken.»
   - Forkastet, B: «I tillegg en setning om at krav sendes i en ny KOE. Den hjelper den som bare
     leser brevet, men kan leses som at byggherren tar stilling til senere krav.»

3. Hva skal gjelde når alle sakene gjelder svikt, og byggherren også vil pålegge en endring? Stilt
   fordi det første svaret snevret inn [EO-U22](../../plans/vedtak.md#eo-u22) og lot et fradrag for
   arbeid som går ut, stå uten pålegg.
   - Ikke valgt, A: Pålegget sendes i en egen endringsordre.
   - **Valgt, B:** Skjemaet spør om endringsordren også pålegger en endring, bare når alle sakene
     gjelder svikt eller andre forhold som ikke er en endring. Ingenting er valgt på forhånd. Er
     svaret nei, står ikke noe pålegg, som i eksempel 4. Er svaret ja, står pålegget som i
     eksempel 7. Har endringsordren et fradrag for arbeid som går ut, må svaret være ja.

Svar 1 følger av EO-U22 og punkt 20 i EO-U49. Svar 2 er design og står i EB-5. Svar 3 er
EO-U71.

### Flere poster om samme frist

F1 gir 12 dager og F2 gir 3 dager til ferdigstillelse i eksempel 3. Kjernen godtar det
([`poster.ts`](../../../kjerne/kommandoer/poster.ts), kjørt 22.12.2026). Den avviser
samme frist to ganger i én post og samme krav i to poster, men ikke samme frist i to poster.
Flere KOE-saker kan ha hvert sitt krav om ferdigstillelsen. En post som gjengir en enighet, kan
bare gjelde én sak (EO-U52), så den må stå for seg.

Oppdragsgiver valgte A 22.12: Flere poster kan gjelde samme frist, og brevet sier at dagene
ikke er lagt sammen og viser til punkt 33.5 (EB-13). Forkastet: at en frist bare kan stå i én
post i endringsordren. Svaret følger punkt 26 i EO-U49, og setningen i brevet er design.

## Før bygging

- Kjernen må få byggherrens tidligere svar på forholdet for hver sak (EB-5), og nummeret på
  kravposten i stedet for bare betegnelsen (EB-6). Ordlyden for tidligere svar finnes i
  [`ordlyd.ts` for forholdet](../../../kjerne/spor/forhold/ordlyd.ts).
- Kjernen må få brevene med de gjeldende kravene i hver sak og hva hvert av dem gjelder (EB-5).
  `OmfattetSak` i [`brevtekst.ts`](../../../kjerne/frosset/brevtekst.ts) har bare brevet med
  påberopelsen.
- `ErstattetUtsagn` samme sted har tillegget, men ikke det tidligere beløpet (EB-15).
- Kjernen skriver alltid pålegget, også når ingen av sakene gjelder en endring, og godtar et fradrag
  uten pålegg da. Den må få byggherrens svar på om endringsordren også pålegger en endring (EB-14,
  [#3288](https://github.com/khjohns/endringsmeldinger/issues/3288)).
- Posten i kjernen har ikke felt for PNS og begrunnelse, og avslaget har ikke felt for begrunnelse
  (EB-17, [#3145](https://github.com/khjohns/endringsmeldinger/issues/3145)).
- Kjernen avviser en sak med krav om rigg og drift i forlenget byggetid (`kraveneISaken` i
  [`poster.ts`](../../../kjerne/kommandoer/poster.ts)). Formen på en slik post er ikke tegnet.
- `utstedelse` i [`endringsordre.ts`](../../../kjerne/kommandoer/endringsordre.ts) sender ingen
  koder til brevene endringsordren svarer på. Kodene skal stå ved hver sak (EB-4).
- Oppbygningen fryses sammen med teksten, som i brevblanketten
  ([hva som fryses](brevblankett.md#hva-som-fryses-ved-sending)). Et beløp må ikke kunne bytte
  post uten at brevkontrollen oppdager det.
- Overskriften på et avslag har kravet det gjelder, fordi ruten kan havne først på en side.
- Ikke vist: en sak uten kode, en endringsordre etter at byggherren har frafalt pålegget
  (punkt 32.3 første ledd c), en post om fristen som erstatter en annen, en post som erstatter flere
  utsagn, en sak der kravene er trukket, og en begrunnelse som er høyere enn en side. PDF-en i løsningen deler en slik tekst mellom linjene.

## Kontroll

Versjon 2, prøvd 22.12.2026:

- **Kjernen.** Eksempel 5 og utsnitt F er kjørt gjennom kjernen med de samme utsagnene og beløpene i
  erstatningen. Kjernen ga tilleggene i eksempel 5 og et tillegg lik det tidligere beløpet med
  minustegn for avslaget. KOE-41 i versjon 1 ble avvist med `FRADRAG_MED_ANDRE_UTSAGN`. Kjernen
  godtar også en sak uten krav (eksempel 6) og en endring og svikt sammen (eksempel 7).
- **Skjermen.** Ingen vannrett rulling på ni bredder fra 360 til 1920 px, og ingen celle der teksten
  går utenfor. axe (WCAG 2.1 A og AA) fant ingen brudd på 1440 px, i smal form og på 390 px. Kontrasten
  i noen få elementer kunne axe ikke avgjøre.
- **Utskriften.** 18 sider med og uten stillinger. I hvert brev står alle rutene og postene én gang
  og i samme rekkefølge som på skjermen, og ingen side er overfylt.

- **Vedtakene.** En uavhengig kontroll leste brevene og reglene mot vedtakene og kjernen. Den fant
  tolv avvik. Elleve er rettet, og forholdet til EO-U22 er avklart med svar 3.

Prototypen er ikke prøvd på brukere.

## Endringer

| Versjon | Hva |
| --- | --- |
| 1 | Fem hele brev og fire utsnitt, med EB-1 til EB-17. |
| 2 | Etter gjennomgangen 22.12.2026. Fradraget i eksempel 5 er bestridt i en egen KOE, fordi EO-U58 ikke lar det bestrides sammen med noe annet. Tilbudet og enigheten står ved posten (EB-10). Tillegget kan avstemmes (EB-15), også med avslag. Smal form (EB-19) og sideskift (EB-18). Nye eksempler: pålegg uten oppgjør, endring og svikt, og en lang endringsordre. Nye utsnitt E til G. «Krav i» viser flere brev. Datoene i eksempel 4 følger nummerrekken for sakene. |
