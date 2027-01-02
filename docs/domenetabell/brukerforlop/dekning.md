<!-- Generert av `node kjerne/tester/brukerforloep.ts --skriv` fra forløpsfilene. Rett i forløpsfilene, ikke her. -->

# Dekningsoversikten for brukerforløpene

Formatet og arbeidsregelen står i [README](README.md).

| Forløp | Brukerhistorie | Status | Prøvd i | Venter på | Bevis-saker | Bestilling |
| --- | --- | --- | --- | --- | --- | --- |
| [BF-01](BF-01.json) BH påberoper at vederlagsvarselet kom for sent, og TE godtar svaret | BH vurderer varslingen og beløpet i TEs vederlagskrav, kontrollerer brevet og sender svaret. TE leser svaret, forstår at BH prinsipalt mener kravet er tapt og subsidiært godtar 60 000 kr, og godtar svaret. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | — | F-MM-V-34-1-2-nei | — |
| [BF-01V](BF-01V.json) BF-01 i Varden: BH svarer på vederlagskravet, og TE godtar svaret | Samme sak som BF-01, i den nye visningen. BH leser vederlagskravet ved siden av skjemaet, svarer på varslingen og beløpet, ser brevet også før alt er besvart, kontrollerer det og sender det, og ser leveringen for seg. TE leser svaret slik det ble sendt, ser virkningen av aksepten og godtar svaret. | planlagt | — | #1046 | — | [BF-01.md](BF-01.md) |
| [BF-02A](BF-02A.json) TE korrigerer datoen pålegget ble mottatt | TE har oppgitt feil dato for når pålegget ble mottatt, og BH har påberopt at varselet kom for sent. TE korrigerer datoen i et eget brev som viser til brevet med opplysningen. Brevet er ikke en ny kravversjon og avslår ikke BHs svar. BH ser brevet, svaret står med virkningen det hadde, og sporet venter ikke på et nytt svar. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta | — | — | [BF-02A.md](BF-02A.md) |
| [BF-02B](BF-02B.json) TE sender en ny kravversjon og sier sitt standpunkt til svaret i forbeholdet | TE er uenig i BHs svar og sender en ny kravversjon som endrer kravet. Brevet sier at kravet erstatter den tidligere kravversjonen, og TEs standpunkt til BHs svar står i forbeholdet sist i brevet. Brevet har ingen henvisningssetning, og BHs svar står under Deres ref. Henvisningene bruker merkingen på brevene. Skjemaet minner TE før sending på å presisere om TE aksepterer, avslår eller tar forbehold knyttet til et tilbud i svaret, og sier at svaret ikke kan godtas her når den nye versjonen er sendt. Sender TE kravet utenfor løsningen og legger det til som korrespondanse med kategorien krav, fyller TE ut kravskjemaet, og løsningen lager ingen brevtekst. | planlagt | — | #1379, #1308, #807 | — | — |
| [BF-02C](BF-02C.json) TE vil rette datoen i en ny versjon av påberopelsen og blir vist til korrigeringen | TE vil rette datoen pålegget ble mottatt og begynner på en ny versjon av grunnlagskravet. Datoen kan ikke endres i en ny versjon, som gjengir TEs siste opplysning. Skjemaet anbefaler korrigeringen, og TE sender den i stedet. En ny versjon etter korrigeringen gjengir den nye datoen med henvisning til brevet med korrigeringen. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta | — | — | — |
| [BF-02D](BF-02D.json) TE korrigerer datoen pålegget ble mottatt i en lukket sak | BH har påberopt at varselet kom for sent og avslått forholdet subsidiært. TE har godtatt svaret, og saken er avsluttet. TE korrigerer datoen i et eget brev. Utfallet endres ikke, og BH kan ta stilling til opplysningen i et innlegg. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta | — | F-MM-KORR1 | — |
| [BF-03](BF-03.json) TE er uenig i svaret og sender et innlegg, og byggherren svarer med et innlegg | TE har fått BHs svar, der BH prinsipalt gjør gjeldende at varselet kom for sent og subsidiært godkjenner et beløp. TE er uenig og sender et innlegg som viser til svaret, med tittel, tekst og vedlegg. Innlegget endrer ikke svaret, og TE kan fortsatt godta det. BH ser innlegget og sender et innlegg med den senere begrunnelsen, uten å endre svaret. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | — | — | [BF-03.md](BF-03.md) |
| [BF-04](BF-04.json) BH avslår forholdet og påberoper at vederlagsvarselet kom for sent | BH har svart at byggherren ikke har risikoen for forholdet, og svarer på vederlagskravet. BH påberoper at varselet etter punkt 34.1.2 kom for sent og godkjenner subsidiært 60 000 kr. BH ser hvilke innsigelser beløpet bygger på før svaret er ferdig. TE leser svaret og forstår at 60 000 kr bare gjelder hvis verken svaret på forholdet eller påberopelsen av at varselet kom for sent fører fram. Byggherren kan åpne siden for forholdet fra avslaget under «Gjelder hvis» og gå tilbake til svarutkastet uten å miste valgene. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | — | — | — |
| [BF-05](BF-05.json) TE oppretter saken og påberoper forholdet | TE har fått et pålegg som TE mener er en irregulær endring. TE velger «Nytt krav om endringsordre», velger forholdet, skriver tittelen på saken og beskrivelsen av pålegget, oppgir datoen pålegget ble mottatt og kontrollerer brevet før det sendes, så kravet ikke tapes for sent varsel etter punkt 32.2. Før sending ser TE at forholdet står fast. Etter sendingen står saken med påberopelsen sendt og venter på BHs svar. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | — | — | [BF-05.md](BF-05.md) |
| [BF-06](BF-06.json) BH gjør opp én eller flere KOE-saker med en endringsordre, og TE tar stilling til den | BH godkjenner forholdet i en KOE-sak, og svaret er en endringsordre etter kontrakten. BH velger om endringsordren i EO-saken sendes samtidig, eller senere sammen med andre KOE-saker. I endringsordren gir BH vederlag og frist per kravpost, samlet for krav i saker som henger sammen, eller som poster uten krav. Før sending ser BH hvilke saker endringsordren lukker, hvilke krav den ikke svarer på, hvilke poster som ikke har registrert enighet, godkjenneren og hva fullmakten regnes av. Godkjenneren bekrefter fullmakten og anslaget og sender. TE ser hvert utsagn og sakene det gjelder, og fører uenighet og det som ikke er avklart, videre i en ny KOE. | planlagt | — | #1525, #1519 | — | [BF-06.md](BF-06.md) |
| [BF-06B](BF-06B.json) BH sender én endringsordre for tre KOE-saker | TE har påberopt et forhold og krevd fristforlengelse i tre KOE-saker i samme prosjekt. BH har godkjent forholdet i to av sakene, og har ikke svart på det i den tredje. BH sender én endringsordre i en ny EO-sak som omfatter de tre sakene, og samler fristen i én post fordi forholdene virker samtidig. TE ser endringsordren i EO-saken, og merket og «Knyttet til» i hver KOE-sak. | kjørbar | kjernen i minnet, demoruta | — | — | — |
| [BF-07](BF-07.json) Brevhodet viser under Deres ref. hvilke av motpartens brev brevet tar stilling til | Samme sak som BF-01. Hver part leser et brev fra motparten og ser under Deres ref. hvilke av sine egne brev det svarer på, godtar, bestrider eller ellers gjelder, med merkingen fra hvert av dem. Før sending ser avsenderen i brevkontrollen den samme Deres ref. som fryses med brevet. Et brev som ikke tar stilling til noe brev fra motparten, har ingen koder under Deres ref. | planlagt | — | #1497 | — | [BF-07.md](BF-07.md) |
| [BF-08](BF-08.json) Byggherren svarer på påberopelsen av forholdet, og totalentreprenøren tar stilling til svaret | BH svarer på gjeldende versjon av TEs påberopelse av forholdet med kontraktens valg for forholdet, gjør eventuelt gjeldende at varselet etter punkt 32.2 kom for sent, og ser før sending om svaret er en endringsordre, om partene blir enige om forholdet og hva det gjør med svarene på vederlag og frist. Har BH svart utenfor løsningen, kan BH sende svaret som brev, nevne det under «Forbehold» eller svare på forholdet i samme brev som på vederlag eller frist. BH kan sende et nytt svar. TE ser hva svaret betyr og hva TE kan gjøre, og godtar svaret. Avslår BH forholdet, også subsidiært, avsluttes saken. Gjør BH gjeldende at varselet kom for sent og er subsidiært enig i forholdet, avsluttes saken ikke. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | #1306, #1433, #1380, #1449 | — | [BF-08.md](BF-08.md) |
| [BF-10](BF-10.json) TE oppdaterer påberopelsen med en ny versjon | TE vil utdype beskrivelsen av forholdet og si sitt standpunkt til byggherrens svar. TE sender en ny versjon av påberopelsen. Forholdet, hjemmelen og datoen står fast, med veien til korrigeringen av datoen og til en ny sak. Brevet sier hvilket brev den nye versjonen erstatter og, når byggherren har svart, at TEs standpunkt til svaret fremgår av begrunnelsen. Sporet venter på nytt svar, og svaret på den tidligere versjonen kan ikke godtas i løsningen. | planlagt | — | #1615, #1379 | — | [BF-10.md](BF-10.md) |
| [BF-14](BF-14.json) TE krever vederlag med kravposter, oppgjørsform og PNS per post, og BH svarer per post | TE deler vederlagsjusteringen i kravposter med hver sin oppgjørsform og eventuelt PNS, og ser før sending hvilke poster som er tilbud etter punkt 34.2.1. I en ny versjon står alle postene som ikke er trukket, og en post TE tar ut, trekkes uttrykkelig. BH svarer per kravpost, med varselinnsigelsene, oppgjørsformen og beløpet i den rekkefølgen, og ser trappen per post og lagene samlet før svaret sendes. | planlagt | — | #1299, #1294, #1292, #1434, #1290, #1724, #1823 | — | [BF-14.md](BF-14.md) |
| [BF-20](BF-20.json) TE krever fristforlengelse per frist, og BH svarer per frist | TE varsler etter punkt 33.4 med kravet eller for seg, angir dagene for hver frist i kontrakten forholdet rammer, ser gjeldende og ny frist og rekkefølgen fristene får, og begrunner kravet. Når byggherren har bedt om dagene etter punkt 33.6.2, svarer TE med dagene eller med en begrunnelse for hvorfor de ennå ikke kan beregnes. I en ny versjon står alle fristene, og en frist TE tar ut, trekkes uttrykkelig. BH svarer på varselet, spesifiseringen og hindringen for hele kravet og på dagene per frist, og ser lagene samlet før svaret sendes. | planlagt | — | #1427 | — | [BF-20.md](BF-20.md) |
| [BF-37](BF-37.json) TE sender flere varsler i ett brev, med arbeidet hvert varsel gjelder | TE åpner skjemaet for varslene fra blokken «Varsler du kan sende» og varsler flere forhold i samme brev: regningsarbeid for to arbeider og justering av en enhetspris, hvert med varselet og arbeidet. Varselet om fristforlengelse sendes fra skjemaet for fristen. TE ser brevet med ett avsnitt per varsel, eller registrerer et varsel sendt utenfor løsningen med én dato for alle varslene. I det senere kravet sier TE hvilket varsel kravposten gjelder. BH svarer på hvert varsel for seg. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | — | — | [BF-37.md](BF-37.md) |
| [BF-44](BF-44.json) Partene ser stillingen i vederlaget | TE og BH åpner siden for vederlagsjusteringen og ser kravet som gjelder, byggherrens svar med vilkårene og beløpene for hver kravpost, forbeholdet om at forholdet ikke er besvart, brevene med vedlegg og datoene. TE ser hva det betyr å godta svaret før TE godtar det, og begge ser hva de kan gjøre nå og et påbegynt utkast. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | #502, #1627, #1434 | — | [BF-44.md](BF-44.md) |
| [BF-45](BF-45.json) Partene ser stillingen i fristforlengelsen | TE og BH åpner siden for fristforlengelsen og ser kravet med dagene for hver frist, byggherrens svar med lagene som gjelder hele kravet og lagene per frist, gjeldende frist for hver frist, brevene med vedlegg og datoene, byggherrens forespørsel etter punkt 33.6.2, og hva de kan gjøre nå. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | #1436 | — | [BF-45.md](BF-45.md) |
| [BF-46](BF-46.json) TE godtar byggherrens svar etter akseptfristen | Akseptfristen i byggherrens svar på kravet om fristforlengelse er ute. TE åpner saken, ser akseptfristen med datoen som før, og godtar svaret. I brevkontrollen ser TE at brevet sier at aksepten er sendt etter akseptfristen. Byggherren ser aksepten med setningen og kan sende et innlegg eller et nytt svar. Løsningen avgjør ikke virkningen av at aksepten kom etter fristen. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | — | — | [BF-46.md](BF-46.md) |
| [BF-47](BF-47.json) Byggherren ber om antall dager i fristforlengelsen | BH åpner fristforlengelsen der TE har påberopt forholdet og varslet etter punkt 33.4 uten dager, velger «Be om antall dager», kontrollerer brevet med forespørselen etter punkt 33.6.2, med byggherrens begrunnelse når den er skrevet, og sender det. Begge partene ser forespørselen i tråden med datoen og veiledningen, og TE kan svare på den. | kjørbar | kjernen i minnet, testbasen, demoruta, varden | — | — | [BF-47.md](BF-47.md) |
| [BF-48](BF-48.json) Totalentreprenøren oppgir når utgiftene etter punkt 34.1.3 ble kjent, og endrer datoen | TE oppgir datoen TE ble klar over at økte utgifter på grunn av nedsatt produktivitet eller forstyrrelser ville påløpe, i det særskilte varselet etter punkt 34.1.3 annet ledd, i vederlagskravet når det gir varselet, eller i et særskilt varsel lagt til som korrespondanse. Senere supplerer eller endrer TE datoen i et eget brev med henvisning til varselet. Begge partene ser den siste og de tidligere datoene ved varselet, og BH ser datoen når BH tar stilling til om varselet kom i tide. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta | — | — | [BF-48.md](BF-48.md) |
| [BF-48C](BF-48C.json) Totalentreprenøren legger til det særskilte varselet etter punkt 34.1.3 som korrespondanse, med datoen utgiftene ble kjent | TE legger til e-posten med varselet etter punkt 34.1.3. Byggherren svarer i et innlegg. TE viser til varselet i vederlagskravet og oppgir kunnskapsdatoen fra e-posten. Begge ser datoen ved varselet. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta | — | — | — |
| [BF-48E](BF-48E.json) Totalentreprenøren oppgir datoen utgiftene etter punkt 34.1.3 ble kjent, i en avsluttet sak | BH har avslått forholdet, og TE har godtatt svaret, så saken er avsluttet. TE oppgir datoen TE ble klar over at økte utgifter etter punkt 34.1.3 annet ledd ville påløpe, i et eget brev. Brevet godtas, saken er fortsatt avsluttet, utfallet endres ikke, og BH kan ta stilling til datoen i et innlegg. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta | — | — | — |
| [BF-49](BF-49.json) Partene legger til korrespondanse sendt utenfor løsningen | En part legger til i saken et brev, en e-post, et møtereferat eller et annet dokument partene har sendt hverandre utenfor løsningen, med typen, avsenderen, datoen, dokumentet og beskrivelsen, og sier hva det er etter kontrakten: dokumentasjon, varsel, krav, svar eller aksept. Dokumentet har datoen det ble sendt og endrer ikke utfallet. BH svarer på et varsel i et dokument i et innlegg, og gjør innsigelsen i svaret på kravet. | kjørbar | kjernen i minnet, testbasen, demoruta | #807, #2347, #818 | — | [BF-49.md](BF-49.md) |
| [BF-50](BF-50.json) Totalentreprenøren retter datoen for et varsel eller et krav sendt utenfor løsningen | TE retter datoen for et varsel sendt utenfor løsningen og lagt til som korrespondanse, eller for et krav sendt utenfor løsningen og lagt til med kategorien krav, i et eget brev med henvisning til brevet. Den nye datoen gjelder straks som TEs siste opplysning, også når den er tidligere, uten BHs aksept. BH tar stilling til den nye datoen i et senere svar eller i et innlegg. Begge partene ser datoen som gjelder og de tidligere datoene. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta | #1309 | — | [BF-50.md](BF-50.md) |
| [BF-51](BF-51.json) Vederlag og frist uten varsel eller krav fra totalentreprenøren | Byggherren har svart på påberopelsen av forholdet. Totalentreprenøren har ikke sendt eller lagt til et varsel eller krav om vederlagsjustering eller fristforlengelse. TE ser at sporene ikke har varsel eller krav, og sender det første varselet eller kravet som hovedvalg. BH ser i saken at TE ikke har sendt eller lagt til et varsel eller krav i sporet, uten at løsningen sier hva som er sendt utenfor den. Når kravene er avgjort og fristsporet fortsatt er tomt, kan TE sende det første fristkravet. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | — | — | [BF-51.md](BF-51.md) |
| [BF-52](BF-52.json) Varslene og datoene i saken | TE ser på siden for vederlagsjusteringen brevene i tråden, varslene som er gitt og datoene i tidslinja «Varsler og datoer», og varslene som kan sendes i en egen blokk, hvert med navnet etter hva det gjelder. Kravet står i tråden med hovedhandlingen. BH ser tidslinja, ikke blokken. Et særskilt varsel gitt i kravet rettes med «Endre datoen» eller et innlegg, ikke med et nytt varsel. Ved datoen for det særskilte varselet sier teksten hvilke utgifter datoen gjelder. Det samme gjelder siden for fristforlengelsen, og siden for forholdet har tidslinja for hele saken. | kjørbar | kjernen i minnet, testbasen, demoruta, saksruta, varden | — | — | [BF-52.md](BF-52.md) |
| [BF-53](BF-53.json) Prosjektlederen leser rapporten for prosjektet og tar den ut til Excel | BH eller TE åpner rapporten med fanen «Rapport» i sakslisten. Øverst står nøkkeltallene for prosjektet, og under dem en forklaring av hva hver sum betyr og hvorfor byggherrens svar, enigheten og dagene ikke er summert. Under står sakene i én tabell, gruppert etter forholdet, med delsummen i gruppehodet og én rad per sak: det som er krevd, byggherrens svar, den registrerte enigheten og det som står i en endringsordre, og datoen og antall dager for et krav uten registrert svar. Leseren undersøker en sum ved å velge et nøkkeltall, lese regnestykket og følge en lenke til saken, eller undersøker saker med søk, filter og sortering. En sak der en post er bestridt eller erstattet, viser kjeden av brevene som gjelder det samme arbeidet, og siden «Slik regner rapporten» forklarer regnestykkene. Tilbake fra en sak står leseren på samme rad. Excel omfatter hele prosjektet og har ett ark med én rad per post i endringsordrene. Begge parter ser de samme tallene. | planlagt | — | #3098, #3099, #3101 | — | [BF-53.md](BF-53.md) |
| [BF-54](BF-54.json) Drift registrerer en entreprisekontrakt og gjør den klar til bruk | Den som drifter Termino, får en bestilling fra et prosjekt og registrerer entreprisekontrakten. Drift finner prosjektet på byggherrens prosjektnummer, skriver inn kontrakten og velger Catenda-prosjektet. Biblioteket, mappen, boardet og teamene er fylt ut med standardverdier som kan endres. Termino foreslår kontraktsforkortelsen. Siden for kontrakten viser hva som mangler før partene kan bruke den, og drift retter det der. Prosjektopplysningene kommer fra økonomisystemet når de finnes, og ellers registrerer drift dem og kobler prosjektet senere. Blir prosjektet sperret i økonomisystemet, kan kontrakten flyttes til et annet nummer. Brevene som er sendt, endres ikke. | planlagt | — | #3012, #2982 | — | [BF-54.md](BF-54.md) |
| [BF-55](BF-55.json) En part krever eller svarer i flere spor i ett brev | Totalentreprenøren påberoper forholdet og tar kravene om vederlagsjustering og fristforlengelse med i samme brev. Byggherren svarer på forholdet og tar svarene på kravene med i samme brev, også subsidiært når forholdet avslås. Hver del kan tas ut og sendes senere, og motparten svarer på delene samlet eller hver for seg. | planlagt | — | #3155, #2807, #3224, #818 | — | [BF-55.md](BF-55.md) |
| [BF-56](BF-56.json) Godkjenneren finner, leser og godkjenner et brev før det sendes | Saksbehandleren hos byggherren legger fram et brev og velger en godkjenner. Godkjenneren kjenner ikke saken og bruker løsningen sjelden. Godkjenneren finner brevet fra e-posten eller topplinja, leser det og brevene det bygger på, bekrefter fullmakten og sender brevet til totalentreprenøren. Flere brev kan godkjennes samlet, og et brev kan returneres til saksbehandleren. Totalentreprenøren velger selv for hvert brev om en annen skal godkjenne det. | planlagt | — | #3038, #818 | — | [BF-56.md](BF-56.md) |
| [BF-57](BF-57.json) En avsluttet sak tas opp igjen | TE har godtatt avslaget på forholdet eller trukket saken. TE ser at saken er avsluttet og hvorfor, tar forholdet opp igjen i en ny sak, og ser hvilke krav som må sendes der. Legger TE til en aksept i ettertid, ser TE hva som faller bort før den legges til. BH ser aksepten eller trekket med datoen ved påberopelsen i den nye saken og svarer på det. | planlagt | — | #3324, #3326 | — | [BF-57.md](BF-57.md) |
| [BF-58](BF-58.json) En sak som har gått på e-post, legges inn i løsningen | TE og BH har skrevet om et forhold på e-post før saken opprettes i løsningen, og legger brevene til etterpå. Når BH legger til et svar, spør skjemaet om BH har sendt et annet svar før. BH legger da til svaret som ble sendt først, og får det godkjent før det neste. Begge parter ser etterpå det brevene sa, også når BH begynte med det nyeste. | planlagt | — | #3353, #3254, #818 | — | [BF-58.md](BF-58.md) |

## Kildene

Hvert vedtak og hver rad i domenetabellen forløpene viser til, og hvor. En kontroll
kjøres i CI. En forståelse prøves manuelt og i brukertest. Et planlagt forløp bygger
på kilden, men har ingen kontroller ennå.

| Kilde | Kontroller | Forståelse | Planlagt |
| --- | --- | --- | --- |
| [B-10](../../plans/vedtak.md#b-10) | — | — | BF-53 |
| [B-15](../../plans/vedtak.md#b-15) | — | — | BF-01V |
| [B-17](../../plans/vedtak.md#b-17) | — | BF-37 te-skal-varsle | BF-06, BF-14, BF-20 |
| [B-20](../../plans/vedtak.md#b-20) | — | — | BF-53 |
| [DL-U2](../../plans/vedtak.md#dl-u2) | — | — | BF-06, BF-07 |
| [DL-U6](../../plans/vedtak.md#dl-u6) | — | — | BF-06 |
| [DL-U17](../../plans/vedtak.md#dl-u17) | — | — | BF-53, BF-54, BF-55, BF-56 |
| [DL-U18](../../plans/vedtak.md#dl-u18) | — | — | BF-54 |
| [DL-U19](../../plans/vedtak.md#dl-u19) | — | — | BF-54 |
| [DL-U20](../../plans/vedtak.md#dl-u20) | — | — | BF-54 |
| [EO-U3](../../plans/vedtak.md#eo-u3) | — | — | BF-06 |
| [EO-U4](../../plans/vedtak.md#eo-u4) | — | — | BF-06 |
| [EO-U8](../../plans/vedtak.md#eo-u8) | — | — | BF-06 |
| [EO-U13](../../plans/vedtak.md#eo-u13) | — | BF-44 bh-har-registrert-eposten | BF-01V |
| [EO-U14](../../plans/vedtak.md#eo-u14) | — | — | BF-06 |
| [EO-U15](../../plans/vedtak.md#eo-u15) | — | — | BF-06 |
| [EO-U16](../../plans/vedtak.md#eo-u16) | — | — | BF-06 |
| [EO-U17](../../plans/vedtak.md#eo-u17) | — | — | BF-06 |
| [EO-U18](../../plans/vedtak.md#eo-u18) | — | — | BF-06 |
| [EO-U19](../../plans/vedtak.md#eo-u19) | — | — | BF-06 |
| [EO-U20](../../plans/vedtak.md#eo-u20) | — | — | BF-06 |
| [EO-U21](../../plans/vedtak.md#eo-u21) | — | — | BF-06 |
| [EO-U22](../../plans/vedtak.md#eo-u22) | — | — | BF-06 |
| [EO-U23](../../plans/vedtak.md#eo-u23) | — | — | BF-06 |
| [EO-U24](../../plans/vedtak.md#eo-u24) | — | — | BF-06 |
| [EO-U25](../../plans/vedtak.md#eo-u25) | — | BF-03 bh-har-sendt-innlegg | BF-06 |
| [EO-U26](../../plans/vedtak.md#eo-u26) | — | — | BF-06 |
| [EO-U27](../../plans/vedtak.md#eo-u27) | — | — | BF-06 |
| [EO-U28](../../plans/vedtak.md#eo-u28) | — | — | BF-06 |
| [EO-U29](../../plans/vedtak.md#eo-u29) | — | — | BF-06 |
| [EO-U30](../../plans/vedtak.md#eo-u30) | — | — | BF-06 |
| [EO-U33](../../plans/vedtak.md#eo-u33) | — | — | BF-06 |
| [EO-U34](../../plans/vedtak.md#eo-u34) | — | — | BF-06 |
| [EO-U36](../../plans/vedtak.md#eo-u36) | — | — | BF-06 |
| [EO-U38](../../plans/vedtak.md#eo-u38) | — | — | BF-06, BF-10, BF-14 |
| [EO-U40](../../plans/vedtak.md#eo-u40) | — | — | BF-06 |
| [EO-U41](../../plans/vedtak.md#eo-u41) | — | — | BF-06, BF-20 |
| [EO-U42](../../plans/vedtak.md#eo-u42) | — | — | BF-06 |
| [EO-U43](../../plans/vedtak.md#eo-u43) | — | — | BF-06 |
| [EO-U44](../../plans/vedtak.md#eo-u44) | — | — | BF-06 |
| [EO-U49](../../plans/vedtak.md#eo-u49) | BF-06B bh-skal-sende-endringsordren, BF-06B te-har-mottatt-endringsordren | BF-03 innlegg-etter-enigheten, BF-06B bh-skal-sende-endringsordren, BF-06B te-har-mottatt-endringsordren, BF-08 te-har-mottatt-svaret, BF-37 te-skal-varsle, BF-49 endringsordren-er-lagt-til, BF-50 saken-inngaar-i-en-endringsordre, BF-50 datoen-er-rettet-i-en-lukket-sak | BF-06, BF-10, BF-14, BF-53, BF-56 |
| [EO-U52](../../plans/vedtak.md#eo-u52) | — | BF-06B te-har-mottatt-endringsordren | — |
| [EO-U54](../../plans/vedtak.md#eo-u54) | — | — | BF-06 |
| [EO-U57](../../plans/vedtak.md#eo-u57) | — | — | BF-06 |
| [EO-U58](../../plans/vedtak.md#eo-u58) | — | — | BF-06 |
| [EO-U59](../../plans/vedtak.md#eo-u59) | — | — | BF-06, BF-53 |
| [EO-U60](../../plans/vedtak.md#eo-u60) | — | — | BF-06, BF-53 |
| [EO-U61](../../plans/vedtak.md#eo-u61) | — | — | BF-06, BF-53 |
| [EO-U62](../../plans/vedtak.md#eo-u62) | — | — | BF-06 |
| [EO-U64](../../plans/vedtak.md#eo-u64) | — | — | BF-06, BF-53 |
| [EO-U66](../../plans/vedtak.md#eo-u66) | — | — | BF-06 |
| [EO-U68](../../plans/vedtak.md#eo-u68) | — | — | BF-06 |
| [EO-U70](../../plans/vedtak.md#eo-u70) | — | — | BF-06 |
| [EO-U71](../../plans/vedtak.md#eo-u71) | — | — | BF-06 |
| [EO-U73](../../plans/vedtak.md#eo-u73) | — | — | BF-06, BF-53 |
| [EO-U74](../../plans/vedtak.md#eo-u74) | — | — | BF-53 |
| [EO-U75](../../plans/vedtak.md#eo-u75) | — | — | BF-53 |
| [EO-U76](../../plans/vedtak.md#eo-u76) | — | — | BF-06, BF-53 |
| [EO-U77](../../plans/vedtak.md#eo-u77) | — | BF-45 te-har-mottatt-svaret | BF-20 |
| [EO-U79](../../plans/vedtak.md#eo-u79) | — | — | BF-06 |
| [EO-U80](../../plans/vedtak.md#eo-u80) | — | — | BF-06 |
| [EO-U81](../../plans/vedtak.md#eo-u81) | — | — | BF-06, BF-14, BF-53 |
| [EO-U82](../../plans/vedtak.md#eo-u82) | — | — | BF-06 |
| [EO-U83](../../plans/vedtak.md#eo-u83) | — | — | BF-06 |
| [EO-U84](../../plans/vedtak.md#eo-u84) | — | — | BF-06 |
| [EO-U85](../../plans/vedtak.md#eo-u85) | — | — | BF-06 |
| [EO-U86](../../plans/vedtak.md#eo-u86) | — | — | BF-06 |
| [EO-U87](../../plans/vedtak.md#eo-u87) | — | — | BF-06 |
| [EO-U88](../../plans/vedtak.md#eo-u88) | — | — | BF-06, BF-56 |
| [EO-U89](../../plans/vedtak.md#eo-u89) | — | — | BF-06, BF-14 |
| [EO-U90](../../plans/vedtak.md#eo-u90) | — | — | BF-06, BF-14, BF-56 |
| [EO-U91](../../plans/vedtak.md#eo-u91) | — | — | BF-06 |
| [EO-U92](../../plans/vedtak.md#eo-u92) | — | — | BF-06 |
| [EO-U93](../../plans/vedtak.md#eo-u93) | — | — | BF-06 |
| [EO-U94](../../plans/vedtak.md#eo-u94) | — | — | BF-06 |
| [EO-U95](../../plans/vedtak.md#eo-u95) | — | — | BF-06 |
| [EO-U96](../../plans/vedtak.md#eo-u96) | — | — | BF-06 |
| [EO-U97](../../plans/vedtak.md#eo-u97) | — | — | BF-06 |
| [EO-U98](../../plans/vedtak.md#eo-u98) | — | — | BF-06 |
| [EO-U99](../../plans/vedtak.md#eo-u99) | — | — | BF-06, BF-53 |
| [EO-U100](../../plans/vedtak.md#eo-u100) | — | — | BF-06, BF-14 |
| [EO-U101](../../plans/vedtak.md#eo-u101) | — | — | BF-06 |
| [FO-U1](../../plans/vedtak.md#fo-u1) | — | BF-45 te-har-mottatt-svaret | — |
| [FO-U5](../../plans/vedtak.md#fo-u5) | — | BF-45 te-har-mottatt-svaret, BF-46 te-etter-akseptfristen | — |
| [FO-U6](../../plans/vedtak.md#fo-u6) | — | BF-47 bh-skal-be-om-dagene | — |
| [FO-U10](../../plans/vedtak.md#fo-u10) | — | — | BF-06, BF-56 |
| [GFK-U2](../../plans/vedtak.md#gfk-u2) | — | BF-03 bh-har-sendt-innlegg, BF-08 bh-har-mottatt-paaberopelsen, BF-49 svaret-er-lagt-til | — |
| [GFK-U3](../../plans/vedtak.md#gfk-u3) | — | BF-45 bh-har-registrert-fremdriftsplanen | — |
| [GFK-U4](../../plans/vedtak.md#gfk-u4) | — | BF-45 bh-har-registrert-fremdriftsplanen | — |
| [GFK-U7](../../plans/vedtak.md#gfk-u7) | — | — | BF-06, BF-55, BF-56, BF-58 |
| [GFK-U9](../../plans/vedtak.md#gfk-u9) | — | — | BF-56 |
| [GFK-U19](../../plans/vedtak.md#gfk-u19) | — | BF-45 bh-har-registrert-fremdriftsplanen | — |
| [GFK-U20](../../plans/vedtak.md#gfk-u20) | — | BF-45 bh-har-registrert-fremdriftsplanen | — |
| [GFK-U21](../../plans/vedtak.md#gfk-u21) | — | BF-45 bh-har-registrert-fremdriftsplanen | — |
| [GFK-U24](../../plans/vedtak.md#gfk-u24) | — | — | BF-20 |
| [GFK-U26](../../plans/vedtak.md#gfk-u26) | — | BF-45 te-har-mottatt-svaret | — |
| [GFK-U27](../../plans/vedtak.md#gfk-u27) | — | — | BF-20 |
| [GFK-U28](../../plans/vedtak.md#gfk-u28) | — | — | BF-20 |
| [GFK-U29](../../plans/vedtak.md#gfk-u29) | — | — | BF-06, BF-54, BF-55, BF-56 |
| [GFK-U32](../../plans/vedtak.md#gfk-u32) | — | — | BF-06 |
| [GFK-U33](../../plans/vedtak.md#gfk-u33) | — | — | BF-06, BF-56 |
| [GFK-U34](../../plans/vedtak.md#gfk-u34) | — | — | BF-06, BF-54, BF-55, BF-56 |
| [GFK-U35](../../plans/vedtak.md#gfk-u35) | — | — | BF-06, BF-53 |
| [GFK-U36](../../plans/vedtak.md#gfk-u36) | — | — | BF-06, BF-56 |
| [GFK-U37](../../plans/vedtak.md#gfk-u37) | — | — | BF-06 |
| [GFK-U39](../../plans/vedtak.md#gfk-u39) | — | — | BF-56 |
| [GFK-U40](../../plans/vedtak.md#gfk-u40) | — | — | BF-56, BF-58 |
| [GFK-U41](../../plans/vedtak.md#gfk-u41) | — | — | BF-56 |
| [GFK-U42](../../plans/vedtak.md#gfk-u42) | — | — | BF-56 |
| [GFK-U43](../../plans/vedtak.md#gfk-u43) | — | — | BF-56 |
| [GFK-U45](../../plans/vedtak.md#gfk-u45) | — | — | BF-56 |
| [GFK-U46](../../plans/vedtak.md#gfk-u46) | — | — | BF-56 |
| [GFK-U47](../../plans/vedtak.md#gfk-u47) | — | — | BF-56 |
| [GFK-U48](../../plans/vedtak.md#gfk-u48) | — | — | BF-56 |
| [GFK-U49](../../plans/vedtak.md#gfk-u49) | — | — | BF-56 |
| [GFK-U51](../../plans/vedtak.md#gfk-u51) | — | — | BF-56 |
| [GFK-U52](../../plans/vedtak.md#gfk-u52) | — | — | BF-56 |
| [GFK-U53](../../plans/vedtak.md#gfk-u53) | — | — | BF-56 |
| [GFK-U54](../../plans/vedtak.md#gfk-u54) | — | — | BF-56 |
| [GFK-U55](../../plans/vedtak.md#gfk-u55) | — | BF-45 bh-har-registrert-fremdriftsplanen | BF-06, BF-20, BF-56 |
| [GR-U1](../../plans/vedtak.md#gr-u1) | — | BF-08 bh-har-mottatt-paaberopelsen, BF-08 te-har-mottatt-svaret | — |
| [GR-U7](../../plans/vedtak.md#gr-u7) | BF-01 forholdet-er-godkjent, BF-01 bh-har-mottatt-vederlagskravet, BF-01 te-har-mottatt-svaret, BF-01 te-har-godtatt-svaret, BF-04 forholdet-er-avslaatt, BF-04 bh-har-mottatt-vederlagskravet, BF-04 te-har-mottatt-svaret, BF-08 te-har-mottatt-svaret, BF-44 bh-har-mottatt-kravet, BF-44 te-har-mottatt-svaret, BF-45 bh-har-mottatt-kravet, BF-45 te-har-mottatt-svaret, BF-46 bh-har-mottatt-aksepten | BF-01 forholdet-er-godkjent, BF-01 bh-har-mottatt-vederlagskravet, BF-04 forholdet-er-avslaatt, BF-08 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret | BF-01V, BF-14 |
| [GR-U8](../../plans/vedtak.md#gr-u8) | — | BF-44 te-har-mottatt-svaret | — |
| [GR-U9](../../plans/vedtak.md#gr-u9) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [GR-U10](../../plans/vedtak.md#gr-u10) | — | BF-08 te-har-mottatt-svaret | — |
| [GR-U11](../../plans/vedtak.md#gr-u11) | — | BF-05 start, BF-08 te-har-mottatt-svaret, BF-52 te-har-mottatt-svaret | — |
| [GR-U12](../../plans/vedtak.md#gr-u12) | BF-08 te-har-mottatt-svaret | BF-08 te-har-mottatt-svaret | — |
| [GR-U13](../../plans/vedtak.md#gr-u13) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [GR-U14](../../plans/vedtak.md#gr-u14) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [GR-U15](../../plans/vedtak.md#gr-u15) | BF-05 start | BF-05 start | — |
| [GR-U18](../../plans/vedtak.md#gr-u18) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [GR-U22](../../plans/vedtak.md#gr-u22) | — | BF-05 start, BF-08 te-har-mottatt-svaret | BF-10 |
| [GR-U23](../../plans/vedtak.md#gr-u23) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [GR-U27](../../plans/vedtak.md#gr-u27) | — | BF-02A te-har-mottatt-svaret, BF-03 innlegg-etter-enigheten, BF-48 te-har-mottatt-svaret, BF-51 fristsporet-er-tomt | BF-06, BF-10 |
| [GR-U28](../../plans/vedtak.md#gr-u28) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [GR-U31](../../plans/vedtak.md#gr-u31) | — | BF-05 start, BF-08 bh-har-mottatt-paaberopelsen, BF-08 te-har-mottatt-svaret, BF-52 te-har-mottatt-svaret | — |
| [GR-U32](../../plans/vedtak.md#gr-u32) | — | BF-08 bh-har-mottatt-paaberopelsen | BF-53 |
| [GR-U34](../../plans/vedtak.md#gr-u34) | BF-01 te-har-mottatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret | BF-08 bh-har-mottatt-paaberopelsen, BF-08 te-har-mottatt-svaret, BF-08 te-har-godtatt-svaret, BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret | BF-55 |
| [GR-U35](../../plans/vedtak.md#gr-u35) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [GR-U36](../../plans/vedtak.md#gr-u36) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [GR-U38](../../plans/vedtak.md#gr-u38) | — | — | BF-20 |
| [GR-U39](../../plans/vedtak.md#gr-u39) | — | — | BF-20 |
| [GR-U40](../../plans/vedtak.md#gr-u40) | — | BF-05 start, BF-05 paaberopelsen-er-sendt | — |
| [GR-U42](../../plans/vedtak.md#gr-u42) | — | — | BF-06 |
| [GR-U43](../../plans/vedtak.md#gr-u43) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [GR-U44](../../plans/vedtak.md#gr-u44) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [GR-U45](../../plans/vedtak.md#gr-u45) | — | — | BF-55 |
| [GR-U47](../../plans/vedtak.md#gr-u47) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [HF-U1](../../plans/vedtak.md#hf-u1) | BF-01 te-har-mottatt-svaret, BF-04 te-har-mottatt-svaret | BF-03 te-har-sendt-innlegg, BF-08 bh-har-mottatt-paaberopelsen | BF-01V, BF-07 |
| [HF-U2](../../plans/vedtak.md#hf-u2) | — | — | BF-01V |
| [HF-U3](../../plans/vedtak.md#hf-u3) | — | BF-03 te-har-sendt-innlegg | — |
| [HF-U5](../../plans/vedtak.md#hf-u5) | — | BF-45 te-har-mottatt-svaret | BF-20 |
| [HF-U6](../../plans/vedtak.md#hf-u6) | — | — | BF-01V |
| [HF-U8](../../plans/vedtak.md#hf-u8) | — | — | BF-02B |
| [HF-U9](../../plans/vedtak.md#hf-u9) | — | BF-01 te-har-mottatt-svaret | BF-01V |
| [HF-U11](../../plans/vedtak.md#hf-u11) | — | BF-45 bh-har-mottatt-kravet, BF-47 te-har-mottatt-foresporselen, BF-51 sporene-er-tomme | — |
| [HF-U12](../../plans/vedtak.md#hf-u12) | — | — | BF-06 |
| [HF-U21](../../plans/vedtak.md#hf-u21) | — | — | BF-10 |
| [HF-U22](../../plans/vedtak.md#hf-u22) | — | BF-46 te-etter-akseptfristen | BF-14 |
| [HF-U23](../../plans/vedtak.md#hf-u23) | BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret, BF-46 te-etter-akseptfristen, BF-46 bh-har-mottatt-aksepten | BF-03 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret, BF-46 te-etter-akseptfristen, BF-46 bh-har-mottatt-aksepten | BF-10 |
| [HF-U24](../../plans/vedtak.md#hf-u24) | BF-46 te-etter-akseptfristen, BF-46 bh-har-mottatt-aksepten | BF-45 te-har-mottatt-svaret, BF-46 te-etter-akseptfristen, BF-46 bh-har-mottatt-aksepten | — |
| [HF-U27](../../plans/vedtak.md#hf-u27) | — | BF-08 te-har-mottatt-svaret | — |
| [HF-U28](../../plans/vedtak.md#hf-u28) | — | — | BF-14 |
| [HF-U29](../../plans/vedtak.md#hf-u29) | — | BF-08 te-har-mottatt-svaret | — |
| [HF-U35](../../plans/vedtak.md#hf-u35) | BF-02D saken-er-lukket, BF-08 te-har-godtatt-svaret | BF-02D saken-er-lukket, BF-08 te-har-mottatt-svaret, BF-08 te-har-godtatt-svaret | BF-06 |
| [HF-U37](../../plans/vedtak.md#hf-u37) | BF-02D saken-er-lukket, BF-08 te-har-godtatt-svaret | BF-08 te-har-mottatt-svaret | — |
| KA-01 | BF-01 start, BF-01 bh-har-mottatt-vederlagskravet, BF-04 start, BF-04 bh-har-mottatt-vederlagskravet, BF-08 start, BF-08 bh-har-mottatt-paaberopelsen, BF-44 bh-har-mottatt-kravet, BF-45 bh-har-mottatt-kravet | — | — |
| [KA-U1](../../plans/vedtak.md#ka-u1) | BF-01 te-har-godtatt-svaret, BF-46 bh-har-mottatt-aksepten | BF-01 te-har-mottatt-svaret, BF-03 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret | BF-01V, BF-20 |
| [KA-U2](../../plans/vedtak.md#ka-u2) | BF-01 bh-har-mottatt-vederlagskravet, BF-04 bh-har-mottatt-vederlagskravet, BF-08 bh-har-mottatt-paaberopelsen, BF-44 bh-har-mottatt-kravet, BF-45 bh-har-mottatt-kravet, BF-51 sporene-er-tomme | BF-45 te-skal-kreve-fristen, BF-51 sporene-er-tomme, BF-52 te-skal-kreve-vederlaget, BF-52 te-har-mottatt-svaret | — |
| [KA-U4](../../plans/vedtak.md#ka-u4) | BF-01 te-har-mottatt-svaret, BF-04 te-har-mottatt-svaret | — | BF-20 |
| [KA-U8](../../plans/vedtak.md#ka-u8) | — | — | BF-20 |
| [KA-U10](../../plans/vedtak.md#ka-u10) | BF-01 te-har-mottatt-svaret, BF-01 te-har-godtatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret | BF-01 te-har-godtatt-svaret | BF-01V, BF-07 |
| [KA-U16](../../plans/vedtak.md#ka-u16) | — | BF-50 varseldatoen-er-rettet-til-en-senere-dato | BF-01V |
| [KA-U19](../../plans/vedtak.md#ka-u19) | — | — | BF-01V, BF-10 |
| [KA-U22](../../plans/vedtak.md#ka-u22) | — | BF-45 te-har-mottatt-svaret | BF-20, BF-57 |
| [KA-U24](../../plans/vedtak.md#ka-u24) | — | — | BF-01V |
| [KA-U31](../../plans/vedtak.md#ka-u31) | — | — | BF-01V |
| [KA-U33](../../plans/vedtak.md#ka-u33) | — | — | BF-20 |
| [KA-U41](../../plans/vedtak.md#ka-u41) | — | — | BF-01V |
| [KA-U43](../../plans/vedtak.md#ka-u43) | — | BF-08 bh-har-mottatt-paaberopelsen | BF-01V |
| [KA-U45](../../plans/vedtak.md#ka-u45) | — | BF-03 te-har-mottatt-svaret | BF-06 |
| [KA-U46](../../plans/vedtak.md#ka-u46) | BF-03 bh-har-sendt-innlegg | BF-03 bh-har-sendt-innlegg | BF-01V |
| [KA-U47](../../plans/vedtak.md#ka-u47) | — | — | BF-01V |
| [KA-U51](../../plans/vedtak.md#ka-u51) | — | BF-08 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret | BF-06, BF-10, BF-14 |
| [KA-U52](../../plans/vedtak.md#ka-u52) | — | BF-02C te-vil-sende-ny-versjon, BF-03 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret, BF-50 kravdatoen-er-rettet | BF-10, BF-14, BF-55, BF-56 |
| [KA-U53](../../plans/vedtak.md#ka-u53) | — | — | BF-14 |
| [KA-U54](../../plans/vedtak.md#ka-u54) | — | — | BF-14 |
| [KA-U55](../../plans/vedtak.md#ka-u55) | — | — | BF-14 |
| [KA-U56](../../plans/vedtak.md#ka-u56) | — | — | BF-14, BF-20 |
| [KA-U57](../../plans/vedtak.md#ka-u57) | — | — | BF-14 |
| [KA-U59](../../plans/vedtak.md#ka-u59) | — | — | BF-14 |
| [KA-U60](../../plans/vedtak.md#ka-u60) | — | — | BF-14 |
| [KA-U61](../../plans/vedtak.md#ka-u61) | — | — | BF-14 |
| [KA-U62](../../plans/vedtak.md#ka-u62) | — | BF-44 bh-har-registrert-eposten | BF-14 |
| [KA-U63](../../plans/vedtak.md#ka-u63) | — | — | BF-14 |
| [KA-U64](../../plans/vedtak.md#ka-u64) | — | — | BF-14 |
| [KA-U65](../../plans/vedtak.md#ka-u65) | — | — | BF-14 |
| [KA-U66](../../plans/vedtak.md#ka-u66) | — | — | BF-14 |
| [KA-U67](../../plans/vedtak.md#ka-u67) | — | — | BF-06, BF-14 |
| [KA-U68](../../plans/vedtak.md#ka-u68) | — | — | BF-14 |
| [KA-U69](../../plans/vedtak.md#ka-u69) | — | — | BF-14 |
| [KA-U70](../../plans/vedtak.md#ka-u70) | — | — | BF-14 |
| [KA-U71](../../plans/vedtak.md#ka-u71) | — | — | BF-14 |
| [KA-U72](../../plans/vedtak.md#ka-u72) | — | — | BF-14 |
| [KA-U73](../../plans/vedtak.md#ka-u73) | — | BF-45 bh-har-mottatt-kravet, BF-45 te-har-mottatt-svaret | BF-20 |
| [KA-U74](../../plans/vedtak.md#ka-u74) | BF-45 te-har-mottatt-svaret | BF-45 bh-har-mottatt-kravet, BF-45 te-har-mottatt-svaret | BF-20 |
| [KA-U75](../../plans/vedtak.md#ka-u75) | — | BF-45 te-har-mottatt-svaret | BF-14, BF-20 |
| [KA-U76](../../plans/vedtak.md#ka-u76) | — | BF-45 te-har-mottatt-svaret | BF-20 |
| [KA-U77](../../plans/vedtak.md#ka-u77) | — | BF-45 te-har-mottatt-svaret | BF-20 |
| [KA-U78](../../plans/vedtak.md#ka-u78) | BF-45 te-har-mottatt-svaret | BF-45 te-har-mottatt-svaret | BF-20 |
| [KA-U79](../../plans/vedtak.md#ka-u79) | — | BF-45 bh-har-mottatt-kravet, BF-45 te-har-mottatt-svaret | BF-20 |
| [KA-U80](../../plans/vedtak.md#ka-u80) | — | BF-45 te-har-mottatt-svaret | — |
| [KA-U81](../../plans/vedtak.md#ka-u81) | — | BF-45 te-har-mottatt-svaret | — |
| [KA-U84](../../plans/vedtak.md#ka-u84) | BF-45 te-har-mottatt-svaret | BF-45 te-har-mottatt-svaret | BF-20 |
| [KA-U87](../../plans/vedtak.md#ka-u87) | — | BF-03 te-har-mottatt-svaret, BF-03 bh-har-sendt-innlegg, BF-08 te-har-mottatt-svaret, BF-08 te-har-godtatt-svaret | BF-06 |
| [KA-U88](../../plans/vedtak.md#ka-u88) | — | — | BF-55 |
| [KA-U90](../../plans/vedtak.md#ka-u90) | — | — | BF-14 |
| [KA-U91](../../plans/vedtak.md#ka-u91) | — | — | BF-06 |
| [KA-U92](../../plans/vedtak.md#ka-u92) | — | — | BF-10, BF-14 |
| [KA-U97](../../plans/vedtak.md#ka-u97) | — | BF-45 te-har-mottatt-svaret | BF-20, BF-57 |
| [KA-U98](../../plans/vedtak.md#ka-u98) | — | — | BF-14 |
| [KT-U3](../../plans/vedtak.md#kt-u3) | — | BF-05 paaberopelsen-er-sendt | — |
| [KT-U6](../../plans/vedtak.md#kt-u6) | — | BF-05 paaberopelsen-er-sendt | — |
| [KT-U7](../../plans/vedtak.md#kt-u7) | — | BF-05 start | — |
| [KT-U8](../../plans/vedtak.md#kt-u8) | — | — | BF-06 |
| [KT-U10](../../plans/vedtak.md#kt-u10) | — | BF-05 start | — |
| [KT-U11](../../plans/vedtak.md#kt-u11) | BF-05 start, BF-05 paaberopelsen-er-sendt | BF-05 start | — |
| [KT-U12](../../plans/vedtak.md#kt-u12) | — | BF-05 start | BF-53 |
| [LV-U1](../../plans/vedtak.md#lv-u1) | — | — | BF-01V, BF-07 |
| [LV-U2](../../plans/vedtak.md#lv-u2) | — | BF-46 te-etter-akseptfristen, BF-47 te-har-mottatt-foresporselen | BF-01V, BF-07 |
| [LV-U3](../../plans/vedtak.md#lv-u3) | — | BF-37 te-skal-varsle | BF-01V |
| [LV-U4](../../plans/vedtak.md#lv-u4) | — | BF-05 start, BF-08 bh-har-mottatt-paaberopelsen, BF-44 bh-har-mottatt-kravet, BF-50 varseldatoen-er-rettet-til-en-senere-dato, BF-50 kravdatoen-er-rettet | BF-01V |
| [LV-U7](../../plans/vedtak.md#lv-u7) | — | — | BF-01V |
| [LV-U8](../../plans/vedtak.md#lv-u8) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [LV-U9](../../plans/vedtak.md#lv-u9) | — | BF-05 paaberopelsen-er-sendt, BF-46 te-etter-akseptfristen | BF-01V |
| [LV-U14](../../plans/vedtak.md#lv-u14) | — | BF-44 bh-har-registrert-eposten, BF-45 bh-har-registrert-fremdriftsplanen | — |
| [LV-U16](../../plans/vedtak.md#lv-u16) | — | — | BF-01V |
| [LV-U18](../../plans/vedtak.md#lv-u18) | — | BF-47 te-har-mottatt-foresporselen | BF-07 |
| [LV-U23](../../plans/vedtak.md#lv-u23) | — | — | BF-07 |
| [LV-U25](../../plans/vedtak.md#lv-u25) | — | BF-47 te-har-mottatt-foresporselen, BF-48 te-skal-kreve-vederlaget, BF-48 te-har-mottatt-svaret | BF-01V |
| [LV-U27](../../plans/vedtak.md#lv-u27) | BF-01 forholdet-er-godkjent, BF-01 bh-har-mottatt-vederlagskravet, BF-01 te-har-mottatt-svaret, BF-01 te-har-godtatt-svaret | BF-02A te-har-mottatt-svaret, BF-03 te-har-sendt-innlegg, BF-47 te-har-mottatt-foresporselen, BF-50 varseldatoen-er-rettet-til-en-senere-dato | BF-07 |
| [LV-U28](../../plans/vedtak.md#lv-u28) | — | — | BF-07 |
| [LV-U29](../../plans/vedtak.md#lv-u29) | — | BF-50 kravdatoen-er-rettet | — |
| [LV-U31](../../plans/vedtak.md#lv-u31) | — | — | BF-01V |
| [LV-U32](../../plans/vedtak.md#lv-u32) | — | — | BF-01V |
| [LV-U33](../../plans/vedtak.md#lv-u33) | — | BF-44 te-har-mottatt-svaret | — |
| [LV-U34](../../plans/vedtak.md#lv-u34) | — | BF-08 bh-har-mottatt-paaberopelsen | BF-01V |
| [LV-U35](../../plans/vedtak.md#lv-u35) | — | BF-02A te-har-mottatt-svaret, BF-05 start, BF-08 bh-har-mottatt-paaberopelsen | — |
| [LV-U37](../../plans/vedtak.md#lv-u37) | — | BF-44 te-har-mottatt-svaret | — |
| [LV-U39](../../plans/vedtak.md#lv-u39) | — | BF-08 bh-har-mottatt-paaberopelsen | BF-01V |
| [LV-U41](../../plans/vedtak.md#lv-u41) | — | BF-01 forholdet-er-godkjent, BF-01 bh-har-mottatt-vederlagskravet, BF-04 forholdet-er-avslaatt, BF-04 bh-har-mottatt-vederlagskravet, BF-04 te-har-mottatt-svaret, BF-05 start, BF-08 bh-har-mottatt-paaberopelsen | BF-01V, BF-10, BF-53 |
| [LV-U42](../../plans/vedtak.md#lv-u42) | — | BF-49 te-aapner-traaden, BF-49 bh-svarer-etter-det-eldre-kravet | BF-07, BF-14 |
| [LV-U43](../../plans/vedtak.md#lv-u43) | — | BF-05 start | — |
| [LV-U44](../../plans/vedtak.md#lv-u44) | — | — | BF-07 |
| [LV-U45](../../plans/vedtak.md#lv-u45) | — | BF-49 te-har-lagt-til-varselet, BF-49 te-aapner-traaden | BF-07, BF-14 |
| [LV-U46](../../plans/vedtak.md#lv-u46) | — | BF-46 te-etter-akseptfristen | BF-07 |
| [LV-U47](../../plans/vedtak.md#lv-u47) | — | — | BF-07 |
| [LV-U48](../../plans/vedtak.md#lv-u48) | — | — | BF-07 |
| [LV-U49](../../plans/vedtak.md#lv-u49) | BF-01 forholdet-er-godkjent, BF-01 bh-har-mottatt-vederlagskravet, BF-01 te-har-mottatt-svaret, BF-01 te-har-godtatt-svaret | — | BF-07 |
| [LV-U50](../../plans/vedtak.md#lv-u50) | — | — | BF-07, BF-10 |
| [LV-U51](../../plans/vedtak.md#lv-u51) | — | — | BF-07 |
| [LV-U52](../../plans/vedtak.md#lv-u52) | — | BF-03 te-har-mottatt-svaret | BF-07 |
| [LV-U53](../../plans/vedtak.md#lv-u53) | — | BF-02A te-har-mottatt-svaret, BF-02C ny-versjon-etter-korrigeringen, BF-03 te-har-sendt-innlegg, BF-08 bh-har-mottatt-paaberopelsen, BF-50 varseldatoen-er-rettet-til-en-senere-dato | BF-02B, BF-07, BF-10, BF-54 |
| [LV-U54](../../plans/vedtak.md#lv-u54) | — | — | BF-10 |
| [LV-U55](../../plans/vedtak.md#lv-u55) | — | BF-50 varseldatoen-er-rettet-til-en-senere-dato | — |
| [LV-U56](../../plans/vedtak.md#lv-u56) | — | BF-02A korrigeringen-er-sendt, BF-02C ny-versjon-etter-korrigeringen, BF-50 kravdatoen-er-rettet | BF-10 |
| [LV-U57](../../plans/vedtak.md#lv-u57) | — | BF-02A korrigeringen-er-sendt, BF-05 start | BF-10 |
| [LV-U62](../../plans/vedtak.md#lv-u62) | — | BF-49 bh-legger-til-fra-motparten, BF-49 te-har-lagt-til-varselet, BF-49 te-aapner-traaden | — |
| [LV-U66](../../plans/vedtak.md#lv-u66) | — | — | BF-01V |
| [LV-U67](../../plans/vedtak.md#lv-u67) | — | — | BF-01V |
| [LV-U68](../../plans/vedtak.md#lv-u68) | — | — | BF-01V |
| [LV-U70](../../plans/vedtak.md#lv-u70) | — | — | BF-14 |
| [LV-U71](../../plans/vedtak.md#lv-u71) | — | — | BF-01V, BF-14 |
| [LV-U73](../../plans/vedtak.md#lv-u73) | — | BF-08 te-har-mottatt-svaret | — |
| [LV-U75](../../plans/vedtak.md#lv-u75) | — | BF-03 te-har-mottatt-svaret | BF-02B, BF-07 |
| [LV-U76](../../plans/vedtak.md#lv-u76) | — | — | BF-20 |
| [LV-U77](../../plans/vedtak.md#lv-u77) | BF-47 bh-skal-be-om-dagene-etter-innsigelsen | BF-47 bh-skal-be-om-dagene-etter-innsigelsen | BF-20 |
| [LV-U83](../../plans/vedtak.md#lv-u83) | — | BF-50 kravdatoen-er-rettet | — |
| [LV-U84](../../plans/vedtak.md#lv-u84) | — | — | BF-06 |
| [LV-U85](../../plans/vedtak.md#lv-u85) | — | BF-45 te-har-mottatt-svaret | — |
| [LV-U86](../../plans/vedtak.md#lv-u86) | — | — | BF-56 |
| [LV-U87](../../plans/vedtak.md#lv-u87) | — | — | BF-55, BF-56 |
| [LV-U88](../../plans/vedtak.md#lv-u88) | — | — | BF-06, BF-54, BF-56 |
| [LV-U91](../../plans/vedtak.md#lv-u91) | — | — | BF-07 |
| [LV-U92](../../plans/vedtak.md#lv-u92) | — | BF-50 varseldatoen-er-rettet-til-en-senere-dato | — |
| [LV-U93](../../plans/vedtak.md#lv-u93) | — | BF-02A te-har-mottatt-svaret | — |
| [LV-U94](../../plans/vedtak.md#lv-u94) | — | — | BF-01V |
| [LV-U95](../../plans/vedtak.md#lv-u95) | — | BF-03 te-har-mottatt-svaret | BF-02B, BF-07, BF-14 |
| [LV-U105](../../plans/vedtak.md#lv-u105) | — | — | BF-54 |
| [LV-U106](../../plans/vedtak.md#lv-u106) | — | — | BF-54 |
| [LV-U107](../../plans/vedtak.md#lv-u107) | — | BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret | BF-55 |
| [LV-U108](../../plans/vedtak.md#lv-u108) | — | BF-44 te-har-mottatt-svaret | — |
| [LV-U109](../../plans/vedtak.md#lv-u109) | — | — | BF-14 |
| [LV-U110](../../plans/vedtak.md#lv-u110) | — | — | BF-58 |
| [LV-U113](../../plans/vedtak.md#lv-u113) | — | — | BF-54 |
| [LV-U114](../../plans/vedtak.md#lv-u114) | — | — | BF-54 |
| [LV-U115](../../plans/vedtak.md#lv-u115) | — | — | BF-54 |
| [LV-U122](../../plans/vedtak.md#lv-u122) | — | BF-44 te-har-mottatt-svaret | BF-14 |
| [LV-U125](../../plans/vedtak.md#lv-u125) | — | — | BF-55 |
| [LV-U126](../../plans/vedtak.md#lv-u126) | — | — | BF-06 |
| [MM-U1](../../plans/vedtak.md#mm-u1) | — | — | BF-20 |
| [MM-U2](../../plans/vedtak.md#mm-u2) | BF-49 te-aapner-traaden | BF-49 te-aapner-traaden | — |
| [MM-U9](../../plans/vedtak.md#mm-u9) | BF-01 te-har-mottatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret | BF-08 bh-har-mottatt-paaberopelsen | BF-01V, BF-07 |
| [MM-U10](../../plans/vedtak.md#mm-u10) | — | BF-37 te-skal-varsle | — |
| [MM-U12](../../plans/vedtak.md#mm-u12) | — | — | BF-01V |
| [MM-U21](../../plans/vedtak.md#mm-u21) | — | BF-05 start | — |
| [MM-U23](../../plans/vedtak.md#mm-u23) | — | — | BF-01V |
| [MM-U24](../../plans/vedtak.md#mm-u24) | — | BF-46 te-etter-akseptfristen, BF-46 bh-har-mottatt-aksepten | BF-53 |
| [MM-U25](../../plans/vedtak.md#mm-u25) | BF-52 te-skal-kreve-vederlaget | BF-45 te-skal-kreve-fristen, BF-45 te-har-mottatt-svaret, BF-52 te-har-mottatt-svaret | BF-01V |
| [MM-U28](../../plans/vedtak.md#mm-u28) | — | — | BF-01V |
| [MM-U30](../../plans/vedtak.md#mm-u30) | — | BF-03 te-har-sendt-innlegg, BF-46 bh-har-mottatt-aksepten, BF-51 sporene-er-tomme | BF-57 |
| [MM-U31](../../plans/vedtak.md#mm-u31) | — | — | BF-57 |
| [MM-U32](../../plans/vedtak.md#mm-u32) | — | — | BF-01V |
| [MM-U33](../../plans/vedtak.md#mm-u33) | — | — | BF-01V, BF-14 |
| [MM-U34](../../plans/vedtak.md#mm-u34) | BF-01 te-har-mottatt-svaret, BF-01 te-har-godtatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret | BF-01 te-har-mottatt-svaret, BF-02C te-vil-sende-ny-versjon, BF-03 bh-har-sendt-innlegg, BF-08 te-har-mottatt-svaret, BF-37 te-skal-varsle, BF-44 te-har-mottatt-svaret | BF-01V, BF-02B, BF-10, BF-14 |
| [MM-U35](../../plans/vedtak.md#mm-u35) | — | BF-03 bh-har-sendt-innlegg, BF-04 te-har-mottatt-svaret | BF-01V |
| [MM-U36](../../plans/vedtak.md#mm-u36) | — | BF-03 bh-har-sendt-innlegg | BF-01V |
| [MM-U37](../../plans/vedtak.md#mm-u37) | — | — | BF-01V |
| [MM-U38](../../plans/vedtak.md#mm-u38) | — | — | BF-06 |
| [MM-U40](../../plans/vedtak.md#mm-u40) | — | BF-44 bh-har-mottatt-kravet, BF-44 te-har-mottatt-svaret | BF-53 |
| [MM-U41](../../plans/vedtak.md#mm-u41) | — | BF-05 start | — |
| [MM-U43](../../plans/vedtak.md#mm-u43) | — | — | BF-53 |
| [MM-U44](../../plans/vedtak.md#mm-u44) | — | BF-03 te-har-sendt-innlegg | — |
| [MM-U45](../../plans/vedtak.md#mm-u45) | — | — | BF-06, BF-53 |
| [MM-U46](../../plans/vedtak.md#mm-u46) | — | — | BF-53 |
| [MM-U47](../../plans/vedtak.md#mm-u47) | BF-03 te-har-mottatt-svaret, BF-03 te-har-sendt-innlegg, BF-03 bh-har-sendt-innlegg, BF-03 innlegg-etter-enigheten | BF-02A te-har-mottatt-svaret, BF-02D korrigeringen-er-sendt, BF-03 te-har-mottatt-svaret, BF-03 te-har-sendt-innlegg, BF-03 innlegg-etter-enigheten | BF-06, BF-10 |
| [MM-U48](../../plans/vedtak.md#mm-u48) | — | BF-03 bh-har-sendt-innlegg, BF-44 te-har-mottatt-svaret | — |
| [MM-U50](../../plans/vedtak.md#mm-u50) | BF-01 te-har-mottatt-svaret, BF-01 te-har-godtatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret, BF-46 bh-har-mottatt-aksepten | BF-01 te-har-godtatt-svaret, BF-02A korrigeringen-er-sendt, BF-37 te-skal-varsle, BF-44 te-har-mottatt-svaret, BF-45 bh-har-mottatt-kravet, BF-45 te-har-mottatt-svaret, BF-46 bh-har-mottatt-aksepten, BF-48 te-har-mottatt-svaret, BF-48 datoen-er-endret, BF-49 te-har-lagt-til-varselet, BF-49 svaret-er-lagt-til, BF-50 varseldatoen-er-rettet-til-en-senere-dato, BF-50 fristkravet-er-besvart-foer-rettingen, BF-50 varseldatoen-er-rettet-etter-svaret | BF-01V, BF-07 |
| [MM-U51](../../plans/vedtak.md#mm-u51) | BF-02D korrigeringen-er-sendt | BF-02A te-har-mottatt-svaret, BF-02D saken-er-lukket, BF-02D korrigeringen-er-sendt, BF-48 te-har-mottatt-svaret | — |
| [MM-U52](../../plans/vedtak.md#mm-u52) | BF-02A te-har-mottatt-svaret, BF-02A korrigeringen-er-sendt, BF-02C te-vil-sende-ny-versjon, BF-02C ny-versjon-etter-korrigeringen, BF-02D korrigeringen-er-sendt | BF-02A te-har-mottatt-svaret, BF-02A korrigeringen-er-sendt, BF-02C te-vil-sende-ny-versjon, BF-02C ny-versjon-etter-korrigeringen, BF-02D saken-er-lukket, BF-02D korrigeringen-er-sendt, BF-05 start | BF-10 |
| [MM-U53](../../plans/vedtak.md#mm-u53) | — | BF-48 te-har-mottatt-svaret | — |
| [MM-U54](../../plans/vedtak.md#mm-u54) | — | — | BF-10 |
| [MM-U56](../../plans/vedtak.md#mm-u56) | — | BF-03 te-har-sendt-innlegg | BF-10 |
| [MM-U58](../../plans/vedtak.md#mm-u58) | — | — | BF-56 |
| [MM-U59](../../plans/vedtak.md#mm-u59) | BF-02A te-har-mottatt-svaret, BF-02A korrigeringen-er-sendt, BF-02C te-vil-sende-ny-versjon, BF-02C ny-versjon-etter-korrigeringen, BF-02D korrigeringen-er-sendt | BF-02A te-har-mottatt-svaret, BF-02A korrigeringen-er-sendt, BF-02C te-vil-sende-ny-versjon, BF-02C ny-versjon-etter-korrigeringen, BF-02D saken-er-lukket, BF-02D korrigeringen-er-sendt, BF-03 innlegg-etter-enigheten, BF-05 start, BF-48 te-har-mottatt-svaret, BF-49 kravet-retter-dokumentasjonen, BF-50 te-har-lagt-til-varselet-og-kravet, BF-50 varseldatoen-er-rettet-til-en-senere-dato, BF-50 kravdatoen-er-rettet, BF-50 varseldatoen-er-rettet-to-ganger, BF-50 byggherren-kan-svare-paa-forholdet, BF-50 byggherren-kan-svare-paa-varslene-i-brevet, BF-50 byggherren-kan-svare-paa-vederlagskravet, BF-50 byggherren-kan-svare-bare-paa-varslene-i-kravet, BF-50 datoen-er-rettet-i-en-lukket-sak | BF-06, BF-10 |
| [MM-U60](../../plans/vedtak.md#mm-u60) | — | BF-03 te-har-mottatt-svaret, BF-37 te-skal-varsle | BF-06 |
| [MM-U61](../../plans/vedtak.md#mm-u61) | — | BF-50 varseldatoen-er-rettet-til-en-tidligere-dato | — |
| [MM-U62](../../plans/vedtak.md#mm-u62) | BF-08 te-har-godtatt-svaret | BF-51 fristsporet-er-tomt | — |
| [MM-U63](../../plans/vedtak.md#mm-u63) | — | BF-50 te-har-lagt-til-varselet-og-kravet, BF-50 varseldatoen-er-rettet-til-en-senere-dato, BF-50 varseldatoen-er-rettet-til-en-tidligere-dato, BF-50 kravdatoen-er-rettet, BF-50 varseldatoen-er-rettet-to-ganger, BF-50 saken-inngaar-i-en-endringsordre, BF-50 fristkravet-er-besvart-foer-rettingen, BF-50 varseldatoen-er-rettet-etter-svaret, BF-50 byggherren-kan-svare-paa-forholdet, BF-50 byggherren-kan-svare-paa-varslene-i-brevet, BF-50 byggherren-kan-svare-paa-vederlagskravet, BF-50 byggherren-kan-svare-bare-paa-varslene-i-kravet | — |
| [MM-U72](../../plans/vedtak.md#mm-u72) | — | — | BF-53 |
| [MM-U76](../../plans/vedtak.md#mm-u76) | — | — | BF-53 |
| [MM-U77](../../plans/vedtak.md#mm-u77) | — | — | BF-53 |
| [MM-U79](../../plans/vedtak.md#mm-u79) | BF-01 te-har-mottatt-svaret, BF-01 te-har-godtatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret | — | — |
| [MM-U80](../../plans/vedtak.md#mm-u80) | — | — | BF-53 |
| [MM-U81](../../plans/vedtak.md#mm-u81) | — | — | BF-53 |
| [OV-U2](../../plans/vedtak.md#ov-u2) | — | BF-45 te-har-mottatt-svaret | — |
| [OV-U3](../../plans/vedtak.md#ov-u3) | BF-51 sporene-er-tomme, BF-51 fristsporet-er-tomt | BF-44 te-har-mottatt-svaret, BF-51 sporene-er-tomme, BF-51 fristsporet-er-tomt | — |
| [OV-U4](../../plans/vedtak.md#ov-u4) | — | BF-51 sporene-er-tomme | BF-01V, BF-07 |
| [OV-U5](../../plans/vedtak.md#ov-u5) | BF-49 te-har-lagt-til-varselet, BF-52 te-skal-kreve-vederlaget, BF-52 te-har-sendt-varselet | BF-05 start, BF-49 te-har-lagt-til-varselet, BF-51 sporene-er-tomme, BF-51 fristsporet-er-tomt, BF-52 te-har-mottatt-svaret | BF-14 |
| [OV-U6](../../plans/vedtak.md#ov-u6) | — | BF-08 bh-har-mottatt-paaberopelsen, BF-49 endringsordren-er-lagt-til | — |
| [OV-U7](../../plans/vedtak.md#ov-u7) | — | BF-03 te-har-mottatt-svaret | — |
| [OV-U10](../../plans/vedtak.md#ov-u10) | — | BF-51 fristsporet-er-tomt | — |
| [OV-U11](../../plans/vedtak.md#ov-u11) | — | BF-05 start | — |
| [OV-U12](../../plans/vedtak.md#ov-u12) | — | BF-49 endringsordren-er-lagt-til | — |
| [OV-U13](../../plans/vedtak.md#ov-u13) | — | BF-49 endringsordren-er-lagt-til | — |
| [OV-U15](../../plans/vedtak.md#ov-u15) | — | — | BF-14 |
| [OV-U18](../../plans/vedtak.md#ov-u18) | — | — | BF-01V |
| [OV-U20](../../plans/vedtak.md#ov-u20) | — | — | BF-01V |
| [OV-U24](../../plans/vedtak.md#ov-u24) | — | BF-52 te-har-mottatt-svaret | — |
| [OV-U25](../../plans/vedtak.md#ov-u25) | BF-52 te-skal-kreve-vederlaget | — | — |
| [OV-U27](../../plans/vedtak.md#ov-u27) | BF-01 te-har-mottatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret | BF-01 bh-har-mottatt-vederlagskravet, BF-01 te-har-mottatt-svaret, BF-04 te-har-mottatt-svaret | BF-14 |
| [OV-U28](../../plans/vedtak.md#ov-u28) | — | — | BF-01V |
| [OV-U30](../../plans/vedtak.md#ov-u30) | — | — | BF-14 |
| [OV-U31](../../plans/vedtak.md#ov-u31) | — | BF-44 te-har-mottatt-svaret | BF-14 |
| [OV-U32](../../plans/vedtak.md#ov-u32) | BF-45 te-har-mottatt-svaret | BF-04 bh-har-mottatt-vederlagskravet, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret | BF-20 |
| [OV-U33](../../plans/vedtak.md#ov-u33) | — | BF-04 bh-har-mottatt-vederlagskravet, BF-45 te-har-mottatt-svaret | BF-20 |
| [OV-U39](../../plans/vedtak.md#ov-u39) | — | — | BF-20 |
| [OV-U42](../../plans/vedtak.md#ov-u42) | — | BF-45 te-har-mottatt-svaret | — |
| [OV-U44](../../plans/vedtak.md#ov-u44) | BF-44 bh-har-registrert-eposten, BF-45 bh-har-registrert-fremdriftsplanen | BF-44 bh-har-registrert-eposten, BF-45 bh-har-registrert-fremdriftsplanen | — |
| [OV-U46](../../plans/vedtak.md#ov-u46) | — | BF-49 endringsordren-er-lagt-til | — |
| [OV-U52](../../plans/vedtak.md#ov-u52) | — | BF-05 start | — |
| [OV-U54](../../plans/vedtak.md#ov-u54) | BF-01 te-har-godtatt-svaret, BF-02C te-vil-sende-ny-versjon | BF-01 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret | BF-02B |
| [OV-U55](../../plans/vedtak.md#ov-u55) | — | BF-05 start | — |
| [OV-U57](../../plans/vedtak.md#ov-u57) | — | BF-05 start | BF-10 |
| [OV-U62](../../plans/vedtak.md#ov-u62) | — | — | BF-01V |
| [OV-U63](../../plans/vedtak.md#ov-u63) | — | — | BF-20 |
| [OV-U69](../../plans/vedtak.md#ov-u69) | — | BF-08 bh-har-mottatt-paaberopelsen | BF-06 |
| [OV-U70](../../plans/vedtak.md#ov-u70) | — | — | BF-01V |
| [OV-U72](../../plans/vedtak.md#ov-u72) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [OV-U73](../../plans/vedtak.md#ov-u73) | — | BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret | BF-01V, BF-14 |
| [OV-U75](../../plans/vedtak.md#ov-u75) | — | BF-01 bh-har-mottatt-vederlagskravet, BF-04 bh-har-mottatt-vederlagskravet, BF-04 te-har-mottatt-svaret, BF-44 bh-har-mottatt-kravet, BF-52 te-skal-kreve-vederlaget | BF-01V |
| [OV-U76](../../plans/vedtak.md#ov-u76) | — | BF-01 forholdet-er-godkjent, BF-01 bh-har-mottatt-vederlagskravet, BF-04 forholdet-er-avslaatt, BF-04 bh-har-mottatt-vederlagskravet, BF-04 te-har-mottatt-svaret, BF-05 start | BF-01V |
| [OV-U77](../../plans/vedtak.md#ov-u77) | — | BF-05 start | — |
| [OV-U78](../../plans/vedtak.md#ov-u78) | — | BF-05 start | BF-01V |
| [OV-U79](../../plans/vedtak.md#ov-u79) | — | BF-03 innlegg-etter-enigheten, BF-05 start, BF-37 te-skal-varsle, BF-49 bh-legger-til-fra-motparten, BF-49 te-aapner-traaden | BF-01V, BF-02B, BF-14, BF-20 |
| [OV-U80](../../plans/vedtak.md#ov-u80) | — | BF-05 start, BF-37 te-skal-varsle, BF-51 sporene-er-tomme, BF-52 te-skal-kreve-vederlaget | BF-02B, BF-06, BF-07, BF-14 |
| [OV-U81](../../plans/vedtak.md#ov-u81) | — | BF-03 innlegg-etter-enigheten, BF-44 bh-har-registrert-eposten | BF-01V |
| [OV-U82](../../plans/vedtak.md#ov-u82) | — | BF-05 start | BF-06 |
| [OV-U83](../../plans/vedtak.md#ov-u83) | — | — | BF-01V |
| [OV-U84](../../plans/vedtak.md#ov-u84) | — | BF-05 start, BF-49 bh-legger-til-fra-motparten, BF-49 skjemaet-er-ikke-fylt-ut | BF-07 |
| [OV-U87](../../plans/vedtak.md#ov-u87) | — | BF-44 bh-har-mottatt-kravet | — |
| [OV-U89](../../plans/vedtak.md#ov-u89) | BF-52 te-har-mottatt-svaret | BF-37 te-skal-varsle | BF-14 |
| [OV-U90](../../plans/vedtak.md#ov-u90) | BF-52 te-skal-kreve-vederlaget | BF-37 te-skal-varsle | — |
| [OV-U94](../../plans/vedtak.md#ov-u94) | — | — | BF-14 |
| [OV-U95](../../plans/vedtak.md#ov-u95) | — | — | BF-14 |
| [OV-U97](../../plans/vedtak.md#ov-u97) | BF-03 te-har-mottatt-svaret, BF-51 sporene-er-tomme, BF-52 te-skal-kreve-vederlaget | BF-03 te-har-mottatt-svaret, BF-51 sporene-er-tomme | BF-58 |
| [OV-U98](../../plans/vedtak.md#ov-u98) | BF-49 bh-legger-til-fra-motparten, BF-49 te-har-lagt-til-varselet | BF-49 bh-svarer-med-innsigelsen-som-staar, BF-49 svaret-er-lagt-til | — |
| [OV-U99](../../plans/vedtak.md#ov-u99) | BF-47 bh-skal-be-om-dagene, BF-51 sporene-er-tomme | BF-03 te-har-mottatt-svaret, BF-03 te-har-sendt-innlegg, BF-47 bh-skal-be-om-dagene, BF-49 bh-legger-til-fra-motparten, BF-49 te-har-lagt-til-varselet | — |
| [OV-U101](../../plans/vedtak.md#ov-u101) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [OV-U102](../../plans/vedtak.md#ov-u102) | — | BF-49 svaret-med-tidligere-dato | — |
| [OV-U103](../../plans/vedtak.md#ov-u103) | — | BF-49 svaret-med-tidligere-dato | — |
| [OV-U104](../../plans/vedtak.md#ov-u104) | — | BF-47 te-har-mottatt-foresporselen, BF-49 svaret-med-tidligere-dato | — |
| [OV-U109](../../plans/vedtak.md#ov-u109) | — | BF-47 te-har-mottatt-foresporselen | — |
| [OV-U111](../../plans/vedtak.md#ov-u111) | — | BF-47 te-har-mottatt-foresporselen | — |
| [OV-U113](../../plans/vedtak.md#ov-u113) | — | BF-49 te-har-lagt-til-varselet | — |
| [OV-U115](../../plans/vedtak.md#ov-u115) | — | — | BF-06, BF-14 |
| [OV-U118](../../plans/vedtak.md#ov-u118) | — | BF-49 svaret-med-tidligere-dato | — |
| [OV-U119](../../plans/vedtak.md#ov-u119) | — | BF-49 bh-svarer-etter-det-eldre-kravet | — |
| [OV-U120](../../plans/vedtak.md#ov-u120) | BF-49 bh-har-svart-paa-kravet | BF-49 bh-svarer-etter-det-eldre-kravet, BF-49 bh-har-svart-paa-kravet | — |
| [OV-U121](../../plans/vedtak.md#ov-u121) | — | BF-49 te-har-lagt-til-varselet | — |
| [OV-U122](../../plans/vedtak.md#ov-u122) | — | BF-48 datoen-er-endret, BF-49 te-har-lagt-til-varselet | — |
| [OV-U123](../../plans/vedtak.md#ov-u123) | — | BF-03 innlegg-etter-enigheten, BF-37 te-skal-varsle, BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret, BF-46 bh-har-mottatt-aksepten, BF-48 datoen-er-endret, BF-49 bh-legger-til-fra-motparten, BF-49 bh-svarer-med-innsigelsen-som-staar, BF-49 skjemaet-er-ikke-fylt-ut, BF-49 kravet-retter-dokumentasjonen, BF-49 begge-har-lagt-til-referatet, BF-50 te-har-lagt-til-varselet-og-kravet, BF-50 kravdatoen-er-rettet, BF-51 sporene-er-tomme | BF-06, BF-58 |
| [OV-U124](../../plans/vedtak.md#ov-u124) | — | BF-49 endringsordren-er-lagt-til | BF-06 |
| [OV-U125](../../plans/vedtak.md#ov-u125) | — | BF-51 sporene-er-tomme, BF-52 te-skal-kreve-vederlaget | — |
| [OV-U126](../../plans/vedtak.md#ov-u126) | — | BF-51 sporene-er-tomme, BF-52 te-skal-kreve-vederlaget | — |
| [OV-U127](../../plans/vedtak.md#ov-u127) | — | BF-37 te-skal-varsle | BF-06 |
| [OV-U130](../../plans/vedtak.md#ov-u130) | BF-49 begge-har-lagt-til-referatet | BF-49 begge-har-lagt-til-referatet | — |
| [OV-U131](../../plans/vedtak.md#ov-u131) | BF-49 begge-har-lagt-til-referatet | BF-49 begge-har-lagt-til-referatet | — |
| [OV-U132](../../plans/vedtak.md#ov-u132) | — | BF-49 begge-har-lagt-til-referatet | — |
| [OV-U133](../../plans/vedtak.md#ov-u133) | — | BF-49 begge-har-lagt-til-referatet | — |
| [OV-U134](../../plans/vedtak.md#ov-u134) | — | BF-49 begge-har-lagt-til-referatet | — |
| [OV-U135](../../plans/vedtak.md#ov-u135) | — | BF-37 te-skal-varsle | — |
| [OV-U140](../../plans/vedtak.md#ov-u140) | — | — | BF-06 |
| [OV-U142](../../plans/vedtak.md#ov-u142) | — | — | BF-58 |
| [OV-U143](../../plans/vedtak.md#ov-u143) | — | — | BF-58 |
| [OV-U144](../../plans/vedtak.md#ov-u144) | BF-50 datoen-er-rettet-i-en-lukket-sak | BF-08 te-har-mottatt-svaret, BF-48 te-har-mottatt-svaret | BF-06, BF-10, BF-57 |
| [OV-U145](../../plans/vedtak.md#ov-u145) | — | BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret | — |
| [OV-U146](../../plans/vedtak.md#ov-u146) | — | BF-08 te-har-mottatt-svaret | BF-06, BF-57 |
| [OV-U147](../../plans/vedtak.md#ov-u147) | — | BF-08 te-har-mottatt-svaret | BF-06, BF-57 |
| [OV-U148](../../plans/vedtak.md#ov-u148) | — | — | BF-57 |
| [OV-U150](../../plans/vedtak.md#ov-u150) | BF-48C te-har-lagt-til-varselet, BF-48C bh-har-svart-paa-varselet, BF-49 bh-legger-til-fra-motparten, BF-49 te-har-lagt-til-varselet, BF-49 svaret-er-lagt-til, BF-49 svaret-med-tidligere-dato, BF-49 skjemaet-er-ikke-fylt-ut, BF-49 kravet-retter-dokumentasjonen, BF-49 endringsordren-er-lagt-til, BF-49 bh-svarer-etter-det-eldre-kravet, BF-50 te-har-lagt-til-varselet-og-kravet, BF-50 varseldatoen-er-rettet-til-en-senere-dato, BF-50 varseldatoen-er-rettet-til-en-tidligere-dato, BF-50 kravdatoen-er-rettet, BF-50 varseldatoen-er-rettet-to-ganger, BF-50 saken-inngaar-i-en-endringsordre, BF-50 fristkravet-er-besvart-foer-rettingen, BF-50 varseldatoen-er-rettet-etter-svaret, BF-50 byggherren-kan-svare-paa-forholdet, BF-50 byggherren-kan-svare-paa-varslene-i-brevet, BF-50 byggherren-kan-svare-paa-vederlagskravet, BF-50 byggherren-kan-svare-bare-paa-varslene-i-kravet, BF-50 byggherren-kan-svare-paa-tre-kravposter, BF-50 datoen-er-rettet-i-en-lukket-sak | BF-08 bh-har-mottatt-paaberopelsen, BF-48C te-har-lagt-til-varselet, BF-48C bh-har-svart-paa-varselet, BF-49 kravet-retter-dokumentasjonen, BF-50 byggherren-kan-svare-paa-tre-kravposter | BF-10 |
| [OV-U151](../../plans/vedtak.md#ov-u151) | — | BF-05 paaberopelsen-er-sendt | — |
| [OV-U155](../../plans/vedtak.md#ov-u155) | BF-01 te-har-mottatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret | BF-44 te-har-mottatt-svaret | BF-14 |
| [RP-U1](../../plans/vedtak.md#rp-u1) | — | — | BF-53 |
| [VS-U1](../../plans/vedtak.md#vs-u1) | — | — | BF-14 |
| [VS-U2](../../plans/vedtak.md#vs-u2) | — | — | BF-14, BF-20 |
| [VS-U3](../../plans/vedtak.md#vs-u3) | — | BF-01 te-har-mottatt-svaret, BF-01 te-har-godtatt-svaret, BF-45 bh-har-mottatt-kravet, BF-47 te-har-mottatt-foresporselen | BF-14, BF-20 |
| [VS-U4](../../plans/vedtak.md#vs-u4) | — | — | BF-14, BF-20 |
| [VS-U6](../../plans/vedtak.md#vs-u6) | — | BF-37 te-skal-varsle | — |
| [VS-U11](../../plans/vedtak.md#vs-u11) | — | — | BF-01V |
| [VS-U14](../../plans/vedtak.md#vs-u14) | — | — | BF-14 |
| [VS-U15](../../plans/vedtak.md#vs-u15) | BF-45 te-skal-kreve-fristen | BF-45 te-skal-kreve-fristen, BF-45 te-har-mottatt-svaret | BF-20 |
| [VS-U16](../../plans/vedtak.md#vs-u16) | — | BF-37 te-skal-varsle, BF-49 te-har-lagt-til-varselet | BF-20 |
| [VS-U17](../../plans/vedtak.md#vs-u17) | — | — | BF-20 |
| [VS-U18](../../plans/vedtak.md#vs-u18) | — | — | BF-20 |
| [VS-U19](../../plans/vedtak.md#vs-u19) | — | — | BF-20 |
| [VS-U20](../../plans/vedtak.md#vs-u20) | BF-45 te-har-mottatt-svaret | BF-45 bh-har-mottatt-kravet, BF-45 te-har-mottatt-svaret | BF-20 |
| [VS-U23](../../plans/vedtak.md#vs-u23) | — | — | BF-07 |
| [VS-U25](../../plans/vedtak.md#vs-u25) | — | BF-05 start | — |
| [VS-U26](../../plans/vedtak.md#vs-u26) | — | BF-05 start | BF-10 |
| [VS-U27](../../plans/vedtak.md#vs-u27) | — | — | BF-07 |
| [VS-U34](../../plans/vedtak.md#vs-u34) | — | BF-05 start, BF-51 sporene-er-tomme | BF-14 |
| [VS-U38](../../plans/vedtak.md#vs-u38) | — | BF-05 start, BF-49 te-aapner-traaden, BF-50 te-har-lagt-til-varselet-og-kravet | BF-14 |
| [VS-U39](../../plans/vedtak.md#vs-u39) | — | BF-05 start | — |
| [VS-U40](../../plans/vedtak.md#vs-u40) | BF-49 te-aapner-traaden | BF-49 te-aapner-traaden | — |
| [VS-U48](../../plans/vedtak.md#vs-u48) | BF-52 te-skal-kreve-vederlaget, BF-52 te-har-mottatt-svaret, BF-52 te-har-sendt-varselet | BF-52 te-har-sendt-varselet | BF-14 |
| [VS-U49](../../plans/vedtak.md#vs-u49) | — | — | BF-14 |
| [VS-U50](../../plans/vedtak.md#vs-u50) | — | BF-37 te-har-varslet | BF-14 |
| [VS-U51](../../plans/vedtak.md#vs-u51) | — | — | BF-14 |
| [VS-U52](../../plans/vedtak.md#vs-u52) | — | — | BF-14 |
| [VS-U53](../../plans/vedtak.md#vs-u53) | — | — | BF-14 |
| [VS-U54](../../plans/vedtak.md#vs-u54) | — | BF-52 te-har-sendt-varselet | BF-14 |
| [VS-U57](../../plans/vedtak.md#vs-u57) | — | BF-37 te-har-varslet | BF-14 |
| [VS-U58](../../plans/vedtak.md#vs-u58) | — | BF-48 te-skal-kreve-vederlaget, BF-50 te-har-lagt-til-varselet-og-kravet | — |
| [VS-U61](../../plans/vedtak.md#vs-u61) | — | — | BF-14 |
| [VS-U62](../../plans/vedtak.md#vs-u62) | — | — | BF-14 |
| [VS-U63](../../plans/vedtak.md#vs-u63) | — | — | BF-14 |
| [VS-U64](../../plans/vedtak.md#vs-u64) | — | — | BF-14 |
| [VS-U65](../../plans/vedtak.md#vs-u65) | — | — | BF-14 |
| [VS-U67](../../plans/vedtak.md#vs-u67) | — | BF-37 te-skal-varsle | — |
| [VS-U68](../../plans/vedtak.md#vs-u68) | — | BF-37 te-skal-varsle | BF-14 |
| [VS-U69](../../plans/vedtak.md#vs-u69) | — | BF-37 te-har-varslet | BF-14 |
| [VS-U71](../../plans/vedtak.md#vs-u71) | — | BF-37 te-skal-varsle | — |
| [VS-U77](../../plans/vedtak.md#vs-u77) | BF-02A korrigeringen-er-sendt, BF-02D korrigeringen-er-sendt | BF-02A korrigeringen-er-sendt, BF-37 te-har-varslet, BF-49 te-har-lagt-til-varselet | — |
| [VS-U78](../../plans/vedtak.md#vs-u78) | — | — | BF-14 |
| [VS-U79](../../plans/vedtak.md#vs-u79) | — | — | BF-14 |
| [VS-U80](../../plans/vedtak.md#vs-u80) | BF-49 bh-svarer-med-innsigelsen-som-staar, BF-49 bh-har-svart-paa-kravet | BF-49 bh-har-svart-paa-kravet | — |
| [VS-U81](../../plans/vedtak.md#vs-u81) | — | BF-49 svaret-er-lagt-til | — |
| [VS-U82](../../plans/vedtak.md#vs-u82) | BF-48 te-har-mottatt-svaret, BF-48 datoen-er-oppgitt, BF-48 datoen-er-endret, BF-48E datoen-er-oppgitt-i-en-lukket-sak | BF-48 te-skal-kreve-vederlaget, BF-48 te-har-mottatt-svaret, BF-48 datoen-er-oppgitt, BF-48 datoen-er-endret | — |
| [VS-U83](../../plans/vedtak.md#vs-u83) | BF-48 te-skal-kreve-vederlaget, BF-48 te-har-mottatt-svaret, BF-48E saken-er-lukket | BF-48 te-skal-kreve-vederlaget | — |
| [VS-U84](../../plans/vedtak.md#vs-u84) | BF-48E saken-er-lukket, BF-48E datoen-er-oppgitt-i-en-lukket-sak | BF-48 te-har-mottatt-svaret, BF-48E saken-er-lukket, BF-48E datoen-er-oppgitt-i-en-lukket-sak | — |
| [VS-U85](../../plans/vedtak.md#vs-u85) | BF-48C bh-har-mottatt-kravet | BF-48 datoen-er-endret, BF-52 te-har-mottatt-svaret | — |
| [VS-U86](../../plans/vedtak.md#vs-u86) | BF-02A te-har-mottatt-svaret, BF-05 paaberopelsen-er-sendt, BF-48 te-skal-kreve-vederlaget, BF-48 bh-har-mottatt-kravet, BF-48 te-har-mottatt-svaret, BF-48 datoen-er-oppgitt, BF-48 datoen-er-endret, BF-48C te-skal-legge-til-varselet | BF-02A te-har-mottatt-svaret, BF-48 te-skal-kreve-vederlaget, BF-48 bh-har-mottatt-kravet, BF-48 te-har-mottatt-svaret, BF-48 datoen-er-oppgitt, BF-48 datoen-er-endret, BF-48C bh-har-mottatt-kravet, BF-48E saken-er-lukket, BF-50 varseldatoen-er-rettet-til-en-tidligere-dato | BF-55 |
| [VS-U87](../../plans/vedtak.md#vs-u87) | BF-37 te-skal-varsle, BF-37 te-har-varslet, BF-52 te-har-sendt-varselet | BF-03 te-har-sendt-innlegg, BF-37 te-skal-varsle, BF-37 te-har-varslet, BF-52 te-har-sendt-varselet | — |
| [VS-U88](../../plans/vedtak.md#vs-u88) | BF-47 bh-skal-be-om-dagene, BF-47 bh-skal-be-om-dagene-etter-innsigelsen | BF-37 te-har-varslet, BF-45 bh-har-mottatt-kravet, BF-47 bh-skal-be-om-dagene, BF-47 bh-skal-be-om-dagene-etter-innsigelsen, BF-47 te-har-mottatt-foresporselen | BF-14 |
| [VS-U89](../../plans/vedtak.md#vs-u89) | — | BF-03 te-har-mottatt-svaret | BF-06 |
| [VS-U90](../../plans/vedtak.md#vs-u90) | — | BF-03 te-har-mottatt-svaret | — |
| [VS-U91](../../plans/vedtak.md#vs-u91) | — | BF-49 bh-svarer-etter-det-eldre-kravet | — |
| [VS-U96](../../plans/vedtak.md#vs-u96) | — | BF-51 sporene-er-tomme | BF-14, BF-20, BF-53, BF-55, BF-58 |
| [VS-U97](../../plans/vedtak.md#vs-u97) | — | — | BF-06, BF-20, BF-53 |
| [VS-U98](../../plans/vedtak.md#vs-u98) | — | BF-05 start, BF-51 sporene-er-tomme | — |
| [VS-U105](../../plans/vedtak.md#vs-u105) | — | BF-37 te-skal-varsle | — |
| [VS-U108](../../plans/vedtak.md#vs-u108) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [VS-U109](../../plans/vedtak.md#vs-u109) | — | BF-37 te-har-varslet | BF-14, BF-20 |
| [VS-U110](../../plans/vedtak.md#vs-u110) | — | BF-37 te-har-varslet | BF-14, BF-20 |
| [VS-U122](../../plans/vedtak.md#vs-u122) | BF-50 te-har-lagt-til-varselet-og-kravet | — | — |
| [VS-U123](../../plans/vedtak.md#vs-u123) | — | BF-05 start | BF-55 |
| [VS-U124](../../plans/vedtak.md#vs-u124) | — | BF-05 start | BF-55 |
| [VS-U125](../../plans/vedtak.md#vs-u125) | — | BF-51 sporene-er-tomme | — |
| [VS-U126](../../plans/vedtak.md#vs-u126) | — | BF-05 start | BF-55 |
| [VS-U127](../../plans/vedtak.md#vs-u127) | — | — | BF-55 |
| [VS-U129](../../plans/vedtak.md#vs-u129) | — | BF-05 start | — |
| [VS-U137](../../plans/vedtak.md#vs-u137) | — | BF-49 bh-svarer-etter-det-eldre-kravet | — |
| [VS-U146](../../plans/vedtak.md#vs-u146) | BF-01 te-har-mottatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret, BF-48C te-skal-legge-til-varselet, BF-48C te-har-lagt-til-varselet, BF-48C bh-har-mottatt-kravet, BF-48E saken-er-lukket, BF-48E datoen-er-oppgitt-i-en-lukket-sak, BF-49 te-har-lagt-til-varselet, BF-50 te-har-lagt-til-varselet-og-kravet, BF-50 datoen-er-rettet-i-en-lukket-sak, BF-52 te-har-mottatt-svaret | BF-05 paaberopelsen-er-sendt, BF-08 te-har-mottatt-svaret, BF-48C te-skal-legge-til-varselet, BF-48E saken-er-lukket, BF-48E datoen-er-oppgitt-i-en-lukket-sak, BF-49 bh-svarer-med-innsigelsen-som-staar, BF-52 te-har-mottatt-svaret | BF-06, BF-10, BF-14, BF-20, BF-57 |
| [VS-U163](../../plans/vedtak.md#vs-u163) | BF-45 te-har-mottatt-svaret, BF-47 te-har-mottatt-foresporselen | BF-47 te-har-mottatt-foresporselen | — |
| [VS-U164](../../plans/vedtak.md#vs-u164) | BF-01 te-har-mottatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret, BF-48C bh-har-svart-paa-kravet, BF-52 te-har-mottatt-svaret | BF-48C bh-har-svart-paa-kravet | — |
| [VS-U165](../../plans/vedtak.md#vs-u165) | BF-01 te-har-mottatt-svaret, BF-01 te-har-godtatt-svaret, BF-04 te-har-mottatt-svaret, BF-44 te-har-mottatt-svaret | BF-44 te-har-mottatt-svaret | — |
| [VS-U167](../../plans/vedtak.md#vs-u167) | — | BF-08 bh-har-mottatt-paaberopelsen | — |
| [VS-U169](../../plans/vedtak.md#vs-u169) | — | BF-44 te-har-mottatt-svaret, BF-45 te-har-mottatt-svaret | BF-14 |
| [VS-U172](../../plans/vedtak.md#vs-u172) | — | BF-47 te-har-mottatt-foresporselen | — |
| [VS-U173](../../plans/vedtak.md#vs-u173) | — | — | BF-57 |
| [VS-U174](../../plans/vedtak.md#vs-u174) | — | BF-49 kravet-retter-dokumentasjonen | — |
| [VS-U175](../../plans/vedtak.md#vs-u175) | — | — | BF-55 |
| [VS-U177](../../plans/vedtak.md#vs-u177) | — | BF-49 kravet-retter-dokumentasjonen | BF-10 |
| [VS-U178](../../plans/vedtak.md#vs-u178) | — | BF-08 bh-har-mottatt-paaberopelsen, BF-37 te-har-varslet | BF-14, BF-20 |
| [VS-U179](../../plans/vedtak.md#vs-u179) | — | — | BF-14 |
| [VS-U180](../../plans/vedtak.md#vs-u180) | — | — | BF-20 |
| [VS-U181](../../plans/vedtak.md#vs-u181) | — | BF-47 te-har-mottatt-foresporselen | BF-20 |
| [VS-U183](../../plans/vedtak.md#vs-u183) | — | BF-05 paaberopelsen-er-sendt | — |
| [VS-U184](../../plans/vedtak.md#vs-u184) | — | — | BF-14 |
| [VS-U185](../../plans/vedtak.md#vs-u185) | — | — | BF-14, BF-20 |
| [VS-U186](../../plans/vedtak.md#vs-u186) | — | BF-47 te-har-mottatt-foresporselen | BF-20 |
| [VS-U187](../../plans/vedtak.md#vs-u187) | — | — | BF-14 |
| [VS-U188](../../plans/vedtak.md#vs-u188) | — | BF-05 paaberopelsen-er-sendt | — |
| [VS-U189](../../plans/vedtak.md#vs-u189) | — | — | BF-14 |
| [VS-U190](../../plans/vedtak.md#vs-u190) | — | — | BF-14 |
