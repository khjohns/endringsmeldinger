# Røde kjernetester i modell 2

341 av 5 076 var røde med utgave d i målingen. De som står igjen etter endringene i `modell-2.diff`, er sortert ved å lese testnavnet og feilen. Bare noen er lest helt ut. «utenfor rekken» er et begrep i dagens kjerne for et brev som er lagt til etter et nyere.

## Vakt mot prøvekode i kjernen: 12

- `arkitektur.test.ts` kjernen er ren kode (B-14) tester/ledd-for-ledd.test.ts importerer ingenting utenfor kjernen
- `arkitektur.test.ts` kjernen er ren kode (B-14) tester/moteksemplene.proeve.test.ts importerer ingenting utenfor kjernen
- `arkitektur.test.ts` kjernen er ren kode (B-14) tester/rekkefoelgenproeve.test.ts importerer ingenting utenfor kjernen
- `arkitektur.test.ts` kjernen er ren kode (B-14) tester/rekkefoelgenproeve.ts importerer ingenting utenfor kjernen
- `arkitektur.test.ts` reglene leser bare det LESBART tillater (#308, #329) LESBART har ingen sted som ikke leser feltene
- `arkitektur.test.ts` reglene leser bare det LESBART tillater (#308, #329) kommandoer/skriving.ts
- `arkitektur.test.ts` reglene leser bare det LESBART tillater (#308, #329) spor/frist/frysing.ts
- `arkitektur.test.ts` reglene leser bare det LESBART tillater (#308, #329) spor/frist/kommando.ts
- `arkitektur.test.ts` reglene leser bare det LESBART tillater (#308, #329) spor/vederlag/kommando.ts
- `arkitektur.test.ts` reglene leser bare det LESBART tillater (#308, #329) utledning/etterdagen.ts
- `arkitektur.test.ts` reglene leser bare det LESBART tillater (#308, #329) utledning/gjeldende.ts
- `arkitektur.test.ts` reglene leser bare det LESBART tillater (#308, #329) utledning/utled.ts

## Prøvekoden mangler noe: 42

- `blanketten.test.ts` henvisningene til andre brev har en kilde i saken (BL-20, #3168) parten fastholder og endrer bare sitt eget standpunkt (BL-19)
- `blankettforhold.test.ts` forholdet i brevene om vederlaget og fristen innsigelsen etter punkt 32.2 har brevet den sto i som kilde når svaret etter er taust (BH)
- `blankettforhold.test.ts` forholdet i brevene om vederlaget og fristen innsigelsen etter punkt 32.2 har brevet den sto i som kilde når svaret etter er taust (TE)
- `bortfallet.test.ts` aksepten av avslaget er lagt til i ettertid (OV-U144 punkt 4, OV-U146 punkt 1) et krav lagt til etter aksepten. SL-10: sendt før aksepten, er kravet registrert og falt bort
- `bortfallet.test.ts` trekket (OV-U144 punkt 2 og 3, OV-U123 punkt 3) et krav lagt til etter trekket av påberopelsen: sendt før trekket, er kravet registrert og falt bort (DT-08, SL-10)
- `brukerforloep.test.ts` brukerforløpene i minnet BF-49
- `brukerforloep.test.ts` brukerforløpene i minnet en omstart gir samme journal, med samme ID-er og tidsstempler
- `brukerforloep.test.ts` brukerforløpene i minnet journalen ved et kontrollpunkt er begynnelsen av hele journalen
- `brukerforloep.test.ts` vakttestene for brukerforløpene dekningsoversikten og startjournalene stemmer med forløpsfilene
- `brukerforloep.test.ts` vakttestene for brukerforløpene startjournalene har den faste regelversjonen, ikke kjernens (#2294)
- `fristvarselsvar.test.ts` byggherrens standpunkt til varselet etter punkt 33.4 før et nytt svar på det (VS-U96 punkt 33 og 34, OV-U123) #2763 1: innsigelsen gitt opp i S2 og gjentatt i en revisjon oppgitt sendt før S2, er gitt opp, og «i tide» står med S2
- `fristvarselsvar.test.ts` byggherrens standpunkt til varselet etter punkt 33.4 før et nytt svar på det (VS-U96 punkt 33 og 34, OV-U123) #2763 1: innsigelsen gjentatt i en revisjon oppgitt sendt før svaret den erstatter, står med revisjonen, som ble sendt først
- `henvisningen.test.ts` leseren og utledningen av henvisningen (MM-U2) en henvisning etter at påberopelsen er besvart, gjør saken ikke forstått
- `henvisningen.test.ts` leseren og utledningen av henvisningen (MM-U2) en henvisning som gjelder en annen versjon enn påberopelsen svaret regnes mot, gjør saken ikke forstått
- `henvisningen.test.ts` leseren og utledningen av henvisningen (MM-U2) en henvisning som gjelder noe annet enn en påberopelse, gjør saken ikke forstått
- `innsamlingen.test.ts` innsigelsen når svarene legges til i en annen rekkefølge enn de ble sendt (VS-U111, VS-U112) VS-U111: et nytt svar lagt til med en dag før svaret det erstatter, etter punkt 33.4: brevet viser til innsigelsen i brevet sendt først
- `innsamlingen.test.ts` innsigelsen når svarene legges til i en annen rekkefølge enn de ble sendt (VS-U111, VS-U112) VS-U111: et nytt svar lagt til med en dag før svaret det erstatter, etter punkt 34.1.2: brevet viser til innsigelsen i brevet sendt først
- `journalsett.test.ts` de faste journalene (#1058) 3280.jsonl: utledningen sier det samme om sakene som før (ellers: journalsett.ts --les-paa-nytt, og si i PR-en hvilke saker som leses annerledes og hvorfor)
- `journalsett.test.ts` en endret regel gjør ikke en gammel sak uforståelig (MM-U60 punkt 1 og 2, #3434) når punkt 32.2 krever aldri varsel
- `journalsettformene.test.ts` formene i de faste journalene (#1058) hver form kjernen skriver nå, står i en fast journal (ellers: journalsett.ts --legg-til <issuenummer>)
- `kravdatoen.test.ts` kravet lagt til mot datoen i påberopelsen (VS-U122) kravet kontrolleres mot datoen etter korrigeringen av påberopelsen (MM-U59 punkt 10)
- `kravdatoen.test.ts` påberopelsen lagt til mot datoen den selv oppgir (#2926, VS-U58, VS-U117) en nyere versjon av påberopelsen lagt til avvises før datoen etter korrigeringen, og påberopelsen tilbys ikke den dagen
- `kravpostene.test.ts` kravpostene i vederlagskravet (OV-U115 punkt 19–22, KA-U53, KA-U56, #1663) en lagret kravversjon som gir P1 en annen betegnelse, gjør saken ikke forstått (MM-U2)
- `kravpostene.test.ts` svaret på en kravpost etter en beregningsregel (KA-U54, KA-U64, KA-U68, KA-U69, KA-U71, OV-U115 punkt 5, #1663) VS-U63: en innsigelse etter punkt 34.4 i et svar lagt til utenfor rekken står, også når et svar fra løsningen sendt senere ikke sier noe (VS-U77 punkt 12, OV-U103)
- `kravpostene.test.ts` svaret på en kravpost etter en beregningsregel (KA-U54, KA-U64, KA-U68, KA-U69, KA-U71, OV-U115 punkt 5, #1663) VS-U63: gjentar et svar lagt til innsigelsen etter punkt 34.4 og gir et annet sendt samme dag den opp, er rekkefølgen ukjent, og innsigelsen kan gis opp (OV-U104)
- `kravpostene.test.ts` svaret på en kravpost etter en beregningsregel (KA-U54, KA-U64, KA-U68, KA-U69, KA-U71, OV-U115 punkt 5, #1663) et lagret svar med et beløp for en kravpost etter en beregningsregel er ikke forstått, også uten standpunktet til oppgjørsformen (OV-U115 punkt 5)
- `kunnskapsdatoen.test.ts` totalentreprenørens siste opplysning når datoen står i flere brev (VS-U85, D-7 i BF-48) datoen i kravet står når et varsel lagt til senere blir det første varselet, og det egne brevet viser da til det varselet (VS-U85, VS-U86 punkt 9)
- `kunnskapsdatoen.test.ts` totalentreprenørens siste opplysning når datoen står i flere brev (VS-U85, D-7 i BF-48) et varsel lagt til etter at datoen er oppgitt, kan ha datoen det oppga, men endrer ikke den siste opplysningen
- `lestmed.test.ts` merknaden om endrede regler leser innsigelsene svaret ble lest med (MM-U69, #2751) de lagrede innsigelsene er dem i saken før brevet, og merknaden vises ikke, for hvert svar i brukerforløpene
- `registrering.test.ts` et svar lagt til fryses med svaret på forholdet utenfor rekken som var gjeldende da det ble sendt (OV-U98, OV-U103, arbeidsvalget 16.11 i #2090) #342: et vederlagssvar lagt til fryses, vises og merkes med svaret på påberopelsen det viser til
- `registrering.test.ts` et svar sendt før byggherrens gjeldende svar på kravversjonen står utenfor rekken (OV-U103) kommandoen godtar et svar sendt før det gjeldende med revisjonsskjemaet, uten erstatter
- `registrering.test.ts` leseren godtar bare et svar regnet mot en påberopelse i rekken (#2764 rad 8) et svar regnet mot en påberopelse utenfor rekken gjør saken ikke forstått (#342, OV-U102)
- `rekkefoelgen.test.ts` svaret sendt mellom aksepten av avslaget og en ny påberopelse (#3392, OV-U143) er ikke forstått når det viser til påberopelsen før den nye og er sendt etter den (MM-U2)
- `revisjonen.test.ts` et frafall fra appen kan følges av et avslag (MM-U34 punkt 7, GR-U17, GR-U20, #510) hver grunn i kontrollen mot journalen før brevet (MM-U43 punkt 6, #669) en aksept av et svar med registrert enighet (GR-U8)
- `revisjonen.test.ts` et frafall fra appen kan følges av et avslag (MM-U34 punkt 7, GR-U17, GR-U20, #510) hver grunn i kontrollen mot journalen før brevet (MM-U43 punkt 6, #669) en aksept av et svar på et krav som er falt bort (MM-U43, OV-U144)
- `revisjonen.test.ts` et frafall fra appen kan følges av et avslag (MM-U34 punkt 7, GR-U17, GR-U20, #510) hver grunn i kontrollen mot journalen før brevet (MM-U43 punkt 6, #669) en revisjon av et svar uten virkning (MM-U43 punkt 6)
- `revisjonen.test.ts` et frafall fra appen kan følges av et avslag (MM-U34 punkt 7, GR-U17, GR-U20, #510) hver grunn i kontrollen mot journalen før brevet (MM-U43 punkt 6, #669) et innlegg som viser til svaret uten virkning i stedet for brevet, viser ikke til noe det kan gjelde (MM-U47 punkt 2, MM-U43 punkt 6)
- `sammekorrespondanse.test.ts` henvisningen i varselet i kravskjemaet (OV-U131, #2609) varselet etter punkt 33.4 i fristkravet viser til byggherrens registrering, og tråden viser korrespondansen én gang (OV-U131, OV-U132)
- `sammekorrespondanse.test.ts` henvisningen i varselet i kravskjemaet (OV-U131, #2609) varselet for en kravpost i vederlagskravet viser til byggherrens registrering (OV-U131, OV-U132)
- `sammekorrespondanse.test.ts` hva henvisningen virker på (OV-U132) avsenderen retter sin registrering med valget (OV-U99 punkt 2): henvisningen gjelder den siste i kjeden, og motpartens regnes ikke lenger med
- `sammekorrespondanse.test.ts` hva henvisningen virker på (OV-U132) når avsenderens registrering har virkning, regnes motpartens ikke lenger blant korrespondansen løsningen ikke vurderer; kontrollsak: uten henvisningen regnes den med
- `svaret.test.ts` svaret (LV-U4 punkt 4 og 5, GR-U14) MM-U2, KA-U74: et lest fristsvar med dagene for en annen frist enn i kravet gjør saken ikke forstått

## Vedtatt regel om et eldre brev, som modellen endrer (OV-U143, OV-U146 punkt 1): 4

- `bortfallet.test.ts` aksepten av avslaget er lagt til i ettertid (OV-U144 punkt 4, OV-U146 punkt 1) SL-12: har byggherren svart på forholdet på nytt etter aksepten, faller ingen krav bort
- `bortfallet.test.ts` aksepten av avslaget er lagt til i ettertid (OV-U144 punkt 4, OV-U146 punkt 1) SL-25: har byggherren bare svart på vederlagskravet, står det med svaret, og fristkravet faller bort
- `bortfallet.test.ts` saken er åpen så lenge noe står (OV-U147) var det nye avslaget alt sendt da aksepten av det forrige ble lagt til, faller ingen krav bort (OV-U146 punkt 1)
- `innsigelsesregelen.test.ts` en e-post om et krav på 80 000 kr legges til (IM-23 til IM-32) IM-32 (lesning 6): et eldre brev med innsigelsen legges til etter enigheten, og enigheten står

## Testen bygger på at et eldre krav eller svar står «utenfor rekken»: 69

- `eldrekrav.test.ts` en frist som er registrert etter et brev (OV-U118, KA-U79) et brev sendt før fristen ble registrert, kan angi den med navnet
- `eldrekrav.test.ts` en påberopelse sendt før den siste (OV-U121, OV-U122) kontrollsak: når opplysningen er korrigert til en dato før brevet, tas det imot (OV-U122)
- `eldrekrav.test.ts` et eldre vederlagskrav som varsel for en kravpost (OV-U120) byggherren ser brevet og dagen det ble sendt som varselet for P1 (OV-U120, D-15 og U-15 i BF-49)
- `eldrekrav.test.ts` et eldre vederlagskrav som varsel for en kravpost (OV-U120) en lagret versjon som viser til et annet varsel for P1 enn brevet før den, gjør saken ikke forstått (OV-U120, MM-U2)
- `eldrekrav.test.ts` et eldre vederlagskrav som varsel for en kravpost (OV-U120) får P1 justerte enhetspriser i en senere kravversjon, gjelder innsigelsen etter punkt 34.4 ikke varselet etter punkt 34.3.3 (VS-U137 punkt 1)
- `eldrekrav.test.ts` et eldre vederlagskrav som varsel for en kravpost (OV-U120) har brevet P1 med regningsarbeid, sier den neste versjonen at varselet ble gitt i brevet, ikke at kravet er varselet (OV-U120, VS-U49)
- `eldrekrav.test.ts` et eldre vederlagskrav som varsel for en kravpost (OV-U120) innsigelsen i et svar før brevet ble lagt til, må byggherren ta stilling til når det eldre kravet blir varselet (VS-U137 punkt 5 og 6)
- `eldrekrav.test.ts` et eldre vederlagskrav som varsel for en kravpost (OV-U120) svarer byggherren nei etter at varselet for P1 ikke er registrert lenger, gjelder innsigelsen ikke P1, og brevet viser til brevet den sto i (VS-U137 punkt 5 og 12)
- `eldrekrav.test.ts` et eldre vederlagskrav som varsel for en kravpost (OV-U120) uten registrert varsel for P1 sier svaret at totalentreprenøren ikke varslet før arbeidet ble igangsatt (LV-U109, OV-U120 vilkår 3)
- `eldrekrav.test.ts` et eldre vederlagskrav som varsel for en kravpost (OV-U120) viser P1 i et annet eldre krav til et varsel etter punkt 34.3.3, er det eldre kravet med regningsarbeid varselet etter punkt 34.4 (OV-U120 vilkår 3, VS-U96 punkt 2, #3411)
- `eldrekrav.test.ts` et eldre vederlagskrav som varsel for en kravpost (OV-U120) viser P1 i et annet eldre krav til et varsel, er det første eldre kravet ikke varselet (OV-U120 vilkår 3)
- `eldrekrav.test.ts` et fristkrav sendt før det siste (OV-U118) et brev uten den andre fristen, sendt før kravet som tok den med, tas imot med fristen som har stått i sporet
- `eldrekrav.test.ts` et vederlagskrav sendt før det siste prøves mot kravversjonene sendt før det (OV-U118) et brev uten Montering, sendt før kravet som tok den med, tas imot og står utenfor rekken
- `eldrekrav.test.ts` et vederlagskrav sendt før det siste prøves mot kravversjonene sendt før det (OV-U118) kontrollsak: et brev sendt før Montering ble tatt med, prøves ikke mot den
- `eldrekrav.test.ts` et vederlagskrav sendt før det siste prøves mot kravversjonene sendt før det (OV-U118) sier brevet at Montering trekkes, tas det imot, og trekket registreres som brevet sier
- `eldrekrav.test.ts` kravpostene i et vederlagskrav sendt før det siste (OV-U119) Riving er P1, og Stillas får en ny betegnelse i sporet
- `eldrekrav.test.ts` kravpostene i et vederlagskrav sendt før det siste (OV-U119) en senere kravversjon kan utelate Stillas uten trekk, eller ta den med som P3
- `eldrekravretting.test.ts` K2 rettes til en dag etter K3 (MM-U63, OV-U120, #2509) er K3 varselet for P1 i brevet med den neste versjonen
- `eldrekravretting.test.ts` K2 rettes til en dag etter K3 (MM-U63, OV-U120, #2509) er K3 varselet for P1 i visningen, med datoen som gjelder
- `eldrekravretting.test.ts` K2 rettes til en dag etter K3 (MM-U63, OV-U120, #2509) kontrollsak: rettes K3 i stedet til en dag etter K2, er K2 fortsatt varselet
- `eldrekravretting.test.ts` K2 rettes til en dag etter K3 (MM-U63, OV-U120, #2509) kontrollsak: uten rettingen er K2 varselet
- `eldrekravretting.test.ts` K2 rettes til en dag etter K3 (MM-U63, OV-U120, #2509) lesningen av varslene i vederlaget har K3 som varselet for P1, ikke K2 (G-1 i BF-52)
- `eldrekravretting.test.ts` byggherren må ta stilling når et eldre krav er varselet etter rettingen (VS-U137 punkt 5 og 6) et svar som legges til, sendt før rettingene, leser påberopelsen før K2 uten dem (A3 i #2509)
- `eldrekravretting.test.ts` byggherren må ta stilling når et eldre krav er varselet etter rettingen (VS-U137 punkt 5 og 6) innsigelsen etter K2 må byggherren ta stilling til når K2 rettes til en dag etter K3
- `eldrekravretting.test.ts` byggherren må ta stilling når et eldre krav er varselet etter rettingen (VS-U137 punkt 5 og 6) innsigelsen før K2 må byggherren ta stilling til, også når et senere krav viser til et varsel for P1
- `eldrekravretting.test.ts` byggherren må ta stilling når et eldre krav er varselet etter rettingen (VS-U137 punkt 5 og 6) kontrollsak: et svar fra løsningen etter rettingen regner den med etter rekkefølgen i saken
- `eldrekravretting.test.ts` byggherren må ta stilling når et eldre krav er varselet etter rettingen (VS-U137 punkt 5 og 6) kontrollsak: et svar lagt til, sendt samme dag som rettingen, regner den med (OV-U104), og byggherren må ta stilling når K3 er varselet
- `eldrekravretting.test.ts` byggherren må ta stilling når et eldre krav er varselet etter rettingen (VS-U137 punkt 5 og 6) kontrollsak: rettes K2 og K3 til en dag etter kravet, står påberopelsen før dem igjen mot kravet
- `eldrekravretting.test.ts` et eldre krav rettet til en dag etter kravversjonen som ellers er varselet (A1 og A2 i #2509) kontrollsak: uten rettingen er K2 varselet for P1 i K4
- `eldrekravretting.test.ts` et eldre krav rettet til en dag etter kravversjonen som ellers er varselet (A1 og A2 i #2509) står K2 fortsatt utenfor rekken, saken er forstått, og K2 er ikke varselet (OV-U120 vilkår 5)
- `eldrekravretting.test.ts` et krav fra løsningen samme dag som rettingen av et eldre krav til den dagen (OV-U104, A1 i #2509) er K2 rettet til dagen kravet sendes, er kravet selv varselet i brevet og i saken
- `eldrekravretting.test.ts` et krav fra løsningen samme dag som rettingen av et eldre krav til den dagen (OV-U104, A1 i #2509) kontrollsak: er K2 rettet til dagen før, er varselet gitt i K2
- `eldrekravretting.test.ts` et krav fra løsningen samme dag som rettingen av et eldre krav til den dagen (OV-U104, A1 i #2509) kontrollsak: med et varselvalg for P1 godtas kravet samme dag, og avvises når K2 er rettet til dagen før
- `eldrekravretting.test.ts` hva som var gjeldende, leser datoen som gjaldt den dagen kravet ble sendt (A1 i #2509, OV-U123 punkt 17, OV-U98, OV-U104) rettes K2 samme dag som K4 sendes, til den dagen, er K2 ikke sendt før K4, og K4 kan si at kravet er varselet
- `eldrekravretting.test.ts` vilkår 4 i OV-U120 leser datoen som gjelder for kravversjonene i rekken (MM-U63, A2 i #2509) kontrollsak: har K2 P1 til fast sum, er K3 varselet for P1 i K1 etter rettingen
- `eldrekravretting.test.ts` vilkår 4 i OV-U120 leser datoen som gjelder for kravversjonene i rekken (MM-U63, A2 i #2509) kontrollsak: uten rettingen er K3 heller ikke varselet
- `eldrekravretting.test.ts` vilkår 4 i OV-U120 leser datoen som gjelder for kravversjonene i rekken (MM-U63, A2 i #2509) rettes K1 til en dag etter K3, er K3 ikke varselet, for K2 hadde P1 før K3 ble sendt
- `eldrekravretting.test.ts` vilkår 4 i OV-U120 leser datoen som gjelder for kravversjonene i rekken (MM-U63, A2 i #2509) rettes K3 til en dag før K1, er K3 varselet for P1, og K1 står ikke også som varselet (G-1 i BF-52)
- `eldrekravretting.test.ts` visningen viser datoen som gjelder for det eldre kravet (A4 i #2509, D-15 og U-15 i BF-49) rettes det eldre kravet selv, vises den nye datoen
- `eldrekravsomvarsel.test.ts` VS-U115: den tidligere kravversjonen er den som er sendt først etter rettingene kontrollsak: K2 rettet til 27.9, etter E1, gir E1 som varselet alle stedene
- `eldrekravsomvarsel.test.ts` punkt 1 i #2766: et eldre krav lagt til etter kravet (A1 og A2 i #2509, VS-U137 punkt 6) utledningen, visningen og `varseletForKravposten` har K2 som varselet nå (A2, VS-U137 punkt 6)
- `eldrekravsomvarsel.test.ts` punkt 1 i #2766: rekkefølgen mellom de eldre kravene etter en retting sendt etter kravet `eldreKravFoer` ordner etter datoen som gjaldt på dagen saken leses (A1 og A2 i #2509)
- `eldrekravsomvarsel.test.ts` punkt 1 i #2766: rekkefølgen mellom de eldre kravene etter en retting sendt etter kravet brevet for K4 sier at varselet ble gitt i K2, og står slik etter rettingen (MM-U50)
- `eldrekravsomvarsel.test.ts` punkt 1 i #2766: rekkefølgen mellom de eldre kravene etter en retting sendt etter kravet kontrollsak: rettes K2 til 27.9, før K3, er K2 varselet alle stedene
- `eldrekravsomvarsel.test.ts` punkt 1 i #2766: rekkefølgen mellom de eldre kravene etter en retting sendt etter kravet på dagen K4 ble sendt, før rettingen, var K2 varselet for P1 (A3 i #2509, MM-U63)
- `eldrekravsomvarsel.test.ts` punkt 1 i #2766: rekkefølgen mellom de eldre kravene etter en retting sendt etter kravet varselet for P1 er nå K3 i utledningen, visningen og `varseletForKravposten` (A2 i #2509, MM-U63)
- `eldrekravsomvarsel.test.ts` punkt 2 i #2766: vilkår 3 og 4 i VS-U96 punkt 22 K1 rettet til før E1 er varselet etter vilkår 4 i utledningen, visningen og `varseletForKravposten` (A2 i #2509, MM-U63)
- `eldrekravsomvarsel.test.ts` punkt 2 i #2766: vilkår 3 og 4 i VS-U96 punkt 22 et krav utenfor rekken som viser til V for P1, lagt til etter K1: E1 er ikke varselet noe sted, V står i visningen (punkt 22 vilkår 3, punkt 23)
- `eldrekravsomvarsel.test.ts` punkt 2 i #2766: vilkår 3 og 4 i VS-U96 punkt 22 kontrollsak: K1 rettet til 27.9, etter E1, har E1 som varselet alle stedene
- `eldrekravsomvarsel.test.ts` punkt 3 i #2766: svaret bare på varselet i en kravversjon som ikke selv er varselet (VS-U113) E1 er varselet for P1 i K1: byggherren kan svare bare på varselet, og brevet sier at det ble gitt i E1 (VS-U113)
- `eldrekravsomvarsel.test.ts` punkt 4 i #2766: et krav lagt til kan bare vise til et varsel sendt samme dag eller før (VS-U114) V rettet til 24.9 i et brev sendt etter 25.9: et krav sendt 25.9 kan vise til V, fordi datoen etter rettingen gjelder (VS-U114, MM-U70)
- `eldrekravsomvarsel.test.ts` punkt 4 i #2766: et krav lagt til kan bare vise til et varsel sendt samme dag eller før (VS-U114) et lagret krav utenfor rekken som viser til et senere varsel, gjør saken ikke forstått (VS-U114, MM-U2)
- `eldrekravsomvarsel.test.ts` svaret på varselet etter innsigelsen i svaret på kravposten uten registrert varsel (#2886) det nye svaret på V gir opp innsigelsen i det forrige svaret på V og viser til det, og innsigelsen mot P1 står (MM-U50, LV-U109)
- `eldrekravsomvarsel.test.ts` svaret på varselet etter innsigelsen i svaret på kravposten uten registrert varsel (#2886) kontrollsak: svaret på V som sier at varselet kom for sent, godtas
- `eldrekravsomvarsel.test.ts` svaret på varselet etter innsigelsen i svaret på kravposten uten registrert varsel (#2886) svaret bare på varselet i K1 kan ikke gi opp innsigelsen, fordi byggherren har svart på P1 (VS-U96 punkt 33)
- `eldrekravsomvarsel.test.ts` svaret på varselet etter innsigelsen i svaret på kravposten uten registrert varsel (#2886) svaret på V kan ikke gi opp innsigelsen i svaret på P1, fordi den ikke gjelder V (VS-U63)
- `forloep.test.ts` forløp A–E i minnet F-MM-OV-U118
- `kravmotfradrag.test.ts` byggherren ba om tilbud i et svar sendt før det gjeldende, og kravposten kan ha fast sum (EO-U69, OV-U103)
- `registrering.test.ts` et svar i rekken erstattes også av et svar utenfor rekken sendt etter det (OV-U98, OV-U103) en aksept av det første svaret, sendt etter svaret utenfor rekken, får ingen virkning
- `registrering.test.ts` et svar sendt før byggherrens gjeldende svar på kravversjonen står utenfor rekken (OV-U103) et første svar sendt før det gjeldende står utenfor rekken, og det gjeldende svaret står
- `svaret.test.ts` protest og senere begrunnelse sendes som innlegg (MM-U48, KA-U46) OV-U104, OV-U102: et krav utenfor rekken sendt samme dag som det egne varselet etter § 33.4, står i sendtSammeDag med det
- `svaret.test.ts` protest og senere begrunnelse sendes som innlegg (MM-U48, KA-U46) OV-U32, OV-U103: et vederlagssvar lagt til leser svaret på forholdet i samme brev, også når det står utenfor rekken
- `varsel3412.test.ts` datoen for et krav utenfor rekken (VS-U98, OV-U102, OV-U104) et eldre krav med samme dato som varselet etter punkt 34.1.3 merkes
- `varsel3412.test.ts` datoen for et krav utenfor rekken (VS-U98, OV-U102, OV-U104) et eldre krav med samme dato som varselet etter punkt 34.3.3 merkes
- `varsel3412.test.ts` datoen for et krav utenfor rekken (VS-U98, OV-U102, OV-U104) et eldre krav med samme dato som varselet etter punkt 34.4 merkes
- `varsel3412.test.ts` datoen for et krav utenfor rekken (VS-U98, OV-U102, OV-U104) et varsel etter punkt 34.1.3 lagt til med samme dato som et eldre krav merkes
- `varsel3412.test.ts` datoen for et krav utenfor rekken (VS-U98, OV-U102, OV-U104) et varsel etter punkt 34.3.3 lagt til med samme dato som et eldre krav merkes
- `varsel3412.test.ts` datoen for et krav utenfor rekken (VS-U98, OV-U102, OV-U104) et varsel etter punkt 34.4 lagt til med samme dato som et eldre krav merkes
- `varselforkravposten.test.ts` en kravpost som skifter oppgjørsform er et eldre krav ikke varselet når en senere kravversjon viser til et varsel etter samme bestemmelse (OV-U120 vilkår 3)

## Uavklart: ikke sikkert om det er testen eller modellen: 9

- `foresporselen.test.ts` forespørselen og svaret etter § 33.6.2 (VS-U17, VS-U19, VS-U27, VS-U29, LV-U18) OV-U109, MM-U50 punkt 1: et krav sendt før forespørselen, lagt til etter svaret på kravet som besvarte den, gir ingen virkning etter § 33.6.2 i et svar skrevet etterpå
- `foresporselen.test.ts` forespørselen og svaret etter § 33.6.2 (VS-U17, VS-U19, VS-U27, VS-U29, LV-U18) OV-U109: et fristkrav lagt til, sendt før forespørselen, godtas uten å svare på den, og forespørselen er ikke ubesvart
- `foresporselen.test.ts` forespørselen og svaret etter § 33.6.2 (VS-U17, VS-U19, VS-U27, VS-U29, LV-U18) OV-U111: etter et krav sendt før forespørselen sperrer løsningen ikke påberopelsen etter punkt 33.6.1 mot kravet som svarte på den
- `rettingogsvaret.test.ts` vederlagskravet lagt til som det første varselet etter § 34.1.3 (VS-U86 punkt 9) fastholder dagens atferd, som er et spørsmål til oppdragsgiver: et krav sendt 29.9 leses mot en retting sendt senere, og avvises
- `taustomvarselet.test.ts` svaret lagt til på fristen, som ikke sier noe om antall dager (VS-U96 punkt 2, 9 og 12, VS-U119, #3222) en ny kravversjon er et nytt varsel om dagene, også fra samme dag, så byggherren må ta stilling, og et svar lagt til gir ikke enighet før det (VS-U137 punkt 2 og 5)
- `varselsvar.test.ts` innsigelsen i svaret på varselet etter punkt 34.1.2 eller 34.1.3 står mot svaret på kravet (VS-U87 punkt 9, 10, 12 og 34, #2429) gjaldt to kravversjoner samme dag, leses et svar lagt til på den første med innsigelsen i svaret på den andre, som gjelder det samme varselet (VS-U137 punkt 1 og 5)
- `varslene.test.ts` kravposten viser til varselet for posten (VS-U50, VS-U54, VS-U55, #1663 del 2) en kravpost i en ny versjon kan gjenta varselet, og et feil valg rettes til et annet varsel uten å åpne tidsrommet for svaret igjen (KA-U56, VS-U96 punkt 23 og 33)
- `varslene.test.ts` kravposten viser til varselet for posten (VS-U50, VS-U54, VS-U55, #1663 del 2) har saken flere varsler før det første kravet, viser kravet til det TE velger, ikke det første (VS-U50)
- `varslene.test.ts` varselet etter punkt 34.3.3 og 34.4 som står alene (VS-U48, VS-U52, VS-U55, VS-U87 punkt 23, #1663) saken kan ha flere varsler etter punkt 34.3.3 og 34.4, sendt og registrert, før og etter kravet, men fortsatt bare ett etter punkt 34.1.3 (VS-U48, VS-U52, SK-12)
