# Hovedlinjen mot modell 2: resultatet

24.12.2026, trinn 5, del 1 i [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462). En vurdering med prøvekode. Ingenting er vedtatt, og ingen produksjonskode er endret. Regelen står i [`hovedlinjen.md`](hovedlinjen.md), og [forventningene](forventninger-hovedlinjen.md) ble pushet i `cc83acb`, før noe ble kjørt. Konklusjonen står i kommentaren i issuet.

## Del 2: løsningen spør med en gang

Oppdragsgiver [utdypet flyten](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048487997) og [svarte på fem presiseringer](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8048528947) mens del 1 ble skrevet. Forventningene til del 2 ble pushet i `e0aa90f`, før den ble kjørt.

| | Målt (ett spor, inntil fire brev, om ikke annet står) |
| --- | --- |
| **J1, «ja»** | Løsningen spør i 3 036 av 15 006 tilfeller. Saken blir som i modell 2 i alle unntatt 44 av dem. I sett B spør den i 48 av 555, og krav, summer og dager blir like i alle |
| **J2, «ikke nå», og «ja» neste gang** | Samme sak som «ja» med en gang i 15 828 av 16 182. Avvikene kommer når det nye brevet også sier noe om forholdet eller godtar noe |
| **J3, «nei» hver gang** | Saken er som før. Den er ulik modell 2 i 3 100 av 15 006 |
| **J4, to dokumenter på rad** | Ett spørsmål til slutt gir samme sak som modell 2 i 8 024 av 8 152. Ett spørsmål for hvert var litt dårligere (7 882) |
| **J5, totalentreprenøren** | Virker for krav, trekk og påberopelse. En godtakelse av avslaget virker når skjemaet spør om hvert krav |
| **J6, stengt sak** | Ingen spørres i 1 018 av 1 018 |
| **J7, dagens kjerne** | Tok imot alle de nye brevene uten endringer |

**Eksempelet fra oppdragsgiver (J8, kjørt i kjernen):** Totalentreprenøren krever 500 000 kr 3.10. Byggherren godkjenner alt fra løsningen 12.10. Så legger byggherren til et brev fra 6.10 om at varselet kom for sent.

- Kjernen krever at et svar *fra løsningen* sier noe om varselet. Byggherren har altså sagt 12.10 at det kom i tide.
- **Modell 2 viser derfor 500 000 kr, og spør ikke.** Det siste byggherren sa om varselet, gjelder.
- **Hovedlinjen slik jeg først skrev den, spurte heller ikke.** Det var feil etter flyten. Regelen er rettet: Løsningen spør også når byggherren senere har sagt at varselet kom i tide, og viser hva de sa da.
- **«Ja»:** 0 kr, 500 000 kr hvis varselet kom i tide. Den tidligere godkjenningen vises. **«Nei»:** 500 000 kr.
- Den rettede regelen gir 3 356 spørsmål i stedet for 3 036, altså 11 % flere.

**Hva må løsningen vite om dokumentet?** Brevet det gjelder, hva det sier om hvert varsel, tallet, og dagen det ble sendt. Det registreres i dag når dokumentet legges til som krav, svar eller godtakelse (lest). To ting mangler:

- Et **trekk** kan ikke legges til som annet enn dokumentasjon (kjørt). Da vet ikke løsningen hva den skal spørre om.
- Det nye brevet må vise til det eldre og datoen for innsigelsen. Totalentreprenøren kan alt gjøre det for et krav (OV-U123 punkt 19). Jeg fant ikke noe felt for byggherrens innsigelse.

Er dokumentet bare dokumentasjon, også når motparten la det til, kan løsningen bare informere.

## Slik er de prøvd likt

Én felles leser leser en liste brev. Modell 2 gir den brevene sortert etter dagen. Hovedlinjen gir den i sin egen rekkefølge. Forskjellen mellom modellene er altså bare rekkefølgen og spørsmålene, ikke reglene.

**Leseren stemmer med kjernen.** Hver hovedlinje ble også kjørt i *dagens kjerne uten endringer*, og modell 2 i prøvekjernen sin:

| | Hovedlinjen i dagens kjerne | Modell 2 i prøvekjernen |
| --- | --- | --- |
| Alle forløp med inntil tre brev, ett spor | 976 av 976 like | alle like, unntatt 14 der forholdet er påberopt på nytt |
| To av 24 deler av forløpene med fire brev | 3 209 av 3 209 | 4 380 av 4 381 |
| Det tredje brevsettet, sett B, begge sporene | 1 962 av 1 968 | 2 032 av 2 038 |

De seks i hver av de siste er av samme slag: et krav sendt etter at avslaget var godtatt. Begge modellene virker altså. Valget avhenger av hva partene ser og må gjøre.

## De navngitte forløpene

Alle forløpene fra forventningene i den [felles leseren](resultater/hovedlinjen/forloepene.txt) ga ventet svar. D07, C3 (samme dag), C4 og V1b–c er ikke kjørt for hovedlinjen, bare vurdert etter regelen.

## Den uttømmende kjøringen

Forløpene fra `tell.ts`, i alle rekkefølger de kan legges til. Alle forløp telles likt, så prosentene sier ikke hvor ofte noe skjer i virkeligheten.

| | Ett spor, 5 brev | Ett spor, 4 | To spor, 4 | To varsler, 4 |
| --- | --- | --- | --- | --- |
| Forløp | 142 197 | 8 192 | 17 240 | 44 960 |
| Rekkefølger med et eldre brev | 4 686 606 | 69 651 | 174 165 | 289 779 |
| Bare ett eldre brev, lagt til sist | 357 238 | 15 006 | 33 558 | 80 838 |
| … der modellene viser ulik sak | 21 % | 21 % | 15 % | 23 % |

- **Endringsordren** ga de samme tallene for det som skjer før den er sendt. Etterpå er modellene like, for saken er stengt.
- **To kravposter** er ikke kjørt for seg. Svarskjemaet krever svar på alle postene, så tallene følger hverandre. «To varsler» prøver to innsigelser i samme spor, som er det to kravposter kan gi.
- **Samme dag:** Modell 2 viser «ikke avklart» i 29 % av forløpene med to brev samme dag.
- **Det tredje brevsettet, sett B** er nærmest en vanlig sak: Brevene går gjennom løsningen, og ett eller to legges til senere. Modellene viser ulik sak i 49 av 500 forløp (90 av 1 092 rekkefølger).

**Hva slags brev de er uenige om** (ett spor, fire brev, ett eldre brev sist, 3 100 tilfeller): et krav 1 022, en innsigelse eller et frafall 872, en påberopelse 456, et trekk 358, et tall i svaret 184, svaret på forholdet 130, og en godtakelse av svaret på forholdet 78.

### Målingene mot forventningene

| | Ventet | Målt |
| --- | --- | --- |
| U1 | 10–40 % ulike | 21 % |
| U2 | A og C slipper aldri inn feil | Rett etter at prøven ble rettet. B slapp inn feil i 1 644 av 4,7 millioner, alle med to nye påberopelser |
| U3 | Alltid et skjema å svare i | Ja. De som ikke spørres, har alt sagt noe nyere. Forskjellen er da bare om kravet vises som «falt bort» |
| U4 | Ikke alltid lik modell 2 etter «står» | Ulik i 108 av 15 006. De fleste gjelder et godtatt avslag, og ofte bare merkingen av det |
| U5 | Det betyr noe at motparten sender først når de godtar noe | I 40 av 17 418, og alle er godtakelser |
| U6 | Hovedlinjen endrer aldri noe som sto | **Feil forventning.** 972 av 15 006, mot 3 226 i modell 2. Brevet er da det nyeste i sporet, men ikke i saken. En godtakelse forsvant aldri (modell 2: 120) |
| U7 | Høyst tre slag spørsmål | **Feil forventning.** Sju slag, men høyst to spørsmål i ett skjema |
| U8 | Under halvparten «ikke avklart» | 29 % |

**Prøven ble rettet fire ganger etter første kjøring.** Setning 7 satte brevet rett før svaret i stedet for der datoen sier. To spørsmål om samme svar ble to brev. Og skjemaet spurte om et krav parten alt hadde gitt opp. I del 2 ble den endret til å spørre om hvert krav når det finnes et krav som er nyere enn godtakelsen av avslaget. Den første rettingen endrer regelen, de andre bare spørsmålene.

## Fem eksempler der modellene er uenige

TE er totalentreprenøren og BH er byggherren. Datoene er i oktober. «Taper» er den som står dårligst i det løsningen viser, ikke etter kontrakten.

| | Det som skjer | Modell 2 viser | Hovedlinjen viser | Hvem taper |
| --- | --- | --- | --- | --- |
| 1 | TE krever 20 dager 3.10. BH godkjenner 10 dager 12.10 i en e-post som ikke nevner varselet. 20.10 legger BH til e-posten fra 6.10: Varselet kom for sent | 0 dager, 10 hvis varselet kom i tide | 10 dager, til BH sier at innsigelsen står | M2: TE, uten at noen har sendt noe. H: BH, hvis de ikke svarer |
| 2 | TE krever 500 000 kr 3.10. BH godkjenner 300 000 kr 5.10, og TE godtar 7.10. BH legger til en e-post fra 6.10 med 100 000 kr | 100 000 kr, ikke godtatt | 300 000 kr, godtatt, til BH sender et nytt svar | M2: TE. H: BH |
| 3 | TE krever 500 000 kr 3.10. BH avslår forholdet 5.10, men 300 000 kr hvis det gir rett. BH sier ja til forholdet 15.10. TE legger til en e-post fra 8.10 som godtar avslaget | Kravet er falt bort | 300 000 kr, til TE sier at kravet er gitt opp | M2: TE. H: BH, fordi TE kan svare at det ikke er det |
| 4 | TE krever 20 dager 3.10. BH: For sent, ellers 20 dager 6.10. TE legger til en e-post fra 4.10 med krav om 25 dager | 25 dager venter på svar, og BH må svare på nytt | 0 dager, 20 hvis varselet kom i tide | M2: BH. H: TE, som må sende kravet på nytt |
| 5 | TE krever 500 000 kr og 10 dager 3.10. BH avslår forholdet 5.10, og TE godtar avslaget 7.10. BH legger til en e-post fra 6.10 med ja til forholdet | Kravene står | Kravene er falt bort. Når BH bekrefter, må TE likevel sende dem på nytt | H: TE |

I eksempel 1 må svaret 12.10 være sendt utenfor løsningen. Fra løsningen må byggherren si noe om varselet, og da er modellene like til byggherren svarer (J8).

Alle fem er kjørt i den felles leseren, 1 som D01, 2 som C2b, 3 som D03, 4 som V3e og 5 som V1d.

## Det sterkeste argumentet mot hver

**Mot hovedlinjen:** Den kan vise tall begge partene vet er ufullstendige. I eksempel 1 har byggherren gjort innsigelsen 6.10 og lagt den inn i saken, men summen og fristen sier noe annet til byggherren sender noe mer. Byggherren har alt svart og har ingen grunn til å sende noe. Kontrakten venter ikke på skjemaet. **Svaret på det:** Løsningen spør med en gang brevet legges til. Problemet gjelder da bare når byggherren svarer «ikke nå», og totalentreprenøren ser merknaden så lenge.

**Mot modell 2:** En part kan endre det motparten har bygget på, uten å sende noe. I eksempel 2 har totalentreprenøren godtatt 300 000 kr i et brev fra løsningen. Etterpå viser saken 100 000 kr, og brevet passer ikke lenger med saken. En beskjed med før og etter sier fra, men hindrer det ikke.

**Er tankegangen bak hovedlinjen feil?** Nei. Løsningen har alt det samme prinsippet for datoen til et varsel: Et svar byggherren alt har gitt, står, og den nye opplysningen er premiss for nye svar (OV-U123 punkt 18, MM-U63). Men fire ting i forslaget holder ikke slik det er sagt:

1. **«Registrerte brev som viser bakover, påvirker ikke krav og svar»** er for bredt. Er brevet eldre enn noe annet i *saken* (lesning A), blir modellene ulike i 45 % av tilfellene, mot 21 % når det gjelder *sporet* (lesning B). Et fristkrav byggherren ikke har svart på, ville for eksempel ikke vises som krav fordi byggherren svarte om vederlaget.
2. **Én generell merknad** holder ikke. I sett B står noe ved siden av i 512 av 1 092 rekkefølger, men bare i 73 er det noe å svare på. En merknad som nesten alltid er uten betydning, blir ikke lest.
3. **Ett spørsmål per brev** holder ikke. Godtok totalentreprenøren avslaget, må skjemaet spørre om hvert krav for seg. Ellers faller også et krav som er sendt eller godtatt etterpå.
4. **«Bare den som skrev brevet, avgjør»** betyr at totalentreprenøren kan svare at en godtakelse de har sendt, ikke står. Byggherren ser brevet og kan si seg uenig, men saken viser det totalentreprenøren sier. Modell 2 har ikke det problemet når brevet først er lagt til.

## Grensene, med anbefaling

| Grensen | Anbefaling | Grunnlag |
| --- | --- | --- |
| Hva er «bakover»? | Eldre enn det siste brevet **i samme spor**. En godtakelse av avslaget sammenlignes også med kravene | Kjørt, A, B og C |
| Et eldre krav eller varsel som gir en tidligere dato | Endrer ikke kravet, men datoen er premiss når byggherren svarer neste gang, som i dag | Lest: OV-U123 punkt 15, 18 og 19. Prøven tar det ikke med |
| Alt er sendt på e-post og legges til samlet | Sorteres til det første brevet er sendt fra løsningen. Uten sortering blir 378 av 2 490 rekkefølger i sett A ulike modell 2 | Kjørt. Kjernen tar imot at det første brevet er lagt til |
| Hvem spørres | Den som skrev brevet, om hvert krav og hver innsigelse. Motparten ser det | Vedtas i trinn 6 |
| Motparten sender først | Går greit. Spørsmålet står. 40 av 17 418 ble ulike | Kjørt |
| Motparten svarer på et brev ved siden av | Brevet går inn | Kjørt. Uten det skjules et svar byggherren har gitt (V3a) |
| Endringsordren | Skjemaet viser totalentreprenørens brev som ikke er regnet med, men stopper ikke. Etterpå kan ingen spørres, og totalentreprenøren må starte en ny sak | Kjørt i leseren. Skjemaet er ikke bygget |
| En rettet dato | Flytter ikke et brev på hovedlinjen. Et brev ved siden av går inn når det med riktig dato er det nyeste | D06 kjørt. V1b og V1c er vurdert |
| Et brev legges til mens motparten fyller ut skjemaet | Kravet og svaret er de samme, så skjemaet kan sendes. Merknaden må vises før sending. I modell 2 kan saken ha endret seg under skjemaet | Følger av regelen. Serveren er ikke kontrollert |
| To brev samme dag | Den som legger til, sier hvilket som kom først. Ellers står det ved siden av | Vurdert |

**Merknaden** må stå der tallet står: i saken, ved summen og fristen, i sakslisten og i nye brev. Forslag til tekst, ikke godkjent:

- I saken: «Byggherrens brev av 6. oktober er lagt til 20. oktober, men er ikke regnet med i dagene. Merknaden endrer ingen frister for å svare.»
- I sakslisten: «1 brev er ikke regnet med»
- I et nytt brev: «Byggherrens brev av 6. oktober ble lagt til 20. oktober og er ikke regnet med i dette brevet.»

Den vises bare når avsenderen har noe å svare på. Andre eldre brev står i tidslinjen med datoen.

**De uttrykkelige valgene i tillegget:** Kravene faller bort bare når totalentreprenøren sier det om hvert krav. Innsigelsen må byggherren alt ta stilling til i hvert svar fra løsningen. Rekkefølgen samme dag oppgis av den som legger til. Virkningen vises før brevet lagres, med tilbud om å sende det nye brevet da.

## Hva må endres

| | Hovedlinjen | Modell 2 |
| --- | --- | --- |
| **Kjernen** | Ett steg som finner hovedlinjen, før dagens regler leser den. Prøven er 76 linjer utenfor kjernen, med spørsmålene | 454 linjer i prøven, i kommandoene, lesereglene og alle tre sporene |
| **Skjema og visning** | Mest arbeid her: spørsmålene i fire skjemaer, merknaden og tilbudet om å sende med en gang. Ikke målt | Beskjeden med før og etter, og «ikke avklart». Ikke målt |
| **Røde kjernetester** | 187 av 4 610. Prøven avviser alle eldre brev, så tallet er en øvre grense | 128, og 20 vakttester |
| **Lagret format, før B-17** | Svaret på hvert spørsmål i det nye brevet: hvilket brev, hvilket standpunkt, står eller står ikke. Henvisningen til det eldre brevet og datoen. Rekkefølgen samme dag | Ingenting nytt, men `erstatter`, `paaberopelse` og vurderingen må regnes ut og ikke leses |
| **Kan slettes** | Reglene for krav og svar «utenfor rekken». Rundt 90 steder i kjernen nevner dem. Anslag: 300–500 linjer | Omtrent det samme |

**Datamodellen holder.** Hendelsesloggen har alt som trengs for å finne hovedlinjen: når brevet ble lagt til, dagen det ble sendt, og hva det viser til. «Ved siden av» regnes ut og lagres ikke. Svaret må lagres slik parten *sa* det, altså «innsigelsen står», og ikke bare som et nytt tall, ellers gjentas funn 1 i [#3425](https://github.com/khjohns/endringsmeldinger/issues/3425#issuecomment-8021148593). Registreringen som dokumentasjon (OV-U123 punkt 2–4) er mye av det som trengs. Forskjellen er at skjemaet er fylt ut, så løsningen vet hva den skal spørre om.

**Sorteringen før det første brevet fra løsningen** trenger litt av det modell 2 bygger. Den er den dyreste setningen i regelen. Legger parten alltid til brevene i datorekkefølge, trengs den ikke.

**Tidligere svar og vedtak hovedlinjen endrer** (lest, ikke uttømmende):

- «Et eldre brev legges til: Gjelder fra dagen det ble sendt» i bildet på tvers.
- Svar A om det frafalte kravet: Kravet faller først når totalentreprenøren sier at godtakelsen står.
- «Ikke avklart» for to brev samme dag.
- OV-U123 punkt 5, 15 og 16, OV-U118 og OV-U146 punkt 1. OV-U123 punkt 17 og 18 og MM-U63 kan trolig stå. Det gjør de ikke alle i modell 2.

## Likt i begge

Et brev gjelder brevet det viser til. En innsigelse står til byggherren gir den opp eller totalentreprenøren godtar den. Totalentreprenøren kan godta byggherrens beløp etter et bortfall. Endringsordren stenger saken. Dette kan bygges uansett hvilken modell som velges.

**De to spørsmålene i [overleveringen](overlevering.md):** Det første, C3b, faller bort for eldre brev, fordi totalentreprenøren svarer for hvert krav. Det står for brev sendt i rekkefølge: Dagens kjerne avviser at 300 000 kr godtas 8.10 når avslaget ble godtatt 7.10 (kjørt). Det andre, C4, er uavhengig av modellen.

## Ikke kontrollert

Serveren, skjemaene, visningen og brevteksten. Hovedlinjen er ikke bygget i kjernen: Prøven finner den utenfor og gir den til dagens kjerne. De 62 røde testene som ikke direkte gjelder et eldre brev, er ikke lest hver for seg. Antallet linjer som kan slettes, er et anslag. Bare varselet etter punkt 33.4 er med i den uttømmende kjøringen mot kjernen. Trekk kan ikke legges til i kjernen, så de er bare med i leseren.
