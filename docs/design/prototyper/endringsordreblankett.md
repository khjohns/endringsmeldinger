# Endringsordreblanketten – reglene for formen

Byggherrens endringsordre i en EO-sak. Prototypen er
[`endringsordreblankett.html`](endringsordreblankett.html), versjon 4. Oppdragsgiver har sagt ja
til å flette den, og byggingen følger [#3767](https://github.com/khjohns/endringsmeldinger/issues/3767).
Svarene på versjon 4 står under [«Avklart 2.1.2027»](#avklart-212027), og det nye under
[«Endringer»](#endringer). Formen på brevet med endringsordren er avgrenset hit fra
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
| [`#flere-saker`](endringsordreblankett.html#flere-saker) | Tre saker, poster med og uten beløp, samlede poster, et avslag og dager som er avklart før |
| [`#ikke-endring`](endringsordreblankett.html#ikke-endring) | Bare forhold som ikke er en endring: én sak med poster og én uten |
| [`#erstatter`](endringsordreblankett.html#erstatter) | Totalentreprenøren er uenig i eksempel 3: en post, et fradrag og dager som endres, et avslag, og en post de ikke har krevd noe for |
| [`#utsnitt`](endringsordreblankett.html#utsnitt) | A krav er ikke sendt, B endring og svikt sammen, C uenighet om en endringsordre uten pålegg, D fradrag uten beløp, E 0 kr og 0 dager, F særskilt vederlagsjustering, G to poster erstatter én, H forskjellen kan ikke regnes ut, I avslag på krav mot en tidligere endringsordre |

«Vis smal form» i verktøylinja viser brevene i bredden de har ved siden av brevtråden på en skjerm
på 1440 px.

## Reglene

Numrene fra versjon 3 står. EB-3, EB-7, EB-8, EB-12, EB-16, EB-19 og EB-20 er slettet eller slått
sammen med en annen regel.

| ID | Regel | Grunnlag |
| --- | --- | --- |
| EB-1 | **Pålegget først, så sakene, vederlaget og fristen.** Brevet har ikke noe sammendrag. «Beløp eks. mva.» står bare når brevet har en del om vederlag. Byggherren har to underskrifter, og totalentreprenøren har ikke noe felt. | EO-U49 punkt 3, 17 og 20, EO-U40, LV-U108 |
| EB-2 | **Pålegget og beskrivelsen leses som én setning** i én rute. Endringsordren har én beskrivelse, også for flere saker, og den viser ikke til totalentreprenørens krav. Konsekvenser for SHA, kvalitet og annet står i beskrivelsen. | EO-U49 punkt 17 og 20, EO-U79 |
| EB-4 | **«Omfatter» i hodet viser sakene** og står der brevblanketten har «Svarer på» (BL-14). Uten KOE-sak står feltet ikke. Kodene til brevene står i delen om sakene. | EO-U49 punkt 5 og 20, LV-U117 |
| EB-5 | **Hver sak har én rad** med brevet med påberopelsen og brevene med kravene. Er det ikke sendt krav, står «Ikke sendt». Er alle kravene trukket, står «Trukket». Under står bare det endringsordren selv sier om saken: at byggherren er enig i forholdet, den faste teksten i EB-14, eller hva totalentreprenøren bestrider i en tidligere endringsordre. At byggherren er enig, står når forholdet ikke er besvart, er avslått eller er besvart med en innsigelse etter punkt 32.2. Et annet tidligere svar nevnes ikke, for det står uten at brevet sier det. Er totalentreprenøren uenig i en post, et fradrag, dager eller et avslag uten å kreve noe, sier brevet det, og at det står som før. Har en annen endringsordre alt erstattet det, utelates begge setningene. | EO-U49 punkt 19, EO-U80, EO-U86, EO-U99, LV-U118, LV-U126, [svar 33 A 2.1](https://github.com/khjohns/endringsmeldinger/issues/3767#issuecomment-8307283145) |
| EB-6 | **Hver post har én blokk** med nummeret, det posten gjelder, kravposten den svarer på, oppgjøret og beløpet. Overslaget og begrunnelsen står rett under. Det som er krevd, står ikke. Uten beløp står «Etter enhetspriser» eller «Etter regning», og anslaget for fullmakten står aldri. Punktet i NS 8407 står ved enhetspriser og regningsarbeid, der det sier hvordan beløpet regnes, og ikke ved en fast sum. Et fradrag har minustegn og «Fradrag for arbeid som går ut» under navnet. Uten beløp står «Fradrag etter enhetspriser». En særskilt vederlagsjustering har hjemmelen under navnet. | EO-U49 punkt 23 og 24, GFK-U35, GFK-U37, GFK-U38, KA-U91, U-33 i BF-06 |
| EB-9 | **Summen gjelder postene med beløp**, og brevet navngir postene som ikke er med. Den står bare når minst to poster har beløp, og ikke når en post erstatter en annen. | EO-U59, EO-U64 |
| EB-10 | **Én setning under tabellen sier at postene er byggherrens tilbud.** Er noen av dagene avklart i et tidligere brev, sier posten det, og setningen har unntaket. Er alle dagene avklart før, står setningen ikke. | EO-U49 punkt 21, EO-U52, oppdragsgiver 2.1 (#3761) |
| EB-11 | **Hvert krav har en post eller et avslag.** Avslagene står i en egen rute uten tall i beløpskolonnen. Gjelder kravet en post, et fradrag eller dager i en tidligere endringsordre, sier samme felt at det står som før, med beløpet eller dagene. Erstatter en ny post det, sier avslaget ikke det. Gjelder kravet et tidligere avslag, står bare avslaget. | EO-U48, EO-U49 punkt 69 og 70, EO-U73 punkt 1, EO-U75 |
| EB-13 | **Hver forlengelse navngir fristen.** Gir flere poster i endringsordren dager for samme frist, sier brevet hva de gir til sammen for den. Skjemaet viser summen før sending, så byggherren kan sette dagene ned hvis arbeidene overlapper. | [Svar 32 A 2.1](https://github.com/khjohns/endringsmeldinger/issues/3767#issuecomment-8307283145), EO-U49 punkt 26 |
| EB-14 | **Et forhold som ikke er en endring, har den faste teksten.** Den nevner bare det saken har poster for. Det samme gjelder en sak som bestrider en endringsordre uten pålegg. Delen heter da «Beskrivelse». Pålegget står når en annen sak gjelder en endring, eller når byggherren har svart ja på at endringsordren også pålegger en endring. Det sier da «endringen som er beskrevet her», så følgene av forholdet ikke leses som pålagt. | EO-U22, EO-U47, EO-U71, EO-U87 |
| EB-15 | **En post som erstatter noe, viser tre tall i samme rekkefølge:** det nye, «Tidligere beløp» og «Forskjell fra før» med pluss eller minus. Under navnet står hva den erstatter. Det samme gjelder fradrag og dager, for hver frist som er endret. Pluss er alltid mer til totalentreprenøren. Kan forskjellen ikke regnes, står «Kan ikke regnes ut», og det tidligere beløpet står likevel. Erstatter flere poster det samme, står tallene samlet nederst i tabellen. | EO-U57, EO-U61, EO-U73 punkt 2, EO-U82, EO-U83, EO-U84 |
| EB-17 | **PNS og begrunnelse står ved posten** når de er oppgitt. Begrunnelsen kan vise til et tidligere brev. | Oppdragsgiver 22.12, #3145, LV-U118 |
| EB-18 | **Formen på smal skjerm og i PDF-en følger de andre blankettene.** I smal form (under 560 px) står oppgjøret og fristen under navnet. Postnummeret står på én linje. En tabell som er høyere enn en side, deles mellom postene, og kolonnenavnene gjentas. Summen står på samme side som siste post. | [`Blankettdel.svelte`](../../../src/lib/components/varden/Blankettdel.svelte), [`blankettpdf.ts`](../../../server/blankettpdf.ts) |

Postens navn er kravpostens betegnelse når posten svarer på én kravpost. Svarer den på flere,
skriver byggherren hva posten gjelder, og hver kravpost står under med betegnelsen sin. En post
om fristen har tittelen til saken.

## Vedtakene

Slått opp 2.1.2027 med `vedtaksregister.py --gjeldende`.
[EO-U49](../../plans/vedtak.md#eo-u49) er samlevedtaket som gjelder. Vedtakene etter 23.12 endrer
formen slik:

| Vedtak | Hva det gjør med brevet |
| --- | --- |
| [EO-U79](../../plans/vedtak.md#eo-u79) | Konsekvensene har ikke egne felt (EB-2) |
| [EO-U80](../../plans/vedtak.md#eo-u80), [EO-U86](../../plans/vedtak.md#eo-u86) | Byggherren er enig i forholdet også når de har hatt innsigelsen etter punkt 32.2 (EB-5) |
| [EO-U81](../../plans/vedtak.md#eo-u81), [EO-U82](../../plans/vedtak.md#eo-u82), [EO-U83](../../plans/vedtak.md#eo-u83) | Et fradrag følger reglene for en post og kan bestrides i samme sak. De tre måtene i versjon 3 er borte (EB-15) |
| [EO-U84](../../plans/vedtak.md#eo-u84) | En post med flere frister viser alle, også dem som ikke er endret (EB-15) |
| [EO-U87](../../plans/vedtak.md#eo-u87) | En sak som bestrider en endringsordre uten pålegg, har den faste teksten (EB-14) |
| [EO-U99](../../plans/vedtak.md#eo-u99) | En post det ikke er krevd noe for, står, og brevet sier det (EB-5) |
| [LV-U126](../../plans/vedtak.md#lv-u126) | Ordlyden når byggherren er enig i forholdet (EB-5) |

EO-U76 til EO-U78, EO-U85, EO-U88 til EO-U98 og EO-U100 gjelder kravet, svaret, fullmakten og
aksepten. De endrer ikke formen på endringsordren.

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
| 38 000 kr som fast sum etter NS 8407 punkt 34.2.1 | Fast sum, 38 000 kr | Punkt 34.2.1 gjelder totalentreprenørens tilbud. Her er det byggherren som tilbyr beløpet, også når totalentreprenøren ikke har gitt noe tilbud. |
| Fradrag for det som går ut av kontraktsarbeidet | Fradrag for arbeid som går ut | Kortere, med ordene i EO-U71. |
| V4 i endringsordre EO-14 står som før. | Post V4 i endringsordre EO-14 står som før, med 180 000 kr. | Leseren slipper å finne beløpet i den tidligere endringsordren. |
| Posten erstatter V1 i endringsordre EO-14. Totalentreprenøren bestrider det i sak KOE-41. | Erstatter V1 i endringsordre EO-14. Tidligere beløp 650 000 kr. Forskjell fra før +70 000 kr. | Den som kontrollerer en faktura, ser hva som er nytt. Delen om sakene sier hva KOE-41 bestrider. |

## Avklart 2.1.2027

Oppdragsgiver svarte «Ja til begge anbefalingene, og du kan flette prototypen» ([svarene](https://github.com/khjohns/endringsmeldinger/issues/3767#issuecomment-8307283145)).

| Spørsmål | Svar | Forkastet |
| --- | --- | --- |
| Hva skal brevet si når to poster gir dager for samme frist? | A: «F1 og F2 gir til sammen 15 dager for Ferdigstillelse.» Byggherren ser summen før sending (EB-13). Endrer svaret fra 22.12 | «Dagene i F1 og F2 er ikke lagt sammen (punkt 33.5).» |
| Hva skal brevet si om en post totalentreprenøren er uenig i, uten å kreve noe? | A: «Totalentreprenøren har også skrevet at de er uenige i V4, uten å kreve noe for posten. Post V4 i endringsordre EO-14 står som før, med 180 000 kr.» Begge setningene utelates når en annen endringsordre alt har erstattet V4 (EB-5) | «… uten å kreve noe for den. Denne endringsordren endrer ikke posten.» |

At det samme gjelder fradrag, dager og avslag, er en følge av EO-U99 og ikke oppdragsgivers ord.
Brevet sier ikke noe om fakturering. Det er et arbeidsvalg, og oppdragsgiver er orientert.

## Avklart 22.12.2026

Eksempel 7 i spørsmålene er utsnitt B i versjon 4.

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

Oppdragsgiver valgte A 22.12: Flere poster kan gjelde samme frist. Forkastet: at en frist bare kan
stå i én post i endringsordren. Det gjelder fortsatt. Det brevet skulle si om dagene, er endret av
[svaret 2.1](https://github.com/khjohns/endringsmeldinger/issues/3767#issuecomment-8307283145) (EB-13).

## Før bygging

- Kjernen må få nummeret på kravposten i stedet for bare betegnelsen (EB-6), det tidligere beløpet
  og de tidligere dagene for hver frist (EB-15), og beløpet eller dagene i det som står etter et
  avslag (EB-11).
- Posten i kjernen har ikke felt for PNS og begrunnelse, og avslaget har ikke felt for begrunnelse
  (EB-17, [#3145](https://github.com/khjohns/endringsmeldinger/issues/3145)).
- Kjernen avviser en sak med krav om rigg og drift i forlenget byggetid (`kraveneISaken` i
  [`poster.ts`](../../../kjerne/kommandoer/poster.ts)). Formen på en slik post er ikke tegnet.
- Oppbygningen fryses sammen med teksten, som i brevblanketten
  ([hva som fryses](brevblankett.md#hva-som-fryses-ved-sending)). Et beløp må ikke kunne bytte
  post uten at brevkontrollen oppdager det.
- Overskriften på et avslag har kravet det gjelder, fordi ruten kan havne først på en side.
- Ikke vist: en sak uten kode, en endringsordre etter at byggherren har frafalt pålegget
  (punkt 32.3 første ledd c), en post som erstatter flere poster, en sak der kravene er trukket,
  og en begrunnelse som er høyere enn en side.

## Kontroll

Versjon 4, prøvd 2.1.2027:

- **Gjennomgangen.** Codex og Gemini vurderte versjon 3 hver for seg
  ([Codex](https://github.com/khjohns/endringsmeldinger/issues/3767#issuecomment-8306495215),
  [Gemini](https://github.com/khjohns/endringsmeldinger/issues/3767#issuecomment-8306531589)).
  Utfallet av funnene står i PR-en.
- **Skjermen.** Ingen vannrett rulling på ni bredder fra 360 til 1920 px, og ingen celle der teksten går
  utenfor, heller ikke med nummeret V18. axe (WCAG 2.1 A og AA) fant ingen brudd på 1440 px, i smal
  form og på 390 px. Kontrasten i noen få elementer kunne axe ikke avgjøre.
- **Utskriften.** 15 sider. Ingen side er overfylt.

Prototypen er ikke prøvd på brukere, og versjon 4 er ikke vurdert på nytt av Codex eller Gemini.

## Endringer

| Versjon | Hva |
| --- | --- |
| 1 | Fem hele brev og fire utsnitt, med EB-1 til EB-17. |
| 2 | Etter gjennomgangen 22.12.2026. Fradraget i eksempel 5 er bestridt i en egen KOE, fordi EO-U58 ikke lar det bestrides sammen med noe annet. Tilbudet og enigheten står ved posten (EB-10). Tillegget kan avstemmes (EB-15), også med avslag. Smal form (EB-19) og sideskift (EB-18). Nye eksempler: pålegg uten oppgjør, endring og svikt, og en lang endringsordre. Nye utsnitt E til G. «Krav i» viser flere brev. Datoene i eksempel 4 følger nummerrekken for sakene. |
| 3 | Etter EO-U72 til EO-U75 og LV-U118. Et avslag lar posten, fradraget eller dagene stå, og brevet viser hva som står (EB-11). Forskjellen står som «Mer enn før» eller «Mindre enn før» i stedet for «Tillegg», også for dager (EB-15). Fradrag uten beløp har EB-20. Fradraget i eksempel 5 avslås i stedet for å føres på nytt. Utsnitt E og F er endret, utsnitt G er blitt K, og G til J og L til O er nye. Brevet sier at et tidligere svar på forholdet står (EB-5), og begrunnelsen kan vise til et tidligere brev (EB-17). |
| 4 | Etter vedtakene fra 23.12 til 2.1, og vurderingene fra Codex og Gemini. Konsekvensfeltene, setningen om byggherrens tidligere svar på forholdet og punkt 34.2.1 er borte. «Forskjell fra før» med fortegn erstatter «Samlet», «Mer enn før» og «Mindre enn før». Eksempel 5 er samlet i én KOE og viser en post, et fradrag og dager som endres, og en post uten krav. Eksempel 6 og 7 er blitt utsnitt, eksempel 8 er slettet, og de femten utsnittene er blitt ni. Reglene er gått fra tjue til tretten. |
