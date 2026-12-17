# Brevtråden i Termino – grunnlag for designgjennomgang

Åpne [den klikkbare skissen](brevtraaden-v4.html) lokalt fra grenen. Du kan også kjøre
`python3 -m http.server 8080 --bind 127.0.0.1` i rotmappen og åpne
[prototypen i nettleseren](http://127.0.0.1:8080/docs/design/prototyper/brevtraaden-v4.html).
Valgene øverst tilhører skissen. Bytt én innstilling om gangen med samme brev åpent.
Start med B, Fjord, dobbel ring og venstrestrek.

## Runde 4 · Utkast og første krav

Etter [kartleggingen av «Mitt neste brev»](https://github.com/khjohns/endringsmeldinger/pull/3083#issuecomment-7817454737)
og sparringen om den prøver vi dette prinsippet: Handlingen har sin faste plass. Når arbeidet er
påbegynt, står utkastet på samme sted. En linje over tråden hjelper brukeren å finne tilbake.

Velg eksemplet «Utkast og første krav». Under «Visningsvalg» velger du situasjon, hvem du er, og
hvordan utkast vises. Eksemplet er fiktivt. Ankerne kan åpnes direkte eller med
`node docs/design/prototyper/lag-bilder.mjs brevtraaden-v4.html --ankre forstekrav,kravutkast,foresporsel,svarutkast,flereutkast,utkastkort,motpart`.

| Prøv | Hva vi undersøker |
| --- | --- |
| [Første krav](brevtraaden-v4.html#forstekrav) og [påbegynt krav](brevtraaden-v4.html#kravutkast) | Plassen øverst med stiplet ring går fra «Send krav om fristforlengelse» til utkastet. Linja over tråden teller ikke dette utkastet, fordi det står rett under. |
| [Byggherren har bedt om antall dager](brevtraaden-v4.html#foresporsel) | Plassen øverst faller bort, og «Svar på forespørselen» står ved forespørselen, slik unntaket i `Sporlesing.svelte` virker i dag. |
| [Svarutkast langt nede](brevtraaden-v4.html#svarutkast) | Byggherren har et utkast til svar på varselet i brev 4, i en tråd med ti oppføringer. Finner du det fra toppen? Sammenlign med «Bare ved handlingen». |
| [Flere utkast](brevtraaden-v4.html#flereutkast) og [dagens kort](brevtraaden-v4.html#utkastkort) | Tre utkast: oppdatert krav ved svaret, innlegg og registrert korrespondanse ved lenkene i hodet. Tre kort skyver tråden ned. Linja holder den på plass. |
| [Motparten](brevtraaden-v4.html#motpart) | Bytt «Jeg er». Den andre siden ser ingen av utkastene, plassen øverst eller linja. |

Det skissen ikke avgjør:

- **Utkast lagres ikke i Varden i dag.** De lever i nettleserøkta. Linja forutsetter ikke lagring, men
  «Du har 3 utkast» er bare sant i én økt til det er bygget.
- **Registrert korrespondanse har ikke stiplet ring.** Den dokumenterer noe som har skjedd.
  Utkastet står ved «Legg til korrespondanse» i hodet.
- **«Fortsett utkastet» sier ikke hvilken handling utkastet gjelder** når det står ved siden av
  «Godta svaret». Vurder «Fortsett utkastet til kravet».
- **Intern godkjenning** er holdt utenfor. Den finnes ikke i Varden.
- **Nedtoningen av andre primærknapper** mens et utkast finnes, er ikke vist.

## Runde 3 · Handlingshierarki og lesing

Etter [designgjennomgangen](https://github.com/khjohns/endringsmeldinger/pull/3083#issuecomment-7816538827)
og [forenklingene](https://github.com/khjohns/endringsmeldinger/pull/3083#issuecomment-7816539535)
prøver vi følgende regel i B. Finn først brevet handlingen gjelder. En knapp der fører
saken videre. En lenke ved det åpne brevet gjelder en bestemt opplysning. En henvisning i
tråden hjelper leseren å finne kilden. Et nyere brev om et annet spørsmål flytter ingen handlinger.

| Situasjon | Plassering i skissen | Begrunnelse |
| --- | --- | --- |
| [BF-52 med brev 5 åpent](brevtraaden-v4.html#brev5) | «Oppdater kravet» og «Godta svaret» ved svar 4 | Det er svaret som stiller parten overfor valget. Varslet i brev 5 gjelder noe annet. Begge knappene har lik vekt. |
| [BF-01 etter aksept](brevtraaden-v4.html#aksept) | «Oppdater kravet» ved krav 3 | Etter aksept er det ingen ny aksept å velge. Svaret og aksepten i brev 4 og 5 bærer enigheten. En ny kravversjon tar utgangspunkt i kravet. |
| [BF-37 uten svar](brevtraaden-v4.html#varsel) | «Oppdater påberopelse» ved påberopelsen i brev 1 | Verken de senere varslene eller den valgfrie plassholderen for et svar er kilden til handlingen. |
| [BF-52 med manglende dato](brevtraaden-v4.html#dato) | Meldingen ved krav 3 åpner brevet og setter fokus på «Oppgi når utgiftene ble kjent» | Ordlyden skiller utgiftene fra tidspunktet brevet ble sendt. |

**Avklaring om BF-01.** [BF-01 D-7](../../domenetabell/brukerforlop/BF-01.md) sier at TE
kan sende en ny kravversjon etter aksepten frem til byggherren har sendt en endringsordre
som omfatter saken. Enigheten bevares. Eksemplet gjelder tiden før en slik endringsordre.
Ved bygging må tilgjengelighet følge kjernen og koblingen til brev i
[Sporlesing.svelte](../../../src/lib/components/varden/Sporlesing.svelte). Skissen
illustrerer konkrete situasjoner. Den avgjør ingen nye vilkår for når en handling er tillatt.

**Hva som ble roligere.** Ved peker og tastaturfokus får bare det tilhørende symbolet
en lys kant. Radflaten er forbeholdt gjeldende brev og venstrestreken åpent brev.
BF-52 skiller «Oppdatert krav om vederlagsjustering» fra det første kravet.
[Søk](brevtraaden-v4.html#sok) viser søkeordet og markerer titteltreff direkte.
På bredder over 1180 px står bare brevnummeret i arkhodet. På smalere skjermer beholdes
posisjonen i utvalget. Årstall står fast, og klokkeslett er fortsatt et alternativ
under «Visningsvalg». Sjekk særlig om de like knappene oppleves som likeverdige
og om fremhevingen alene er lett nok å finne mellom lange rader.

## Til neste økt · Mitt neste brev

Fortsett i utkast-PR [#3083](https://github.com/khjohns/endringsmeldinger/pull/3083)
på grenen `codex/brevtraad-design`. Les særlig
[Fables kartlegging av den stiplede ringen](https://github.com/khjohns/endringsmeldinger/pull/3083#issuecomment-7816539147)
og de to kommentarene lenket over. Denne runden endrer ingenting ved utkast, godkjenning
eller adgangen til første krav.

1. Skill «Svar ikke registrert» fra forslaget til første krav. Kontroller at «venter på svar»
   eller tilsvarende informasjon faktisk er synlig i alle relevante tilstander og spor
   før svarraden fjernes. Skissen kan vise begge variantene i BF-37.
2. Bevar inngangen til første krav etter varsel i vederlag og frist. Prøv også unntaket
   der byggherren har bedt om antall dager. Les BF-37 U-10, BF-45 U-9 og U-15, #2610 og #2626.
3. Sammenlign dagens utkastkort med forslaget om en egen plass øverst for neste brev.
   Prøv forslag, utkast og intern godkjenning mot faktisk støttede tilstander.
   Avklar hvordan et svar hører sammen med brevet lenger ned. Vis begge parters perspektiv.
   Intern aktivitet må holdes adskilt fra sendt historikk og skjermes i datagrunnlaget.
4. Avklar om ett sted kan erstatte dagens kort uten tap av funksjoner. Dette er et åpent
   designspørsmål. Lag egne mobilutsnitt og behold utkaststatusen på PR-en.

## Runde 2 etter gjennomgangen i PR #3083

Se [vurderingen](https://github.com/khjohns/endringsmeldinger/pull/3083#issuecomment-7814777013)
og [de seks forslagene](https://github.com/khjohns/endringsmeldinger/pull/3083#issuecomment-7814777360).
Sammenlign én endring om gangen under «Visningsvalg». Ankerne under kan åpnes direkte eller med
`node docs/design/prototyper/lag-bilder.mjs brevtraaden-v4.html --ankre vederlag,aksept,moerk,fokus,par,sok,dato,tid,brev5,varsel,knapper,svar`.

| Prøv | Hva vi undersøker |
| --- | --- |
| [Aksept](brevtraaden-v4.html#aksept), [fokus](brevtraaden-v4.html#fokus) og [godkjenning](brevtraaden-v4.html#par) | Pek på ringen eller henvisningen, eller flytt tastaturfokus til en forseglet tittel eller en henvisning. Den tilhørende raden fremheves uten at det åpne brevet skifter. Sammenlign aksept av svaret i BF-01 med godkjenning av kravet i eksemplet. |
| [Påberopelse](brevtraaden-v4.html#varsel) og [egen rad](brevtraaden-v4.html#svar) | I BF-37 står «venter på svar» i datolinja. Vi prøver derfor å utelate den stiplede raden. Behold den som alternativ til vi har avklart avviket fra systemfila. Dette gir ingen ny regel om utkast. |
| [Manglende dato](brevtraaden-v4.html#dato) | Velg meldingen i brev 3 fra et annet brev. I B og C åpnes brevet og fokus flyttes til «Oppgi når utgiftene ble kjent». I A står selve handlingen i raden. I BF-37 er «Korriger når forholdet ble kjent» mer presist enn «Korriger datoen» ved sendetiden. |
| [Like knapper](brevtraaden-v4.html#vederlag), [primærknapp](brevtraaden-v4.html#knapper) og [nyeste brev](brevtraaden-v4.html#brev5) | Vi endrer vekt, men beholder rekkefølgen for å isolere virkningen. Lik vekt utfordrer #1649. Fristen står ved svaret slik BF-44 D-5 og U-16 beskriver. BF-46 tillater aksept etter fristen. Vi unngår å få knappen til å se tidsbegrenset ut. «Om 14 dager» regnes fra den faste eksempeldatoen 1. oktober 2026. |
| [Lik dato](brevtraaden-v4.html#tid) | Klokkeslett ved sammenfallende nabodatoer prøves som alternativ. Sammenlign med brevnummer alene, særlig ved 390 px. Vi utleder ingen ny status for brev 5 i BF-52. |
| [Søk](brevtraaden-v4.html#sok) | Datolinja brytes mellom ledd uten innledende skilletegn. Utdrag hentes fra én tekstdel om gangen. Kontroller at filnavn ikke blir en del av en setning. |
| [Mørk visning](brevtraaden-v4.html#moerk) | Den mørke prøvetonen #2B4040 gir 1,27:1 mot valgt flate #1C302B og 1,45:1 mot søketreff #3B5A52. Valg av lys tone er avstengt her. |

Flytting av datohandlinger fra rad til verktøylinje, bortfall av egen svarrad, lik knappvekt,
tittelregelen og endrede symboler må avklares før bygging. Alle er fortsatt designforslag.

## Hvorfor vi gjør dette

Tenk deg at du kommer tilbake til saken etter noen dager. Det siste brevet er et varsel.
Du har en akseptfrist på et tidligere svar, og det mangler en dato i kravet som svaret
gjelder. Du skal kunne oppdage begge deler mens du leser varselet. Når du velger svaret,
skal du se hvilket krav det gjelder og kunne lese hele begrunnelsen før du bestemmer deg.
Dette er situasjonen vi prøver i BF-52.

Vi vil redusere hvor mange opplysninger leseren må vurdere på nytt for hver rad.
En opplysning som virker nyttig i én rad, blir fort krevende når den gjentas gjennom
ti brev, flere versjoner av et krav og svar med ulike forutsetninger. Leseren må da
avklare om hvert beløp fortsatt gjelder, om et svar er ubetinget, og om en manglende
sum betyr at noe mangler. Denne vurderingen stjeler oppmerksomhet fra oppgaven med å
finne riktig brev. Kontraktsarbeidet krever allerede betydelig konsentrasjon.

Referansene til Apple og GNOME handler om hvor mye leseren må forholde seg til i
normalvisningen. Vi ønsker få, gjenkjennelige valg og en forutsigbar plass å finne
detaljene. Den viktigste innvendingen mot forenkling er at en ryddig skjerm kan skjule
en oppgave. Derfor er det like viktig å prøve skissen med «feil» brev åpent som å se
på den når alle relevante handlinger allerede er synlige.

**Det vi ber om innspill på** er om denne fordelingen hjelper begge parter å orientere
seg, også når de tolker saken ulikt. Vi har valgt en retning for skissen. Om brukerne
forstår den, må fortsatt undersøkes. Størrelser, ordlyd, plassering og visuell vekt i
skissen er forslag. Gjeldende vedtak og reglene i kjernen står ved lag.

## Hvor går grensen for hva vi viser?

| Når leseren spør | Hvor svaret bør finnes | Hva det betyr for utformingen |
| --- | --- | --- |
| Hvem skrev hva, i hvilken rekkefølge, og hva krever oppfølging? | Brevtråden | Stabil plassering av part, brevnummer, dato, tittel, relasjon og eventuelle frister. |
| Hva krever partene og hvor er de enige eller uenige? | «Kravet og svaret» under tråden | Beløp, oppgjørsform, poster og forbehold må kunne leses i sammenheng. Denne oversikten er utenfor skissen. |
| Hva ble faktisk skrevet, og hva fulgte med? | Brevet eller registreringen i høyrepanelet | Ordlyd, begrunnelse, filnavn, dokumentasjon og kilden til registrerte opplysninger. |
| Hva kan jeg gjøre med opplysningene i dette brevet? | Verktøylinjen til det åpne brevet | En presis lenke uten å gjenta brevteksten. Hold handlingen visuelt utenfor selve dokumentet. |

Vurder en ny linje ved å spørre om den ville fått leseren til å velge et annet brev,
oppdage en frist eller handle annerledes før brevet åpnes. Hvis svaret er nei, undersøk
først om opplysningen allerede finnes i høyrepanelet eller i «Kravet og svaret».
Hvis svaret er ja, prøv om en bedre tittel eller en kort relasjon er tilstrekkelig.

### Hvorfor vi gikk bort fra faste utdrag

Den første ideen var å la leseren skumme utviklingen ved hjelp av beløp, antall dager
og korte utdrag. BF-04 viser faren. Et subsidiært beløp på 60 000 kroner kan leses som
en ubetinget godkjenning dersom avslaget og innsigelsen som står foran beløpet, forsvinner.
Et krav om regningsarbeid kan være meningsfullt uten fast sum. En fast plass for beløp
vil da enten stå tom eller kreve enda en forklaring. Vi ville samtidig ha laget en
parallell versjon av oversikten som allerede står under tråden.

BF-37 viser den motsatte feilen. To brev fra samme part på samme dato med tittelen
«Varsel om vederlagsjustering» tvinger leseren til å åpne begge. Her kan vi skille
brevene ved å navngi det varslede arbeidet i tittelen. «Varsel om regningsarbeid»
forteller hvilket dokument jeg skal åpne. At en bestemt kravpost gjøres opp som
regningsarbeid, hører hjemme i den faglige oversikten. Dette skillet forklarer hvorfor
samme ord kan høre hjemme i en varseltittel og likevel være overflødig i en kravrad.
For flere varsler i ett brev prøver vi én felles tittel uten punktnumre (se #2500). En lang liste
over arbeider vil motvirke hensikten. Prøv også en sak der to varsler gjelder samme type arbeid.

## Hvordan de visuelle valgene henger sammen

### Fire spørsmål som må kunne få ulike svar

| Spørsmål | Signal | Hva som skal skje når jeg åpner et annet brev |
| --- | --- | --- |
| Hvor i historikken er jeg? | Rekkefølge, nummer, datolinje og tynn strek mellom partene | Rekkefølgen består. Streken følger historikken også mellom brev som ikke svarer på hverandre. |
| Hva leser jeg nå? | Mørk venstrestrek langs hele den åpne raden | Bare denne markeringen flytter seg med leseren. |
| Hva gjelder fortsatt? | Fjord-flate, fremhevet nummer og tekst på datolinja | Markeringen blir stående på de relevante brevene selv om et nyere brev åpnes. |
| Hvilke to brev viser virksom enighet? | Dobbel ring rundt begge partssymbolene og konkret relasjon i tekst | Begge ringene blir stående så lenge enigheten virker. |

Vi fjernet tidligere forbindelsesstreken fordi flere parallelle venstrerammer i radene
gjorde tråden urolig. Nå prøver vi motsatt prioritering. Den gjennomgående streken gjør
det lettere å følge skiftet mellom partene når oppføringene har ulik høyde. Vi fjerner
rammer rundt innhold og horisontale skiller mellom brevene. Vi beholder én kraftigere
strek i ytterkanten ved åpent brev. Prikken vi prøvde, kunne leses som «ulest».
En ramme rundt hele raden ville også gitt en ny avgrensning inne i Fjord-flaten.

**Forseglingen** oppstod da vi spurte om den grønne haken til høyre kunne uttrykke
forholdet mellom to brev tydeligere. En hake kan bety ferdig, godkjent eller kontrollert.
En ytre ring rundt både TE og BH gir de to oppføringene et felles kjennetegn, samtidig
som hver part beholder sitt eget symbol. Blikket kan følge én kolonne. Vi prøvde først
ringen som lesemarkør. Den er nå forbeholdt enighet, også når begge brev er lukket.
Forsegling er en visuell idé. Den innebærer ingen signering, låsing eller avslutning av saken.

Vurder symbolene mot disse tilfellene fra [designsystemet](../../../.interface-design/system.md)
og #2582 og #2910.

- Ved sammenfall mellom krav og svar er det disse to brevene som får markeringen.
- Når TE godtar et svar, er paret svaret og aksepten. I BF-01 gjelder det brev 4 og 5.
  Kravet i brev 3 får ingen ring. Tre brev på rad kan derfor handle om samme krav og ha
  ulike markeringer.
- En betinget enighet får ingen forsegling. De gjeldende brevene beholder den aktive
  flaten. Ved virksom enighet står paret på hvit flate. Når virkningen opphører, må
  historikken fortsatt kunne fortelle hva som ble godtatt.
- Hvis to par er synlige samtidig, kan fire like ringer alene ikke vise hvilke brev
  som hører sammen. Nummererte henvisninger er derfor avgjørende.

I første runde sa det fiktive paret bare «besvart i» og «svar på». Nå sier
datolinja «godkjent i brev 4» og «godkjenner kravet i brev 3». Les linjene uten
å bruke farge eller symbol og sammenlign med aksepten i BF-01.

### Hvorfor Fjord ble valgt

I BF-37 kan nesten hele tråden være gjeldende. I BF-52 kan det nyeste brevet stå på
hvit flate mens et eldre krav og svar fortsatt gjelder. Den første prototypen lysnet
bakgrunnen så mye at skillet mot andre flater nesten forsvant. Det viste at vi måtte
vurdere metning og lyshet hver for seg. Fjord gir et kjøligere preg enn den opprinnelige
grønnfargen ved omtrent samme lyshetskontrast. Det passer en arbeidsflate som også
skal kunne fremheve et avslag uten å antyde et positivt utfall.

Profilguidens dype grønn gir tyngde til handlinger og avsender, og blekk gir lesbar tekst.
Vi vurderte Salvie og en gul detalj i forseglingen. Gult trekker oppmerksomheten mot
et punkt der partene allerede er enige. I denne sammenhengen bør en frist som krever
handling være lettere å oppdage. Fjord-tonen er vårt forslag utledet fra profilen.
Grensen 1,15 gjelder skillet mellom bestemte flater i prosjektet. Tekst, knappekanter,
søk og tastaturfokus må kontrolleres separat mot bakgrunnen der de faktisk vises.

## Fire områder som trenger en ny vurdering

### 1. Datolinja skal forklare sammenhengen

Tittelen har størst visuell vekt. Linja over gir et stabilt holdepunkt for nummer, dato
og relasjon. «Brev 4  1. okt. 2026 · svar på brev 3 · godtatt i brev 5» lar leseren
følge begge retninger gjennom historikken. Prøv hva som skjer når linja brytes.
Hvilke ord kan kortes ned før det blir uklart hvem som gjorde hva? Behold henvisningene
som gjør det mulig å hoppe direkte til kilden. Vurder også om man enkelt finner tilbake.

For korrespondanse sendt utenfor løsningen kan registreringsdato og sendedato ha ulik
betydning. «Lagt til» må være synlig. En som har registrert motpartens brev, er ikke
nødvendigvis den som sendte det. En halvfylt sirkel betyr at begge registrerte dokumentet.
Den sier ingenting om hvorvidt de er enige om innholdet, datoen eller hvordan det ble sendt.

### 2. Handlingene må være synlige på riktig tidspunkt

| Variant | Hva vi vinner | Hva vi risikerer |
| --- | --- | --- |
| A · I tråden | Alle lenker kan oppdages før leseren åpner et brev. | Gjentatte korreksjonslenker konkurrerer med oppgaven som fører saken videre. |
| B · Delt | Frist og svarvalg er tilgjengelige fra historikken. Opplysninger kan rettes ved kilden. | En skjult datolenke kan bli vanskelig å finne. En kort beskjed i raden må være tilstrekkelig til at leseren åpner riktig brev. |
| C · Ved brevet | Den roligste listen og ett sted å lete etter handlinger for valgt brev. | Leseren må vite hvilket brev som skal åpnes for å oppdage hva som er mulig. |

**Hvorfor B foreløpig er valgt.** I BF-52 gjelder fristen svaret i brev 4. Når brev 5
er åpent, må leseren fortsatt kunne oppdage «Godta svaret» og «Oppdater kravet».
I brev 3 mangler en dato. Raden gir beskjed om mangelen, mens «Oppgi når utgiftene ble kjent» vises
ved det åpne brevet. I BF-37 kan «Oppdater påberopelse» føre saken videre.
«Korriger når forholdet ble kjent» gjelder en konkret opplysning i den tidligere påberopelsen.

I første utgave av B gjentok et hvitt kort over dokumentet når TE ble klar over
forholdet. Kortet skjøv brevet ned og ga en enkelt opplysning nesten like stor visuell
vekt som dokumentet. Vi beholdt lenken og fjernet gjentakelsen. Nå står brevnummer og
sendetid til venstre, datolenken ved siden av blaingen, og selve arket under. Dette
skiller handlingene i løsningen fra partens ordlyd i et allerede sendt brev.

Det gjenstår å avgjøre om plasseringen tett på sendetiden gjør datoen tvetydig.
Be en leser forklare hva som kommer til å bli endret før vedkommende klikker.
Sjekk også om primærknappen «Oppdater kravet» fremstår som en faglig anbefaling.
Når begge veier er reelle, kan lik visuell vekt være riktigere. En visuell flytting
skal verken utvide hvem som kan korrigere noe eller endre hvordan en retting dokumenteres.

### 3. Avvikende oppføringer må tåle samme struktur

- Ved et innlegg er henvisningen til kilden viktigere enn en ny statusbrikke.
- Ved retting må leseren kunne finne gjeldende dato og opphavet til endringen.
  Ved ulike opplysninger fra partene må begge kildene bevares. Se BF-49 og BF-50.
- Vis antall vedlegg i oversikten og navn ved dokumentet. Et søketreff i filnavnet
  kan gjøre selve navnet nødvendig i raden. Stanset levering kan endre hva brukeren
  gjør og må vurderes særskilt.
- Søkeutdrag skal forklare et treff mens leseren søker. Når søket lukkes, skal tråden
  igjen være kompakt. Kontroller at forbindelsesstreken ikke får et filtrert utvalg
  til å se ut som en komplett historikk.
- «Svar ikke registrert» er en opplysning om fravær. Den stiplede markøren må ikke
  få leseren til å tro at BH har sendt et nytt brev eller er forpliktet til å svare.

### 4. Luft skal vise hva som hører sammen

Uten vannrette skiller må avstanden fra datolinja til tittelen være mindre enn avstanden
til neste brev. Frist og knapper skal leses som en del av riktig oppføring også når to
naborader har samme bakgrunn. Sammenlign tre korte varsler med tråden som har vedlegg,
innlegg og rettet dato. Se om øyet finner neste brev uten at den lengste raden gjør
resten unødig luftig. Åpne et brev midt i tråden og legg merke til om raden flytter seg.

## Utgangspunkt for visuell sammenligning

| Egenskap | Verdi prøvd i skissen |
| --- | --- |
| Forbindelse og åpent brev | 1 px mellom symbolene, 3 px i venstre marg ved åpent brev |
| Avsender og ring | 32 px symbol, 3 px luft og 2 px ytre ring ved virksom enighet |
| Vertikal avstand | 16 px over og under innholdet, mindre mellom linjene i samme rad |
| Fjord | 20 % av #498876 mot hvitt, avrundet til #DBE7E4. Omtrent 1,155:1 mot #EFF6F2 |
| Sammenligning | Opprinnelig #D6E8DF og lys #EFF3F2. Den lyse ligger under prosjektets grense på 1,15:1 i #2912 |

## Oppgaver for den som vurderer

1. **BF-52** – Åpne brev 5. Finn fristen og hvor du kan godta svaret i brev 4.
   Bytt fra B til C mens brev 5 står åpent. C samler handlingene ved det åpne brevet.
   Hva blir vanskeligere å oppdage? Kan den fylte knappen tolkes som en anbefaling om
   å oppdatere kravet? Vurder to likeverdige knapper.
2. **BF-37** – Finn brevet om regningsarbeid. Korriger så datoen for når forholdet
   ble kjent. Sammenlign B med A, som legger datolenken i tråden. Kan lenken ved
   sendetidspunktet misforstås som en endring av selve brevets dato? Vurder den nye lenketeksten. Vurder om «Svar ikke registrert» trenger egen rad.
3. **Korrespondanse** – Åpne brev 4 og deretter brev 2. Forklar hvilke brev som hører
   sammen, hvem som har registrert referatet, og hvilken dato som ble rettet.
   Sammenlign ren ring, integrert hake og hake til høyre. Bytt mellom prikk og
   venstrestrek. Kan prikken forveksles med ulest? Søk etter «fundament», lukk søket og følg
   henvisningen i innlegget. Vurder luft, treffutdrag og lesbarhet på lange rader.
4. **Utenfor skissen** – Prøv også flere samtidige sammenfall, brutt enighet,
   ulike datoer oppgitt av partene, stanset levering og lange titler i demoruta.
   Kontroller mørk modus, tastatur, skjermleser, fokus, kontraster og åpning i raden
   på smal skjerm før en eventuell innføring.

Gi gjerne innspill med forløp, brevnummer, hva du forsøkte å gjøre, hva som var uklart
og den minste endringen som ville hjulpet.

## Andre alternativer og avgrensning

Vi vurderte større hake, et eget segl, gul detalj, ramme rundt valgt rad og dobbel ring
som lesemarkør. De kan gi mer visuell vekt eller konkurrere med avsendersymbolene.
Skissen prioriterer den doble ringen til sammenfall. Tidligere forslag om mer
kravinnhold i tråden og eget kort med datotekst over brevet er lagt bort.

Brevtekstene og utgangspunktet for de sju radene i BF-37 og BF-52 er hentet fra
demoruta ved `93acff449`. De tre brevene i BF-01 kommer fra demoruta på samme gren som første skisse. Korrespondanse er et fiktivt eksempel med seks oppføringer.
Alle tilstander er statiske. Skjemaer stopper ved valg av handling. Skissen viser
bare utsnitt av saken, forenkler søk og brevoppsett og prøver ingen rettsvirkninger.
Dette er et designforslag til vurdering. Det endrer ingen vedtak eller produktkode.

Se [designsystemet](../../../.interface-design/system.md) under «Brevtråden, versjon 3»
og «Farge som betyr noe», [Terminos profilguide](../termino/Profilguide.pdf),
[forrige skisse](brevtraaden-registrert.html), [BF-49](../../domenetabell/brukerforlop/BF-49.md)
og [BF-50](../../domenetabell/brukerforlop/BF-50.md).
