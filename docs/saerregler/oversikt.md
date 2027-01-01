# Særreglene: hva som er bygget, gjenstår og faller

Skrevet av `docs/verktoy/saerregler.py --skriv`. Rett i [kildene](README.md), ikke her. Fila er en kartlegging, aldri en regelkilde: Vedtakene står i [vedtaksfila](../plans/vedtak.md).

Én regel kan stå i flere rader, så tallene er ikke antallet regler. «Uten test» er radene som gjenstår uten en feilinnføring eller en oppgitt test i dagens kode. Ingen test blir rød hvis de blir glemt.

|  | Rader | Gjenstår | Bygget | Faller | Uten test |
| --- | --- | --- | --- | --- | --- |
| **Kjernen** | 1517 | 1183 | 32 | 302 | 244 |
| **Serveren og basen** | 481 | 215 | 248 | 18 | 75 |

## Per del

|  | Rader | Gjenstår | Bygget | Faller | Uten test |
| --- | --- | --- | --- | --- | --- |
| [Forholdet, bortfallet og saken på en tidligere dag (FH)](#fh) | 137 | 103 | 3 | 31 | 19 |
| [Vederlaget: kravet, svaret og utregningen (VK)](#vk) | 128 | 107 | 1 | 20 | 22 |
| [Vederlaget: det som fryses, leses og står i brevet (VT)](#vt) | 142 | 119 | 1 | 22 | 30 |
| [Fristen (FT)](#ft) | 129 | 96 | 9 | 24 | 7 |
| [Hva partene kan sende (KO)](#ko) | 187 | 126 | 4 | 57 | 49 |
| [Skrivingen og kontrollen av den lagrede saken (SK)](#sk) | 192 | 136 | 7 | 49 | 20 |
| [Formatet, leseren og hendelsestypene (LF)](#lf) | 156 | 134 | 3 | 19 | 30 |
| [Endringsordren, bestridelsen, tellingen og rapporten (EB)](#eb) | 153 | 146 | 0 | 7 | 42 |
| [Varslene, innsigelsene og stillingen i saken (UT)](#ut) | 138 | 88 | 3 | 47 | 10 |
| [Brevet og blanketten (TK)](#tk) | 155 | 128 | 1 | 26 | 15 |
| [Serveren: tilgang, saker, fullmakt og godkjenning (SR)](#sr) | 205 | 94 | 102 | 9 | 58 |
| [Serveren: levering, Catenda og drift (SL)](#sl) | 64 | 13 | 50 | 1 | 0 |
| [Basen: journalen, brevene og godkjenningen (D1)](#d1) | 110 | 62 | 42 | 6 | 15 |
| [Basen: brukere, Catenda, levering og drift (D2)](#d2) | 102 | 46 | 54 | 2 | 2 |

## Per tema

En rad kan ha flere temaer, og noen har ingen.

|  | Rader | Gjenstår | Bygget | Faller | Uten test |
| --- | --- | --- | --- | --- | --- |
| Bestridelse og fradrag | 144 | 132 | 3 | 9 | 31 |
| Brevet | 120 | 115 | 0 | 5 | 12 |
| Rapporten, sakslisten og visningen | 110 | 108 | 2 | 0 | 13 |
| Flere saker | 115 | 96 | 12 | 7 | 23 |
| Svaret, varslene og innsigelsene | 97 | 92 | 0 | 5 | 14 |
| Endringsordren og flere saker | 76 | 75 | 0 | 1 | 22 |
| Fristberegning | 102 | 74 | 19 | 9 | 18 |
| Dokumenter, innlegg og vedlegg | 75 | 71 | 4 | 0 | 15 |
| Journalen og formatet | 60 | 59 | 1 | 0 | 12 |
| Skjemaene og hva som tilbys | 55 | 54 | 1 | 0 | 8 |
| Negative beløp | 55 | 53 | 0 | 2 | 9 |
| Papirordre | 56 | 42 | 2 | 12 | 14 |
| Datoene og rettingen av dem | 41 | 39 | 2 | 0 | 9 |
| Fullmakt | 57 | 32 | 24 | 1 | 14 |
| Godkjenning | 59 | 30 | 23 | 6 | 18 |
| Fristdatoen og fullmakten | 27 | 20 | 7 | 0 | 4 |
| Samme dag | 52 | 20 | 3 | 29 | 7 |
| Oppgjørsformene og kravpostene | 16 | 16 | 0 | 0 | 7 |
| Akseptfristen | 16 | 15 | 1 | 0 | 4 |
| Forholdslista | 13 | 13 | 0 | 0 | 2 |
| Forsering | 13 | 13 | 0 | 0 | 6 |
| Trekk | 14 | 12 | 1 | 1 | 3 |

## Må med først

Reglene det er farligst å glemme.

| ID | Status | Hvorfor |
| --- | --- | --- |
| EB-19 | gjenstår | Hvert krav må inngå i en post eller avslås i endringsordren. Ellers stenges saken med krav som er ubesvart. |
| EB-98 | gjenstår | Når en bestridelse opphører, avgjøres for hver post. |
| FT-61 | gjenstår | Leseren må kontrollere «godkjenner alt» mot standpunktene, for sammenfallet leses av feltet. |
| FT-89 | bygget | Dagene i en sak som er med i en endringsordre, telles bare én gang. |
| KO-02 | gjenstår | Et dokument må kunne legges til i en sak løsningen ikke forstår. |
| KO-48 | gjenstår | Den som svarer på et gammelt svar, må stoppes. Ellers kan to samtidige svar overskrive hverandre. |
| SK-15 | gjenstår | Et dokument må kunne legges til i en sak løsningen ikke forstår. |
| SK-49 | gjenstår | Et svar uten standpunkt til forholdet må ha forbeholdet om at forholdet er ubesvart. |
| SK-137 | gjenstår | Leseren må kontrollere «godkjenner alt» mot standpunktene, for sammenfallet leses av feltet. |
| TK-48 | gjenstår | Et svar uten standpunkt til forholdet må ha forbeholdet om at forholdet er ubesvart. |

## Spørsmål som ikke er avgjort

| ID | Regelen i dag | Spørsmålet |
| --- | --- | --- |
| D1-87 | Når kontrakten har saker, kan datoen, navnet, nummeret og verdien av delen for en frist fortsatt rettes, og nye frister legges til. Kontraktssummen kan også endres. | Ingen har avgjort hva en rettet dato eller ny kontraktssum betyr for saker og svar til godkjenning. Kontraktssummen og verdien av delen endrer dagmulkten like mye som satsen, men satsen er sperret når kontrakten har saker (T-2 i BF-54). Verken feilkode eller feilinnføring. |
| D1-88 | En registrert sats for dagmulkt kan ikke endres når kontrakten har saker. En sats som mangler, kan registreres. Typen på en frist med registrert sats kan heller ikke endres da. | Bygger på T-2 i BF-54, som ikke er avklart: Hva skjer med verdien i svar som er til godkjenning, når satsen endres? Sperren er en midlertidig løsning uten vedtak. |
| D2-88 | Navnet på byggherren kan endres når kontrakten har saker, uten at drift må bekrefte at det er samme byggherre. | DL-U19 krever en bekreftelse bare for totalentreprenøren. Ingen har avgjort om det samme skal gjelde byggherren. Verken feilkode eller feilinnføring. |
| FH-104 | Har byggherren godkjent forholdet, men ment at varselet etter punkt 32.2 kom for sent, sier endringsordren ikke noe om forholdet eller innsigelsen. | EO-U49 punkt 19 nevner bare et ubesvart eller avslått forhold. Etter FO-44 er endringsordren svaret på forholdet. Det er uavklart om den da må si «ingen innsigelse» etter punkt 32.2. VS-U178 gir ikke grunnlag for å si at innsigelsen er frafalt. |
| TK-107 | Endringsordren sier at en post «gjengir enigheten» i et tidligere brev. | «Felles» i OV-U150 og VS-U146 sier at løsningen ikke sier at partene er enige, mens EO-U49 punkt 21 og 25 bygger på en registrert enighet. Det er ikke avgjort om setningen kan stå fordi den er byggherrens utsagn (kartlegging 5, spørsmål 1). |
| UT-92 | Totalentreprenøren kan ikke velge forsering når saken er med i en sendt endringsordre, også når avslaget på dagene ikke er godtatt. | Kan totalentreprenøren velge forsering når en endringsordre omfatter saken og de ikke har godtatt avslaget på dagene? FO-U10 punkt 1 nevner bare at avslaget ikke er godtatt, mens EO-U49 stenger saken. Regelen er en følge av at svaret ikke kan godtas i en stengt sak. Verken feilkode eller feilinnføring. |

## Radene

I hver del står det som gjenstår først, og av det radene uten test.

<a id="fh"></a>

### Forholdet, bortfallet og saken på en tidligere dag (FH)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| FH-18 | Et varsel etter punkt 32.2 kan bare legges til når varslingsplikten gjelder forholdet som er påberopt. | gjenstår, **uten test** |  |
| FH-19 | Varselet etter punkt 32.2 avvises når datoen for varselet eller påberopelsen ikke kan leses. | gjenstår, **uten test** |  |
| FH-23 | Totalentreprenøren kan endre datoen i påberopelsen i et eget brev. Det gjelder straks som den siste opplysningen, uten at byggherren godtar det, også når datoen er senere. Opplysningen før står i brevet den ble gitt i. | gjenstår, **uten test** |  |
| FH-30 | Datoen kan ikke korrigeres før påberopelsen er sendt. | gjenstår, **uten test** |  |
| FH-32 | En lagret korrigering må vise bakover til en påberopelse eller en tidligere korrigering. Ellers er saken ikke forstått. | gjenstår, **uten test** |  |
| FH-33 | Svaret på påberopelsen må ha et standpunkt til forholdet: godkjent, avslått eller pålegget frafalt. Standpunktet til varselet etter punkt 32.2 kommer i tillegg når varslingsplikten gjelder, og påberopelsen kan ikke besvares bare med svaret på varselet. | gjenstår, **uten test** |  |
| FH-49 | Frafallet står ikke etter at byggherren har godkjent forholdet i et senere svar. En ny versjon etter det er ubesvart. | gjenstår, **uten test** |  |
| FH-59 | En lagret godtakelse må vise til et svar som står før den i journalen. Ellers er saken ikke forstått. | gjenstår, **uten test** |  |
| FH-77 | Et brev fra løsningen er sendt etter alt som står i saken før det, også når det er samme dag. Dagen avgjør bare for det som er lagt til. | gjenstår, **uten test** |  |
| FH-82 | Et sendt svar står med datoene og opplysningene som gjaldt da det ble sendt. En senere retting eller korrigering endrer det ikke, men byggherren kan svare på nytt. | gjenstår, **uten test** |  |
| FH-83 | Datoen for et krav eller et varsel er datoen parten oppga når det er lagt til, og ellers dagen brevet ble sendt fra løsningen. | gjenstår, **uten test** |  |
| FH-86 | Datoen kan rettes også når saken er avsluttet eller en endringsordre omfatter den, og når varselet eller kravet er falt bort. | gjenstår, **uten test** |  |
| FH-91 | Sammenfallet om vederlaget eller fristen er betinget til forholdet er avklart. Det blir betinget igjen når byggherren avslår forholdet på nytt. | gjenstår, **uten test** |  |
| FH-93 | At kravene er avgjort, er bare en opplysning i visningen. Det sperrer ingen handling. | gjenstår, **uten test** |  |
| FH-104 | Har byggherren godkjent forholdet, men ment at varselet etter punkt 32.2 kom for sent, sier endringsordren ikke noe om forholdet eller innsigelsen. | gjenstår, **uten test** | EO-U49 punkt 19 nevner bare et ubesvart eller avslått forhold. Etter FO-44 er endringsordren svaret på forholdet. Det er uavklart om den da må si «ingen innsigelse» etter punkt 32.2. VS-U178 gir ikke grunnlag for å si at innsigelsen er frafalt. |
| FH-110 | Den første påberopelsen i en sak som bestrider en endringsordre, sier hvilke poster eller avslag den bestrider, og i hvilken endringsordre. Mangler ett av dem i teksten, kan brevet ikke sendes. | gjenstår, **uten test** |  |
| FH-112 | Den første påberopelsen av en endring sier at totalentreprenøren krever endringsordre, og at brevet er varsel etter punkt 32.2. Ved svikt og andre forhold viser den til bestemmelsen om risikoen, og ved en endringsordre til datoen eller nummeret. Ved svikt legger brevet til punkt 33.1 b og 34.1.2, og ved andre forhold punkt 33.1 c og 34.1.2. Er punkt 33.1 c alt bestemmelsen for forholdet, står det bare én gang. | gjenstår, **uten test** |  |
| FH-128 | Sakslisten og rapporten viser byggherrens siste svar på forholdet. Er avslaget godtatt etter en ny versjon, vises avslaget. | gjenstår, **uten test** |  |
| FH-131 | Sammenfallet om et krav som er falt bort, vises som uten virkning. | gjenstår, **uten test** |  |
| FH-01 | Påberopelsen gjelder ett av 17 forhold fra en lukket liste, og hvert forhold hører til én av tre grupper: endring, svikt ved byggherrens ytelser, eller andre forhold byggherren har risikoen for. Et par utenfor lista avvises. | gjenstår |  |
| FH-02 | Hvert forhold har sin bestemmelse i NS 8407, og påberopelsen viser til den. Et forhold uten bestemmelse eller navn kan ikke sendes. Endring: irregulær endring 32.1, valg av løsning 14.6, samordning 21.4, svar på varsel 24.2.2, endringsordre 31.3, lovendring om gjenstanden 14.4 og om prosessen 15.2, gebyrer og avgifter 26.3. Svikt: medvirkning 22, grunnforhold 23.1, prosjektering 24.1, kulturminner 23.3. Andre forhold: skade fra byggherren 19.1, nektet kontraktsmedhjelper 10.2, brukstakelse 38.1 annet ledd, stans ved betalingsmislighold 29.2, annet forhold 33.1 c. Ved svikt viser brevet også til punkt 33.1 b og 34.1.2, og ved andre forhold til punkt 33.1 c og 34.1.2. Den samme bestemmelsen gjentas ikke. | gjenstår |  |
| FH-03 | Påberoper totalentreprenøren en endringsordre, må de oppgi datoen eller nummeret på den. I de andre forholdene kan feltet ikke fylles ut. | gjenstår |  |
| FH-04 | Totalentreprenøren må oppgi når pålegget ble mottatt ved en endring, og når de ble klar over forholdet ved svikt og andre forhold. En påberopelse uten datoen, eller med den andre datoen, avvises. En lagret påberopelse uten datoen kan likevel leses. | gjenstår |  |
| FH-05 | Er forholdet en endringsordre, har påberopelsen ingen dato for pålegget. Force majeure har heller ingen slik dato. | gjenstår |  |
| FH-06 | En påberopelse som er varsel etter punkt 32.2, må beskrive pålegget. Uten beskrivelsen kan den ikke sendes. | gjenstår |  |
| FH-07 | Varslingsplikten etter punkt 32.2 gjelder alle endringene, også lovendringer og gebyrer, men ikke når forholdet er en endringsordre. Den gjelder ikke svikt og andre forhold. | gjenstår |  |
| FH-08 | Når påberopelsen er sendt, kan en ny versjon ikke gjelde et annet forhold eller en annen gruppe. Et annet forhold påberopes i en ny sak. Løsningen avgjør ikke om det faktisk er det samme forholdet. | gjenstår |  |
| FH-09 | En ny versjon kan ikke endre hvilken endringsordre påberopelsen gjelder. En feil i betegnelsen tas opp i et innlegg, og en annen endringsordre påberopes i en ny sak. | gjenstår |  |
| FH-12 | En ny versjon av påberopelsen kan ikke endre datoen pålegget ble mottatt, eller datoen de ble klar over forholdet. Den må gjengi den siste datoen de har oppgitt, og datoen endres i et eget brev. | gjenstår |  |
| FH-16 | Et varsel etter punkt 32.2 kan ikke være sendt en senere dag enn påberopelsen. Samme dag godtas. | gjenstår |  |
| FH-21 | Byggherren svarer samlet på varslene påberopelsen bygger på. Et dokumentvalg må vise til riktig varselpunkt. Samme varsel kan ikke velges to ganger. | gjenstår |  |
| FH-22 | Byggherren kan svare på forholdet og svare på nytt også når totalentreprenøren har lagt til et varsel etter punkt 32.2. | gjenstår |  |
| FH-24 | Korrigeringen må vise til brevet med totalentreprenørens siste opplysning om datoen. | gjenstår |  |
| FH-25 | Korrigeringen avvises når datoen er den samme som den siste de oppga. | gjenstår |  |
| FH-26 | Korrigeringen må gjelde den datoen forholdet har: når pålegget ble mottatt, eller når de ble klar over forholdet. | gjenstår |  |
| FH-27 | I en sak om en endringsordre er det ingen dato å korrigere, så korrigeringen avvises. | gjenstår |  |
| FH-28 | Datoen kan korrigeres også i en avsluttet sak der avslaget er godtatt, og i en sak en endringsordre omfatter. Det endrer ikke utfallet. | gjenstår |  |
| FH-29 | Er påberopelsen trukket, kan datoen ikke korrigeres. Det er et unntak fra at en avsluttet sak tar imot rettinger av datoer. | gjenstår |  |
| FH-31 | En ny versjon som gjengir datoen, regnes ikke som en ny opplysning. Bare en endret dato eller en korrigering er det. | gjenstår |  |
| FH-34 | Byggherren må ta stilling til varslingen etter punkt 32.2 når varslingsplikten gjelder eller de tidligere har gjort en innsigelse etter punktet i saken. Ellers er spørsmålet valgfritt. De kan også mene at varselet mangler. | gjenstår |  |
| FH-35 | Byggherren kan bare frafalle sitt eget pålegg: irregulær endring, begrenset valgrett, samordning og svar på varsel. De kan ikke frafalle ved lovendringer, gebyrer, en endringsordre, svikt eller andre forhold. | gjenstår |  |
| FH-37 | Avslår byggherren et krav på endringsordre der punkt 32.2 gjelder, må punktet om forholdet ha en begrunnelse. Begrunnelsen kan ikke bare stå i punktet om et varsel som kom i tide. | gjenstår |  |
| FH-38 | Mener byggherren at varselet etter punkt 32.2 kom for sent, må svaret ha en begrunnelse, også når forholdet ellers godkjennes. Den kan stå i punktet om forholdet eller i punktet om varselet, også når forholdet ellers avslås. | gjenstår |  |
| FH-39 | Avslag på svikt, andre forhold og en endringsordre krever ingen begrunnelse. | gjenstår |  |
| FH-40 | Teksten for hele svaret under «Forbehold» oppfyller ikke kravet om begrunnelse. Løsningen kontrollerer bare at teksten finnes, ikke om den er god nok. | gjenstår |  |
| FH-41 | Et ukjent felt i svaret på forholdet avvises. Det godtas aldri uten virkning. | gjenstår |  |
| FH-43 | Mener byggherren at varselet etter punkt 32.2 kom for sent, gjelder resten av svaret på forholdet bare hvis innsigelsen ikke fører fram. Skjemaet og brevet viser dette vilkåret. | gjenstår |  |
| FH-44 | Innsigelsen etter punkt 32.2 og avslaget på forholdet gir hvert sitt lag foran svarene på vederlaget og fristen, innsigelsen først. Et frafall gir ikke noe lag. | gjenstår |  |
| FH-45 | Forholdet er avklart når byggherren har godkjent det uten innsigelse mot varselet, eller frafalt pålegget. Det er ikke avklart ved avslag eller med innsigelsen, og det trengs ingen godtakelse. | gjenstår |  |
| FH-46 | Godkjenner byggherren forholdet uten innsigelse, er det sammenfall uten at totalentreprenøren godtar svaret. | gjenstår |  |
| FH-47 | Frafallet står mens en ny versjon av påberopelsen venter på svar. Forholdet er da fortsatt avklart, til byggherren svarer på nytt. | gjenstår |  |
| FH-50 | Et svar der byggherren godkjenner forholdet uten innsigelse, er en endringsordre når punkt 32.2 gjelder. Det avgjøres av reglene da brevet ble sendt, også når brevet ikke sier noe om varselet. | gjenstår |  |
| FH-51 | En endringsordre som er svar på forholdet, stenger ikke saken. Vederlaget og fristen behandles videre i saken. | gjenstår |  |
| FH-54 | Et frafall av pålegget kan ikke godtas. Det er byggherrens eget standpunkt og vises ikke som et svar totalentreprenøren ikke har godtatt. Det gjelder også et frafall i et eldre svar. | gjenstår |  |
| FH-55 | Et svar som ikke er godtatt i vederlaget eller fristen, vises også når byggherren har frafalt pålegget. | gjenstår |  |
| FH-56 | Et svar som godkjenner hele kravet, kan ikke godtas i tillegg, for det er alt sammenfall. | gjenstår |  |
| FH-57 | Et svar kan bare godtas én gang. En ny godtakelse av det samme svaret avvises, også når svaret ikke lenger er det siste. | gjenstår |  |
| FH-58 | Et svar på et krav som er falt bort, kan ikke godtas. | gjenstår |  |
| FH-60 | Godtar totalentreprenøren byggherrens siste avslag på forholdet, er forholdet avvist, alle kravene faller bort, og saken er avsluttet. Påberopelsen vises fortsatt. | gjenstår |  |
| FH-61 | Totalentreprenøren kan godta det siste avslaget på forholdet også etter at de har sendt en ny versjon. Den nye versjonen venter da ikke på svar. | gjenstår |  |
| FH-62 | Et avslag som bare gjelder hvis innsigelsen etter punkt 32.2 ikke fører fram, er også et avslag: Godtas svaret, er saken avsluttet. | gjenstår |  |
| FH-63 | Godtar totalentreprenøren at varselet etter punkt 32.2 kom for sent, og byggherren ellers har godkjent forholdet, er saken fortsatt åpen. | gjenstår |  |
| FH-69 | Trekker totalentreprenøren påberopelsen, faller alle kravene i saken bort, og saken er avsluttet. | gjenstår |  |
| FH-70 | Trekkes påberopelsen, faller også varslene i saken bort, og et nytt krav kan ikke vise til dem. Trekkes bare et krav, står varslene i sporet. | gjenstår |  |
| FH-71 | Trekkes bare hele kravet om vederlag eller frist, faller bare det kravet bort. Totalentreprenøren kan sende et nytt i den samme saken uten å påberope forholdet på nytt. | gjenstår |  |
| FH-72 | Forespørselen etter punkt 33.6.2 faller bort når påberopelsen trekkes eller avslaget godtas. Den står når bare fristkravet trekkes, og når totalentreprenøren bare godtar innsigelsen etter punkt 32.2. | gjenstår |  |
| FH-73 | Et krav som er falt bort, får ikke virkning igjen. Det må sendes på nytt, og regnes da som et nytt krav og ikke som en ny versjon av det gamle. | gjenstår |  |
| FH-84 | Totalentreprenøren kan rette den oppgitte datoen for et kjent dokumentvarsel i et eget brev. En ny versjon kan ikke endre datoen. Et brev sendt fra løsningen beholder sendingsdatoen. | gjenstår |  |
| FH-85 | Rettingen gjelder straks, uten at byggherren godtar den, også når den nye datoen er tidligere. Den siste rettingen gjelder. | gjenstår |  |
| FH-92 | Kravene i saken er avgjort når forholdet er avklart, minst ett krav om vederlag eller frist er sendt, og hvert av dem er trukket eller har et virksomt sammenfall. Er bare det ene sendt, hindrer ikke det andre. Et varsel er ikke et krav. | gjenstår |  |
| FH-94 | Et svar på vederlaget eller fristen er subsidiært når byggherren har avslått forholdet eller har innsigelsen etter punkt 32.2, eller når tallet bare gjelder hvis en innsigelse ikke fører fram. Det leses slik brevet sa det. | gjenstår |  |
| FH-95 | Når byggherren ikke godkjenner forholdet, viser løsningen at kravet er avslått prinsipalt. Det byggherren ellers godkjenner, står som subsidiært. | gjenstår |  |
| FH-96 | Svaret på vederlaget eller fristen leses mot versjonen av påberopelsen det ble regnet mot, også når den er falt bort. | gjenstår |  |
| FH-97 | Et krav venter på svar til byggherren har svart på den siste versjonen. En ny versjon av påberopelsen etter et frafall venter også på svar. Omfatter en endringsordre saken, venter ingenting på svar. | gjenstår |  |
| FH-98 | Byggherren kan ta med en sak i en endringsordre når forholdet er påberopt, også når det ikke er sammenfall om vederlaget eller fristen. | gjenstår |  |
| FH-99 | En sak der påberopelsen er trukket eller avslaget godtatt, kan ikke tas med i en endringsordre. Byggherren kan sende endringsordren uten den. | gjenstår |  |
| FH-100 | En sak som alt er omfattet av en endringsordre, kan ikke tas med i en ny. | gjenstår |  |
| FH-101 | Et frafall av pålegget hindrer ikke at saken tas med i en endringsordre. | gjenstår |  |
| FH-102 | En godtatt innsigelse etter punkt 32.2 hindrer ikke at saken tas med i en endringsordre når byggherren ellers har godkjent forholdet. | gjenstår |  |
| FH-103 | Omfatter endringsordren en sak om en endring der forholdet er ubesvart eller avslått, sier den at byggherren er enig i forholdet. Er pålegget frafalt, sier den det ikke, heller ikke mens en ny versjon venter på svar. | gjenstår |  |
| FH-105 | Er forholdet svikt eller et annet forhold og ikke en endring, har endringsordren en fast tekst om at byggherren ikke dermed mener at det er en endring. | gjenstår |  |
| FH-106 | Godtar totalentreprenøren at et krav mot en post i en endringsordre er avslått, står posten som før. Visningen sier hvilke poster det er, og viser ikke sammenfallet som 0 kr. | gjenstår |  |
| FH-107 | Bestrider saken flere poster, og er bare kravet mot den ene avslått, er de andre kravene ikke avslått. | gjenstår |  |
| FH-108 | Et sammenfall der ingen kravpost har et fast beløp, for eksempel bare regningsarbeid, har ukjent beløp og ikke 0 kr. | gjenstår |  |
| FH-109 | Er et krav om dager mot en endringsordre avslått, viser løsningen hvilke poster som har dager for den fristen, og at de står. Har ingen av dem fristen, vises dagene for de fristene kravet ikke nevner. | gjenstår |  |
| FH-111 | Tittelen på påberopelsen nevner forholdet. Et brev med et svar får ikke den tittelen. | gjenstår |  |
| FH-113 | Påberopelsen sier når pålegget ble mottatt, eller når totalentreprenøren ble klar over forholdet. | gjenstår |  |
| FH-114 | En ny versjon av påberopelsen sier bare hva den gjelder, og datoen. Den gjentar ikke kravet om endringsordre og varselet. | gjenstår |  |
| FH-115 | Er datoen korrigert, nevner en ny versjon alle de tidligere datoene med brevet hver av dem sto i, den opprinnelige først. | gjenstår |  |
| FH-116 | Svaret bruker kontraktens ord: enig i at pålegget er en endring, avslag på kravet på endringsordre, eller at forholdet er en endringsordre. Ved svikt og andre forhold sier det om byggherren har risikoen, og ikke at forholdet er avslått. | gjenstår |  |
| FH-117 | Er godkjenningen en endringsordre, sier brevet at endringen skal utføres, og gjengir totalentreprenørens beskrivelse av pålegget fra versjonen svaret gjelder. | gjenstår |  |
| FH-118 | Beskriver påberopelsen ikke pålegget, kan godkjenningen ikke sendes fra løsningen, for da sier brevet ikke hva endringen går ut på. Er påberopelsen lagt til, sendes godkjenningen uten å gjengi beskrivelsen. | gjenstår |  |
| FH-119 | Svaret på varselet etter punkt 32.2 står først i brevet. Har byggherren en innsigelse, sier brevet at svaret på forholdet bare gjelder hvis innsigelsen ikke fører fram. | gjenstår |  |
| FH-120 | Avslår byggherren forholdet og svarer på krav i samme brev, sier avslaget at kravene også avslås. Svarene på dem gjelder bare hvis avslaget, eller innsigelsen etter punkt 32.2, ikke fører fram. | gjenstår |  |
| FH-121 | Svarer byggherren bare på et varsel, sier brevet ikke at kravet er avslått. | gjenstår |  |
| FH-122 | Svarer byggherren på vederlaget eller fristen før forholdet er besvart, sier brevet at svaret bare gjelder hvis forholdet gir grunnlag for kravet. Det gjelder ikke når forholdet besvares i samme brev, er besvart før, eller er avklart ved et frafall. | gjenstår |  |
| FH-124 | Kravet og svaret sier hvor forholdet er påberopt, og hva byggherren svarte om det før, med brevet som kilde. Et tidligere svar gjengis i fortid. Et varsel nevner bare påberopelsen. | gjenstår |  |
| FH-125 | Etter et tidligere avslag sier svaret på kravet at det er avslått. Er vederlaget med, står avslaget på kravet først, og ellers står det tidligere svaret først. | gjenstår |  |
| FH-127 | Visningen gjengir partenes standpunkter, som godkjent, avslått eller frafalt. Den sier aldri at forholdet er «avklart». | gjenstår |  |
| FH-129 | Rapporten sier at svaret på forholdet er subsidiært når byggherren har innsigelsen etter punkt 32.2. | gjenstår |  |
| FH-130 | Et krav som er trukket eller falt bort, vises til et nytt krav er sendt. Et trukket krav vises som trukket også når varselet i sporet står, og varslene vises sammen med det. | gjenstår |  |
| FH-132 | Sakslisten viser også et varsel som står alene, uten et krav. | gjenstår |  |
| FH-134 | Ingen regel leser en oppsummering som status, og en verdi som er avgrenset til én funksjon, leses ikke andre steder. | gjenstår |  |
| FH-48 | Avslår byggherren etter frafallet, regnes det siste svaret, også når det er lagt til, så forholdet er ikke lenger avklart. | bygget | kjerne/tester/frafallet.test.ts: et avslag tas imot, frafallet står i saken, og forholdet er ikke lenger avklart ved frafallet (GR-U41 punkt 3)<br>kjerne/tester/frafallet.test.ts: et avslag som erstatter frafallet, tas imot, og frafallet står i saken |
| FH-64 | Er innsigelsen etter punkt 32.2 godtatt, har sammenfallet om vederlaget og fristen ingen virkning, men kravene står. | bygget | kjerne/tester/godtakelsenogtrekket.test.ts: innsigelsen etter punkt 32.2 når forholdet er %s subsidiært: kravene faller bort, og saken er åpen (VS-U146 punkt 12 og V1)<br>kjerne/tester/godtakelsenogtrekket.test.ts: et nytt krav i %s tas imot, og ikke i en avsluttet sak<br>kjerne/tester/godtakelsenogtrekket.test.ts: enigheten om et nytt krav er betinget til byggherren godkjenner forholdet, som når forholdet er avslått |
| FH-137 | Påberopelsen kan vise til varsel etter punkt 32.2 i eget eller tidligere brev eller i et dokument fra totalentreprenøren. En ny versjon bruker den rettede fila med samme varsel-ID og dato. Den sendte påberopelsen beholder sin fil. | bygget | kjerne/tester/nyttformat.test.ts: med et varsel i et brev som ikke finnes<br>kjerne/tester/nyttformat.test.ts: med en annen dato enn varselet har<br>kjerne/tester/nyttformat.test.ts: den første påberopelsen er selv varselet, og den neste viser til den første |
| FH-11 | Er en påberopelse lagt til og sendt før den siste, får avvisningen egne ord når forholdet eller endringsordren er en annen: Brevet kan legges til som dokumentasjon. | faller | OV-U150 punkt 1: Et dokument har ingen virkning og prøves ikke mot påberopelsen. |
| FH-13 | Påberopes forholdet på nytt etter et trekk eller et godtatt avslag, oppgis datoen på nytt i saken. Om det er på nytt, avgjøres av dagen brevet er oppgitt sendt. | faller | OV-U151 og VS-U146 punkt 20: Forholdet tas opp i en ny sak, og datoen oppgis i påberopelsen der. |
| FH-14 | En påberopelse lagt til og sendt før den siste kan ha en annen dato for pålegget, men avvises når den er sendt før datoen totalentreprenøren sist oppga. | faller | OV-U150 punkt 1. Siste ledd i MM-U59 punkt 10 faller (VS-U146, «Endret innhold»). |
| FH-15 | En påberopelse lagt til avvises når den er oppgitt sendt før datoen den selv oppgir for pålegget eller forholdet. Samme dag godtas. | faller | OV-U150 punkt 1: Et dokument er ikke en påberopelse med virkning. For brevet står regelen om at ingen dato er senere enn brevet (FO-46). |
| FH-17 | Varselet måles mot den første dagen påberopelsen ble sendt, også når en eldre påberopelse er lagt til utenfor rekken, og mot datoen etter rettinger. | faller | OV-U150 punkt 1 og VS-U146 punkt 9: Påberopelsen er alltid et brev og viser selv til varselet, så varselet måles mot det brevet. |
| FH-20 | Et varsel etter punkt 32.2 sendt etter at avslaget er godtatt, måles ikke mot påberopelsen før det, og innsigelsen mot det gamle varselet står ikke mot det nye. | faller | OV-U151 og VS-U146 punkt 20: Etter et godtatt avslag tar saken ikke imot et varsel. |
| FH-36 | Byggherren kan ikke i samme svar frafalle pålegget og mene at varselet etter punkt 32.2 kom for sent. Det gjelder også når et svar lagt til leses med en slik innsigelse fra et tidligere svar. | faller | VS-U167: Frafallet kan stå subsidiært til innsigelsen etter punkt 32.2 (svar 82 B). |
| FH-52 | Totalentreprenøren kan ikke trekke påberopelsen når byggherren har godkjent forholdet i et svar som er en endringsordre, heller ikke etter en ny versjon eller et nytt svar. Sperren gjelder også når svaret er falt bort. | faller | VS-U146 punkt 19: Bare en endringsordre som omfatter saken, eller at saken alt er avsluttet, sperrer trekket. |
| FH-53 | En endringsordre på papir kan legges til som byggherrens svar på forholdet. Den har ikke virkning som endringsordre i saken, stenger den ikke og sperrer ikke trekket. Beløp og dager i den telles ikke i summen av endringsordrene. | faller | OV-U150 punkt 7: En endringsordre på papir er ikke svaret på forholdet. Den legges inn i skjemaet for ny endringsordre. |
| FH-65 | Avslår byggherren forholdet igjen etter at avslaget er godtatt, er saken fortsatt avsluttet. | faller | VS-U146 punkt 20 og OV-U151: Byggherren kan ikke svare på nytt i en avsluttet sak. OV-U147 er samlet i OV-U151. |
| FH-67 | Godtakelsen av et eldre avslag gjelder ikke et nytt svar byggherren alt har sendt. Da faller ingen krav bort når godtakelsen legges til. | faller | OV-U150 punkt 1 og «Endret innhold» (OV-U146 punkt 1): En godtakelse i et dokument endrer ikke utfallet. I et brev kan bare det siste avslaget godtas (VS-U146 punkt 12). |
| FH-68 | Et svar på forholdet og en godtakelse som er lagt til, virker som om de var sendt fra løsningen. | faller | OV-U150 punkt 1: De er dokumentasjon og endrer ikke utfallet. |
| FH-74 | Legges et trekk eller en godtakelse til i ettertid, faller det som er sendt samme dag eller før, bort. Det som er sendt en senere dag, står. | faller | OV-U150 punkt 1. OV-U144 punkt 4 har ikke lenger noe å gjelde for («Endret innhold»). For brev er rekkefølgen i journalen nok. |
| FH-75 | Har byggherren svart på et krav en senere dag enn godtakelsen som legges til, står kravet med svaret. | faller | OV-U150 punkt 1. OV-U146 punkt 1 har ikke noe å gjelde for («Endret innhold»). |
| FH-76 | Et krav lagt til, og sendt før trekket eller godtakelsen, er falt bort når det legges til. | faller | OV-U150 punkt 1: Et krav i et dokument har ingen virkning. |
| FH-80 | Et brev lagt til leses med rettingene av datoer som var sendt til og med dagen brevet ble sendt. En retting sendt samme dag er med. | faller | OV-U150 punkt 1: Et svar er alltid et brev som sendes nå, og leses med opplysningene som gjelder da. |
| FH-81 | Et svar lagt til leses med datoen totalentreprenøren ble klar over utgiftene, slik den var oppgitt til og med dagen svaret ble sendt. | faller | VS-U146, «Endret innhold»: MM-U71 har ikke noe å gjelde for. Svaret er et brev og leses med opplysningene som gjaldt da det ble sendt. |
| FH-88 | Er en aksept lagt til sendt før en ny versjon av påberopelsen, faller påberopelsen og varselet før aksepten bort, også når de legges til etterpå, og den nye versjonen står. | faller | OV-U150 punkt 1: En aksept utenfor løsningen er dokumentasjon og endrer ikke utfallet. |
| FH-89 | Et varsel etter punkt 32.2 sendt etter at avslaget er godtatt, åpner saken igjen. | faller | VS-U146 punkt 20 og OV-U151: En avsluttet sak tar ikke imot varsler. |
| FH-133 | Er svaret lagt til, sier visningen at løsningen vurderte det etter reglene ved registreringen. | faller | OV-U150 punkt 1. MM-U60 punkt 19 faller («Endret innhold»). |
| FH-135 | Er påberopelsen lagt til fra utenfor løsningen, gjengir ikke godkjenningen beskrivelsen av pålegget, og den kan likevel sendes. | faller | OV-U150 punkt 1: Bare brev virker, så byggherren svarer ikke på en påberopelse som er lagt til som dokument. |
| FH-136 | Står underkategorien i påberopelsen som en liste, bruker løsningen bare den første. En tom liste regnes som ingen underkategori. | faller | MM-U2: Det kjernen ikke forstår, forenkles ikke. Formatet tar bare imot én underkategori, så et lagret krav når ikke grenen. |
| FH-10 | Forholdet og gruppen står også etter at påberopelsen er trukket eller avslaget godtatt: En ny påberopelse i saken må gjelde det samme forholdet. | faller | VS-U146 punkt 20 og OV-U151: Saken er avsluttet og tar ikke imot en ny påberopelse. Forholdet tas opp i en ny sak. |
| FH-42 | Et svar på forholdet lagt til uten et standpunkt til varselet leses med innsigelsen byggherren hadde fra før. Da er forholdet ikke avklart, og godkjenningen er subsidiær. | faller | OV-U150 punkt 1 og VS-U146 punkt 12: Bare et sendt svar endrer utfallet. Det nye svaret erstatter det forrige uten at løsningen avgjør om en innsigelse er frafalt. |
| FH-66 | Godkjenner byggherren forholdet eller frafaller pålegget etter at avslaget er godtatt, er saken åpen igjen uten en ny påberopelse. Kravene som er falt bort, må sendes på nytt. | faller | VS-U146 punkt 20 og OV-U151. OV-U146 punkt 2 faller («Endret innhold»). |
| FH-78 | Er noe som er lagt til, sendt samme dag som trekket eller godtakelsen, merkes rekkefølgen som ukjent. | faller | OV-U150 punkt 1, se R:DO-04. Verken feilkode eller feilinnføring. |
| FH-79 | Et brev som legges til, kontrolleres mot saken slik den sto dagen det ble sendt: kravene, svarene, varslene og forespørslene som var sendt til og med den dagen og ikke var falt bort. Sammenfallene leses ikke på nytt. Det som falt bort samme dag, regnes ikke med. | faller | OV-U150 punkt 1: Et dokument kontrolleres ikke mot saken. OV-U144 punkt 4 har ikke noe å gjelde for. |
| FH-87 | Etter et trekk eller et godtatt avslag kan totalentreprenøren ta opp saken igjen ved å påberope forholdet på nytt i den samme saken. | faller | VS-U146 punkt 20 og OV-U151: De starter en ny sak. Sakene viser til hverandre, og den nye viser hva som er trukket eller godtatt, med datoen (FO-50). |
| FH-90 | Et krav eller et varsel om vederlag eller frist som er sendt en senere dag enn godtakelsen, holder saken åpen til det er trukket. | faller | VS-U146 punkt 20 og OV-U151. OV-U147 er samlet i OV-U151. |
| FH-123 | Byggherren kunne vise til et tidligere svar på forholdet med egne felt i svaret på vederlaget eller fristen. | faller | Henvisningen faller i nye brev (KO-159). Forbeholdet om forholdet står (FH-122). Eldre brev leses med henvisningen (LF-72 og LF-73). |
| FH-126 | Er innsigelsen etter punkt 32.2 gjentatt i flere svar, er kilden det første brevet i den siste sammenhengende rekken. Er den frafalt imellom, regnes bare det som er gitt etter det. Et svar lagt til uten standpunkt til varselet er ikke kilden. | faller | VS-U178: Løsningen regner ikke ut når innsigelsen først ble gitt, eller om den er frafalt imellom. Byggherren omtaler selv tidligere svar i begrunnelsen (VS-U180). |

<a id="vk"></a>

### Vederlaget: kravet, svaret og utregningen (VK)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| VK-04 | Et anslag for enhetspriser og et kostnadsoverslag for regningsarbeid er over 0 kr når det oppgis. | gjenstår, **uten test** |  |
| VK-07 | Hver kravpost må ha en beskrivelse. | gjenstår, **uten test** |  |
| VK-08 | Totalentreprenøren kan oppgi PNS for en kravpost som en opplysning. Ingen regel leser den. | gjenstår, **uten test** |  |
| VK-13 | Et krav kan ha én særskilt vederlagsjustering for nedsatt produktivitet og forstyrrelser, med sin egen oppgjørsform, ved siden av de andre kravpostene. | gjenstår, **uten test** |  |
| VK-14 | Den særskilte vederlagsjusteringen kan ikke kreves med justerte enhetspriser, og heller ikke vise til varselet etter punkt 34.3.3 eller 34.4. | gjenstår, **uten test** |  |
| VK-17 | Beløpet for rigg og drift regnes med i det totalentreprenøren krever, også når resten av kravet følger enhetspriser eller regningsarbeid. | gjenstår, **uten test** |  |
| VK-20 | Et krav kan ikke vise til et varsel som er sendt en senere dag enn kravet. Samme dag er i orden. | gjenstår, **uten test** |  |
| VK-22 | En kravpost som ikke trenger varsel etter punkt 34.3.3 eller 34.4, kan ikke ha et varsel. Ellers må varselet være gitt etter den bestemmelsen kravposten trenger. | gjenstår, **uten test** |  |
| VK-27 | Et dokument totalentreprenøren oppgir i kravskjemaet som et tidligere varsel, legges til i saken og legges ved kravet, så byggherren får alt i ett brev. | gjenstår, **uten test** |  |
| VK-28 | Gjelder dokumentet i kravskjemaet flere kravposter eller bestemmelser, legges det til én gang, med ett varsel for hver kravpost og hver bestemmelse. Samme fil lastet opp på nytt er samme dokument. Er det flere dokumenter, blir alle med. | gjenstår, **uten test** |  |
| VK-29 | Oppgis det samme dokumentet for flere varsler i kravet, må dato, type, sendemåte, beskrivelse, vedlegg og henvisning til motpartens korrespondanse være like. To ulike dokumenter som bare deler en fil, er ikke det samme dokumentet. | gjenstår, **uten test** |  |
| VK-31 | En fil som følger med som varsel i kravskjemaet, ligger ved kravet bare én gang, også når den er lastet opp på nytt. | gjenstår, **uten test** |  |
| VK-32 | Oppgir kravet et varsel etter punkt 34.1.3, må det også ha den særskilte vederlagsjusteringen varselet gjelder. | gjenstår, **uten test** |  |
| VK-69 | Byggherren kan avslå at enhetsprisene justeres, og samtidig si at varselet etter punkt 34.3.3 kom for sent. | gjenstår, **uten test** |  |
| VK-80 | Svaret kan bare ha en akseptfrist når byggherren godkjenner et beløp over 0 kr for minst én kravpost, i et av leddene. | gjenstår, **uten test** |  |
| VK-82 | Et lagret svar på vederlagskravet må ha standpunktene i fast rekkefølge: punkt 34.1.2, så hver kravpost samlet med oppgjørsformen, varselet, justeringen og beløpet, og til slutt punkt 34.1.3 og den særskilte vederlagsjusteringen. Hvert standpunkt gjelder én kravpost og står høyst én gang. Ellers er saken ikke forstått. | gjenstår, **uten test** |  |
| VK-83 | Et lagret svar må ha én rad i utregningen for hver kravpost, i samme rekkefølge som svaret. Summene må stemme med radene. Ellers er saken ikke forstått. | gjenstår, **uten test** |  |
| VK-89 | Byggherren kan svare på et varsel om vederlaget før kravet kommer. Svaret må gjelde et varsel etter punkt 34.1.2, 34.1.3, 34.3.3 eller 34.4 i saken. | gjenstår, **uten test** |  |
| VK-92 | En rettet dato på varselet åpner ikke for å svare bare på det, så lenge et krav som bygger på varselet, står i saken. | gjenstår, **uten test** |  |
| VK-96 | Et svar bare på varselet har ingen beløp og ingen utregning, heller ikke etter punkt 34.1.3. Andre felt avvises. Et lagret svar med det gjør saken ikke forstått. | gjenstår, **uten test** |  |
| VK-116 | Kravet på det byggherren godkjente oppgir ikke datoen for utgiftene etter punkt 34.1.3 på nytt. | gjenstår, **uten test** |  |
| VK-118 | Gjelder varselet etter punkt 32.2, må byggherren si om det kom i tide. Gjelder det ikke, kan de ikke svare på det. | gjenstår, **uten test** |  |
| VK-01 | Et beløp en part oppgir, regnes i hele øre. Et beløp med brøkdeler av øre avvises og rundes aldri av. Det gjelder kravet, anslaget, kostnadsoverslaget, det byggherren godkjenner, og beløpet etter begrensningen. | gjenstår |  |
| VK-02 | Et beløp i svaret som ikke er et tall, avvises, og feilen sier hvilket felt det gjelder. | gjenstår |  |
| VK-03 | Beløpet som kreves i en kravpost, er over 0 kr. 0 og negative beløp avvises. Det gjelder også den særskilte vederlagsjusteringen. Et fradrag kan ikke kreves. | gjenstår |  |
| VK-05 | Et vederlagskrav har minst én kravpost, den særskilte vederlagsjusteringen eller et trekk av den. Et helt tomt krav avvises. Kravet kan bestå av bare den særskilte vederlagsjusteringen. | gjenstår |  |
| VK-06 | Hver kravpost har én oppgjørsform: fast sum, enhetspriser eller regningsarbeid. Fast sum må ha et beløp. Bare enhetspriser kan ha et anslag og kreves justert, og bare regningsarbeid kan ha et kostnadsoverslag. Sier kravet ikke om enhetsprisene skal justeres, regnes de som ikke justert. | gjenstår |  |
| VK-09 | Et anslag eller kostnadsoverslag er bare en opplysning. En kravpost etter enhetspriser eller på regningsarbeid har ikke et krevd beløp og regnes ikke med i summen. Har ingen kravpost fast sum, har kravet ingen sum, ikke 0 kr, og løsningen sier hvor mange kravposter som er uten fast beløp. | gjenstår |  |
| VK-10 | Løsningen gir hver ny kravpost en betegnelse (P1, P2 og så videre). Kravposten beholder den i alle versjoner, også når den er trukket og tas med igjen. Betegnelsen til en trukket kravpost gis aldri til en annen. | gjenstår |  |
| VK-12 | Bestrider saken bare én post om vederlagsjustering, regner løsningen med at kravposten gjelder den. Bestrider den flere, gjelder kravposten den totalentreprenøren oppgir. | gjenstår |  |
| VK-15 | Rigg og drift i forlenget byggetid kan kreves og besvares som en egen kravpost med beløp uten oppgjørsform. Sperren for endringsordre står i EB-27. | gjenstår |  |
| VK-16 | Byggherren kan gjøre innsigelse etter punkt 34.1.3 mot en kravpost for rigg og drift, også når et særskilt varsel ikke kreves. | gjenstår |  |
| VK-18 | En ny versjon av vederlagskravet må ta med eller trekke hver kravpost og den særskilte vederlagsjusteringen. En som bare er utelatt, avvises. | gjenstår |  |
| VK-21 | En kravpost på regningsarbeid trenger varsel etter punkt 34.4. En med justerte enhetspriser trenger varsel etter punkt 34.3.3. Fast sum og enhetspriser uten justering trenger ingen av dem. | gjenstår |  |
| VK-23 | Når saken har et varsel etter en bestemmelse kravposten trenger varsel etter, må totalentreprenøren velge varsel i hver versjon. Kravet kan selv varsle i tillegg. Samme varsel kan ikke velges to ganger for posten. | gjenstår |  |
| VK-25 | Et varsel i et gjeldende dokument utløser valg for hver kravpost som trenger varsel etter bestemmelsen. At én post velger varselet, fritar ikke de andre fra valget. | gjenstår |  |
| VK-26 | Brevet med kravet sier for hver kravpost hvilket varsel den bygger på, og svaret viser til det samme varselet: kravet selv, en tidligere versjon eller et eget varsel. | gjenstår |  |
| VK-33 | Når kravet legger til dokumenter som varsler, prøves hele sendingen først. Avvises kravet, lagres heller ikke dokumentene. | gjenstår |  |
| VK-34 | Bestrider saken et fradrag med beløp, må hver kravpost ha fast sum, det totalentreprenøren krever i tillegg. Alle kravpostene prøves. | gjenstår |  |
| VK-35 | Et fradrag i den særskilte vederlagsjusteringen har alltid et beløp, så kravet mot det må ha fast sum. | gjenstår |  |
| VK-36 | Bestrider saken et fradrag uten beløp, kan kravposten ikke ha fast sum. Den sendes etter enhetspriser eller på regningsarbeid. | gjenstår |  |
| VK-37 | Har byggherren én gang bedt om tilbud for kravposten, kan totalentreprenøren sende den med fast sum mot et fradrag uten beløp, med hvilket som helst beløp over 0 kr. Det gjelder også etter et senere svar, men bare den kravposten. | gjenstår |  |
| VK-41 | Ved en endring kan byggherren gjøre innsigelse etter punkt 34.1.2 selv om varslingsplikten ikke gjelder. | gjenstår |  |
| VK-42 | Etter en tidligere innsigelse i saken må byggherren ta stilling etter samme bestemmelse i svaret på vederlagskravet. Det gjelder også etter punkt 34.1.2 ved en endring. Svaret etter punkt 32.2 besvarer ikke spørsmålet etter punkt 34.1.2. | gjenstår |  |
| VK-43 | Etter punkt 34.1.2 svarer byggherren samlet på varslene vederlagskravet bygger på. Etter punkt 34.1.3 gjelder innsigelsen varslene kravposten viser til (VE-10). | gjenstår |  |
| VK-44 | Fører innsigelsen etter punkt 34.1.2 fram, godkjenner byggherren 0 kr. Det gjelder hele kravet, også den særskilte vederlagsjusteringen og en kravpost uten beløp. | gjenstår |  |
| VK-45 | Byggherren må si om varselet etter punkt 34.1.3 kom i tide når kravet har den særskilte vederlagsjusteringen. | gjenstår |  |
| VK-47 | Innsigelsen etter punkt 34.1.3 gjelder bare den særskilte vederlagsjusteringen, også standpunktet til oppgjørsformen for den, og avslår aldri resten av kravet. | gjenstår |  |
| VK-48 | Kom varselet etter punkt 34.1.3 for sent, og godkjenner byggherren fast sum, må de oppgi hva de godkjenner hvis innsigelsen fører fram. Beløpet er fra 0 kr til det de ellers godkjenner for kravposten. Et negativt beløp avvises. | gjenstår |  |
| VK-49 | Har den særskilte vederlagsjusteringen ikke fast sum, eller aksepterer byggherren ikke tilbudet, står begrensningen etter punkt 34.1.3 uten beløp. Et beløp avvises. | gjenstår |  |
| VK-50 | Kom varselet etter punkt 34.1.3 i tide, kan byggherren ikke oppgi et beløp etter begrensningen. | gjenstår |  |
| VK-51 | Byggherren svarer på hver kravpost for seg. For fast sum velger de om beløpet er godkjent, delvis godkjent eller avslått. Svaret mangler til det er valgt, og et ukjent valg avvises. | gjenstår |  |
| VK-52 | Godkjenner byggherren hele beløpet, må et oppgitt beløp være nøyaktig det krevde, i hele øre. Uten et oppgitt beløp gjelder det krevde. | gjenstår |  |
| VK-53 | Avslår byggherren beløpet, er det 0 kr. Et annet beløp avvises. | gjenstår |  |
| VK-54 | Godkjenner byggherren en del av beløpet, må de oppgi det. Det er over 0 kr og lavere enn det krevde. Et negativt beløp avvises. | gjenstår |  |
| VK-55 | Byggherren kan si at kravposten skal bli 0 kr. Det er et nytt oppgjør og ikke et avslag, og gjelder bare en delvis godkjenning med 0 kr. | gjenstår |  |
| VK-56 | Svaret avslår en bestridt post når byggherren prinsipalt godkjenner 0 kr, også når grunnen er at varselet kom for sent. Unntaket er når de har sagt at posten skal bli 0 kr. Er varselet etter punkt 34.1.3 gjort gjeldende som for sent, er det likevel et avslag. | gjenstår |  |
| VK-57 | Byggherren må si om de godtar oppgjørsformen for hver kravpost, også for den særskilte vederlagsjusteringen. For fast sum er det om tilbudet aksepteres. | gjenstår |  |
| VK-58 | Aksepterer byggherren ikke tilbudet om fast sum, tar svaret ikke stilling til beløpet. Spørsmålet om beløpet stilles ikke, og et beløp avvises. | gjenstår |  |
| VK-59 | Et tilbud som ikke er akseptert, står uten beløp i svaret, ikke med 0 kr, og er ikke et avslag. Unntaket er 0 kr hvis innsigelsen etter punkt 34.1.2 fører fram. | gjenstår |  |
| VK-60 | For regningsarbeid og enhetspriser, også justerte, godkjenner eller avslår byggherren oppgjørsformen, aldri et beløp. | gjenstår |  |
| VK-61 | Godtar byggherren ikke oppgjørsformen, må de si hvilken de mener gjelder, enten enhetspriser eller regningsarbeid. De kan ikke mene fast sum. | gjenstår |  |
| VK-62 | Byggherren kan ikke mene den oppgjørsformen totalentreprenøren alt krever. | gjenstår |  |
| VK-63 | Godtar byggherren oppgjørsformen, kan de ikke samtidig oppgi en annen. | gjenstår |  |
| VK-64 | Byggherren kan be om tilbud for en kravpost etter enhetspriser eller på regningsarbeid, men bare når de ikke godtar oppgjørsformen. De kan da la være å si hvilken oppgjørsform de mener. | gjenstår |  |
| VK-65 | Byggherren kan ikke be om tilbud for en kravpost som alt har fast sum. | gjenstår |  |
| VK-66 | Byggherren kan mene at en annen oppgjørsform gjelder, og for det tilfellet at totalentreprenørens legges til grunn, si at varselet etter punkt 34.3.3 eller 34.4 kom for sent. For justerte enhetspriser kan de også si om enhetsprisene skal justeres. | gjenstår |  |
| VK-67 | Godtar byggherren enhetspriser, og kreves de justert, må de si om enhetsprisene skal justeres. Godtar de ikke enhetspriser, er det frivillig. Spørsmålet stilles bare for justerte enhetspriser. | gjenstår |  |
| VK-68 | Byggherren kan bare svare på varselet etter punkt 34.3.3 for justerte enhetspriser og etter punkt 34.4 for regningsarbeid. | gjenstår |  |
| VK-70 | Svaret på en kravpost går gjennom punkt 34.1.2, punkt 34.1.3, oppgjørsformen, varselet etter punkt 34.3.3 og til slutt beløpet eller justeringen. Hvert ledd gjelder bare når de foran ikke fører fram. Et ledd som ikke er brukt, tar ikke plass. | gjenstår |  |
| VK-71 | Alle kravpostene i svaret har like mange ledd, det høyeste antallet i kravet. En kravpost uten egen innsigelse gjentar det samme beløpet. | gjenstår |  |
| VK-72 | En innsigelse som bare gjelder én kravpost, påvirker ikke de andre. Det gjelder varselet etter punkt 34.3.3, en oppgjørsform byggherren ikke godtar, og et tilbud de ikke aksepterer. | gjenstår |  |
| VK-73 | Et for sent varsel etter punkt 34.4 har ingen virkning på svaret og gir ikke et eget ledd. Løsningen viser det bare. | gjenstår |  |
| VK-74 | Godtar byggherren ikke at enhetsprisene justeres, er det en innsigelse i svaret, men ikke et vilkår for noe senere ledd. | gjenstår |  |
| VK-75 | Løsningen summerer det byggherren godkjenner i det første og i det siste leddet over alle kravpostene. En kravpost uten fast beløp regnes ikke med. Har ingen kravpost fast beløp, er det ingen sum, ikke 0 kr, og løsningen sier hvor mange det gjelder. | gjenstår |  |
| VK-76 | Beløpet for en kravpost i svaret er det byggherren godkjenner hvis ingen innsigelse fører fram. Det prinsipale beløpet leses av utregningen. | gjenstår |  |
| VK-77 | Svaret er godkjent bare når alle beløpene er godkjent fullt, alle oppgjørsformene er godtatt, justeringen er godtatt og varselet etter punkt 34.3.3 ikke er gjort gjeldende som for sent. Ellers er det delvis godkjent, og avslått når summen er 0 kr. | gjenstår |  |
| VK-78 | En sum på 0 kr er ikke et avslag når en kravpost er uten fast beløp, eller når byggherren mener at posten skal bli 0 kr. Er begrensningen etter punkt 34.1.3 brukt på den særskilte vederlagsjusteringen, er 0 kr i det første leddet likevel et avslag. | gjenstår |  |
| VK-79 | Svaret viser et subsidiært resultat og beløp bare når det har mer enn ett ledd. | gjenstår |  |
| VK-81 | Hver vurdering byggherren gjør, lagres som et eget standpunkt med bestemmelsen den gjelder. En vurdering som ikke er gjort, står ikke i svaret. | gjenstår |  |
| VK-91 | Byggherren må svare på varselet sammen med vederlagskravet så lenge kravet bygger på det. Etter trekk kan et varsel i et sendt brev besvares for seg. Et varsel i et dokument kan ikke besvares for seg. | gjenstår |  |
| VK-93 | Byggherren har ett svar om gangen på hvert varsel. Har de svart, sender de et nytt svar som erstatter det forrige på det samme varselet. Et nytt svar krever at det finnes et svar. | gjenstår |  |
| VK-94 | I et eget svar etter punkt 34.3.3 må byggherren ta stilling til justeringen av enhetsprisene. Svaret har ingen pris. Brevet meddeler også «ingen innsigelse» når byggherren svarer det uten å ha hatt en innsigelse før. | gjenstår |  |
| VK-95 | Et eget svar etter punkt 34.1.2, 34.1.3 eller 34.4 må ta stilling til varselet og kan ikke si noe om justering av enhetspriser. Et svar uten innsigelse krever en tidligere innsigelse i saken etter samme bestemmelse. | gjenstår |  |
| VK-98 | Mangler eller strider flere ting i svaret på varselet, viser løsningen alle feilene samtidig, ikke bare den første. Skjemaet og sendingen bruker de samme kontrollene. | gjenstår |  |
| VK-99 | Mens byggherren fyller ut svaret, viser løsningen alle spørsmålene som gjelder, også de besvarte, og hvilke som mangler: først punkt 34.1.2, så hver kravpost i kravets rekkefølge. | gjenstår |  |
| VK-100 | Løsningen viser i skjemaet hvilke svar som ikke kan sendes, med de samme reglene som når svaret sendes. Et svar som bare mangler, vises som manglende, ikke som feil. | gjenstår |  |
| VK-101 | Skjemaet viser leddene også før alt er besvart. Et svar som mangler eller ikke kan sendes, stopper ikke visningen av resten. | gjenstår |  |
| VK-102 | Et ubesvart spørsmål vises i det leddet det kan komme til å stå i. For beløpet regnes oppgjørsformen som godtatt. For oppgjørsformen regnes enhetspriser og regningsarbeid som ikke godtatt, og for justeringen regnes varselet etter punkt 34.3.3 som for sent. Skjemaet sier fortsatt at spørsmålet er ubesvart. | gjenstår |  |
| VK-103 | Skjemaet sier for hvert ledd hvilken kravpost det gjelder, og hvilke innsigelser det bygger på. Er forholdet avslått eller påberopt for sent, står det også som en forutsetning. | gjenstår |  |
| VK-104 | Hvert varsel etter punkt 34.1.3 kan ha sin egen dato for når totalentreprenøren ble klar over utgiftene. Kravet kan gjenta datoen. En endring krever eget brev. | gjenstår |  |
| VK-105 | Kravet kan oppgi når utgiftene ble kjent, både for et tidligere varsel og når kravet selv varsler. Opplysningene for samme varsel må stemme overens, også mellom kravposter. | gjenstår |  |
| VK-108 | Datoen for utgiftene må være en dato som finnes. | gjenstår |  |
| VK-109 | Det egne brevet om datoen for utgiftene må vise til det første varselet etter punkt 34.1.3 i saken. Finnes det ikke noe slikt varsel, avvises brevet. | gjenstår |  |
| VK-110 | Det egne brevet om datoen for utgiftene må oppgi en annen dato enn den siste totalentreprenøren har oppgitt. | gjenstår |  |
| VK-111 | Datoen for utgiftene kan endres også når saken er avsluttet. Er kravet som var varselet falt bort, viser brevet til varselet i det bortfalte. | gjenstår |  |
| VK-112 | Etter en ny versjon av kravet kan totalentreprenøren kreve det byggherren godkjente i svaret på den forrige. Løsningen fyller ut et nytt krav med kravposten slik den var i versjonen byggherren svarte på, med det godkjente beløpet. En godkjent kravpost som er trukket, tas med igjen. | gjenstår |  |
| VK-113 | I kravet på det byggherren godkjente trekkes kravpostene byggherren satte til 0 kr eller ikke har svart på, også den særskilte vederlagsjusteringen. | gjenstår |  |
| VK-114 | Er det siste kravet alt likt det byggherren godkjente, er det ikke noe nytt krav å sende. Et endret beløp for bare den særskilte vederlagsjusteringen er nok til at det kan sendes. | gjenstår |  |
| VK-115 | Totalentreprenøren kan ikke kreve det byggherren godkjente når byggherren har gjort en innsigelse. Det gjelder også et for sent varsel etter punkt 34.4. | gjenstår |  |
| VK-117 | Byggherren kan bare velge et svar på forholdet som passer kategorien. For eksempel kan pålegget bare frafalles når det er byggherrens eget. | gjenstår |  |
| VK-121 | Mener byggherren at kravet etter punkt 33.6.1 kom for sent, må de oppgi hvor mange dager de måtte forstå at totalentreprenøren hadde krav på: et helt antall fra 0 til det de ellers godkjenner. Ellers kan de ikke oppgi slike dager. | gjenstår |  |
| VK-124 | Varselet må stå i et brev eller et dokumentpunkt fra totalentreprenøren. Ved første valg må dokumentet være gjeldende. Ved nytt valg beholder varselet ID og oppgitt dato. Et annet dokument godtas bare når det er en retting i samme dokumentkjede. | gjenstår |  |
| VK-125 | Bare et varsel etter punkt 34.1.3 kan angi utgiftstype. Oppgir valget en annen type enn den særskilte kravposten, avvises det. Samme dokumentpunkt brukt for ulike utgifter gir egne varsler. | gjenstår |  |
| VK-126 | Et kort brev kan knytte et varsel etter punkt 34.1.2 til gjeldende krav. Varselet må være sendt senest på kravdagen og kan ikke allerede være med. Henvisningen gjelder neste svar og endrer ikke det sendte svaret. | gjenstår |  |
| VK-127 | Innsigelsen etter punkt 34.1.2 gjelder varslene for kravet samlet. For den enkelte kravposten må utpekte varsler være ulike og høre til posten og bestemmelsen. Ved «Mangler» uten utpeking gjelder innsigelsen alle varslene etter bestemmelsen for posten. | gjenstår |  |
| VK-128 | Svarutkastet knytter vilkår om oppgjørsform og justering til kravposten og skiller dem fra innsigelser mot varslene. | gjenstår |  |
| VK-107 | Oppgir kravet et tidligere varsel etter punkt 34.1.3 med datoen for utgiftene, følger datoen med varselet, ikke kravet. | bygget | kjerne/tester/kunnskapsdatoen.test.ts: vederlagskravet kan oppgi kunnskapsdatoen for et tidligere varsel (VS-U146 punkt 17)<br>kjerne/tester/kunnskapsdatoVedBytte.test.ts: bytte tilbake til første varsel bevarer siste kunnskapsdato %s (VS-U146 nr. 11 og 17, MM-U59) |
| VK-11 | En kravpost fra et krav lagt til med en eldre dato beholder betegnelsen den har der. | faller | OV-U150 punkt 1 (samler OV-U119): Et krav lagt til er bare dokumentasjon og har ingen kravposter i løsningen. |
| VK-19 | Et krav lagt til med en eldre dato prøves mot versjonene og varslene som var sendt da. Et eldre krav lagt til kan selv være varselet for en kravpost når det er sendt en tidligere dag, ikke samme dag. | faller | OV-U150 punkt 1 og VS-U146 punkt 9 og 10: Et krav lagt til virker ikke, og totalentreprenøren sier selv hvilket brev eller dokument som er varselet (VE-02). |
| VK-24 | For et krav lagt til teller bare varslene sendt senest samme dag som kravet når totalentreprenøren må velge varsel. | faller | OV-U150 punkt 1: Et krav lagt til virker ikke og velger ikke varsel. |
| VK-30 | Et dokument eller vedlegg som alt ligger ved et varsel i saken, kan ikke oppgis på nytt som varsel i kravet eller legges ved kravet. Samme fil lastet opp på nytt regnes som det samme. Et krav lagt til kan ha et slikt vedlegg. | faller | VS-U146 punkt 8 og 10: Det samme dokumentet kan være varsel etter flere bestemmelser og for flere krav. Totalentreprenøren viser til dokumentet som alt er i saken (VE-25 og DO-16). |
| VK-38 | Mot et fradrag uten beløp kan en fast sum fra et tidligere krav bli stående eller settes ned, men ikke økes, når byggherren ikke har bedt om tilbud. | faller | OV-U150 punkt 1 (samler EO-U68): Den faste summen kunne bare komme fra et krav lagt til, og det virker ikke. Fast sum krever at byggherren har bedt om tilbud i et brev (EO-U69, VE-24). |
| VK-39 | Mot et fradrag med beløp kan en kravpost etter enhetspriser eller på regningsarbeid bli stående, men ikke skifte form eller få justerte enhetspriser. Bare formen og justeringen sammenlignes. Beskrivelsen, anslaget og kostnadsoverslaget kan endres. Det gjelder også den særskilte vederlagsjusteringen. | faller | OV-U150 punkt 1 (samler EO-U68 og EO-U70): En slik kravpost kunne bare komme fra et krav lagt til, og det virker ikke. |
| VK-40 | Et krav lagt til prøves ikke mot reglene for krav mot et fradrag. | faller | OV-U150 punkt 1 (samler EO-U66): Et krav lagt til er bare dokumentasjon. |
| VK-46 | Byggherren kan bare gjøre innsigelse etter punkt 34.1.3 når kravet har den særskilte vederlagsjusteringen. | faller | VS-U167: Byggherren kan gjøre innsigelsen når de mener at totalentreprenøren krever noe som skulle vært varslet, uten å si det. Skjemaet spør ikke om den der den ikke er ventet, men byggherren kan legge den til (svar 83 A). |
| VK-87 | Et svar lagt til kan la være å si noe om varselet etter punkt 34.1.2 eller 34.1.3. Det leses da med innsigelsen fra et tidligere svar, og begrensningen etter punkt 34.1.3 står uten beløp. Et beløp avvises. | faller | OV-U150 punkt 1 og VS-U146 punkt 12: Et svar lagt til virker ikke, og hvert svar står for seg (VE-03). |
| VK-106 | Et krav lagt til kan oppgi datoen for utgiftene bare når det er sendt en tidligere dag enn varselet saken har. Er det sendt samme dag, regnes varselet i saken som det første. | faller | OV-U150 punkt 1: Et krav lagt til er bare dokumentasjon. |
| VK-119 | Byggherren kan ikke frafalle pålegget og samtidig si at varselet etter punkt 32.2 kom for sent. | faller | VS-U167: Frafallet kan stå subsidiært til innsigelsen etter punkt 32.2 (svar 82 B). |
| VK-120 | Et svar på forholdet lagt til kan la være å si noe om varselet etter punkt 32.2. Det leses med innsigelsen fra et tidligere svar og kan da ikke frafalle pålegget. | faller | OV-U150 punkt 1 og VS-U146 punkt 12: Et svar lagt til virker ikke, og hvert svar står for seg. |
| VK-122 | Et svar på fristkravet lagt til kan la være å oppgi dagene byggherren måtte forstå. | faller | OV-U150 punkt 1: Et svar lagt til virker ikke. |
| VK-84 | Et nytt svar må gjenta en innsigelse byggherren har fra før, eller gi den opp uttrykkelig. Det gjelder også etter punkt 34.1.2, i et svar bare på varselet, og når det forrige svaret er fra samme dag. | faller | VS-U178: Byggherren må velge etter samme bestemmelse, også om innsigelsen gjaldt et annet varsel eller krav. Svaret sier hva byggherren mener nå (VE-04). |
| VK-85 | Har byggherren gjort innsigelse mot varselet for én kravpost, må de si om den også gjelder en ny kravpost med det samme varselet. | faller | VS-U146 punkt 12 og 15 og VS-U178: Valget følger bestemmelsen i saken, også når den nye kravposten bygger på et annet varsel (VK-42). |
| VK-86 | Byggherren kan bare si at varselet etter punkt 34.4 kom i tide når de gir opp en innsigelse for den kravposten, eller når de må ta stilling fordi innsigelsen gjelder en annen kravpost. | faller | VS-U179: Byggherren kan meddele at de ikke har noen innsigelse etter punkt 34.4. Brevet avgjør ikke om varselet kom i tide eller en innsigelse er gitt opp. |
| VK-88 | Et varsel etter punkt 34.1.3, 34.3.3 eller 34.4 regnes også som varsel etter punkt 34.1.2 når det er det første. Byggherren kan da svare etter punkt 34.1.2 i svaret på det varselet, men ikke i svaret på et senere varsel. | faller | VS-U146 punkt 8 og 9: Et varsel gjelder én ting etter én bestemmelse. Vil totalentreprenøren bruke brevet etter begge, viser de til det etter begge, og da er det to varsler (VE-01). |
| VK-90 | Gjelder saken en endring, kan byggherren ikke svare på varselet etter punkt 34.1.2 før kravet. | faller | VS-U167: Byggherren kan gjøre innsigelsen når de mener at totalentreprenøren krever noe som skulle vært varslet, uten å si det. Skjemaet spør ikke om den der den ikke er ventet, men byggherren kan legge den til (svar 83 A). |
| VK-97 | Er vederlagskravet selv varselet etter punkt 34.3.3 eller 34.4, kan byggherren svare bare på varselet for de kravpostene, så lenge minst én av dem er ubesvart. En kravpost er besvart når byggherren har svart på en kravversjon der den har den samme varselbestemmelsen. Svaret gjelder minst én slik kravpost, hver bare én gang. | faller | VS-U146 punkt 16: Kravet bygger på varselet så lenge det står, så byggherren svarer på varselet i svaret på kravet. Er kravet trukket, kan varselet i det besvares som andre varsler (VE-06). |
| VK-123 | Om et varsel er brukt før, avgjøres av kravpostene i alle kravversjonene som ikke er falt bort, også tidligere versjoner og krav lagt til utenfor rekken. Er det brukt der, må totalentreprenøren ikke velge varsel for en ny kravpost. | faller | VS-U146 punkt 9: Totalentreprenøren velger varsel i hvert krav, også når varselet er brukt før. Selve valget står i VK-23. |

<a id="vt"></a>

### Vederlaget: det som fryses, leses og står i brevet (VT)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| VT-09 | For en kravpost på enhetspriser eller regningsarbeid står standpunktene i rekkefølgen oppgjørsformen, varselet etter punkt 34.3.3, justeringen og kravposten uten beløp. Hver innsigelse gjør standpunktene etter den subsidiære, bare for den kravposten. Står det ikke noe standpunkt etter innsigelsen, åpner den ikke et nytt lag, og kravposten uten beløp står i det samme laget. | gjenstår, **uten test** |  |
| VT-14 | Hvor mange lag svaret på forholdet tar opp foran vederlaget, leses av svaret på forholdet slik det sto da brevet ble sendt, ikke av et senere svar. | gjenstår, **uten test** |  |
| VT-16 | Innsigelsen etter punkt 34.4 har ingen virkning for beløpet eller oppgjørsformen, og åpner ikke et lag. | gjenstår, **uten test** |  |
| VT-26 | Godkjenner svaret hele kravet uten en innsigelse, er det sammenfall uten at totalentreprenøren godtar. | gjenstår, **uten test** |  |
| VT-27 | Et svar bare på et varsel gir aldri sammenfall om kravet. | gjenstår, **uten test** |  |
| VT-28 | Sammenfallet om vederlaget er betinget til forholdet er avklart. | gjenstår, **uten test** |  |
| VT-35 | En kravpost svaret ikke nevner, regnes som ubesvart, så byggherren får vite hva som mangler. Den regnes ikke som avslått eller godkjent. | gjenstår, **uten test** |  |
| VT-36 | En kravpost der tilbudet ikke er akseptert, og en kravpost på enhetspriser eller regningsarbeid, får aldri et godkjent beløp i svaret. Det gjelder også den særskilte vederlagsjusteringen. | gjenstår, **uten test** |  |
| VT-37 | Den særskilte vederlagsjusteringen besvares med de samme valgene som en kravpost: oppgjørsformen, formen byggherren mener, og krav om tilbud. Innsigelsen etter punkt 34.3.3 og 34.4 og justeringen kan ikke føres for den. | gjenstår, **uten test** |  |
| VT-38 | Byggherren kan svare «delvis» med 0 kr for å si at kravposten skal bli 0 kr. Det er ikke et avslag. | gjenstår, **uten test** |  |
| VT-39 | Er resultatet eller det godkjente beløpet klienten sender, et annet enn det serveren regner, avvises svaret. | gjenstår, **uten test** |  |
| VT-40 | En ny kravversjon må ha med eller trekke hver kravpost i forrige versjon, og betegnelsene følger kravpostene. Det prøves både når kravet sendes, og når et lagret krav leses. | gjenstår, **uten test** |  |
| VT-45 | Den særskilte vederlagsjusteringen sammenlignes bare med forrige versjon. Er den trukket før, kan den tas med igjen. | gjenstår, **uten test** |  |
| VT-59 | Et lagret svar må ha nøyaktig ett beløp eller ett svar uten beløp for hver kravpost i kravet. Ellers er saken ikke forstått. | gjenstår, **uten test** |  |
| VT-60 | Et lagret standpunkt må passe til kravposten: Svaret på oppgjørsformen gjelder formen totalentreprenøren krevde, innsigelsen gjelder en kravpost som trenger varselet, og svaret på justeringen gjelder en kravpost med justerte enhetspriser. | gjenstår, **uten test** |  |
| VT-66 | Datoen da totalentreprenøren ble klar over utgiftene, må gjelde et varsel etter punkt 34.1.3 eller et krav med den særskilte vederlagsjusteringen, sendt før opplysningen. Ellers er saken ikke forstått. | gjenstår, **uten test** |  |
| VT-72 | Rigg og drift i forlenget byggetid står med fast sum og kalles ikke et tilbud. | gjenstår, **uten test** |  |
| VT-81 | Trekker en ny kravversjon en kravpost, sier brevet det uttrykkelig, med betegnelsen, beskrivelsen og brevet kravposten sto i. Brevet kaller det ikke et avkall. | gjenstår, **uten test** |  |
| VT-84 | Et vederlagskrav uten kravposter kan ikke skrives som brev. | gjenstår, **uten test** |  |
| VT-91 | Kravet sier når totalentreprenøren ble klar over utgiftene etter punkt 34.1.3, når de har oppgitt det. | gjenstår, **uten test** |  |
| VT-93 | Et brev med bare et varsel sier at totalentreprenøren varsler, hva det gjelder og bestemmelsen, uten beløp. Varselet etter punkt 34.3.3 og 34.4 har beskrivelsen av arbeidet når den er oppgitt. | gjenstår, **uten test** |  |
| VT-102 | Byggherren kan kreve et spesifisert tilbud for kravposten i det samme svaret som de avslår oppgjørsformen, og brevet sier det. | gjenstår, **uten test** |  |
| VT-105 | Bestrider byggherren at enhetsprisene skal justeres, sier svaret på kravet også at kravposten skal gjøres opp etter kontraktens enhetspriser. Svaret på et varsel som står alene, sier bare at justeringen bestrides. | gjenstår, **uten test** |  |
| VT-106 | Godkjenner byggherren fast sum, sier brevet det med beløpet og forbeholdene i svaret, og ikke at tilbudet er akseptert. | gjenstår, **uten test** |  |
| VT-108 | Har den særskilte kravposten ikke fast sum og innsigelsen etter punkt 34.1.3 fører fram, viser tabellen en strek, som om ingenting er godkjent. | gjenstår, **uten test** |  |
| VT-112 | Brevet sier følgen av innsigelsen som byggherrens standpunkt: Etter punkt 34.1.2 er kravet tapt, etter punkt 34.1.3 er retten til de påløpte utgiftene tapt, og etter punkt 34.3.3 justeres enhetsprisene bare slik byggherren måtte forstå. Et tapt krav står som tapt, ikke som 0 kr. | gjenstår, **uten test** |  |
| VT-129 | Visningen av svaret har kravpostene og innsigelsene med lagene og hvem som har sagt det, og sier om svaret gjelder en eldre kravversjon enn den som står. Den har ingen samlet sum for hvert lag. | gjenstår, **uten test** |  |
| VT-132 | Senker byggherren et beløp de har godkjent, viser løsningen det tidligere svaret, uten en bestemmelse. Beløpene sammenlignes for hver kravpost og hvert lag. | gjenstår, **uten test** |  |
| VT-138 | Rapporten viser oppgjørsformen for hver kravpost uten fast beløp. | gjenstår, **uten test** |  |
| VT-140 | Er kravet mot en bestridt post avslått og godtatt, viser sakslisten og rapporten posten som står som før, for seg. Den er ikke med i beløpet for de andre. Har ingen av de andre kravpostene et fast beløp, er beløpet i sammenfallet ukjent, ikke 0 kr. | gjenstår, **uten test** |  |
| VT-01 | Innsigelsen mot varselet etter punkt 34.1.2 gir 0 kr for alle kravpostene i kravet, også den særskilte og en kravpost på regningsarbeid eller enhetspriser. Resten av svaret står subsidiært. | gjenstår |  |
| VT-03 | Har byggherren en innsigelse, regner og lagrer løsningen både det som godkjennes når den fører fram, og det som godkjennes når ingen innsigelse gjør det (det subsidiære beløpet). | gjenstår |  |
| VT-04 | Utregningen lagrer beløpet for hver kravpost i hvert lag. Beløpet mangler, og er ikke 0, når kravposten ikke har et fast beløp i laget. | gjenstår |  |
| VT-05 | Innsigelsen etter punkt 34.1.3 gjelder bare den særskilte vederlagsjusteringen. Den står etter innsigelsen etter punkt 34.1.2, og standpunktene til kravposten uten begrensningen står i laget etter. | gjenstår |  |
| VT-06 | En innsigelse etter punkt 34.1.3 som ikke har virkning i svaret, begrenser ikke kravposten. Den vises som en innsigelse uten beløp for kravposten. | gjenstår |  |
| VT-07 | Etter innsigelsen etter punkt 34.1.3 er det prinsipale beløpet for en særskilt kravpost med fast sum det byggherren oppgir etter begrensningen, og kan være 0 kr. Det inngår i det totalentreprenøren godtar. | gjenstår |  |
| VT-08 | Gjelder begrensningen etter punkt 34.1.3 en særskilt kravpost uten fast sum, har den ikke noe beløp. Løsningen regner ikke ut hva begrensningen gir. | gjenstår |  |
| VT-10 | Et tilbud byggherren ikke aksepterer, åpner ikke et eget lag for beløpet. Standpunktene for kravposten står i det første laget etter innsigelsene mot hele kravet, uten beløp. | gjenstår |  |
| VT-11 | Godkjenner byggherren oppgjør som fast sum, står godkjenningen i det samme laget som beløpet for kravposten, også når den er subsidiær. | gjenstår |  |
| VT-12 | En innsigelse eller et nei som bare gjelder én kravpost, gjør ikke de andre kravpostene subsidiære. De er upåvirket. Det gjelder innsigelsen etter punkt 34.1.3 og 34.3.3, en oppgjørsform som ikke godtas, og et tilbud som ikke aksepteres. | gjenstår |  |
| VT-13 | Er forholdet avslått, eller gjelder innsigelsen etter punkt 32.2 eller 34.1.2, er ingen kravpost upåvirket. Alle beløpene er da subsidiære. | gjenstår |  |
| VT-15 | I svaret bare på et varsel etter punkt 34.3.3 står innsigelsen prinsipalt og svaret på om enhetsprisene justeres, subsidiært. Uten innsigelse står justeringen prinsipalt. | gjenstår |  |
| VT-21 | En kravpost uten fast beløp i det første laget regnes ikke med i det prinsipale beløpet. Utfallet navngir kravpostene det gjelder, så beløpet ikke leses som et avslag. | gjenstår |  |
| VT-22 | Er tilbudet for minst én kravpost ikke akseptert, eller godtar byggherren ikke oppgjørsformen, er det ikke sammenfall uten at totalentreprenøren godtar, også om utregningen sier godkjent. | gjenstår |  |
| VT-23 | En innsigelse etter punkt 34.1.3 hindrer sammenfall, også når beløpet etter begrensningen er likt det krevde. | gjenstår |  |
| VT-24 | En innsigelse etter punkt 34.3.3, eller at byggherren bestrider justeringen av enhetsprisene, hindrer sammenfall. | gjenstår |  |
| VT-29 | Tilbakeholdelse etter punkt 30.2 kan ikke føres i svaret. En verdi som ikke er ja eller nei, avvises også, så den ikke leses som ingen tilbakeholdelse. | gjenstår |  |
| VT-30 | Byggherren kan ikke svare på rigg og drift i forlenget byggetid, og heller ikke gjøre innsigelse etter punkt 34.1.3 mot den kravposten. | gjenstår |  |
| VT-31 | Et svar på en kravpost kravet ikke har, avvises. | gjenstår |  |
| VT-32 | Et svar på en særskilt kravpost som ikke finnes i kravet, avvises på samme måte som svar på en annen ukjent kravpost. | gjenstår |  |
| VT-33 | Samme kravpost kan ikke besvares to ganger i samme svar. | gjenstår |  |
| VT-34 | Et felt løsningen ikke kjenner i svaret på en kravpost eller på vederlaget, avvises og overses ikke. Svarene på kravpostene må være en liste. | gjenstår |  |
| VT-41 | En ny kravversjon uten den særskilte vederlagsjusteringen avvises når den ikke er trukket. | gjenstår |  |
| VT-42 | Den særskilte vederlagsjusteringen kan ikke trekkes når den ikke står i forrige versjon, og ikke to ganger i samme krav. | gjenstår |  |
| VT-43 | Samme kravversjon kan ikke både ha med og trekke den særskilte vederlagsjusteringen. | gjenstår |  |
| VT-44 | Er den særskilte vederlagsjusteringen den eneste kravposten, kan den ikke trekkes for seg. Totalentreprenøren trekker vederlagskravet i stedet. | gjenstår |  |
| VT-49 | Kravet er selv varselet etter punkt 34.3.3 eller 34.4 når ingen tidligere versjon har kravposten med den samme oppgjørsformen, og kravposten ikke viser til et annet varsel. Senere versjoner er da ikke varselet på nytt. | gjenstår |  |
| VT-50 | Skifter kravposten oppgjørsform, trenger den varselet etter den nye bestemmelsen, og varselet etter den gamle følger ikke med. Skifter den tilbake uten et nytt valg, gjelder igjen varselet den hadde etter den bestemmelsen. Et uttrykkelig valg etter et skifte gjelder alltid, også når det gjentar det gamle. | gjenstår |  |
| VT-51 | Viser kravposten til et varsel, er det varselet for den, også i svaret og i senere versjoner. | gjenstår |  |
| VT-52 | Totalentreprenøren kan endre valget av varsel i en ny kravversjon. Et nytt valg gjelder for den versjonen, også når det nye valget er at kravet selv er varselet. | gjenstår |  |
| VT-54 | En kravpost i en ny versjon kan vise til det samme varselet som før. | gjenstår |  |
| VT-56 | En kravpost kan bare vise til et varsel etter den bestemmelsen den trenger, punkt 34.3.3 eller 34.4. Trenger oppgjørsformen ikke noe varsel, kan kravposten ikke ha noe valg. | gjenstår |  |
| VT-57 | Ved gjenlesing må varselet være sendt senest på kravdagen. Det gjelder også et dokumentvarsel og et varsel lagt til i et kort brev. En senere varseldato gjør saken ikke forstått. | gjenstår |  |
| VT-64 | Har byggherren én gang bedt om tilbud for en kravpost, kan totalentreprenøren kreve fast sum for den mot et fradrag uten beløp. Det gjelder også når et senere svar ikke ber om det. | gjenstår |  |
| VT-65 | Kravet om tilbud gjelder bare den kravposten byggherren nevnte, ikke andre og ikke nye. Et krav om tilbud for den særskilte vederlagsjusteringen åpner heller ikke for de andre. | gjenstår |  |
| VT-67 | Datoen da totalentreprenøren ble klar over utgiftene, kan i et krav bare stå i den første versjonen med den særskilte vederlagsjusteringen. | gjenstår |  |
| VT-68 | Er vederlagskravet falt bort eller trukket, regnes neste krav med den særskilte vederlagsjusteringen som det første, og det kan oppgi datoen på nytt. | gjenstår |  |
| VT-70 | Kravet viser kravpostene i én tabell med betegnelsen, beskrivelsen, oppgjørsformen med bestemmelsen, og det krevde. Den særskilte vederlagsjusteringen står etter kravpostene, uten betegnelse, og rigg og drift sist. | gjenstår |  |
| VT-71 | Kravet sier at en kravpost med fast sum er et spesifisert tilbud etter punkt 34.2.1. En kravpost på enhetspriser eller regningsarbeid sier brevet uttrykkelig at ikke er et tilbud, også den særskilte. | gjenstår |  |
| VT-73 | En kravpost uten fast beløp viser hvordan den gjøres opp, i stedet for et beløp eller en tom celle, både i kravet og i svaret. | gjenstår |  |
| VT-74 | Kravet har summen av de faste beløpene når det er minst to av dem. Kravposter uten fast beløp er ikke med, og brevet sier hva som kreves i tillegg til summen. | gjenstår |  |
| VT-75 | Anslaget for enhetsprisene og kostnadsoverslaget for regningsarbeidet står under kravposten som en opplysning. De er ikke med i det krevde eller i summen. | gjenstår |  |
| VT-76 | Kravet viser prisnummeret (PNS) for kravposten når totalentreprenøren har oppgitt det. | gjenstår |  |
| VT-77 | Kravet sier at den særskilte vederlagsjusteringen kommer i tillegg til de andre kravpostene, også når ingen av dem har et beløp. Er den eneste kravpost, sier brevet det ikke. | gjenstår |  |
| VT-78 | Kravet sier hvilken bestridt post i endringsordren kravposten gjelder, når KOE-en bestrider flere poster om vederlag som står. | gjenstår |  |
| VT-79 | Bestrider kravet en post eller et fradrag, sier kravet hva posten skal bli, og forskjellen fra før. | gjenstår |  |
| VT-80 | En ny versjon av vederlagskravet sier hvilket krav den erstatter, med brevet. | gjenstår |  |
| VT-82 | Trekker en ny kravversjon den særskilte vederlagsjusteringen, sier brevet det, med brevet kravet sto i. | gjenstår |  |
| VT-83 | Trekkes hele vederlagskravet, sier brevet de krevde faste beløpene for hver kravpost, den særskilte vederlagsjusteringen og rigg og drift, eller at kravet er uten krevd beløp. | gjenstår |  |
| VT-85 | I en sak om en endring nevner kravet bare varsler etter punkt 34.1.2 som det viser til uttrykkelig. Fila følger bare med når brevet viser til dokumentet. Varselet etter punkt 34.1.3 gjelder den særskilte vederlagsjusteringen. | gjenstår |  |
| VT-86 | Er et varsel gitt før, sier kravet det i fortid med brevet det sto i. Er kravet selv varselet, varsler brevet nå. Det gjelder varslene etter punkt 34.1.2, 34.1.3, 34.3.3 og 34.4. | gjenstår |  |
| VT-88 | Omtalen av et tidligere varsel har beskrivelsen av arbeidet, så to varsler etter samme bestemmelse i samme brev kan skilles. | gjenstår |  |
| VT-90 | Er datoen for varselet rettet, sier kravet datoen etter rettingen og hvilket brev den er rettet i. Er varselet vedlagt, sier kravet det. | gjenstår |  |
| VT-92 | Er punkt 34.1.2 det eneste varselet og kravet selv er varselet, sies det i en kort setning sammen med kravet. Flere varsler har sin egen del foran kravet. | gjenstår |  |
| VT-94 | Har brevet flere varsler, står de i en felles del med et felles navn, og ikke med navnet på det første. | gjenstår |  |
| VT-96 | Svaret har ett punkt for hver kravpost, med betegnelsen og beskrivelsen. Punktet har oppgjørsformen, innsigelsen som bare gjelder kravposten, og beløpet. Den særskilte vederlagsjusteringen har sitt eget punkt. | gjenstår |  |
| VT-97 | Innsigelsen etter punkt 34.1.2 står i en egen del foran kravpostene. Brevet sier at delene etter bare gjelder hvis innsigelsen ikke fører fram. | gjenstår |  |
| VT-98 | Svaret viser det krevde for hver kravpost slik totalentreprenøren krevde det, også når byggherren ikke aksepterer tilbudet, og tar det med i summen av det krevde. Det er ikke et standpunkt til beløpet. | gjenstår |  |
| VT-99 | Summen av det godkjente har bare beløpene byggherren har oppgitt. Er alle 0 kr, er summen 0 kr. Har ingen kravpost et beløp, er den tom. | gjenstår |  |
| VT-100 | Aksepterer byggherren ikke tilbudet, viser svaret oppgjørsformen byggherren mener, eller at byggherren krever tilbud. Det viser ikke 0 kr eller et svar på beløpet. | gjenstår |  |
| VT-101 | Avslår byggherren tilbudet, må svaret angi hvilken oppgjørsform byggherren mener gjelder. En beregningsregel kan avslås uten at byggherren oppgir en annen eller krever tilbud. | gjenstår |  |
| VT-103 | Godtar byggherren enhetspriser, regningsarbeid eller justering av enhetsprisene, sier brevet at det ikke er en godkjenning av mengder, priser, kostnader eller beløp. | gjenstår |  |
| VT-107 | Har den særskilte kravposten to beløp, viser svaret begge: beløpet etter begrensningen ved innsigelsen, og beløpet hvis varselet etter punkt 34.1.3 kom i tide. Summen har det første. | gjenstår |  |
| VT-109 | Byggherren kan begrunne innsigelsen etter punkt 34.1.3 for seg og beløpet for seg, når den særskilte kravposten har et beløp. Ellers har kravposten én begrunnelse. | gjenstår |  |
| VT-110 | Brevet sier for hvert standpunkt som bare gjelder når en innsigelse ikke fører fram, hvilke innsigelser det er: avslaget på forholdet, punkt 34.1.2, oppgjørsformen, punkt 34.1.3 og punkt 34.3.3. Et standpunkt ingen innsigelse rammer, står uten vilkår. | gjenstår |  |
| VT-111 | Er en innsigelse subsidiær til en annen, sier brevet at kravet uansett er tapt eller begrenset. Er den ikke det, står «uansett» ikke. | gjenstår |  |
| VT-113 | Innsigelsen etter punkt 34.4 står uten noen følge, uten vilkår og uten beløp. Begrunnelsen er valgfri. | gjenstår |  |
| VT-114 | Innsigelsen sier hvilket brev varselet sto i, når det er et annet enn kravet svaret gjelder. Er kravet selv varselet, står ikke brevet. | gjenstår |  |
| VT-115 | Svaret på ett av flere varsler etter samme bestemmelse sier hvilket arbeid varselet gjelder. | gjenstår |  |
| VT-116 | Gjør byggherren innsigelsen etter punkt 34.1.3 gjeldende, gjengir svaret datoen totalentreprenøren sist oppga for når de ble klar over utgiftene. Uten innsigelsen står datoen ikke. | gjenstår |  |
| VT-117 | Etter en innsigelse i saken etter punkt 34.4 sier det nye brevet uttrykkelig når byggherren ikke har noen innsigelse mot varselet. Brevet sier ikke at det kom i tide eller at innsigelsen er gitt opp. | gjenstår |  |
| VT-120 | Svaret på et varsel som står alene, sier hvilket varsel og hvilket brev det gjelder. For punkt 34.3.3 sier det også om enhetsprisene skal justeres, uten beløp. | gjenstår |  |
| VT-121 | Svaret sier hva det byggherren godkjenner prinsipalt, gjør med posten eller fradraget totalentreprenøren bestrider: hva det blir, og at det står som før når hele kravet mot det er avslått, også fordi varselet kom for sent. | gjenstår |  |
| VT-122 | Sammendraget i svaret har summen av de godkjente beløpene og oppgjøret for hver kravpost uten godkjent beløp, også et tilbud som ikke aksepteres. | gjenstår |  |
| VT-123 | Har en kravpost et vilkår de andre ikke har, står den i en egen setning i sammendraget med vilkåret. Det gjelder den særskilte kravposten etter punkt 34.1.3 og justeringen etter punkt 34.3.3. | gjenstår |  |
| VT-124 | Krever byggherren tilbud uten å si hvilken oppgjørsform de mener, står kravet om tilbud i sammendraget, ikke at posten er avslått. | gjenstår |  |
| VT-125 | Linjen for byggherrens standpunkt sier for hver kravpost beløpet eller avslaget, med betegnelsen når kravet har flere kravposter. Den særskilte vederlagsjusteringen nevnes for seg. | gjenstår |  |
| VT-126 | Linjen viser innsigelsen etter punkt 34.1.3, 34.3.3 og 34.4, et tilbud som ikke er akseptert, og en oppgjørsform eller justering som ikke er godtatt, som egne ledd foran beløpet. Begrensningen etter punkt 34.1.3 er ikke et avslag på hele kravet. | gjenstår |  |
| VT-127 | Er en kravpost uten beløp godtatt uten innvendinger, sier linjen at oppgjørsformen, og eventuelt justeringen, er godtatt. En innsigelse etter punkt 34.4 står da også i linjen. | gjenstår |  |
| VT-128 | Ved eget svar på et varsel sier brevet at byggherren ikke har noen innsigelse når de har hatt en etter samme bestemmelse i saken. Ved eget svar etter punkt 34.3.3 kan det stå også første gang. | gjenstår |  |
| VT-131 | Er det ikke lenger godtatt at enhetsprisene justeres, eller bare subsidiært, viser løsningen det tidligere svaret og punkt 34.3.3 annet ledd. Den trekker ingen konklusjon. | gjenstår |  |
| VT-133 | Påberoper totalentreprenøren en endring, viser vederlaget at varsel etter punkt 34.1.2 ikke kreves. | gjenstår |  |
| VT-134 | En ubesvart forespørsel etter punkt 33.6.2 påvirker bare betegnelsen for fristen, ikke for vederlaget. | gjenstår |  |
| VT-135 | Sakslisten viser summen av de faste beløpene i kravet og svaret, og hvor mange kravposter som ikke har et fast beløp. Har ingen et beløp, er summen ukjent og ikke 0 kr. | gjenstår |  |
| VT-136 | Beløpet for svaret i sakslisten er det byggherren godkjenner om ingen innsigelse fører fram, merket som subsidiært når det er det. Er svaret på minst én kravpost subsidiært, er hele svaret merket som subsidiært. Det gjelder også når det bare er den særskilte vederlagsjusteringen. | gjenstår |  |
| VT-137 | Rapporten viser både det byggherren godkjenner prinsipalt, og det de godkjenner om ingen innsigelse fører fram. Har de avslått forholdet, er vederlaget prinsipalt avslått med 0 kr. | gjenstår |  |
| VT-139 | Rapporten og sakslisten viser beløpet partene har sammenfall om, og kravpostene uten fast beløp. Et sammenfall om et eldre krav eller svar står med, uten at løsningen avgjør om det fortsatt gjelder. | gjenstår |  |
| VT-141 | Ved gjenlesing utledes vederlaget fra standpunktene, kravet og påberopelsen slik de forelå ved svaret. Svarplikten etter punkt 34.1.2 må være lagret. Manglende grunnlag eller ugyldige standpunkter gjør saken ikke forstått. | gjenstår |  |
| VT-142 | Godtakelsen gjengir beløpet, oppgjørsformen med eventuelle begrensninger eller at posten venter på tilbud. Uten noen av disse opplysningene kan oppgjøret ikke uttrykkes i brevet. | gjenstår |  |
| VT-69 | Den første datoen og hver ny opplysning om den er totalentreprenørens siste opplysning. En dato i et senere varsel eller krav endrer den ikke. | bygget | kjerne/tester/varsleneikravposten.test.ts: har hver sin dato for når utgiftene ble kjent<br>kjerne/tester/varsleneikravposten.test.ts: har en dato et nytt krav ikke endrer<br>kjerne/tester/kunnskapsdatoen.test.ts: en ny versjon av vederlagskravet kan ikke endre datoen, og en versjon uten datoen godtas og endrer ikke opplysningen (VS-U85, D-2 og D-7 i BF-48)<br>kjerne/tester/kunnskapsdatoen.test.ts: en annen dato senere, også en senere dato, nevner den tidligere med brevet den sto i, og et nytt svar viser den siste (VS-U86 punkt 14 og designdelen, MM-U59 punkt 12)<br>kjerne/tester/kunnskapsdatoVedBytte.test.ts: bytte tilbake til første varsel bevarer siste kunnskapsdato %s (VS-U146 nr. 11 og 17, MM-U59) |
| VT-02 | Innsigelsen etter punkt 34.1.2 har ingen virkning når totalentreprenøren påberoper en endring, også om den står i svaret. | faller | VS-U167: Byggherren kan gjøre innsigelsen når de mener at totalentreprenøren krever noe som skulle vært varslet, uten å si det. Skjemaet spør ikke om den der den ikke er ventet, men byggherren kan legge den til (svar 83 A). |
| VT-17 | Innsigelsen etter punkt 34.1.2 i et svar bare på varslene i kravet rammer alle svarene på varslene for kravpostene, så de blir subsidiære. Linjen gjentar den ikke for hver kravpost. | faller | Svaret bare på varslene i et krav som står, faller (VS-U146 punkt 16), og et varsel gjelder bare én bestemmelse (VS-U146 punkt 8). |
| VT-19 | Linjen for byggherrens standpunkt nevner innsigelsen fra et tidligere svar som svaret leses med, foran det den rammer. | faller | Som regelen om det tause svaret: VS-U146 punkt 12 og OV-U150 punkt 1. Linjen for et svar bare på varslene i kravet faller også med VS-U146 punkt 16. Se BR-02. |
| VT-46 | Et krav lagt til med en eldre dato blir av seg selv varselet for kravposten når det er sendt en tidligere dag enn kravversjonen. Samme dag er ikke nok. Det gjelder ikke når et krav i saken viser til et annet varsel etter samme bestemmelse for kravposten. | faller | VS-U146 punkt 9 og 10 og OV-U150 punkt 1: Et dokument er et varsel bare når totalentreprenøren viser til det i kravet. |
| VT-47 | Kravversjonene og kravene som er lagt til, sorteres etter datoen de ble sendt slik den er rettet, og rekkefølgen avgjør hvilket krav som er varselet. Er datoen lik, avgjør plassen i journalen. Finnes ikke varselet i kravversjonen eller en tidligere versjon, letes det i de senere versjonene. | faller | OV-U150 punkt 1 og VS-U146 punkt 9–11: Bare brev er krav, et brev har datoen det ble sendt, og totalentreprenøren velger varselet. Rekkefølgen kan da ikke endres av en retting. |
| VT-48 | Visningen sier hvilket eldre krav som er varselet for en kravpost, med datoen etter rettingene og brevet datoen er rettet i. Den viser også et eldre krav som er varselet for en kravpost ingen versjon i rekken har. | faller | VS-U146 punkt 9 og 10: Varselet er det totalentreprenøren viser til, og visningen leser det av kravet. |
| VT-55 | Var et tidligere krav uten valg varselet for kravposten, kan en ny versjon ikke vise til et annet varsel. Kravposten sammenlignes med den siste versjonen den sto i, også når den har vært trukket. | faller | VS-U146 punkt 9 og 11: Totalentreprenøren sier i hvert krav hvilke varsler det er, og kan bytte varsel. |
| VT-58 | Et krav lagt til utenfor rekken prøves mot varslene det viser til, med datoene etter rettingene. | faller | OV-U150 punkt 1: Et krav lagt til er dokumentasjon og bygger ikke på varsler i løsningen. |
| VT-61 | Et lagret svar bare på varslene i kravet må ha minst ett svar på varselet for en kravpost, og ingen andre standpunkter enn dem om varslene og justeringen. | faller | VS-U146 punkt 16: Byggherren kan ikke svare bare på varselet når et krav som står, bygger på det. |
| VT-62 | Bestrider KOE-en et fradrag, sammenlignes kravposten med den siste utgaven av den, også når den har vært trukket og er tatt med igjen. En kravpost på enhetspriser eller regningsarbeid kan da stå uendret. Den særskilte vederlagsjusteringen prøves på samme måte. | faller | OV-U150 punkt 1 samler EO-U68 og EO-U70. Bestridelsen står i den første påberopelsen og kan ikke endres (EB-69 og EB-70), så et krav sendt som brev har alltid vært prøvd mot fradraget. Se VK-39. Det som står, er VK-34 til VK-37. |
| VT-63 | Et krav lagt til regnes med når kravposten sammenlignes med den siste utgaven, etter datoen det ble sendt. Fast sum kan da stå eller settes ned. | faller | OV-U150 punkt 1 samler EO-U68: Et krav i et dokument endrer ikke utfallet. Leddet i EO-U69 om et krav fra en e-post har ikke noe å gjelde for. |
| VT-87 | Ligger et annet varsel enn det første etter bestemmelsen ved kravet, nevner kravet også det, selv om bestemmelsen ikke gjelder. | faller | VS-U146 punkt 9: Totalentreprenøren velger varslene kravposten bygger på, og kravet nevner dem. Et eget «første varsel» finnes ikke lenger. At et dokument kravet viser til, legges ved, står (OV-U150 punkt 3). |
| VT-104 | Godtar byggherren regningsarbeid, sier brevet også at byggherren er enig i at det ikke finnes anvendelige enhetspriser. | faller | MM-U62 punkt 1: Løsningen legger ikke inn et standpunkt byggherren ikke har tatt. |
| VT-119 | Svaret bare på varslene i et krav som står, sier hvilke varsler det gjelder, brevene de ble gitt i, og at byggherren ikke har tatt stilling til kravet. | faller | VS-U146 punkt 16: Byggherren kan ikke svare bare på varselet når et krav som står, bygger på det. De sier fra i et innlegg. |
| VT-130 | Et svar som er lagt til, vises som løsningens vurdering på dagen det ble lagt til. | faller | OV-U150 punkt 1: Et svar i et dokument er dokumentasjon og har ikke noe utfall å vurdere. Verken feilkode eller feilinnføring i denne delen. |
| VT-18 | Et svar som ikke sier noe om et varsel, leses med innsigelsen fra et tidligere svar, i lagene, i utregningen og i utfallet. Det gjelder punkt 34.1.2, 34.1.3, 34.3.3 og 34.4. | faller | VS-U146 punkt 12 og OV-U150 punkt 1: Beløpene følger det siste svaret. Et dokument som legges til, endrer ikke utfallet. |
| VT-20 | Brevet avvises når et svar på kravet leses med en tidligere innsigelse som brevet ikke nevner. | faller | VS-U146 punkt 12: Tilfellet kan ikke lenger oppstå. Se BR-03. |
| VT-25 | En innsigelse etter punkt 34.4 hindrer sammenfall. | faller | VS-U146 punkt 12 og V8: Innsigelsen er en merknad og hindrer ikke sammenfall. |
| VT-53 | Sier en ny kravversjon ikke noe om varselet for kravposten, gjelder valget fra forrige versjon. | faller | VS-U146 punkt 9: Totalentreprenøren sier i hvert krav hvilke varsler kravposten bygger på. Skjemaet kan foreslå de forrige. |
| VT-89 | Omtalen av varselet etter punkt 34.1.2 har ikke beskrivelsen av arbeidet, for det varselet gjelder hele kravet. | faller | VS-U146 punkt 8: Et varsel gjelder én bestemmelse. Varselet etter punkt 34.1.2 er da ikke et varsel om et arbeid. |
| VT-95 | Et varsel etter punkt 34.1.3, 34.3.3 eller 34.4 er også et varsel etter punkt 34.1.2. Brevet sier det én gang, og ikke ved en endring. Svaret sier hvilket varsel det gjelder. | faller | VS-U146 punkt 8 og 9: Et varsel gjelder én bestemmelse. Totalentreprenøren viser i stedet til det samme brevet etter begge, og det er da to varsler. |
| VT-118 | Gjaldt en tidligere innsigelse en annen kravpost eller et annet varsel, sier brevet og linjen at den ikke gjelder kravposten eller varselet nå. | faller | VS-U178: Brevet sier hva byggherren mener nå. Etter en tidligere innsigelse i saken etter samme bestemmelse står også «ingen innsigelse» i brevet. En avgrensning til bestemte kravposter står i den nye innsigelsen. |

<a id="ft"></a>

### Fristen (FT)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| FT-05 | En registrert frist får nummeret og navnet fra fristtabellen når brevet sendes, og de fryses der. Klienten sender bare hvilken frist det er, og dagene. En frist som ikke er registrert, får nummeret og navnet totalentreprenøren oppgir. En frist som ikke er registrert, må ha et navn. Nummeret er valgfritt. | gjenstår, **uten test** |  |
| FT-06 | Løsningen kontrollerer ikke at en frist som ikke er registrert, finnes i kontrakten, og kobler den aldri til en registrert frist. To slike frister er den samme bare når nummeret og navnet er helt like. En skrivefeil gir en annen frist. | gjenstår, **uten test** |  |
| FT-34 | Byggherren kan si at 0 dager er det fristen skal bli, og ikke et avslag. Det kan bare sies når byggherren godkjenner 0 dager, og det gjelder bare laget uten innsigelse. Et lag foran med 0 dager er alltid et avslag. | gjenstår, **uten test** |  |
| FT-51 | Hindringen vurderes etter punkt 33.3 når forholdet er force majeure, og ellers etter punkt 33.1. | gjenstår, **uten test** |  |
| FT-92 | En fristpost gjengir en enighet bare når den gir de samme dagene for hver frist, også en frist med 0 dager. En betinget enighet kan gjengis. Er avslaget på forholdet eller innsigelsen etter punkt 32.2 godtatt, eller mangler tallet for en frist, er det ikke noe å gjengi. | gjenstår, **uten test** |  |
| FT-97 | Bestrider kravet dagene i en endringsordre, legger skjemaet de krevde dagene til en dato der dagene i den bestridte posten alt kan være med. | gjenstår, **uten test** |  |
| FT-109 | Trekker totalentreprenøren hele fristkravet, sier brevet hvilke frister og dager som trekkes. | gjenstår, **uten test** |  |
| FT-01 | Kravet om fristforlengelse må begrunne antallet dager. | gjenstår |  |
| FT-02 | Hver frist i kravet har et helt antall dager, og minst 1. Totalentreprenøren kan ikke kreve 0 eller færre dager. | gjenstår |  |
| FT-03 | Kravet gjelder én eller flere frister, med dagene for hver frist. Dagene for ulike frister legges aldri sammen, verken i kravet, svaret, brevet eller visningen. En ny versjon må ha med minst én frist. Skal alle fristene ut, trekker totalentreprenøren hele kravet. | gjenstår |  |
| FT-04 | En registrert frist i kravet eller i en post i endringsordren må stå i fristtabellen for prosjektet saken hører til. Ellers avvises den. | gjenstår |  |
| FT-07 | Brevet og visningen betegner fristen med nummeret, når den har et, og navnet. | gjenstår |  |
| FT-08 | En ny versjon av kravet må ta med eller trekke hver frist fra forrige versjon. En frist som bare er utelatt, avvises. | gjenstår |  |
| FT-09 | Bare en frist som står i forrige versjon, kan trekkes, og den samme fristen kan ikke både tas med og trekkes i samme krav. | gjenstår |  |
| FT-10 | Den samme fristen kan ikke stå to ganger i kravet. Avvisningen sier hvilken rad det gjelder. Det gjelder også når en frist har fått nytt navn, og det gamle navnet brukes i en annen rad i det samme kravet. | gjenstår |  |
| FT-11 | En registrert frist kan ikke byttes med en annen frist i samme rad i en ny versjon. Den må trekkes, og den andre legges til. | gjenstår |  |
| FT-12 | En frist som ikke er registrert, kan i en ny versjon erstattes med den registrerte fristen, eller få nummeret eller navnet rettet. Det er en erstatning og ikke et trekk, og fristen beholder den faste ID-en. Er raden alt erstattet med en registrert frist, kan den gamle formen ikke komme tilbake i den. | gjenstår |  |
| FT-13 | En frist som er trukket, kan tas med igjen i en senere versjon. Den er da den samme fristen, med den samme faste ID-en, og ikke en ny. | gjenstår |  |
| FT-19 | Forespørselen løsningen lager, ber om antall dager med begrunnelse, eller en begrunnelse for hvorfor de ikke kan beregnes. Den sier at svaret må komme uten ugrunnet opphold etter mottaket, og at kravet ellers tapes. Den har egen overskrift. | gjenstår |  |
| FT-20 | Løsningen regner ikke ut noen siste dag for å svare på forespørselen eller på kravet, og utleder ingen følge når totalentreprenøren ikke svarer. Følgen av et sent svar kommer bare når byggherren gjør innsigelsen i et svar på kravet. | gjenstår |  |
| FT-21 | Totalentreprenøren kan besvare hver forespørsel én gang, med krav eller begrunnelse. Retting av dokumentdatoen åpner ikke for et nytt svar på samme forespørsel. | gjenstår |  |
| FT-22 | Et fristkrav svarer på den ubesvarte forespørselen, og må vise til den. Et krav uten henvisningen gjør saken ikke forstått. Løsningen leser henvisningen, aldri rekkefølgen i journalen. | gjenstår |  |
| FT-23 | Et fristkrav kan bare vise til en forespørsel som ble sendt før det, og som ikke alt er besvart. Et senere krav er ikke et nytt svar på forespørselen. | gjenstår |  |
| FT-24 | Er kravet som svarte på forespørselen, trukket, er forespørselen fortsatt besvart. Et nytt krav skal ikke vise til den. | gjenstår |  |
| FT-27 | Har totalentreprenøren svart med en begrunnelse uten dager, gjelder punkt 33.6.1 for kravet som kommer senere. Byggherren kan gjøre innsigelse etter både punkt 33.6.2 og 33.6.1. | gjenstår |  |
| FT-28 | Fristen viser at byggherren har bedt om dagene, til forespørselen er besvart. | gjenstår |  |
| FT-29 | Byggherren kan ikke sende svaret før de har sagt om de har en innsigelse mot varselet etter punkt 33.4, mot antall dager etter punkt 33.6.1 og mot svaret på forespørselen etter punkt 33.6.2, og om fremdriften ble hindret. Det gjelder på nytt i hvert svar. | gjenstår |  |
| FT-30 | Svaret på et spørsmål i fristsvaret må være ja eller nei. Alt annet avvises og blir ikke et standpunkt. | gjenstår |  |
| FT-31 | Et ukjent felt i vurderingene i fristsvaret avvises, også i vurderingen av en enkelt frist. | gjenstår |  |
| FT-32 | Svaret må ha én vurdering av dagene for hver frist i kravet, i kravets rekkefølge. Det gjelder også når saken leses. Dagene må vurderes også når byggherren har en innsigelse eller mener at fremdriften ikke ble hindret. | gjenstår |  |
| FT-33 | Dagene byggherren godkjenner for en frist, er et helt antall fra 0 til det som er krevd. Negative dager og flere dager enn kravet avvises. | gjenstår |  |
| FT-35 | En frist er godkjent bare når alle dagene er godkjent, avslått når 0 dager er godkjent, og ellers delvis godkjent. Et krav på 0 dager regnes som godkjent, men mener byggherren at fremdriften ikke ble hindret, er det avslått. | gjenstår |  |
| FT-36 | Innsigelsen etter punkt 33.4 kan gjøres mot hvert fristkrav, også når kravet svarer på forespørselen. Den gjelder varslene det besvarte kravet bygger på. | gjenstår |  |
| FT-37 | Innsigelsen etter punkt 33.6.1 gjelder alltid kravversjonen byggherren svarer på, også når de samme dagene ble krevd i et tidligere krav. | gjenstår |  |
| FT-39 | Byggherren kan bare gjøre innsigelsen etter punkt 33.6.2 når de har sendt en forespørsel. Innsigelsen kan komme direkte i svaret på kravet, uten en egen innsigelse først. | gjenstår |  |
| FT-40 | Mener byggherren at svaret på forespørselen kom for sent, er hele kravet på fristforlengelse tapt i det første laget. | gjenstår |  |
| FT-41 | Byggherren kan i stedet si at begrunnelsen ikke er et svar på forespørselen. Det vises, men endrer ikke dagene. Svaret har høyst ett standpunkt etter punkt 33.6.2: at begrunnelsen kom for sent, eller at den ikke er et svar. | gjenstår |  |
| FT-42 | At begrunnelsen ikke er et svar, kan bare sies når totalentreprenøren har svart på forespørselen med en begrunnelse uten dager. | gjenstår |  |
| FT-45 | Mener byggherren at antall dager kom for sent etter punkt 33.6.1, må de oppgi dagene de måtte forstå for hver frist. Tallet er helt, ikke negativt og ikke høyere enn dagene de ellers godkjenner. Mangler tallet, sendes ikke svaret. Godkjenner de ellers 0 dager, må de likevel oppgi 0. Løsningen fyller det ikke ut. | gjenstår |  |
| FT-46 | Dagene byggherren måtte forstå kan bare oppgis når byggherren mener at antall dager kom for sent. | gjenstår |  |
| FT-50 | Byggherren tar ett standpunkt for hele kravet til om forholdet hindret fremdriften. Det dekker begge vilkårene: at det er en hindring, og at den skyldes forholdet. Uten hindring er kravet avslått med 0 dager i det laget. Gjelder det bare én frist, avslås dagene for den. | gjenstår |  |
| FT-52 | Standpunktene står i fast rekkefølge: varselet etter punkt 33.4, svaret på forespørselen etter punkt 33.6.2, hindringen, antall dager etter punkt 33.6.1 og dagene for hver frist. Et lagret svar i en annen rekkefølge er ikke forstått. | gjenstår |  |
| FT-53 | Dagene i laget er 0 når innsigelsen etter punkt 33.4 eller 33.6.2 fører fram, og når fremdriften ikke ble hindret. Et lagret svar med andre dager i et lag enn standpunktet gir, er ikke forstått. | gjenstår |  |
| FT-54 | Mener byggherren at antall dager kom for sent, godkjenner de prinsipalt dagene de måtte forstå, og subsidiært dagene de godkjenner hvis kravet kom i tide. | gjenstår |  |
| FT-55 | Godtar totalentreprenøren svaret, gjelder dagene i det første laget for hver frist, altså det byggherren godkjenner når alle innsigelsene fører fram. | gjenstår |  |
| FT-56 | En bekreftet hindring som står i det første laget, gir ikke dagene. Står innsigelsen etter punkt 33.6.1 i samme lag, gjelder dagene byggherren måtte forstå. | gjenstår |  |
| FT-57 | Det er sammenfall uten godtakelse bare når alle dagene for alle fristene er godkjent, og byggherren ikke har en innsigelse etter punkt 33.6.1. Det gjelder også når byggherren måtte forstå alle dagene. | gjenstår |  |
| FT-60 | Hver frist i kravet må ha ett standpunkt om dager i samme rekkefølge. Ved gjenlesing utledes dagene av standpunktene. Manglende eller ombyttede frister gjør saken ikke forstått. | gjenstår |  |
| FT-61 | Et lagret svar som avslår en frist prinsipalt eller subsidiært, men godkjenner dager i samme lag, er ikke forstått. Det samme gjelder et svar som har et subsidiært resultat, men bare ett lag, eller flere lag uten et subsidiært resultat. | gjenstår |  |
| FT-62 | Serveren regner ut svaret selv. Har klienten regnet noe annet for fristen, resultatet eller dagene, stemmer ikke utregningen. | gjenstår |  |
| FT-63 | Skjemaet viser lagene også før alle spørsmålene er besvart. Et ubesvart spørsmål regnes som at byggherren ikke har innsigelsen, og vises som ubesvart. Dager som mangler eller er ugyldige, påvirker ikke lagene. | gjenstår |  |
| FT-64 | Skjemaet får vite av kjernen hvilke spørsmål som stilles, hvilke som er ubesvart, og hvilke svar som er ugyldige. Dagene byggherren måtte forstå, stilles bare når antall dager kom for sent. | gjenstår |  |
| FT-65 | Skjemaet viser for hvert lag hvilke innsigelser foran som ikke må føre fram, også at fremdriften ikke ble hindret. | gjenstår |  |
| FT-66 | Byggherren kan svare på varselet etter punkt 33.4 før kravet er sendt. Svaret har bare standpunktet til varselet, ja eller nei, og ingen dager. | gjenstår |  |
| FT-67 | Så lenge fristkravet bygger på varselet, må byggherren svare på det i svaret på kravet. Et fritt varsel kan besvares for seg. Svaret må gjelde et varsel etter den oppgitte bestemmelsen. | gjenstår |  |
| FT-68 | En revisjon av et eget varselsvar i fristen krever et tidligere svar på samme varsel etter samme bestemmelse. Et nytt førstegangssvar på dette varselet avvises. | gjenstår |  |
| FT-73 | Brevet viser til varslene fristkravet bygger på etter punkt 33.4. Kravet er selv varselet når det ikke viser til et annet, eller når totalentreprenøren sier det. | gjenstår |  |
| FT-74 | Ble varselet gitt utenfor løsningen, sier kravet at totalentreprenøren opplyser det, og at brevet er vedlagt. | gjenstår |  |
| FT-75 | Er datoen for varselet rettet, viser kravet til rettingen datoen kommer fra. | gjenstår |  |
| FT-76 | Byggherren kan bare sette en akseptfrist i et svar på vederlag eller frist som godkjenner noe, prinsipalt eller subsidiært, men ikke hele kravet. | gjenstår |  |
| FT-77 | Akseptfristen kan ikke være før datoen for svaret. Den kan være samme dag som svaret. | gjenstår |  |
| FT-78 | Akseptfristen må være en dato som finnes, og kan ikke falle på en lørdag, helligdag eller høytidsdag. | gjenstår |  |
| FT-79 | Godtar totalentreprenøren svaret etter akseptfristen, sier brevet det. En godtakelse samme dag som fristen er ikke etter den. Løsningen knytter ingen virkning til at fristen er ute. | gjenstår |  |
| FT-80 | Hverdager er mandag til lørdag, unntatt søndager, helligdager og 1. og 17. mai. Julaften og nyttårsaften er hverdager når de ikke er søndag. | gjenstår |  |
| FT-81 | Hverdagene i en forlengelse telles fra dagen etter fristen til og med den nye fristen. Fristdagen selv regnes ikke med. | gjenstår |  |
| FT-82 | En frist forlenges med kalenderdager, og dagene fra flere saker legges sammen for den samme fristen. 0 dager gir samme dato og ingen hverdager. Er summen negativ eller ikke et helt tall, eller finnes ikke datoen, avvises utregningen, så løsningen kan ikke korte ned en frist ved å trekke fra dager. Utregningen kontrollerer bare summen. Dagene i hvert krav, svar og hver post kontrolleres når de sendes og leses. | gjenstår |  |
| FT-88 | Dagene for en frist som ikke er registrert, kobles ikke til fristtabellen. Løsningen regner da ikke ut noen ny dato eller verdi for den. | gjenstår |  |
| FT-95 | Er det en sak i prosjektet løsningen ikke forstår, vises datoen som ukjent for hver frist, og saken nevnes. | gjenstår |  |
| FT-96 | Datoen i kravskjemaet regnes uten dagene i saken skjemaet gjelder. En feil i den saken gjør heller ikke datoen ukjent. | gjenstår |  |
| FT-98 | Forsering tilbys når byggherren prinsipalt har godkjent færre dager enn kravet for minst én frist i det gjeldende svaret, også når avslaget bare følger av forholdet eller en innsigelse. Er alle dagene godkjent, tilbys den ikke. | gjenstår |  |
| FT-99 | Velger totalentreprenøren «Krev det byggherren godkjente», fylles kravet ut med dagene byggherren godkjente. Fristene uten godkjente dager trekkes. Navnet og fristen er fra den siste kravversjonen. | gjenstår |  |
| FT-100 | Sakslisten viser fristsvaret som godkjent når hver frist har fått alle dagene, avslått når ingen har fått dager, og ellers delvis godkjent. Antallet godkjente frister teller bare frister med alle dagene. | gjenstår |  |
| FT-101 | Sakslisten viser fristsvaret med det siste tallet for hver frist, og merker det som subsidiært når minst én av fristene er subsidiær. | gjenstår |  |
| FT-102 | Rapporten viser det prinsipale og det subsidiære tallet for hver frist. Har byggherren avslått forholdet, er det prinsipale 0 dager og avslått. | gjenstår |  |
| FT-103 | Enigheten om en eldre kravversjon viser fristen med navnet den hadde da, og også det siste navnet. Fristen er den samme gjennom versjonene, også når navnet er rettet eller fristen trukket. | gjenstår |  |
| FT-104 | Godtar totalentreprenøren et avslag på dager de bestrider, vises det som avslått, og dagene i endringsordren som før. Det vises ikke som 0 dager. | gjenstår |  |
| FT-105 | «Varsel ikke registrert» vises bare når saken verken har et varsel etter punkt 33.4 eller et fristkrav. | gjenstår |  |
| FT-106 | En ny versjon av fristkravet viser til kravet den erstatter. | gjenstår |  |
| FT-107 | Kravet sier hvilken frist som er erstattet eller trukket, og viser til brevet den sto i. En frist som var trukket og kommer tilbake i en ny form, sammenliknes med den siste formen den hadde. | gjenstår |  |
| FT-108 | Svarer kravet på forespørselen, sier brevet det med bestemmelsen, og gjentar ikke forholdet når kravet står alene i brevet. | gjenstår |  |
| FT-111 | Uten innsigelse nå eller tidligere i saken etter punkt 33.6.1 sier brevet ikke noe om når dagene ble krevd. | gjenstår |  |
| FT-112 | Mener byggherren at varselet eller svaret på forespørselen kom for sent, sier brevet at kravet er tapt. Det oppgir ikke 0 dager. Mener de at fremdriften ikke ble hindret, sier brevet at kravet er avslått, også da uten å oppgi 0 dager. | gjenstår |  |
| FT-113 | Etter en innsigelse i saken etter samme bestemmelse sier fristsvaret uttrykkelig når byggherren ikke har noen innsigelse. Det gjelder også etter bytte av krav eller varsel. Opplysningen står uten forutsetning. | gjenstår |  |
| FT-114 | Dagene byggherren godkjenner sier hvilke innsigelser foran som ikke må føre fram, med bestemmelsen, også at forholdet gir rett til fristforlengelse. | gjenstår |  |
| FT-115 | Har byggherren oppgitt to tall for en frist, viser brevet begge. Det første er dagene de måtte forstå, også når de er 0 eller like det andre. Det andre står med vilkåret at kravet om antall dager kom i tide. | gjenstår |  |
| FT-116 | Er det bare én frist som har et annet tall, står det i en fotnote. Er det flere, får det andre tallet en egen kolonne. Det får det også når tallene er like for alle fristene. | gjenstår |  |
| FT-117 | Begrunnelsen for dagene står med navnet på fristen den gjelder. | gjenstår |  |
| FT-118 | Oppsummeringslinjen for svaret nevner fristen ved hvert antall dager og hvert avslag, også når kravet bare har én frist. For dagene byggherren måtte forstå, nevnes bare fristene med dager. | gjenstår |  |
| FT-119 | Bestrider kravet dager i en endringsordre, sier brevet hva dagene blir og hvor stor forskjellen er. Avslår byggherren hele kravet, også fordi varselet kom for sent, sier svaret at dagene står som før. | gjenstår |  |
| FT-120 | Et forhold hører til én av hovedkategoriene endring, svikt, andre forhold eller force majeure, med de underkategoriene løsningen kjenner. Force majeure har ingen underkategori. | gjenstår |  |
| FT-121 | Regelsettet har et versjonsnummer, og et svar regnes ut etter regelsettet kjernen får inn. | gjenstår |  |
| FT-123 | Må et beløp rundes i en utregning, rundes et halvt øre bort fra null, også for et negativt beløp: 1,005 blir 1,01, og −1,005 blir −1,01. | gjenstår |  |
| FT-124 | Byggherren kan sende svaret på fristkravet uten begrunnelse, også når de mener at varselet eller svaret på forespørselen kom for sent, eller at fremdriften ikke ble hindret. | gjenstår |  |
| FT-126 | Fristkravet og en senere henvisning må identifisere riktig varselpunkt i dokumentet. Et rettet dokument kan ikke velges for første gang. Samme varsel kan ikke velges to ganger, og ny bruk kan ikke endre datoen. Et kort brev kan bare vise til et varsel sendt senest på kravdagen. | gjenstår |  |
| FT-127 | Dager ved tap kan bare oppgis ved innsigelse etter punkt 33.4 eller 33.6.2. Tallet må være et heltall fra null til dagene byggherren måtte forstå, eller til de ellers godkjente dagene når ingen slik grense gjelder. Uten hindring kan tallet bare være null. Unntak for en frist må vise til ulike innsigelser i svaret. Kontrollene gjelder også ved gjenlesing. | gjenstår |  |
| FT-128 | Godtakelsesbrevet henter fristene fra kravet svaret gjaldt og oppgir utfallet og innsigelsene for hver frist. Mangler dagene i utfallet, kan brevet ikke skrives. | gjenstår |  |
| FT-83 | For fullmakten forlenges fristen med dagene byggherren har godkjent i det første laget i det gjeldende svaret, og med dagene totalentreprenøren har godtatt, i de andre sakene, også før endringsordren er sendt. Bestrider saken en post, kommer dagene i stedet for dagene i posten. Er bestridelsen opphevet, og en annen sak bestrider posten, gjelder den andre saken for fristene i posten. | bygget | kjerne/tester/fristdatoen.test.ts: 14 er godkjent, og %s: før den nye endringsordren er sendt, bygger fristen på 10 med de 14 for seg, og fullmakten på 14<br>kjerne/tester/fristdatoen.test.ts: dagene posten hadde, er ikke med i fristen de 14 regnes fra, og de andre dagene er det |
| FT-84 | Dager byggherren bare har godkjent subsidiært, i fristen eller fordi forholdet er avslått, forlenger ikke fristen uten at totalentreprenøren har godtatt. Det gjelder også når forholdet blir avslått etter fristsvaret. | bygget | kjerne/tester/fristdatoen.test.ts: 14 er bare godkjent subsidiært: fullmakten bygger på 10 (GFK-U29 punkt 8) |
| FT-85 | En godtakelse teller selv om forholdet ikke er avklart, eller svaret er subsidiært til et avslag på forholdet. | bygget | kjerne/tester/fristdatoen.test.ts: partene er enige om 14, selv om enigheten er betinget: fullmakten bygger på 14 (GR-U39)<br>kjerne/tester/godtakelsenogtrekket.test.ts: FO-17: dagene i en betinget enighet flytter ikke fristen før en endringsordre er sendt, men teller for fullmakten (EO-U77 punkt 1, 2 og 4, GR-U39) |
| FT-86 | Har totalentreprenøren godtatt avslaget på forholdet, eller at varselet etter punkt 32.2 kom for sent, gir fristen i saken ingen forlengelse, med eller uten godtakelse av dagene. | bygget | kjerne/tester/godtakelsenogtrekket.test.ts: FT-86. De godtatte 10 av 20 dagene faller bort når totalentreprenøren godtar %s<br>kjerne/tester/godtakelsenogtrekket.test.ts: innsigelsen etter punkt 32.2 når forholdet er %s subsidiært: kravene faller bort, og saken er åpen (VS-U146 punkt 12 og V1)<br>kjerne/tester/godtakelsenogtrekket.test.ts: %s: kravene faller bort, og saken er avsluttet (VS-U146 punkt 20) |
| FT-87 | Sender totalentreprenøren et nytt krav etter svaret, teller ikke dagene i det gamle svaret lenger. Et trukket krav og et krav uten svar gir heller ingen forlengelse. | bygget | kjerne/tester/forlengelser.test.ts: et nytt krav etter svaret avslutter forlengelsen (HF-U5) |
| FT-89 | En KOE-sak som er med i en sendt endringsordre, teller ikke for seg, verken i datoen eller i fullmakten. Dagene telles fra endringsordren, så de ikke telles to ganger. Det gjelder også når endringsordren gir andre dager enn partene var enige om. | bygget | kjerne/tester/forlengelser.test.ts: dager byggherren bare har godkjent, er tatt ut (EO-U50)<br>kjerne/tester/forlengelser.test.ts: dagene partene er enige om, er tatt ut, for de telles fra endringsordren (EO-U50, EO-U77 punkt 1)<br>kjerne/tester/fristdatoen.test.ts: den nye endringsordren er sendt med %i dager: begge bygger på dem |
| FT-91 | Dagene i fristpostene i en sendt endringsordre telles for hver registrerte frist, også uten en enighet. En post med 0 dager gir ingen forlengelse, og en post som er erstattet, telles ikke. Fristen i posten kjennes igjen på ID-en. | bygget | kjerne/tester/fristdatoen.test.ts: den nye endringsordren er sendt med %i dager: begge bygger på dem<br>kjerne/tester/fristdatoen.test.ts: CF-12: to frister med samme navn: 14 dager for den ene erstatter bare dagene for den<br>server/tester/endringsordre.test.ts: EO-U77 punkt 1: dagene i en post om fristen i en sendt endringsordre flytter datoen i fristtabellen, også uten en enighet |
| FT-94 | Dagene som ikke er tatt med i datoen, vises med saken og grunnen, også dager byggherren bare har godkjent subsidiært. | bygget | kjerne/tester/fristtabell.test.ts: EO-U77 punkt 2: dagene som ikke står i en endringsordre, godkjent, avtalt eller subsidiære, flytter ikke datoen og nevnes med grunnen<br>kjerne/tester/fristdatoen.test.ts: 14 er godkjent, og %s: før den nye endringsordren er sendt, bygger fristen på 10 med de 14 for seg, og fullmakten på 14 |
| FT-129 | Avslår byggherren hele kravet mot en post om fristen, står dagene i posten, både i datoen og i fullmakten. Svarer byggherren at dagene skal bli 0, er det ikke et avslag, og posten står ikke. En frist i posten som kravet ikke nevner, blir 0 dager når resten godkjennes. | bygget | kjerne/tester/fristdatoen.test.ts: byggherren avslår hele kravet: de 10 dagene står for begge (EO-U73 ledd 1)<br>kjerne/tester/fristdatoen.test.ts: en frist i posten som kravet ikke nevner, blir 0 dager, slik totalentreprenøren bekrefter i kravet (EO-U73 ledd 2 og 3)<br>kjerne/tester/fristdatoen.test.ts: byggherren svarer at dagene skal bli 0 for den ene fristen, %s: dagene i posten står ikke (EO-U73 ledd 2) |
| FT-14 | Et krav lagt til som dokument prøves bare mot kravversjonene som ble sendt før det, også når fristen senere ble registrert. De andre versjonene avgjør fortsatt hvilken fast ID en frist har. | faller | OV-U150 punkt 1: Et krav i et dokument er dokumentasjon og går ikke inn i rekken av krav. |
| FT-16 | Også et krav om dager i et dokument stopper forespørselen etter punkt 33.6.2. | faller | OV-U150 punkt 1: Et krav om dager i et dokument hindrer ikke byggherren i å be om dagene. |
| FT-38 | Et svar lagt til som dokument vurderes mot det første varselet etter punkt 33.4 med datoene slik de var den dagen svaret oppgir, og ikke slik saken er nå. | faller | OV-U150 punkt 1 og 3, og VS-U146 om MM-U71: Svaret er et brev og leses med opplysningene som gjaldt da det ble sendt. |
| FT-58 | En innsigelse etter punkt 33.6.1 som ikke rammer noen dager (upåvirket), hindrer ikke sammenfall. | faller | VS-U146 punkt 12: Bare en merknad etter punkt 34.4 hindrer ikke sammenfall. Tilfellet oppstår ikke i fristen i dag, siden hver innsigelse rammer dagene. |
| FT-59 | Innsigelsene etter punkt 33.4, 33.6.2 og 33.6.1 gjelder alltid alle fristene i kravet, og hver frist har like mange lag. Dager som er upåvirket av innsigelsen, er ikke forstått. | faller | VS-U163 punkt 3 og endringen av LV-U85 punkt 7 i VS-U146: Byggherren skriver hvor mange dager de godkjenner for hver frist, så innsigelsen kan gjelde bare noen av fristene eller dagene. En frist uten innsigelse står uten vilkår. |
| FT-69 | Er kravet selv varselet etter punkt 33.4, kan byggherren svare bare på varselet i kravet. Brevet sier da at kravet er ubesvart, og svarene på varselet i ulike kravversjoner er én kjede. | faller | VS-U146 punkt 16: Byggherren kan bare svare på varselet for seg så lenge ikke noe krav bygger på det. Et krav som selv er varselet, bygger på det. |
| FT-71 | Står brevet med varselet etter punkt 33.4 alt i saken, avvises et krav som legger ved det samme brevet eller et av vedleggene på nytt. Vedleggene sammenliknes på innholdet. | faller | VS-U146 punkt 9 og 10: Kravet viser til varselet i saken, og registreringen sperren verner, faller (FR-02, FR-25). Dokumentet legges ved brevet (OV-U150 punkt 3). |
| FT-90 | Gjengir ikke endringsordren det partene ble enige om i KOE-saken, teller enigheten fortsatt i datoen, men ikke for fullmakten. | faller | EO-U77 punkt 1: Bare en endringsordre som er sendt, flytter datoen. Leddet om fullmakten står, se FT-89. |
| FT-93 | Fristtabellen regner datoen med dagene partene er enige om i sakene. Dager byggherren bare har godkjent, flytter ikke datoen. | faller | EO-U77 punkt 1: Bare en endringsordre som er sendt, flytter datoen. At dager som bare er godkjent, ikke flytter den, står i FT-94 og SR-49. |
| FT-125 | Regelsettet for fristsvaret har egne spørsmål når kravet er et varsel uten dager, eller når begrunnelsen er utsatt. Ved utsatt begrunnelse stilles bare spørsmålet om hindringen. | faller | VS-U146 punkt 12 og VS-U163 punkt 3: Byggherren svarer samlet på varslene etter punkt 33.4. Grenene nås heller ikke i dag, for kjernen leser alltid kravet som spesifisert. |
| FT-15 | Byggherren kan sende forespørselen etter punkt 33.6.2 fra løsningen så lenge totalentreprenøren ikke har krevd dager. Etterpå avvises den, både når den sendes og når saken leses, også når kravet er trukket. | faller | VS-U163 punkt 4: Byggherren kan be om dagene også etter et krav med dager, så lenge saken ikke er avsluttet eller stengt. Brevet sier at dagene alt er krevd, og løsningen viser hva punkt 33.6.2 sier om det. |
| FT-17 | Har totalentreprenøren svart på en forespørsel med en begrunnelse uten dager, kan byggherren ikke sende en ny forespørsel fra løsningen. | faller | VS-U163 punkt 4: Byggherren kan be om dagene så lenge saken ikke er avsluttet eller stengt, også etter en begrunnelse. |
| FT-18 | Byggherren kan sende høyst én forespørsel fra løsningen i saken. Det gjelder også når den første er falt bort. | faller | VS-U163 punkt 4: Byggherren kan sende flere forespørsler så lenge saken ikke er avsluttet eller stengt. |
| FT-25 | Et krav i et dokument som er datert før forespørselen, svarer ikke på den. Forespørselen er likevel ikke lenger ubesvart, totalentreprenøren kan ikke begrunne, og hverken innsigelsen etter punkt 33.6.2 eller vernet mot punkt 33.6.1 får virkning. Det gjelder også for et krav som alt hadde svart på forespørselen. Svarene som er sendt, står. | faller | OV-U150 punkt 1 og 3: Et krav i et dokument endrer ikke utfallet. VS-U88 punkt 4, siste setning, har da ikke noe å gjelde for. |
| FT-26 | Et krav lagt til og datert samme dag som forespørselen, regnes ikke som sendt før den. Det svarer på forespørselen. | faller | Verken feilkode eller feilinnføring. OV-U150 punkt 1: Bare et brev svarer på forespørselen, og rekkefølgen mellom brevene er kjent. |
| FT-43 | At begrunnelsen ikke er et svar, kan bare sies i svaret på det første kravet med dager etter begrunnelsen. Et svar lagt til på det første kravet kan si det også når det er kommet et nyere krav. | faller | VS-U146 («V4 og V3» og endringen av VS-U95): Det kan sies i hvert svar på et krav med dager. OV-U150 punkt 1: Bare et brev endrer utfallet. |
| FT-44 | Har et krav med dager svart på forespørselen, kan byggherren ikke ta stilling til punkt 33.6.1, verken «for sent» eller «i tide». Vernet gjelder hele kravet og alle senere krav. | faller | VS-U154 (67 B): Løsningen hindrer aldri innsigelsen etter punkt 33.6.1. Den viser i stedet når byggherren ba om dagene, når totalentreprenøren svarte og med hvor mange dager, og hva punkt 33.6.2 fjerde ledd sier. Partene avgjør om innsigelsen fører fram. Regelen i FR-10, FR-11 og FR-12 om et snevrere vern faller også. |
| FT-47 | Et svar på fristkravet i et dokument kan la være å oppgi dagene byggherren måtte forstå. Laget står da uten tall: fristen forlenges ikke, enigheten har ikke noe tall, og forsering tilbys. Tallet kan mangle for alle fristene eller bare for noen av dem. | faller | OV-U150 punkt 1 og 3: Svaret sendes som brev med hele skjemaet fylt ut (KA-U46 punkt 6 faller). |
| FT-48 | Et svar i et dokument som ikke nevner varselet etter punkt 33.4, svaret på forespørselen eller antall dager, leses med innsigelsen byggherren gjorde før. Innsigelsen mot varselet eller svaret på forespørselen gir 0 dager i sitt lag. Innsigelsen mot antall dager etter punkt 33.6.1 leses bare med når den ble gjort mot den samme kravversjonen. Laget står da uten tall, for det gamle dagtallet følger ikke med. Svaret må fortsatt si om fremdriften ble hindret, og ha dagene for hver frist. | faller | OV-U150 punkt 1 og 3 og VS-U146 punkt 12: Bare et brev endrer utfallet. Dagene følger det siste svaret. |
| FT-49 | Er spørsmålet om en innsigelse ubesvart i utkastet, og byggherren har gjort innsigelsen i et tidligere svar, regnes lagene med innsigelsen. | faller | VS-U146 punkt 12 (og endringen av KA-U52 punkt 9 og 10): En tidligere innsigelse står ikke mot en ny versjon, og byggherren tar stilling i hvert svar. |
| FT-70 | Oppgir totalentreprenøren et tidligere varsel i kravskjemaet, skriver løsningen det som et eget registrert brev foran kravet. Brevet med varselet må ligge ved. | faller | VS-U163 punkt 2 og OV-U150 punkt 2 og 3: Fristkravet viser samlet til varslene det bygger på. Dokumentet med varselet legges ved kravet. |
| FT-72 | Et varsel etter punkt 33.4 sendt fra løsningen står alene i brevet, og kan ikke stå i et brev med et krav eller påberopelsen. | faller | VS-U146 punkt 9 og VS-U123: Varsler om vederlag og frist kan stå i samme brev som påberopelsen. |
| FT-110 | Svaret nevner alltid forespørselen, også når byggherren ikke har noen innsigelse mot svaret på den. | faller | VS-U146 V4 og VS-U178: Uten en innsigelse nå eller tidligere i saken etter punkt 33.6.2 sier kravsvaret ikke noe om svaret på forespørselen. |
| FT-122 | Et krav, et svar, en godtakelse eller et trekk i fristen som er lagt til fra et dokument, endrer utfallet som om det var et brev. | faller | Verken feilkode eller feilinnføring. OV-U150 punkt 1: Bare et brev endrer utfallet. Et dokument er dokumentasjon. |

<a id="ko"></a>

### Hva partene kan sende (KO)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| KO-01 | Forstår ikke løsningen saken, avvises alt som kan endre utfallet, fra begge partene. | gjenstår, **uten test** |  |
| KO-05 | Hver handling hører til én side. Totalentreprenøren krever, trekker, godtar, varsler, begrunner etter forespørselen og retter datoene. Byggherren svarer, svarer på nytt og ber om dagene. Begge kan legge til dokumenter og sende innlegg. | gjenstår, **uten test** |  |
| KO-12 | «Ingen krav» kan ikke sendes, og tilbys ikke. Brevet kan legges til som et dokument. | gjenstår, **uten test** |  |
| KO-13 | Det løsningen tilbyr en part, er det samme som den tar imot. Tilbudet og avvisningen leser de samme vilkårene. | gjenstår, **uten test** |  |
| KO-14 | Krav, varsler og forespørselen etter punkt 33.6.2 avvises før påberopelsen er sendt. | gjenstår, **uten test** |  |
| KO-15 | Er påberopelsen trukket, avvises krav, varsler og forespørsel fra løsningen. | gjenstår, **uten test** |  |
| KO-20 | Trekk, svar og godtakelse krever at totalentreprenøren har sendt påberopelsen eller kravet det gjelder. | gjenstår, **uten test** |  |
| KO-21 | Et trukket krav kan ikke trekkes, besvares eller godtas. | gjenstår, **uten test** |  |
| KO-22 | Når påberopelsen er trukket eller avslaget på forholdet er godtatt, er kravene om vederlag og frist falt bort, og de kan ikke trekkes, besvares eller godtas. | gjenstår, **uten test** |  |
| KO-23 | Er bare vederlagskravet eller fristkravet trukket, kan totalentreprenøren sende et nytt krav i saken. | gjenstår, **uten test** |  |
| KO-24 | Totalentreprenøren kan trekke et krav som står, også når byggherren har svart, svaret er godtatt eller en forseringssak viser til avslaget. | gjenstår, **uten test** |  |
| KO-34 | Varselet etter punkt 32.2 kan ikke sendes som et eget varsel fra løsningen. Der er påberopelsen varselet. | gjenstår, **uten test** |  |
| KO-39 | Ett brev kan ikke ha to varsler etter den samme bestemmelsen, unntatt etter punkt 34.3.3 og 34.4. | gjenstår, **uten test** |  |
| KO-43 | Forespørselen etter punkt 33.6.2 oppgir ikke hvilket varsel den gjelder, og krever bare at påberopelsen er sendt. | gjenstår, **uten test** |  |
| KO-44 | Begrunnelsen for at dagene ikke kan beregnes, må ha en tekst. | gjenstår, **uten test** |  |
| KO-45 | Har byggherren svart på det siste kravet, avvises et nytt førstegangssvar. Byggherren sender et nytt svar som erstatter det forrige. | gjenstår, **uten test** |  |
| KO-46 | Byggherren kan bare sende et svar som erstatter et annet, når det siste kravet er besvart. | gjenstår, **uten test** |  |
| KO-47 | Svaret fra løsningen må gjelde det siste kravet i sporet. Er det kommet et nytt krav mens byggherren skrev, avvises svaret. | gjenstår, **uten test** |  |
| KO-48 | Det nye svaret må erstatte byggherrens siste svar. Er svaret alt erstattet av et annet, avvises det. | gjenstår, **uten test** |  |
| KO-57 | Hvert brev med svar må ha minst ett svar. | gjenstår, **uten test** |  |
| KO-58 | Forholdet, vederlaget og fristen kan besvares i samme brev, hvert med sitt svar. Avvises ett av svarene, sendes ingen av dem. | gjenstår, **uten test** |  |
| KO-62 | Serveren regner ut svaret på nytt. Stemmer ikke tallene byggherren så, med serverens, avvises svaret. | gjenstår, **uten test** |  |
| KO-63 | Et svar som bare gjelder et varsel, har ingen utregning. Sendes det med tall, avvises det. | gjenstår, **uten test** |  |
| KO-66 | Har svaret en vurdering løsningen ikke kan uttrykke, avvises det i stedet for å bli forenklet. | gjenstår, **uten test** |  |
| KO-67 | Kan vurderingene ikke regnes ut, for eksempel fordi beløpet ikke er et tall, avvises svaret med grunnen. | gjenstår, **uten test** |  |
| KO-68 | Forhåndsvisningen av brevet kan vises før parten har skrevet begrunnelsen. Den kreves først når brevet sendes. | gjenstår, **uten test** |  |
| KO-79 | Totalentreprenøren kan bare godta byggherrens siste svar på det siste kravet, og godtar hele svaret, med innsigelsen. | gjenstår, **uten test** |  |
| KO-81 | Godtakelsen har ikke felt for tillegg, forbehold eller en del av svaret. Trekket har heller ikke noe felt for tekst. | gjenstår, **uten test** |  |
| KO-82 | Et svar som alt er godtatt, eller som ga sammenfall uten godtakelse, kan ikke godtas. | gjenstår, **uten test** |  |
| KO-83 | Når et eldre svar ikke kan godtas, sier meldingen at det er en begrensning i løsningen, og ikke at svaret er avslått eller falt bort. | gjenstår, **uten test** |  |
| KO-86 | Løsningen sammenligner dagen et varsel er sendt med datoen i påberopelsen, slik den er etter siste korrigering. | gjenstår, **uten test** |  |
| KO-88 | Mangler påberopelsen datoen, eller kan en av datoene ikke leses, sammenlignes de ikke. | gjenstår, **uten test** |  |
| KO-94 | Datoen i påberopelsen kan korrigeres til samme dag som et varsel om forholdet. | gjenstår, **uten test** |  |
| KO-96 | Varselet etter punkt 32.2 kan ikke være sendt etter påberopelsen, heller ikke når datoen for varselet rettes. Samme dag godtas. | gjenstår, **uten test** |  |
| KO-100 | Kan datoen som gjelder, eller den nye datoen ikke leses, avvises rettingen. | gjenstår, **uten test** |  |
| KO-102 | Totalentreprenøren kan oppgi eller endre når de ble klar over utgiftene etter punkt 34.1.3 i et eget brev, med henvisning til varselet. Løsningen tilbyr det bare for det første varselet. | gjenstår, **uten test** |  |
| KO-103 | En korrigering av datoen i påberopelsen oppgir enten når pålegget ble mottatt eller når totalentreprenøren ble klar over forholdet, aldri begge. | gjenstår, **uten test** |  |
| KO-104 | Totalentreprenøren kan forklare en korrigert eller rettet dato i fritekst. Det er frivillig, og løsningen tolker ikke forklaringen. | gjenstår, **uten test** |  |
| KO-110 | Datoer sammenlignes som kalenderdager i norsk tid. Et lagret klokkeslett teller ikke. | gjenstår, **uten test** |  |
| KO-111 | En oppgitt dato som ikke kan leses, stopper ikke brevet i kontrollen mot brevets dato. | gjenstår, **uten test** |  |
| KO-119 | Et svar på forholdet kan ikke ha en akseptfrist. | gjenstår, **uten test** |  |
| KO-121 | Et svar som godkjenner hele kravet, kan ikke ha en akseptfrist. | gjenstår, **uten test** |  |
| KO-122 | Akseptfristen kan ikke være før datoen for svaret. Samme dag godtas. | gjenstår, **uten test** |  |
| KO-136 | Et dokument kan gjelde forholdet, vederlaget, fristen eller flere av dem. Oppgis ingen, hører det til saken. | gjenstår, **uten test** |  |
| KO-137 | Typen, for eksempel e-post eller møtereferat, og datoen må oppgis når et dokument legges til. | gjenstår, **uten test** |  |
| KO-167 | Et innlegg kan ha vedlegg. | gjenstår, **uten test** |  |
| KO-168 | Har totalentreprenøren sendt et nytt krav, og er det ikke besvart, viser løsningen hvordan de kan få sammenfall om byggherrens siste svar: et nytt krav, et trekk eller et nytt svar fra byggherren. Det gjelder bare vederlag og frist. | gjenstår, **uten test** |  |
| KO-180 | En kommando av ukjent type eller med ukjente felt avvises. Parten kan derfor ikke oppgi hvem de er, en ID eller når brevet er sendt fra løsningen. | gjenstår, **uten test** |  |
| KO-183 | Et nytt krav endrer ikke datoen på et varsel som alt står i saken. Datoen rettes bare for seg. | gjenstår, **uten test** |  |
| KO-02 | Et dokument kan legges til av begge partene uansett hvordan saken står: også når løsningen ikke forstår saken, når saken er avsluttet eller stengt, og før påberopelsen er sendt. | gjenstår |  |
| KO-03 | Et innlegg kan sendes av begge partene når som helst: etter en godtakelse, også av avslaget på forholdet, etter en endringsordre, og når løsningen ikke forstår saken. Det sperrer ingenting og endrer ikke utfallet. | gjenstår |  |
| KO-04 | Handlingene i en KOE-sak kan ikke gjøres i en sak om en endringsordre. I dag gjelder det også dokumenter og innlegg. | gjenstår |  |
| KO-06 | En endringsordre som omfatter saken, stenger den. Da avvises krav, svar, godtakelse, trekk, varsel, forespørselen etter punkt 33.6.2 og begrunnelsen på den. | gjenstår |  |
| KO-07 | Totalentreprenøren kan rette datoer også i en stengt sak: datoen i påberopelsen, datoen for et varsel, og når de ble klar over utgiftene etter punkt 34.1.3. | gjenstår |  |
| KO-08 | Om noe kan sendes, avgjøres av hva partene har krevd, svart og godtatt. Ingen regel leser en samlet status eller det lagrede utfallet i et svar. | gjenstår |  |
| KO-09 | Totalentreprenøren kan sende et nytt krav også når et tidligere svar er godtatt, eller svaret stemmer med kravet. | gjenstår |  |
| KO-10 | Byggherren kan svare på nytt også når totalentreprenøren har godtatt svaret, eller svaret stemmer med kravet. Det gjelder også på forholdet når det forrige svaret var en endringsordre på papir. | gjenstår |  |
| KO-16 | Har totalentreprenøren trukket påberopelsen eller godtatt avslaget på forholdet, er saken avsluttet og avviser nye krav, svar, varsler, forespørsler, påberopelser og trekk. Dokumenter, innlegg og rettinger tas imot. | gjenstår |  |
| KO-25 | Hvert varsel i et brev prøves for seg, etter vilkårene for varselet det er. Kan ett av dem ikke sendes, sendes ingenting. | gjenstår |  |
| KO-27 | Et varsel etter én bestemmelse hindrer ikke et varsel etter en annen. Varselet etter punkt 34.1.3 hindrer for eksempel ikke varselet etter punkt 34.1.2. | gjenstår |  |
| KO-28 | Totalentreprenøren kan sende et nytt varsel etter punkt 34.1.2 også etter vederlagskravet i en åpen sak. Det endrer ikke hvilke varsler det sendte kravet bygger på. | gjenstår |  |
| KO-29 | Totalentreprenøren kan sende et nytt varsel etter punkt 33.4 også etter fristkravet i en åpen sak. Det endrer ikke hvilke varsler det sendte kravet bygger på. | gjenstår |  |
| KO-30 | Varselet etter punkt 34.1.3 kan sendes også etter at vederlagskravet er sendt. | gjenstår |  |
| KO-33 | Saken kan ha flere varsler etter punkt 34.3.3 og 34.4, både før og etter at vederlagskravet er sendt. | gjenstår |  |
| KO-36 | Et varsel etter punkt 34.3.3 eller 34.4 fra løsningen må beskrive arbeidet det gjelder. Bare mellomrom er ikke nok. | gjenstår |  |
| KO-38 | Bare varselet etter punkt 34.1.3 kan oppgi når totalentreprenøren ble klar over utgiftene. | gjenstår |  |
| KO-42 | Når totalentreprenøren svarer på en eller flere forespørsler etter punkt 33.6.2 med begrunnelse eller fristkrav, må hendelse, punkt og dato stemme for hver valgt forespørsel. | gjenstår |  |
| KO-49 | Et svar som erstatter et annet, må gjelde den samme versjonen av kravet. Et nytt krav får et nytt førstegangssvar. | gjenstår |  |
| KO-50 | Et nytt svar kan være dårligere for totalentreprenøren enn det forrige, og kan ta tilbake en godkjent fast sum. Løsningen avgjør ikke om endringen binder. | gjenstår |  |
| KO-56 | Byggherren kan svare på vederlag og frist mens forholdet er ubesvart, uten å vise til et svar utenfor løsningen. Brevet tar da forbeholdet om forholdet. | gjenstår |  |
| KO-59 | Et brev kan ikke ha to svar på det samme kravet, eller et svar på kravet og et eget svar på et varsel i samme spor. | gjenstår |  |
| KO-60 | Et brev kan ikke ha to svar på det samme varselet. | gjenstår |  |
| KO-61 | Et brev kan ha flere svar i samme spor når hvert av dem gjelder sitt eget varsel. | gjenstår |  |
| KO-64 | Et svar som er regnet ut etter en annen versjon av reglene enn serveren har, avvises, både når versjonen er høyere og lavere. | gjenstår |  |
| KO-65 | En godtakelse som er forhåndsvist etter en annen versjon av reglene enn serveren har, avvises, både når versjonen er høyere og lavere. Totalentreprenøren må laste inn saken på nytt. | gjenstår |  |
| KO-69 | Påberopelsen må beskrive pålegget når punkt 32.2 gjelder, og fristkravet må begrunne dagene. Bare mellomrom er ikke nok, og løsningen vurderer ikke om teksten er god nok. | gjenstår |  |
| KO-70 | Påberopelsen av forholdet kan ikke ha et forbehold. Det kan bare krav om vederlag og frist. | gjenstår |  |
| KO-71 | Byggherren kan svare på et varsel som står alene, også varselet etter punkt 33.4. | gjenstår |  |
| KO-72 | Et nytt svar på et varsel erstatter det forrige svaret på det samme varselet, og bare det. | gjenstår |  |
| KO-75 | Et eget svar uten innsigelse krever en tidligere innsigelse i et brev i saken etter samme bestemmelse. Unntaket for justering av enhetsprisene står i KO-77. | gjenstår |  |
| KO-76 | Byggherren kan svare bare på et fritt varsel for å si at de ikke har noen innsigelse når de har hatt en etter samme bestemmelse i saken, også om det siste svaret var uten innsigelse (DO-31). | gjenstår |  |
| KO-77 | Et varsel etter punkt 34.3.3 kan alltid besvares for seg, også uten en innsigelse, når svaret tar stilling til justeringen. | gjenstår |  |
| KO-78 | Når byggherren svarer på flere varsler i ett brev, må hvert svar for seg si noe om varselet. | gjenstår |  |
| KO-80 | Byggherrens siste avslag på forholdet kan godtas også etter en ny versjon av påberopelsen. | gjenstår |  |
| KO-101 | Totalentreprenøren kan bare rette datoen for et varsel eller krav de har sendt utenfor løsningen og lagt til. Løsningen tilbyr rettingen for hvert av dem. | gjenstår |  |
| KO-105 | Datoen et dokument ble sendt, kan ikke være etter dagen det legges til. Samme dag godtas. | gjenstår |  |
| KO-106 | Ingen dato en part oppgir i et brev, kan være etter datoen brevet sendes. | gjenstår |  |
| KO-107 | En dato som er den samme som brevets dato, godtas. | gjenstår |  |
| KO-108 | Dagen totalentreprenøren ble klar over utgiftene etter punkt 34.1.3, kan ikke være senere enn brevet som oppgir den. Andre datoer i saken sperrer ikke. | gjenstår |  |
| KO-112 | En dato må finnes i kalenderen. Det gjelder datoen noe ble sendt, dagen de ble klar over utgiftene, og datoen i en korrigering eller retting. | gjenstår |  |
| KO-120 | Et svar som ikke godkjenner noe beløp eller noen dager, verken når innsigelsen fører fram eller ikke, kan ikke ha en akseptfrist. | gjenstår |  |
| KO-123 | Akseptfristen kan ikke være på en lørdag, helligdag eller høytidsdag, og den må finnes i kalenderen. | gjenstår |  |
| KO-124 | En retting av et dokument må gjelde et dokument som er lagt til i saken. | gjenstår |  |
| KO-125 | Bare siden som la dokumentet til, kan rette det. Det gjelder også når det er motparten som skrev det. | gjenstår |  |
| KO-126 | Et dokument som er rettet, kan ikke rettes igjen. Parten retter den siste utgaven. | gjenstår |  |
| KO-127 | Er dokumentet rettet bort fordi det ligger i feil sak, sier meldingen at det må legges til på nytt hvis det hører til saken likevel. | gjenstår |  |
| KO-128 | Siden som la til et dokument i feil sak, kan ta det bort fra saken uten å legge til et nytt. | gjenstår |  |
| KO-130 | Når en part sier at dokumentet er det samme som motparten la til, må henvisningen gjelde et dokument i saken. | gjenstår |  |
| KO-131 | En part kan ikke oppgi at dokumentet er det samme som et de selv har lagt til. Det er en retting. | gjenstår |  |
| KO-132 | Er motpartens dokument rettet, må henvisningen gjelde den siste utgaven. | gjenstår |  |
| KO-133 | To dokumenter kan bare være det samme når de har samme avsender. | gjenstår |  |
| KO-135 | Parten kan legge til et dokument fra seg selv eller motparten. Oppgis ingen avsender, er det parten selv. | gjenstår |  |
| KO-139 | Korrespondanse som legges til, må ha en kort beskrivelse. Bare mellomrom er ikke nok. | gjenstår |  |
| KO-140 | For et brev som legges til, må parten oppgi sendemåten. | gjenstår |  |
| KO-141 | Bare et brev kan ha en sendemåte. For andre typer korrespondanse avvises feltet. | gjenstår |  |
| KO-142 | Det samme vedlegget kan ikke legges ved to ganger i samme brev eller dokument. | gjenstår |  |
| KO-143 | Alle vedleggene brevet viser til, må finnes blant filene som er lastet opp, også de som ligger ved påberopelsen eller kravet. | gjenstår |  |
| KO-150 | Korrespondanse motparten har sendt, legges til som dokument uten egen virkning. Et dokumentpunkt fra byggherren kan ikke være totalentreprenørens varsel. | gjenstår |  |
| KO-162 | Et innlegg må vise til ett brev eller dokument i saken. Det kan ikke vise bare til et krav, svar eller varsel i brevet. | gjenstår |  |
| KO-163 | Et innlegg kan ikke vise til en utgave av et dokument som er rettet, eller til et dokument som er tatt bort fordi det hørte til en annen sak. | gjenstår |  |
| KO-164 | Et innlegg må ha en tittel. Bare mellomrom er ikke nok. | gjenstår |  |
| KO-165 | Tittelen på innlegget må stå på én linje. | gjenstår |  |
| KO-166 | Et innlegg må ha en tekst. Bare mellomrom er ikke nok. | gjenstår |  |
| KO-169 | Løsningen fyller ut et nytt krav med beløpene eller dagene byggherren godkjente. Poster på 0 tas ikke med, og stemmer det gjeldende kravet alt med svaret, foreslås ingenting. Kravpostene, og posten i endringsordren hver av dem gjelder, hentes fra kravet svaret gjaldt, også når det siste kravet viser til en annen post. | gjenstår |  |
| KO-170 | Har byggherren en innsigelse, foreslås ikke det de godkjente hvis innsigelsen ikke fører fram. Byggherren må svare på nytt først. | gjenstår |  |
| KO-172 | Er alt avslått, også hvis innsigelsen ikke fører fram, foreslår løsningen å trekke kravet. Er noe godkjent i et senere ledd, gjør den ikke det. | gjenstår |  |
| KO-174 | Har svaret en tekst under «Forbehold», må byggherren svare på nytt. Løsningen tolker ikke teksten. | gjenstår |  |
| KO-175 | Bare forbeholdet i svaret på det samme sporet teller, ikke et forbehold i et annet svar i brevet. | gjenstår |  |
| KO-176 | Mener byggherren at en post eller en frist i en endringsordre skal bli 0, må byggherren svare på nytt. Et trekk ville latt posten stå. | gjenstår |  |
| KO-177 | Et foreslått krav som er lavere enn posten eller dagene i endringsordren, stoppes ikke av kravet om bekreftelse. Totalentreprenøren bekrefter når de sender. | gjenstår |  |
| KO-178 | Har byggherren ikke godkjent et tall for alle postene, må byggherren svare på nytt. | gjenstår |  |
| KO-179 | Ville kravet eller trekket løsningen foreslår, blitt avvist, må byggherren svare på nytt i stedet. | gjenstår |  |
| KO-181 | En handling som gjelder et krav, svar eller varsel, vises ved sporet det hører til, og et varsel vises med bestemmelsen. | gjenstår |  |
| KO-184 | Totalentreprenøren trenger ikke begrunne vederlagskravet, men kan gjøre det. Det samme gjelder en påberopelse der varsel etter punkt 32.2 ikke trengs. | gjenstår |  |
| KO-185 | Byggherren trenger ikke begrunne svaret på vederlaget eller fristen, heller ikke når det er et avslag eller bare gjelder hvis avslaget på forholdet ikke fører fram. | gjenstår |  |
| KO-187 | Et bytte må gjelde et varsel påberopelsen eller de valgte kravpostene bygger på. Byttet kan ikke gjenta samme varsel. Et varsel for påberopelsen kan ikke angi en egen kravpost. | gjenstår |  |
| KO-87 | Er varselet sendt samme dag som datoen i påberopelsen, er det ikke for tidlig. | bygget | src/lib/components/varden/__tests__/varselvalget.test.ts: ber om kontroll når varselet er eldre enn pålegget, og stopper ikke brevet |
| KO-99 | En retting må oppgi en annen dato enn den som gjelder. | bygget | kjerne/tester/varselendringen.test.ts: måler en ny retting mot den sist oppgitte datoen, så den kan rettes tilbake til den første (MM-U63)<br>kjerne/tester/varselendringen.test.ts: avviser den samme datoen, og en etter påberopelsen<br>kjerne/tester/varselendringen.test.ts: gjelder bare en dato totalentreprenøren har oppgitt for et dokument<br>kjerne/tester/varselgrunnlag322.test.ts: gjenlesing avviser retting til samme dato eller etter påberopelsen<br>kjerne/tester/varselbyttev6.test.ts: bytter og retter varselet uten å endre det sendte svaret (VS-U146 punkt 11 og 17) |
| KO-117 | Totalentreprenøren kan bruke korrespondanse motparten har lagt til, som varselet etter punkt 33.4. | bygget | kjerne/tester/fristdokument-a3.test.ts: binder filen én gang, fryser begge ID-ene og retter bare det valgte punktet<br>kjerne/tester/fristdokument-a3.test.ts: avviser ukjent punkt, annet reelt dokument og BH-punkt ved innsending og gjenlesing |
| KO-138 | Korrespondansen må ligge ved når den legges til. | bygget | kjerne/tester/dokumentet.test.ts: kommandoen avviser dokumentet uten fil og godtar det samme med fil<br>kjerne/tester/dokumentet.test.ts: leseren forstår ikke saken når dokumentet mangler filen, og forstår den med fil |
| KO-11 | Etter at totalentreprenøren har godtatt avslaget på forholdet, kan byggherren svare på nytt på forholdet, og et svar som godkjenner det eller frafaller pålegget, åpner saken. | faller | VS-U146 punkt 20 og OV-U151: Byggherren kan ikke svare på nytt i en avsluttet sak. Verken feilkode eller feilinnføring. Virkningen regnes ut i forholdet (FO-35 og FO-36). |
| KO-186 | Er aksepten av avslaget lagt til i ettertid, og står et krav eller et varsel sendt etter den, er saken åpen for kravet, men forholdet kan ikke påberopes eller besvares på nytt. | faller | OV-U150 punkt 1: En aksept utenfor løsningen er dokumentasjon og endrer ikke utfallet, så et krav kan ikke stå etter den. |
| KO-17 | Etter et trekk eller et godtatt avslag kan totalentreprenøren påberope forholdet på nytt i den samme saken. Bare en ny påberopelse åpner for krav, ikke et nytt varsel etter punkt 32.2 alene. | faller | VS-U146 punkt 20 og OV-U151: Forholdet tas opp igjen i en ny sak. Se FO-38. |
| KO-18 | Etter godtakelsen av avslaget kan ett nytt varsel etter punkt 32.2 legges til, selv om saken har et fra før, men ikke to. | faller | VS-U146 punkt 20, OV-U151 og OV-U150 punkt 1: Et varsel åpner ikke en avsluttet sak, og et varsel utenfor løsningen er et dokument. |
| KO-19 | Et krav eller varsel sendt utenfor løsningen kan legges til etter at påberopelsen er trukket, når det ble sendt senest samme dag som trekket. Er det sendt senere, avvises det. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). Verken feilkode eller feilinnføring. |
| KO-32 | Et varsel etter punkt 33.4, 34.1.2 eller 34.1.3 sendt utenfor løsningen kan legges til med virkning også når kravet om frist eller vederlag er sendt, så lenge saken ikke har et eget varsel etter bestemmelsen. At kravet selv regnes som varselet, hindrer det ikke. | faller | OV-U150 punkt 1: Det legges til som et dokument. Totalentreprenøren viser til det i et krav eller et kort brev. |
| KO-35 | Et varsel etter punkt 32.2 sendt utenfor løsningen kan legges til med virkning etter at påberopelsen er sendt. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). Påberopelsen viser til dokumentet. Se FO-06. Verken feilkode eller feilinnføring. |
| KO-37 | Et varsel etter en annen bestemmelse enn 34.3.3 og 34.4 kan ikke ha en beskrivelse av hva det gjelder. | faller | VS-U146 punkt 8: Hvert varsel fra løsningen sier hva det gjelder. Har bare UGYLDIG_FORM, og ingen feilinnføring. |
| KO-51 | Et svar sendt utenfor løsningen kan legges til på et eldre krav, når kravet gjaldt den dagen svaret ble sendt. Dagen et krav ble erstattet, kan både det gamle og det nye besvares. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). Brevet svarer på det siste kravet, og sier hvilket eldre krav dokumentet svarte på (punkt 3). |
| KO-52 | Et svar lagt til regnes mot påberopelsen slik den sto dagen svaret ble sendt. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). |
| KO-53 | Et svar på vederlag eller frist som er lagt til, avvises når påberopelsen ikke var sendt den dagen. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). At påberopelsen må være sendt før et krav kan besvares, følger av radene om kravene. |
| KO-54 | Et førstegangssvar kan legges til når det ble sendt før byggherrens gjeldende svar, og står da utenfor rekken. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). Se DO-02. |
| KO-55 | Har et eldre krav alt et svar, kan et svar på det bare legges til når det ble sendt en tidligere dag. Samme dag avvises. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). Brev ordnes etter rekkefølgen de er sendt i. |
| KO-84 | En godtakelse sendt utenfor løsningen kan legges til for et eldre svar, når svaret gjaldt den dagen godtakelsen ble sendt. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). |
| KO-85 | Et varsel avvises når det er oppgitt sendt før datoen i påberopelsen, både når det legges til og når datoen rettes. | faller | VS-U146 punkt 17: Varselet avvises ikke, men skjemaet ber totalentreprenøren kontrollere datoene. Sammenligningen brukes til den beskjeden (DO-12 og DO-60). |
| KO-89 | Datokontrollen gjelder varslene etter punkt 32.2, 33.4, 34.1.2 og 34.1.3. Varslene etter punkt 34.3.3 og 34.4 er med når saken krever varsel etter punkt 34.1.2, også når de ikke er det første varselet. | faller | VS-U146 punkt 8 og 17: Et varsel etter én bestemmelse regnes ikke som varsel etter en annen, og beskjeden gjelder et varsel uten å skille mellom bestemmelsene. |
| KO-90 | Et fristkrav avvises når varselet etter punkt 33.4 det oppgir, er sendt før datoen i påberopelsen. | faller | VS-U146 punkt 17: Skjemaet ber om kontroll i stedet. |
| KO-91 | Et krav om vederlag eller frist som legges til, avvises når det er oppgitt sendt før datoen i påberopelsen. | faller | OV-U150 punkt 1 og VS-U146 punkt 17: Kravet er et dokument, og datoen avvises ikke. |
| KO-92 | Datoen i påberopelsen kan ikke korrigeres til en dag etter et varsel om forholdet. Det tidligste varselet eller kravet etter hver bestemmelse teller. | faller | VS-U146 punkt 17 og endringen av MM-U59 punkt 10 og 24: Datoen tas imot, og skjemaet ber om kontroll. |
| KO-93 | I kontrollen av korrigeringen regnes påberopelsen selv som varsel etter punkt 32.2 bare når bestemmelsen gjelder forholdet. | faller | Kontrollen av korrigeringen faller med VS-U146 punkt 17. At bestemmelsen bare gjelder noen forhold, står i V1. |
| KO-95 | Datoen i påberopelsen kan ikke korrigeres til en dag etter et krav om vederlag eller frist, også når kravet ikke er et varsel. | faller | VS-U122 er samlet i OV-U150 og videreføres ikke der eller i M1–M5. VS-U146 punkt 17 sier det samme for varselet. |
| KO-97 | Datoen for en påberopelse som er lagt til, kan ikke rettes til en dag før varselet etter punkt 32.2. Unntaket er en eldre påberopelse, som da selv blir det første varselet. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). Datoen for et dokument rettes uten denne kontrollen. Et dokument som brukes som varsel, følger raden om at varselet ikke er senere enn kravet. |
| KO-98 | Datoen for et krav som er lagt til, kan ikke rettes til en dag før datoen i påberopelsen. | faller | VS-U146, endringen av MM-U63: En rettet dato avvises ikke fordi den er før datoen i påberopelsen, og et krav i et dokument har ingen virkning. |
| KO-109 | For et varsel eller krav som legges til, sammenlignes dagen de ble klar over utgiftene, med dagen brevet ble sendt, ikke dagen det legges til. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). Dagen oppgis i brevet som viser til varselet, og kan ikke være senere enn det brevet (VS-U146 punkt 17). |
| KO-113 | Fristkravet kan oppgi datoen for varselet etter punkt 33.4. Står varselet alt i saken, må datoen være den som gjelder for det, etter eventuelle rettinger. | faller | VS-U146 punkt 9–11: Kravet viser til varselet og oppgir ikke datoen på nytt. At et nytt krav ikke endrer datoen, står i KO-183. |
| KO-114 | Står varselet etter punkt 33.4 alt i saken, kan fristkravet ikke oppgi typen, sendemåten, beskrivelsen eller henvisningen for det på nytt. | faller | VS-U146 punkt 9 og 10: Kravet viser til varselet i stedet for å legge det til. Se DO-06. |
| KO-115 | Er varselet etter punkt 33.4 sendt fra løsningen, eller står det uten dato, kan fristkravet ikke oppgi en dato for det. | faller | VS-U146 punkt 10: Et brev brukes med datoen det ble sendt. Kravet viser bare til det. |
| KO-116 | Kan datoen for det lagrede varselet ikke leses, avvises fristkravet som oppgir en dato for det. | faller | VS-U146 punkt 9 og 10. Sammenligningen finnes ikke lenger, og den gjaldt bare gamle lagrede datoer. |
| KO-118 | Bare fristkravet kan oppgi et varsel etter punkt 33.4, og bare vederlagskravet kan oppgi varsler etter punkt 34.1.2 og 34.1.3, som skal legges til før kravet. | faller | VS-U146 punkt 9 og 10: Kravposten viser til varselet, også et etter en annen bestemmelse. Har bare UGYLDIG_FORM, og ingen feilinnføring. |
| KO-129 | Et krav, svar, varsel eller en godtakelse som legges til, kan rette et dokument fra samme side, så dokumentet får virkning. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). Vil parten at det skal få virkning, sender de et brev som viser til dokumentet (punkt 3). |
| KO-134 | Et dokument kan oppgi hvilket skjema parten avbrøt, men ikke når det er motparten som sendte det. | faller | OV-U150 punkt 1 og 3: Et dokument har ikke noe skjema for kravet eller svaret. Feltet faller (FM-08). |
| KO-144 | Vedleggene til varselet i fristkravet må også finnes blant filene som er lastet opp. | faller | VS-U146 punkt 10: Kravet viser til et dokument som alt ligger i saken. Vedleggene til dokumentet følger raden om vedleggene. |
| KO-145 | Dokumentet med et varsel som oppgis i kravet, kan ikke også legges ved kravet som et vanlig vedlegg. | faller | VS-U146 punkt 8 og 10, og at punkt 25 i VS-U96 faller uttrykkelig: Kravet viser til dokumentet, og det legges ved brevet. Se DO-16. |
| KO-146 | Et krav, et svar, en godtakelse eller et varsel sendt utenfor løsningen kan legges til, og virker fra dagen parten oppgir. Saken leses slik den var den dagen. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet. Se DO-01, DO-03 og DO-05. |
| KO-147 | Et krav som legges til, har ingen tekst fra løsningen, ingen utdypning, ikke noe forbehold og ingen varsler gitt før. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). |
| KO-148 | Et svar eller en godtakelse som legges til, har ingen tekst fra løsningen, ingen begrunnelse og ingen henvisning til et svar utenfor løsningen. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). Svaret sendes som brev med hele skjemaet fylt ut (KA-U46 punkt 6 faller). |
| KO-149 | Et krav, et svar eller en godtakelse fra løsningen kan ikke ha typen, sendemåten, beskrivelsen eller en henvisning til et dokument det retter eller er det samme som. Bare kravet kan ha vedlegg. | faller | OV-U150 punkt 3: Brevet viser til dokumentet det bygger på, og dokumentet legges ved. Opplysningene om det står på dokumentet. |
| KO-151 | For korrespondanse parten selv har sendt, tilbyr løsningen bare kategoriene den tar imot for den dagen: krav, svar, nytt svar, godtakelse, varsel og dokument. | faller | OV-U150 punkt 1: Alt legges til som et dokument. Se DO-05. |
| KO-152 | Et varsel etter punkt 32.2 tilbys ikke når det er sendt etter påberopelsen. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). At varselet ikke kan være senere enn påberopelsen, står i egen rad. |
| KO-153 | Et krav om vederlag eller frist tilbys ikke for en dag før datoen i påberopelsen. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). |
| KO-154 | En godtakelse tilbys bare når det fantes et svar som kunne godtas den dagen, og ikke for et svar som alt er godtatt eller ga sammenfall. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). |
| KO-155 | Et svar tilbys bare for en dag da et krav i sporet var gjeldende, og for vederlag og frist også påberopelsen. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). |
| KO-156 | Byggherren kan legge til en endringsordre på papir som svaret på forholdet, når svaret godkjenner forholdet uten innsigelse og punkt 32.2 gjelder. Det går heller ikke når svaret leses med en innsigelse fra et tidligere svar. | faller | OV-U150 punkt 7: En endringsordre på papir er ikke svaret på forholdet. Den legges inn i skjemaet for ny endringsordre. |
| KO-157 | Endringsordren kan ikke legges til som svar på en påberopelse som bare står som et dokument. | faller | OV-U150 punkt 7: Endringsordren er ikke lenger et svar på påberopelsen. |
| KO-158 | Bare et svar på forholdet som legges til med datoen, kan oppgis å være byggherrens endringsordre. | faller | OV-U150 punkt 7. |
| KO-171 | Er svaret lest med en innsigelse fra et tidligere svar, regnes den som byggherrens grunn til at de må svare på nytt. | faller | VS-U146 punkt 12: Bare innsigelser i det nye svaret har virkning (DO-10). |
| KO-173 | Trekket foreslås også når svaret er 0 bare fordi det leses med innsigelsen fra svaret før. Det gjelder også når et lag foran ikke har noe tall, så lenge ingen lag har et tall over 0, og det siste er 0. | faller | VS-U146 punkt 12: Et svar leses ikke lenger med en innsigelse fra et tidligere svar. |
| KO-182 | Et svar som er lagt til utenfor rekken, vises også ved sporet sitt. | faller | OV-U150 punkt 1: Det finnes ikke svar utenfor rekken. Se DO-02. |
| KO-26 | Saken har høyst ett varsel etter hver av bestemmelsene 32.2, 33.4, 34.1.2 og 34.1.3. Et nytt varsel etter den samme bestemmelsen avvises, og det første kan ikke flyttes. | faller | VS-U146 punkt 8, 9 og 11, V2, V6 og endringen av SK-12: Totalentreprenøren kan sende flere varsler etter samme bestemmelse (VS-U163 punkt 1). Se DO-13. Sperren etter at kravet er sendt, står i egne rader. |
| KO-31 | Har et vederlagskrav alt varslet etter punkt 34.1.3, avvises et nytt slikt varsel fra løsningen. | faller | VS-U146 punkt 9 og V6, og endringen av OV-U135: Nye utgifter kan varsles for seg. |
| KO-40 | Varslene i ett brev fra løsningen må gjelde enten vederlaget eller fristen. Varselet om fristforlengelse sendes i et eget brev. | faller | VS-U123, VS-U127 og M5 i VS-U146: Varsler og krav om begge deler kan stå i samme brev. |
| KO-41 | Ett brev sendt utenfor løsningen kan legges til én gang med flere varsler, også varselet etter punkt 32.2, og datoen gjelder alle. | faller | Et dokument endrer ikke utfallet, så ingen registrering med virkning trenger regelen (OV-U150 punkt 1). At ett dokument kan være varsel etter flere bestemmelser, følger nå av VS-U146 punkt 8. |
| KO-73 | Er kravet selv varselet, kan byggherren svare bare på varselet i det gjeldende kravet, uten å svare på kravet. | faller | VS-U146 punkt 16: Kravet bygger på varselet, så byggherren svarer på begge i svaret på kravet. Se VS-U163 punkt 2, VS-U164 og FM-43. |
| KO-74 | Et svar bare på varselet i et krav kan ikke stå sammen med et annet svar i samme spor. | faller | VS-U146 punkt 16 og FM-43. Kommandofeltet er fjernet. Flere frie varsler i samme spor kan fortsatt besvares i ett brev. |
| KO-159 | Henvisningen til et tidligere svar på forholdet hadde egne felt i første svar og revisjon på vederlag og frist. | faller | Begge kommandoene avviser feltet som ukjent. Fritekst under «Forbehold» gir ikke noe svar på forholdet. |
| KO-160 | Henvisningen til svaret utenfor løsningen krevde en identifikasjon og en dato senest dagen brevet ble sendt. | faller | Kontrollen faller med feltene i KO-159. Datoen og identifikasjonen leses fortsatt i eldre brev (LF-72). |
| KO-161 | Henvisningen kunne gjelde korrespondanse fra byggherren som var lagt til i saken og ikke rettet. | faller | Valget faller med feltene i KO-159. Et innlegg kan fortsatt vise til et dokument (KO-162). |

<a id="sk"></a>

### Skrivingen og kontrollen av den lagrede saken (SK)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| SK-11 | Kontrollene går i fast rekkefølge: formen, vilkårene og vurderingene, sporets egne sperrer, bestridelsen, vedleggene, akseptfristen, brevteksten og tegnene, og til sist det avsenderen har sett. Den første feilen avgjør meldingen, og ingenting lagres. | gjenstår, **uten test** |  |
| SK-34 | Et standpunkt uten virkning, som en innsigelse etter en bestemmelse som ikke gjelder saken, lagres for seg som løsningens vurdering og ikke som noe byggherren har sagt. Det åpner ikke et nytt lag i svaret. | gjenstår, **uten test** |  |
| SK-35 | Et dokument lagres med datoen, typen, beskrivelsen, sporene det hører til og vedlegget, slik parten oppga dem. | gjenstår, **uten test** |  |
| SK-47 | Kan brevet ikke uttrykke det parten har valgt, avvises det med koden til regelen som hindrer det. | gjenstår, **uten test** |  |
| SK-73 | ID-er som lages på nytt når brevet sendes, regnes ikke som en endring. Det gjelder også ID-ene til et varsel som skrives i samme handling som kravet. | gjenstår, **uten test** |  |
| SK-74 | Et dokument kan ikke ha brevtekst fra løsningen. | gjenstår, **uten test** |  |
| SK-77 | ID-en til et vedlegg er den samme med store og små bokstaver. | gjenstår, **uten test** |  |
| SK-79 | Skriver kravskjemaet noe før kravet, prøves hele handlingen først. Avvises kravet, lagres ingenting. | gjenstår, **uten test** |  |
| SK-80 | Skriver én handling flere rader, prøves og skrives hver rad mot journalen med radene før den, og med sitt eget tidspunkt. | gjenstår, **uten test** |  |
| SK-105 | Viser en rad til en annen sak på en måte løsningen ikke kjenner virkningen av, er saken ikke forstått. | gjenstår, **uten test** |  |
| SK-108 | En endringsordre med poster og avslag kan bare stå i en EO-sak. Står den i en KOE-sak, er saken ikke forstått. | gjenstår, **uten test** |  |
| SK-123 | Står den samme ID-en to ganger i saken, er saken ikke forstått. | gjenstår, **uten test** |  |
| SK-125 | Kravversjonene i et spor er én rekke, der hver erstatter den forrige og den første ikke erstatter noe. Ellers er saken ikke forstått. | gjenstår, **uten test** |  |
| SK-128 | Et nytt svar må erstatte et svar på det samme kravet eller varselet som står før det. | gjenstår, **uten test** |  |
| SK-133 | Et svar bare på et varsel gjør ikke kravet besvart. | gjenstår, **uten test** |  |
| SK-153 | Viser et svar til en påberopelse som var falt bort da svaret ble sendt, er saken ikke forstått. | gjenstår, **uten test** |  |
| SK-155 | Trekket må gjelde kravet som var gjeldende i sporet da det ble sendt. Ellers er saken ikke forstått. | gjenstår, **uten test** |  |
| SK-165 | Et utsagn i et dokument som verken er et krav, et svar, et varsel eller en godtakelse, som et trekk, har ingen virkning. | gjenstår, **uten test** |  |
| SK-182 | Et brev kan ikke erstatte eller godta noe i et dokument som ikke har virkning. | gjenstår, **uten test** |  |
| SK-187 | Dokumenter med de samme filene er det samme dokumentet, også når filen er lastet opp på nytt. Har de bare én fil felles, er de to dokumenter. | gjenstår, **uten test** |  |
| SK-01 | Én kommando blir ett brev og én rad i journalen, også når brevet har flere svar. Hvert svar gjelder én kravversjon. | gjenstår |  |
| SK-02 | Serveren stempler hvem som sendte brevet, siden, teamet, tidspunktet og ID-en til hvert krav, svar og utsagn. Avsenderen oppgir ingen av dem. | gjenstår |  |
| SK-03 | Hver ny rad får saksversjonen etter den siste i journalen, og rekkefølgen i journalen er rekkefølgen brevene er sendt i. | gjenstår |  |
| SK-04 | Dagen brevet er sendt, regnes i norsk tid. | gjenstår |  |
| SK-05 | Datoen i brevet er den samme dagen som tidsstempelet i journalen. Brevet er sendt når det er lagret i løsningen. | gjenstår |  |
| SK-06 | Et varsel som sendes fra løsningen, har ingen dato fra avsenderen. Det er sendt dagen løsningen lagrer brevet. | gjenstår |  |
| SK-07 | Et brev med flere varsler har ett utsagn for hvert varsel, med bestemmelsen og arbeidet det gjelder. | gjenstår |  |
| SK-08 | Datoen totalentreprenøren ble klar over utgiftene, lagres med varselet etter punkt 34.1.3 bare når de har oppgitt den. | gjenstår |  |
| SK-09 | Tekst basen ikke kan lagre, avvises før alle andre kontroller og med sin egen melding, både i et brev og i tittelen på en ny sak. | gjenstår |  |
| SK-10 | Et brev med feil form avvises, og meldingen har alle formfeilene samlet. | gjenstår |  |
| SK-12 | Forhåndsvisningen viser brevet slik det ville blitt lagret, med de samme avvisningene. Kravet om begrunnelse og beskrivelse, og kontrollen mot det avsenderen har sett, gjelder først ved sending. | gjenstår |  |
| SK-14 | Kjernen må forstå raden den selv skriver, sammen med journalen. Ellers lagres ingenting. | gjenstår |  |
| SK-15 | I en sak løsningen ikke forstår, godtas bare dokumenter og innlegg, og den nye raden må selv kunne forstås. | gjenstår |  |
| SK-17 | Svaret lagrer uttrykkelig hvilken kravversjon eller hvilket varsel det gjelder. | gjenstår |  |
| SK-18 | Et nytt svar lagrer hvilket svar det erstatter, og erstatter hele det forrige svaret i sporet. | gjenstår |  |
| SK-19 | Et nytt krav i sporet lagrer hvilken kravversjon det erstatter, og erstatter hele den forrige. | gjenstår |  |
| SK-20 | Godtakelsen lagrer hvilket svar den gjelder, og hvilken versjon av reglene totalentreprenøren fikk se. Den gjelder hele svaret. | gjenstår |  |
| SK-21 | Trekket gjelder det gjeldende kravet i sporet når det sendes, og lagrer hvilken kravversjon det er. | gjenstår |  |
| SK-22 | Svaret på vederlaget eller fristen lagrer hvilken versjon av påberopelsen det er regnet mot. | gjenstår |  |
| SK-26 | Et krav om dager som sendes mens byggherrens forespørsel etter punkt 33.6.2 er ubesvart, lagres som svaret på den. | gjenstår |  |
| SK-27 | Løsningen lagrer standpunktene og tallene slik kontrollen regnet dem ut, og ikke tallene fra skjemaet. Svaret på forholdet har ingen tall. | gjenstår |  |
| SK-31 | Er forholdet avslått, eller er innsigelsen etter punkt 32.2 gjort, står det foran svaret på vederlaget og fristen. Svaret på forholdet i det samme brevet brukes først. Ellers brukes byggherrens gjeldende svar på den påberopelsen svaret regnes mot. | gjenstår |  |
| SK-33 | Brevet lagrer hvilket lag hvert standpunkt står i, og for seg de standpunktene ingen innsigelse rammer. | gjenstår |  |
| SK-42 | Totalentreprenørens forklaring når de retter eller oppgir en dato, står i brevet. | gjenstår |  |
| SK-43 | Brevet som retter en dato, sier hvilken dato som gjaldt før, etter den siste rettingen. | gjenstår |  |
| SK-45 | Byggherrens begrunnelse står i brevteksten, ved det punktet i svaret den gjelder. | gjenstår |  |
| SK-46 | En begrunnelse for et punkt brevet ikke har, avvises. | gjenstår |  |
| SK-48 | Forbeholdet totalentreprenøren skriver i kravet, står i brevteksten. | gjenstår |  |
| SK-49 | Svarer byggherren på vederlaget eller fristen mens forholdet er ubesvart, har brevet et fast forbehold. Det står ikke når forholdet er avklart fordi byggherren har frafalt pålegget. | gjenstår |  |
| SK-50 | Et svar bare på et varsel sier ikke at beløpene er uten merverdiavgift. Det gjør bare en blankett med beløp, et krav om vederlag eller et svar på et slikt krav. | gjenstår |  |
| SK-51 | Et brev får nummeret etter det høyeste nummeret et brev i saken har. | gjenstår |  |
| SK-52 | Merkingen er kontraktens forkortelse, sakens kode og brevets nummer. Den fryses når brevet sendes, så den står selv om forkortelsen endres. | gjenstår |  |
| SK-53 | Har kontrakten ingen forkortelse, får brevet verken merking eller Deres ref. | gjenstår |  |
| SK-54 | Deres ref. er merkingen på motpartens brev som brevet svarer på, godtar eller bestrider. Den fryses slik journalen står når brevet sendes. Et brev som bestrider en endringsordre, har også merkingen på den. | gjenstår |  |
| SK-55 | Brevhodet fryses med brevet: prosjektet, kontrakten, saksnummeret i Websak, avsenderen, mottakeren og kopilisten. Det som mangler, lagres som tomt. | gjenstår |  |
| SK-56 | Et sendt brev beholder brevhodet når prosjektets innstillinger endres senere, også kopilisten. | gjenstår |  |
| SK-57 | Organisasjonsnummeret, organisasjonsformen, adressene, e-posten og telefonen til avsenderen fryses med brevet. Mottakerens lagres ikke. | gjenstår |  |
| SK-58 | Postadressen er en egen opplysning og hentes ikke fra forretningsadressen. | gjenstår |  |
| SK-59 | De faste ordene rundt brevteksten fryses med brevet, også ledetekstene, hilsenen og datoen. Det gjelder også hodet på en blankett. | gjenstår |  |
| SK-61 | Et brev med et tegn PDF-en ikke kan vise, for eksempel en emoji eller et usynlig tegn, sendes ikke. Det gjelder både det parten skriver og den faste teksten. Meldingen nevner tegnet og stedet. Et dokument kontrolleres ikke, for det får ingen PDF. | gjenstår |  |
| SK-62 | Står et slikt tegn i sakens tittel, i filnavnet til et vedlegg eller i kontraktens navn på en blankett, sier meldingen det, og ikke at feilen er i brevteksten. | gjenstår |  |
| SK-63 | Et slikt tegn i sakens tittel stopper bare brev som viser tittelen. | gjenstår |  |
| SK-64 | Akseptfristen kontrolleres mot svaret slik brevet fryser det. Et svar som godkjenner hele kravet, kan ikke ha en. | gjenstår |  |
| SK-66 | Et brev sendes ikke uten teksten avsenderen har sett. | gjenstår |  |
| SK-67 | Brevet sendes bare når tittelen og teksten er lik det avsenderen har sett. Ellers må de kontrollere brevet på nytt. | gjenstår |  |
| SK-68 | Brevet sendes ikke når merkingen eller Deres ref. er endret siden forhåndsvisningen. Har saken fått et annet nummer, må avsenderen se brevet på nytt. | gjenstår |  |
| SK-69 | Brevet sendes ikke når et felt i brevhodet er endret siden forhåndsvisningen, også kopilisten og opplysningene om avsenderen. | gjenstår |  |
| SK-70 | Brevet sendes ikke når de faste ordene rundt brevteksten, ledetekstene eller ordene i hodet på blanketten er endret siden forhåndsvisningen. | gjenstår |  |
| SK-71 | Brevet sendes ikke når oppbygningen, eller stedet partens begrunnelse står, er endret siden forhåndsvisningen, også når ordene er like. Har avsenderen bare fått se teksten uten oppbygningen, sendes heller ikke brevet. | gjenstår |  |
| SK-72 | Datoen i brevet sammenliknes ikke med forhåndsvisningen, for den settes når brevet sendes. | gjenstår |  |
| SK-75 | Et brev kan bare ha vedlegg løsningen finner i saken. Andre avvises. | gjenstår |  |
| SK-76 | Brevet lagrer ID-en, filnavnet og hashen av innholdet i hvert vedlegg, hentet fra det som er lastet opp. | gjenstår |  |
| SK-78 | Dokumentet med varselet legges ved kravet. Et nytt krav bruker den rettede fila, også når varselet etter punkt 34.1.2 følger med uten nytt valg. En senere retting endrer ikke vedleggene i et sendt brev. | gjenstår |  |
| SK-87 | En påberopelse som bestrider en endringsordre, lagrer utsagnene den bestrider, i det samme brevet. Kan de ikke bestrides, avvises brevet. | gjenstår |  |
| SK-88 | Skjemaet for svaret viser hva som mangler, og hva som er ugyldig, etter de samme kontrollene som når svaret sendes. | gjenstår |  |
| SK-89 | Et spørsmål som ikke er besvart, vises som ubesvart og ikke også som ugyldig. | gjenstår |  |
| SK-90 | Et spørsmål som gjelder hele fristkravet, vises som ugyldig én gang, ikke én gang for hver frist. | gjenstår |  |
| SK-91 | Når byggherren svarer på et varsel for seg, spør skjemaet om de har en innsigelse og etter punkt 34.3.3 også om de godtar justeringen av enhetsprisene. | gjenstår |  |
| SK-92 | Byggherren kan ikke svare bare på et varsel når de verken har en innsigelse nå eller har hatt en før. Skjemaet viser det ved spørsmålet om varselet. Unntaket er svaret om justeringen etter punkt 34.3.3. | gjenstår |  |
| SK-94 | Skjemaet viser for hvert standpunkt hvilke innsigelser som må ikke føre fram for at det skal gjelde: de fra forholdet og de som står foran i det samme svaret. | gjenstår |  |
| SK-95 | Et standpunkt uten innsigelse som ikke meddeles i brevet, trenger ingen begrunnelse i utkastet. | gjenstår |  |
| SK-98 | Svarskjemaet gjelder alltid det siste kravet i sporet. | gjenstår |  |
| SK-99 | En sak må ha en tittel med mer enn mellomrom. Mellomrom foran og bak fjernes. | gjenstår |  |
| SK-100 | En ny sak kan ikke ha en tittel med et tegn PDF-en av brevet ikke kan vise. | gjenstår |  |
| SK-101 | Bare totalentreprenøren kan opprette en KOE-sak. Byggherrens endring står i en EO-sak. | gjenstår |  |
| SK-102 | Rammer en handling i én sak en annen sak, skrives en rad om det i den andre saken, med hvem som gjorde det og når. Raden er ikke et brev og ikke noe parten har sagt. | gjenstår |  |
| SK-103 | En KOE-sak som en sendt endringsordre omfatter, leses som stengt etter raden i saken. | gjenstår |  |
| SK-104 | En sak kan bare være med i én endringsordre. Sier journalen at den er med i to, er saken ikke forstått. | gjenstår |  |
| SK-106 | Et krav, svar, trekk eller en godtakelse i et brev etter at saken er med i en endringsordre, gjør saken ikke forstått. | gjenstår |  |
| SK-109 | Et lagret resultat for saken brukes bare når det er regnet ut med de samme versjonene som løsningen og saken har. Ellers regnes saken ut på nytt, også etter at en eldre versjon er tatt i bruk igjen. | gjenstår |  |
| SK-110 | Oversikten viser siste kjente status, merket «Oppdateres» når resultatet er utdatert. | gjenstår |  |
| SK-111 | En sak løsningen ikke forstår, får ikke et nytt lagret resultat. | gjenstår |  |
| SK-112 | Når resultatene regnes ut på nytt etter en utrulling, endres bare de lagrede resultatene. Journalen, brevene og leveringen røres ikke. | gjenstår |  |
| SK-113 | Alle saker der resultatet mangler, har en annen versjon eller er fra før siste hendelse, regnes ut på nytt. En sak uten rader fra kjernen tas ikke med. | gjenstår |  |
| SK-114 | Før en eldre versjon tas i bruk igjen, listes sakene den ikke kan lese. | gjenstår |  |
| SK-115 | Et lagret resultat leses og skrives bare i sitt eget prosjekt. | gjenstår |  |
| SK-116 | Før en ny versjon rulles ut, listes sakene der visningen blir en annen. | gjenstår |  |
| SK-117 | Er det noe i journalen løsningen ikke forstår, er hele saken ikke forstått. Ingenting regnes ut, og grunnen vises. Ingenting hoppes over. | gjenstår |  |
| SK-118 | Hvert brev kontrolleres mot saken slik den var før brevet. Strider det mot den, er saken ikke forstått, og løsningen leser ikke videre. | gjenstår |  |
| SK-120 | Et sendt brev vurderes ikke på nytt når reglene endres. Løsningen leser det brevet selv sier. | gjenstår |  |
| SK-121 | Om en godkjenning av forholdet er en endringsordre, leses av reglene som gjaldt da svaret ble sendt. | gjenstår |  |
| SK-122 | Et brev kan bare vise til noe som står før det i journalen, og som finnes i saken. Ellers er saken ikke forstått. | gjenstår |  |
| SK-124 | En henvisning til et brev i blanketten må vise til et tidligere brev i saken. | gjenstår |  |
| SK-126 | Er bare kravet trukket, begynner en ny rekke når totalentreprenøren sender et nytt krav i sporet. Det erstatter ikke det trukne. | gjenstår |  |
| SK-127 | Svaret må gjelde et krav i det samme sporet som står før svaret, og knyttes til det kravet det viser til, ikke til plassen i journalen. | gjenstår |  |
| SK-129 | Svarene på en kravversjon er én rekke med ett første svar. To første svar eller en forgrening gjør saken ikke forstått. | gjenstår |  |
| SK-130 | Svarene på ett varsel er også én rekke. Et nytt svar på varselet erstatter bare det forrige svaret på det samme varselet. | gjenstår |  |
| SK-134 | Svaret på et varsel kontrolleres mot varselet: Det må stå før svaret, være etter punkt 33.4, 34.1.2, 34.1.3, 34.3.3 eller 34.4 og i det samme sporet, og standpunktene må gjelde det varselet. | gjenstår |  |
| SK-135 | Svaret på et varsel etter punkt 34.3.3 må si om enhetsprisene skal justeres. | gjenstår |  |
| SK-136 | Svaret på et varsel gir aldri sammenfall med et krav. | gjenstår |  |
| SK-137 | At svaret godkjente hele kravet, må stemme med standpunktene i det samme brevet. Ellers er saken ikke forstått. | gjenstår |  |
| SK-138 | Svaret på vederlaget må ha standpunkt til de samme kravpostene som kravet. Har det andre poster, er saken ikke forstått. | gjenstår |  |
| SK-139 | Standpunktet til dagene byggherren måtte forstå, må gjelde den kravversjonen svaret gjelder. | gjenstår |  |
| SK-140 | Byggherren kan mene at begrunnelsen totalentreprenøren ga, ikke er et svar etter punkt 33.6.2. Standpunktet må gjelde en begrunnelse som ble gitt før svaret, og ikke noe annet. | gjenstår |  |
| SK-142 | Innsigelsen etter punkt 33.6.2 må gjelde totalentreprenørens svar på en forespørsel som ble sendt før byggherrens svar. | gjenstår |  |
| SK-143 | Er kravet som svarte på forespørselen trukket, kan byggherren fortsatt gjøre innsigelsen etter punkt 33.6.2 mot det nye kravet. | gjenstår |  |
| SK-144 | Innsigelsen mot et varsel må gjelde et varsel, eller et krav som er varselet, fra før svaret. Den kan ikke gjelde en senere kravversjon eller et senere varsel. | gjenstår |  |
| SK-148 | Gjelder saken en endring, trengs ikke varsel etter punkt 34.1.2. Byggherren får ikke svare på et slikt varsel, og visningen sier at det ikke kreves. | gjenstår |  |
| SK-150 | Saken kan ha flere varsler etter punkt 34.3.3 og 34.4. | gjenstår |  |
| SK-151 | Kravet kan ikke bygge på et varsel som ble sendt en senere dag. Samme dag godtas. Bare rettingene fra før kravet regnes med, så en senere retting gjør ikke et sendt krav ugyldig. | gjenstår |  |
| SK-152 | Et brev kontrolleres mot det som sto i saken da det ble skrevet. At et varsel eller krav falt bort senere, gjør ikke brevet uforstått. | gjenstår |  |
| SK-157 | Totalentreprenøren kan gi én begrunnelse for hver forespørsel etter punkt 33.6.2, og ikke etter at et krav har svart på den. | gjenstår |  |
| SK-158 | Totalentreprenøren kan bare rette datoen for et varsel eller et krav de selv har lagt til, ikke for et brev sendt fra løsningen. | gjenstår |  |
| SK-159 | Svaret vises og kontrolleres med varselet og datoen som gjaldt da det ble sendt. Et nytt svar etter et bytte gjelder det nye varselet. | gjenstår |  |
| SK-167 | Begge parter ser hvilke dokumenter i saken som ikke er sendt som brev. Et dokument som er rettet eller hører til en annen sak, står ikke der. | gjenstår |  |
| SK-170 | Bare siden som la dokumentet til, kan rette det. Rettingen er en ny utgave, den siste utgaven rettes, og den forrige blir stående i historikken. | gjenstår |  |
| SK-172 | Hører et dokument til en annen sak, rettes det bort i saken. Rettingen har bare henvisningen til dokumentet, og dokumentet legges til i den riktige saken. | gjenstår |  |
| SK-173 | En part kan si at et dokument er det samme som motparten har lagt til. Det må vise til en gjeldende utgave fra motparten, med den samme avsenderen. Ellers er saken ikke forstått. | gjenstår |  |
| SK-174 | Rettes dokumentet det vises til, gjelder henvisningen den siste utgaven. Rettes det bort fra saken, faller henvisningen bort. Den faller også bort når rettingen gir dokumentet en annen avsender. | gjenstår |  |
| SK-175 | Er det samme dokumentet lagt til av begge, viser saken det én gang, ved avsenderens siste utgave, med datoen hver side har oppgitt. | gjenstår |  |
| SK-176 | Saken viser hvilken side som har sagt at det er det samme dokumentet. | gjenstår |  |
| SK-177 | En ugyldig henvisning til motpartens dokument slår ikke dokumentene sammen, heller ikke mens saken ikke er forstått. | gjenstår |  |
| SK-178 | Et nytt krav og et nytt svar kan sendes også etter sammenfall i sporet. | gjenstår |  |
| SK-180 | Er kravet trukket, kan totalentreprenøren sende et nytt krav i sporet. | gjenstår |  |
| SK-181 | Et svar på et krav som er falt bort, strider mot saken. I et brev gjør det saken ikke forstått. | gjenstår |  |
| SK-189 | Ved gjenlesing må merket om ny godtakelse stemme med tidligere godtakelse av et svar på samme krav og med om det nye svaret godkjenner hele kravet. Avvik gjør saken ikke forstått. | gjenstår |  |
| SK-36 | Løsningen lagrer motparten som avsender når det er den som har sendt dokumentet. Er avsenderen den samme siden som legger det til, lagres det ikke. | bygget | kjerne/tester/avsenderen.test.ts: totalentreprenøren legger til byggherrens brev: aktøren er totalentreprenøren, avsenderen byggherren, og datoen er oppgitt av totalentreprenøren (AK 1, samlevedtaket punkt 11)<br>kjerne/tester/kjerne.test.ts: OV-U62: ved hvert krav som venter, vises begge partenes brev for sporet og saken med avsender og beskrivelse, ikke et rettet eller et annet spors<br>kjerne/tester/dokumentet.test.ts: innsigelsen i et eldre svar avvises ikke, og står i dokumentet (#3490, den ene veien) |
| SK-119 | Et dokument som strider mot saken, gjør den ikke uforstått. Det bevares og vises, men det strider uten virkning og med en grunn. | bygget | kjerne/tester/dokumentet.test.ts: en godtakelse av et svar på et krav som senere falt bort, kan legges til (#3481 tilfelle 2)<br>kjerne/tester/dokumentet.test.ts: et ja til forholdet i et dokument endrer ikke et avslag som er godtatt (#3492 tilfelle 1)<br>kjerne/tester/dokumentet.test.ts: en innsigelse i et dokument, frafalt eller ikke, endrer ikke enigheten i brevene (#3492 tilfelle 2 og 3) |
| SK-156 | Et innlegg må vise til et brev eller et dokument i saken, ikke til et krav eller svar inne i brevet. Det kan også vise til et dokument uten virkning. | bygget | kjerne/tester/innlegget.test.ts: innlegget må vise til et brev i saken, ikke til et element i brevet<br>kjerne/tester/innlegget.test.ts: innlegget kan ikke vise til en rettet registrering, men til den siste registreringen (OV-U17, OV-U18)<br>kjerne/tester/lagretstrid.test.ts: et innlegg viser til et brev, ikke til påberopelsen i det (MM-U47 punkt 2)<br>kjerne/tester/dokumentet.test.ts: innlegget fra totalentreprenøren viser til byggherrens e-post |
| SK-190 | Totalentreprenøren kan si hvilken sak i prosjektet en ny sak kommer fra. Den nye saken lagrer den, og den andre får en rad om den nye i samme transaksjon. Et nytt forsøk skriver ikke raden en gang til. | bygget | kjerne/tester/knyttetsak.test.ts: lagrer saken den nye kommer fra i `sak_opprettet` |
| SK-191 | En ny sak kan bare komme fra en KOE-sak. | bygget | kjerne/tester/knyttetsak.test.ts: avviser en sak med sakstypen %s, som ikke har noen påberopelse |
| SK-192 | Raden om at en ny sak er opprettet fra denne, endrer ingenting i saken. Saken kan ha flere slike rader. | bygget | kjerne/tester/knyttetsak.test.ts: er saken %s, er utledningen, visningen og handlingene som før<br>kjerne/tester/knyttetsak.test.ts: kan ha flere nye saker |
| SK-193 | Den nye og den gamle saken viser hverandre, og om påberopelsen er trukket eller avslaget på forholdet godtatt, med datoen. Det leses når saken vises. | bygget | kjerne/tester/knyttetsak.test.ts: påberopelsen som er trukket, med dagen trekket ble sendt<br>kjerne/tester/knyttetsak.test.ts: avslaget på forholdet som er godtatt, med dagen godtakelsen ble sendt |
| SK-16 | Et krav, et svar eller en godtakelse som legges til, avvises når det ikke får virkning med datoen avsenderen oppgir. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-05 og DO-17. |
| SK-23 | Et krav som er lagt til med en eldre dato enn det siste, erstatter ikke det siste. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-02. |
| SK-24 | Et svar som er lagt til med en eldre dato enn det gjeldende, erstatter ikke det gjeldende. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-02. |
| SK-29 | Brevet lagrer hvilke innsigelser fra tidligere svar det ble lest med. | faller | VS-U146 punkt 12 og «Endret innhold»: MM-U69 har ikke noe å gjelde for i et nytt svar (FM-63). |
| SK-30 | En innsigelse etter punkt 34.1.3 fra et tidligere svar, som svaret leses med, rammer ikke de vanlige kravpostene i svarskjemaet. | faller | VS-U146 punkt 12: Svaret leses ikke lenger med innsigelser fra før (DO-10). At innsigelsen bare rammer kravpostene som bygger på varselet, følger av VS-U146 punkt 15 og må med i svaret. |
| SK-32 | Et svar som er lagt til, fryses med svaret på den påberopelsen det viser til, ikke den som gjaldt dagen det ble sendt. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-03. At svaret følger påberopelsen det viser til, står i raden om påberopelsen svaret er regnet mot. |
| SK-39 | Legger byggherren til sin egen endringsordre som svar på forholdet, lagres opplysningen om punkt 31.3. | faller | OV-U150 punkt 7: En endringsordre på papir er ikke et svar i saken, og legges bare inn i skjemaet for ny endringsordre (DO-14). |
| SK-40 | Byggherrens endringsordre som er lagt til, fryses med reglene som gjaldt da den ble lagt til, ikke da den ble sendt. | faller | OV-U150 punkt 7: Endringsordren på papir er ikke et svar i saken (DO-14). frysBrev brukes bare av testene i dag. |
| SK-44 | Et svar som er lagt til og oppgitt sendt før en retting av datoen, skrives med datoen som gjaldt den dagen. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-03. |
| SK-65 | Akseptfristen i et svar som er lagt til, regnes fra dagen svaret ble sendt. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-15. |
| SK-81 | To dokumenter med de samme filene avvises som det samme brevet, også når filen er lastet opp på nytt. | faller | VS-U146 punkt 8 og 10: Det samme dokumentet kan være varsel etter to bestemmelser og ligge ved et krav, så sperrene som bruker sammenligningen, faller (SK-82 til SK-86, FT-71 og DO-16). Selve sammenligningen står, se SK-187. |
| SK-83 | Et brev som står i saken som krav, kan ikke legges til som varsel etter den samme bestemmelsen. | faller | VS-U146 punkt 8 til 10: Totalentreprenøren sier selv hvilket varsel kravet bygger på (DO-16). |
| SK-84 | Sperren gjelder bare krav som er lagt til. Et krav sendt fra løsningen med det samme vedlegget hindrer ikke varselet. | faller | VS-U146 punkt 8 til 10: Unntaket faller med sperren (DO-16). |
| SK-85 | Sperren gjelder bare punkt 33.4, 34.1.2 og 34.1.3, ikke varselet etter punkt 32.2. | faller | VS-U146 punkt 8 til 10: Unntaket faller med sperren (DO-16). |
| SK-86 | Bare brev totalentreprenøren selv har lagt til og ikke rettet, regnes med i sperren. Et brev byggherren har lagt til med totalentreprenøren som avsender, hindrer ikke kravet. | faller | VS-U146 punkt 10: Totalentreprenøren kan vise til et dokument i saken uansett, så sperren faller (DO-16). |
| SK-93 | Skjemaet for svaret bare på varslene i et vederlagskrav krever ett svar for minst én kravpost, lar varselet etter punkt 34.3.3 være valgfritt og viser det som mangler for hver post. | faller | VS-U146 punkt 16: Bygger et krav som står, på varselet, svarer byggherren i svaret på kravet (DO-11). |
| SK-96 | Forhåndsvisningen av et svar som er lagt til, leser svaret på forholdet som gjaldt dagen det ble sendt. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-03. |
| SK-97 | Et svar som er lagt til, leses mot kravversjonen det gjelder, også når den ikke er den siste. | faller | OV-U150 punkt 1 og 3: Brevet svarer på det siste kravet (DO-03). |
| SK-107 | En godtakelse som legges til etter endringsordren, får ingen virkning. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Unntaket trengs ikke når dokumenter aldri har virkning (DO-17). |
| SK-131 | Svarene bare på varselet i kravet er én rekke på tvers av kravversjonene, fordi varselet er det samme. Svarene før og etter et trekk er to rekker. | faller | VS-U146 punkt 16: Byggherren svarer ikke lenger bare på varselet i et krav som står (DO-11). |
| SK-146 | Innsigelsen etter punkt 34.1.2 kan gjelde et tidligere varsel etter punkt 34.1.3, 34.3.3 eller 34.4. Det prøves bare når varsel etter punkt 34.1.2 var nødvendig da svaret ble sendt. | faller | VS-U146 punkt 8: Et varsel gjelder én bestemmelse (DO-08). |
| SK-149 | Saken kan ha høyst ett varsel etter punkt 32.2, 33.4, 34.1.2 og 34.1.3. Et varsel som er falt bort, teller ikke. | faller | VS-U146 punkt 8, 10 og 11: Saken kan ha flere varsler etter hver bestemmelse (DO-13 og FR-25). |
| SK-154 | Et svar kan ikke regnes mot en påberopelse som står utenfor rekken. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Det finnes ingen påberopelser utenfor rekken (DO-02). |
| SK-160 | Et svar som er lagt til, leses uten rettinger som ble sendt etter dagen svaret er oppgitt sendt. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-03. MM-U71 har ikke noe å gjelde for. |
| SK-161 | Hvilket eldre krav som kan være varselet, avgjøres av datoene som gjaldt da kravet eller svaret ble sendt. | faller | OV-U150 punkt 1 og VS-U146 punkt 9: Et krav som er lagt til, er bare et dokument, og totalentreprenøren sier selv hvilket varsel kravet bygger på (DO-02 og DO-07). |
| SK-162 | Svaret på et krav er fortsatt subsidiært til avslaget på forholdet når den påberopelsen det ble regnet mot, er falt bort og en ny venter på svar i den samme saken. | faller | VS-U146 punkt 20 og OV-U151: Forholdet påberopes ikke på nytt i en avsluttet sak. For en ny versjon av påberopelsen står GR-U34 punkt 14, og den regelen hører til forholdet. |
| SK-163 | Et krav som er falt bort, følger ikke svaret på en påberopelse som sendes senere i den samme saken. | faller | VS-U146 punkt 20 og OV-U151: Det kommer ingen ny påberopelse i den avsluttede saken. Den nye saken har sine egne krav. |
| SK-164 | Er påberopelsen sendt på nytt samme dag som kravet falt bort, avgjør rekkefølgen i journalen om kravet følger svaret på den. | faller | VS-U146 punkt 20 og OV-U151: Det kommer ingen ny påberopelse i den avsluttede saken. |
| SK-166 | Et krav, et svar, et varsel eller en godtakelse som er lagt til, regnes som partens egen opplysning og ikke som dokumentasjon. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Kilden er enten brevet eller dokumentet (DO-18). |
| SK-168 | Et varsel som er lagt til med virkning, gir ingen merknad om dokumenter løsningen ikke vurderer. Forstår løsningen ikke saken, teller også slike. | faller | OV-U150 punkt 1 og 4: Hvert dokument er dokumentasjon, og listen har alt som ikke er sendt som brev (DO-18 og DO-52). |
| SK-169 | Har avsenderens utgave av et brev virkning, regnes ikke motpartens utgave blant dokumentene løsningen ikke vurderer. Har den ikke virkning, regnes begge. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Siste setning i OV-U132 har ikke noe å gjelde for (DO-18). I listen står dokumentet én gang (DO-52). |
| SK-183 | Er et krav lagt til med en eldre dato enn det siste, leses det utenfor rekken. Det blir ikke gjeldende, men datoen regnes med for hvilket varsel som kom først. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-02. |
| SK-184 | Er et svar lagt til med en eldre dato enn det gjeldende svaret, står det utenfor rekken og blir ikke gjeldende. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-02. |
| SK-185 | Et krav, svar eller en godtakelse som er lagt til, prøves mot det som var gjeldende dagen det er oppgitt sendt, også når kravet står utenfor rekken. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-01 og DO-03. |
| SK-186 | Er noe som er lagt til, sendt samme dag som det løsningen sammenlikner det med, sier saken at rekkefølgen er ukjent. Det gjelder kravet mot varselet, forespørselen og påberopelsen, og svaret mot påberopelsen og svaret på den. | faller | OV-U150 punkt 1: Bare brev virker, og rekkefølgen i journalen er rekkefølgen de er sendt i (DO-04). |
| SK-13 | Et krav, et svar eller en godtakelse som legges til, trenger ikke begrunnelsen brevet ellers krever. | faller | OV-U150 punkt 1 og 3: Det sendes som brev med hele skjemaet fylt ut (DO-15). |
| SK-25 | Påberopes forholdet på nytt etter at avslaget er godtatt, erstatter påberopelsen ikke den forrige, men begynner en ny rekke i den samme saken. | faller | OV-U151 og VS-U146 punkt 20: Saken er avsluttet, og forholdet tas opp i en ny sak. Verken feilkode eller feilinnføring |
| SK-28 | Et svar fryses og leses med innsigelsene fra tidligere svar som det ikke sier noe om. | faller | VS-U146 punkt 12: Det nye svaret leses for seg (DO-10). Omtale av et tidligere svar i begrunnelsen overfører ingen innsigelse (VS-U180). |
| SK-37 | Avbrøt parten skjemaet for et krav eller svar, lagres det at det ikke er fylt ut. | faller | OV-U150 punkt 1 og 2: Et dokument har ikke lenger et skjema for kravet eller svaret (FM-08). Verken feilkode eller feilinnføring |
| SK-38 | Et krav, et svar, en godtakelse eller et varsel som legges til, lagres med innholdet og datoen parten oppgir, og får virkning. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet, og et dokument er dokumentasjon. Se DO-01 og DO-05. |
| SK-41 | I eldre brev gjelder henvisningen den ubesvarte påberopelsen svaret er regnet mot. Viser den til et dokument i saken, må byggherren ha sagt noe i det før brevet ble sendt. | faller | Nye brev har ikke henvisningen (FO-09 og DO-89). Kontrollen gjelder bare historikken. |
| SK-60 | Skriver løsningen i et eldre format, utelater den det formatet ikke har, som brevhodet og ordene rundt teksten. | faller | B-20 (samler B-17) og FM-72: Det blir ett nytt format før den første ekte saken, så grenene for format 1–5 slettes. Regelen finnes bare på grunn av gamle lagrede formater. Verken feilkode eller feilinnføring |
| SK-82 | Står brevet med varselet alt i saken, kan det ikke legges ved kravet på nytt. Totalentreprenøren må velge varselet i stedet. | faller | VS-U146 punkt 8 og 10 (DO-16). |
| SK-132 | Feltet i svaret avgjør om det gjelder kravet eller bare varselet i kravet. Løsningen utleder det ikke av hva svaret inneholder. | faller | VS-U146 punkt 16, VS-U163 punkt 2, VS-U164 og FM-43. Standpunktene skiller varselsvaret fra kravsvaret når varselet og det trukne kravet har samme ID. |
| SK-141 | Byggherren kan bare si at begrunnelsen ikke er et svar, i svaret på det første kravet om dager. | faller | VS-U146 punkt 12 og «Endret innhold» for VS-U95: Standpunktet kan gis i hvert svar på et krav med dager. |
| SK-145 | Innsigelsen må gjelde det som ble sendt først av varslene etter bestemmelsen og det første kravet i sporet. | faller | VS-U146 punkt 9 og 11: Totalentreprenøren sier i kravet hvilke varsler det bygger på (DO-07). |
| SK-147 | Svar fra før regelversjon 152 kan vise til kravet eller det egne varselet, mens nye svar må vise til det varselet som kom først. | faller | VS-U146 punkt 8 og 9 (DO-07), og B-20 med FM-72: Grenen finnes bare på grunn av eldre lagrede svar. |
| SK-171 | Bare et dokument uten krav, svar, varsel eller godtakelse kan rettes med en ny utgave. Er det lagt til med virkning, kan det ikke rettes slik. | faller | OV-U150 punkt 1 og 2: Alle dokumenter kan rettes av siden som la dem til. Verken feilkode eller feilinnføring |
| SK-179 | Et nytt krav kan sendes i saken etter at avslaget på forholdet er godtatt. | faller | VS-U146 punkt 20 og «Endret innhold» for MM-U43 punkt 6 og 7: Saken er avsluttet, og et krav i den gjør saken ikke forstått (FO-12 og OV-U151). |

<a id="lf"></a>

### Formatet, leseren og hendelsestypene (LF)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| LF-20 | Et varsel, et krav eller et svar lagt til fra utenfor løsningen har datoen parten oppgir. Den oppgitte datoen for varselet går foran datoen for hele dokumentet. Uten oppgitt dato gjelder dagen det ble registrert. | gjenstår, **uten test** |  |
| LF-26 | Tittelen på saken leses bare fra opprettelsen, og er den samme i sakslisten og i saken. Er opprettelsen ikke forstått, vises ingen tittel. | gjenstår, **uten test** |  |
| LF-29 | Henvisningen om en bestridelse må si hvilke poster eller avslag i endringsordren som er bestridt. Henvisningen om at saken inngår i en endringsordre, kan ikke ha slike. | gjenstår, **uten test** |  |
| LF-30 | Et brev og et dokument lagt til fra utenfor løsningen er samme type hendelse. De skilles bare på om dokumentet har en oppgitt dato. | gjenstår, **uten test** |  |
| LF-34 | Hvert utsagn har en part som kan sende det. Varsel, trekk, godtakelse, korrigering, opplysning om kjente utgifter, retting, begrunnelse etter punkt 33.6.2 og bestridelse kommer fra totalentreprenøren. Forespørsel, henvisning til svar, endringsordre, post og avslag kommer fra byggherren. Innlegg kommer fra begge. | gjenstår, **uten test** |  |
| LF-49 | Et dokument har ikke noe nummer i saken, og teller ikke med når neste brev får nummer. | gjenstår, **uten test** |  |
| LF-52 | Et dokument kan ikke ha to opplysninger av samme slag, for eksempel to datoer for det samme. | gjenstår, **uten test** |  |
| LF-54 | Vedleggene i et brev lagres med ID, filnavn og et avtrykk av innholdet (SHA-256). Avtrykket må ha den faste formen, og brevet binder nettopp de filene. | gjenstår, **uten test** |  |
| LF-55 | Totalentreprenøren kan sende et varsel etter punkt 33.4, 34.1.2, 34.1.3, 34.3.3 eller 34.4 for seg. Hver bestemmelse hører til ett spor: 32.2 til forholdet, 33.4 til fristen og resten til vederlaget. I et brev er påberopelsen selv varselet etter punkt 32.2. | gjenstår, **uten test** |  |
| LF-56 | Hva varselet gjelder, kan bare stå i et varsel etter punkt 34.3.3 eller 34.4. I andre varsler gjør det raden ikke forstått. | gjenstår, **uten test** |  |
| LF-64 | Et fristkrav som svarer på en forespørsel, viser til den. Bare fristkravet kan ha en slik henvisning. | gjenstår, **uten test** |  |
| LF-65 | Totalentreprenøren kan korrigere datoen de mottok pålegget eller ble klar over forholdet, i et eget brev. Korrigeringen har nøyaktig én av de to datoene, og den lager ikke en ny versjon av påberopelsen. | gjenstår, **uten test** |  |
| LF-69 | Begge parter kan sende innlegg. Et innlegg viser til ett brev eller dokument i saken og endrer ikke utfallet. | gjenstår, **uten test** |  |
| LF-81 | En post om fristen kan vise til det sammenfallet den gjengir. Uten henvisningen er posten byggherrens tilbud. En post om vederlaget har aldri henvisningen. Henvisningen gjelder godtakelsen, eller byggherrens svar når det stemte med kravet uten en godtakelse. | gjenstår, **uten test** |  |
| LF-89 | Vederlagskravet består av kravposter, og eventuelt en egen post for nedsatt produktivitet. Hver kravpost har beskrivelse og oppgjørsform: tilbud med beløp, enhetspriser eller regningsarbeid. Anslag og kostnadsoverslag er bare opplysninger. | gjenstår, **uten test** |  |
| LF-90 | Fristkravet har dager for hver frist det gjelder. Dagene for ulike frister legges ikke sammen. Fristen er enten en registrert frist i prosjektet eller en frist med eget navn. | gjenstår, **uten test** |  |
| LF-97 | Mangler svaret et standpunkt det må ha, for eksempel til selve kravet, er det ikke forstått. En innsigelse byggherren ikke har tatt stilling til, kan mangle. | gjenstår, **uten test** |  |
| LF-98 | Innsigelsen mot et varsel må vise til en bestemmelse i samme spor: 32.2 i forholdet, 33.4 og 33.6.2 i fristen, og 34.1.2, 34.1.3, 34.3.3 og 34.4 i vederlaget. | gjenstår, **uten test** |  |
| LF-100 | Beløpet byggherren godkjenner etter begrensningen i punkt 34.1.3, kan bare stå når varselet etter punkt 34.1.3 er sagt å ha kommet for sent. | gjenstår, **uten test** |  |
| LF-101 | Byggherren sier i svaret på forholdet at det godkjennes eller avslås, eller at pålegget frafalles. Frafallet gjelder pålegget, ikke totalentreprenørens krav. | gjenstår, **uten test** |  |
| LF-102 | Byggherren sier for hver kravpost om de godtar oppgjørsformen. Gjør de ikke det, oppgir de formen de mener, eller krever et spesifisert tilbud. | gjenstår, **uten test** |  |
| LF-103 | For justerte enhetspriser sier byggherren om de godtar justeringen. Det godkjenner ikke en pris, mengde eller et beløp. | gjenstår, **uten test** |  |
| LF-104 | Mener byggherren at dagene ble spesifisert for sent etter punkt 33.6.1, oppgir de hvor mange dager de måtte forstå for hver frist. Innsigelsen gjelder hele kravet. | gjenstår, **uten test** |  |
| LF-106 | Byggherren kan mene at fremdriften ikke ble hindret. Det gjelder hele fristkravet. | gjenstår, **uten test** |  |
| LF-107 | Byggherren godkjenner et beløp for hver kravpost og dager for hver frist. Beløpet mangler når tilbudet ikke er godtatt. | gjenstår, **uten test** |  |
| LF-108 | Byggherren kan mene at en post skal bli 0 kr eller en frist 0 dager uten å avslå kravet. Det lagres særskilt, så det skilles fra et avslag. | gjenstår, **uten test** |  |
| LF-137 | Merkingen fra løsningen står bare i et brev fra løsningen, sammen med nummeret. Et dokument kan ikke ha den. | gjenstår, **uten test** |  |
| LF-139 | Brevene omtaler saken med koden og nummeret uten nuller foran, som KOE-17. | gjenstår, **uten test** |  |
| LF-148 | Radene i en tabell i blanketten har like mange kolonner som overskriften, og hver kravpost eller frist står bare én gang. | gjenstår, **uten test** |  |
| LF-154 | Kategoriene i skjemaet har eldre koder enn journalen, og oversettes før påberopelsen sendes. Har skjemaet flere underkategorier, brukes den første. En kode løsningen ikke kjenner, sendes videre som den er, så den blir avvist i stedet for å bli borte. | gjenstår, **uten test** |  |
| LF-01 | Kjenner ikke løsningen en hendelse eller en verdi i den, blir raden stående som ukjent med grunnen, og saken er ikke forstått. Raden hoppes aldri over. | gjenstår |  |
| LF-02 | En rad uten formatversjon, eller med en versjon under 1, er ikke forstått. Det finnes ingen leser for saker fra den gamle løsningen. | gjenstår |  |
| LF-03 | En rad i et nyere format enn det høyeste løsningen leser, gjør saken ikke forstått. En eldre utgave av løsningen gjetter ikke på nye rader. | gjenstår |  |
| LF-04 | Et nytt format leses i én utgave av løsningen før det skrives i den neste, så en tilbakerulling ett trinn ikke stopper noen sak. Formatet løsningen skriver, er aldri høyere enn det den leser. | gjenstår |  |
| LF-05 | Hver rad og hvert lagrede resultat hører til en utgave: formatet, reglene og utledningen har hver sin versjon. Et lagret resultat brukes bare når versjonene er de samme, ellers regnes saken ut på nytt fra journalen. | gjenstår |  |
| LF-06 | En lagret rad med et felt formatet ikke har, er ikke forstått. Navn som finnes på alle JavaScript-objekter, som «constructor», teller også som ukjente felt. | gjenstår |  |
| LF-07 | Mangler en lagret rad et felt hendelsen må ha, eller har den et tomt felt, en tom liste eller null, er den ikke forstått. Et felt som mangler, betyr at parten ikke har sagt det. Bare brevhodet og ordene rundt brevet har null og tomme lister for det som mangler. | gjenstår |  |
| LF-08 | En art eller et spor formatet ikke har, gjør raden ikke forstått, også for enkeltdelene i et brev: krav, svar, standpunkt, utsagn og opplysning. | gjenstår |  |
| LF-09 | En henvisning til en annen hendelse står i innholdet i raden. Står den i kolonnen for henvisning i basen, er raden ikke forstått. | gjenstår |  |
| LF-10 | Et felt eller en verdi som skifter navn, eller et valgfritt felt som blir påkrevd, må fortsatt kunne leses slik det er lagret. Ellers blir sendte brev ikke forstått. | gjenstår |  |
| LF-11 | Alt løsningen skriver, må stå i registeret over hendelsene. Et felt, en art eller en type registeret ikke har, skrives ikke. | gjenstår |  |
| LF-12 | Tekst med NUL eller en enslig surrogat kan ikke lagres. En kommando med slik tekst, også i et feltnavn, avvises med en egen kode. | gjenstår |  |
| LF-13 | En lagret rad med tekst basen ikke skal kunne ha, er ikke forstått. | gjenstår |  |
| LF-14 | Har en tekst parten skriver, et tegn PDF-en av brevet ikke kan vise, for eksempel en emoji eller et usynlig tegn, avvises den før brevet sendes. Meldingen sier hvilket tegn og hvilket felt. | gjenstår |  |
| LF-15 | Linjeskift, tabulator, myk bindestrek og pil i teksten godtas. PDF-en viser linjeskift som linjeskift og tabulator som mellomrom. | gjenstår |  |
| LF-16 | En dato parten oppgir, må finnes i kalenderen. 30. februar avvises. | gjenstår |  |
| LF-17 | En lagret akseptfrist som ikke finnes i kalenderen, gjør saken ikke forstått. Andre lagrede datoer kontrolleres bare på formen, og en sendedato som ikke finnes, regnes verken som før eller etter en annen. | gjenstår |  |
| LF-18 | Datoen for et brev fra løsningen er dagen serveren lagret det, i norsk tid. Et brev sendt 23.30 UTC kan derfor ha neste dag som dato. | gjenstår |  |
| LF-19 | Et tidspunkt må ha tidssone, en dag som finnes, og et klokkeslett før 24. Ellers har det ingen dato, og løsningen gjetter ikke. Kan ikke tidspunktet brevet ble lagret, leses, stopper lesingen av saken med en feil. | gjenstår |  |
| LF-24 | En sak opprettes med en tittel og en sakstype, enten krav om endringsordre eller endringsordre. En annen sakstype gjør saken ikke forstått. | gjenstår |  |
| LF-25 | Bare totalentreprenøren oppretter en sak om krav om endringsordre. Byggherren oppretter saken om endringsordre, sammen med endringsordren. | gjenstår |  |
| LF-27 | Får en handling i en sak virkning i en annen, skrives en rad i den andre saken som viser til saken og hendelsen. Raden er ikke et brev og ikke et utsagn fra parten, og får verken nummer eller levering. | gjenstår |  |
| LF-28 | En henvisning kan ikke vise til saken den selv står i. | gjenstår |  |
| LF-32 | Et brev må ha minst ett krav, ett svar eller ett utsagn. Et dokument må i stedet ha en beskrivelse. | gjenstår |  |
| LF-33 | Bare totalentreprenøren kan sende krav, og bare byggherren kan svare. En rad fra feil part gjør saken ikke forstått. | gjenstår |  |
| LF-35 | Et dokument må ha dagen det ble sendt, og ikke andre opplysninger om datoen. | gjenstår |  |
| LF-36 | Et dokument kan ikke legges til uten at det ligger ved som fil. | gjenstår |  |
| LF-37 | Et dokument kan gjelde forholdet, vederlaget, fristen eller flere av dem. Oppgis ingen, hører det til hele saken. Det samme sporet kan ikke stå to ganger. | gjenstår |  |
| LF-39 | Beskrivelsen med egne ord står bare på et dokument, aldri på et brev fra løsningen. Løsningen tolker den ikke. | gjenstår |  |
| LF-40 | Et dokument kan være sendt av den andre parten enn den som la det til. Da oppgis avsenderen, og dokumentet vises med den. | gjenstår |  |
| LF-43 | Et dokument må ha typen brev, e-post, møtereferat, eller notat og annet dokument. Et brev fra løsningen har aldri en slik type. | gjenstår |  |
| LF-44 | Sendemåten kan bare oppgis når dokumentet er et brev: per post, som PDF i e-post, i prosjekthotellet eller på annen måte. Løsningen avgjør ikke om sendemåten oppfyller kontrakten. | gjenstår |  |
| LF-46 | Ligger dokumentet i feil sak, sier rettingen bare hvilken registrering det gjelder, og at den ikke hører til saken. Har den noe mer, eller mangler den henvisningen, er den ikke forstått. | gjenstår |  |
| LF-53 | Fra utenfor løsningen kan ikke disse legges til som egne utsagn: forespørsel eller begrunnelse etter punkt 33.6.2, korrigering av datoen i påberopelsen, opplysning om når utgiftene etter punkt 34.1.3 ble kjent, retting av en dato, og innlegg. De er dokumenter uten virkning. | gjenstår |  |
| LF-57 | Når totalentreprenøren ble klar over utgiftene, kan bare oppgis i et varsel etter punkt 34.1.3. Datoen er frivillig og kan ikke være senere enn brevet som oppgir den. | gjenstår |  |
| LF-58 | Hvert valgt varsel har en egen ID og en henvisning med dato. Varslene etter punkt 33.4 og 34.1.2 gjelder kravet samlet. De øvrige varslene om vederlag gjelder kravposten. | gjenstår |  |
| LF-60 | Totalentreprenøren kan trekke et krav eller påberopelsen. Trekket gjelder den versjonen som står. | gjenstår |  |
| LF-61 | Totalentreprenøren godtar ett bestemt svar. Godtakelsen lagrer hvilken utgave av reglene svaret ble vist med. En godtakelse uten den er ikke forstått. | gjenstår |  |
| LF-62 | Byggherren kan be om antall dager etter punkt 33.6.2. Forespørselen er et eget brev og gjelder hele saken. | gjenstår |  |
| LF-63 | Totalentreprenøren kan svare på forespørselen med en begrunnelse for at dagene ikke kan beregnes ennå. Begrunnelsen er ikke et krav og har ingen dager. Brevet sier at grunnlaget for å beregne kravet mangler, og gjengir begrunnelsen. | gjenstår |  |
| LF-66 | Totalentreprenøren kan opplyse eller endre når de ble klar over utgiftene etter punkt 34.1.3, i et eget brev som viser til varselet. Det er ikke et nytt varsel. | gjenstår |  |
| LF-68 | Et brev som retter en dato, kan ikke inneholde noe annet: ingen krav, svar eller andre utsagn. | gjenstår |  |
| LF-70 | Et innlegg står alene i brevet, uten krav, svar eller andre utsagn. | gjenstår |  |
| LF-71 | Et innlegg fra løsningen må ha tittelen parten skrev. | gjenstår |  |
| LF-74 | Byggherrens endringsordre sier hvilke saker den omfatter, og beskriver endringen. Den kan omfatte ingen, én eller flere saker. Følgene for SHA og kvalitet står i beskrivelsen. | gjenstår |  |
| LF-75 | Endringsordren står først i et eget brev, bare sammen med postene og avslagene sine. Postene og avslagene kan bare stå i et slikt brev, ikke sammen med krav eller svar. | gjenstår |  |
| LF-76 | En endringsordre på papir kan ikke lagres som endringsordre. Bare et brev fra løsningen kan ha den. | gjenstår |  |
| LF-77 | En post i endringsordren gjelder enten vederlaget eller fristen. En post om vederlaget må ha oppgjørsform og kan ikke ha dager. En post om fristen må ha dager for minst én frist og kan ikke ha beløp eller oppgjørsform. | gjenstår |  |
| LF-78 | En post i endringsordren kan ha et negativt beløp, som er et fradrag. Et fradrag kan også stå uten beløp. Overslaget må være over 0. | gjenstår |  |
| LF-79 | En post om fristen kan ha 0 dager, men ikke færre. Et krav må ha over 0 dager. | gjenstår |  |
| LF-80 | Gjelder en post ikke noe krav, sier den med egne ord hva den gjelder. Listen over krav er da tom. | gjenstår |  |
| LF-82 | En post viser til postene og avslagene i tidligere endringsordrer den erstatter. Det avgjøres når endringsordren sendes, og fryses med brevet. | gjenstår |  |
| LF-83 | Byggherren kan avslå et krav eller en kravpost i en sak endringsordren omfatter. Avslaget er et standpunkt, ikke et tilbud, og erstatter ingenting. | gjenstår |  |
| LF-84 | Totalentreprenøren bestrider en post eller et avslag i en endringsordre ved å starte en ny sak. Bestridelsen kan bare stå én gang, i brevet med den første påberopelsen, og forholdet må være en endringsordre. | gjenstår |  |
| LF-85 | Den samme posten kan ikke bestrides to ganger i samme brev. Oppgir totalentreprenøren den to ganger, sendes brevet likevel, og posten lagres én gang. Et lagret brev som har den to ganger, er ikke forstått. | gjenstår |  |
| LF-86 | Bestridelsen fryser hvilken post som står til den er erstattet, med navn, koden til endringsordren og beløp eller dager. Gjelder avslaget et krav som aldri ga noen post, står ingen. | gjenstår |  |
| LF-87 | Hvert krav er en fullstendig ny versjon som viser til den forrige i samme spor. Kravet må være over 0. | gjenstår |  |
| LF-88 | Påberopelsen har en kategori fra en fast liste. En ukjent kategori, eller en underkategori under feil hovedkategori, gjør raden ikke forstått. Den har datoen for pålegget eller datoen de ble klar over forholdet. | gjenstår |  |
| LF-91 | Et svar gjelder ett bestemt krav og kan erstatte et tidligere svar. Et svar på vederlaget eller fristen sier også hvilken versjon av påberopelsen det ble regnet mot, ellers er det ikke forstått. | gjenstår |  |
| LF-92 | Akseptfristen kan bare stå i et svar på vederlaget eller fristen, aldri i svaret på forholdet. Den er en opplysning uten virkning. | gjenstår |  |
| LF-94 | Når et varsel står alene, kan byggherren svare på det etter punkt 33.4, 34.1.2, 34.1.3, 34.3.3 og 34.4, men ikke etter punkt 32.2. | gjenstår |  |
| LF-95 | Et svar må ha minst ett standpunkt, og bare standpunkter som hører til sporet. | gjenstår |  |
| LF-96 | Standpunktene i svaret står i en fast rekkefølge, som avgjør hva som gjelder først og hva som gjelder hvis innsigelsen ikke fører fram. Feil rekkefølge gjør saken ikke forstått. | gjenstår |  |
| LF-99 | Innsigelsen sier om varselet kom for sent eller mangler. Etter punkt 32.2, 33.4 og 34.1.2 besvares varslene samlet. Etter punkt 34.1.3, 34.3.3 og 34.4 gjelder standpunktet varslene for den enkelte kravposten. | gjenstår |  |
| LF-105 | Mener byggherren at begrunnelsen etter punkt 33.6.2 ikke er et svar på forespørselen, lagres det uten virkning. | gjenstår |  |
| LF-109 | Svaret på vederlaget og fristen har løsningens utregning av tallene i hvert tilfelle. Uten utregningen er svaret ikke forstått. Svaret på forholdet har ingen. | gjenstår |  |
| LF-111 | Et sendt svar beholder standpunktene og regelversjonen fra brevet. Ved gjenlesing av kravet brukes den lagrede godkjenningen og rekkefølgen i svaret. | gjenstår |  |
| LF-112 | Et lagret svar på forholdet angir varslingsplikt etter punkt 32.2 med verdien sann når plikten gjaldt. Uten feltet leses svaret som gitt uten varslingsplikt. | gjenstår |  |
| LF-113 | Ved gjenlesing må rekkefølgen som ble sendt for kravposten, stemme med vilkårene for beløpet. Manglende, gjentatte eller uvedkommende vilkår gjør saken ikke forstått. | gjenstår |  |
| LF-114 | Byggherren kan unnta en kravpost fra innsigelsen etter punkt 34.1.2. Innsigelsen må fortsatt gjelde minst én post. I fristen må et unntak gjelde en innsigelse i samme svar. | gjenstår |  |
| LF-115 | At byggherren er enig i at fremdriften ble hindret, regnes ikke som en innsigelse. | gjenstår |  |
| LF-117 | Teksten i et brev lagres slik den ble sendt, og endres aldri av senere krav, opplysninger eller regler. Løsningens ord og partens egne ord står hver for seg, og ingen regel leser teksten. | gjenstår |  |
| LF-119 | Hvert avsnitt i brevet gjelder ett krav, svar eller utsagn i det samme brevet. Avsnittene om det samme står samlet. Bare et brev med vedlegg kan ha et avsnitt om vedleggene. | gjenstår |  |
| LF-120 | Har en del av brevet flere punkter, må hvert punkt ha en nøkkel, og det samme punktet kan ikke stå to ganger. | gjenstår |  |
| LF-121 | I den ordinære brevformen kan bare disse ha punkter: et krav, et svar, varslene i et brev med flere varsler, og endringsordren. Et brev med ett varsel har ikke punkter. | gjenstår |  |
| LF-122 | Forbeholdet i et svar kan stå sist i brevet, etter de andre delene. Da er det det siste som står om svaret. | gjenstår |  |
| LF-123 | Overskriften i et punkt står først i den låste teksten. | gjenstår |  |
| LF-124 | Brevet lagrer hvordan teksten er delt opp i avsnitt, kravposter og tabeller. Oppdelingen må gi nøyaktig de samme ordene som den låste teksten. | gjenstår |  |
| LF-125 | I den ordinære formen står beløpene i svaret på vederlaget og i vederlagskravet i en tabell i oversikten, og en tabell kan ikke stå andre steder. | gjenstår |  |
| LF-126 | Hver rad i tabellen hører til én kravpost, og den samme kan ikke stå to ganger. Tabellen kan ha en rad med sum sist. Alle radene har like mange kolonner. | gjenstår |  |
| LF-127 | Brevhodet fryses med brevet: prosjektet, kontrakten, saksnummeret, avsenderen, mottakeren og kopilisten. Et brev uten er ikke forstått. En opplysning som mangler, står som tom. | gjenstår |  |
| LF-128 | Brevhodet fryser også opplysningene om avsenderen: organisasjonsnummer, organisasjonsform, adresser, e-post og telefon. Mottakerens fryses ikke. Et brev uten opplysningene er ikke forstått. | gjenstår |  |
| LF-129 | De faste ordene rundt brevteksten fryses med brevet: ledetekstene, datoen, hilsenen, underskriften og kopilisten. Et brev uten dem er ikke forstått. | gjenstår |  |
| LF-130 | Brevhodet og ordene rundt teksten kan bare stå i et brev med tekst fra løsningen, ikke i et dokument. | gjenstår |  |
| LF-133 | Et brev fra løsningen har en tittel som fryses med teksten. Tittelen og opplysningene den er laget av, kan ikke stå uten brevteksten. | gjenstår |  |
| LF-134 | Et brev får bare tittel når det har et krav, et svar eller et av disse: godtakelse, trekk, forespørsel, begrunnelse, opplysning om datoen for utgiftene, korrigering, retting, innlegg eller endringsordre. Et brev med bare varsler får bare tittel i blankettform. En forespørsel eller begrunnelse som er sendt uten tittel, leses fortsatt, og løsningen lager ikke en tittel i ettertid. | gjenstår |  |
| LF-135 | Har brevet en påberopelse, nevner tittelen forholdet den gjelder. Tittelen kan ikke nevne et annet forhold. | gjenstår |  |
| LF-136 | Hvert brev fra løsningen får en merking: kontrakten, sakens kode, saksnummeret med minst tre sifre og brevnummeret med minst to, for eksempel K201-KOE-005-03. En merking med en annen form er ikke forstått. | gjenstår |  |
| LF-138 | Merkingen og tittelen på brevet må nevne samme sak. | gjenstår |  |
| LF-140 | «Deres ref.» er merkingen på brevene fra den andre parten som brevet svarer på. Den fryses med brevet og kan bare stå når brevet selv har en merking. | gjenstår |  |
| LF-141 | Er brevet i blankettform, må alle delene være det. Et brev kan ikke blande blankettformen og den ordinære formen. | gjenstår |  |
| LF-142 | Hver del av blanketten gjelder et krav, et svar eller et utsagn i brevet. Bare sammendraget gjelder hele brevet. | gjenstår |  |
| LF-143 | Partens egne ord i blanketten er merket som partens og står ikke blant løsningens låste ord. | gjenstår |  |
| LF-144 | Et beløp eller antall dager i blanketten lagres som tall ved siden av teksten, og de må være like. 0 skilles fra et tall som mangler. En linje for et tall må ha et tall. | gjenstår |  |
| LF-145 | Gjelder et tall bare under et vilkår, står vilkåret i den samme linjen i brevet. | gjenstår |  |
| LF-146 | Et merke ved et tall eller en kolonne må ha en fotnote i samme tabell, og hver fotnote må ha et merke som er brukt. To fotnoter kan ikke ha samme merke, og en enkelt kravpost utenfor en tabell kan ikke ha merke. | gjenstår |  |
| LF-147 | Bare en tabell med kravposter kan ha en sum. Dagene for ulike frister legges aldri sammen. | gjenstår |  |
| LF-149 | Begrunnelsen for en kravpost eller en frist står under den posten den gjelder, og hver begrunnelse i et krav eller svar har sin egen nøkkel. Under en tabell med frister har begrunnelsen navnet på fristen. | gjenstår |  |
| LF-150 | Delene i blanketten er nummerert fortløpende fra 1, nummeret står først i overskriften, og en henvisning til en del må treffe en del som finnes. | gjenstår |  |
| LF-151 | Viser brevet til et tidligere brev, må brevet finnes tidligere i saken, og det henvisningen gjelder, må stå i det. | gjenstår |  |
| LF-152 | Bare parten selv kan holde fast ved eller endre et standpunkt. Henvisningen må da vise til et standpunkt den samme parten har gitt. | gjenstår |  |
| LF-153 | Deler av blanketten uten egen overskrift vises i samme ramme som delen foran. | gjenstår |  |
| LF-155 | Bare et svar om en kravpost kan peke ut enkelte varsler. For punkt 32.2, 33.4 og 34.1.2 leses varslene samlet. Ved utpeking må listen inneholde minst ett varsel. | gjenstår |  |
| LF-156 | Vedleggslisten på den sendte blanketten skal stemme med antallet filer, filnavnene og rekkefølgen i brevet. Brevet sier at varselet er vedlagt bare når alle filene følger med. En ny plikt til å legge ved et dokument gjelder ved sending. | gjenstår |  |
| LF-45 | En retting av et dokument er en fullstendig ny registrering som viser til den gamle. Den gamle står. Et brev fra løsningen kan ikke være en slik retting. | bygget | kjerne/tester/kjerne.test.ts: OV-U17: rettingen er en ny registrering med henvisning, og originalen står som rettet<br>kjerne/tester/kjerne.test.ts: leseren forstår ikke en henvisning i et dokument som ikke er en registrering (OV-U17)<br>kjerne/tester/avsenderen.test.ts: et krav fra løsningen med en henvisning til en registrering avvises som form (OV-U80) |
| LF-47 | En part kan oppgi at et dokument er det samme som den andre parten har lagt til. Det oppgis bare når dokumentet legges til, aldri i et brev fra løsningen. | bygget | kjerne/tester/sammekorrespondanse.test.ts: totalentreprenøren legger til som varsel det byggherren har lagt til: begge registreringene står, med datoen hver side oppga (OV-U130, OV-U123 punkt 11)<br>kjerne/tester/sammekorrespondanse.test.ts: byggherren, som ikke er avsenderen, oppgir at brevet er samme korrespondanse som totalentreprenøren har lagt til (OV-U131)<br>kjerne/tester/sammekorrespondanse.test.ts: en henvisning til egen registrering avvises og viser til rettingen; kontrollsak: til motpartens godtas (OV-U130)<br>kjerne/tester/sammekorrespondanse.test.ts: henvisningen gis bare når korrespondansen legges til, ikke i en aksept eller et krav fra løsningen (OV-U131)<br>kjerne/tester/sammekorrespondanse.test.ts: i et brev fra løsningen er den ikke forstått (MM-U2) |
| LF-118 | Et dokument lagt til fra utenfor løsningen kan ikke ha brevtekst fra løsningen. Det står slik det ble sendt. | bygget | kjerne/tester/brevtekst.test.ts: brevtekst i et dokument gjør raden ikke forstått (OV-U150 punkt 1) |
| LF-21 | Er to brev sendt samme dag, regnes ingen av dem som sendt før det andre, og løsningen melder at rekkefølgen er ukjent. | faller | OV-U150 punkt 1: Bare brev virker, og rekkefølgen i journalen er rekkefølgen de er sendt (DO-04). At et varsel sendt samme dag som kravet ikke er for sent for kravet, følger av VS-U146 punkt 17 og bygges i datokontrollen. |
| LF-22 | Datoen kan oppgis som dagen dokumentet ble mottatt, i stedet for dagen det ble sendt. Også da er dokumentet lagt til fra utenfor løsningen. | faller | FM-05: Et dokument har én dato etter OV-U150 punkt 2. Ingen kommando skriver feltet, og ingen lagret sak har det. |
| LF-23 | En dato for et enkelt varsel kan bare stå i et dokument lagt til fra utenfor løsningen, og må gjelde et varsel i det dokumentet. | faller | OV-U150 punkt 1 og FM-04: Dokumentet har ikke lenger varsler, og datoen per varsel i dokumentet faller. At et brev fra løsningen alltid har datoen det ble sendt, følger av VS-U146 punkt 10. |
| LF-31 | Et krav, et svar, et varsel eller en godtakelse kan legges til fra utenfor løsningen og får samme virkning som i et brev. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet. Se FM-02 og DO-01. |
| LF-38 | Sporene oppgis bare for et dokument uten krav, svar eller utsagn. | faller | OV-U150 punkt 1 og FM-01: Et dokument har aldri krav, svar eller utsagn med virkning, og er en egen type. Da finnes ikke tilfellet. |
| LF-41 | Avsenderen oppgis bare når det er den andre parten. Er det parten selv, skal feltet mangle, ellers er saken ikke forstått. | faller | FM-07: Parten står alltid på hvert punkt i dokumentet, også for den egne siden, etter OV-U150 punkt 2 («De oppgir hvem som har sagt det»). |
| LF-48 | Avbryter avsenderen skjemaet for et krav eller et svar og legger til brevet som dokument i stedet, lagres hvilket skjema det var. Det gjelder ikke et brev den andre parten sendte. Ingen regel leser det. | faller | FM-08: Skjemaet for å legge til et krav eller svar finnes ikke etter OV-U150 punkt 1. Hva dokumentet sier, står i FM-03. |
| LF-51 | En part kan ikke senere opplyse at et dokument lagt til før, var en endringsordre etter punkt 31.3. En slik rad, en opplysning uten et svar som godkjenner forholdet, eller to slike opplysninger i samme brev gjør saken ikke forstått. | faller | OV-U150 punkt 7: En endringsordre på papir er ikke svaret på forholdet. Den legges inn i skjemaet for ny endringsordre. |
| LF-59 | Har kravet ikke et valgt varsel, regner løsningen ut hvilket som gjelder: det som ble sendt først. | faller | VS-U146 punkt 9: Totalentreprenøren sier i hvert krav hvilke varsler det bygger på. Se FM-25 og DO-07. |
| LF-93 | Byggherren kan svare bare på varselet når kravet selv er varselet. Svaret gjelder da kravet, men er ikke et svar på det. | faller | VS-U146 punkt 16: Bygger et krav som står, på varselet, svarer byggherren i svaret på kravet. Svaret på et varsel som står alene, blir et eget utsagn (FM-43). |
| LF-110 | Har utregningen et resultat for tilfellet der innsigelsen ikke fører fram, må den også ha tallet, og omvendt. | faller | FM-52: Resultatet og summene lagres ikke lenger ved siden av tallene. Hvert ledd har sitt eget tall etter VS-U146 punkt 15. |
| LF-42 | Et krav, et svar eller et utsagn med virkning kan bare legges til av den som sendte det. Derfor kan ikke en annen avsender oppgis der. | faller | OV-U150 punkt 1: Registrering med virkning faller. At bare den som har sagt det, kan sende det som brev, står i punkt 2 og kontrolleres av parten på brevet. |
| LF-50 | Byggherrens godkjenning lagt til fra utenfor løsningen kan merkes som en endringsordre etter punkt 31.3. Merkingen må stå i samme dokument som svaret på forholdet. | faller | OV-U150 punkt 7: En endringsordre på papir er ikke et svar i saken. Den legges bare inn i skjemaet for ny endringsordre (FM-06, FM-68). |
| LF-67 | Totalentreprenøren kan rette datoen for et varsel eller krav de har lagt til fra utenfor løsningen, i et eget brev. Svar som alt er gitt, står. | faller | FM-29: Erstattes av et kort brev der totalentreprenøren bytter varsel eller retter datoen for et dokument kravet viser til (VS-U146 punkt 11, FM-28). Et krav i et dokument har ingen virkning å rette (OV-U150 punkt 1). |
| LF-72 | Eldre svar på vederlaget eller fristen kan vise til et svar på forholdet med et dokument i saken eller med type, dato og identifikasjon. | faller | GR-U47 fjerner feltene i nye brev. Leseren beholder begge formene i eldre brev (MM-U60 punkt 1 og 2). |
| LF-73 | I eldre brev kan henvisningen til et svar utenfor løsningen bare stå én gang, sammen med et svar på vederlaget eller fristen og aldri sammen med et svar på forholdet. | faller | GR-U47 fjerner henvisningen i nye brev. Leseren kontrollerer fortsatt sammenhengen ved sending i eldre brev (MM-U60 punkt 1 og 2). |
| LF-116 | Nevner et nytt svar ikke varselet, leses det med innsigelsen fra et tidligere svar, og det fryses i svaret. Innsigelsen må gjelde et varsel i samme spor. Mangler feltet i et eldre svar, leses svaret uten slike innsigelser. En innsigelse fra et annet spor gjør saken ikke forstått. | faller | VS-U146 punkt 12: Det nye svaret erstatter det forrige. Omtale av et tidligere svar i begrunnelsen overfører ingen innsigelse (VS-U180). MM-U69 har ikke noe å gjelde for i et nytt svar. |
| LF-131 | Et felt som kom i et senere format, kan ikke stå i en rad med et eldre format: oppbygningen, brevhodet og tittelopplysningene fra 2, ordene rundt teksten og ledeteksten fra 3, opplysningene om avsenderen fra 4 og blanketten fra 5. | faller | Gjelder bare de gamle lagrede formatene. FM-72: Ett nytt format er det eneste som leses. B-20 punkt 3a sier at testsakene forkastes uten egen leser. B-10 forbyr å skrive om lagrede hendelser, men gjelder ikke saker som forkastes før den første ekte saken. |
| LF-132 | Et brev i et eldre format leses selv om det mangler det senere formater krever: brevhodet, ordene rundt teksten eller opplysningene om avsenderen. | faller | Gjelder bare de gamle lagrede formatene, som FM-72 sletter (B-20 punkt 3a). DM-06 hindrer det ikke: Det nye formatet krever feltene i hvert brev. Verken feilkode eller feilinnføring. |

<a id="eb"></a>

### Endringsordren, bestridelsen, tellingen og rapporten (EB)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| EB-01 | Bare byggherren kan utstede en endringsordre. Den får sin egen sak og ett brev, og utstedes én gang og revideres ikke. | gjenstår, **uten test** |  |
| EB-04 | Endringsordren sendes ikke når tittelen, beskrivelsen, omtalen av en post eller tittelen på en sak den omfatter, har tegn som ikke kan lagres eller vises i brevet. | gjenstår, **uten test** |  |
| EB-07 | Én endringsordre kan omfatte flere saker. Alle sakene må kunne tas med. Kan én av dem ikke det, sendes ikke endringsordren. Sakene prøves i rekkefølgen byggherren har dem i, og meldingen nevner den første som hindrer. | gjenstår, **uten test** |  |
| EB-08 | Endringsordren kan bare omfatte saker om krav fra totalentreprenøren, ikke en annen endringsordre. | gjenstår, **uten test** |  |
| EB-09 | En sak løsningen ikke kan tolke, kan ikke tas med i en endringsordre. | gjenstår, **uten test** |  |
| EB-11 | En avsluttet sak kan ikke tas med i en endringsordre: Totalentreprenøren har trukket påberopelsen eller godtatt avslaget på forholdet. | gjenstår, **uten test** |  |
| EB-12 | Har totalentreprenøren bare godtatt at varselet etter punkt 32.2 kom for sent, eller har byggherren frafalt pålegget, kan saken likevel tas med i en endringsordre. | gjenstår, **uten test** |  |
| EB-13 | En sak uten en påberopelse kan ikke tas med i en endringsordre. Den kan tas med uten krav og uten svar fra byggherren. | gjenstår, **uten test** |  |
| EB-14 | Endringsordren viser til brevet med påberopelsen med merkingen og datoen. Kan den ikke det, sendes den ikke. Er sendedatoen rettet, brukes den rettede. | gjenstår, **uten test** |  |
| EB-15 | Er forholdet i saken ubesvart eller avslått, sier endringsordren at byggherren er enig i forholdet. Setningen er ikke med når forholdet er godkjent eller pålegget er frafalt. | gjenstår, **uten test** |  |
| EB-17 | En endringsordre på papir kan ikke legges inn i skjemaet for ny endringsordre i dag. Endringsordren kan bare sendes fra løsningen. | gjenstår, **uten test** |  |
| EB-18 | Nevner en endringsordre på papir ikke en post totalentreprenøren bestrider i en av sakene, står saken åpen til posten er gjort opp. | gjenstår, **uten test** |  |
| EB-30 | Bare enhetspriser kan være justerte i en post. | gjenstår, **uten test** |  |
| EB-31 | Bare en post på regningsarbeid kan ha et overslag, og det er over 0 kr. Overslaget er en opplysning og ikke en del av tilbudet. | gjenstår, **uten test** |  |
| EB-34 | Byggherren kan også gi dager for en frist som ikke er registrert for prosjektet. Den må da ha et navn. | gjenstår, **uten test** |  |
| EB-36 | Kan brevet med sammenfallet ikke omtales med merking og dato, gjengir posten ikke sammenfallet, men er et tilbud. Endringsordren sendes likevel. | gjenstår, **uten test** |  |
| EB-39 | Et fradrag uten beløp gjøres opp etter enhetsprisene, også justerte. | gjenstår, **uten test** |  |
| EB-42 | En post som svarer på et krav mot noe totalentreprenøren bestrider, erstatter det som er bestridt, også når kravene er fra flere saker eller flere endringsordrer. | gjenstår, **uten test** |  |
| EB-45 | En post kan bare erstatte noe om det samme: en post om fristen erstatter noe om fristen, og en post om vederlag noe om vederlaget. | gjenstår, **uten test** |  |
| EB-62 | Løsningen forstår bare en endringsordre som begynner med opprettelsen av saken og ett brev fra byggherren med endringsordren først, og deretter bare poster og avslag, uten krav og svar. Er saken bare opprettet, er den forstått, men den er ikke en utstedt endringsordre og telles ikke. | gjenstår, **uten test** |  |
| EB-66 | Sakstypen som ble lagret da saken ble opprettet, avgjør hvilke regler saken følger. Det finnes to sakstyper: krav om endringsordre og endringsordre. | gjenstår, **uten test** |  |
| EB-69 | Er totalentreprenøren uenig i noe i en endringsordre, sender de en ny sak. De sier i brevet med den første påberopelsen hvilke poster eller avslag de bestrider, og i hvilken endringsordre. Bestridelsen kan ikke sendes i et krav om vederlag eller frist. | gjenstår, **uten test** |  |
| EB-70 | En ny versjon av påberopelsen kan ikke legge til, endre eller ta bort en bestridelse. Et annet utsagn bestrides i en ny sak. | gjenstår, **uten test** |  |
| EB-71 | Er påberopelsen trukket eller avslaget på forholdet godtatt, kan heller ikke en ny påberopelse i den samme saken bestride noe annet. | gjenstår, **uten test** |  |
| EB-72 | En sak som bestrider noe i en endringsordre, må gjelde forholdet «endringsordre». | gjenstår, **uten test** |  |
| EB-74 | Endringsordren totalentreprenøren bestrider, må finnes og være en endringsordre, og løsningen må kunne tolke den. | gjenstår, **uten test** |  |
| EB-75 | Totalentreprenøren kan bare bestride en post eller et avslag i endringsordren, ikke beskrivelsen eller endringsordren som helhet. | gjenstår, **uten test** |  |
| EB-76 | Bestrider totalentreprenøren et avslag, må løsningen kunne tolke alle sakene endringsordren omfatter. Det samme gjelder saker som alt har bestridt det samme. | gjenstår, **uten test** |  |
| EB-77 | Bestridelsen av en post eller et avslag om vederlag, særskilt vederlagsjustering eller frist hører til den gruppen posten eller kravet hører til. En bestridelse av et avslag følger kravet avslaget gjaldt. | gjenstår, **uten test** |  |
| EB-83 | Endringsordren får en henvisning til hver sak som bestrider noe i den, og til hva saken bestrider. | gjenstår, **uten test** |  |
| EB-88 | En kravpost kan bare si at den gjelder en post i en endringsordre, når saken bestrider noe i den. | gjenstår, **uten test** |  |
| EB-90 | Fristkravet og kravet om særskilt vederlagsjustering gjelder alt saken bestrider om det samme. Totalentreprenøren sier ikke hvilken post de gjelder. | gjenstår, **uten test** |  |
| EB-95 | Kravposter mot det samme summeres før de sammenlignes med posten. Avslag på hver sin kravpost som lot den samme posten stå, er ett oppgjør. | gjenstår, **uten test** |  |
| EB-99 | Trekker totalentreprenøren påberopelsen, eller godtar de avslaget på forholdet, opphører alt saken bestrider. Bestridelsen virker ikke igjen senere i saken. | gjenstår, **uten test** |  |
| EB-106 | Når en ny endringsordre omfatter saken, er alt som fortsatt var bestridt i den, gjort opp og erstattet. Ingenting i saken endrer det etterpå. | gjenstår, **uten test** |  |
| EB-111 | Bare en post som er med i forrige versjon, kan trekkes. Den trekkes én gang, og den samme versjonen kan ikke både ha den med og trekke den. Det gjelder også fristene. | gjenstår, **uten test** |  |
| EB-114 | Den samme kravposten og den samme betegnelsen kan bare stå én gang i en versjon, og en kravpost som ikke er ny, må ha stått i sporet før. | gjenstår, **uten test** |  |
| EB-126 | Et varsel uten krav telles for seg og ikke som 0 kr. Løsningen skiller mellom krevd, varslet og ikke krevd. | gjenstår, **uten test** |  |
| EB-135 | Et fristkrav i en sak som bestrider noe om fristen, telles som et eget antall, ikke blant fristkravene. | gjenstår, **uten test** |  |
| EB-138 | Rapporten viser hver sak og hver endringsordre for seg, og sakene løsningen ikke forstår, bare med tittelen. Den har summer for hele prosjektet og for hver gruppe. | gjenstår, **uten test** |  |
| EB-150 | Forsering etter punkt 33.8 er en egen sak der totalentreprenøren varsler valget med antatt kostnad, og krever vederlaget. Byggherren kan svare, og løsningen avgjør verken om avslaget var berettiget eller om kostnadsgrensen er overskredet. | gjenstår, **uten test** |  |
| EB-153 | Har en sak flere sammenfall om vederlaget eller fristen, står alle tallene i den samme cellen i Excel-fila, som en liste i tekst. Bare når det er ett tall, er cellen et tall det kan regnes med. | gjenstår, **uten test** |  |
| EB-02 | En endringsordre må ha en tittel på saken og en beskrivelse av endringen. | gjenstår |  |
| EB-03 | Den samme saken kan ikke stå to ganger i endringsordren. | gjenstår |  |
| EB-05 | Endringsordren sendes bare når brevet er likt det byggherren så i forhåndsvisningen. | gjenstår |  |
| EB-06 | En endringsordre kan sendes uten å omfatte noen sak, og uten poster. | gjenstår |  |
| EB-10 | En sak kan bare inngå i én endringsordre, også når totalentreprenøren bestrider noe i den. | gjenstår |  |
| EB-16 | Gjelder saken svikt eller et annet forhold som ikke er en endring, får den den faste teksten om at byggherren ikke mener at forholdet er en endring, også når saken ikke har noen post. | gjenstår |  |
| EB-19 | Byggherren må ta stilling til hvert krav i sakene endringsordren omfatter: Hver kravpost og hvert fristkrav inngår i en post eller avslås, også når det alt er sammenfall om kravet. Mangler noe, sendes ikke endringsordren, og løsningen sier hvilke krav som mangler. | gjenstår |  |
| EB-20 | Det er de gjeldende kravene byggherren må ta stilling til, ikke eldre versjoner eller krav som er trukket. Kravet om særskilt vederlagsjustering regnes for seg, ved siden av kravpostene. En post eller et avslag viser til en kravpost med ID-en til kravposten, og til den særskilte vederlagsjusteringen med ID-en til kravversjonen og et eget merke. | gjenstår |  |
| EB-21 | Byggherren trenger ikke ta stilling til et krav totalentreprenøren har godtatt at er avslått, når alt det kravet gjelder i en tidligere endringsordre, er avslått ved godtakelse. Posten i den tidligere endringsordren står. | gjenstår |  |
| EB-22 | Et krav kan bare inngå i én post, og ikke både i en post og et avslag. | gjenstår |  |
| EB-23 | Et fristkrav kan bare inngå i en post om fristen, og en kravpost om vederlag bare i en post om vederlag. | gjenstår |  |
| EB-24 | En post eller et avslag kan bare gjelde et gjeldende krav i sakene endringsordren omfatter. En post om særskilt vederlagsjustering gjelder bare krav om det. | gjenstår |  |
| EB-25 | Én post kan svare på flere krav, også fra flere saker og med ulik oppgjørsform. Posten har én oppgjørsform for alle. | gjenstår |  |
| EB-26 | Byggherren kan gi en post som ikke svarer på noe krav. Posten må da si hva den gjelder. | gjenstår |  |
| EB-27 | En endringsordre kan ennå ikke omfatte en sak der vederlagskravet har en post om rigg og drift i forlenget byggetid. | gjenstår |  |
| EB-28 | En post kan gi 0 kr eller 0 dager. Den er byggherrens tilbud og svaret på kravet, og ikke et avslag. Dager i en post kan ikke være under 0. | gjenstår |  |
| EB-29 | En post om vederlag er på fast sum, enhetspriser eller regningsarbeid. En post med fast sum må ha et beløp. De andre kan være uten. | gjenstår |  |
| EB-32 | Beløp og overslag i en post har hele øre. Brøkdeler av øre avvises og rundes ikke av. | gjenstår |  |
| EB-33 | En post om fristen har dagene for minst én frist, og kan gjelde andre frister enn kravet den svarer på. Den samme fristen kan ikke stå to ganger, og en registrert frist må finnes for prosjektet. Navnet og nummeret hentes fra prosjektets frister. | gjenstår |  |
| EB-35 | En post gjengir et sammenfall om dagene bare når den gjelder fristkravet i én sak og har de samme dagene for de samme fristene. Ellers er den byggherrens tilbud. En post for flere saker gjengir aldri et sammenfall. En post om vederlaget er alltid et tilbud, også når den har beløpet det er sammenfall om. | gjenstår |  |
| EB-37 | Brevet med endringsordren kaller postene V1, V2 og så videre for vederlag og F1, F2 og så videre for frist, i rekkefølgen de står i brevet. Et avslag har ikke noe navn. | gjenstår |  |
| EB-38 | Et fradrag er en post om vederlag under 0 kr, eller en post som er merket som fradrag uten beløp. Et avslag er aldri et fradrag. | gjenstår |  |
| EB-40 | Et fradrag i den særskilte vederlagsjusteringen må ha et beløp. | gjenstår |  |
| EB-41 | Et fradrag uten beløp kan ikke svare på en kravpost, med mindre kravposten bestrider et fradrag. | gjenstår |  |
| EB-43 | Svarer posten på et avslag som er bestridt, erstatter den både avslaget og posten avslaget lot stå, så bare den nye posten telles. | gjenstår |  |
| EB-44 | Byggherren kan også si at en post uten krav erstatter noe som er bestridt. Det må være bestridt i en av sakene endringsordren omfatter, og bestridelsen må fortsatt gjelde. Den samme posten kan ikke oppgi det samme to ganger. | gjenstår |  |
| EB-46 | Bestrider totalentreprenøren noe uten å ha sendt et krav mot det, må endringsordren ha en post som erstatter det. Den kan ikke avslå det, for det er ikke noe krav å avslå. | gjenstår |  |
| EB-47 | Avslår byggherren hvert krav mot det som er bestridt, står det som før. En post kan da ikke erstatte det i den samme endringsordren. Avslår byggherren bare noen av kravene, kan en post erstatte det. | gjenstår |  |
| EB-48 | Et avslag erstatter ingenting. Posten, fradraget eller dagene avslaget gjelder, står som før, og brevet sier det, så lenge ingen annen post i den samme endringsordren erstatter dem. | gjenstår |  |
| EB-49 | Det som erstatter et bestridt fradrag, må være et fradrag eller en post om vederlag med et beløp på 0 kr eller mer. Det nye fradraget kan være like stort som det gamle, mindre eller større, uansett hva totalentreprenøren krever. Regningsarbeid eller enhetspriser uten beløp kan ikke erstatte et fradrag, med mindre posten er et fradrag. | gjenstår |  |
| EB-50 | Er kravet mindre enn det bestridte fradraget, kan fradraget bare erstattes av et nytt fradrag. Det nye fradraget kan ha hvilket som helst beløp, også et større fradrag enn det som sto. Er kravet like stort eller større, kan det erstattes av en post på 0 kr eller mer. | gjenstår |  |
| EB-51 | Gjelder flere kravposter eller avslag det samme fradraget, regnes kravene mot fradraget samlet før størrelsen sammenlignes. | gjenstår |  |
| EB-52 | Et bestridt fradrag uten beløp erstattes i sin helhet: av et nytt fradrag uten beløp, av et fradrag med nettobeløpet, av en post på 0 kr eller mer, eller av et fradrag uten beløp sammen med en post med beløp. | gjenstår |  |
| EB-53 | Et fradrag med nettobeløpet som erstatter et bestridt fradrag uten beløp, står alene. Det kan ikke kombineres med en post til. | gjenstår |  |
| EB-54 | En endringsordre kan ikke gjøre opp noe i en tidligere endringsordre løsningen ikke kan tolke. | gjenstår |  |
| EB-55 | Tillegget er summen av de nye postene minus summen av postene de erstatter. Det regnes bare når alle er om vederlag og har beløp og samme oppgjørsform, også om enhetsprisene er justerte. Ellers sier løsningen at tillegget ikke kan regnes. | gjenstår |  |
| EB-56 | Tillegget regnes bare når hver ny post svarer på minst én kravpost, og bare på krav i sakene som bestrider det den erstatter. | gjenstår |  |
| EB-57 | Erstatter flere poster noe av det samme, regnes de som én gruppe med ett tillegg. | gjenstår |  |
| EB-58 | Tillegget står ved den siste posten i gruppen, i brevet og i rapporten. | gjenstår |  |
| EB-59 | Et bestridt avslag uten en post bak seg teller som 0 kr i tillegget og uenigheten. Sto det en post bak avslaget, teller beløpet i den. | gjenstår |  |
| EB-60 | Brevet med endringsordren sier for hver post hva den erstatter og i hvilken sak det er bestridt. Kan det regnes, sier det hva beløpet eller dagene blir, og forskjellen. | gjenstår |  |
| EB-61 | Dagene for den samme fristen i flere poster legges sammen før de sammenlignes med dagene som sto. En frist som bare står på den ene siden, regnes som 0 dager på den andre. | gjenstår |  |
| EB-63 | Etter brevet forstår løsningen bare at en sak bestrider noe i endringsordren. Alt annet gjør at endringsordren ikke forstås. | gjenstår |  |
| EB-64 | Viser en bestridelse til noe som ikke er en post eller et avslag i endringsordren, forstår løsningen ikke endringsordren. | gjenstår |  |
| EB-65 | Handlingene i en sak om krav kan ikke brukes i saken om endringsordren. | gjenstår |  |
| EB-67 | Kan løsningen ikke lese hvilken sak det gjelder, er saken ikke forstått. Den viser likevel hva den ikke kunne tolke, og hvilke brev som ikke er vurdert. | gjenstår |  |
| EB-68 | Løsningen må kunne lese både formatet den skriver, og de eldre formatene. En sak i et format den ikke kjenner, er ikke forstått. | gjenstår |  |
| EB-78 | Bestridelsen lagrer postene som står, med navnet, beløpet, oppgjørsformen, fradraget og dagene slik de var da den ble sendt. For et avslag er det posten avslaget lot stå. Senere regning bruker det som er lagret. | gjenstår |  |
| EB-79 | Et utsagn kan bare bestrides av én sak om gangen. En ny sak kan bestride det når den første bestridelsen er opphørt. | gjenstår |  |
| EB-80 | Har en ny endringsordre gjort opp det som er bestridt, kan bare posten eller avslaget i den nye endringsordren bestrides. | gjenstår |  |
| EB-81 | Et avslag og posten det lot stå, regnes som det samme. Bestrider én sak avslaget, kan en annen ikke bestride posten bak det. Det gjelder også to avslag i samme endringsordre som lot den samme posten stå. | gjenstår |  |
| EB-82 | En sak som bestrider et fradrag, bestrider bare fradraget. Det gjelder også når fradraget står bak et avslag som er bestridt. | gjenstår |  |
| EB-84 | Brevet med bestridelsen sier hva som er bestridt, med navnet på posten eller kravet avslaget gjaldt, og viser til brevet med endringsordren. Merkingen på det brevet er «Deres ref.». | gjenstår |  |
| EB-85 | En sak som bestrider noe i en endringsordre, kan bare ha krav om det den bestrider: vederlag når den bestrider noe om vederlag, og frist når den bestrider noe om fristen. Noe nytt sendes i en ny sak. | gjenstår |  |
| EB-86 | Bestrider saken bare den særskilte vederlagsjusteringen, kan den ikke ha kravposter om vederlagsjusteringen. | gjenstår |  |
| EB-87 | Bestrider saken bare vederlagsjusteringen, kan den ikke ha krav om særskilt vederlagsjustering. | gjenstår |  |
| EB-89 | Bestrider saken flere poster, sier totalentreprenøren hvilken post hver kravpost gjelder. Bestrider den bare én, gjelder kravposten den uten at de sier det. | gjenstår |  |
| EB-91 | Mot en post krever totalentreprenøren det posten skal bli. Mot et fradrag krever de det de vil ha i tillegg, som et beløp over 0 kr. | gjenstår |  |
| EB-92 | Er et krav lavere enn posten eller dagene som alt står, stopper løsningen sendingen og viser forskjellen. En frist i posten som kravet ikke nevner, regnes som krevd med 0 dager. Totalentreprenøren må rette kravet eller bekrefte at det skal være lavere. Et krav på det samme trenger ikke en bekreftelse. | gjenstår |  |
| EB-94 | Forskjellen mellom kravet og det som står, regnes ikke når kravet eller posten er uten beløp, eller når ingen post står. Kravet trenger da ikke en bekreftelse. | gjenstår |  |
| EB-96 | Har totalentreprenøren trukket kravpostene eller kravet om særskilt vederlagsjustering mot det de bestrider, kan de ikke kreve det på nytt i den samme saken. For fristen finnes ikke sperren: Et nytt fristkrav godtas, men bestridelsen virker ikke igjen. | gjenstår |  |
| EB-97 | Har totalentreprenøren godtatt at hele kravet mot det de bestrider, er avslått, kan de ikke kreve det på nytt i den samme saken. For fristen gjelder det hele fristkravet når kravet mot minst én post er avslått. | gjenstår |  |
| EB-98 | Trekker totalentreprenøren kravet mot det de bestrider, også i en ny versjon av kravet, opphører bestridelsen. I dag gjelder det alle poster i samme gruppe: vederlagsjusteringen, den særskilte vederlagsjusteringen eller fristen. En gruppe totalentreprenøren ennå ikke har sendt noe krav om, regnes ikke som trukket, og bestridelsen av den gjelder fortsatt. | gjenstår |  |
| EB-100 | Godtar totalentreprenøren at hele kravet mot en post er avslått, er posten ikke lenger bestridt, og den står. | gjenstår |  |
| EB-101 | Er forholdet fortsatt omtvistet når totalentreprenøren godtar avslaget på kravet, er posten fortsatt bestridt til forholdet er avklart. | gjenstår |  |
| EB-103 | For fristen er kravet mot en post avslått når byggherren avslår dagene for alle fristene i posten som kravet gjelder. Godkjenner byggherren dager for en frist i posten, er den fortsatt bestridt. | gjenstår |  |
| EB-104 | Svarer byggherren på en frist ingen av de bestridte postene har, teller svaret for alle de bestridte postene. Godkjenner de dager for den, er ingen av kravene mot postene avslått. Svarer byggherren ikke på noen av fristene i en post, avgjør hele svaret om kravet mot den er avslått. Uten noe svar om dager er ingenting avslått. | gjenstår |  |
| EB-105 | Svaret på fristkravet viser hvilke poster som står, og hva dagene i de andre blir. Et avslag på én frist lar dagene for den stå. Godkjenner byggherren dager for en frist i posten, blir en frist kravet ikke nevner, 0 dager. Er hele kravet mot posten avslått, står også de dagene. Er antallet dager ukjent for en frist, vises ingen endring. | gjenstår |  |
| EB-107 | Byggherren kan svare at posten eller fristen skal bli 0. Det er et nytt oppgjør og ikke et avslag. | gjenstår |  |
| EB-108 | Byggherren kan bare svare at noe skal bli 0 når kravet gjelder en post som står. For fristen må posten ha dager for den fristen. Ellers må de avslå kravet. | gjenstår |  |
| EB-109 | Mot et fradrag kan byggherren ikke svare 0 kr. Det er et avslag, fordi kravet er det totalentreprenøren krever i tillegg. | gjenstår |  |
| EB-110 | En ny versjon av kravet må ha med eller trekke hver kravpost fra forrige versjon. | gjenstår |  |
| EB-112 | En kravpost som er trukket, kan tas med igjen senere i den samme saken, med samme betegnelse. | gjenstår |  |
| EB-113 | En kravpost beholder betegnelsen gjennom alle versjonene. En ny kravpost får neste nummer etter det høyeste som er brukt i sporet. Trukne kravposter teller med, også fra et krav som er trukket eller falt bort. | gjenstår |  |
| EB-116 | Krever totalentreprenøren det byggherren godkjente, trekker det nye kravet postene eller fristene byggherren ikke godkjente. Løsningen ser også om det nye kravet ellers er likt det forrige. Rekkefølgen på postene teller ikke. | gjenstår |  |
| EB-117 | Svaret må ha én rad i utregningen for hver post byggherren har svart på, i samme rekkefølge, og like mange lag i hver rad som svaret ellers har. Ellers er saken ikke forstått. | gjenstår |  |
| EB-118 | Bare poster og avslag som ikke er erstattet, telles. Hver post som ikke er erstattet, telles med hele beløpet i endringsordren den står i. | gjenstår |  |
| EB-119 | Et bestridt avslag og posten bak det er begge erstattet når en ny post svarer på kravet, så ingenting telles to ganger. Avslår byggherren, telles posten som sto. | gjenstår |  |
| EB-120 | Summen av endringsordrene er alle postene med beløp, uansett om andre poster i den samme endringsordren er uten beløp. Fradrag med beløp trekkes fra. | gjenstår |  |
| EB-121 | Poster om vederlag uten beløp telles som et antall for seg, og fradrag uten beløp som et eget antall. De er ikke 0 kr. En post på 0 kr telles blant postene med beløp. | gjenstår |  |
| EB-122 | Overslag er ikke med i summene. Overslagene i poster uten beløp vises som en egen sum og et antall. | gjenstår |  |
| EB-123 | En endringsordre teller som en som gir fristforlengelse, når den har minst én post om fristen med mer enn 0 dager som ikke er erstattet. Dagene summeres aldri. | gjenstår |  |
| EB-124 | Summen av kravene er de gjeldende kravene med fast beløp, også når byggherren har svart. Kravposter uten fast beløp telles for seg, også når kravet ellers har et fast beløp. | gjenstår |  |
| EB-125 | Saker som inngår i en endringsordre, og krav som er trukket eller falt bort, er ikke med i summen av kravene. Er kravet falt bort, sier rapporten den første grunnen som passer: påberopelsen er trukket, avslaget på forholdet er godtatt, eller kravet er trukket for seg. Det gjelder også når saken inngår i en endringsordre. | gjenstår |  |
| EB-127 | En sak som bestrider noe i en endringsordre, er ikke med i summen av kravene eller antallet krav og varsler. Den står for seg. | gjenstår |  |
| EB-128 | Saken står for seg så lenge noe er bestridt. Er bestridelsen opphørt fordi kravet er trukket, regnes den ikke lenger blant sakene som bestrider. | gjenstår |  |
| EB-129 | Har totalentreprenøren godtatt at kravet er avslått, står saken fortsatt for seg, men posten er ikke lenger med i uenigheten. | gjenstår |  |
| EB-130 | Uenigheten er kravet minus det som står. Mot et fradrag er den det totalentreprenøren krever i tillegg. Den kan være negativ, og legges ikke til de andre summene. | gjenstår |  |
| EB-131 | Uenigheten kan ikke regnes når et krav eller en bestridt post er uten beløp, eller når det ikke er sendt et krav. Da telles saken blant dem der den ikke kan regnes, og ikke som 0 kr. | gjenstår |  |
| EB-132 | Uenigheten om vederlagsjusteringen og om den særskilte vederlagsjusteringen regnes hver for seg. Kan den ene ikke regnes, er den andre fortsatt med, og saken kan være i begge antallene. | gjenstår |  |
| EB-133 | Uenigheten er 0 kr når totalentreprenøren har godtatt svaret eller svaret stemmer med kravet, også når det som står, er uten beløp. Byggherren må fortsatt føre beløpet i en endringsordre. Er sammenfallet betinget fordi forholdet fortsatt er omtvistet, regnes uenigheten som før. | gjenstår |  |
| EB-134 | Uenigheten om et bestridt avslag regnes mot posten avslaget lot stå. | gjenstår |  |
| EB-136 | Kravet som vises sammen med postene det førte til, er bare den delen postene svarer på, ikke hele kravet. | gjenstår |  |
| EB-137 | En sak løsningen ikke forstår, er ikke med i noen av tallene. | gjenstår |  |
| EB-139 | Rapporten har ingen sum av svarene, av det partene er enige om, eller av dagene. Summene er beregninger og sier ikke hva partene har avtalt. | gjenstår |  |
| EB-140 | Et ukjent beløp vises som ukjent, og ikke som 0 kr. | gjenstår |  |
| EB-141 | En sak uten en sendt påberopelse vises i rapporten, men er ikke med i antallet krav, verken for prosjektet eller for en gruppe. | gjenstår |  |
| EB-142 | Sakene grupperes etter forholdet i påberopelsen. En endringsordre grupperes etter forholdet sakene den omfatter, har felles. Har de ulike forhold, står den under «flere forhold». | gjenstår |  |
| EB-143 | En endringsordre som ikke omfatter noen sak, står under «uten krav». Omfatter den en sak løsningen ikke forstår, står den under «flere forhold». | gjenstår |  |
| EB-144 | Raden for en endringsordre viser både summen i brevet og det som telles. En post som er erstattet, teller 0 kr, og viser til posten som erstatter den. Har ingen av postene om vederlag i brevet et beløp, er summen i brevet ukjent, mens det som telles, er 0 kr. | gjenstår |  |
| EB-145 | Raden for en post viser hvilke krav den svarer på, hva den erstatter, og hvilken sak som bestrider den nå. Det siste vises ikke lenger når bestridelsen er opphørt eller gjort opp. | gjenstår |  |
| EB-146 | Raden for en sak sier at påberopelsen er trukket, eller at avslaget på forholdet er godtatt, også når saken ikke har noe krav. | gjenstår |  |
| EB-147 | Raden for et krav uten svar viser datoen kravet ble sendt, og antallet kalenderdager til datoen for rapporten. Kan datoen ikke leses, vises ikke antallet. Er datoen etter rapporten, er antallet negativt. Inngår saken i en endringsordre, venter kravet ikke på svar. | gjenstår |  |
| EB-149 | Raden for en sak som inngår i en endringsordre, viser hvilken og datoen den ble sendt. Svarene i raden er dem som ble gitt før endringsordren. | gjenstår |  |
| EB-73 | En påberopelse sendt utenfor løsningen kan ikke legges til med en bestridelse. | faller | OV-U150 punkt 1 og 2: Et dokument endrer ikke utfallet, og en ny sak begynner med at påberopelsen sendes som brev. En påberopelse kan da ikke legges til, så sperren har ikke noe å gjelde for. |
| EB-93 | Et lavere krav som er lagt til fra utenfor løsningen, trenger ikke en bekreftelse. | faller | OV-U150 punkt 1: Et krav i et dokument endrer ikke utfallet, så unntaket fra OV-U143 har ikke noe å gjelde for. Sendes kravet som brev, gjelder bekreftelsen. |
| EB-115 | Et eldre krav som er lagt til i ettertid, har sine egne kravposter. En senere versjon kan ta dem med, men må ikke. | faller | OV-U150 punkt 1, som samler OV-U119: Et krav i et dokument er ikke et krav i sporet, så det finnes ingen kravversjoner utenfor rekken. |
| EB-148 | Har partene oppgitt hver sin dato for det samme kravet sendt utenfor løsningen, viser raden begge datoene, og hvem som oppga dem. Dagene regnes fra datoen som gjelder. | faller | OV-U150 punkt 1: Bare et krav sendt fra løsningen er et krav som kan være ubesvart, og det har én sendedato. Begge datoene for et dokument vises fortsatt i saken (DO-74). Kilden for regelen er opplysningen som faller etter DO-18. |
| EB-151 | Svarer byggherren på nytt etter en endringsordre på papir som er registrert som svar, sier brevet at endringsordren var det tidligere svaret. Løsningen sier ikke at den er erstattet eller falt bort. | faller | OV-U150 punkt 7: Papirordren er ikke svaret på forholdet, så det finnes ikke noe slikt tidligere svar. Vedtatt, men ikke bygget. Regelen finnes ikke i dagens kode. |
| EB-152 | Legges godtakelsen av avslaget til i ettertid, opphører ikke bestridelsen når totalentreprenøren har sendt et nytt krav mot posten en senere dag enn godtakelsen. | faller | OV-U150 punkt 1: En godtakelse som er lagt til, er et dokument uten virkning, så tilfellet oppstår ikke. Vedtatt, men ikke bygget. Regelen finnes ikke i dagens kode. |
| EB-102 | En godtakelse av avslaget gjelder også etter at totalentreprenøren har sendt et nytt krav, eller byggherren et nytt svar. Den siste godtakelsen om posten gjelder. | faller | EO-U76 punkt 1 og 4 og VS-U146 punkt 12: Bare godtakelsen av det siste svaret på det siste kravet teller (FO-19). Dagens regel er begrunnet i MM-U50. Verken feilkode eller feilinnføring. |

<a id="ut"></a>

### Varslene, innsigelsene og stillingen i saken (UT)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| UT-71 | Gir dagens regler et sendt svar en annen virkning enn brevet hadde, står brevet, og visningen sier bare at regelen er endret. | gjenstår, **uten test** |  |
| UT-92 | Totalentreprenøren kan ikke velge forsering når saken er med i en sendt endringsordre, også når avslaget på dagene ikke er godtatt. | gjenstår, **uten test** | Kan totalentreprenøren velge forsering når en endringsordre omfatter saken og de ikke har godtatt avslaget på dagene? FO-U10 punkt 1 nevner bare at avslaget ikke er godtatt, mens EO-U49 stenger saken. Regelen er en følge av at svaret ikke kan godtas i en stengt sak. Verken feilkode eller feilinnføring. |
| UT-111 | Kjedene for fristen har ledd med dagene for hver frist, men verken uenighet eller tillegg. | gjenstår, **uten test** |  |
| UT-112 | Leddene i kjeden står etter datoen brevene ble sendt. Et brev står alltid etter det det svarer på eller erstatter, også når datoen er den samme eller ukjent. Er flere ledd like klare, står det med ukjent dato først, og ved samme dato beholdes rekkefølgen de kom i. | gjenstår, **uten test** |  |
| UT-114 | Elementene i et dokument leses inn i sporene sammen med brevene. | gjenstår, **uten test** |  |
| UT-133 | Begge parter kan sende et innlegg om et dokument når som helst. Det endrer ikke utfallet. | gjenstår, **uten test** |  |
| UT-134 | Ingen dato en part oppgir, kan være senere enn brevet som oppgir den. | gjenstår, **uten test** |  |
| UT-135 | En sendt endringsordre som omfatter saken, stenger den for krav, svar, godtakelse, trekk og varsel. | gjenstår, **uten test** |  |
| UT-136 | Bestemmelsen i et sendt brev kan ikke endres. En feil bestemmelse i et brev fra løsningen rettes i et innlegg. | gjenstår, **uten test** |  |
| UT-137 | Et brev med varsler gjelder én sak. Varsler i flere saker sendes som ett brev for hver sak. | gjenstår, **uten test** |  |
| UT-05 | Ved regningsarbeid gjelder standpunktet etter punkt 34.4 de kravpostene svaret gjelder. En ny kravpost får ikke automatisk en tidligere innsigelse. | gjenstår |  |
| UT-06 | Etter punkt 34.3.3 kan byggherren gjøre innsigelse for bare noen av kravpostene som bygger på samme varsel. Et eget svar på varselet gjelder varselet alene. | gjenstår |  |
| UT-10 | Hvert svar har sin egen dato, også når byggherren gjentar en innsigelse. To svar sendt samme dag beholder hvert sitt brev, standpunkt og varselgrunnlag. Historikken viser svarene i journalrekkefølge. | gjenstår |  |
| UT-14 | Oppslaget over byggherrens tidligere svar i saken tar bare med standpunkter som ble meddelt i sendte brev. Hvert standpunkt har brev, dato, bestemmelse og det kravet, varselet eller de kravpostene det gjaldt. Også uttrykkelig «ingen innsigelse» er med. | gjenstår |  |
| UT-15 | En tidligere innsigelse fylles ikke ut i skjemaet. Byggherren velger på nytt, også når varselet er et annet enn før. | gjenstår |  |
| UT-16 | Innsigelsen for én kravpost gjelder ikke en annen kravpost med et annet varsel. | gjenstår |  |
| UT-17 | Et standpunkt uten innsigelse vises som meddelt bare når det sto i brevet. Det gjelder også et eget svar på et varsel. | gjenstår |  |
| UT-20 | Har byggherren svart på et krav i sporet til og med dagen brevet er sendt, kan de ikke lenger svare bare på varselet. | gjenstår |  |
| UT-26 | Bare et krav med posten for nedsatt produktivitet og forstyrrelser kan være varselet etter punkt 34.1.3. Et vederlagskrav uten den posten er ikke et slikt varsel. | gjenstår |  |
| UT-27 | Er påberopelsen sendt før det egne varselet etter punkt 32.2, er påberopelsen varselet byggherren svarer på. Ellers er det det egne varselet. | gjenstår |  |
| UT-32 | Når saken gjelder en endring, kreves ikke varsel etter punkt 34.1.2. Et krav uten eget varsel regnes da ikke som et varsel etter trekk. Et eget varsel i saken vises fortsatt. | gjenstår |  |
| UT-34 | Trekkes påberopelsen, faller varslene bort sammen med kravene og kan ikke brukes i et nytt krav. Trekkes bare kravet, står varslene. | gjenstår |  |
| UT-35 | Krav og svar som er falt bort, står for seg, og ingen regel leser dem i et nytt krav. | gjenstår |  |
| UT-36 | Oppslaget viser når totalentreprenøren ble klar over forholdet, når varselet ble sendt og når kravet ble sendt, med kilden til hver dato. Det avgjør ikke om varselet kom i tide. | gjenstår |  |
| UT-38 | Har totalentreprenøren etter svaret oppgitt et varsel som er eldre enn det svaret gjaldt, sier visningen at svaret gjaldt et annet varsel. Svaret står med virkningen det hadde. Et varsel som var kjent før svaret, en rettet dato og et varsel sendt fra løsningen etter svaret gir ikke merket. | gjenstår |  |
| UT-39 | Det siste kravet i sporet er det gjeldende. Et nytt krav er ubesvart i sin helhet, også når det er uendret eller har fått en ny kravpost, og selv om byggherren har svart på det forrige. | gjenstår |  |
| UT-40 | Et svar bare på varselet gjør ikke kravet besvart. Et nytt svar på et varsel erstatter bare det forrige svaret på det samme varselet. | gjenstår |  |
| UT-41 | Byggherrens siste svar er svaret på den siste versjonen av kravet de har svart på, og ikke svaret som sist ble lagt til. Et svar som er erstattet, regnes ikke med. | gjenstår |  |
| UT-42 | Forholdet, vederlaget og fristen har hvert sitt svar, også når de står i samme brev. | gjenstår |  |
| UT-47 | Et svar på vederlag eller frist står med svaret på forholdet som gjaldt da brevet ble sendt. Står svaret på forholdet i samme brev, er det det som gjelder. Et senere svar på forholdet endrer ikke det brevet sa. | gjenstår |  |
| UT-49 | Totalentreprenøren kan bare godta byggherrens siste svar, og bare når det gjelder det gjeldende kravet. | gjenstår |  |
| UT-50 | Unntak: Byggherrens siste avslag på forholdet kan godtas også etter en ny versjon av påberopelsen. En godkjenning med innsigelse kan ikke det. | gjenstår |  |
| UT-52 | Godkjenner byggherrens siste svar hele kravet, registrerer løsningen sammenfall uten at totalentreprenøren godtar svaret. Det leses av det brevet sa. | gjenstår |  |
| UT-53 | Har byggherren svart på nytt, bygger løsningen på det nye svaret. En tidligere godtakelse av eller et tidligere sammenfall om et annet svar vises ved det svaret, og løsningen avgjør ikke om det står. | gjenstår |  |
| UT-54 | Visningen sier om byggherrens gjeldende svar stemmer med eller avviker fra svaret som ble godtatt før. Den sammenlikner bare svar på det samme kravet. | gjenstår |  |
| UT-55 | Svaret på vederlag eller frist er subsidiært når byggherren har avslått forholdet eller har en innsigelse etter punkt 32.2. Det leses av svaret på den påberopelsen svaret ble regnet mot, eller en senere som er besvart. Venter en ny påberopelse på svar, gjelder svaret på den forrige. | gjenstår |  |
| UT-56 | Et krav uten svar leses bare mot den siste påberopelsen. Er den ubesvart, er kravet ikke subsidiært, selv om den forrige ble avslått. | gjenstår |  |
| UT-57 | Svaret på et krav som falt bort, gjelder ikke et nytt krav. Det nye kravet er ikke subsidiært på grunn av det gamle svaret. | gjenstår |  |
| UT-58 | Svaret på forholdet viser datoen totalentreprenøren sist hadde opplyst da svaret ble gitt. En senere korrigering endrer ikke det. | gjenstår |  |
| UT-59 | Svaret på vederlaget viser når totalentreprenøren sist hadde sagt at de ble klar over utgiftene, da svaret ble sendt. En senere opplysning regnes ikke med. | gjenstår |  |
| UT-60 | Hvert spor har høyst én betegnelse. I sakslisten vises «Falt bort» når kravet faller bort med forholdet. Ellers brukes den første som passer av trukket, spesifisert krav etterspurt, venter på svar, pålegg frafalt, enige, byggherren har svart, varslet og ingen varsel eller krav. Ved siden av den kan sporet ha flere merker samtidig, for eksempel at det venter på svar, at sammenfallet er betinget eller uten virkning, at svaret er subsidiært, og at det ble godtatt etter akseptfristen. | gjenstår | kjerne/tester/bortfallet.test.ts: sakslisten merker begge kravene som falt bort først når saken avsluttes (MM-U78) |
| UT-61 | Er saken ikke forstått, har sporene ingen betegnelse, og visningen viser ingen krav, svar eller enighet. | gjenstår |  |
| UT-62 | «Trukket» vises når kravet eller påberopelsen er trukket, det var sendt et krav eller varsel i sporet, og ikke noe nytt er sendt. Et spor der ingenting er sendt, får ikke betegnelsen. | gjenstår |  |
| UT-63 | Er byggherrens forespørsel etter punkt 33.6.2 ubesvart, sier fristen det, men bare så lenge saken ikke er avsluttet eller med i en endringsordre. | gjenstår |  |
| UT-64 | Forespørselen etter punkt 33.6.2 kan ikke sendes når saken har et krav med dager. | gjenstår |  |
| UT-65 | «Byggherren har svart» vises når det gjeldende kravet er besvart, også når totalentreprenøren ikke kan godta svaret, og i en avsluttet sak. | gjenstår |  |
| UT-66 | «Varslet» vises bare når totalentreprenøren har varslet og ikke krevd i sporet. | gjenstår |  |
| UT-67 | Forholdet er «enige» når avslaget på det er godtatt, også når det ble godtatt etter en ny versjon av påberopelsen. | gjenstår |  |
| UT-68 | Har vederlaget eller fristen verken krav eller varsel, sier sporet det. Forholdet får aldri betegnelsen, og den vises ikke når totalentreprenøren har avsluttet saken. | gjenstår |  |
| UT-69 | Saken har en samlet betegnelse bare i fire tilfeller: Den er ikke forstått, påberopelsen er trukket, avslaget på forholdet er godtatt, eller kravene er avgjort. De prøves i den rekkefølgen. | gjenstår |  |
| UT-70 | Er kravene avgjort, sier statusen hva som har skjedd: Partene er enige om hvert krav, eller kravet er trukket. Den bruker ikke ordet «oppgjort». | gjenstår |  |
| UT-75 | Akseptfristen vises bare så lenge totalentreprenøren kan godta svaret: til det er godtatt, kravet er trukket eller fornyet, eller saken er avsluttet eller med i en endringsordre. | gjenstår |  |
| UT-76 | Senker byggherren i et nytt svar det de har godkjent for en kravpost eller en frist, viser løsningen det tidligere svaret, hva som er senket, og bestemmelsen med frist. Bare svar på det samme kravet sammenliknes, hver kravpost og frist for seg. | gjenstår |  |
| UT-77 | Det prinsipale og det subsidiære sammenliknes hver for seg. Har svarene like mange tilfeller, sammenliknes hvert, ellers bare det første og det siste. Et tilfelle uten beløp regnes som 0 i sammenlikningen. Det vises likevel som ukjent og ikke som 0. | gjenstår |  |
| UT-80 | Er saken ikke forstått, sier en merknad at et varsel med frist må sendes utenfor løsningen. | gjenstår |  |
| UT-82 | Har en part oppgitt når et brev ble sendt, men ikke når det ble mottatt, viser løsningen at mottaksdatoen mangler. Hver opplysning vises med parten som ga den. | gjenstår |  |
| UT-83 | Venter kravet på svar, viser løsningen dokumentene fra begge parter som gjelder sporet eller hele saken. Et dokument som er rettet, vises ikke. | gjenstår |  |
| UT-84 | Hver hendelse i journalen har én kilde: sendt herfra, partens opplysning eller dokumentasjon. Hendelsen som oppretter saken, er sendt herfra, og en hendelse løsningen ikke forstår, har ingen kilde. | gjenstår |  |
| UT-85 | Løsningen viser hva vurderingen bygger på, som hendelsene fra hver kilde. En rettet registrering og en retting som sier at brevet ikke hører til saken, er ikke med. | gjenstår |  |
| UT-86 | Om saken var avsluttet da et brev ble laget, leses av journalen før brevet, ikke av hele journalen. | gjenstår |  |
| UT-87 | Et krav står, og regnes med i nøkkeltallene, bare når saken er forstått, kravet ikke er falt bort, og saken ikke er med i en sendt endringsordre. | gjenstår |  |
| UT-88 | Et varsel uten krav telles for seg i nøkkeltallene. Det telles ikke når sporet har et krav, også et trukket, eller når saken er avsluttet, med i en endringsordre eller ikke forstått. | gjenstår |  |
| UT-89 | Sakslisten viser at det er varslet når saken har et varsel, også når betegnelsen for sporet er en annen. | gjenstår |  |
| UT-90 | Skjemaet sier at kravet er det første når sporet ikke har noe krav som står. Er det forrige kravet trukket, er det neste igjen det første. | gjenstår |  |
| UT-91 | Totalentreprenøren kan velge forsering når byggherren prinsipalt har avslått dager, og de verken har godtatt det svaret, avslaget på forholdet eller innsigelsen etter punkt 32.2. Avslår byggherren forholdet på nytt etter at saken er åpnet igjen, kan forsering velges til forholdet er godkjent. At byggherren har frafalt pålegget, hindrer ikke valget. | gjenstår |  |
| UT-93 | Varslene i sporet vises i rekkefølgen brevene står i journalen, med dagen de ble sendt og om totalentreprenøren har oppgitt datoen. Et varsel et krav viser til, vises også når det senere falt bort. | gjenstår |  |
| UT-94 | Tidslinja for vederlaget viser hvert varsel med hvordan det er gitt: sendt fra løsningen, lagt til eller gitt med kravet. Den viser datoen etter rettingene, arbeidet og kravposten. Varslene står etter den datoen, og samme dag i rekkefølgen i journalen. Mangler varselet en beskrivelse av arbeidet, vises beskrivelsen i kravposten som viser til det. | gjenstår |  |
| UT-95 | Kravet vises som varselet for en kravpost med justerte enhetspriser eller regningsarbeid når posten verken viser til et varsel eller sto i en tidligere versjon av kravet. | gjenstår |  |
| UT-97 | Brevtråden viser det gjeldende kravet, det gjeldende svaret og et varsel som står alene. Et varsel som et krav har fulgt opp, og et eldre krav er ikke gjeldende. | gjenstår |  |
| UT-98 | Ved sammenfall viser tråden kravet og svaret som enige. Har totalentreprenøren godtatt svaret, er det svaret og godtakelsen, og kravet har da ingen tilstand. | gjenstår |  |
| UT-99 | Er sammenfallet betinget av at forholdet avklares, viser tråden brevene som gjeldende og ikke som enige. Et sammenfall uten virkning har ingen tilstand. | gjenstår |  |
| UT-100 | Hvert brev i tråden sier hvilket brev det svarer på, er besvart i, er erstattet av, godtar og er godtatt i. | gjenstår |  |
| UT-101 | Kravet i tråden venter på svar bare når betegnelsen for sporet sier det. I en sak som er med i en endringsordre, venter det ikke. | gjenstår |  |
| UT-103 | Er saken ikke forstått, er den avsluttet, eller er kravet falt bort, har brevene i tråden ingen tilstand. Relasjonene mellom dem står. | gjenstår |  |
| UT-104 | Sakslisten viser sakens siste brev: det med den seneste datoen, og ved samme dag det siste i journalen. Et brev lagt til regnes med, med datoen parten oppga at det ble sendt, ellers mottatt, ellers lagt til. | gjenstår |  |
| UT-105 | Et brev som er rettet, og et som ikke hører til saken, regnes ikke som sakens siste brev. | gjenstår |  |
| UT-106 | Linja i sakslisten har sakens tittel, forholdet som er påberopt, om saken er avsluttet, og for hvert spor kravet, varselet og betegnelsen. Er saken ikke forstått, har linja verken siste brev, kategori, krav eller svar. | gjenstår |  |
| UT-107 | Rapporten samler endringsordrene og kravene som gjelder det samme, i en kjede: et utsagn med det som erstatter det, og et krav med utsagnene det bestrider. Utsagn som bestrides samlet, står i samme kjede. Den samme saken kan stå i flere kjeder: vederlagsjusteringen, den særskilte vederlagsjusteringen og fristen følges hver for seg. | gjenstår |  |
| UT-108 | En sak som bestrider uten å kreve noe ennå, står i kjeden, også som grunnlag for endringsordren den tas med i. | gjenstår |  |
| UT-109 | Kjeden viser uenigheten så lenge et krav bestrider en post, og ellers tillegget den nye endringsordren gir. | gjenstår |  |
| UT-110 | Tillegget vises bare for poster som ikke selv er erstattet. Det regnes for hele gruppen som erstatter de samme postene, og avhenger ikke av hvilken post det står ved. | gjenstår |  |
| UT-123 | Varselet en kravpost viser til, må være etter samme bestemmelse som kravposten. | gjenstår |  |
| UT-124 | Skjemaet og kommandoen krever samme varselvalg for hver kravpost etter punkt 34.1.3, 34.3.3 og 34.4. Valget gjelder også når varselet er brukt før. | gjenstår |  |
| UT-125 | Varselet for en kravpost kan ikke være sendt en senere dag enn kravet. Samme dag godtas. | gjenstår |  |
| UT-126 | Svaret kan la være å si noe om varselet etter punkt 34.3.3 og 34.4, og «i tide» etter punkt 34.4 avvises når det ikke er noen innsigelse å gi opp. | gjenstår |  |
| UT-128 | Et eget svar på et fritt varsel krever en innsigelse nå eller i et tidligere brev i saken etter samme bestemmelse. Et eget svar etter punkt 34.3.3 kan også gis uten en tidligere innsigelse når byggherren svarer på justeringen. | gjenstår |  |
| UT-129 | Totalentreprenøren kan rette datoen for et varsel eller krav som er lagt til, også når saken er stengt. | gjenstår |  |
| UT-132 | Begge parter kan legge til dokumenter fra begge sider, også når saken er stengt eller avsluttet. Bare siden som la til dokumentet, kan rette det, og et dokument i feil sak rettes bort. | gjenstår |  |
| UT-25 | Et svar bare på et varsel regnes mot varselet og ikke mot et krav som kom etter svaret. | bygget | kjerne/tester/barevarselet.test.ts: svaret på et varsel før kravet gjelder varselet, og det senere kravet venter på svar (VS-U146 punkt 12 og 16)<br>kjerne/tester/barevarselet.test.ts: etter en ny kravversjon avvises fortsatt et eget svar på varselet kravet bygger på (VS-U163 punkt 2)<br>kjerne/tester/barevarselet.test.ts: en revisjon av varselsvaret avvises etter at kravet er sendt (VS-U163 punkt 2)<br>kjerne/tester/barevarselet.test.ts: etter svaret på kravet tilbys ikke svaret bare på varselet, og det avvises (punkt 33)<br>kjerne/tester/varselsvarv6.test.ts: tar imot svar før kravet og avviser etter kravet<br>kjerne/tester/varselsvarv6.test.ts: kan svare på varselet igjen etter trukket krav<br>kjerne/tester/varselsvarv6.test.ts: avviser svar på begge varslene kravposten bygger på og tar imot svar på et tredje (VS-U146 punkt 16)<br>kjerne/tester/varselsvarEtterTrekk.test.ts: trekket åpner for svar på varselet og et nytt krav sperrer for revisjon til det trekkes (VS-U146 punkt 16) |
| UT-74 | Godtar totalentreprenøren svaret etter akseptfristen, sier visningen det. Godtakelsen registreres likevel, og løsningen avgjør ikke hva den virker. | bygget | kjerne/tester/akseptfristen.test.ts: godtar TE svaret etter akseptfristen, sier brevet det, og visningen viser det ved enigheten (punkt 7 og designdelen)<br>kjerne/tester/akseptfristen.test.ts: en aksept senest den dagen fristen gjelder, sier ingenting om fristen (punkt 2 og 5, kontrollsak) |
| UT-102 | Har begge parter lagt til den samme korrespondansen, vises relasjonene i tråden ved den ene registreringen tråden viser. | bygget | src/lib/components/varden/__tests__/Korrespondansetraaden.test.ts: totalentreprenøren ser begge oppgitte datoer for svaret, datoen for kravet og snarveien til svaret<br>src/lib/components/varden/__tests__/Korrespondansetraaden.test.ts: er én lukket rad med delt ring, «av begge sider» og begge sendedatoene med siden som oppga dem (U-16) |
| UT-03 | Fristen for et varsel etter punkt 32.2, 33.4, 33.6.1, 34.1.2 og 34.1.3 regnes som den samme i hele saken. Etter punkt 33.6.2 følger den varselet, og etter punkt 34.3.3 og 34.4 følger den kravposten. Er varselet besvart uten at noen kravpost er nevnt, følger den varselet. En innsigelse følger med til en ny versjon av kravet når fristen er den samme. | faller | VS-U146 punkt 8, 9 og 12: Hvert varsel gjelder én ting, og byggherren tar stilling i hvert svar. Hva fristen regnes fra, står i tabellen i vedtaket som opplysning (V1–V8). |
| UT-04 | Er påberopelsen trukket, begynner fristen på nytt. Innsigelsen mot et varsel fra før trekket gjelder ikke det som sendes etterpå, heller ikke når kravet ble trukket for seg først. Trekkes bare kravet, begynner fristen ikke på nytt. | faller | VS-U146 punkt 20: Et trekk av påberopelsen avslutter saken. I den nye saken tar byggherren stilling til varslene på nytt, og svaret fra den gamle følger ikke med (punkt 10). |
| UT-08 | Gjør byggherren innsigelse mot et varsel de før har sagt at er i orden for en kravpost, er innsigelsen uavklart for den kravposten til de har tatt stilling. | faller | VS-U146 punkt 12: Det siste svaret gjelder alene, og byggherren kan gjøre en innsigelse for første gang i et senere svar. Det finnes ikke noe uavklart. |
| UT-19 | Visningen sier om hvilke kravposter brevet sa at innsigelsen for en annen kravpost ikke gjelder, lest av saken slik den var da brevet ble laget. | faller | VS-U146 punkt 12: Byggherren sier i hvert svar hvilke innsigelser de har. Skillet mellom å gi opp innsigelsen og at den ikke gjelder kravposten, faller (SV-10). Verken feilkode eller feilinnføring. |
| UT-28 | Er det egne varselet etter punkt 32.2 og en eldre påberopelse sendt samme dag, viser løsningen at rekkefølgen er ukjent. | faller | OV-U150 punkt 1 og VS-U146 punkt 9: En påberopelse lagt til virker ikke, og varselet velges ikke etter dato. |
| UT-31 | Et krav lagt til med eldre dato enn det siste kravet sammenliknes med varslene i saken og kan bli det første varselet. Et slikt krav lagt til etter svaret endrer ikke varselet svaret gjelder. | faller | OV-U150 punkt 1: Et krav lagt til er et dokument og virker ikke som krav (DO-02). Det kan være varselet bare når totalentreprenøren viser til det (VS-U146 punkt 10). |
| UT-33 | Saken har høyst ett varsel etter punkt 32.2, 33.4, 34.1.2 og 34.1.3. Er to varsler etter samme bestemmelse falt bort, holdes det første for seg så det ikke forsvinner. | faller | Saken kan ha flere varsler etter samme bestemmelse, og varslene blir en liste. Etter punkt 33.4 og 34.1.2 kan et nytt varsel sendes til saken er avsluttet eller stengt (VS-U163 punkt 1 og VS-U164), og etter punkt 34.1.3 kan nye utgifter varsles for seg (VS-U146 punkt 8 og V6). Punkt 5 i OV-U144 er erstattet av punkt 20 i VS-U146. |
| UT-37 | Datoene ved et svar lagt til leses slik de var kjent på dagen svaret er oppgitt sendt, uten en korrigering eller retting sendt etterpå. | faller | OV-U150 punkt 1: Et svar lagt til virker ikke. Et brev vurderes mot saken slik den er når det sendes. |
| UT-43 | Et krav lagt til med eldre dato enn det siste kravet erstatter det ikke, men leses utenfor rekken. Det prøves bare mot kravene sendt til og med samme dag. Rekkefølgen følger datoen som først ble oppgitt, også når datoen er rettet senere. Varselet for kravposten følger derimot den rettede datoen. Kravposter og frister i senere krav og i krav som er falt bort, holder fortsatt på betegnelsene og ID-ene sine. | faller | OV-U150 punkt 1: Et krav lagt til er et dokument og endrer ikke utfallet. |
| UT-44 | Et svar lagt til med eldre dato enn byggherrens gjeldende svar på kravet erstatter det ikke. Svaret utenfor rekken prøves mot de nyere svarene. | faller | OV-U150 punkt 1: Et svar lagt til er et dokument og endrer ikke utfallet (DO-02). |
| UT-45 | Et brev lagt til leses mot kravet og påberopelsen som gjaldt på dagen det er oppgitt sendt, også en påberopelse som senere falt bort. Et krav gjaldt også den dagen det ble erstattet, så to versjoner kan ha vært gjeldende samme dag. Må løsningen velge én av dem, velger den den siste. | faller | OV-U150 punkt 1: Bare brev virker, og et brev svarer på det siste kravet (punkt 3). |
| UT-46 | Et svar lagt til regnes med svaret på forholdet som gjaldt den dagen, også et svar utenfor rekken. Gjaldt flere samme dag, regnes det sist sendte med. | faller | OV-U150 punkt 1: Et svar lagt til virker ikke. Et svar fra løsningen regnes med det siste svaret på forholdet i journalen, som er en egen regel her. |
| UT-48 | Er to brev sendt samme dag, og er minst ett av dem lagt til, merker løsningen at rekkefølgen er ukjent. | faller | OV-U150 punkt 1: Rekkefølgen i journalen er rekkefølgen brevene er sendt i, og et dokument virker ikke. |
| UT-51 | En godtakelse lagt til kan bare gjelde et svar som sto på dagen den er oppgitt sendt. Et avslag på forholdet må også ha vært byggherrens siste den dagen. | faller | OV-U150 punkt 1: En godtakelse i et dokument endrer ikke utfallet (også EO-U76 punkt 2 faller). |
| UT-72 | Er svaret lest med en innsigelse fra et tidligere svar, tar sammenlikningen med dagens regler med den innsigelsen. | faller | VS-U146 punkt 12: Innsigelsene står i svaret selv. MM-U69 har ikke noe å gjelde for i et nytt svar. |
| UT-73 | Er det gjeldende svaret lagt til, sier visningen at vurderingen er løsningens ved registreringen. | faller | OV-U150 punkt 1 og 3: Et svar lagt til virker ikke, og svaret sendes som brev med hele skjemaet fylt ut (KA-U46 punkt 6 faller). |
| UT-79 | Er et element i et brev lagt til bevart uten virkning, sier en merknad det. | faller | OV-U150 punkt 1: Et dokument er alltid uten virkning, så det trenger ingen merknad. Verken feilkode eller feilinnføring. |
| UT-81 | Hadde totalentreprenøren sendt et krav om dager før forespørselen etter punkt 33.6.2, og kravet er lagt til senere, sier en merknad det. | faller | VS-U146 og OV-U150 punkt 1: Et krav i et dokument endrer ikke utfallet, og siste setning i VS-U88 punkt 4 og punkt 11 faller. Totalentreprenøren sier det selv i kravet. Verken feilkode eller feilinnføring. |
| UT-113 | Et krav, svar, varsel eller en godtakelse kan legges til med datoen den ble sendt, og virker da som et brev. | faller | OV-U150 punkt 1 og 3: Et dokument endrer ikke utfallet. Bare å legge til og rette dokumenter står. |
| UT-115 | Legger totalentreprenøren ved et tidligere varsel i kravskjemaet, skriver løsningen et eget varsel med den oppgitte datoen før kravet. | faller | VS-U146 punkt 10: Kravet viser til dokumentet som varselet, med datoen. Det skrives ikke noe eget varsel. |
| UT-116 | Byggherren kan svare bare på varselet også når et krav som står, selv er varselet. | faller | VS-U146 punkt 16: Bygger kravet på varselet, svarer byggherren på det i svaret på kravet. Er kravet trukket, kan de svare bare på varselet, se KO-21. |
| UT-117 | Et varsel eller krav med dato før datoen i påberopelsen avvises, og en korrigering avvises når den nye datoen er senere enn varselet. | faller | VS-U146 punkt 17: Et varsel fra før denne dagen avvises ikke. Skjemaet ber totalentreprenøren kontrollere datoene. For et krav: VS-U122 er samlet i OV-U150 og videreføres ikke. |
| UT-118 | En endringsordre byggherren har gitt på papir, kan legges til som svaret på forholdet. | faller | OV-U150 punkt 7: Den legges bare inn i skjemaet for ny endringsordre og er ikke et svar i saken. |
| UT-119 | Det samme dokumentet kan ikke være både varsel og krav, eller varsel to ganger. | faller | VS-U146 punkt 8: Et dokument kan være varsel etter to bestemmelser. Avvisningen i punkt 25 i VS-U96 faller uttrykkelig. |
| UT-120 | Påberopelsen kan ikke trekkes når byggherren har godkjent forholdet uten innsigelse. | faller | VS-U146 punkt 19: Bare en endringsordre som omfatter saken, eller at saken er avsluttet, sperrer trekket. |
| UT-121 | I eldre brev kan svaret på vederlaget eller fristen vise til et dokument med byggherrens svar på forholdet. Forholdet må ha vært ubesvart i løsningen ved sending. | faller | Byggherren sender det tidligere svaret som brev. Kontrollen står for eldre brev (SK-41). At et brev kan si når et standpunkt først ble gitt, er noe nytt (DO-50). |
| UT-122 | Et varsel med en dato etter at avslaget på forholdet ble godtatt, åpner saken igjen. | faller | VS-U146 punkt 20: Saken er avsluttet for godt. Vil totalentreprenøren ta forholdet opp igjen, starter de en ny sak. |
| UT-130 | En påberopelse med eldre dato kan legges til med sin egen opplysning om når pålegget ble mottatt. | faller | OV-U150 punkt 1: Siste ledd i MM-U59 punkt 10 faller. Bare en korrigering endrer datoen. |
| UT-138 | Har byggherren gjort innsigelse mot varselet etter punkt 34.3.3 eller 34.4 for én kravpost, står innsigelsen også i et svar bare på det varselet. Det gjelder selv om de før har sagt at varselet kom i tide. | faller | VS-U146 punkt 12 og 16: Innsigelsen er en del av hvert svar og følger ikke med fra et tidligere svar. Byggherren kan ikke svare bare på et varsel et krav som står, bygger på. |
| UT-01 | En innsigelse følger varselet fra svar til svar: Har byggherren sagt at varselet kom for sent, står innsigelsen i neste svar uten at de sier det på nytt. | faller | VS-U146 punkt 12: Byggherren tar stilling på nytt. En tidligere innsigelse etter samme bestemmelse utløser krav om valg, men følger ikke med i svaret. |
| UT-02 | Byggherren må ta stilling til en tidligere innsigelse når bare varselet eller bare det fristen regnes fra, er det samme som før. Passer flere tidligere innsigelser, gjelder det den som ble gitt først. | faller | VS-U178: Det er nok at byggherren har hatt en innsigelse etter samme bestemmelse i saken. Ingen innsigelse velges ut som den første. |
| UT-07 | Sier et senere svar «i tide» om varselet, er innsigelsen mot det gitt opp. Den kommer ikke tilbake når totalentreprenøren trekker kravet eller sender det på nytt. En innsigelse mot et annet varsel etter den samme bestemmelsen er ikke gitt opp. | faller | VS-U178: Løsningen avgjør ikke om en innsigelse er gitt opp. Det siste svaret avgjør utfallet. Eldre svar kan fortsatt velges etter trekk og nytt krav (UT-14). |
| UT-09 | Er innsigelsen gitt flere ganger mot det samme varselet, viser løsningen brevet og dagen den først ble gitt, og varselet den da gjaldt. En gjentakelse gir ikke ny dato. | faller | VS-U178 endrer LV-U119. Løsningen beregner ingen første dato. Hvert meddelt standpunkt har sitt eget brev og sin egen dato (UT-14). |
| UT-11 | Er innsigelsen og et senere «i tide» sendt samme dag, og er minst ett av brevene lagt til, er rekkefølgen ukjent. Innsigelsen står da. Svaret med «i tide» tas likevel imot og kan erstatte det forrige svaret. | faller | OV-U150 punkt 1: Bare brev endrer utfallet, og de har en kjent rekkefølge i journalen (DO-04). |
| UT-12 | Innsigelsene leses av svarene i rekkefølgen etter dagen de er oppgitt sendt, og samme dag i rekkefølgen i journalen. Et nytt svar som legges til sist, men er datert før svaret som ga opp innsigelsen, vekker derfor ikke innsigelsen igjen. | faller | OV-U150 punkt 1: Bare et brev endrer utfallet. Rekkefølgen i journalen er da rekkefølgen brevene er sendt i. |
| UT-13 | Et svar som ikke sier noe om varselet etter punkt 34.4, gir ikke opp en tidligere innsigelse. Den står. | faller | VS-U146 punkt 12 snur regelen: Et nytt svar erstatter hele det forrige, og innsigelsen står ikke når den ikke er med. Brevet sier at byggherren ikke har noen innsigelse mot varselet (VS-U179). |
| UT-18 | Løsningen viser innsigelser etter punkt 34.3.3 og 34.4 som ikke står mot noen kravpost i det gjeldende kravet, eller som byggherren må ta stilling til for en kravpost. Innsigelser fra før påberopelsen ble trukket, er også med. Er partene enige om kravet, er det ikke noe å ta stilling til. | faller | VS-U146 punkt 12 og VS-U178: Det siste svaret avgjør utfallet. Tidligere svar er tilgjengelige som kilder, uten en egen tilstand for uavklarte innsigelser (SV-10). |
| UT-21 | Et svar bare på varselet etter punkt 34.1.3, 34.3.3 eller 34.4 kan også ta stilling etter punkt 34.1.2, når varselet er det første etter den bestemmelsen, ikke når saken gjelder en endring eller når byggherren har svart på et vederlagskrav. | faller | VS-U146 punkt 8: Et varsel gjelder én ting etter én bestemmelse (DO-08). |
| UT-22 | Varselet svaret gjelder etter punkt 33.4, 34.1.2 og 34.1.3, er det tidligste løsningen kjenner: det første registrerte varselet eller det første kravet. Det er ett for hele kravet. | faller | VS-U146 punkt 9 og VS-U163 punkt 2 og VS-U164: Totalentreprenøren sier hvilke varsler etter punkt 34.1.3 hver kravpost bygger på. Etter punkt 33.4 og 34.1.2 viser kravet til alle varslene i saken. Kravet er selv varselet når det ikke viser til et annet, eller når totalentreprenøren sier det. |
| UT-23 | Er et varsel og et krav datert samme dag, eller mangler kravet en dato, gjelder varselet foran kravet. Mangler bare varselet en dato, gjelder kravet. Er to varsler datert samme dag, eller mangler ett av dem en dato, gjelder det første i journalen, og et uttrykkelig varsel etter punkt 34.1.2 går foran de andre. | faller | VS-U146 punkt 9: Totalentreprenøren velger varselet, og datoen avgjør ikke hvilket det er. |
| UT-24 | Retter totalentreprenøren datoen for et varsel, avgjør den rettede datoen hva som er det første varselet i et nytt svar. | faller | VS-U146 punkt 9 og 11: En rettet dato endrer ikke hvilket varsel kravet bygger på (DO-32). |
| UT-29 | Et varsel etter punkt 34.1.3, 34.3.3 eller 34.4 regnes også som varselet etter punkt 34.1.2 når det kom først. Det gjelder også når ingen kravpost viser til varselet. | faller | VS-U146 punkt 8: Et varsel gjelder én bestemmelse. Totalentreprenøren kan selv vise til det samme brevet etter en annen bestemmelse, og da er det to varsler. |
| UT-30 | Brevet med et varsel etter punkt 34.1.3, 34.3.3 eller 34.4 sier at det også er varselet etter punkt 34.1.2. Det sier det ikke når det varselet alt er gitt, eller står uttrykkelig i samme brev. | faller | VS-U146 punkt 8: Brevet sier hva varselet gjelder, og hvert varsel gjelder én bestemmelse. |
| UT-78 | Har saken et dokument løsningen ikke vurderer, sier en merknad at saken har dokumentasjon som ikke er sendt herfra. Er kravene avgjort, står setningen i statusen i stedet. Et varsel eller en endringsordre uten virkning teller ikke med. Sakslisten har det samme merket, også når saken ikke er forstått. | faller | OV-U150 punkt 4: Merknaden og setningen i statusen er erstattet av lista over det som ikke er sendt som brev, se SK-167. |
| UT-96 | Tidslinja viser varselet etter punkt 34.1.3, 34.3.3 eller 34.4 også under punkt 34.1.2 når det er det første. | faller | VS-U146 punkt 8: Et varsel gjelder én bestemmelse. |
| UT-127 | Et nytt svar må gjenta en innsigelse som står, eller gi den opp uttrykkelig. | faller | VS-U178: Byggherren tar stilling på nytt etter samme bestemmelse. Brevet sier om byggherren har en innsigelse, uten å avgjøre om en tidligere er gitt opp. |
| UT-131 | Varslene i ett brev fra løsningen står i ett spor, med høyst ett varsel etter punkt 34.1.3. | faller | VS-U146 punkt 8, M5 og V6, og VS-U123: Varsler om vederlag og frist kan stå i samme brev, og nye utgifter kan varsles hver for seg. Se KO-39 og KO-40. At brevet gjelder én sak, står i UT-137. |

<a id="tk"></a>

### Brevet og blanketten (TK)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| TK-02 | Brevteksten sier bare det parten har sagt. Løsningens egne vurderinger står ikke der: at et standpunkt er uten virkning, at punkt 32.2 gjaldt, at svaret gir sammenfall, eller at noe «ikke er krevd», «ikke varslet» eller «ikke besvart». | gjenstår, **uten test** |  |
| TK-03 | Løsningen skriver bare tekst for brev den sender selv. Det som er skrevet eller sagt utenfor løsningen, får ingen brevtekst. | gjenstår, **uten test** |  |
| TK-12 | Gir dagens regler et standpunkt i det gjeldende svaret en annen virkning enn den frosne, sier visningen at reglene er endret. Utfallet følger fortsatt det frosne. | gjenstår, **uten test** |  |
| TK-20 | Et svar kan ikke sendes før byggherren har sagt om de har en innsigelse mot hvert varsel kravet bygger på. | gjenstår, **uten test** |  |
| TK-23 | Innsigelser etter punkt 33.4, 33.6.2 og 34.1.3 kan ha virkning for alle kategorier av forhold, også en endring. | gjenstår, **uten test** |  |
| TK-31 | Et svar der byggherren godtar oppgjørsformen, har ingen egen virkning av det i lagene. | gjenstår, **uten test** |  |
| TK-32 | Et standpunkt ingen innsigelse rammer, står sammen med det første laget i sporet og aldri under betegnelsen for et senere lag. | gjenstår, **uten test** |  |
| TK-74 | Et brev uten merking kan ikke nevnes i et nytt brev med den fulle omtalen, og da skrives ikke brevet. | gjenstår, **uten test** |  |
| TK-78 | Partene skrives fullt ut i brevet: totalentreprenøren og byggherren. | gjenstår, **uten test** |  |
| TK-79 | Datoer i brevet er kalenderdagen i Oslo og skrives med måneden som ord. | gjenstår, **uten test** |  |
| TK-107 | Endringsordren sier at en post «gjengir enigheten» i et tidligere brev. | gjenstår, **uten test** | «Felles» i OV-U150 og VS-U146 sier at løsningen ikke sier at partene er enige, mens EO-U49 punkt 21 og 25 bygger på en registrert enighet. Det er ikke avgjort om setningen kan stå fordi den er byggherrens utsagn (kartlegging 5, spørsmål 1). |
| TK-123 | Brevet som retter datoen for et varsel eller et krav, har en tittel som sier hvilket av dem det er. | gjenstår, **uten test** |  |
| TK-147 | Siden for fristkravet viser fristen etter forlengelsene partene er enige om, og hva den nye fristen blir med det kravet. | gjenstår, **uten test** |  |
| TK-148 | Varselet etter punkt 33.4, 34.1.2 og 34.1.3 er det første i saken og gjelder hele kravet. Saken har også bare én dato for når totalentreprenøren ble klar over utgiftene etter punkt 34.1.3. | gjenstår, **uten test** |  |
| TK-149 | En sak som inngår i en endringsordre, tar bare imot dokumenter, innlegg og rettinger av datoer. | gjenstår, **uten test** |  |
| TK-01 | Hvert krav, svar, varsel og annet utsagn parten sender i et brev, får sin egen del i brevteksten. Det som ikke står i teksten, er ikke meddelt. Kan et utsagn ikke uttrykkes, skrives ikke brevet. | gjenstår |  |
| TK-04 | Brevteksten lages når brevet skrives, og fryses med brevet. Et sendt brev vises og gjengis alltid med den frosne teksten, også når ordene i løsningen er endret siden. Endrede ord gjelder bare nye brev. | gjenstår |  |
| TK-05 | De faste ordene rundt brevteksten fryses også med brevet: hilsenen, ledetekstene i hodet og ledeteksten over partens begrunnelse. Visningen og PDF-en bruker de frosne ordene, ikke ordene i dag. Oppsettet kan følge dagens kode. | gjenstår |  |
| TK-07 | Brevet sendes bare når tittelen, merkingen, Deres ref., hodet, brevteksten, ledetekstene, ordene rundt teksten og inndelingen er lik det avsenderen så. Er noe endret siden forhåndsvisningen, avvises sendingen. Datoen er ikke med i sammenlikningen av ordene rundt blanketten. | gjenstår |  |
| TK-08 | Et dokument som leveres, gjengir den frosne teksten ordrett og i samme rekkefølge: hvert låst avsnitt og partens tekst. Bare mellomrom og linjeskift kan være annerledes. | gjenstår |  |
| TK-09 | Når et svar sendes, fryses virkningen hvert standpunkt hadde da, sammen med regelversjonen, linjen med byggherrens standpunkt og om svaret godkjenner hele kravet. Senere lesing bruker det frosne og ikke dagens regler. | gjenstår |  |
| TK-10 | Et svar på forholdet fryser også om varslingsplikten etter punkt 32.2 gjaldt for kategorien i påberopelsen svaret gjelder. | gjenstår |  |
| TK-11 | Regelversjonen fryses med svaret. Den endres når reglene eller sammensetningen av brevet endres, men ikke når bare ordene endres. | gjenstår |  |
| TK-14 | Godtar totalentreprenøren et svar, gjelder godtakelsen svaret slik det ble frosset, med alle standpunktene, regelversjonen og utfallet det ga da, også når reglene er endret mellom svaret og godtakelsen. | gjenstår |  |
| TK-16 | Skjemaet for svaret på forholdet sier på forhånd om svaret blir en endringsordre etter punkt 32.3, med de samme standpunktene og reglene som brevet fryses med. Et uferdig svar kjernen ikke kan lese, gir ikke merknaden. | gjenstår |  |
| TK-17 | Serveren regner ut resultatet av svaret selv, med de samme funksjonene som skjemaet. Er tallene i skjemaet ulike serverens, avvises svaret. Beløp sammenliknes i hele øre og dagene for hver frist, også antallet frister. | gjenstår |  |
| TK-18 | Et felt i vurderingene som kjernen ikke leser, gjør at svaret avvises. Det godtas aldri uten virkning. | gjenstår |  |
| TK-19 | En vurdering kjernen ikke har et standpunkt for, avvises og forenkles ikke til et annet standpunkt. | gjenstår |  |
| TK-24 | Hver innsigelse eller annen grunn med virkning i svaret på forholdet eller fristen åpner et nytt lag. Standpunktene etter den gjelder bare dersom grunnen ikke fører fram. | gjenstår |  |
| TK-25 | I fristen kommer standpunktene i denne rekkefølgen: varselet etter punkt 33.4, svaret på forespørselen etter punkt 33.6.2, om fremdriften ble hindret, antall dager etter punkt 33.6.1, og til sist dagene. | gjenstår |  |
| TK-26 | Svarene på forholdet kommer foran vederlaget og fristen: Er forholdet avslått, eller gjør byggherren gjeldende at varselet etter punkt 32.2 kom for sent, flyttes alle lagene i vederlaget og fristen ned med antallet slike grunner. Frafall av pålegget flytter ikke lagene. | gjenstår |  |
| TK-27 | Har byggherren en innsigelse etter punkt 33.4 eller 33.6.2, gjelder også standpunktet om at fremdriften ble hindret og «i tide» for de neste varslene bare dersom innsigelsen ikke fører fram. | gjenstår |  |
| TK-28 | Er forholdet avslått eller varselet etter punkt 32.2 bestridt, står også standpunktet om at fremdriften ble hindret, under den forutsetningen. Ellers har et «ja» til hindringen ingen egen virkning. | gjenstår |  |
| TK-29 | Mener byggherren at dagene etter punkt 33.6.1 kom for sent, gjelder først dagene byggherren måtte forstå, og dagene de ellers godkjenner, bare dersom innsigelsen ikke fører fram. Kom dagene i tide, har standpunktet ingen virkning uten en annen innsigelse foran. | gjenstår |  |
| TK-30 | Standpunktet om at en begrunnelse uten dager ikke er et svar på forespørselen etter punkt 33.6.2, åpner ikke noe lag og gir ingen følge. Står det etter en innsigelse etter punkt 33.4 eller 33.6.2, har det samme forutsetning som de andre standpunktene. | gjenstår |  |
| TK-33 | En innsigelse etter punkt 32.2, 33.4, 33.6.2 eller 34.1.2 som står først, og et svar om at fremdriften ikke ble hindret, avviser hele kravet uansett beløp og dager. | gjenstår |  |
| TK-34 | Innsigelser etter punkt 33.6.1, 34.1.3, 34.3.3 og 34.4 avviser aldri hele kravet. De begrenser dagene, utgiftene eller justeringen, og innsigelsen etter punkt 34.4 er bare en merknad. | gjenstår |  |
| TK-35 | Svaret gir sammenfall når det godkjenner hele kravet og ingen innsigelse eller annen grunn i første lag avviser det. For forholdet er det en godkjenning uten innsigelse etter punkt 32.2. | gjenstår |  |
| TK-36 | Et svar som godkjenner hele kravet, gir sammenfall med en gang, også når totalentreprenøren har godtatt et tidligere svar på det samme kravet. | gjenstår |  |
| TK-40 | Linjen med byggherrens standpunkt nevner grunnene og standpunktene i svaret i rekkefølgen etter lagene, også når svaret har flere innsigelser. Et standpunkt uten virkning er ikke en grunn i linjen. | gjenstår |  |
| TK-41 | Hvert lag får én betegnelse i linjen: prinsipalt for det første, subsidiært for det andre og videre subsidiært for alle fra det tredje. Har svaret bare ett lag og ingen innsigelse foran, brukes ingen betegnelse. | gjenstår |  |
| TK-42 | En innsigelse etter punkt 34.3.3 står ved kravposten den gjelder, ikke som grunn for hele svaret. En innsigelse etter punkt 34.4 har ingen følge og står ikke i linjen. | gjenstår |  |
| TK-44 | Brevet sier for hvert standpunkt som bare gjelder dersom en innsigelse ikke fører fram, hvilke innsigelser det er, og hvor i brevet de står. Forutsetningen har med både grunnene fra svaret på forholdet og innsigelsene i samme svar. | gjenstår |  |
| TK-45 | Et standpunkt som ingen innsigelse rammer, står uten forutsetning i brevet. | gjenstår |  |
| TK-46 | Svarer brevet på flere krav, står forutsetningen fra svaret på forholdet én gang, ved forholdet. Den gjentas bare i et spor som har sin egen innsigelse mot hele kravet. | gjenstår |  |
| TK-47 | Er forholdet besvart i et tidligere brev, bruker svaret på vederlaget og fristen forutsetningene fra det svaret. Er det besvart i samme brev, brukes det nye. | gjenstår |  |
| TK-48 | Svarer byggherren på vederlaget eller fristen uten å ha svart på gjeldende påberopelse, tar brevet forbehold om at forholdet ikke er besvart. Det gjelder også når en ny versjon av påberopelsen venter på svar, men ikke når pålegget er frafalt. | gjenstår |  |
| TK-49 | Forbeholdet om at forholdet ikke er besvart, står først i brevet, foran sammendraget og alle tall. | gjenstår |  |
| TK-50 | Har byggherren ingen innsigelse og har de heller ikke hatt en i et tidligere brev i saken etter samme bestemmelse, er brevet taust om varselet. Det gjelder også når dagene ble krevd etter punkt 33.6.1. Unntaket er eget svar om justering etter punkt 34.3.3. | gjenstår |  |
| TK-53 | Gjør byggherren innsigelse mot et varsel, sier brevet hvilket varsel det gjelder, etter hvilken bestemmelse, at det kom for sent, og følgen byggherren gjør gjeldende. | gjenstår |  |
| TK-55 | Har byggherren hatt en innsigelse i et brev i saken etter samme bestemmelse, sier brevet uttrykkelig når de ikke har noen. Det gjelder også en annen kravpost, et annet krav eller varsel og punkt 34.4. Brevet avgjør ikke om en innsigelse er frafalt. | gjenstår |  |
| TK-56 | En innsigelse for én kravpost i et brev gjør ikke i seg selv at brevet må si «ingen innsigelse» for en annen. Det avgjørende er om byggherren har hatt en innsigelse etter samme bestemmelse i et tidligere brev i saken. | gjenstår |  |
| TK-58 | Beskriver totalentreprenøren i varselet hvilket arbeid eller hvilken grunn det gjelder, gjentar brevene beskrivelsen når de nevner varselet, så flere varsler etter samme bestemmelse kan skilles. Det gjelder også en retting av datoen. | gjenstår |  |
| TK-59 | Et brev med krav eller varsler som ikke selv har påberopelsen, begynner med hvilken sak og hvilket forhold det gjelder. Svaret på en forespørsel kan stå uten den delen. | gjenstår |  |
| TK-60 | Kravet om vederlagsjustering og svaret oppgir beløp uten merverdiavgift, og brevet sier det: i teksten eller i hodet på en blankett med beløp. | gjenstår |  |
| TK-61 | Beløp i brevet skrives i kroner med ører når de finnes, avrundet til hele øre. Et beløp under null får minustegn. | gjenstår |  |
| TK-62 | En ny versjon av et krav sier hvilket brev som har den forrige versjonen. | gjenstår |  |
| TK-63 | Ved revisjon sier brevet at svaret er nytt og identifiserer brevet som rettes. Byggherren omtaler selv tidligere innsigelser i begrunnelsen. | gjenstår |  |
| TK-64 | Er kunnskapsdatoen etter punkt 34.1.3 oppgitt, gjengir brevet den som totalentreprenørens opplysning, både ved varselet og i svaret. | gjenstår |  |
| TK-65 | Totalentreprenøren oppgir eller endrer kunnskapsdatoen etter punkt 34.1.3 i et eget brev. Brevet sier den nye datoen, hvilket varsel den gjelder, og datoen som eventuelt var oppgitt før, med brevet den sto i. | gjenstår |  |
| TK-66 | Rettes datoen i påberopelsen, for eksempel når pålegget ble mottatt, sier brevet den nye datoen, den tidligere og brevet den sto i. | gjenstår |  |
| TK-67 | Retter totalentreprenøren datoen et varsel ble sendt, sier brevet den riktige datoen, hvilket varsel det gjelder, og datoen som var oppgitt eller rettet til før, med kilden. Brevet sier ikke hva rettingen fører til. | gjenstår |  |
| TK-69 | Et senere brev omtaler et dokument med den siste rettede datoen når alle varslene og kravene i det er rettet til den samme datoen. Ellers brukes datoen dokumentet ble lagt til med. | gjenstår |  |
| TK-70 | Bygger et krav på et varsel med rettet dato, sier kravet datoen som gjelder, og viser til brevet med rettingen. Har omtalen av brevet alt den rettede datoen, gjentas den ikke. | gjenstår |  |
| TK-71 | Kravet sier at brevet med det tidligere varselet er vedlagt, når alle vedleggene fra det følger med det nye brevet. | gjenstår |  |
| TK-72 | Et brev viser til et tidligere brev med merkingen som ble frosset på det, og datoen det ble sendt, også om kontraktens forkortelse er endret siden. | gjenstår |  |
| TK-73 | I en blankett kan brevet nevnes med bare nummeret i saken og datoen. Har to brev i saken samme nummer, eller er det et dokument, brukes den fulle omtalen. | gjenstår |  |
| TK-75 | Et dokument nevnes med parten, typen (brev, e-post, møtereferat eller dokument) og datoen det ble sendt, ikke dagen det ble lagt til. Et notat kalles et dokument. Har avsenderen gitt det en egen merking, brukes den. | gjenstår |  |
| TK-77 | Brevet omtaler saken med sakens kode og tittel, aldri med en teknisk ID. | gjenstår |  |
| TK-80 | Partens egen tekst kan stå for hele utsagnet, for hvert punkt, for hver kravpost og frist, og for en innsigelse som har et eget tall. Teksten settes under punktet den gjelder. | gjenstår |  |
| TK-81 | Partens egen tekst forsvinner aldri fra brevet. Gjelder den et punkt brevet ikke har, eller er det to tekster for samme punkt, avvises sendingen. Et utsagn uten punkter kan heller ikke ha tekst per punkt eller et forbehold. | gjenstår |  |
| TK-82 | Punktet om forholdet i svaret på vederlaget og fristen, akseptfristen, forbeholdet og sammendraget har ikke noe felt for begrunnelse. Forbeholdet har sitt eget felt. | gjenstår |  |
| TK-83 | Partens egen tekst står ordrett og er merket som partens begrunnelse, så den kan skilles fra den låste teksten. Løsningen tolker den ikke. Har punktet bare en overskrift, er overskriften ledeteksten, og beskrivelsen i endringsordren kalles ikke en begrunnelse. | gjenstår |  |
| TK-84 | Partens forbehold til kravet eller svaret står samlet sist i brevet, og bare når det finnes. Svarer brevet på flere krav, sier det hvilket krav eller varsel hvert forbehold gjelder, med beskrivelsen når to varsler er etter samme bestemmelse. | gjenstår |  |
| TK-85 | Vedleggene er en del av brevet og står med filnavnet, ikke en ID: i teksten, eller nummerert etter underskriften i en blankett. | gjenstår |  |
| TK-86 | Svarer byggherren med en endringsordre på en påberopelse, gjengis totalentreprenørens beskrivelse av forholdet fra påberopelsen, i begge brevformene. | gjenstår |  |
| TK-87 | Forespørselen etter punkt 33.6.2 nevner ikke byggherrens tidligere innsigelser av seg selv. Byggherren kan skrive en begrunnelse, og brevet har den ordrett. Skjemaet viser de tidligere svarene. «Vis til» setter inn en setning med bestemmelsen, brevet og datoen, som byggherren kan endre. | gjenstår |  |
| TK-91 | Godtakelsen sier hvilket svar totalentreprenøren godtar, og hvilket brev det står i. | gjenstår |  |
| TK-92 | Godtar totalentreprenøren et svar på vederlaget eller fristen som bare gjelder dersom byggherren tar feil om forholdet, sier brevet at de er enige i beløpet eller dagene, men ikke i standpunktet til forholdet. | gjenstår |  |
| TK-93 | Godtas et svar etter akseptfristen, sier brevet at godtakelsen er sendt etter datoen. Det sier ikke noe om virkningen. | gjenstår |  |
| TK-94 | Har svaret en akseptfrist, står datoen sist i svaret den gjelder, uten at brevet sier hva den betyr. | gjenstår |  |
| TK-95 | Trekker totalentreprenøren et krav, sier brevet hvilket krav det er, brevet det sto i, og beløpet eller dagene. Trekkes påberopelsen, sier brevet hvilken sak det gjelder, og at trekket ikke opphever et pålegg, en endringsordre, en utførelsesplikt eller byggherrens rettigheter etter en avtale. Brevet kaller ikke trekket et avkall. | gjenstår |  |
| TK-97 | Et innlegg viser til ett brev eller dokument og har deretter partens egen tekst. | gjenstår |  |
| TK-99 | Bestrider totalentreprenøren en post eller et avslag i en endringsordre, står det i brevet med påberopelsen av den nye saken. Brevet nevner hver post og hvert avslag, endringsordren og brevet den ble sendt i. | gjenstår |  |
| TK-100 | En endringsordre etter punkt 31.3 sendes som sitt eget brev i sin egen sak, med tittelen endringsordre og sakens kode. | gjenstår |  |
| TK-101 | Endringsordren har ett pålegg med byggherrens egen beskrivelse av endringen, og viser til sakene den omfatter med koden, tittelen og brevet med gjeldende påberopelse. En sak uten kode nevnes med tittelen. Brevet har pålegget først, så sakene, vederlaget og fristen. Følgene for SHA og kvalitet skriver byggherren i beskrivelsen. | gjenstår |  |
| TK-102 | Er forholdet i en omfattet sak ikke besvart eller avslått, sier endringsordren at byggherren er enig i forholdet, slik ordren beskriver og omfatter det. | gjenstår |  |
| TK-103 | Gjelder en omfattet sak svikt eller et annet forhold som ikke er en endring, sier endringsordren at byggherren ikke dermed mener at forholdet er en endring. Den nevner vederlag og frist bare når en post for saken gjelder det. | gjenstår |  |
| TK-104 | Hver post i endringsordren sier beløpet og oppgjørsformen, eller dagene for hver frist, og hvilke kravposter eller krav i hvilke saker den svarer på. Dagene summeres ikke. Et overslag nevnes som en opplysning og ikke et tilbud. | gjenstår |  |
| TK-105 | Et fradrag for arbeid som går ut, står som et fradrag i posten, med eller uten beløp. Et beløp under null regnes som et fradrag. Brevet skriver størrelsen på fradraget uten minustegn. | gjenstår |  |
| TK-106 | Postene er byggherrens tilbud, og endringsordren sier det. En post som gjengir en tidligere enighet om dagene, viser til brevet og er unntatt fra setningen om tilbudet. | gjenstår |  |
| TK-108 | Avslår byggherren et krav eller en kravpost i en omfattet sak, sier endringsordren det for hver av dem. | gjenstår |  |
| TK-110 | Erstatter en post en post eller et avslag totalentreprenøren har bestridt, sier brevet hva den erstatter, og i hvilken sak det er bestridt. | gjenstår |  |
| TK-111 | Brevet sier hva den bestridte posten, fradraget eller fristforlengelsen blir, og hvor mye mer eller mindre det er enn før. Det gjelder både en endringsordre, et krav og et svar, og brevet sier hvem som mener det. | gjenstår |  |
| TK-112 | Er både det gamle og det nye beløpet et fradrag, sier brevet om fradraget blir mindre eller større. Går et beløp over i et fradrag, sier brevet det. | gjenstår |  |
| TK-113 | Fører byggherren et bestridt fradrag på nytt med samme beløp i en endringsordre, sier brevet at det er det samme fradraget og ikke et nytt. | gjenstår |  |
| TK-114 | Erstatter flere poster samlet det samme, sier brevet hva det samlede oppgjøret blir, og hvilke utsagn summen gjelder. | gjenstår |  |
| TK-115 | Avslår byggherren hele kravet mot en bestridt post, sier brevet at posten, fradraget eller dagene står som før. Det gjelder både i en ny endringsordre og i et svar på kravet. Avslås bare en del, sier brevet hva posten blir. | gjenstår |  |
| TK-116 | Tittelen på brevet følger av det brevet inneholder og har sakens kode. Parten kan gi brevet sin egen tittel der løsningen tillater det. Titlene og opplysningen om hva de nevner, fryses med brevet. Tittelen i tråden kan være en annen enn tittelen på brevet, for eksempel når brevet svarer på flere krav, og den har ikke sakens kode. | gjenstår |  |
| TK-117 | Totalentreprenørens første brev i saken har tittelen påberopelse av forholdet, med det forholdet de påberoper. Har brevet også krav, nevner tittelen alle. | gjenstår |  |
| TK-118 | Tittelen på byggherrens svar nevner alle kravene brevet svarer på, med forholdet først, så vederlaget og så fristen. Svarene står i samme rekkefølge i brevet. | gjenstår |  |
| TK-119 | Svarer byggherren bare på et varsel, nevner tittelen og teksten varselet og ikke kravet. Er svaret etter punkt 34.3.3 uten standpunkt om fristen for varselet, regnes det som svar på det varselet. | gjenstår |  |
| TK-121 | Tittelen på brevet med et trekk skiller mellom trekk av hele påberopelsen og trekk av et krav om vederlag eller frist. | gjenstår |  |
| TK-122 | Brevet med en rettet dato i påberopelsen har en tittel som sier hvilken dato som er rettet. | gjenstår |  |
| TK-124 | Et brev med bare varsler har en kort tittel i tråden etter det varslene gjelder: én eller to typer nevnes, og ved tre eller flere nevnes vederlag og frist. Tittelen står i flertall når det er flere varsler av samme type. | gjenstår |  |
| TK-125 | Varsler brevet både om vederlagsjustering og fristforlengelse, står begge i tittelen. Punkt 34.1.2 nevnes ikke særskilt sammen med et annet varsel om vederlaget. | gjenstår |  |
| TK-126 | Brevet har avsenderens og mottakerens organisasjon, navn og part, prosjektet, datoen, merkingen og kopimottakerne i hodet. Mangler organisasjonen, står bare parten. Hodet fryses med brevet, og en endring av representantene gjelder bare nye brev. | gjenstår |  |
| TK-127 | Saksnummeret i byggherrens arkiv står under Vår ref. i byggherrens brev og under Deres ref. i totalentreprenørens brev. I en blankett står det i bunnteksten. | gjenstår |  |
| TK-128 | Hilsenen og underskriften står bare når avsenderens navn er kjent. Brevet har i dag alltid én underskriver uten stilling. | gjenstår |  |
| TK-129 | Bunnteksten har avsenderens postadresse med poststedet slik den var da brevet ble sendt. Det som mangler, utelates. | gjenstår |  |
| TK-130 | Deres ref. er merkingen på motpartens brev som dette brevet svarer på, godtar, bestrider eller viser til i et innlegg, i rekkefølge etter brevnummeret. Egne brev og dokumenter uten merking står ikke der. | gjenstår |  |
| TK-131 | Et svar på en forespørsel etter punkt 33.6.2 har forespørselens brev under Deres ref., også når svaret er et krav med dager. | gjenstår |  |
| TK-132 | En ny versjon av et krav viser under Deres ref. til byggherrens gjeldende svar på versjonen den erstatter. Har byggherren ikke svart på kravet, eller bare på varselet, står ingen kode. | gjenstår |  |
| TK-134 | Et varsel brevteksten ikke nevner, gir ingen kode under Deres ref. | gjenstår |  |
| TK-135 | Bestrider svaret varselet for en kravpost, og det står i et annet brev enn kravet, nevner brevet det brevet også, i teksten, i hodet og under Deres ref. Står det i samme brev som kravet, eller bestrides det ikke, nevnes det ikke for seg. | gjenstår |  |
| TK-136 | Hodet på blanketten sier hvilke av motpartens brev dette svarer på, og hva i hvert av dem det gjelder: påberopelsen, kravet, varselet eller svaret. Et varsel kalles ikke et krav. Et brev uten merking nevnes med parten og datoen. Hvert brev har én linje, også når dette brevet svarer på flere deler av det. Delene nevnes i rekkefølgen de har i det brevet. | gjenstår |  |
| TK-138 | Hodet på en påberopelse som bestrider en endringsordre, viser til endringsordren og brevet den ble sendt i, selv om den står i en annen sak. | gjenstår |  |
| TK-139 | Har brevet flere krav eller svar, begynner det med et sammendrag med én rad for hver del, med totalentreprenørens krav og byggherrens svar. Et brev med ett krav eller svar har ikke sammendrag. To svar på varsler etter samme bestemmelse får hver sin rad. Mangler en del i sammendraget, skrives ikke brevet. Sammendraget har ikke noe nummer blant delene. | gjenstår |  |
| TK-140 | Et brev har én form: er alle delene i blankettform, brukes den, og ellers den ordinære formen. Krav og svar kan bare sendes i blankettform. | gjenstår |  |
| TK-142 | Svarer byggherren på et brev med flere varsler, må de ta stilling til hvert varsel de svarer på, før svaret kan sendes. | gjenstår |  |
| TK-143 | Er vederlagskravet trukket eller falt bort, kan totalentreprenøren sende det på nytt, og skjemaet spør om posten bygger på varselet som alt er i saken, som første gang. | gjenstår |  |
| TK-144 | Et utkast som bygger på et krav som siden er trukket eller falt bort, kan fortsatt sendes: poster det skulle trekke, tas ut, og hver kravpost står bare én gang også når kravet er sendt på nytt. | gjenstår |  |
| TK-150 | En ny sak opprettes bare med en påberopelse av forholdet. Et annet utsagn, eller et krav i vederlaget eller fristen, avvises. | gjenstår |  |
| TK-151 | Ved opprettelsen av en sak avvises ukjente felt i det som sendes inn, også i varselet, med en melding om hvilke felt det er. | gjenstår |  |
| TK-152 | Sakstittelen og navnet på forholdet i den første påberopelsen er samme tekst. Tittelen må finnes og kan ikke begynne eller slutte med mellomrom. | gjenstår |  |
| TK-153 | Oppgir totalentreprenøren et tidligere varsel når saken opprettes, må dokumentet med varselet følge med og ligge ved påberopelsen. | gjenstår |  |
| TK-154 | Oppgir totalentreprenøren et tidligere varsel når saken opprettes, må de si hva slags dokument det er og datoen det ble sendt. | gjenstår |  |
| TK-155 | Er dokumentet med varselet rettet, viser de korte brevene om bytte av varsel og rettet dato til det rettede dokumentet, med punktnummeret, likt for alle sporene. Skjemaet viser til det samme. Et brev som er sendt før rettingen, er uendret. | gjenstår |  |
| TK-15 | Et lagret svar gjør at saken ikke kan leses når det frosne sammenfallet ikke stemmer med standpunktene og virkningene i samme brev. Et svar som godkjenner alt uten sammenfall, godtas likevel når det tier om et varsel eller ble lest med en tidligere innsigelse. | bygget | kjerne/tester/byggedel1.test.ts: et avslag lagret med sammenfall er ikke forstått; kontrollsak: slik kjernen skrev det<br>kjerne/tester/godtakelseavkrav.test.ts: SU-10: delvis svar godtas, fullt svar må godtas på nytt, trekk og nytt krav<br>kjerne/tester/kjerne.test.ts: innsigelse hindrer sammenfall selv ved 20 av 20 dager<br>kjerne/tester/sendtVederlag.test.ts: avslag på justering kommer før innsigelsen mot varselet (VS-U158, MM-U79)<br>kjerne/tester/sendtVederlag.test.ts: hel godkjenning står når et nytt svar krever standpunkt etter punkt 34.1.2 (MM-U79)<br>kjerne/tester/vederlagsutfall.test.ts: etter godtakelse må også en full godkjenning godtas på nytt (VS-U146 punkt 12) |
| TK-06 | Et brev i det eldste formatet mangler de frosne ordene rundt teksten, så de settes sammen med ordene i dag. | faller | Finnes bare på grunn av et gammelt lagret format (format 2). LV-U100 krever at ordene er frosset, og B-17 sier at det ikke finnes reelle hendelser. Verken feilkode eller feilinnføring. |
| TK-13 | Innsigelsene et svar ble lest med, fryses med svaret, så senere lesing ikke rekonstruerer dem. | faller | VS-U146 punkt 12 («Endret innhold» om LV-U118 og MM-U60): et nytt svar leses ikke med innsigelser det ikke nevner, så det er ingenting å fryse. VS-U146 endrer MM-U69. |
| TK-21 | En innsigelse om varselet etter punkt 32.2 har bare virkning når varslingsplikten der gjelder kategorien i påberopelsen. | faller | VS-U167: Byggherren kan gjøre innsigelsen når de mener at totalentreprenøren krever noe som skulle vært varslet, uten å si det. Skjemaet spør ikke om den der den ikke er ventet, men byggherren kan legge den til (svar 83 A). |
| TK-22 | En innsigelse om varselet etter punkt 34.1.2 har bare virkning når totalentreprenøren påberoper svikt eller et annet forhold byggherren har risikoen for, ikke en endring. | faller | VS-U167: Byggherren kan gjøre innsigelsen når de mener at totalentreprenøren krever noe som skulle vært varslet, uten å si det. Skjemaet spør ikke om den der den ikke er ventet, men byggherren kan legge den til (svar 83 A). |
| TK-37 | Et svar som ikke nevner en tidligere innsigelse, eller ikke tar stilling til om innsigelsen gjelder en ny kravpost, gir ikke sammenfall selv om det godkjenner hele kravet. | faller | VS-U146 punkt 12 og «Endret innhold» om GR-U34, GR-U38 og KA-U88: en innsigelse svaret ikke nevner, hindrer ikke sammenfall. |
| TK-39 | En innsigelse svaret bare leses med, får sitt eget lag foran dagene, foran den særskilte posten etter punkt 34.1.3 eller foran hele kravet, i den rekkefølgen den ville stått i svaret. | faller | VS-U146 punkt 12 og OV-U150 punkt 1: svaret leses ikke lenger med tidligere innsigelser. |
| TK-68 | Brevet kan rette datoen for et krav eller en påberopelse som er lagt til i saken, og sier da når det ble lagt til og med hvilken dato. En påberopelse kalles ikke et krav. | faller | OV-U150 punkt 1 og 2, og VS-U146 «Endret innhold» om MM-U59: et krav i et dokument har ingen virkning, så det er ingen sendedato å rette i et brev. |
| TK-88 | Forespørselen etter punkt 33.6.2 tar med innsigelsen etter punkt 32.2 når den står i siste meddelte standpunkt etter punktet. Har byggherren senere meddelt at de ikke har noen innsigelse, tas den ikke med. | faller | VS-U181: Forespørselen viser bare til det byggherren selv skriver (TK-87). |
| TK-89 | Avslaget på forholdet tas med i forespørselen bare når det gjelder gjeldende påberopelse. | faller | VS-U181: Forespørselen viser bare til det byggherren selv skriver (TK-87). |
| TK-90 | Et svar uten virkning regnes ikke med når forespørselen sier hvilke innsigelser byggherren fastholder. | faller | OV-U150 punkt 1 og VS-U146 «Endret innhold» om MM-U43: svar uten virkning kommer av brev som er lagt til (R:BR-09). Verken feilkode eller feilinnføring. |
| TK-96 | Brevet med trekket sier at det er avkall på kravet eller på alle krav i saken, også det byggherren har godkjent. | faller | KA-U97: Brevet sier hva som trekkes, ikke at trekket er et avkall (TK-95). |
| TK-98 | Et brev kan opplyse at et annet brev var eller ikke var en endringsordre etter punkt 31.3. En opplysning om sendedatoen kan ikke stå i et brev fra løsningen. | faller | OV-U150 punkt 1 og 7, og VS-U146 «Endret innhold» om HF-U36 punkt 7 og EO-U49: opplysningen skrives bare ved et svar som er lagt til, og en endringsordre på papir legges bare inn i skjemaet for ny endringsordre. Ingen kommando fra løsningen lager teksten i dag. |
| TK-109 | Endringsordren sier om endringen har konsekvenser for SHA, kvalitet eller annet, med byggherrens beskrivelse, når byggherren har svart på det. Ellers sier brevet ikke noe. | faller | EO-U79: Byggherren skriver følgene i beskrivelsen av endringen (TK-101). |
| TK-120 | Byggherren kan svare bare på varslene i et krav som står, og tittelen, hodet og skjemaet sier at svaret gjelder varslene i kravet og ikke kravet. Etter punkt 34.3.3 må byggherren da også ta stilling til justeringen. | faller | VS-U146 punkt 16: varslene et krav bygger på, besvares i svaret på kravet. Vil byggherren si fra før, sender de et innlegg (R:BR-05). |
| TK-133 | Brev med varsler som forespørselen etter punkt 33.6.2 sier kom for sent, står også under Deres ref. | faller | VS-U181: Forespørselen viser bare til det byggherren selv skriver (TK-87). |
| TK-137 | Hodet på en forespørsel etter punkt 33.6.2 sier at den gjelder varselet, ikke at den svarer på det. | faller | VS-U181: Forespørselen viser bare til det byggherren selv skriver (TK-87). |
| TK-145 | Krav, svar, godtakelser og varsler gitt utenfor løsningen kan legges til i saken med virkning fra dagen de ble sendt, og et eldre krav kan være varselet for en kravpost. | faller | OV-U150 punkt 1: bare et brev endrer utfallet. Et dokument kan fortsatt være varselet et krav viser til (VS-U146 punkt 10). |
| TK-146 | Byggherrens egen endringsordre kan legges til som svar på forholdet. | faller | OV-U150 punkt 7: en endringsordre på papir legges bare inn i skjemaet for ny endringsordre og er ikke et svar i saken. |
| TK-38 | Et svar som ikke sier noe om et varsel, leses med byggherrens innsigelse mot varselet fra et tidligere svar. For et svar som er lagt til, gjelder det også varselet for hele kravet. | faller | VS-U146 punkt 12 og OV-U150 punkt 1: Et nytt svar erstatter det forrige. Et dokument som legges til, endrer ikke utfallet. |
| TK-43 | Linjen sier at varselet kom for sent «som gjort gjeldende i et tidligere svar» når svaret selv ikke nevner innsigelsen. | faller | VS-U180: Byggherren omtaler tidligere svar i begrunnelsen. Omtalen avgjør ikke det nye standpunktet (VS-U146 punkt 12). |
| TK-51 | Svaret på forespørselen etter punkt 33.6.2 nevnes alltid i brevet, også når byggherren ikke har noen innsigelse mot det. | faller | VS-U146 V4 og VS-U178: Kravsvaret omtaler svaret på forespørselen når byggherren har en innsigelse nå eller har hatt en etter punkt 33.6.2 i et tidligere brev i saken (R:BR-13). |
| TK-52 | Etter punkt 34.4 står det i brevet at varselet kom i tide, også når byggherren ikke har hatt en innsigelse før. | faller | VS-U179: Etter en tidligere innsigelse etter punkt 34.4 sier brevet at byggherren ikke har noen innsigelse. Uten innsigelse nå eller før er brevet taust. |
| TK-54 | Har byggherren gjort den samme innsigelsen før, sier brevet det og viser til brevet der den først ble gitt. Kilden er selve innsigelsen når brevet bare har én slik, og ellers hele brevet. | faller | Etter VS-U178 og VS-U180 skriver byggherren selv om tidligere svar i begrunnelsen. |
| TK-57 | Viser kravposten til et annet varsel enn det den tidligere innsigelsen gjaldt, sier brevet at innsigelsen ikke gjelder varselet kravposten viser til nå. | faller | VS-U146 punkt 12 og VS-U178: Byggherren tar stilling til varselet kravet bygger på nå. Har de ingen innsigelse mot det, men har hatt en mot et annet varsel etter samme bestemmelse, sier brevet at de ikke har noen. |
| TK-76 | I eldre brev kan henvisningen til et tidligere svar på forholdet ha type og dato. Brevet sier da at henvisningen og forbeholdet ikke endrer det tidligere standpunktet. | faller | Den faste teksten er tatt ut av nye brev (BR-06). Den står som sendt i eldre brev. |
| TK-141 | Et tidligere varsel etter punkt 34.1.3, 34.3.3 eller 34.4 regnes også som varselet etter punkt 34.1.2 når det kom først, og skjemaet viser brevet. | faller | VS-U146 punkt 8 og 9: et varsel gjelder én bestemmelse, og totalentreprenøren viser selv til det samme brevet etter en annen (R:BR-08). |

<a id="sr"></a>

### Serveren: tilgang, saker, fullmakt og godkjenning (SR)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| SR-10 | Vet ikke serveren om brevet ble lagret, sier svaret at utfallet er usikkert, og at brevet skal sendes på nytt med samme kommando-ID. Er feilen kjent, sier svaret at ingenting er lagret. | gjenstår, **uten test** |  |
| SR-20 | Totalentreprenøren oppretter en KOE-sak og sender den første påberopelsen i én handling. Avviser kjernen påberopelsen, finnes ingen sak, ingen hendelse og ingen topic. | gjenstår, **uten test** |  |
| SR-26 | Saks-ID-en for en ny sak kommer fra skjemaet, fordi brevteksten bruker den. Er den brukt før, også i et annet prosjekt, avvises opprettelsen eller endringsordren. | gjenstår, **uten test** |  |
| SR-27 | En ny sak eller endringsordre avvises når prosjektet ikke har et topic-board i Catenda. | gjenstår, **uten test** |  |
| SR-28 | En påberopelse som bestrider en post eller et avslag i en endringsordre, må vurderes mot endringsordren. Serveren gir ikke kjernen endringsordren, så påberopelsen avvises alltid, og henvisningen i EO-saken skrives ikke. | gjenstår, **uten test** |  |
| SR-30 | En KOE-sak kan bare inngå i én endringsordre. Sendes to samtidig, avvises den siste, og meldingen sier hvilken sak og hvilken endringsordre det gjelder. | gjenstår, **uten test** |  |
| SR-33 | Har en annen sak fått nummeret før brevet sendes, sendes ikke brevet. Avsenderen må se over brevet med det nye nummeret og godkjenne det på nytt. | gjenstår, **uten test** |  |
| SR-36 | Mangler prosjektet kontraktsforkortelsen, sendes ikke brevet, fordi det ikke kan merkes. | gjenstår, **uten test** |  |
| SR-49 | Fristtabellen viser hver frist med datoen fra kontrakten, dagene i de sendte endringsordrene og datoen etter dem. Andre godkjente dager vises for seg, også når det er sammenfall om dem. | gjenstår, **uten test** |  |
| SR-70 | En pakke som er godkjent, returnert eller trukket, tar ikke imot flere handlinger, og godkjenneren får vite at den ikke lenger er åpen. | gjenstår, **uten test** |  |
| SR-82 | Har byggherren ikke svart på kravet som står, viser rapporten «Svar ikke registrert», med datoen kravet ble sendt og antall dager siden. Svaret på en tidligere versjon er ikke med. | gjenstår, **uten test** |  |
| SR-91 | Alle innganger krever innlogging, unntatt innloggingen selv og webhooken. Kan ikke sesjonen leses, får brukeren vite at innloggingen er utilgjengelig. | gjenstår, **uten test** |  |
| SR-107 | Medlemslista fra Catenda hentes på nytt når den er eldre enn 15 minutter. Grensen kan settes fra 1 til 60 minutter. | gjenstår, **uten test** |  |
| SR-121 | Bare en administrator i prosjektet kan hente medlemslista på nytt og gi eller ta bort leserollen, og leserollen kan bare settes for et annet aktivt medlem. | gjenstår, **uten test** |  |
| SR-127 | Sesjonen varer i høyst 7 døgn og utløper etter 24 timer uten bruk. Tidene kan settes i oppsettet, men høyst 30 døgn, og tiden uten bruk kan ikke være lengre enn levetiden. | gjenstår, **uten test** |  |
| SR-128 | Den som laster opp eller sletter et vedlegg, må være i nøyaktig ett team på siden sin. | gjenstår, **uten test** |  |
| SR-131 | Et vedlegg et brev eller dokument viser til, er del av saken og kan ikke slettes. | gjenstår, **uten test** |  |
| SR-132 | En fil kan være på høyst 15 MB og må ikke være tom, og den må ha et filnavn. Et filnavn som er tomt etter rensing, over 200 tegn eller har tegn brevet ikke kan vise, avvises. Rensingen tar bort stien, usynlige tegn og mellomrom for mye, og bytter andre tegn med understrek. Det må være minst én bokstav eller ett tall igjen. Det rensede navnet er det som står i brevet. | gjenstår, **uten test** |  |
| SR-133 | Programmer og skript kan ikke lastes opp, og innholdet i en PDF, et bilde, et Office-dokument eller en zip-fil må stemme med filtypen i navnet. En filtype løsningen ikke kjenner, godtas når innholdet ikke er et program. | gjenstår, **uten test** |  |
| SR-134 | Er vedlegget levert, ligger filen bare i Catenda og kan ikke lastes ned fra løsningen. | gjenstår, **uten test** |  |
| SR-148 | Har kontrakten saker, kan ikke et team flyttes til den andre siden eller fjernes, og Catenda-prosjektet og biblioteket kan ikke byttes. Navnet på totalentreprenøren kan bare endres når drift bekrefter at det er samme totalentreprenør. | gjenstår, **uten test** |  |
| SR-149 | Har kontrakten saker, kan en registrert sats for dagmulkten ikke endres, en frist kan ikke fjernes, og en frist med registrert sats kan ikke bytte type. Datoen, navnet og kontraktssummen kan rettes. | gjenstår, **uten test** |  |
| SR-150 | Kontraktsforkortelsen kan rettes til det første brevet er sendt, og er så låst. | gjenstår, **uten test** |  |
| SR-151 | En retting avvises når noen andre har endret opplysningen etter at drift leste den. | gjenstår, **uten test** |  |
| SR-161 | Godkjenner svaret alt i kravet, sier skjemaet at partene er enige uten at totalentreprenøren må godta svaret. | gjenstår, **uten test** |  |
| SR-164 | Dagene byggherren måtte forstå etter punkt 33.6.1, kan ikke være flere enn dagene de godkjenner ellers. Det finnes ingen nedre grense. | gjenstår, **uten test** |  |
| SR-166 | En innsigelse etter punkt 34.1.2, 33.4 eller 33.6.2 gjelder hele kravet. | gjenstår, **uten test** |  |
| SR-167 | Skjemaet sier bare ved innsigelsen etter punkt 33.4 at totalentreprenørens godtakelse omfatter innsigelsen. | gjenstår, **uten test** |  |
| SR-170 | Rettes datoen for et varsel som er lagt til, flyttes den også for kravet som viser til varselet. | gjenstår, **uten test** |  |
| SR-171 | Det motparten har sagt, kan bare legges til som dokumentasjon, uten hva det gjelder. | gjenstår, **uten test** |  |
| SR-172 | Siden for saken sier at det ikke er varslet, krevd eller svart når det ikke står i et brev kjernen kjenner. | gjenstår, **uten test** |  |
| SR-173 | Et nytt svar på det samme kravet er fylt ut fra det forrige svaret. | gjenstår, **uten test** |  |
| SR-174 | Et svar, et nytt svar og en godtakelse gjelder hele kravet i sporet og viser til ett svar. Bare det siste svaret kan godtas, unntatt byggherrens siste avslag på forholdet, som også kan godtas etter en ny versjon av påberopelsen. | gjenstår, **uten test** |  |
| SR-175 | Siden viser bare svaret på kravet som står. Et nytt krav er ubesvart til byggherren svarer på det. | gjenstår, **uten test** |  |
| SR-176 | Et beløp i vederlagskravet må være over 0 kr. | gjenstår, **uten test** |  |
| SR-177 | Byggherren oppgir aldri et beløp for justerte enhetspriser eller regningsarbeid. Justeringen de måtte forstå, beskrives i begrunnelsen. | gjenstår, **uten test** |  |
| SR-178 | Byggherren tar ett standpunkt til om fremdriften ble hindret, for hele fristkravet, mellom innsigelsene etter punkt 33.6.2 og 33.6.1. | gjenstår, **uten test** |  |
| SR-179 | Totalentreprenøren kan velge forsering når byggherren har avslått dager, uten å vente på en endringsordre. | gjenstår, **uten test** |  |
| SR-180 | Trekket vises når kjernen tilbyr det. | gjenstår, **uten test** |  |
| SR-181 | Bare siden som la til et dokument, kan rette det. | gjenstår, **uten test** |  |
| SR-182 | Har partene oppgitt ulik dato for det samme dokumentet, vises begge datoene med parten som oppga dem. | gjenstår, **uten test** |  |
| SR-184 | Byggherrens innlegg og svar på et varsel om forsering går ikke til godkjenning. | gjenstår, **uten test** |  |
| SR-185 | Verdien av en endringsordre for fullmakten er summen av postene, også dem som ikke svarer på et krav. En post som gjelder flere saker, telles én gang. | gjenstår, **uten test** |  |
| SR-186 | I verdien fullmakten regnes av, teller et avslag og et fradrag i en endringsordre 0 kr. En post som erstatter en bestridt post, teller med hele beløpet, ikke bare tillegget. I rapporten trekkes fradraget fra summen. | gjenstår, **uten test** |  |
| SR-187 | Er et krav varslet, men ikke sendt, må godkjenneren av en endringsordre ha ubegrenset fullmakt bare når endringsordren selv er svaret på forholdet, eller sendes sammen med det. Et trukket krav teller 0 kr. | gjenstår, **uten test** |  |
| SR-188 | Svarer ikke en endringsordre på papir på et krav, regnes fullmakten av totalentreprenørens krav. Er kravet uten beløp, må godkjenneren ha ubegrenset fullmakt. Sier den ikke noe om fristen, står dagene byggherren alt har godkjent i saken. | gjenstår, **uten test** |  |
| SR-189 | For hver post i en endringsordre på enhetspriser eller regningsarbeid uten samlet beløp oppgir byggherren et anslag over 0 kr, og fullmakten regnes av det. Et fradrag trenger ikke anslag. Uten anslag må godkjenneren ha ubegrenset fullmakt. | gjenstår, **uten test** |  |
| SR-190 | Gir byggherren et overslag i endringsordren, er det anslaget for fullmakten. Ellers står ikke anslaget i brevet og vises ikke for totalentreprenøren. Det godkjente anslaget lagres med godkjenningen, og endres anslaget, må brevet godkjennes på nytt. | gjenstår, **uten test** |  |
| SR-191 | Har byggherren sendt et annet brev som endrer forutsetningen for et svar som venter på godkjenning, blir svaret hos godkjenneren, som godkjenner det slik det nå er, eller returnerer det. Saksbehandleren får beskjed. Har totalentreprenøren endret eller trukket kravet svaret gjelder, går svaret tilbake til saksbehandleren. Er bare nummeret endret, godkjenner godkjenneren det på nytt. Er bare verdien av et svar i KOE-saken endret, blir brevet hos godkjenneren, som bekrefter det nye beløpet. | gjenstår, **uten test** |  |
| SR-192 | Endres verdien av en endringsordre som venter på godkjenning, eller en av postene i den, går den tilbake til saksbehandleren. Det gjelder også når den sendes sammen med svaret på forholdet. Innlegg og dokumenter i sakene stopper den ikke. | gjenstår, **uten test** |  |
| SR-193 | Sendes svaret på forholdet og endringsordren samtidig, godkjennes de samlet. Avvises godkjenningen, sendes ingen av dem. | gjenstår, **uten test** |  |
| SR-194 | Løsningen sender e-post til godkjenneren når et brev er lagt fram, og til saksbehandleren når det er returnert, stoppet eller sendt. E-posten har koden på saken, prosjektet, navnet på den andre og en lenke, men ikke tittelen, beløp eller innhold. En påminnelse sendes bare når noen velger det. | gjenstår, **uten test** |  |
| SR-195 | Totalentreprenøren kan for hvert brev velge en godkjenner. Det er et annet medlem på totalentreprenørens side, som bekrefter fullmakten uten beløp. | gjenstår, **uten test** |  |
| SR-196 | Totalentreprenøren kan velge godkjenning også for innlegg, varsler om forsering og brev som starter en ny sak. Brevet som sendes sammen med en registrering, kan ikke legges fram for seg. | gjenstår, **uten test** |  |
| SR-197 | Et brev fra totalentreprenøren som venter på godkjenning, går tilbake når teksten endres, byggherren svarer på nytt på det brevet gjelder, eller en endringsordre stenger saken. Godkjennes det, sendes det med det samme og har datoen det sendes. | gjenstår, **uten test** |  |
| SR-198 | Et svar på et varsel alene har ukjent verdi, også uten et gjeldende krav. Mangler et svar på et fristkrav antall godkjente dager for en frist i hovedstandpunktet, er det en feil. | gjenstår, **uten test** |  |
| SR-200 | Svaret på en ny sak viser til hendelsen med påberopelsen, men oppgir siste versjon av saken: 2, eller 3 når et tidligere varsel er lagt til i samme handling. Versjonen kan brukes i neste kommando. | gjenstår, **uten test** |  |
| SR-201 | Er ikke annet avtalt, er dagmulkten per hverdag 1 promille av kontraktssummen for en overtakelsesfrist, og minst 3 000 kr. For en dagmulktbelagt delfrist er den 1 promille av verdien av delen, og minst 1 500 kr. Er ingen sats registrert for fristtypen, er dagmulkten likevel ukjent. Løsningen bruker ikke standardsatsen av seg selv. | gjenstår, **uten test** |  |
| SR-02 | En handling med flere rader (et dokument eller varsel foran kravet) skrives i én transaksjon, hver rad med basens klokke for sin egen skriving. Avviser kjernen en senere rad, lagres heller ikke radene foran. | gjenstår |  |
| SR-06 | Handler et brev om flere saker, låses sakene i stigende saks-ID, og versjonen prøves i hver. En berørt sak som ikke finnes i prosjektet, avviser hele handlingen. | gjenstår |  |
| SR-07 | Den samme saken kan ikke være berørt to ganger i én handling, og hver berørt sak får høyst én henvisningsrad. | gjenstår |  |
| SR-19 | Har ikke saken et leveringsmål i Catenda når brevet sendes, avvises brevet, og ingenting lagres. Leveringsmålet prøves før saksversjonen, så avsenderen får den feilen også når saken er endret i mellomtiden. | gjenstår |  |
| SR-23 | Varslet totalentreprenøren etter punkt 32.2 før påberopelsen, skrives dokumentet som et eget varsel i versjon 3, etter påberopelsen, i samme transaksjon. Avvises det, finnes ingen sak. | gjenstår |  |
| SR-24 | Dokumentet med varselet etter punkt 32.2 må også ligge ved påberopelsen, og varselet må ha minst ett dokument. | gjenstår |  |
| SR-25 | Sakstittelen er også navnet på forholdet i den første påberopelsen, så påberopelsen kan ikke ha en egen tittel. Tittelen kan ikke være tom eller begynne eller slutte med mellomrom. | gjenstår |  |
| SR-29 | Byggherren sender en endringsordre i en ny EO-sak med en henvisning i hver KOE-sak den omfatter, i én transaksjon. Er en av sakene endret siden byggherren leste den, eller finnes den ikke i prosjektet, sendes ingenting. | gjenstår |  |
| SR-31 | Versjonene i kroppen må gjelde nøyaktig de sakene endringsordren omfatter. | gjenstår |  |
| SR-38 | Opplysningene i brevhodet er låst til brevet er lagret, så en samtidig endring gjelder først for neste brev. | gjenstår |  |
| SR-40 | Siden for saken viser hvem som står bak hver hendelse, for alle som kan lese saken. Feiler oppslaget av navnet, vises identiteten, og saken kan fortsatt leses. | gjenstår |  |
| SR-42 | Kan ikke lenken til saken i Catenda lages, vises saken uten lenke. | gjenstår |  |
| SR-43 | Sakslisten har én linje per sak med det kjernen regner ut av journalen, og sier hvilken endringsordre saken inngår i. Ingenting i lista er lagret som en oppsummering. | gjenstår |  |
| SR-45 | Et avtalt fast beløp per dag gjelder i stedet for promillen og minstebeløpet. | gjenstår |  |
| SR-47 | En frist som ikke er dagmulktbelagt, har ingen sats, uansett hva som er registrert for typen. | gjenstår |  |
| SR-48 | Promillen av beløpet rundes til nærmeste øre, og et halvt øre rundes opp. Promillen brukes med høyst fire desimaler. Avrundingen skjer før beløpet sammenliknes med minstebeløpet. | gjenstår |  |
| SR-55 | Et krav som er trukket eller falt bort, har verdien 0 kr. Et krav som ikke er sendt, kan ikke verdsettes. | gjenstår |  |
| SR-61 | Hverdagene telles fra datoen fristen har etter dagene som er avtalt eller godkjent i de andre sakene i kontrakten, også før endringsordren er sendt. | gjenstår |  |
| SR-63 | Uten anslag er verdien ukjent når byggherren godtar eller selv foreslår regningsarbeid eller justerte enhetspriser for en kravpost. Da må godkjenneren ha ubegrenset fullmakt. En post som venter på tilbud, eller der justerte enhetspriser bare godtas subsidiært, bidrar med 0 kr. Andre poster med fast beløp teller fortsatt med. | gjenstår |  |
| SR-66 | Alle i byggherrens kontraktsteam kan legge fram svarene i ett brev, med brevteksten og verdien, for én godkjenner, også en som er med i flere av byggherrens team. Godkjenneren er en annen enn saksbehandleren og er med i et av byggherrens kontraktsteam, ikke i et av totalentreprenørens og ikke med leserolle. Et svar som ikke er godkjent, kan ikke sendes. | gjenstår |  |
| SR-68 | En ny pakke kan bare erstatte en som er returnert eller trukket i samme sak, og en pakke kan bare erstattes én gang. | gjenstår |  |
| SR-75 | Den som er med i et team for totalentreprenøren i prosjektet, kan ikke godkjenne for byggherren. Har Catenda aldri svart for et av totalentreprenørens team, kan ingen velges eller godkjenne, og svaret sier at det ikke kan kontrolleres. | gjenstår |  |
| SR-78 | Køen viser bare svar som venter på brukeren, på tvers av prosjektene. Svarene i et prosjekt der brukeren ikke er på byggherrens side, er ikke med. | gjenstår |  |
| SR-84 | Tillegget når flere poster erstatter en tidligere samlet, står bare ved én av dem, og de andre viser hvor det står. | gjenstår |  |
| SR-89 | En sak kjernen ikke forstår, står i rapporten med koden og tittelen, uten tall, og er ikke med i summene. | gjenstår |  |
| SR-95 | Hver sak forespørselen viser til, i stien, i kroppen eller i en endringsordre, må være i prosjektet. Ellers er svaret «ingen tilgang», før kontraktsrollen avgjøres. | gjenstår |  |
| SR-120 | Brukeren ser bare prosjektene de er medlem av, og et inaktivt prosjekt står i lista som inaktivt. | gjenstår |  |
| SR-122 | Innlogging skjer bare gjennom Catenda, og samme person har alltid én brukerrad. | gjenstår |  |
| SR-136 | En topic totalentreprenøren lager i Catenda, oppretter en sak med tittelen på topicen. Topicen er ikke et varsel eller krav, og kommentaren på den sier det. | gjenstår |  |
| SR-138 | En topic av en annen type enn krav om endringsordre gir ingen sak, og topicen får en kommentar om det. | gjenstår |  |
| SR-139 | Har tittelen på topicen tegn brevet ikke kan vise, opprettes ikke saken, og kommentaren nevner tegnene. Rettes tittelen, prøves opprettelsen på nytt. Andre endringer av en topic behandles ikke. Hvert tegn nevnes med navnet eller tegnet og kodepunktet, høyst ti av dem, og så hvor mange andre det er. | gjenstår |  |
| SR-152 | Rettes en frist, står de andre opplysningene som før. Er den ikke lenger en dagmulktbelagt delfrist, fjernes verdien av delen. | gjenstår |  |
| SR-156 | Boardet får typene og statusene i oppskriften. Andre typer og statuser slettes når de ikke er i bruk. Et nytt board har alltid det faste navnet. | gjenstår |  |
| SR-165 | Spørsmålet gjelder varslene kravet bygger på. Byttes et varsel, gjelder det sendte svaret det gamle varselet til byggherren svarer på nytt. | gjenstår |  |
| SR-168 | Når totalentreprenøren godtar svaret, viser teksten bare innsigelsene i det svaret. | gjenstår |  |
| SR-199 | Svaret som venter på godkjenning, sendes ikke når kravet det gjelder, er endret, trukket eller falt bort, eller når totalentreprenøren har endret en dato som inngår i grunnlaget for svaret (se SR-203). Brevet som sendes, er det godkjenneren har lest, med fullmakten saken krever nå. Vedlegget i et svar som venter, kan ikke slettes. | gjenstår |  |
| SR-01 | Serveren vurderer hver kommando på nytt med kjernen mot journalen lest i skrivetransaksjonen. Avviser kjernen, skrives ingenting, og avsenderen får regelen og meldingen fra kjernen. | bygget |  |
| SR-03 | Radene foran det siste brevet i en handling kvitteres under en egen ID avledet av kommando-ID-en. Bare den siste raden kvitteres under handlingens egen ID, så et nytt forsøk får brevet handlingen gjelder. | bygget |  |
| SR-04 | Kommandoen avvises med versjonskonflikt når saken har fått en ny rad etter at avsenderen leste den. | bygget |  |
| SR-05 | Serveren låser saken før den leser journalen kommandoen vurderes mot, så to samtidige brev ikke vurderes mot den samme versjonen. | bygget |  |
| SR-08 | Et nytt forsøk med samme kommando-ID og samme innhold gir det første svaret uten å skrive på nytt, også når saken, teamet eller reglene er endret siden. Samme ID med et annet innhold avvises. | bygget |  |
| SR-09 | Summen som avgjør om innholdet er det samme, er uavhengig av rekkefølgen på feltene, men ikke av rekkefølgen i en liste. Den omfatter hvilken type handling det er, saken, versjonen avsenderen så, og hele kommandoen. For en ny sak omfatter den også saks-ID-en og varselet, og for en endringsordre versjonene av sakene. | bygget |  |
| SR-11 | Aktøren, siden, teamet, hendelses-ID-en og tidspunktet settes av serveren fra sesjonen og basens klokke. Raden avvises når den avviker fra det basen stempler. | bygget |  |
| SR-12 | Brevet regnes og dateres med basens klokke for skrivingen, ikke med klokka på serveren eller i nettleseren. Er tidspunktet mer enn 30 sekunder gammelt når raden skrives, prøves skrivingen én gang til med et nytt tidspunkt. | bygget |  |
| SR-13 | Kjernen får fristene i fristtabellen for prosjektet når den vurderer en kommando, så et fristkrav bare kan vise til registrerte frister. | bygget |  |
| SR-14 | Hver rad får versjonen av reglene og versjonen av utregningen den ble skrevet med, hver for seg. | bygget |  |
| SR-15 | En sak som ikke er skrevet av kjernen (første rad mangler format), finnes ikke, verken ved lesing eller skriving. | bygget |  |
| SR-16 | Har brevet et nytt vedlegg, bindes det til brevet i samme transaksjon. Kommandoen kan bare vise til vedlegg som alt er bundet i saken, eller som avsenderens eget team har lastet opp. | bygget |  |
| SR-17 | Jobbkjøreren vekkes når brevet er lagret, ikke før. Feiler vekkingen, står brevet, og leveringen tas i neste runde. | bygget |  |
| SR-18 | Er kontrakten inaktiv, avvises alle brev unntatt innlegg, og meldingen sier at et varsel med frist må sendes på en annen avtalt måte. Leserollen og vedleggene til en ny sak kan heller ikke endres. Et nytt forsøk på et brev som ble lagret mens kontrakten var aktiv, får likevel den første kvitteringen, og et innlegg kan ha vedlegg. | bygget |  |
| SR-22 | Bare totalentreprenøren oppretter en KOE-sak, og bare byggherren sender en endringsordre i en EO-sak. Serveren avviser den andre siden også om kjernen skulle godta kommandoen. | bygget |  |
| SR-32 | Saken får koden og det neste løpenummeret for koden i prosjektet når det første brevet fra løsningen sendes. Noe som bare er lagt til, gir ingen kode. | bygget |  |
| SR-34 | Brevkontrollen viser nummeret saken har eller vil få, og om det er tildelt. For en ny sak er koden KOE for totalentreprenøren og EO for byggherren. | bygget |  |
| SR-35 | Siden for saken og sakslisten viser koden først når saken har fått den. Bare den som kan sende i prosjektet, får vite at en sak uten kode vil få et foreslått nummer. | bygget |  |
| SR-37 | Brevhodet har opplysningene om avsenderen fra prosjektinnstillingene, motpartens representant og organisasjon som mottaker, og kopilista for avsenderens side. | bygget |  |
| SR-39 | Prosjektet gir navnene på partene og kontraktsforkortelsen til visningen, for hvert medlem. | bygget |  |
| SR-41 | Siden for saken viser for hvert brev om det er levert til Catenda, og om leveringen er stanset. Det samme gjelder hvert vedlegg i brevet. | bygget |  |
| SR-44 | Dagmulkten per dag er promillen av kontraktssummen for en overtakelsesfrist, og av verdien av delen for en delfrist. Er minstebeløpet høyere, gjelder det. | bygget |  |
| SR-46 | Er satsen en promille og kontraktssummen eller verdien av delen mangler, kan dagmulkten ikke regnes. Minstebeløpet eller kontraktssummen brukes ikke i stedet. | bygget |  |
| SR-50 | Fristtabellen for kontrakten kan leses av begge parter og av leserollen, og ikke av andre medlemmer. | bygget |  |
| SR-51 | Forlengelsene kjernen finner i alle sakene i prosjektet, brukes både i fristtabellen og i fullmakten: dagene i de sendte endringsordrene for datoen, og de godkjente dagene for fullmakten. For fullmakten holdes dagene i saken svaret gjelder, og i posten den bestrider, utenfor. | bygget |  |
| SR-52 | En sak kjernen ikke forstår eller ikke har skrevet, hoppes ikke over når fristene regnes. Den nevnes, og datoen etter forlengelsene er da ukjent. | bygget |  |
| SR-53 | Fullmakten regnes per spor. Et spor som besvares i brevet, har verdien i svaret. Et spor som ikke besvares, teller med totalentreprenørens krav, men bare når brevet godkjenner forholdet. Kravet teller da fullt ut, også når byggherren har svart på det i et tidligere brev. Har kravet en post uten fast beløp, er verdien ukjent. | bygget |  |
| SR-54 | Verdien av å avslå forholdet eller frafalle pålegget er 0. | bygget |  |
| SR-56 | Hovedstandpunktet og det subsidiære summeres hver for seg over vederlaget og fristen i hele brevet, og det høyeste gjelder. De legges ikke sammen. Har en del av svaret ikke noe subsidiært tall, teller hovedstandpunktet for den i begge summene. Et tilfelle mellom det første og det siste regnes ikke med. | bygget |  |
| SR-57 | Utregningen viser linjene fra det standpunktet som gir den høyeste verdien. Er verdien lik, vises det subsidiære standpunktet. Har bare det ene standpunktet dager som ikke kan verdsettes, vises det, fordi verdien der kan være høyest. | bygget |  |
| SR-58 | Kan noe i et av standpunktene ikke verdsettes, er verdien av brevet ukjent, og godkjenneren må ha ubegrenset fullmakt. Det som kan verdsettes, vises som et minstebeløp. | bygget |  |
| SR-59 | Verdien av dagene for en frist er satsen ganger hverdagene i forlengelsen. Søndager, helligdager og høytidsdager regnes ikke med. Gjelder kravet flere frister, verdsettes hver for seg, og summen gjelder. | bygget |  |
| SR-60 | Dager for en frist som ikke er registrert, ikke er dagmulktbelagt, mangler sats eller har ukjent dato, kan ikke verdsettes. Gjelder flere av grunnene, vises den første i denne rekkefølgen. 0 dager har alltid verdien 0 kr. En frist som ikke kan verdsettes, vises uten hverdager, sats og verdi, også når noen av dem er kjent, og med grunnen. | bygget |  |
| SR-64 | Verdien regnes i hele øre, rundet på samme måte som beløpene ellers. | bygget |  |
| SR-65 | Fristgrunnlaget for fullmakten leses når saksbehandleren legger fram svaret, når svaret, køen og listen i saken leses, og igjen når svaret godkjennes. Godkjenningene og brevene som kan endre dagene i en sak, går etter hverandre i en kontrakt, så en forlengelse i en annen sak er med i verdien. Et brev som ikke slipper til innen ti sekunder, er ikke sendt, og avsenderen får vite at de kan prøve igjen, men ikke hva brevet ventet på. | bygget |  |
| SR-67 | To brev fra byggherren kan vente på godkjenning i samme sak bare når de svarer på ulike spor. Ett felles spor sperrer hele det nye brevet, også på tvers av team. | bygget |  |
| SR-69 | Godkjenneren kan godkjenne eller returnere svaret. Godkjenneren bekrefter fullmakten verdien krever, og er den en annen når svaret godkjennes, sendes det ikke. Godkjenningen sender brevet med det samme. En retur har en grunn, og en kommentar på høyst 4000 tegn når noe må endres. Alle i byggherrens kontraktsteam kan trekke det. | bygget |  |
| SR-72 | Sender godkjenneren den samme handlingen på nytt, får de svar om at den er lagret. En annen handling, grunn eller kommentar enn den lagrede får svar om at svaret er lukket. Legges det samme svaret fram på nytt med samme kommando-ID, får saksbehandleren samme svar, og et annet svar med ID-en avvises. | bygget |  |
| SR-73 | Er godkjenneren ikke lenger med i et av byggherrens team, eller også med hos totalentreprenøren, kan de verken godkjenne eller returnere. Teamet må trekke svaret og legge det fram på nytt. | bygget |  |
| SR-74 | Godkjenneren har den samme tilgangen til saken som andre på byggherrens side. Alle i byggherrens kontraktsteam ser svaret mens det venter og etterpå, og vedleggene i det mens det venter, men ikke interne notater fra et annet team. | bygget |  |
| SR-76 | En godkjenner kan bare velges, og køen viser bare svar, i et prosjekt som er koblet og aktivt. | bygget |  |
| SR-77 | Medlemslista hentes på nytt når den er for gammel, før godkjenneren velges og før køen vises, fordi godkjenneren må være medlem. | bygget |  |
| SR-79 | Kan ikke teamene i ett prosjekt avklares, vises pakkene i de andre prosjektene, og svaret sier at lista ikke er fullstendig. | bygget |  |
| SR-80 | Rapporten for prosjektet, også Excel-fila, kan leses av begge parter og leserollen, og begge parter får de samme tallene. | bygget |  |
| SR-81 | Rapporten viser et ukjent beløp eller antall dager som ukjent, aldri som 0. Det gjelder både kravet, svaret og enigheten. | bygget |  |
| SR-83 | En post i en endringsordre som en senere post har erstattet, telles ikke i summen, men vises med hvilken post som erstattet den. | bygget |  |
| SR-85 | Fristene i kravet, svaret og enigheten kobles med ID-en og ikke navnet, så en frist som har fått nytt navn, står på én rad med det siste navnet og det gamle nevnt. | bygget |  |
| SR-86 | En frist som ikke lenger er med i kravet, vises for seg, er ikke med i summene og står ikke med «Svar ikke registrert». | bygget |  |
| SR-88 | Rapporten sier når tallene er regnet ut og med hvilken versjon av reglene, og veiledningen forklarer hver sum. | bygget |  |
| SR-90 | Hver inngang står i et register med prosjektrollen og kontraktsrollen den krever, eller en skriftlig begrunnelse for unntaket. En sti som ikke står der, finnes ikke. | bygget |  |
| SR-92 | En handling uten riktig CSRF-token avvises, og kontrollen skjer inne i autentiseringen. En utlogget bruker får vite at de må logge inn. | bygget |  |
| SR-93 | Prosjektet må oppgis i hodet på hver forespørsel. Mangler det, er prosjektet ukjent, og brukeren har ingen tilgang. Det finnes ikke noe standardprosjekt. | bygget |  |
| SR-94 | Prosjektet i stien og i kroppen må være det samme som prosjektet i hodet. | bygget |  |
| SR-96 | En henvisning til en sak eller en kropp med feil form avvises som ugyldig, men først etter at medlemskapet er bekreftet. | bygget |  |
| SR-97 | Brukeren må ha et aktivt medlemskap i prosjektet med høy nok rolle. Leserollen går foran rollen i Catenda og gir bare lesing. | bygget |  |
| SR-98 | Å sende brev, laste opp og lese vedlegg krever at brukeren er i et team på nøyaktig én side. Er brukeren med på begge sider eller ingen, eller mangler en av partene et registrert team, avvises handlingen. | bygget |  |
| SR-99 | Teamet føres på brevet bare når brukeren er i nøyaktig ett team på siden sin. Er de i flere, står brevet uten team. | bygget |  |
| SR-100 | Sakene, brevene, sakslisten og rapporten kan leses av dem som er i et team for en av partene, og av medlemmer med leserolle. Andre medlemmer ser dem ikke. | bygget |  |
| SR-101 | En kropp med ukjente felt avvises, også i innganger uten prosjekt. | bygget |  |
| SR-102 | En kropp over 1 MB, med ugyldig JSON, for mange nivåer, tegn som ikke kan lagres eller et tall som endres når det leses, avvises. Grunnen vises først etter tilgangskontrollen. | bygget |  |
| SR-103 | En avvist handling føres i tilgangsloggen med grunnen. Kan den ikke skrives, går grunnen til driftsloggen. | bygget |  |
| SR-104 | Avvisninger uten innlogget bruker og uten forsøkt identitet føres høyst én gang i minuttet per grunn, med antallet som ikke ble ført. Er identiteten kjent, føres alle. | bygget |  |
| SR-105 | Svarene fra serveren mellomlagres ikke i nettleseren og har faste sikkerhetshoder, og det samme gjelder sikkerhetshodene på filene fra nginx. | bygget |  |
| SR-106 | Oppslaget av Catenda for driften kan ikke nås fra løsningen partene bruker. | bygget |  |
| SR-108 | Kan ikke medlemslista hentes, brukes den lagrede for den samme koblingen, og partene kan handle som ellers. Uten en lagret liste får ingen tilgang. | bygget |  |
| SR-109 | Drift varsles når medlemslista som brukes, er eldre enn grensen som er satt, også når Catenda ikke har gitt noen feil. | bygget |  |
| SR-110 | Endres koblingen til Catenda-prosjektet, slipper ingen inn før en ny liste er hentet derfra. Lista hentes fra koblingen tilgangskontrollen leste, og avvises når koblingen er endret underveis. | bygget |  |
| SR-111 | En eldre medlemsliste skriver ikke over en nyere. Ble to lister hentet samtidig, hentes lista på nytt, høyst tre ganger. | bygget |  |
| SR-112 | Innloggingen gjør medlemskapet inaktivt i prosjekter brukeren ikke lenger er med i i Catenda. Er lista over prosjektene ufullstendig, endres ingenting, og innloggingen feiler. | bygget |  |
| SR-113 | Er rekkefølgen mellom to lister uavklart ved innloggingen, beholdes den lagrede lista, og brukeren logges inn. | bygget |  |
| SR-114 | Løsningen henter hvert femte minutt hvem som er i teamene til partene, og bruker den siste lista også når Catenda ikke svarer. Har jobben stanset, henter forespørselen lista selv. | bygget |  |
| SR-115 | Er den siste lista over teamene 72 timer gammel eller eldre, eller er den aldri hentet, vises ingenting, og ingenting kan sendes. Meldingen ber parten varsle på en annen måte når det haster. | bygget |  |
| SR-116 | Står en part ikke i lista, hentes den på nytt med en gang, med svaret fra en henting som begynte etter forespørselen, men høyst hvert halve minutt per person. Det gjelder også den som lager en topic. | bygget |  |
| SR-117 | Står en part ikke i lista og Catenda ikke svarer, får de vite at teamet ikke kan kontrolleres, og ikke at de mangler tilgang. | bygget |  |
| SR-118 | Et team Catenda ikke finner, regnes som tomt når Catenda svarer for alle de andre teamene. Ellers har teamet ikke noe svar, og den lagrede lista gjelder. | bygget |  |
| SR-119 | Bare én server henter lista for et prosjekt om gangen, og en henting som ikke ble lagret, prøves ikke igjen før det har gått to minutter. | bygget |  |
| SR-123 | Et innloggingsforsøk kan bare brukes én gang, innen ti minutter og i nettleseren som startet det. | bygget |  |
| SR-124 | Høyst 30 innlogginger i minuttet kan startes fra én adresse, og høyst 600 til sammen. | bygget |  |
| SR-125 | Starter brukeren innloggingen i løsningen, prøves først en innlogging uten side fra Catenda. Bare når Catenda sier at en side må vises, følger ett vanlig forsøk. En lenke fra et annet nettsted gir alltid den vanlige innloggingen. | bygget |  |
| SR-126 | Etter innloggingen kommer brukeren tilbake til siden de var på. Adressen må være en lokal side i løsningen, og den kontrolleres på nytt når den brukes. | bygget |  |
| SR-129 | Et vedlegg som ikke er sendt med et brev, finnes bare for teamet som lastet det opp. Når et brev viser til det, kan begge partene lese det, men ikke de som bare har leserollen. | bygget |  |
| SR-130 | Et vedlegg hentes og slettes bare i saken det ligger i. Finnes det ikke der, er svaret at det ikke finnes i saken. | bygget |  |
| SR-135 | Vedlegg til en sak som ikke er opprettet, kan bare lastes opp og slettes av totalentreprenøren. Byggherren avvises før filen leses. | bygget |  |
| SR-137 | En topic fra byggherren gir ingen sak, og topicen får en kommentar om hvorfor. Er forfatteren ukjent, uten entydig side, eller er det integrasjonen, blir den liggende uten sak. Typen og siden prøves før tittelen, så en topic fra byggherren får den kommentaren også når tittelen ikke kan vises. | bygget |  |
| SR-140 | En topic gir høyst én sak. Et nytt forsøk får saken som alt er opprettet, også når koblingen, boardet, medlemskapet eller teamet er endret siden, eller drift har startet behandlingen på nytt. | bygget |  |
| SR-141 | Finnes saken alt for topicen, får topicen ingen kommentar om at saken ikke er opprettet. | bygget |  |
| SR-142 | En topic i en inaktiv kontrakt gir ingen sak, også når kontrakten blir inaktiv under behandlingen. | bygget |  |
| SR-143 | Saken fra en topic lagres bare av jobbkjøreren som fortsatt har oppdraget, så to servere ikke behandler den samme. | bygget |  |
| SR-144 | En sak er åpen til den inngår i en endringsordre, eller totalentreprenøren har trukket påberopelsen eller godtatt avslaget på forholdet. En sak uten innhold, og en kjernen ikke forstår, regnes som åpen. Skjemaene, tråden og tallet drift ser, bygger på det. | bygget |  |
| SR-145 | Drift gjør kontrakten inaktiv bare når begge parter har bekreftet det skriftlig, og aktiv igjen når en av dem ber om det. Drift ser først antallet åpne saker, svar til godkjenning og brev som ikke er levert. | bygget |  |
| SR-146 | En kontrakt må ha minst ett team for hver part, det samme teamet kan ikke stå på begge sider, og teamene må finnes i Catenda-prosjektet. | bygget |  |
| SR-147 | Teamene registreres bare når drift har bekreftet at alle teamene for totalentreprenøren hører til den samme totalentreprenøren. | bygget |  |
| SR-153 | En kontrakt kan bare registreres med et bibliotek og en mappe som finnes i det samme Catenda-prosjektet, og boardet må også være der. | bygget |  |
| SR-154 | Basen prøver hele registreringen før noe endres i Catenda. Opprettes boardet og noe feiler etterpå, sier feilen hvilket board registreringen kan fullføres med. | bygget |  |
| SR-155 | Registreringen oppretter webhookene som mangler og slår på dem som er av, uten å lage dem to ganger. Statusen er ukjent til Catenda har svart. | bygget |  |
| SR-157 | Oversikten til drift merker en kontrakt som mangler parter, Catenda-prosjekt, board, mappe, team for en av partene eller webhooker. Kontraktssum, frister, representanter og saksnummer nevnes, men hindrer ikke bruken. | bygget |  |
| SR-158 | Forslaget til kontraktsforkortelse er forbokstavene i prosjektnavnet, høyst tre, og det første ledige nummeret fra 1. Småord som «og», «på» og «ny» hoppes over, Æ blir AE og Ø blir O, og andre aksenter fjernes. Har navnet bare ett ord, brukes de to første bokstavene. Forslaget begynner aldri med en dokumentkode i kontrakten. Gjør det det, får det en bokstav til. Gir ikke navnet noen bokstaver, er det ikke noe forslag. | bygget |  |
| SR-183 | Godkjenningen, med hvem og når, er den elektroniske underskriften. Både saksbehandleren og godkjenneren underskriver brevet, og godkjenneren står som avsender i journalen. Mangler navnet til en av dem, har brevet identiteten i stedet. | bygget |  |
| SR-202 | Et godkjent svar har den som utarbeidet det og den som godkjente det, med stillingen de har oppgitt, og linjen «Dokumentet er elektronisk godkjent.» | bygget |  |
| SR-203 | Bytter totalentreprenøren varselet for en kravpost, retter datoen for et varsel posten bygger på eller viser til et varsel etter punkt 34.1.2 for kravet, kan godkjenneren ikke sende det ventende vederlagssvaret. Byttet og daterettingen for posten stanser ikke svaret på forholdet. | bygget |  |
| SR-204 | Et svar på varselet i et trukket krav kan godkjennes når kravet ble trukket før framleggingen. Kontrollen av bortfall tar utgangspunkt i saksversjonen ved framleggingen. | bygget |  |
| SR-205 | Regnearket viser hvilke kravposter som venter på tilbud i svaret og i enigheten, ved siden av antallet poster uten fast beløp. | bygget |  |
| SR-62 | Enigheten i en sak teller i datoen, men ikke for fullmakten, når endringsordren som omfatter saken, ikke gjengir den. | faller | EO-U77 punkt 1: Bare en endringsordre som er sendt, flytter datoen. Leddet om fullmakten står (EO-U50), se FT-89. |
| SR-71 | Pakken kan ha flere steg, og venter på godkjenneren i det første steget uten en godkjenning. Den er godkjent når alle stegene er det. | faller | GFK-U34 E1 fjernet kjeden: Én godkjenner godkjenner brevet. Basen lager bare ett steg, og koden i serveren er fjernet. |
| SR-87 | Har partene oppgitt ulik dato for når kravet ble sendt, viser rapporten begge datoene med parten som oppga dem. | faller | OV-U150 punkt 1: Et krav lagt til er bare et dokument, så kravet i utfallet er alltid et brev med én dato. Ulike datoer for et dokument vises ved dokumentet (SV-69). Verken feilkode eller feilinnføring. |
| SR-159 | Visningen viser merknader om at et krav eller svar som er lagt til, ikke blir gjeldende, og om brev som er sendt samme dag. | faller | OV-U150 punkt 1: Et dokument endrer ikke utfallet, så rekkefølgen mellom et dokument og et brev samme dag har ikke noe å si. |
| SR-160 | Svarer byggherren på et varsel som er lagt til mellom to krav, viser skjemaet det gjeldende svaret i et eget kort. | faller | OV-U150 punkt 1: Et varsel lagt til flytter ikke noe svar. |
| SR-21 | En sak kan også opprettes i løsningen med bare en tittel, uten påberopelse. | faller | KT-U12 beslutningsdelen og OV-U150 punkt 2: Saken opprettes når den første påberopelsen sendes, og ikke før. Bare en sak fra en topic opprettes uten (KT-U12 punkt 4). Se FO-47. Verken feilkode eller feilinnføring. |
| SR-162 | En innsigelse som står fra det forrige svaret, gjentas i det nye uten at byggherren velger noe, også mot en ny versjon av kravet. | faller | VS-U146 punkt 12 og VS-U178: En tidligere innsigelse gjentas ikke automatisk. Byggherren må velge på nytt (UT-15). |
| SR-163 | Etter punkt 34.4 kan byggherren bare velge «i tide» når det gir opp en innsigelse som står. | faller | VS-U179: Byggherren tar stilling til om de har en innsigelse. Brevet fastslår verken at varselet kom i tide eller at en innsigelse er gitt opp (VT-117). |
| SR-169 | Skjemaet for vederlag eller frist hadde egne felt for en henvisning til et tidligere svar på forholdet. | faller | Feltene er tatt ut. Informasjonen om forbeholdet og friteksten står. At hvert standpunkt kan si hvor og når det først ble gitt, er en egen regel (SV-31). |

<a id="sl"></a>

### Serveren: levering, Catenda og drift (SL)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| SL-02 | Merkingen er navnet på dokumentet i prosjekthotellet og filnavnet ved nedlasting. Den leses av det frosne brevet og lages ikke på nytt. | gjenstår |  |
| SL-04 | Det som skal leveres for et brev (brevet, brevteksten, merkingen, profilen, målet i Catenda og summen), fryses i leveringsoppdraget sammen med hendelsen. Et nytt forsøk sender det samme. Oppdraget har også statusen saken fikk med dette brevet, og utgaven av kjernen. Skriver en handling flere brev, har hvert oppdrag statusen etter sitt eget brev, ikke etter det siste. | gjenstår |  |
| SL-05 | Dokumentet lages av leveringsoppdraget alene. Leveringen leser ikke journalen for å finne hva som skal leveres. | gjenstår |  |
| SL-15 | Et brev som er frosset med en tidligere skrift for avsenderen, eller uten den fete varianten, kan fortsatt gjengis med det det ble frosset med. | gjenstår |  |
| SL-21 | Korrespondanse som er sendt utenfor løsningen, har ingen PDF fra løsningen. | gjenstår |  |
| SL-22 | Kan PDF-en av et sendt brev ikke gjengis, sier nedlastingen hvorfor og gir ingen fil. | gjenstår |  |
| SL-25 | En sak uten kode ved første levering får en mappe med topicens nummer. Den mappen brukes også etter at saken har fått kode. Har saken verken kode eller nummer, stanses leveringen. | gjenstår |  |
| SL-30 | Korrespondanse sendt utenfor løsningen blir ikke et eget dokument i Catenda. Bare vedleggene leveres. | gjenstår |  |
| SL-36 | Topicen for en sak fra løsningen får sakens tittel, en lenke til saken og typen for sakstypen: «Krav om endringsordre» eller «Endringsordre». Boardet får begge typene ved registreringen, og bare «Krav om endringsordre» gir en ny sak fra en topic. | gjenstår |  |
| SL-38 | Når et brev er levert eller korrespondanse er lagt til, skrives én kommentar på topicen, med lenke til saken. For et brev sier den hva det er, hvilken part som sendte det og datoen. For korrespondanse sier den hvilken part som la den til og når, ikke hvem som sendte den eller når. Den sier ikke status eller hvem som skal handle. | gjenstår |  |
| SL-42 | Kan forespørselen ikke ha nådd Catenda, fordi navnet, forbindelsen eller sertifikatet feilet, er det sikkert at ingenting er endret der. | gjenstår |  |
| SL-46 | Eier og administrator i Catenda blir administrator i løsningen, og medlem blir medlem. Har lista en ukjent rolle, en som ikke er en person, eller samme person to ganger, avvises hele lista. | gjenstår |  |
| SL-53 | Finner Catenda ikke topicen i ti forsøk, får hendelsen utfallet ugyldig. Andre feil teller ikke med. | gjenstår |  |
| SL-01 | Et brev fra løsningen kan ikke sendes når kontrakten mangler kontraktsforkortelsen, fordi brevet da ikke kan merkes med forkortelsen, sakens kode og brevets nummer. | bygget |  |
| SL-03 | Brevhodet viser merkingen som «Vår ref.». | bygget |  |
| SL-06 | Målet i oppdraget har bare Catenda-prosjektet, biblioteket, mappene, boardet og topicen. Et nytt felt der krever et nytt oppdragsformat. | bygget |  |
| SL-07 | Har hendelsen en brevtekst som ikke har formen i formatet, avvises sendingen, så brevet ikke sendes uten et dokument. | bygget |  |
| SL-08 | PDF-en leses tilbake før den brukes, og avvises når den ikke gjengir hodet, brevteksten, ledetekstene og kopilisten slik de ble frosset. Ingen linje kan mangle, og et ord delt over to linjer er ett ord. | bygget |  |
| SL-09 | I en blankett skal PDF-en ha nøyaktig de frosne ordene, verken flere eller i en annen rekkefølge, også celle for celle i tabellene. | bygget |  |
| SL-10 | Mangler brevhodet, blankettrammen eller ordene rundt teksten i et brev der formatet krever dem, lages ingen PDF. Løsningen setter ikke inn dagens ord i stedet. | bygget |  |
| SL-12 | Et ordinært brev fra byggherren settes i Oslo Sans med Oslo kommunes logo. Et ordinært brev fra totalentreprenøren settes i IBM Plex Sans uten logoen. | bygget |  |
| SL-13 | Et brev i blankettform har samme utforming for begge parter: IBM Plex Sans og ingen logo. | bygget |  |
| SL-14 | Skriften og logoen fryses med brevet. Har serveren andre skrift- eller logofiler enn da brevet ble sendt, lages ingen PDF. | bygget |  |
| SL-16 | Avsenderens organisasjon står fet i hodet, og mottakerens er lett fremhevet. Bunnteksten har hele organisasjonen, også når den går over flere linjer, og brevteksten går ikke ned i den. | bygget |  |
| SL-17 | Et tegn PDF-en ikke kan sette og lese tilbake likt, kan ikke brukes i et brev: skrift fra høyre mot venstre, emoji, usynlige tegn og tegn som deler glyf. Tegn Oslo Sans ikke har, settes med Noto Sans eller Noto Sans Math. | bygget |  |
| SL-18 | PDF-en har brevtittelen som tittel, eller filnavnet når brevet ikke har en, er i PDF/A og har sin egen identitet for hvert brev. | bygget |  |
| SL-19 | PDF-en lagres før den lastes opp til Catenda. Den lagrede brukes i alle senere forsøk og ved nedlasting, så partene alltid får samme fil. | bygget |  |
| SL-20 | Bare et brev som er sendt i saken, kan lastes ned som PDF. Et utkast, en annen hendelse eller et brev i en annen sak finnes ikke for den som spør. | bygget |  |
| SL-23 | Når en part åpner et brev fra den andre parten, lagres det at personen har lest det. Egne brev, og brev åpnet med leserolle, registreres ikke. Et usikkert svar fra basen gir ett nytt forsøk. Det avgjørende er hvem som sendte brevet, ikke hvem som la det til i saken. | bygget |  |
| SL-24 | Brevet leveres til mappen for saken i prosjektets mappe i biblioteket: først en mappe for sakstypen, så en for saken med koden og løpenummeret. | bygget |  |
| SL-26 | Finnes to mapper med samme navn, stanses leveringen uten at noe legges i noen av dem. | bygget |  |
| SL-27 | Uten en registrert mappe leveres ingenting, og aldri til roten av biblioteket. | bygget |  |
| SL-28 | Vedleggene leveres før brevet, og leveringen er først fullført når alt står på topicen. Et vedlegg som alt står på topicen, leveres ikke igjen. | bygget |  |
| SL-29 | Vises det til et vedlegg som ikke er bundet i saken, eller som ikke har noe innhold, stanses leveringen. | bygget |  |
| SL-31 | Vedlegget får filnavnet med vedleggets ID foran endelsen i Catenda, så to vedlegg med samme navn ikke blandes og et nytt forsøk finner det igjen. | bygget |  |
| SL-32 | Et dokument, en referanse eller en topic som finnes fra et tidligere forsøk, brukes og lages ikke på nytt. | bygget |  |
| SL-33 | En fil med samme navn som brevet er brevet bare når den har dokumentnøkkelen i metadataene. Er den en annen, stanses leveringen, og filen blir stående. | bygget |  |
| SL-34 | En fil i Catenda over 20 MB regnes ikke som brevet og leses ikke helt inn. | bygget |  |
| SL-35 | En topic er sakens bare når løsningens egen integrasjon har laget den og beskrivelsen har lenken til akkurat denne saken. Domenet i lenken kan ha endret seg. Finnes flere slike topicer, velges ingen av dem. | bygget |  |
| SL-37 | Topicens nummer lagres bare når Catenda gir et positivt heltall basen kan lagre. Ellers får saken ikke noe nummer eller noen lenke. | bygget |  |
| SL-39 | En kommentar integrasjonen alt har skrevet med samme tekst, brukes, unntatt når den hører til et annet brev. To brev samme dag kan derfor ha hver sin like kommentar. | bygget |  |
| SL-40 | Leasen fornyes rett før hver endring i Catenda og før et utfall lagres. Gjelder den ikke lenger, stopper forsøket før endringen, så to servere ikke gjør det samme. | bygget |  |
| SL-41 | Et tapt svar fra Catenda og en feil som kan gå over, gir et nytt forsøk. Andre feil parkerer jobben: som avvist når Catenda ikke er bedt om en endring, og ellers som usikker. | bygget |  |
| SL-43 | Kan feilen ikke lagres i basen, venter løkka fem sekunder og prøver én gang til. | bygget |  |
| SL-44 | Et team regnes som borte bare når Catenda selv svarer at det ikke finnes. En 404 fra et ledd foran Catenda er en feil, og den siste lista gjelder. | bygget |  |
| SL-45 | Av medlemmene i Catenda hentes ID-en, navnet og rollen. E-posten tas ikke med. | bygget |  |
| SL-47 | Webhooken fra Catenda godtas bare med den hemmelige stien, som må ha minst 32 tegn. En feil hemmelighet får samme svar som en rute som ikke finnes. | bygget |  |
| SL-48 | Mens hemmeligheten byttes, gjelder også den forrige, med sin egen grense for antall kall. En ugyldig forrige hemmelighet brukes ikke. | bygget |  |
| SL-49 | Webhooken tar imot et bestemt antall kall i minuttet, 100 når noe annet ikke er satt opp. Kall med feil hemmelighet telles ikke. En kropp over 256 kB avvises. | bygget |  |
| SL-50 | Av kallet fra Catenda lagres bare hendelsen og ID-ene til topicen, boardet og prosjektet. Navn og e-post lagres ikke, og en verdi som ikke er en ID, lagres som tom. | bygget |  |
| SL-51 | Adressen til webhooken og svarene fra Catenda gis aldri videre i en feil, en logg eller et svar. | bygget |  |
| SL-52 | Kan en hendelse i innboksen ikke avgjøres nå (Catenda er nede, en lås ble ikke tatt eller rekkefølgen er uavklart), prøves den igjen senere uten å bruke opp forsøkene for uventede feil. | bygget |  |
| SL-54 | En uventet feil for én hendelse stopper ikke resten av innboksen. | bygget |  |
| SL-55 | Løsningen sletter utløpte sesjoner og innloggingsforsøk hvert kvarter. | bygget |  |
| SL-56 | Vet serveren ikke om lagringen ble gjennomført, melder den et usikkert utfall og ikke at brevet er sendt. En vranglås gir et nytt forsøk med ny frist, og en avvisning gir det ikke. | bygget |  |
| SL-57 | Hver transaksjon har aktøren og prosjektet i konteksten, så radsikkerheten gjelder også ved skriving. | bygget |  |
| SL-58 | Utenfor utviklingsmiljøet må forbindelsen til basen være kryptert med et kontrollert sertifikat. Et miljø uten navn regnes ikke som utvikling. | bygget |  |
| SL-59 | Serveren starter ikke når forbindelsen har flere rettigheter enn kjøretiden skal ha, eller når rettighetene ikke kan leses. | bygget |  |
| SL-60 | Serveren starter ikke uten gyldig oppsett for medlemslisten og sesjonens varighet. | bygget |  |
| SL-61 | Migreringen kjører alt i én transaksjon og avviser en fil som bytter base eller endrer innstillingene for transaksjonen. Er utfallet av lagringen ukjent, leses historikken før noe meldes. | bygget |  |
| SL-62 | Forrige utgivelse kan brukes mot basen etter en migrering, men ikke en som er to utgivelser bak. | bygget |  |
| SL-63 | Etter en migrering er prosedyrene, triggerne og rettighetene i basen de samme som i filene. Det som mangler i filene, fjernes. | bygget |  |
| SL-64 | I en Excel-fil skrives all tekst som tekst, også når den begynner som en formel. | bygget |  |
| SL-11 | Et brev i et eldre format får et enklere hode, eller ord rundt teksten og ledetekster satt sammen etter dagens regler. | faller | Regelen finnes bare for gamle lagrede formater (før brevhodet og før rammeteksten). Ingen reelle hendelser er skrevet (B-17), så en ny kjerne med ett format trenger den ikke. LV-U100 krever at ordene fryses. Verken feilkode eller feilinnføring. |

<a id="d1"></a>

### Basen: journalen, brevene og godkjenningen (D1)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| D1-13 | Basen leser bare noen få felt i innholdet i en hendelse: sakstype og sakstittel, om det finnes brevtekst, vedleggene, avsenderen og henvisningen til en annen sak. Den kontrollerer ikke krav, svar, varsler eller standpunkter. | gjenstår, **uten test** |  |
| D1-33 | En endringsordre på papir som byggherren legger inn, gir i dag ikke EO-saken noen kode, fordi raden ikke har brevtekst fra løsningen. | gjenstår, **uten test** |  |
| D1-40 | Formkrav til kodene, sakstypene og artene: bare a–z og _, og ikke tomme. | gjenstår, **uten test** |  |
| D1-46 | Formkrav til den lagrede PDF-en: den er ikke tom, og summen stemmer med innholdet. | gjenstår, **uten test** |  |
| D1-53 | Når en person åpner et brev, lagres det én gang at personen har lest det. Lesingen er ikke en hendelse i saken og endrer ikke saksversjonen. Åpner personen brevet på nytt, lagres ikke noe mer. | gjenstår, **uten test** |  |
| D1-65 | Byggherrens saksbehandler lager en godkjenningspakke for et svar og velger godkjenneren. Saksbehandleren kan ikke velge seg selv og kan ikke ha leserolle, men kan være med i flere av byggherrens team. Totalentreprenøren kan ikke lage en pakke. | gjenstår, **uten test** |  |
| D1-66 | Godkjenneren må være med i et av byggherrens kontraktsteam, ikke i et av totalentreprenørens og ikke ha leserolle, når svaret legges fram og når de godkjenner eller returnerer. Er de ikke lenger det, må en i byggherrens kontraktsteam trekke svaret. | gjenstår, **uten test** |  |
| D1-72 | En ny pakke kan vise til den forrige bare når den er returnert eller trukket, i den samme saken. En pakke erstattes høyst én gang. | gjenstår, **uten test** |  |
| D1-74 | Pakken har verdien fullmakten regnes av, som er 0 kr eller mer. Kan verdien ikke regnes, lagres bare den laveste verdien som er kjent. Er den kjent, er de to like. | gjenstår, **uten test** |  |
| D1-80 | Formkrav til godkjenningen: brevet og grunnlaget for fullmakten er JSON, handlingen er godkjent, returnert eller trukket, handlingene er nummerert fra 1, og teamet, siden og kontrakten har fast form. | gjenstår, **uten test** |  |
| D1-87 | Når kontrakten har saker, kan datoen, navnet, nummeret og verdien av delen for en frist fortsatt rettes, og nye frister legges til. Kontraktssummen kan også endres. | gjenstår, **uten test** | Ingen har avgjort hva en rettet dato eller ny kontraktssum betyr for saker og svar til godkjenning. Kontraktssummen og verdien av delen endrer dagmulkten like mye som satsen, men satsen er sperret når kontrakten har saker (T-2 i BF-54). Verken feilkode eller feilinnføring. |
| D1-94 | Formkrav til en frist: navnet er høyst 200 tegn og nummeret høyst 20, på én linje uten mellomrom i endene. | gjenstår, **uten test** |  |
| D1-108 | Basen kjenner bare én art av henvisning mellom saker: at saken inngår i en endringsordre. Kjernen kan også lese og lage en henvisning om at en post eller et avslag er bestridt, men basen avviser den. | gjenstår, **uten test** |  |
| D1-109 | Et internt notat gjelder forholdet, vederlaget, fristen eller hele saken. Sporet har samme navn som i journalen, og eldre notater er rettet til det. | gjenstår, **uten test** |  |
| D1-110 | En ny kontrakt registreres enten på et prosjekt som finnes, eller på et nytt. Oppgis begge, avvises registreringen. | gjenstår, **uten test** |  |
| D1-01 | En lagret hendelse kan aldri endres eller slettes, heller ikke av databaseeieren. En feil rettes med en ny hendelse. | gjenstår |  |
| D1-03 | Hendelsene i en sak er nummerert fra 1 uten hull, og to hendelser kan ikke ha samme versjon. Den som skriver, må oppgi versjonen de så. Har journalen en annen versjon, avvises skrivingen med versjonen journalen har, og ingenting lagres. | gjenstår |  |
| D1-04 | Mens noen skriver i en sak, venter andre som vil skrive i den samme saken. Andre saker og andre kontrakter stoppes ikke. Siste versjon leses først når låsen er gitt. | gjenstår |  |
| D1-05 | En sak begynner alltid med hendelsen sak_opprettet som versjon 1. Bare opprettelsen skriver den, og en sak uten den tar ikke imot flere hendelser. | gjenstår |  |
| D1-06 | Basen lagrer aktøren, siden, teamet, kontrakten og versjonen selv, fra den innloggede økta. Kjernen kan ikke oppgi dem. | gjenstår |  |
| D1-09 | Tidspunktet i en hendelse er klokka i basen. Kjernen får det av basen før den lager brevet, og basen avviser et annet tidspunkt eller et som er hentet i en annen transaksjon. Hvert tidspunkt kan brukes til én skriving. | gjenstår |  |
| D1-11 | Et registrert dokument eller brev (dokument_registrert) må ha et leveringsoppdrag, og ingen annen hendelsestype kan ha det. Oppdraget må ha en dokumentnøkkel, en ID og en sum. | gjenstår |  |
| D1-12 | Brevet, leveringsoppdraget, sakens kode og kvitteringen lagres i samme transaksjon som hendelsen. Feiler én del, lagres ingenting. | gjenstår |  |
| D1-14 | Hver hendelse har nummeret på formatet, utgaven av utledningen og utgaven av reglene som skrev den. Alle må være 1 eller høyere, også for hendelsen som oppretter saken. | gjenstår |  |
| D1-15 | Formkrav til en hendelse: ID-en er en UUID med små bokstaver og unik, typen er høyst 100 tegn av a–z og _, innholdet er ett JSON-objekt, og siden, teamet og kontrakten har den faste formen. Feltet som viser til en annen hendelse, finnes, men blir alltid stående tomt. | gjenstår |  |
| D1-16 | Sendes den samme kommandoen to ganger av samme person i samme kontrakt, lagres den én gang, og det andre forsøket får svaret fra det første. Det gjelder også når to forsøk kommer samtidig. | gjenstår |  |
| D1-17 | Brukes ID-en til en kommando på nytt med et annet innhold, avvises den. | gjenstår |  |
| D1-23 | En sak opprettes bare av en som er aktivt medlem med et kontraktsteam på siden, ikke av en med leserolle. Basen avgjør ikke hvem som kan opprette hvilken sakstype. | gjenstår |  |
| D1-25 | En ny sak med påberopelsen i samme sending får én kvittering for kommandoen, på påberopelsen. ID-en på saken er da gitt på forhånd, så brevet kan vise den, og opprettelsen og påberopelsen har samme tidspunkt. | gjenstår |  |
| D1-26 | En sak må ha én sakstype og én tittel som ikke er tom. Sakstypen er høyst 40 tegn av a–z og _. ID-en til saken er en UUID. En topic kan ikke oppgis for en sak som har fått ID-en på forhånd. | gjenstår |  |
| D1-27 | I en inaktiv kontrakt kan ingen opprette saker, sende brev, lage godkjenningspakker eller godkjenne. Unntaket er et brev som bare er ett innlegg. | gjenstår |  |
| D1-30 | Basen lagrer om en KOE-sak er åpen, slik kjernen sier det ved hver hendelse. En ny sak er åpen, og en endringsordresak telles ikke. Ingen regel leser tallet, bare drift. | gjenstår |  |
| D1-32 | Saken får koden og løpenummeret når det første brevet fra løsningen i saken sendes. Et registrert dokument gir ingen kode, og et løpenummer som oppgis for noe annet enn det første brevet, avvises. | gjenstår |  |
| D1-34 | Koden følger sakstypen, ikke hvem som sender det første brevet: KOE for et krav om endringsordre og EO for en endringsordre. En sakstype uten kode får ingen kode, og brevet avvises. | gjenstår |  |
| D1-37 | Brevkontrollen viser nummeret saken vil få, og nummeret saken har når den alt har fått det, også når det skjer mens forslaget lages. Forslaget holder ikke av nummeret. | gjenstår |  |
| D1-39 | Listene over koder, sakstyper og arter av henvisning mellom saker er faste: en rad kan legges til i en migrasjon, men ikke endres eller slettes. | gjenstår |  |
| D1-41 | En relasjon mellom to saker er alltid det en henvisningsrad i journalen sier. Den kan bare lagres sammen med raden, i samme skriving, og endres eller slettes aldri. | gjenstår |  |
| D1-42 | En henvisningsrad i en sak må vise til en hendelse som er skrevet i en annen sak i samme kontrakt og i samme transaksjon, og ha en art fra listen. Den kan ikke vise til sin egen sak. | gjenstår |  |
| D1-43 | Sakene en endringsordre omfatter, får hver sin henvisningsrad i samme transaksjon som endringsordren sendes. Har en av sakene fått en ny hendelse i mellomtiden, sendes ingenting. | gjenstår |  |
| D1-44 | En KOE-sak kan inngå i høyst én endringsordre. | gjenstår |  |
| D1-45 | PDF-en av et brev lagres første gang den lages. Et nytt leveringsforsøk og en nedlasting bruker den samme PDF-en, og den endres eller slettes aldri. | gjenstår |  |
| D1-47 | Et brev er først levert når brevet og alle vedleggene i det står på topicen i Catenda. Mangler ett vedlegg, blir ikke leveringen kvittert. | gjenstår |  |
| D1-48 | Kommentaren på topicen om et sendt brev registreres som levert med ID-en fra Catenda, og en kommentar uten ID godtas ikke. | gjenstår |  |
| D1-49 | Lager byggherren en topic i Catenda, oppretter løsningen ingen sak, og topicen får én kommentar om hvorfor. Kommentaren registreres bare én gang. | gjenstår |  |
| D1-52 | Listen over tapte brev viser om brevet er levert, siden som sendte det (ikke den som la det til), og dokumentene i Catenda. En retting uten dokument og vedlegg telles for seg og er ikke et brev. | gjenstår |  |
| D1-56 | Et vedlegg i et brev bindes til brevet når det sendes. Det må finnes i den samme saken med samme filnavn og sum og være lastet opp av avsenderens team, eller alt være sendt i et tidligere brev i saken. Ellers sendes brevet ikke. | gjenstår |  |
| D1-59 | Før saken finnes, kan bare totalentreprenøren laste opp vedlegg til den. De kan slettes, men ikke endres. | gjenstår |  |
| D1-60 | Når saken opprettes, flyttes totalentreprenørens valgte vedlegg inn i den. Bare vedlegg personen selv har lastet opp for teamet sitt, flyttes, og mangler ett, opprettes ikke saken. Et vedlegg står aldri begge steder. | gjenstår |  |
| D1-63 | Leveringen får bare vedlegg som står i brevet og er bundet i den samme saken og kontrakten. | gjenstår |  |
| D1-70 | En pakke som er godkjent, returnert eller trukket, er avsluttet for godt. Det gjelder også når to handler samtidig. Godkjenningen og brevet lagres i samme transaksjon. | gjenstår |  |
| D1-73 | Pakken, godkjenneren og hver handling med person og tidspunkt endres og slettes aldri. | gjenstår |  |
| D1-82 | Lista over teamene lagres bare når den er hentet fra Catenda-prosjektet kontrakten er koblet til nå. Er koblingen eller teamene endret mens lista ble hentet, må den hentes på nytt. Et team som ikke lenger er registrert, tas ut. | gjenstår |  |
| D1-85 | Hver frist får et fast ID-nummer i kontrakten som aldri endres, så et krav kan vise til fristen også når navnet, nummeret eller datoen rettes. Brevet viser nummeret i kontrakten og navnet, ikke ID-en. | gjenstår |  |
| D1-88 | En registrert sats for dagmulkt kan ikke endres når kontrakten har saker. En sats som mangler, kan registreres. Typen på en frist med registrert sats kan heller ikke endres da. | gjenstår | Bygger på T-2 i BF-54, som ikke er avklart: Hva skjer med verdien i svar som er til godkjenning, når satsen endres? Sperren er en midlertidig løsning uten vedtak. |
| D1-92 | Kontraktssummen må være over 0 kr. | gjenstår |  |
| D1-97 | Kontraktsforkortelsen kan rettes til det første brevet er sendt fra løsningen, og er så låst. Et registrert dokument låser den ikke. | gjenstår |  |
| D1-99 | To kontrakter kan ikke ha samme forkortelse. Den har bare store bokstaver A–Z og tall. | gjenstår |  |
| D1-100 | Drift registrerer navnene på partene, representanten med stilling, og saksnummeret i Websak. Hver part må ha et navn, resten kan mangle. | gjenstår |  |
| D1-101 | Drift kan registrere organisasjonsnummer, organisasjonsform, adresser, e-post og telefon for hver part. Organisasjonsnummeret har ni sifre, og alle feltene kan mangle. | gjenstår |  |
| D1-102 | Sakslisten gir alle hendelsene i sakene i kontrakten, med koden og løpenummeret, eller uten når saken ikke har sendt noe brev. Serveren utleder resten. | gjenstår |  |
| D1-103 | En sak det vises til, godtas bare når den er i den samme kontrakten, uansett hvilken side saken hører til. | gjenstår |  |
| D1-105 | Formkrav til kvitteringen for en kommando: ID-en er en UUID med små bokstaver, og summen er 64 heksadesimale tegn. | gjenstår |  |
| D1-02 | En sak kan verken slettes, flyttes til en annen kontrakt eller få en annen sakstype eller oppretter etterpå. | bygget |  |
| D1-07 | En hendelse kan lagres uten team når teamet ikke er entydig. Siden må alltid være totalentreprenøren eller byggherren. | bygget |  |
| D1-08 | En hendelse kan bare skrives i en sak som finnes i kontrakten i den innloggede økta. En ukjent sak og en sak i en annen kontrakt gir samme svar. | bygget |  |
| D1-10 | Tar det mer enn 30 sekunder fra basen ga tidspunktet til hendelsen eller saken er lagret, avvises skrivingen. Det prøves på nytt etter ventingen på låsene. | bygget |  |
| D1-18 | Et nytt forsøk på å opprette en sak finner saken fra det første forsøket, også når siden til personen er en annen nå. | bygget |  |
| D1-19 | En kvittering kan bare lagres sammen med brevet den gjelder, av den samme personen, og endres aldri. | bygget |  |
| D1-20 | Ny sak avvises når kontrakten ikke har en aktiv kobling til Catenda med et topic-board for nye saker. | bygget |  |
| D1-21 | En sak som opprettes i løsningen, får en jobb som lager topicen i Catenda i samme transaksjon. En sak fra en topic knyttes til topicen med en gang og får ingen slik jobb. | bygget |  |
| D1-22 | En sak kan bare opprettes fra en topic som står på kontraktens eget topic-board i kontraktens eget Catenda-prosjekt. | bygget |  |
| D1-24 | Er kontraktsteamene endret etter at serveren avgjorde siden til den som oppretter saken, opprettes saken ikke. | bygget |  |
| D1-28 | Drift kan ikke gjøre kontrakten inaktiv midt i en sending. Den venter til sendinger som er i gang, er ferdige, og senere sendinger ser den nye statusen. | bygget |  |
| D1-29 | Før drift gjør en kontrakt inaktiv, ser de tallet på åpne saker, svar til godkjenning og brev som ikke er levert. En åpen pakke er verken returnert eller trukket og mangler minst én godkjenning. | bygget |  |
| D1-31 | Antallet saker i hver kontrakt telles når saken lagres, også når flere saker opprettes samtidig. Drift ser bare tallet, ikke sakene. | bygget |  |
| D1-35 | Løpenummeret må være det neste for koden i kontrakten, så rekken ikke får hull. Har en annen sak fått nummeret, avvises brevet med det riktige nummeret, og avsenderen må godkjenne brevet på nytt. Hver kode har sin egen rekke. | bygget |  |
| D1-36 | Bare saker med samme kode i samme kontrakt venter på hverandre når løpenummeret tildeles. | bygget |  |
| D1-38 | Koden og løpenummeret til en sak endres og slettes aldri. | bygget |  |
| D1-50 | En sak har høyst én topic i Catenda, og en topic hører til høyst én sak. Koblingen endres aldri. | bygget |  |
| D1-51 | Drift kan etter en gjenoppretting få en liste over brevene som er gått tapt etter et tidspunkt, med hvor de står i Catenda. Brev fra det siste minuttet før tidspunktet står med «kanskje», fordi de kan være lagret etterpå. | bygget |  |
| D1-54 | Et vedlegg lastes opp til en sak som finnes i kontrakten, av en som hører til ett bestemt team. Uten entydig team lagres det ikke. | bygget |  |
| D1-55 | Et vedlegg som ikke er sendt, ser bare teamet som lastet det opp, og godkjenneren mens svaret som viser til det, venter på godkjenning. Når brevet er sendt, ser begge parter det. | bygget |  |
| D1-57 | Et vedlegg kan ikke endres. Bindingen til brevet settes én gang og kan ikke løses. Innholdet slettes i basen når Catenda har kvittert for dokumentet, men filnavnet, størrelsen og summen blir stående. | bygget |  |
| D1-58 | Et vedlegg som er sendt med et brev, kan ikke slettes. Et vedlegg som ikke er sendt, kan teamet slette. Sendes det i samme øyeblikk, venter slettingen og blir avvist. | bygget |  |
| D1-61 | Hvert vedlegg får én kvittering for dokumentet og én for plassen på topicen, i den rekkefølgen. En kvittering endres ikke, og en annen ID fra Catenda for det samme vedlegget avvises. | bygget |  |
| D1-62 | Løsningen viser et vedlegg som levert først når det står på topicen i Catenda, ikke når bare dokumentet er lastet opp. | bygget |  |
| D1-64 | Et vedlegg er en fil på 1 byte til 15 MiB med et filnavn som ikke er tomt eller slutter med mellomrom. Størrelsen og summen må stemme med innholdet. | bygget |  |
| D1-67 | Bare den valgte godkjenneren kan godkjenne eller returnere svaret. Alle i byggherrens kontraktsteam ser det. | bygget |  |
| D1-68 | Alle i byggherrens kontraktsteam kan trekke pakken. | bygget |  |
| D1-71 | To brev fra byggherren kan vente på godkjenning i samme sak bare når de svarer på ulike spor. Ett felles spor sperrer hele det nye brevet, også på tvers av team. | bygget |  |
| D1-77 | Alle i byggherrens kontraktsteam ser svaret med verdien og kommentaren mens det venter, og historikken etterpå, også fra et annet team enn det som la det fram. Interne notater følger teamet. Totalentreprenøren og leserollen ser det aldri. | bygget |  |
| D1-78 | En godkjenner ser listen over de åpne pakkene der de er valgt, i alle kontraktene sine, og hvilke som venter på dem. Returnerte, trukne og helt godkjente pakker er ikke med, og heller ikke pakker i en inaktiv kontrakt. Pakken er fortsatt åpen mens kontrakten er inaktiv: Drift teller den, og den vises igjen når kontrakten blir aktiv. | bygget |  |
| D1-81 | Løsningen lagrer hvem som er i partenes team i Catenda. En eldre henting skriver ikke over en nyere, og et team Catenda ikke svarte for, beholder den forrige lista. | bygget |  |
| D1-83 | Begge parter og de med leserolle leser fristene, satsene for dagmulkt og kontraktssummen i kontrakten sin. Andre får ingenting. | bygget |  |
| D1-84 | Fristene, satsene og kontraktssummen registreres bare av drift. Den som sender eller godkjenner et svar, kan ikke endre dem. | bygget |  |
| D1-86 | En frist kan ikke fjernes når kontrakten har saker, fordi et krav kan vise til den. | bygget |  |
| D1-89 | Kontrakten har høyst én sats for overtakelsesfrister og én for delfrister. En sats er enten en promille over 0 med et minstebeløp på 0 kr eller mer, eller et avtalt fast beløp over 0 kr per dag, aldri begge. | bygget |  |
| D1-90 | En frist er en overtakelsesfrist eller en delfrist, har en dato og er merket med om den er dagmulktbelagt. Verdien av delen kan bare oppgis for en dagmulktbelagt delfrist og må være over 0. Den kan mangle. | bygget |  |
| D1-91 | To frister i samme kontrakt kan ikke ha samme navn eller samme nummer i kontrakten. Nummeret kan mangle. | bygget |  |
| D1-93 | Har en annen endret fristen, satsene eller kontraktssummen etter at drift leste dem, avvises endringen. | bygget |  |
| D1-95 | Løsningen husker om en kontrakt noen gang har hatt en sak. Det kan ikke angres og sperrer endringer i kontraktsteamene, fristene og satsene. | bygget |  |
| D1-96 | Navnene på partene, representantene og kopilisten leses bare av et medlem av kontrakten. Et inaktivt medlem får ingenting. | bygget |  |
| D1-98 | Partene kan ikke endres mens et brev er i ferd med å sendes, så brevet og merkingen har de samme opplysningene. | bygget |  |
| D1-104 | Alt som skriver eller leser i en kontrakt, må skje i en transaksjon der den innloggede personen, kontrakten, siden og teamet er satt av serveren. | bygget |  |
| D1-69 | Teamet kunne trekke en pakke også etter at den var godkjent. | faller | GFK-U7: Godkjenningen sender svaret med det samme, og en pakke som er godkjent, er lukket. |
| D1-75 | Basen har plass til flere godkjennere etter hverandre i en pakke. Det lages alltid bare ett steg, og bare det leses. | faller | GFK-U34 punkt 1 og E1: én godkjenner, og lederkjeden faller bort. Stegene er rester etter GFK-U30. At saksbehandleren og godkjenneren er to personer, står i en egen regel. |
| D1-76 | En godkjenner som ikke er medlem av kontrakten, når likevel saken og pakken så lenge pakken er åpen. | faller | GFK-U34 E3: Godkjenneren er medlem av et kontraktsteam på byggherrens side og har den samme tilgangen som andre i teamet, og tilgangen uten medlemskap er fjernet. GFK-U9 står likevel som gjeldende i registeret, og DL-U17 punkt 1 viser til den. |
| D1-79 | Lukkes en pakke mens godkjenneren har den åpen, får de vite at den er lukket, og ikke at den ikke finnes. | faller | Følger av GFK-U48 og GFK-U34 E3: Alle i byggherrens kontraktsteam ser svaret også når det er lukket, så godkjenneren ser hva som skjedde. Oppslaget er fjernet. |
| D1-106 | Oppgraderingen til én dagmulktsats for hver fristtype velger typen for fristene som alt er registrert: Uten dagmulkt, eller med verdien av delen som grunnlag, blir fristen en delfrist. Med kontraktssummen som grunnlag blir den en overtakelsesfrist. En frist med fast beløp eller uten sats får typen etter de andre fristene i kontrakten. | faller | Gjelder bare omleggingen av gamle data. Migrasjonene slås sammen før den første ekte saken (DL-U22), og det finnes ingen reelle data (B-17). |
| D1-107 | En sak totalentreprenøren hadde avsluttet før basen begynte å lagre om en sak er åpen, telles som åpen for drift til neste hendelse i den. | faller | Gjelder bare omleggingen av gamle data. Migrasjonene slås sammen før den første ekte saken (DL-U22), og det finnes ingen reelle data (B-17). |

<a id="d2"></a>

### Basen: brukere, Catenda, levering og drift (D2)

| ID | Regelen | Status | Testen eller grunnen |
| --- | --- | --- | --- |
| D2-35 | Alle i byggherrens kontraktsteam ser svaret mens det venter og etterpå. Interne notater følger teamet. Av vedleggene et annet team ikke har sendt, ser de bare dem svaret viser til, og bare mens det venter. | gjenstår, **uten test** |  |
| D2-88 | Navnet på byggherren kan endres når kontrakten har saker, uten at drift må bekrefte at det er samme byggherre. | gjenstår, **uten test** | DL-U19 krever en bekreftelse bare for totalentreprenøren. Ingen har avgjort om det samme skal gjelde byggherren. Verken feilkode eller feilinnføring. |
| D2-01 | En person har én brukerrad. Den kjennes igjen på den normaliserte Catenda-ID-en, og identiteten kan ikke endres eller slettes. Er ID-en ikke normalisert, avvises den. | gjenstår |  |
| D2-03 | Navnet på den som har gjort noe i saken, slås opp ved visning og vises for alle som kan lese saken. Andre navn gis ikke ut. | gjenstår |  |
| D2-05 | Sesjonstokenet og CSRF-tokenet lages av serveren og kontrolleres i formen. Bare en bruker som finnes, får en sesjon, og den gamle slettes ved ny innlogging. | gjenstår |  |
| D2-06 | Et innloggingsforsøk varer i ti minutter, brukes én gang og bare i nettleseren som startet det. Personen kan bare sendes tilbake til en side i løsningen. | gjenstår |  |
| D2-07 | Utløpte sesjoner og innloggingsforsøk slettes, men aldri en sesjon som fortsatt gjelder. | gjenstår |  |
| D2-09 | Bare et aktivt medlemskap som medlem eller administrator i et koblet prosjekt gir tilgang. | gjenstår |  |
| D2-12 | En som ikke står i den nye medlemslisten, mister medlemskapet. Lista må være hel, uten gjentatte personer og med kjente roller, ellers lagres ingenting av den. | gjenstår |  |
| D2-13 | Medlemslisten godtas bare fra Catenda-prosjektet kontrakten er koblet til nå. Alderen på lista regnes bare for den koblingen. | gjenstår |  |
| D2-15 | Medlemmene synkroniseres ved innlogging også når kontrakten er inaktiv. | gjenstår |  |
| D2-16 | En administrator kan gi og fjerne leserollen for andre aktive medlemmer i en aktiv kontrakt, men ikke for seg selv og ikke når administratoren selv har leserollen. | gjenstår |  |
| D2-17 | Et kontraktsteam hører til enten totalentreprenøren eller byggherren, og samme team kan bare stå én gang i kontrakten. | gjenstår |  |
| D2-18 | Når kontraktsteamene registreres, må begge parter ha minst ett team. | gjenstår |  |
| D2-19 | Når kontrakten har saker, kan et nytt team legges til, men et team kan ikke fjernes eller flyttes til den andre siden. | gjenstår |  |
| D2-20 | Kontraktsteam kan bare registreres når kontrakten har en aktiv kobling til Catenda. | gjenstår |  |
| D2-21 | Løsningen bruker den siste lista over hvem som er i teamene. Den hentes jevnlig, og på nytt når drift har registrert et nytt team. Alderen er alderen på det eldste svaret. | gjenstår |  |
| D2-24 | En person i et team for totalentreprenøren kan ikke være godkjenner for byggherren. | gjenstår |  |
| D2-25 | En part leser saker og brev når personen er i et av partens kontraktsteam på siden i konteksten, eller har leserolle. Uten aktør, prosjekt og side vises ingenting, og saker i et annet prosjekt finnes ikke. | gjenstår |  |
| D2-26 | En part skriver bare i eget navn, for siden og teamet personen er i, og aldri med leserolle. | gjenstår |  |
| D2-27 | Et internt notat vises bare for teamet som skrev det, ikke for andre team på samme side og ikke for leserollen. | gjenstår |  |
| D2-32 | Et innlegg kan sendes i en inaktiv kontrakt bare når brevet ikke har noe annet, verken et annet utsagn, et krav eller et svar. | gjenstår |  |
| D2-33 | Kontrakten blir inaktiv eller aktiv igjen bare når drift setter det. Åpne saker, svar til godkjenning og brev som ikke er levert, vises først, men hindrer det ikke. | gjenstår |  |
| D2-37 | Bare godkjenneren i steget kan godkjenne eller returnere, og bare for byggherren. Å trekke pakken er en handling for teamet. | gjenstår |  |
| D2-38 | En sak kan inngå i bare én endringsordre. | gjenstår |  |
| D2-39 | En sak får bare en kode som står i kodelisten: KOE eller EO. | gjenstår |  |
| D2-42 | Verdien av en del kan bare føres på en delfrist med dagmulkt, og må være over 0 kr. Kan ikke verdien i registreringen leses som et tall, avvises den. Den lagres ikke som om verdien mangler. | gjenstår |  |
| D2-43 | Kontraktssummen er over 0 kr, og kontrakten har én. | gjenstår |  |
| D2-45 | Hvert brev får ett leveringsoppdrag, som lagres i samme transaksjon som brevet. Det kan ikke legges til et brev som alt er lagret. | gjenstår |  |
| D2-47 | Et brev fra løsningen leveres som dokument. Korrespondanse sendt utenfor løsningen gir bare en levering når den har vedlegg. | gjenstår |  |
| D2-54 | Hvert steg i leveringen kvitteres én gang, og referansen på topicen først etter dokumentet. Kvitteringene og forsøkene kan ikke endres. | gjenstår |  |
| D2-63 | Hver hendelse får ett utfall. Bare en topic fra totalentreprenøren av typen krav om endringsordre gir en sak. En topic fra byggherren, av en annen type, fra en ukjent person eller i en inaktiv kontrakt gir ingen sak. | gjenstår |  |
| D2-66 | Topicen får en kommentar når saken er opprettet, når den kommer fra byggherren, når typen ikke støttes, når tittelen må rettes og når behandlingen feilet. | gjenstår |  |
| D2-68 | Har totalentreprenøren rettet en tittel løsningen ikke kunne vise, opprettes saken da. Andre endringer av en topic oppretter ingen sak. | gjenstår |  |
| D2-70 | Et utfall lagres bare for kontraktens board eller boardet i sakens topickobling. Er koblingen endret, prøves hendelsen på nytt. | gjenstår |  |
| D2-77 | Når kontrakten har saker, kan verken Catenda-prosjektet eller biblioteket byttes. | gjenstår |  |
| D2-78 | Mappen og boardet kan byttes når kontrakten har saker. Leveringer som venter, stanses hvis mappen byttes. | gjenstår |  |
| D2-80 | Byttes Catenda-prosjektet, må kontraktsteamene oppgis på nytt. | gjenstår |  |
| D2-84 | En kontrakt må ha en prosjekt-ID, et navn og en virksomhet. Det finnes ingen standard, og virksomheten endres ikke ved ny registrering. | gjenstår |  |
| D2-86 | Kontraktsforkortelsen har bare store bokstaver fra A til Z og sifre, og høyst 20 tegn. | gjenstår |  |
| D2-89 | Representantene, kopilisten og de andre opplysningene om partene kan endres når kontrakten har saker. De gjelder nye brev, og sendte brev endres ikke. | gjenstår |  |
| D2-90 | Opplysningene om partene har bare kjente felt. Organisasjonsnummeret har ni sifre, og e-postadressen har @ og ingen mellomrom. Det samme feltet kan ikke stå to ganger, og en adresse har bare adressen, postnummeret og poststedet. | gjenstår |  |
| D2-91 | Hver part har sin egen kopiliste, og hver mottaker har både navn og organisasjon. | gjenstår |  |
| D2-96 | Et prosjekt må ha et navn når drift registrerer det. | gjenstår |  |
| D2-99 | Drift kan bare endre en kontrakt som er registrert. | gjenstår |  |
| D2-100 | Innlogging, avvist tilgang og endringer av medlemskap, roller, team, kobling og status for kontrakten logges, og loggen kan ikke endres eller slettes. Ved avvisning står grunnen. | gjenstår |  |
| D2-02 | E-posten fra Catenda lagres ikke, og et tomt navn fra Catenda erstatter ikke navnet som står. | bygget |  |
| D2-04 | En sesjon slutter etter tidsavbruddet uten bruk, og senest etter levetiden. Bruk flytter bare tidsavbruddet. Levetiden kan ikke være over ett år. | bygget |  |
| D2-08 | Mister en person det siste aktive medlemskapet, slettes sesjonene straks. Har personen et annet aktivt medlemskap, står de. | bygget |  |
| D2-10 | En eldre medlemsliste skriver ikke over en nyere. Overlapper to hentinger, er rekkefølgen uavklart, og lista hentes på nytt. | bygget |  |
| D2-11 | Innloggingen er nyere enn en medlemsliste som ble hentet før eller samtidig. En slik liste gjør ikke medlemskapet aktivt igjen og gir ikke et nytt medlemskap. | bygget |  |
| D2-14 | Endres eller oppheves koblingen til Catenda-prosjektet, blir alle medlemskapene inaktive straks, og listene over medlemmer og team må hentes på nytt. | bygget |  |
| D2-22 | Bare én server henter lista over teamene i et prosjekt om gangen. | bygget |  |
| D2-23 | Etter en ny kobling får ingen part tilgang før Catenda har svart for alle teamene. | bygget |  |
| D2-28 | En regel for tilgang som ikke kan avgjøres, slipper ingen gjennom. Regelen kalles alltid, og hver regel slipper bare det den selv sier. | bygget |  |
| D2-29 | Lesestatusen for et brev vises bare for den som har lest det. | bygget |  |
| D2-30 | Relasjonene mellom saker vises bare for den som har tilgang til prosjektet. | bygget |  |
| D2-31 | Når kontrakten er inaktiv, kan medlemmene lese sakene og brevene, men ikke gjøre noe annet enn å sende et innlegg. | bygget |  |
| D2-34 | Brev som er sendt før kontrakten ble inaktiv, leveres fortsatt til Catenda så lenge koblingen er aktiv. | bygget |  |
| D2-40 | Kontraktens nummer på en frist kan bare brukes på én frist i kontrakten. | bygget |  |
| D2-41 | Dagmulktsatsen er enten en promille av kontraktssummen med et minstebeløp eller et fast beløp per dag over 0 kr, aldri begge. Satsene i registreringen lagres. | bygget |  |
| D2-46 | Et leveringsoppdrag kan ikke endres eller slettes. | bygget |  |
| D2-48 | Et brev kan sendes også når kontrakten mangler Catenda-prosjekt i målet. Da skrives ingen kommentar. | bygget |  |
| D2-49 | Leveringen venter til saken har fått topicen i Catenda. Brevet er likevel sendt når det er lagret. | bygget |  |
| D2-50 | En sak får én topic, som bare løsningens egen jobb eller behandlingen av innboksen kan koble til saken. En part kan ikke endre den. | bygget |  |
| D2-51 | Er Catenda-prosjektet, boardet, biblioteket eller mappen endret etter at jobben ble lagt inn, eller er koblingen opphevet, stanses den. Brevet leveres ikke et annet sted enn det var frosset til. | bygget |  |
| D2-52 | Kommentaren om brevet skrives når brevet er levert, eller straks når det ikke er noe å levere. Er leveringen stanset, skrives den ikke. | bygget |  |
| D2-53 | I en sak gjøres bare én levering og én kommentar om gangen. | bygget |  |
| D2-55 | Den lagrede PDF-en må ha riktig sum. | bygget |  |
| D2-56 | Bare den som har en gyldig lease på jobben, kan kvittere eller fornye den. Går leasen ut uten kvittering, gis jobben et nytt forsøk. To servere får aldri samme jobb. | bygget |  |
| D2-57 | Bare én server behandler innboksen om gangen. En utløpt lease kan ikke fornyes, og en som fornyes i samme øyeblikk, gis ikke til en annen. | bygget |  |
| D2-58 | Et forsøk som feiler, prøves igjen etter 30 sekunder, dobbelt så lenge for hver gang og høyst en time. Etter 24 forsøk stanses jobben, også for topicen. | bygget |  |
| D2-59 | Har Catenda avvist leveringen for godt, eller er utfallet usikkert, stanses den straks. Den prøves ikke på nytt av seg selv. | bygget |  |
| D2-60 | Drift kan starte en stanset jobb på nytt. Tellingen av forsøk begynner forfra, og det lagres hvem som gjorde det. | bygget |  |
| D2-61 | Leveringen vises som stanset når den er parkert, eller venter på en topic som er parkert. En levering som venter ellers eller er utført, vises ikke som stanset. | bygget |  |
| D2-62 | En hendelse fra Catenda lagres én gang, og verken hendelsen, forsøkene, utfallet eller kommentaren kan endres etterpå. | bygget |  |
| D2-64 | En uventet feil i behandlingen prøves igjen, og hendelsen får utfallet «feilet» først ved forsøk 24. Forsøk der Catenda var nede, teller ikke med. | bygget |  |
| D2-65 | Drift kan starte en hendelse på nytt bare når det siste utfallet er «feilet», og to samtidige starter gir én ny behandling. | bygget |  |
| D2-67 | Har topicen fått en sak i mellomtiden, skrives ikke kommentaren om at tittelen må rettes, eller at behandlingen feilet. | bygget |  |
| D2-69 | En topic kan bare kobles til en sak når den står på boardet kontrakten er satt opp med, i det koblede Catenda-prosjektet. | bygget |  |
| D2-71 | Hører topicen alt til en sak, brukes sakens kontrakt, også når boardet i oppsettet er byttet. En opphevet kobling gjelder ikke. | bygget |  |
| D2-72 | Er saken alt opprettet for samme hendelse, finnes den igjen og opprettes ikke på nytt, men bare i en kontrakt som er koblet til Catenda-prosjektet. | bygget |  |
| D2-73 | Registreringen av en kontrakt lagres samlet eller ikke i det hele tatt. Prøven av den lagrer ingenting. | bygget |  |
| D2-74 | Bare drift registrerer og endrer kontrakter, prosjekter, team og statusen for webhookene, og leser oversikten over kontraktene. Serveren partene bruker, har ikke rett til det. | bygget |  |
| D2-75 | Drift ser antall saker i en kontrakt, men kan ikke lese sakene. | bygget |  |
| D2-76 | Et Catenda-prosjekt kan bare brukes av én kontrakt. Drift får vite hvilken kontrakt som har det. | bygget |  |
| D2-79 | En kontrakt kan ikke registreres uten en mappe i biblioteket. Mappen som står, beholdes bare når Catenda-prosjektet og biblioteket er de samme. | bygget |  |
| D2-81 | Har noen andre endret opplysningene etter at de ble lest, avvises lagringen. Det gjelder partene, prosjektnavnet, koblingen og kontraktsteamene, også ved ny registrering. | bygget |  |
| D2-82 | En retting av navnet eller koblingen gjør ikke en inaktiv kontrakt eller kobling aktiv. | bygget |  |
| D2-83 | En ny registrering gjør en inaktiv kobling aktiv igjen, men endrer ikke om kontrakten er aktiv. | bygget |  |
| D2-85 | To kontrakter kan ikke ha samme kontraktsforkortelse. Drift får vite hvilken kontrakt som har den. | bygget |  |
| D2-87 | Når kontrakten har saker, kan navnet på totalentreprenøren bare endres når drift bekrefter at det er samme totalentreprenør. | bygget |  |
| D2-92 | Navn og opplysninger som vises i brevene, står på én linje, uten kontrolltegn og uten mellomrom i endene. | bygget |  |
| D2-93 | Flyttes kontrakten til et annet prosjekt, endres ikke navnet, forkortelsen, partene eller saksnummeret i brevene. Flyttingen er en egen handling og skjer ikke ved ny registrering. | bygget |  |
| D2-94 | Statusen prosjektet hadde i økonomisystemet da kontrakten ble registrert på det, lagres og står når kontrakten føres på samme prosjekt igjen. Den gjør ikke kontrakten inaktiv. | bygget |  |
| D2-95 | To prosjekter kan ikke ha samme prosjektnummer, uansett store og små bokstaver. | bygget |  |
| D2-97 | En opplysning som er hentet fra økonomisystemet, kan ikke skrives over av drift. | bygget |  |
| D2-98 | Statusen for webhookene gjelder Catenda-prosjektet den ble kontrollert for, og følger ikke med til et nytt. | bygget |  |
| D2-101 | Tabeller som ikke kan endres, kan heller ikke tømmes. | bygget |  |
| D2-102 | ID-er, koder og faste verdier må ha nøyaktig den formen de skal ha. En verdi med mellomrom til slutt eller andre tegn avvises, så to like ID-er ikke kan bety hver sin ting. | bygget |  |
| D2-36 | Godkjenneren i en åpen pakke ser den lagrede PDF-en av brevene i saken, om brev og vedlegg er levert, og om leveringen er stanset. | faller | GFK-U34 E3: Godkjenneren er medlem på byggherrens side og leser leveringen som de andre der. |
| D2-44 | Oppgraderingen til én dagmulktsats for hver fristtype stopper når frister av samme type har ulik sats, og en frist uten sats får ikke et fast beløp. | faller | Gjelder bare omleggingen av gamle data. Migrasjonene slås sammen før den første ekte saken (DL-U22), og det finnes ingen reelle data (B-17). |
