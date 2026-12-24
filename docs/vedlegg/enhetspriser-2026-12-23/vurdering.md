# Vurdering: hva varselet om justering av enhetsprisene er knyttet til

Vurderingen til [#3410](https://github.com/khjohns/endringsmeldinger/issues/3410), 23.12.2026, lest på
`3e3b02594`. Den er ikke et vedtak. Framleggingen til oppdragsgiver står i
[framlegging.md](framlegging.md), og tegningen i [grunnen.svg](grunnen.svg). Ordlyden i NS 8407 gjengis ikke.

**Svarene:** Oppdragsgiver valgte A på alle tre spørsmålene 23.12, ført som [VS-U134](../../plans/vedtak.md#vs-u134),
[VS-U135](../../plans/vedtak.md#vs-u135) og [VS-U136](../../plans/vedtak.md#vs-u136). Tilfellene med ID står i
[beslutningstabellen](../../vedtaksregister/vurdering-tabeller-enhetsprisene-2026-12-23.md). «I dag» under er før vedtakene.

## Kontrakten

Lest i sin helhet: punkt 5, 34.2.2 og 34.3.1–34.4, og kontraktsgrunnlaget del II søkt for enhetspriser,
regulerbare poster, mengder og punkt 34.

- **Fristen** etter punkt 34.3.3 første ledd starter når det foreligger et forhold som gir grunnlag for å
  justere. Etter punkt 34.4 er grensen at arbeidet settes i gang. Der er arbeidet i kravposten riktig enhet. Her
  er det ikke det.
- **Følgen** av et sent varsel har to ledd: enhetsprisen som justeres, og det den andre parten måtte forstå at
  forholdet ville føre til. Fristen følger altså grunnen, og størrelsen avhenger av enhetsprisen.
- **Svaret** etter punkt 34.3.3 annet ledd: den som får varselet, må svare uten ugrunnet opphold, ellers går
  innsigelsene mot kravet tapt. Punkt 34.4 har ingen svarplikt. Begrunnelsen i VS-U133, at punkt 34.4 ikke krever
  svar, gjelder derfor ikke her.
- **Innsigelsen** om at et varsel kom for sent, gjelder etter punkt 5 tredje ledd varselet som er mottatt.
  Bestemmelsen nevner ikke posten i kravet. Gjøres den ikke skriftlig uten ugrunnet opphold, regnes varselet som
  gitt i tide, med et unntak for sluttoppgjøret.
- **Mengdeavvik** i regulerbare poster er etter punkt 31.1 fjerde ledd normalt ikke en endring. Det er omfanget av
  endringsarbeidene punkt 34.3.2 annet ledd nevner.
- **Nedsatt produktivitet:** punkt 34.3 gjelder så langt det passer (punkt 34.2.2 annet ledd).
- **Kontraktsgrunnlaget del II** har ingen særregel om enhetspriser eller punkt 34.3. Det viser til
  prisskjemaet for påslag og timepriser, og krever dokumentasjon for regulerbare poster ved fakturering.

### De to grunnene i punkt 34.3.2

| | Første ledd: ytelsen ligner | Annet ledd: forutsetningene er endret |
| --- | --- | --- |
| Grunnen ligger i | Ytelsen selv, for eksempel stein i massen | Omstendighetene, for eksempel antallet, omfanget eller tidspunktet for endringsarbeidene |
| Oppstår typisk | Når det er kjent hva som skal utføres | Senere, og ofte gradvis |
| Gjelder typisk | Én kravpost | Flere kravposter, flere enhetspriser og kanskje flere saker |
| Hva som justeres for | Avviket | Fordyrelsen eller besparelsen |
| Regelen for varselet | Punkt 34.3.3 | Punkt 34.3.3, den samme |

Bestemmelsen for varselet er den samme, men starten på fristen er det ofte ikke. Samme arbeid kan ha begge
grunnene med hver sin frist. «Typisk» er vår lesning. Løsningen trenger ikke skille mellom dem: hver er en grunn.

## Slik er det i dag

- Kravposten har en beskrivelse, oppgjørsformen, valget mellom kontraktens og justerte priser, og et valgfritt
  anslag (`kjerne/typer.ts:516`). Den har **verken enhetspris, enhet eller mengde**. Løsningen regner ikke ut
  noe av dem.
- Et eget varsel har én tekst. Hjelpeteksten ber om enhetsprisene og grunnen, med ett varsel per grunn
  (VS-U105). Der er enheten alt grunnen.
- Er kravet selv varselet, spør ikke skjemaet om grunnen. Brevet sier bare at totalentreprenøren varsler
  justering «for P1». Grunnen må leses ut av beskrivelsen av posten eller begrunnelsen.
- En innsigelse i svaret på et eget varsel gjelder alle kravpostene som viser til det (VS-U96 punkt 34). En
  innsigelse i svaret på kravet gjelder én kravpost (VS-U96 punkt 38, OV-U115 punkt 23, VS-U132). To enheter
  brukes altså for det samme varselet.

### Det dagens modell gir feil på

Prøvd i kjernen 23.12 med en midlertidig test, som ikke er sendt inn.

1. **Vedtaket gir feil resultat: En ny grunn i en senere versjon kan ikke varsles i kravet.** Koden følger VS-U96
   punkt 22, men punktet passer ikke for punkt 34.3.3. Kravet 16. oktober har P1 med justerte
   priser fordi massen er steinholdig. 20. november sendes en ny versjon der P1 også skal justeres for
   vinterarbeid. Varselet for P1 er fortsatt kravet av 16. oktober, og brevet sier ikke noe om et nytt varsel.
   Oppgir totalentreprenøren at det nye kravet er varselet, avvises det (`KRAVPOSTVARSELET`). Grunnen er at
   løsningen bare spør om posten har hatt justerte priser før (`kravpostvarslene` i
   `kjerne/spor/vederlag/utledning.ts`). Det er riktig for regningsarbeid, men ikke etter punkt
   34.3.3, der den nye grunnen har sin egen frist. En omvei finnes: et eget varsel først.
2. **Vedtaket gir feil resultat: Kravposten kan bare vise til ett varsel** (`Kravpost.varsel`). Har P1 to grunner med hvert sitt varsel,
   må totalentreprenøren velge. Innsigelsen mot det andre varselet vises da ikke mot P1. Bytter
   totalentreprenøren varsel i neste versjon, følger innsigelsen mot det første ikke med. Omveien er én
   kravpost per grunn for det samme arbeidet.
3. **Feil i teksten:** Kravet skriver «Varselet gjelder arbeidet «…»» også om justeringen
   (`kjerne/spor/vederlag/ordlyd.ts:174`). Det strider mot VS-U105.
4. **Forveksling i samme brev:** Svaret begynner med at det «gjelder bare dersom forholdet gir grunnlag for
   kravet», og sier så at totalentreprenøren bare har krav på justeringen byggherren måtte forstå at
   «forholdet» ville føre til (`ordlyd.ts:264`, LV-U98). Det er to ulike forhold.
5. **Feil i koden, uavhengig av modellen:** Skifter P1 fra justerte enhetspriser til regningsarbeid, er det nye kravet
   varselet etter punkt 34.4 (IV-29), og kravbrevet sier det. Oppslaget `varseletForKravposten`
   (`utledning.ts:294`) gir likevel det gamle varselet etter punkt 34.3.3, og byggherrens skjema henter datoene
   derfra. Codex fant den. Den er bekreftet i kjernen, og koden er lik på grenen til #3331. Ført i #3411.
6. **Tungvint, ikke feil:** Byggherren må gjøre den samme innsigelsen for hver kravpost, og ta stilling på nytt når
   en ny kravpost viser til varselet og innsigelsen sto i svaret på kravet (VS-U132). Glemmer byggherren P2, er
   det åpent om løsningen skal si fra (IV-81). Brevet
   gjengir likevel riktig det byggherren har sagt.

## Ordet

**«Grunnen til justeringen».** Skjemaet bruker det alt («ett varsel for hver grunn til justering»). «Grunnlaget»
passer ikke, fordi språkfila har valgt det bort som navn på forholdet. «Forholdet» er i språkfila bestemmelsen
totalentreprenøren påberoper. Stedene som blander:

| Sted | I dag |
| --- | --- |
| Svarbrevet, `ordlyd.ts:264`, og LV-U98 punkt 2 | «måtte forstå at forholdet ville føre til» |
| Kravbrevet, `ordlyd.ts:174` | «Varselet gjelder arbeidet» |
| Kravskjemaet, `tekster/kravskjema.ts:205` | «Velg det som gjelder arbeidet i P1» |
| VS-U105 og VS-U96 punkt 30 | «forholdet» om grunnen til justeringen |
| BF-37, innledningen og M-1 | «varsler flere forhold» |
| Det lagrede feltet `arbeid` i varselet | Holder også grunnen etter punkt 34.3.3 |

Forslag til brevet: «… bare har krav på den justeringen av enhetsprisen byggherren måtte forstå at grunnen til
justeringen ville føre til». Det krever en
endring av LV-U98 punkt 2, og ordlyden ellers er design.

## Modellene

- **K, kravposten (i dag):** Innsigelsen gjelder posten den er gjort for, og posten har høyst ett varsel.
- **T, dagens modell med bedre tekst:** Som K, og hjelpeteksten ber om én kravpost per grunn. Billigst.
- **E, enhetsprisen:** Varselet og innsigelsen følger enhetsprisen totalentreprenøren oppgir.
- **G, grunnen:** Hvert varsel har én grunn, også når kravet er varselet. En kravpost kan bygge på flere.
  Innsigelsen gjelder grunnen, med mindre byggherren sier at den bare gjelder noen av kravpostene.
- **EG, enhetsprisen og grunnen sammen** som nøkkel.
- **U, uten kobling:** Varselet og innsigelsen er bare tekst i brevene.

### Forløpene

Kontraktens pris er 1 000 kr per tonn for graving og 80 kr per tonn for transport. P1 er 200 tonn og P2 100 tonn
graving. Stein i massen gir 300 kr mer per tonn, og vinterarbeid 150 kr mer. Byggherren mener at det måtte
forstå 100 kr for stein. Beløpene er partenes egne, og løsningen regner dem ikke ut.

| # | Forløp | K | T | E | G | EG | U |
| --- | --- | --- | --- | --- | --- | --- | --- |
| 1 | P1 og P2, stein, kravet 16.10 er varselet. Byggherren 18.10: varselet kom for sent | Må sies for hver post: 220 000 og 110 000. Bare P1 sagt: ingen innsigelse for P2 | Som K | Sagt én gang: begge | Sagt én gang: 220 000 og 110 000. Sies det uttrykkelig bare for P1, gjelder det bare P1 | Som G | Vises ikke |
| 2 | P1 med stein varslet 3.10 og vinter varslet 20.11, begge kjent for lenge siden eller ikke | Bare ett varsel | To poster for samme arbeid | Feil: én frist for to | Hver sin | Hver sin | Leses i brevene |
| 3 | Ny grunn i ny versjon av kravet | **Feil** | Omvei | Feil: prisen er alt varslet | Ny grunn, ny dato | Som G | Leses i brevene |
| 4 | Vinter gjelder graving og transport | Ett varsel, svar per post | Som K | To varsler for samme grunn | Én grunn, ett svar | To svar for samme grunn | Leses i brevene |
| 5 | P3 lagt til 1.12, samme grunn | Byggherren må ta stilling når innsigelsen sto i svaret på kravet. Sto den i svaret på et eget varsel, følger den (VS-U96 punkt 34) | Som K | Følger prisen, også med en annen grunn | Følger, hvis innsigelsen ikke var avgrenset til noen av postene | Som G | Ingen |
| 6 | Omgåelse: vid grunn 1.10, «alle endringer», og P9 i mars viser til den | Byggherren kan si for sent for P9 | Som K | Alt er dekket | Byggherren må kunne si at varselet ikke gjelder P9 | Som G | Byggherren skriver det |
| 7 | Nytt varsel for samme grunn for å slippe innsigelsen | Innsigelsen vises uten post | Som K | Følger prisen | Nytt varsel med ny dato. Den gamle vises | Som G | Leses i brevene |
| 8 | Byggherren angrer for P2 | Gir opp for P2 | Som K | Hele prisen | Gir opp for P2 eller for grunnen | Som G | Nytt brev |
| 9 | To grunner i samme brev samme dag, innsigelse mot én | Per post | Per post | Skilles ikke | Bare den ene | Bare den ene | Leses i brevene |
| 10 | Grunnen gjelder tre saker | Ett varsel i hver sak | Som K | Som K | Som K | Som K | Som K |
| 11 | Byggherren krever prisen satt ned (#2714) | **Ingen kravpost å knytte det til** | Som K | Går | Går | Går | Går |

Ordet «feil» betyr at modellen ikke kan vise det partene har sagt, eller sier noe annet.

### Hva hver part tjener og taper med G

- **Totalentreprenøren tjener** at en ny grunn kan varsles i kravet, og at ett arbeid ikke må deles i flere
  poster. **Taper** at innsigelsen følger med til nye kravposter med samme grunn uten at byggherren gjentar den,
  og må skrive grunnen i kravet.
- **Byggherren tjener** at en innsigelse ikke glemmes for P2, å slippe spørsmålet for hver ny kravpost, og å se
  hva justeringen bygger på. **Taper** litt presisjon: skal innsigelsen bare gjelde én post, må det sies.

### Hvorfor ikke de andre

- **E** er kontraktens ene ledd og måler hvor mye, ikke når. Samme pris kan ha to grunner med hver sin frist
  (forløp 2 og 3). Som nøkkel krever den dessuten at to tekster er like, og løsningen tolker ikke fritekst.
- **EG** er riktigst etter ordlyden, men paret finnes allerede når kravposten har enhetsprisen og viser til
  grunnen. Som egen nøkkel gir den flere svar på det samme (forløp 4).
- **U** mister det løsningen har nytte av: at innsigelsen vises der den virker, og hva som er subsidiært.
- **T** er god nok til den retter teksten, men ikke forløp 3 uten en omvei brukeren ikke får vite om.

## Enhetsprisen som opplysning

Løsningen har ikke prislista. Oppgir totalentreprenøren «Graving, 1 000 kr per tonn» på kravposten, kan
løsningen:

- skrive den i kravet og svaret, så «enhetsprisen» i innsigelsen har noe å vise til
- vise den til byggherren der byggherren tar stilling til om prisen er anvendelig, ligner eller skal justeres
- foreslå en pris som er brukt i saken før, som en hurtigvei

Den kan ikke kontrollere at prisen finnes eller er riktig, regne ut beløpet, slå sammen poster eller avgjøre om
en innsigelse gjelder. **Partene må selv holde rede på** prisskjemaet, mengdene, om samme fordyrelse er tatt med i
to poster eller saker, og den justerte prisen de blir enige om.

En kravpost kan bruke flere priser, så feltet må ta flere. Det bør bare være påkrevd når prisene skal justeres: et krav
etter kontraktens egne priser skal ikke stanses av en manglende opplysning.

Opplysningen gjør altså brevet klarere, men ikke regelen for fristen. Den hører til kravposten, og
grunnen hører til varselet.

## Tilfellene i spørsmål 4 og 6

- **Samme enhetspris, to grunner:** to varsler, to frister.
- **Samme grunn, to enhetspriser:** ett varsel som nevner begge, og to kravposter.
- **To kravposter med samme enhetspris:** ingen virkning av prisen alene. Det avgjørende er grunnen.
- **En grunn for flere saker:** ett varsel i hver sak, som i dag (VS-U96, beslutningsdelen). Løsningen fører ikke
  innsigelsen over til en annen sak. Justering av priser for arbeid som ikke hører til en sak, har fortsatt
  ikke noe sted.
- **Når kravet selv er varselet:** Kravet har en tekst for hver grunn, og kravpostene viser til dem. Skjemaet
  spør om grunnen ved den første posten med justerte priser, og ved den neste om det er samme grunn.

## Den uavhengige prøvingen

Codex fikk spørsmålet og modellene i tilfeldig rekkefølge, uten anbefalingen
([svaret](https://github.com/khjohns/endringsmeldinger/issues/3410#issuecomment-8006635082)). Den anbefaler også
grunnen, med en uttrykkelig avgrensning når innsigelsen bare gjelder noen av postene, og enhetsprisen som en
opplysning. Den mener også at bedre tekst ikke løser forløp 2 og 3, og at #3331 kan fullføres.

To forskjeller: Codex lar en innsigelse som uttrykkelig bare gjelder P1, stå bare mot P1. Det er tatt inn i G. For en grunn
i flere saker foreslår Codex at ett brev vises i flere saker. Vi beholder ett varsel per sak til #2714 er avklart.

## Det prøvingen endret

Utkastet ble prøvd av Codex i runde 2 ([svaret](https://github.com/khjohns/endringsmeldinger/issues/3410#issuecomment-8006791403))
og av en subagent uten forkunnskap, som leste ordlyden i NS 8407 og vedtakene. Funnene er tatt inn i modellen G:

- **Avgrensningen er byggherrens egen.** Sier et brev bare noe om P1, gjelder innsigelsen bare P1, også når brevet er
  lagt til. Den utvides bare ved et nytt utsagn. G lar altså ikke løsningen legge ord i munnen på byggherren.
- **Taushet om en ny kravpost** sier verken at varselet dekker den, eller at det kom i tide. Byggherren kan bestride
  at varselet gjelder posten, også når tidspunktet aldri var omstridt.
- **Oppgivelse for én post** består når det senere kommer en ny post: P2 er fortsatt unntatt, og den nye er med.
- **Bytte av grunn** for en kravpost er noe annet enn en rettet dato. Ved bytte gjelder det byggherren har sagt om det nye
  varselet (som VS-U131). MM-U64 om rettede datoer står.
- **Et samlet svar** på en post med to grunner registreres samlet. En innsigelse mot den ene består, og gjør bare den
  delen av justeringen subsidiær. Det blir da ikke registrert enighet om hele kravet uten totalentreprenørens aksept.
- **Tidsrommet for å svare bare på varselet** må følge grunnen, ellers stenger et svar om stein for svaret om vinter.

Etter punkt 34.3.3 annet ledd kan taushet koste byggherren innsigelsene. Derfor passer ikke begrunnelsen i VS-U133, og
derfor sier G at byggherren velger omfanget når innsigelsen gjøres. Alternativ A i Å-16 kan ellers la en glemt P2
passere uten at noen ser det.

## Vedtakene

| Vedtak | Endring med G |
| --- | --- |
| VS-U96 punkt 7 og 38, OV-U115 punkt 23 (KA-U57 (d)) | Innsigelsen etter punkt 34.3.3 gjelder grunnen. For punkt 34.4 uendret |
| VS-U96 punkt 22 og 23, med feltet i beslutningsdelen | En ny grunn varsles i kravet også når posten har justerte priser. Posten kan vise til flere varsler |
| VS-U96 punkt 27 og 30, VS-U105 | Kravet har også grunnen. Standpunktet til justeringen er per kravpost, og per grunn når posten har flere |
| VS-U96 punkt 33 og VS-U113 | Tidsrommet for å svare bare på varselet følger grunnen |
| OV-U115 punkt 8, 19 og 25 | Presiseres for flere grunner og for enhetsprisen som opplysning |
| VS-U96 punkt 37, OV-U120, VS-U131, MM-U64 og VS-U56 | Prinsippene står. De leses med grunnen i stedet for kravposten, og må prøves i byggingen |
| VS-U96 punkt 36 | Virkningen av innsigelsen gjelder den delen av justeringen som bygger på grunnen |
| VS-U132 punkt 2–4 | Gjelder bare punkt 34.4. Punkt 1 og 5 står |
| VS-U133 | Står. Å-16 (IV-81) er besvart: byggherren velger omfanget når innsigelsen gjøres |
| LV-U98 punkt 2 | Bare ordet «forholdet», men det står i vedtaket og må endres der |
| VS-U4 (nå samlet i VS-U88) og KA-U68 | Står |

## Kostnaden etter #3331

#3331 kan bygges ferdig. Relasjonen i VS-U132 ligger der i tre funksjoner i `innsigelser.ts` som tar
bestemmelsen som parameter, og kan avgrenses til punkt 34.4 etterpå. Anslaget er vår vurdering:

1. **Teksten** (en liten PR, kan tas straks): `ordlyd.ts:174` og `:264`, `kravskjema.ts:205` og hjelpeteksten.
   Den fryste brevteksten endres, så testene for brevene må oppdateres.
2. **Grunnen** (én middels stor PR gjennom kjernen, formatet og begge skjemaene): kravet skriver et varsel per
   grunn, `Kravpost.varsel` blir en liste for punkt 34.3.3, og innsigelsen lagres på varselet med mulighet for
   unntak. Formatet kan endres fritt til den første reelle hendelsen er skrevet (B-17). Etter det må eldre
   krav leses på den gamle måten.
3. **Enhetsprisen** (liten, sammen med 2 eller senere): et tekstfelt på kravposten.

Kan vente: byggherrens eget varsel (#2714), henvisninger mellom saker og et felt som skiller de to grunnene i
punkt 34.3.2.

## Ikke kontrollert

- Om en domstol ville lest «forhold» i punkt 34.3.3 som vi gjør. Rettspraksis og juridisk teori er ikke lest.
- Hvor ofte en kravpost har to grunner, eller en ny grunn kommer i en senere versjon. Det er en antakelse at det
  skjer.
- Skjemaet er lest, ikke kjørt i nettleseren. Prøvene er gjort i kjernen.
