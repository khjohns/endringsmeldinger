# Endringsordreblanketten – reglene for formen

Byggherrens endringsordre i en EO-sak. Prototypen er
[`endringsordreblankett.html`](endringsordreblankett.html), versjon 3. Den er et utkast og er
ikke godkjent i sin helhet. Spørsmålene er besvart («Avklart 22.12.2026»), og det nye i versjon 3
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
| [`#erstatter`](endringsordreblankett.html#erstatter) | En post som erstatter en bestridt post i EO-14, og avslag som lar et tidligere avslag og et fradrag stå. Fradraget er bestridt i en egen KOE |
| [`#uten-oppgjoer`](endringsordreblankett.html#uten-oppgjoer) | Bare pålegget: totalentreprenøren har påberopt forholdet, men ikke sendt krav |
| [`#endring-og-svikt`](endringsordreblankett.html#endring-og-svikt) | En sak som er en endring, og en sak som ikke er det, i samme endringsordre |
| [`#lang`](endringsordreblankett.html#lang) | 18 poster, så vederlagstabellen går over flere sider |
| [`#utsnitt`](endringsordreblankett.html#utsnitt) | A fradrag uten beløp, B 0 kr og 0 dager ved siden av et avslag, C to poster som erstatter én, D særskilt vederlagsjustering, E avslag på en del av kravet, F avslag på hele kravet, G en post som settes til 0 kr, H en ny post etter et avslag, I flere dager enn før, J et mindre fradrag, K en forskjell som ikke kan regnes, L–N de tre måtene å gjøre opp et bestridt fradrag uten beløp på, O et avslag som lar et slikt fradrag stå |

«Vis smal form» i verktøylinja viser brevene i bredden de har ved siden av brevtråden på en skjerm
på 1440 px.

## Reglene

| ID | Regel | Grunnlag |
| --- | --- | --- |
| EB-1 | **Pålegget først, så sakene, vederlaget og fristen.** Brevet har ikke noe sammendrag. Postene står én gang. | EO-U49 punkt 17 og 20, LV-U108 |
| EB-2 | **Pålegget og beskrivelsen leses som én setning** i én rute. Endringsordren har én beskrivelse, også for flere saker, og den viser ikke til totalentreprenørens krav. Omfatter endringsordren også en sak som ikke er en endring, gjelder EB-14. | EO-U49 punkt 17 og 20 |
| EB-3 | **Konsekvensene hører til endringen** og står i samme rute. Er spørsmålet ikke besvart, står de ikke. | BF-06 |
| EB-4 | **«Omfatter» i hodet viser sakene og står der brevblanketten har «Svarer på» (BL-14).** Uten KOE-sak står feltet ikke. Kodene til kravene står i delen om sakene. | EO-U49 punkt 5 og 20, LV-U88 punkt 9 |
| EB-5 | **Hver sak har én blokk** med påberopelsen, kravet og én opplysning om forholdet: byggherrens tidligere svar med brevet det står i og at det står («Den står» når svaret var en endringsordre, ellers «Svaret står»), at byggherren er enig nå, eller den faste teksten i EB-14. «Krav i» viser hvert brev med et gjeldende krav. Er det flere, står det over hvert brev hva det gjelder. Er det ikke sendt krav, står «Ikke sendt», og brevet sier ikke mer om det. Er alle kravene i saken trukket, står «Trukket». | EO-U49 punkt 19, LV-U118, GR-U46, BL-20, svar 2 A 22.12 |
| EB-6 | **Hver post har én blokk.** Nummeret, det posten gjelder, kravposten den svarer på, oppgjørsformen med punktet og beløpet står i samme rad. Overslag, begrunnelse og beløpene etter EB-15 står rett under. En post om den særskilte vederlagsjusteringen har hjemmelen under navnet. Posten gjentas ikke i en egen rute. | EO-U49 punkt 23 |
| EB-7 | **«Krevd» står ikke.** Endringsordren gir et tilbud, og en post kan svare på flere krav med ulik oppgjørsform. | U-33 i BF-06, KA-U91 |
| EB-8 | **Uten beløp står oppgjøret i beløpskolonnen:** «Etter enhetspriser» eller «Etter regning». Et overslag står under posten som en opplysning. Anslaget for fullmakten står aldri i brevet. | EO-U49 punkt 24, GFK-U35 |
| EB-9 | **Summen gjelder postene med beløp**, og brevet navngir postene som ikke er med. Den står bare når minst to poster har beløp. Den står ikke når en post erstatter en annen, fordi samlet beløp og tillegg da gir hver sin sum. | EO-U64, EO-U59 |
| EB-10 | **Leseren ser om en post er et tilbud eller gjengir en enighet.** Er alle postene i delen tilbud, sier én setning det under tabellen. Gjengir minst én post en enighet, står det under navnet på hver post i delen: «Byggherrens tilbud» eller «Gjengir enigheten i …». Setningen under tabellen utgår da. Bare en post om fristen kan gjengi en enighet. | EO-U49 punkt 21, EO-U52 |
| EB-11 | **Hvert krav har en post eller et avslag.** Avslagene står i en egen rute uten eget beløp. Har delen ingen poster, står de rett under overskriften. Et avslag erstatter ikke noe i brevet. Det sier hva som står: posten, fradraget eller dagene i den tidligere endringsordren, med tallet eller oppgjørsformen til høyre. Gjelder kravet et tidligere avslag, sier det også at avslaget står. Sto det ikke noe etter det tidligere avslaget, nevnes bare avslaget. En post på 0 kr eller 0 dager er ikke et avslag. Den står i tabellen med tallet, og EB-15 gjelder. | EO-U46, EO-U48, EO-U49 punkt 69 og 70, EO-U73 ledd 1, EO-U75 |
| EB-12 | **Et fradrag har eget nummer og sier at det er et fradrag.** Beløpet har minustegn. Uten beløp står «Fradrag etter enhetspriser». | GFK-U37, GFK-U38 |
| EB-13 | **Hver forlengelse navngir fristen.** Dagene i flere poster legges ikke sammen, og brevet sier det. | EO-U49 punkt 26 |
| EB-14 | **Et forhold som ikke er en endring, har den faste teksten.** Den nevner bare det saken har poster for. Delen heter da «Beskrivelse». Gjelder ingen av sakene en endring, står pålegget bare når byggherren har svart ja på at endringsordren også pålegger en endring. Et fradrag for arbeid som går ut, krever et ja. Står pålegget sammen med et slikt forhold, sier det «endringen som er beskrevet her», så følgene av forholdet ikke leses som pålagt. | EO-U22, EO-U47, EO-U71 |
| EB-15 | **Brevet viser hva posten blir, og forskjellen fra før.** En post som erstatter en annen, viser samlet beløp, det tidligere beløpet med posten og endringsordren det står i, og forskjellen som «Mer enn før» eller «Mindre enn før», uten minustegn. For et fradrag står «Fradraget er mindre enn før» eller «Fradraget er større enn før». Erstattes et fradrag av en post på 0 kr eller mer, står «Mer enn før». Dager vises på samme måte, for hver frist. Erstatter en post flere utsagn, står hvert av dem på en egen linje. Et avslag har ikke beløp, og posten som sto etter avslaget, har det tidligere beløpet. Erstatter flere poster samme utsagn, står beløpene og forskjellen på egne linjer nederst i tabellen. Avslår byggherren en del av kravet mot en post, sier avslaget at den nye posten erstatter hele posten. Kan forskjellen ikke regnes, står bare det posten erstatter. | EO-U73 ledd 1 og 2, EO-U49 punkt 39 og 40, EO-U57, EO-U61, EO-U63 |
| EB-16 | **Alltid to underskrifter hos byggherren, og ikke noe felt for totalentreprenøren.** Totalentreprenøren godtar ikke en endringsordre, og et tomt felt ville sett ut som en mangel. | EO-U49 punkt 3, EO-U40 |
| EB-17 | **PNS og begrunnelse står ved posten** når de er oppgitt. Har byggherren begrunnet standpunktet i et tidligere brev, kan begrunnelsen vise til det og bare si det som er nytt. | Oppdragsgiver 22.12, #3145, LV-U118 |
| EB-18 | **En tabell som er høyere enn en side, deles mellom postene.** Kolonnenavnene gjentas. En post står samlet med henvisningene, begrunnelsen og beløpene sine. Summen og linjene under tabellen står på samme side som siste post. Tabellen med sakene deles på samme måte. | [`blankettpdf.ts`](../../../server/blankettpdf.ts) |
| EB-19 | **I smal form står oppgjørsformen og fristen under navnet på posten**, så kolonnene for navnet og beløpet får plassen. Rekkefølgen og innholdet er det samme. Grensen er 560 px, som i de andre blankettene. | [`Blankettdel.svelte`](../../../src/lib/components/varden/Blankettdel.svelte) |
| EB-20 | **Et bestridt fradrag uten beløp gjøres opp på én av tre måter:** et nytt fradrag uten beløp for arbeidet som fortsatt går ut, et fradrag med nettobeløpet, eller et nytt fradrag uten beløp og en egen post med beløpet totalentreprenøren får i tillegg. Er det ikke noe igjen å trekke fra, er posten på 0 kr eller mer og ikke et fradrag. Hver post sier at den erstatter hele fradraget. I den tredje svarer posten med beløpet på kravposten, og begge postene sier at de erstatter fradraget sammen. Byggherren kan i tillegg avslå, og da står fradraget (EB-11). | EO-U72, EO-U73 |

Postens navn er kravpostens betegnelse når posten svarer på én kravpost. Svarer den på flere,
skriver byggherren hva posten gjelder, og hver kravpost står under med betegnelsen sin. En post
om fristen har tittelen til saken.

## Vedtakene

Slått opp 22.12.2026 med `vedtaksregister.py --gjeldende`.
[EO-U49](../../plans/vedtak.md#eo-u49) er samlevedtaket som gjelder. EO-U34, EO-U38 og EO-U39
er opphevet av det. EO-U50 til EO-U52, EO-U56 til EO-U61, EO-U63 og EO-U64 er føyd til siden.
EO-U65 til EO-U70 gjelder kravet mot et fradrag og den særskilte vederlagsjusteringen. De endrer
ikke formen på brevet. [EO-U71](../../plans/vedtak.md#eo-u71) gjelder pålegget.
[EO-U72](../../plans/vedtak.md#eo-u72), [EO-U73](../../plans/vedtak.md#eo-u73),
[EO-U74](../../plans/vedtak.md#eo-u74) og [EO-U75](../../plans/vedtak.md#eo-u75) gjelder oppgjøret av
det som er bestridt. [LV-U118](../../plans/vedtak.md#lv-u118) gjelder standpunkter gitt i et
tidligere brev.

Tallene i eksemplene følger disse radene i
[regnetabellen](../../vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-22.md#regnetabellen).
Teksten i vedtaket gjelder ved motstrid.

| Sted | Rader |
| --- | --- |
| Eksempel 5 | RT-04 (godkjent delvis) for V1, RT-47 for KOE-41 P2 og RT-17 for fradraget, med andre beløp |
| Utsnitt C | Ingen rad. To poster mot én følger EO-U61 |
| Utsnitt E | RT-41, bare kravet om den første posten |
| Utsnitt F | RT-01 og RT-32 |
| Utsnitt G | RT-07 |
| Utsnitt H | RT-43 |
| Utsnitt I | RT-33 |
| Utsnitt J | RT-15 |
| Utsnitt K | Motsatt av RT-31: posten hadde beløp, og den nye gjøres opp etter regning |
| Utsnitt L til O | RT-23, RT-24, RT-26 og RT-28. 160 m² til 250 kr er 40 000 kr |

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
| Posten erstatter V1 i endringsordre EO-14, som totalentreprenøren bestrider i sak KOE-41. Tillegget mot det posten erstatter, er 70 000 kr. | Erstatter V1 i endringsordre EO-14, tidligere beløp: 650 000 kr. Mer enn før: 70 000 kr. | Delen om sakene sier hva KOE-41 bestrider. Med det tidligere beløpet kan leseren kontrollere forskjellen. «Tillegg −30 000 kr» er vanskelig å lese når posten blir mindre, og ordene følger EO-U73. |
| Avslaget erstatter et avslag i endringsordre EO-14. | Avslaget på KOE-34 P3 i endringsordre EO-14 står. | En endringsordre kan ha flere avslag. Byggherren har samme standpunkt som før, og brevet viser til det (LV-U118). I kjeden er det nye avslaget fortsatt det siste utsagnet, og det totalentreprenøren kan bestride (EO-U49 punkt 40). |

## Avklart 22.12.2026

Oppdragsgivers svar på spørsmålene i versjon 1. Tre av dem er ført i vedtaksregisteret.

| Spørsmål | Svar | Ført |
| --- | --- | --- |
| Skal endringsordren ha samme profil som de andre blankettene, uten logo og med IBM Plex Sans? | «Ja» | [LV-U116](../../plans/vedtak.md#lv-u116), utvider [LV-U112](../../plans/vedtak.md#lv-u112) |
| Skal pålegget utgå når ingen av sakene gjelder en endring? Et eventuelt pålegg sendes da i en egen endringsordre. | «Enig». Endret av svar 3 under: byggherren svarer i skjemaet om endringsordren også pålegger en endring | [EO-U71](../../plans/vedtak.md#eo-u71), presiserer punkt 17, 19 og 20 i [EO-U49](../../plans/vedtak.md#eo-u49) |
| Skal PNS og begrunnelse stå ved posten, begge valgfrie, også begrunnelsen for et avslag? | «ja» | [#3145](https://github.com/khjohns/endringsmeldinger/issues/3145) |
| Kan kodene til kravene stå ved hver sak i stedet for i hodet? | «ja» | [LV-U117](../../plans/vedtak.md#lv-u117), snevrer inn punkt 9 i [LV-U88](../../plans/vedtak.md#lv-u88) |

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
[EO-U71](../../plans/vedtak.md#eo-u71).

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
- `ErstattetUtsagn` samme sted har tillegget, men ikke det tidligere beløpet (EB-15). Det trenger også
  de tidligere dagene for hver frist.
- Oppgjøret av det som er bestridt, bygges i kjernen i
  [#3280](https://github.com/khjohns/endringsmeldinger/issues/3280) (EO-U73 til EO-U75) og
  [#3253](https://github.com/khjohns/endringsmeldinger/issues/3253) (EO-U72). Brevet trenger dette
  derfra:
  - for et avslag: posten, fradraget eller dagene som står, med tallet eller oppgjørsformen (EB-11)
  - for en ny post etter et avslag: både avslaget og posten som sto, og forskjellen mot posten (EB-15)
  - for et avslag på en del av kravet: den nye posten som erstatter det bestridte (EB-15)
  - for et fradrag uten beløp i to poster: at de erstatter fradraget sammen (EB-20)
- Henvisningen til tidligere standpunkter i de andre brevene bygges i
  [#3293](https://github.com/khjohns/endringsmeldinger/issues/3293) (LV-U118 og LV-U119).
- Kjernen skriver alltid pålegget, også når ingen av sakene gjelder en endring, og godtar et fradrag
  uten pålegg da. Den må få byggherrens svar på om endringsordren også pålegger en endring
  (EB-14, EO-U71, [#3288](https://github.com/khjohns/endringsmeldinger/issues/3288)).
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
  (punkt 32.3 første ledd c), en post som erstatter flere poster, en post om flere frister som
  erstatter en annen, en post på 0 kr eller mer som erstatter et fradrag, et nytt avslag etter et avslag
  der en post står, et avslag fordi varselet kom for sent, et tidligere svar på forholdet som
  byggherren endrer, en sak der kravene er trukket, og en begrunnelse som er høyere enn en
  side. PDF-en i løsningen deler en slik tekst mellom linjene.

## Kontroll

Versjon 3, prøvd 22.12.2026:

- **Tallene.** En uavhengig kontroll regnet summene, forskjellene og det som står etter et avslag, på nytt
  mot vedtakene og regnetabellen. Alle tallene stemte. Den fant åtte andre avvik i reglene, betegnelsene
  og forklaringene, og de er rettet.
- **Kjernen.** Kjernen har ikke fått EO-U72 til EO-U75 ennå, så avslagene og forskjellene er kontrollert
  mot vedtakene og regnetabellen og ikke mot kjernen. V1 i eksempel 5 ga samme forskjell i kjernen i
  versjon 2. Kjernen godtar også en sak uten krav (eksempel 6) og en endring og svikt sammen
  (eksempel 7), prøvd i versjon 2.
- **Skjermen.** Ingen vannrett rulling på ni bredder fra 360 til 1920 px, og ingen celle der teksten
  går utenfor. axe (WCAG 2.1 A og AA) fant ingen brudd på 1440 px, i smal form og på 390 px. Kontrasten
  i noen få elementer kunne axe ikke avgjøre.
- **Utskriften.** 21 sider med og uten stillinger. I hvert brev står alle rutene og postene én gang
  og i samme rekkefølge som på skjermen, og ingen side er overfylt.
- **Vedtakene i versjon 2.** En uavhengig kontroll leste brevene og reglene mot vedtakene og kjernen.
  Den fant tolv avvik. Elleve er rettet, og forholdet til EO-U22 er avklart med svar 3.

Prototypen er ikke prøvd på brukere.

## Endringer

| Versjon | Hva |
| --- | --- |
| 1 | Fem hele brev og fire utsnitt, med EB-1 til EB-17. |
| 2 | Etter gjennomgangen 22.12.2026. Fradraget i eksempel 5 er bestridt i en egen KOE, fordi EO-U58 ikke lar det bestrides sammen med noe annet. Tilbudet og enigheten står ved posten (EB-10). Tillegget kan avstemmes (EB-15), også med avslag. Smal form (EB-19) og sideskift (EB-18). Nye eksempler: pålegg uten oppgjør, endring og svikt, og en lang endringsordre. Nye utsnitt E til G. «Krav i» viser flere brev. Datoene i eksempel 4 følger nummerrekken for sakene. |
| 3 | Etter EO-U72 til EO-U75 og LV-U118. Et avslag lar posten, fradraget eller dagene stå, og brevet viser hva som står (EB-11). Forskjellen står som «Mer enn før» eller «Mindre enn før» i stedet for «Tillegg», også for dager (EB-15). Fradrag uten beløp har EB-20. Fradraget i eksempel 5 avslås i stedet for å føres på nytt. Utsnitt E og F er endret, utsnitt G er blitt K, og G til J og L til O er nye. Brevet sier at et tidligere svar på forholdet står (EB-5), og begrunnelsen kan vise til et tidligere brev (EB-17). |
