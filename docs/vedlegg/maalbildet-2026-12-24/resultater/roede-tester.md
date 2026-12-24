# De røde kjernetestene i den forenklede modell 2

Sortert etter feilmeldingen og linja som feiler, ikke etter navnet. Alle er lest i feilmeldingen, men testene er ikke lest helt ut.

## Regel som endres: 52

- `bortfallet.test.ts` SL-12: har byggherren svart på forholdet på nytt etter aksepten, faller ingen krav bort
- `bortfallet.test.ts` SL-25: har byggherren bare svart på vederlagskravet, står det med svaret, og fristkravet faller bort
- `bortfallet.test.ts` var det nye avslaget alt sendt da aksepten av det forrige ble lagt til, faller ingen krav bort (OV-U146 punkt 1)
- `eldrekrav.test.ts` et brev sendt samme dag som kravversjonen som tok med Montering, prøves mot den (OV-U104)
- `eldrekrav.test.ts` får P1 justerte enhetspriser i en senere kravversjon, gjelder innsigelsen etter punkt 34.4 ikke varselet etter punkt 34.3.3 (VS-U137 punkt 1)
- `eldrekrav.test.ts` innsigelsen i et svar før brevet ble lagt til, må byggherren ta stilling til når det eldre kravet blir varselet (VS-U137 punkt 5 og 6)
- `eldrekrav.test.ts` kontrollsak: det samme brevet sendt etter det siste kravet avvises uten trekk
- `eldrekrav.test.ts` kontrollsak: det samme brevet sendt etter det siste kravet mangler Montering uten trekk og avvises
- `eldrekrav.test.ts` mangler brevet Montering fra kravversjonen sendt før det, avvises det uten trekk
- `eldrekrav.test.ts` svarer byggherren nei etter at varselet for P1 ikke er registrert lenger, gjelder innsigelsen ikke P1, og brevet viser til brevet den sto i (VS-U137 punkt 5 og 12)
- `eldrekrav.test.ts` uten registrert varsel for P1 sier svaret at totalentreprenøren ikke varslet før arbeidet ble igangsatt (LV-U109, OV-U120 vilkår 3)
- `eldrekravretting.test.ts` innsigelsen før K2 må byggherren ta stilling til, også når et senere krav viser til et varsel for P1
- `eldrekravretting.test.ts` kontrollsak: et svar fra løsningen etter rettingen regner den med etter rekkefølgen i saken
- `eldrekravretting.test.ts` kontrollsak: et svar lagt til, sendt samme dag som rettingen, regner den med (OV-U104), og byggherren må ta stilling når K3 er varselet
- `eldrekravretting.test.ts` kontrollsak: med et varselvalg for P1 godtas kravet samme dag, og avvises når K2 er rettet til dagen før
- `eldrekravretting.test.ts` rettes K2 samme dag som K4 sendes, til den dagen, er K2 ikke sendt før K4, og K4 kan si at kravet er varselet
- `eldrekravsomvarsel.test.ts` V rettet til 24.9 i et brev sendt etter 25.9: et krav sendt 25.9 kan vise til V, fordi datoen etter rettingen gjelder (VS-U114, MM-U70)
- `eldrekravsomvarsel.test.ts` det nye svaret på V gir opp innsigelsen i det forrige svaret på V og viser til det, og innsigelsen mot P1 står (MM-U50, LV-U109)
- `eldrekravsomvarsel.test.ts` svaret bare på varselet i K1 kan ikke gi opp innsigelsen, fordi byggherren har svart på P1 (VS-U96 punkt 33)
- `eldrekravsomvarsel.test.ts` svaret på V kan ikke gi opp innsigelsen i svaret på P1, fordi den ikke gjelder V (VS-U63)
- `enighetsveien.test.ts` DT-12: sendt etter byggherrens svar på den nye versjonen får den ingen virkning
- `forloep.test.ts` F-3231-3
- `forloep.test.ts` F-3231-4
- `forloep.test.ts` F-3231-6
- `forloep.test.ts` F-MM-OV-U118
- `forloep.test.ts` F-MM-OV-U118-frist
- `forloep.test.ts` F-MM-U326l
- `innsigelsesregelen.test.ts` IM-32 (lesning 6): et eldre brev med innsigelsen legges til etter enigheten, og enigheten står
- `journalsett.test.ts` 3280.jsonl: utledningen sier det samme om sakene som før (ellers: journalsett.ts --les-paa-nytt, og si i PR-en hvilke saker som leses annerledes og hvorfor)
- `journalsettformene.test.ts` hver form kjernen skriver nå, står i en fast journal (ellers: journalsett.ts --legg-til <issuenummer>)
- `kjerne.test.ts` en aksept av et svar med sammenfall er ikke forstått, så godkjenningen forblir en endringsordre (GR-U8, GR-U12)
- `registrering.test.ts` #342: et vederlagssvar lagt til fryses, vises og merkes med svaret på påberopelsen det viser til
- `registrering.test.ts` OV-U32: en godkjenning utenfor rekken med preklusjon påberopt prinsipalt: fristsvaret sendt etter den står i lag 2
- `registrering.test.ts` OV-U33: et avslag utenfor rekken og en godkjenning i rekken: fristsvaret sendt imellom står i lag 2
- `registrering.test.ts` en aksept av det eldre svaret, sendt før revisjonen, godtas selv om sporet har enighet om revisjonen
- `registrering.test.ts` en aksept av det første svaret, sendt etter svaret utenfor rekken, får ingen virkning
- `registrering.test.ts` en aksept av et svar som senere er revidert, godtas når den ble sendt før revisjonen
- `registrering.test.ts` en aksept av svaret utenfor rekken, sendt etter det gjeldende svaret, får ingen virkning (OV-U98)
- `registrering.test.ts` en revisjon lagt til avvises når den gjelder en annen kravversjon enn svaret den erstatter
- `registrering.test.ts` et første svar sendt før det gjeldende står utenfor rekken, og det gjeldende svaret står
- `registrering.test.ts` et svar på den forrige versjonen, som alt har et svar, godtas bare når det ble sendt før det svaret (OV-U103)
- `registrering.test.ts` et svar regnet mot en påberopelse utenfor rekken gjør saken ikke forstått (#342, OV-U102)
- `registrering.test.ts` kommandoen godtar en aksept av svaret utenfor rekken, sendt før det gjeldende svaret (OV-U103)
- `registrering.test.ts` kommandoen godtar et svar på den forrige versjonen, sendt før den ble erstattet
- `registrering.test.ts` kommandoen godtar et svar sendt før det gjeldende med svarskjemaet, og lagrer det uten erstatter
- `registrering.test.ts` kontrollsak: en aksept av svaret, sendt etter at det ble revidert, får ingen virkning
- `registrering.test.ts` kontrollsak: et svar på den forrige versjonen, sendt etter at den ble erstattet, får ingen virkning
- `rettingogsvaret.test.ts` fastholder dagens atferd, som er et spørsmål til oppdragsgiver: et krav sendt 29.9 leses mot en retting sendt senere, og avvises
- `revisjonen.test.ts` en aksept av et svar med registrert enighet (GR-U8)
- `varselforkravposten.test.ts` er et eldre krav ikke varselet når en senere kravversjon viser til et varsel etter samme bestemmelse (OV-U120 vilkår 3)
- `varselsvar.test.ts` gjaldt to kravversjoner samme dag, leses et svar lagt til på den første med innsigelsen i svaret på den andre, som gjelder det samme varselet (VS-U137 punkt 1 og 5)
- `varslene.test.ts` saken kan ha flere varsler etter punkt 34.3.3 og 34.4, sendt og registrert, før og etter kravet, men fortsatt bare ett etter punkt 34.1.3 (VS-U48, VS-U52, SK-12)

## Testen leser «utenfor rekken» eller plassen: 53

- `brukerforloep.test.ts` BF-49
- `brukerforloep.test.ts` dekningsoversikten og startjournalene stemmer med forløpsfilene
- `brukerforloep.test.ts` en omstart gir samme journal, med samme ID-er og tidsstempler
- `brukerforloep.test.ts` journalen ved et kontrollpunkt er begynnelsen av hele journalen
- `brukerforloep.test.ts` startjournalene har den faste regelversjonen, ikke kjernens (#2294)
- `eldrekrav.test.ts` Riving er P1, og Stillas får en ny betegnelse i sporet
- `eldrekrav.test.ts` byggherren ser brevet og dagen det ble sendt som varselet for P1 (OV-U120, D-15 og U-15 i BF-49)
- `eldrekrav.test.ts` en senere kravversjon kan utelate Stillas uten trekk, eller ta den med som P3
- `eldrekrav.test.ts` et brev sendt før fristen ble registrert, kan angi den med navnet
- `eldrekrav.test.ts` et brev uten Montering, sendt før kravet som tok den med, tas imot og står utenfor rekken
- `eldrekrav.test.ts` et brev uten den andre fristen, sendt før kravet som tok den med, tas imot med fristen som har stått i sporet
- `eldrekrav.test.ts` kontrollsak: et brev sendt før Montering ble tatt med, prøves ikke mot den
- `eldrekrav.test.ts` kontrollsak: med samme forhold tas den imot (OV-U121)
- `eldrekrav.test.ts` kontrollsak: når opplysningen er korrigert til en dato før brevet, tas det imot (OV-U122)
- `eldrekrav.test.ts` med en annen dato for pålegget tas den imot, og totalentreprenørens siste opplysning står (OV-U122)
- `eldrekrav.test.ts` sier brevet at Montering trekkes, tas det imot, og trekket registreres som brevet sier
- `eldrekravretting.test.ts` er K3 varselet for P1 i brevet med den neste versjonen
- `eldrekravretting.test.ts` er K3 varselet for P1 i visningen, med datoen som gjelder
- `eldrekravretting.test.ts` innsigelsen etter K2 må byggherren ta stilling til når K2 rettes til en dag etter K3
- `eldrekravretting.test.ts` kontrollsak: har K2 P1 til fast sum, er K3 varselet for P1 i K1 etter rettingen
- `eldrekravretting.test.ts` kontrollsak: rettes K3 i stedet til en dag etter K2, er K2 fortsatt varselet
- `eldrekravretting.test.ts` kontrollsak: uten rettingen er K2 varselet
- `eldrekravretting.test.ts` kontrollsak: uten rettingen er K2 varselet for P1 i K4
- `eldrekravretting.test.ts` kontrollsak: uten rettingen er K3 heller ikke varselet
- `eldrekravretting.test.ts` lesningen av varslene i vederlaget har K3 som varselet for P1, ikke K2 (G-1 i BF-52)
- `eldrekravretting.test.ts` rettes K1 til en dag etter K3, er K3 ikke varselet, for K2 hadde P1 før K3 ble sendt
- `eldrekravretting.test.ts` rettes K3 til en dag før K1, er K3 varselet for P1, og K1 står ikke også som varselet (G-1 i BF-52)
- `eldrekravretting.test.ts` rettes det eldre kravet selv, vises den nye datoen
- `eldrekravretting.test.ts` står K2 fortsatt utenfor rekken, saken er forstått, og K2 er ikke varselet (OV-U120 vilkår 5)
- `eldrekravsomvarsel.test.ts` K1 rettet til før E1 er varselet etter vilkår 4 i utledningen, visningen og `varseletForKravposten` (A2 i #2509, MM-U63)
- `eldrekravsomvarsel.test.ts` `eldreKravFoer` ordner etter datoen som gjaldt på dagen saken leses (A1 og A2 i #2509)
- `eldrekravsomvarsel.test.ts` et lagret krav utenfor rekken som viser til et senere varsel, gjør saken ikke forstått (VS-U114, MM-U2)
- `eldrekravsomvarsel.test.ts` kontrollsak: K1 rettet til 27.9, etter E1, har E1 som varselet alle stedene
- `eldrekravsomvarsel.test.ts` kontrollsak: K2 rettet til 27.9, etter E1, gir E1 som varselet alle stedene
- `eldrekravsomvarsel.test.ts` kontrollsak: rettes K2 til 27.9, før K3, er K2 varselet alle stedene
- `eldrekravsomvarsel.test.ts` på dagen K4 ble sendt, før rettingen, var K2 varselet for P1 (A3 i #2509, MM-U63)
- `eldrekravsomvarsel.test.ts` utledningen, visningen og `varseletForKravposten` har K2 som varselet nå (A2, VS-U137 punkt 6)
- `eldrekravsomvarsel.test.ts` varselet for P1 er nå K3 i utledningen, visningen og `varseletForKravposten` (A2 i #2509, MM-U63)
- `foresporselen.test.ts` OV-U109, MM-U50 punkt 1: et krav sendt før forespørselen, lagt til etter svaret på kravet som besvarte den, gir ingen virkning etter § 33.6.2 i et svar skrevet etterpå
- `kjerne.test.ts` en endringsordre lagt til som svar på et krav sendt før det siste, får ingen virkning (OV-U12, OV-U98, OV-U102)
- `kravmotfradrag.test.ts` byggherren ba om tilbud i et svar sendt før det gjeldende, og kravposten kan ha fast sum (EO-U69, OV-U103)
- `kravpostene.test.ts` VS-U63: en innsigelse etter punkt 34.4 i et svar lagt til utenfor rekken står, også når et svar fra løsningen sendt senere ikke sier noe (VS-U77 punkt 12, OV-U103)
- `kravpostene.test.ts` VS-U63: gjentar et svar lagt til innsigelsen etter punkt 34.4 og gir et annet sendt samme dag den opp, er rekkefølgen ukjent, og innsigelsen kan gis opp (OV-U104)
- `lestmed.test.ts` de lagrede innsigelsene er dem i saken før brevet, og merknaden vises ikke, for hvert svar i brukerforløpene
- `registrering.test.ts` kravet blir ikke gjeldende, og saken er forstått
- `rettingen.test.ts` en eldre påberopelse kan rettes til en dag før varselet, og er da det første varselet (#3285, MM-U63, VS-U86 punkt 6)
- `svaret.test.ts` OV-U104, OV-U102: et krav utenfor rekken sendt samme dag som det egne varselet etter § 33.4, står i sendtSammeDag med det
- `svaret.test.ts` OV-U32, OV-U103: et vederlagssvar lagt til leser svaret på forholdet i samme brev, også når det står utenfor rekken
- `varselforkravposten.test.ts` åpner ikke en retting av datoen tidsrommet for svaret på varselet igjen (VS-U96 punkt 33, VS-U137 punkt 13)
- `varslene.test.ts` en eldre påberopelse lagt til, sendt før det egne varselet: påberopelsen er varselet svaret på forholdet gjelder (VS-U86 punkt 6, 6a og 10)
- `varslene.test.ts` en eldre påberopelse lagt til, sendt samme dag: det egne varselet er varselet svaret på forholdet gjelder (VS-U86 punkt 6, 6a og 10)
- `varslene.test.ts` etter en retting av datoen gjelder svaret det som da ble sendt først, og brevet nevner den rettede datoen (VS-U86 punkt 10, LV-U92, MM-U63)
- `varslene.test.ts` gjør en retting av datoen et annet brev til det første varselet, må byggherren ta stilling, og en innsigelse som er gitt opp, er fortsatt gitt opp (VS-U137 punkt 5, 6 og 12)

## Mangler i prøven: 14

- `eldrekrav.test.ts` er den siste opplysningen senere enn dagen brevet ble sendt, tas det ikke imot (OV-U122)
- `eldrekravretting.test.ts` kontrollsak fra #2517: en retting sendt etter dagen K4 ble sendt, regnes ikke med, og varselvalget avvises
- `eldrekravsomvarsel.test.ts` kontrollsak: svaret på V som sier at varselet kom for sent, godtas
- `forloep.test.ts` F-1651-3
- `forloep.test.ts` F-MM-OV-U121
- `fristvarselsvar.test.ts` #2763 1: innsigelsen gitt opp i S2 og gjentatt i en revisjon oppgitt sendt før S2, er gitt opp, og «i tide» står med S2
- `fristvarselsvar.test.ts` #2763 1: innsigelsen gjentatt i en revisjon oppgitt sendt før svaret den erstatter, står med revisjonen, som ble sendt først
- `innsamlingen.test.ts` VS-U111: et nytt svar lagt til med en dag før svaret det erstatter, etter punkt 33.4: brevet viser til innsigelsen i brevet sendt først
- `innsamlingen.test.ts` VS-U111: et nytt svar lagt til med en dag før svaret det erstatter, etter punkt 34.1.2: brevet viser til innsigelsen i brevet sendt først
- `kategoriene.test.ts` aksepten tilbys ikke for et svar partene er enige om, og avvisningen sier det samme (D-9 i BF-49, GR-U8, INV-MM-1)
- `kravdatoen.test.ts` en nyere versjon av påberopelsen lagt til avvises før datoen etter korrigeringen, og påberopelsen tilbys ikke den dagen
- `kravdatoen.test.ts` kravet kontrolleres mot datoen etter korrigeringen av påberopelsen (MM-U59 punkt 10)
- `kunnskapsdatoen.test.ts` datoen i kravet står når et varsel lagt til senere blir det første varselet, og det egne brevet viser da til det varselet (VS-U85, VS-U86 punkt 9)
- `kunnskapsdatoen.test.ts` et varsel lagt til etter at datoen er oppgitt, kan ha datoen det oppga, men endrer ikke den siste opplysningen

## Teksten i neste brev (#3486): 9

- `eldrekrav.test.ts` har brevet P1 med regningsarbeid, sier den neste versjonen at varselet ble gitt i brevet, ikke at kravet er varselet (OV-U120, VS-U49)
- `eldrekrav.test.ts` viser P1 i et annet eldre krav til et varsel etter punkt 34.3.3, er det eldre kravet med regningsarbeid varselet etter punkt 34.4 (OV-U120 vilkår 3, VS-U96 punkt 2, #3411)
- `eldrekravretting.test.ts` er K2 rettet til dagen kravet sendes, er kravet selv varselet i brevet og i saken
- `eldrekravretting.test.ts` kontrollsak: er K2 rettet til dagen før, er varselet gitt i K2
- `eldrekravsomvarsel.test.ts` E1 er varselet for P1 i K1: byggherren kan svare bare på varselet, og brevet sier at det ble gitt i E1 (VS-U113)
- `eldrekravsomvarsel.test.ts` brevet for K4 sier at varselet ble gitt i K2, og står slik etter rettingen (MM-U50)
- `eldrekravsomvarsel.test.ts` et krav utenfor rekken som viser til V for P1, lagt til etter K1: E1 er ikke varselet noe sted, V står i visningen (punkt 22 vilkår 3, punkt 23)
- `varslene.test.ts` en kravpost i en ny versjon kan gjenta varselet, og et feil valg rettes til et annet varsel uten å åpne tidsrommet for svaret igjen (KA-U56, VS-U96 punkt 23 og 33)
- `varslene.test.ts` har saken flere varsler før det første kravet, viser kravet til det TE velger, ikke det første (VS-U50)
