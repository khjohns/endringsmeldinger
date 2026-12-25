# Kart over kjernen

Lest på commit db822af. Alle stier er under `kjerne/` når ikke annet står. `kjerne/tester/` er ikke med. Hver linje er kontrollert mot funksjonen den står i.

## 1. Registrert som sendt

Regel (a): bare et brev sendt fra løsningen endrer utfallet. «Borte» er at stedet kan slettes, «endres» at det må skrives om, og «kan stå» at det passer med regelen.

| Nr. | Sted | Funksjon | Hva som skjer | Med regel (a) |
|---|---|---|---|---|
| 1 | `utledning/registreringen.ts:229` | `ENDRER_UTFALLET` | Lista over utsagn som kan endre utfallet: aksept, trekk og varsel. Den skiller ikke registrert fra sendt. | Endres: spør først om brevet er sendt fra løsningen. |
| 2 | `utledning/registreringen.ts:252` | `REGISTRERT_MED_VIRKNING` | Et registrert varsel og en registrert aksept får virkning med oppgitt dato. | Borte. |
| 3 | `utledning/registreringen.ts:260` | `dokumentasjonIBrevet` | Bare andre utsagn enn varsel og aksept er uten virkning. Krav og svar i et registrert brev har alltid virkning. | Endres: alle elementene i et registrert brev er uten virkning. |
| 4 | `utledning/registreringen.ts:49` | `kilden` | Skiller «partens opplysning» fra «dokumentasjon» etter om noe i brevet har virkning. | Endres: to kilder er nok, sendt og registrert. |
| 5 | `utledning/registreringen.ts:63` | `ikkeVurderte` | Finner registrerte brev uten virkning. Avsenderens registrering med virkning fortrenger motpartens. | Borte eller endres: alle registrerte brev er merker. |
| 6 | `utledning/registreringen.ts:235` | `kanStride` | Et registrert krav, svar, varsel eller en aksept utløser en ny utledning av journalen før det. | Endres: gjelder bare sendte brev. |
| 7 | `utledning/registreringen.ts:274` | `strid` | Prøver registrerte brev mot journalen, i tillegg til den vanlige prøvingen. | Endres: grenen for registrerte brev går ut. |
| 8 | `utledning/registreringen.ts:308` | `registreringenStrider` | Prøver krav, svar og aksept mot det som gjaldt på oppgitt dag. Legger dem utenfor rekken, eller tar bort virkningen. | Borte. |
| 9 | `utledning/registreringen.ts:383` | `kravetStrider` | Et registrert krav prøves mot kravversjonene på oppgitt dag, ikke mot rekken. | Endres: bare rekken. |
| 10 | `utledning/utled.ts:195` | `utledKravOmEndringsordre` | Utleder prefikset på nytt for hvert dokument, og fører `uten`, `utenforRekken`, `falt` og `sendtSammeDag`. | Endres: `utenforRekken` og `sendtSammeDag` går ut. `uten` trengs ikke for registrerte brev. |
| 11 | `utledning/utled.ts:318` | `utledSporene` | Registrerte krav og svar leses inn i samme rekke som sendte, eller i listene utenfor rekken. | Endres: registrerte elementer leses inn i en egen liste med merker. |
| 12 | `utledning/utled.ts:447` | `utledSporene` | Lager lista over eldre krav per kravversjon, sortert etter dato. | Borte. |
| 13 | `utledning/utled.ts:471` | `utledSporene` | Et registrert svar regnes mot påberopelsen som sto på oppgitt dag. | Borte. |
| 14 | `utledning/utled.ts:552` | `utledSporene` | Om kravet falt bort før en ny påberopelse, avgjøres etter dato, og samme dag etter journalen. | Endres: rekkefølgen i journalen er nok. |
| 15 | `utledning/utled.ts:572` | `utledSporene` | Bygger saken slik den var da hvert svar ble sendt, med datoer og rettinger. | Endres: prefikset av sendte brev er nok. |
| 16 | `utledning/typer.ts:148` | `kravUtenforRekken` | Felt for registrerte krav sendt før det siste kravet. | Borte. Brukes også av `src/`. |
| 17 | `utledning/typer.ts:155` | `svarUtenforRekken` | Felt for registrerte svar sendt før det gjeldende svaret. | Borte. Brukes også av `src/`. |
| 18 | `utledning/typer.ts:372` | `sendtSammeDag` | Felt for elementer der rekkefølgen innen dagen er ukjent. | Borte. Brukes også av `src/`. |
| 19 | `utledning/gjeldende.ts:35` | `sendtFoerSisteKrav` | Et registrert krav med eldre dato blir ikke gjeldende. Med nyere dato blir det gjeldende. | Borte. |
| 20 | `utledning/gjeldende.ts:52` | `kravversjoneneKravetProevesMot` | Deler kravversjonene etter dato i «tidligere» og «andre». | Endres: «tidligere» er rekken, «andre» er det som er falt bort. |
| 21 | `utledning/gjeldende.ts:78` | `sendtFoerGjeldendeSvar` | Et registrert svar med eldre dato blir ikke gjeldende. | Borte. |
| 22 | `utledning/gjeldende.ts:98` | `kravversjonenPaaDagen` | Finner kravversjonen som gjaldt på en oppgitt dag. | Borte: det er alltid den gjeldende. |
| 23 | `utledning/gjeldende.ts:108` | `paaberopelsenPaaDagen` | Finner påberopelsen som sto på en oppgitt dag, også når den senere falt bort. | Borte: det er alltid den gjeldende. |
| 24 | `utledning/gjeldende.ts:134` | `forholdssvaretPaaDagen` | Finner svaret på forholdet som sto på en oppgitt dag, også utenfor rekken. | Endres: siste svar i rekken er nok. |
| 25 | `utledning/gjeldende.ts:185` | `kravversjonenGjaldt` | Prøver om en kravversjon gjaldt på dagen. | Borte, sammen med `gjaldtIKjeden`. |
| 26 | `utledning/gjeldende.ts:228` | `svaretKunneGodtas` | Prøver om et svar kunne godtas på dagen en registrert aksept er oppgitt sendt. | Borte. |
| 27 | `utledning/gjeldende.ts:254` | `svaretStod` | Prøver om et svar sto på en dag, mot svar i og utenfor rekken. | Borte. |
| 28 | `utledning/rettingen.ts:66` | `sakenPaaDagen` | Gir alle oppslagene dagen et registrert brev er oppgitt sendt. | Borte eller endres til «saken nå» overalt. |
| 29 | `utledning/rettingen.ts:26` | `sisteRettingFor` | En retting av datoen for et registrert varsel eller krav endrer hva som er det første varselet. | Kan stå som opplysning. Virkningen på utfallet går ut. |
| 30 | `utledning/dagene.ts:33` | `datoenDetBleSendt` | Gir partens oppgitte dato for et registrert brev og løsningens dato for et sendt brev. | Kan stå for visningen. Regler skal ikke sortere etter den oppgitte datoen. |
| 31 | `utledning/slikdensto.ts:19` | `slikDenSto` | Bygger saken på nytt for en dag, med det som senere falt bort. | Borte. |
| 32 | `utledning/bortfallet.ts:122` | `paaberopesPaaNytt` | Om forholdet påberopes på nytt, avgjøres av datoen for et registrert brev. | Endres: bare en sendt påberopelse. |
| 33 | `utledning/bortfallet.ts:128` | `varsletPaaNytt` | Et registrert varsel etter punkt 32.2 med dato etter aksepten åpner saken på nytt. | Borte: varselet etter punkt 32.2 kan bare registreres. |
| 34 | `utledning/bortfallet.ts:161` | `bortfalletVed` | Et registrert brev kan legge til noe som alt var falt bort, eller få noe annet til å falle bort, etter datoen. | Endres: rekkefølgen i journalen er nok. |
| 35 | `utledning/bortfallet.ts:240` | `stoPaaDagen` | Sier om noe som er falt bort, sto på en oppgitt dag. | Borte. |
| 36 | `utledning/bortfallet.ts:89` | `avslutningeneI` | En registrert aksept av avslaget avslutter saken på linje med en sendt. | Endres: bare en sendt aksept. |
| 37 | `spor/forhold/utledning.ts:188` | `godtattAvslag` | Holder en registrert aksept utenfor et senere avslag etter plassen i journalen. | Endres: unntaket for sen registrering går ut. |
| 38 | `spor/forhold/utledning.ts:238` | `forholdssvaretsVirkning` | Et registrert svar gir ikke merket endringsordre, men gjør forholdet avklart, avvist eller frafalt som et sendt. | Endres. Unntaket for endringsordre kan stå, og blir regelen for alt. |
| 39 | `spor/forhold/utledning.ts:54` | `erRegistrertEndringsordre` | En registrert endringsordre er svaret på forholdet. | Endres: et merke til byggherren sender svaret. |
| 40 | `utledning/utfylling.ts:229` | `settEnighetene` | Lager enighet av en registrert aksept, og av sammenfall i et registrert svar. | Endres: bare sendte brev. |
| 41 | `utledning/utfylling.ts:50` | `settAnnetVarsel` | Merker svar som gjaldt et annet varsel enn et som er registrert senere. | Borte som følge av varselet. Kan erstattes av et merke. |
| 42 | `utledning/utfylling.ts:198` | `settForholdssvarene` | Et registrert svar i et kravspor regnes med svaret på forholdet på oppgitt dag. | Endres: bare rekken. |
| 43 | `utledning/varslene.ts:47` | `kravSomVarsler` | Kravene utenfor rekken kan være det første varselet. | Endres: bare sendte krav. |
| 44 | `utledning/varslene.ts:84` | `varseletFoerSvaret` | Velger det varselet som har tidligst dato, registrert eller sendt. | Endres: et registrert varsel velges bare når et brev viser til det. |
| 45 | `utledning/varslene.ts:133` | `varseletFoerBrevet` | Et nytt svar tar stilling til det tidligste varselet, også et registrert. | Endres, som over. |
| 46 | `spor/vederlag/utledning.ts:163` | `eldreKravFoer` | Lista over registrerte krav utenfor rekken før en dag. | Borte. |
| 47 | `spor/vederlag/utledning.ts:305` | `kravpostvarslene` | Et eldre registrert krav kan være varselet for kravposten. | Endres: grenen `eldre` går ut. |
| 48 | `spor/vederlag/utledning.ts:146` | `varslerSendtTilOgMed` | Kravposten kan bare vise til varsler med dato til og med kravets dag. | Endres: gjelder bare en oppgitt dato som kontroll, ikke som rekkefølge. |
| 49 | `spor/vederlag/utledning.ts:350` | `etterDatoen` | Sorterer kravversjonene etter dato i stedet for etter journalen. | Borte. |
| 50 | `spor/vederlag/utledning.ts:392` | `varslerIEldreKrav` | Finner kravposter som har et registrert eldre krav som varsel. | Borte. |
| 51 | `spor/vederlag/utledning.ts:199` | `kraveneEtterDatoen` | Finner siste utgave av en trukket kravpost etter dato. | Endres: rekken er nok. |
| 52 | `spor/frist/utledning.ts:131` | `foresporselenKravetSvarerPaa` | Et registrert fristkrav svarer på forespørselen, eller står før den etter datoen. | Endres: et registrert krav gir bare et merke ved forespørselen. |
| 53 | `spor/frist/utledning.ts:163` | `fristkravErFremmet` | Et registrert fristkrav, også uten virkning, stenger for forespørselen. | Endres: bare et sendt krav stenger. |
| 54 | `spor/frist/frysing.ts:438` | `svarPaaForesporsler` | Setter et registrert krav med eldre dato som `kravFoer`. | Endres: grenen for eldre dato går ut. |
| 55 | `utledning/innsigelser.ts:168` | `ukjentRekkefoelge` | Innsigelsen står når et registrert svar har samme dato. | Borte. |
| 56 | `utledning/innsigelser.ts:159` | `gittEtter` | Om varselet ble gitt etter svaret, avgjøres av dato og journalen sammen. | Endres: journalen er nok. |
| 57 | `utledning/innsigelser.ts:233` | `detSomErSagt` | Sorterer sendte og registrerte svar etter dato. Et registrert svar kan gi opp en innsigelse. | Endres: bare sendte svar, i journalens rekkefølge. |
| 58 | `utledning/innsigelser.ts:511` | `tilOgMedDagen` | Tar med registrerte svar med dato til og med dagen. | Endres: bare sendte svar. |
| 59 | `frosset/standpunkt.ts:167` | `innsigelserSvaretLesesMed` | Et registrert svar som tier, leses med flere innsigelser enn et sendt. | Endres: grenen for registrerte svar går ut. |
| 60 | `utledning/kontroller.ts:354` | `kontrollerHenvisningeneTilSvar` | Et sendt brev viser til korrespondanse fra byggherren. | Kan stå. Det er mønsteret for å ta opp et registrert dokument. |
| 61 | `utledning/kontroller.ts:396` | `kontrollerRettingene` | Bare datoen for noe registrert kan rettes. | Kan stå som retting av opplysningen. |
| 62 | `kommandoer/forutsetninger.ts:203` | `paaberopelsenMangler` | Et registrert brev med dato før trekket godtas, og kravet om ny påberopelse gjelder bare sendte brev. | Endres: et registrert brev trenger ikke forutsetningen. |
| 63 | `kommandoer/forutsetninger.ts:320` | `forutsetninger` | Et registrert varsel etter punkt 32.2 godtas på nytt etter aksepten. | Borte. |
| 64 | `kommandoer/forutsetninger.ts:352` | `forutsetninger` | Et registrert svar godtas selv om kravet er besvart, når datoen er eldre. | Borte. |
| 65 | `kommandoer/forutsetninger.ts:366` | `forutsetninger` | En registrert aksept slipper kontrollen av det gjeldende svaret. | Borte. |
| 66 | `kommandoer/handlinger.ts:172` | `LAGT_TIL` | Lista over handlinger et registrert brev kan være: krav, svar, nytt svar, aksept og varsel. | Endres: bare registrering, med et valgfritt merke for hva dokumentet gjelder. |
| 67 | `kommandoer/handlinger.ts:187` | `tilbudteLagtTil` | Tilbyr handlingene etter hva som gjaldt på oppgitt dag. | Borte. |
| 68 | `kommandoer/handlinger.ts:221` | `svarSomKanGodtas` | Tilbyr en registrert aksept av et svar som kunne godtas på dagen. | Borte. |
| 69 | `kommandoer/skriving.ts:441` | `registrering` | Skriver oppgitt dato og vedlegg inn i et vanlig krav, svar eller en aksept. | Borte. Den egne formen for registrert brev står. |
| 70 | `kommandoer/skriving.ts:502` | `dokument` | Et registrert krav med eldre dato erstatter ikke det forrige. | Borte. |
| 71 | `kommandoer/skriving.ts:542` | `dokument` | Et registrert svar med eldre dato erstatter ikke det gjeldende. | Borte. |
| 72 | `kommandoer/skriving.ts:1049` | `skriv` | Avviser et registrert brev som ikke får virkning på oppgitt dag (`IKKE_GJELDENDE_PAA_SENDEDATOEN`). | Borte: et merke kan alltid legges til. |
| 73 | `kommandoer/nyttelast.ts:162` | `kontrollerSvar` | Et registrert svar kan gjelde en eldre kravversjon. | Borte. |
| 74 | `kommandoer/nyttelast.ts:1075` | `aksepten` | En registrert aksept kan gjelde ethvert svar i sporet. | Borte. |
| 75 | `kommandoer/nyttelast.ts:354` | `varseletsDato` | Et registrert varsel avvises når datoen er før datoen i påberopelsen, eller etter den for punkt 32.2. | Endres: kan bli en opplysning ved merket. |
| 76 | `kommandoer/nyttelast.ts:414` | `kravetsDato` | Et registrert krav avvises når datoen er før datoen i påberopelsen. | Borte. |
| 77 | `kommandoer/nyttelast.ts:828` | `endringsordren` | Godtar byggherrens registrerte endringsordre som svar. | Borte. |
| 78 | `kommandoer/nyttelast.ts:978` | `fristvarseletVedKravet` | Fristkravet oppgir datoen for et varsel sendt utenfor. Varselet skrives først som registrert brev. | Endres: kravet er brevet som tar opp varselet, og kan bære datoen. |
| 79 | `spor/vederlag/kommando.ts:465` | `kravpostsperre` | Prøver kravet mot versjoner og varsler etter dato. | Endres: rekken og de varslene kravet viser til. |
| 80 | `spor/vederlag/kommando.ts:960` | `kravetErDetFoersteVarselet` | Et registrert krav kan være det første varselet etter punkt 34.1.3 etter datoen. | Endres: bare sendte krav. |
| 81 | `spor/forhold/kommando.ts:177` | `datosperre` | En registrert påberopelse med eldre dato får en annen kontroll av datoen. | Borte. |
| 82 | `spor/forhold/kommando.ts:137` | `kategorisperre` | En registrert påberopelse med eldre dato får en annen melding. | Borte. |
| 83 | `kommandoer/bestridelse.ts:165` | `bestridelsen` | Bestridelsen kan ikke stå i et registrert brev. | Kan stå. Den følger alt regel (a). |
| 84 | `kommandoer/bestridelse.ts:414` | `kravetErLavere` | Et registrert krav slipper bekreftelsen av et lavere beløp. | Borte. |
| 85 | `utledning/predikater.ts:91` | `vurdertVedRegistreringen` | Merker at svaret ble vurdert ved registreringen. | Borte: et registrert svar vurderes ikke. |

**Følger av tabellen**

- Et trekk, en forespørsel, en korrigering og et innlegg som er sendt utenfor, er alt bare dokumentasjon. Regel (a) utvider dette til krav, svar, aksept og varsel.
- Kjernen har alt to måter et sendt brev tar opp et registrert dokument på: `henvisning_til_svar`, og kravposten som viser til et varsel (`Kravpost.varsel`). Et varsel om hele kravet (punkt 32.2, 33.4, 34.1.2 og 34.1.3) har ingen slik henvisning. Det velges etter dato.
- Varselet etter punkt 32.2 kan bare registreres i dag. Regel (a) må si hvilket brev som tar det opp.
- Lagrede journaler med registrerte krav og svar vil bli lest annerledes (journalsettet i `docs/domenetabell/journalsett/`).

## 2. Bundet til hele kravet, svaret eller brevet

| Nr. | Sted | Funksjon | Gjelder | Hva som er bundet til helheten | Med regel (b) |
|---|---|---|---|---|---|
| 1 | `typer.ts:331` | `aksept` | Aksept | Utsagnet viser til ett svar. Det har ikke noe felt for kravposten eller fristen. | Endres: aksepten viser til standpunktet for posten. |
| 2 | `kommandoer/skriving.ts:555` | `dokument` | Aksept | Skriver aksepten med ID-en til hele svaret. | Endres. |
| 3 | `utledning/utfylling.ts:229` | `settEnighetene` | Aksept | Én enighet per spor, om hele svaret, med ett felles innhold. | Endres: én enighet per post og frist. |
| 4 | `frosset/standpunkt.ts:221` | `enighetsgrunnlag` | Aksept | Innholdet i enigheten er utfallet av hele svaret. Vederlaget har én sum. | Endres: innhold per post. Fristene står alt hver for seg. |
| 5 | `spor/vederlag/frysing.ts:336` | `prinsipaltIVederlaget` | Utfall | Slår sammen postene til ett beløp, med en liste over poster uten fast beløp. | Endres: beløpet per post er resultatet, og summen er visning. |
| 6 | `utledning/aksepten.ts:22` | `akseptenStrider` | Aksept | Er én aksept gitt, kan ingen annen del av svaret godtas. | Endres: prøves per post. |
| 7 | `utledning/aksepten.ts:62` | `kontrollerAksepter` | Aksept | To aksepter av samme svar gjør saken ikke forstått. | Endres: to aksepter av samme post. |
| 8 | `utledning/gjeldende.ts:217` | `svaretSomKanGodtas` | Aksept | Bare svaret på det gjeldende kravet kan godtas, også når posten er uendret i ny versjon. | Endres: svaret på posten står til posten endres. |
| 9 | `kommandoer/forutsetninger.ts:376` | `forutsetninger` | Aksept | Enighet i sporet stenger for enhver ny aksept av svaret. | Endres. |
| 10 | `kommandoer/nyttelast.ts:1066` | `aksepten` | Aksept | Kommandoen har sporet og svaret, ikke posten. | Endres. |
| 11 | `utledning/predikater.ts:26` | `enighetensVirkning` | Aksept | Virkningen er felles for hele sporet. | Endres: per post, med forholdet som vilkår. |
| 12 | `utledning/predikater.ts:44` | `kraveneErAvgjort` | Aksept | Et spor er avgjort bare når hele det gjeldende svaret er godtatt. | Endres eller blir bare visning. |
| 13 | `utledning/gjeldende.ts:15` | `ikkeErstattet` | Svar | Et svar erstattes som helhet. | Endres: siste standpunkt per post. |
| 14 | `utledning/gjeldende.ts:22` | `sisteSvaret` | Svar | Finner ett siste svar per spor ved å gå bakover i kravversjonene. | Endres: ett per post. |
| 15 | `utledning/utfylling.ts:121` | `fyllSporene` | Krav og svar | Gjeldende krav er siste versjon. Gjeldende svar finnes bare når det gjelder den versjonen. | Endres: et svar på en uendret post faller ellers ut ved ny versjon. |
| 16 | `utledning/kontroller.ts:273` | `kontrollerSvarkjedene` | Svar | Svarene på en kravversjon er én kjede av hele svar. | Endres: en kjede per post, eller ingen kjede. |
| 17 | `utledning/kontroller.ts:101` | `kontrollerSvarene` | Svar | Et svar viser til ett helt krav og eventuelt ett svar det erstatter. | Endres: standpunktet viser til posten. |
| 18 | `spor/vederlag/utledning.ts:504` | `kontrollerPostene` | Svar | Svaret må ha beløp for nøyaktig de postene kravet har. | Borte: et svar kan gjelde én post. |
| 19 | `spor/frist/utledning.ts:40` | `KONTROLLER_I_FRISTEN` | Svar | Svaret må ha alle fristene i kravet, i samme rekkefølge. | Borte: et svar kan gjelde én frist. |
| 20 | `regler/vederlag.ts:221` | `stilteSpoersmaal` | Svar | Hver post i kravet må besvares. Et ubesvart spørsmål avviser hele svaret. | Endres: bare postene svaret tar opp. |
| 21 | `regler/vederlag.ts:401` | `kontroller` | Svar | En feil i én post avviser hele svaret. | Kan stå for postene i brevet. |
| 22 | `kommandoer/nyttelast.ts:165` | `kontrollerSvar` | Svar | Svaret må gjelde den gjeldende kravversjonen. | Endres: posten slik den står nå. |
| 23 | `kommandoer/nyttelast.ts:1025` | `svarbrevet` | Svar | Ett svar per spor i brevet. | Endres: ett standpunkt per ting. |
| 24 | `kommandoer/nyttelast.ts:1052` | `revisjonen` | Revisjon | Et nytt svar erstatter hele det gjeldende svaret, og må gjelde samme versjon. | Endres: det nye standpunktet erstatter bare det for samme post. |
| 25 | `kommandoer/forutsetninger.ts:352` | `forutsetninger` | Svar | Er kravet besvart, må hele svaret revideres. | Endres. |
| 26 | `kommandoer/skriving.ts:540` | `dokument` | Revisjon | Skriver `erstatter` for hele svaret. | Endres. |
| 27 | `regler/vederlag.ts:318` | `lagene` | Utfall | Antallet lag er felles. En innsigelse mot én post gir flere lag for alle postene. | Endres: lag per post. |
| 28 | `regler/vederlag.ts:347` | `postresultater` | Utfall | Regner beløp per post, men i de felles lagene. | Endres litt: er nærmest regel (b). |
| 29 | `regler/vederlag.ts:389` | `resultatAvBeloep` | Utfall | Ett resultat for hele kravet: godkjent, delvis eller avslått. | Borte som regel. Kan stå i visningen. |
| 30 | `regler/vederlag.ts:527` | `beregnVederlag` | Utfall | Et avslått tilbud i én post gjør hele resultatet «delvis». | Endres. |
| 31 | `typer.ts:243` | `resultat` | Utfall | Standpunktet til beløpet i hver post lagrer resultatet for hele svaret. | Endres: lagret felt, krever migrering. |
| 32 | `typer.ts:1014` | `sammenfall` | Sammenfall | Ett ja eller nei for hele svaret, lagret i brevet. | Endres: per post. |
| 33 | `frosset/standpunkt.ts:195` | `sammenfallet` | Sammenfall | Gir enighet bare når hele kravet er godkjent, og ingen innsigelse står. | Endres: en post som er fullt godkjent, er avklart alene. |
| 34 | `spor/vederlag/frysing.ts:394` | `godkjennerHeleKravet` | Sammenfall | Én avvist oppgjørsform, innsigelse eller justering hindrer sammenfall for alle postene. | Endres. |
| 35 | `spor/frist/frysing.ts:82` | `fristenGodkjent` | Sammenfall | Alle fristene må være fullt godkjent. | Endres: per frist. |
| 36 | `frosset/standpunkt.ts:209` | `sammenfallStemmer` | Sammenfall | Prøver det samlede feltet mot standpunktene. | Endres med feltet. |
| 37 | `frosset/standpunkt.ts:104` | `avvisesPrinsipalt` | Innsigelse | En innsigelse mot varselet for hele kravet setter hele utfallet til null i første lag. | Kan stå for varselet, men følgen bør leses per post. |
| 38 | `typer.ts:285` | `spesifisering` | Innsigelse | Spesifiseringen etter punkt 33.6.1 gjelder hele fristkravet, med dager per frist. | Endres hvis hver frist skal kunne spesifiseres for seg. |
| 39 | `utledning/innsigelser.ts:68` | `Uttalelsen` | Innsigelse | Innsigelsen føres per varsel og per kravpost. | Kan stå. Det er mønsteret for regel (b). |
| 40 | `utledning/innsigelser.ts:505` | `svarenePaaKravFoer` | Innsigelse | Et svar på ett krav i sporet stenger for svar på varselet alene. | Endres. |
| 41 | `spor/frist/kommando.ts:245` | `hindrerSvaretPaaFristvarselet` | Innsigelse | Er fristkravet besvart, kan varselet ikke besvares alene. | Endres. |
| 42 | `spor/vederlag/kommando.ts:516` | `hindrerSvaretPaaVarselet` | Innsigelse | Er vederlagskravet besvart, kan varselet etter punkt 34.1.2 ikke besvares alene. For kravpostene prøves det per post. | Endres. |
| 43 | `utledning/kontroller.ts:49` | `svarkjeden` | Innsigelse | Svarene bare på varselet i kravet er én kjede for hele sporet. | Endres: én kjede per varsel. |
| 44 | `spor/poster/utledning.ts:88` | `posteneStrider` | Ny versjon | En ny kravversjon må ha alle kravpostene fra forrige, eller trekke dem uttrykkelig. | Endres: en post som ikke nevnes, står uendret. |
| 45 | `spor/poster/utledning.ts:119` | `utelattUtenTrekk` | Ny versjon | Felles kontroll av poster som mangler. | Borte. |
| 46 | `spor/vederlag/utledning.ts:93` | `saerskiltStrider` | Ny versjon | Den særskilte vederlagsjusteringen må gjentas eller trekkes. | Endres. |
| 47 | `spor/frist/utledning.ts:456` | `stridenIFristene` | Ny versjon | En ny versjon må ha alle fristene, eller trekke dem. | Endres. |
| 48 | `utledning/kontroller.ts:67` | `kontrollerKravkjedene` | Ny versjon | Kravversjonene i sporet er én kjede. | Endres: en kjede per post. |
| 49 | `kommandoer/skriving.ts:518` | `dokument` | Ny versjon | Skriver `erstatter` for hele kravet. | Endres. |
| 50 | `typer.ts:328` | `trekk` | Trekk | Utsagnet viser til ett element. Trekk av en post står i stedet i en ny kravversjon. | Endres: samme utsagn for krav, post og frist. |
| 51 | `kommandoer/skriving.ts:562` | `dokument` | Trekk | Trekker hele det gjeldende kravet i sporet. | Endres. |
| 52 | `utledning/kontroller.ts:313` | `kontrollerTrekk` | Trekk | Trekket må gjelde den gjeldende versjonen av hele kravet. | Endres. |
| 53 | `utledning/bortfallet.ts:66` | `omfatter` | Trekk | Et trekk tar alle kravene i sporet, og et trekk av påberopelsen tar alt i saken. | Endres for kravene. Trekk av forholdet kan stå. |
| 54 | `utledning/utfylling.ts:269` | `settSubsidiaer` | Utfall | Hele sporet er subsidiært til forholdet, etter ett svar. | Kan stå: forholdet gjelder alle postene. Bør leses fra forholdet, ikke lagres per spor. |
| 55 | `utledning/bestridelsen.ts:21` | `trukkedeGrupper` | Trekk | Kravet mot det bestridte er trukket per gruppe, ikke per post. | Endres. |
| 56 | `utledning/bestridelsen.ts:65` | `avslagetErGodtatt` | Aksept | Leser den siste enigheten om hele svaret, og finner avslaget per bestridt utsagn. | Endres: les aksepten av posten. |
| 57 | `spor/frist/utledning.ts:240` | `forlengelseneISaken` | Utfall | Dagene er per frist, men enigheten er for hele svaret. Et nytt krav stopper alle fristene. | Endres. |
| 58 | `spor/frist/utledning.ts:281` | `enighetenOmDagene` | Aksept | Mangler én frist et tall, finnes ingen enighet om dagene. | Endres. |
| 59 | `spor/frist/utledning.ts:174` | `prinsipaltAvslaatteDager` | Utfall | Ett avslag på én frist gjelder forseringsvalget for hele kravet. | Endres: si hvilken frist. |
| 60 | `kommandoer/handlinger.ts:289` | `veienEtterSvaret` | Aksept | Én innsigelse eller én post uten tall gir «nytt svar» for hele sporet. Trekk krever 0 i alle postene. | Borte: aksept per post løser det. |
| 61 | `kommandoer/handlinger.ts:308` | `enighetsveien` | Aksept | Finnes fordi en ny versjon gjør at det forrige svaret ikke kan godtas. | Borte. |
| 62 | `kommandoer/handlinger.ts:338` | `harForbehold` | Aksept | Et forbehold gjelder hele svaret. | Endres: forbeholdet må si hva det gjelder. |
| 63 | `utledning/visning.ts:512` | `akseptfristen` | Aksept | Én akseptfrist per svar. | Kan stå som opplysning. |
| 64 | `kommandoer/poster.ts:474` | `gjengirEnigheten` | Aksept | Posten gjengir enigheten bare når alle fristene er like. | Endres: per frist. |
| 65 | `kommandoer/poster.ts:236` | `postene` | Svar | Hver kravpost må ha en post eller et avslag i endringsordren. | Kan stå. Det er alt per post. |
| 66 | `utledning/endringsordre.ts:82` | `kraveneIVersjonen` | Utfall | Vederlaget deles i poster, men fristkravet er ett krav. | Endres: ett krav per frist. |

**Følger av tabellen**

- Innsigelsene (`innsigelser.ts`) og oppgjøret i endringsordren (`oppgjoeret.ts`) er alt bundet til varselet, posten eller fristen. Aksepten, sammenfallet, trekket og revisjonen er bundet til helheten.
- En ny kravversjon er roten til mye: alle postene må gjentas, svaret slutter å være gjeldende, og aksepten stenges. `enighetsveien` finnes bare for å komme rundt dette.
- Lagrede felt som må endres eller få en parallell form: `aksept.gjelder`, `trekk.gjelder`, `svar.gjelder`, `svar.erstatter`, `krav.erstatter`, `beslutningsgrunnlag.sammenfall`, `resultat` i standpunktet og utregningen.

## 3. Regel som leser en status eller en oppsummering

«Oppsummering»: et felt eller en funksjon som står for flere utsagn. «Utsagn»: leser det en part har sagt eller en relasjon, tatt med for å vise skillet.

| Nr. | Sted | Funksjon | Leser | Art | Hva den styrer |
|---|---|---|---|---|---|
| 1 | `utledning/predikater.ts:33` | `enighetensVirkning` | `forholdAvklart` | Oppsummering | Om enigheten virker. Leses av tellingen og visningen. |
| 2 | `spor/forhold/utledning.ts:225` | `forholdssvaretsVirkning` | Lager `forholdAvklart`: godkjent uten preklusjon, frafalt, eller venter etter frafall. | Oppsummering | Tre ulike utsagn blir ett ja eller nei. |
| 3 | `spor/forhold/utledning.ts:228` | `forholdssvaretsVirkning` | Lager `forholdAvvist` av aksepten av avslaget. | Oppsummering | Leses av 6 funksjoner i kjernen. |
| 4 | `spor/forhold/utledning.ts:231` | `forholdssvaretsVirkning` | Lager `preklusjonGodtatt`. | Oppsummering | Leses bare av `forholdetErAvvistVedEnighet`. |
| 5 | `spor/forhold/utledning.ts:264` | `forholdetErAvvistVedEnighet` | `forholdAvvist` eller `preklusjonGodtatt` | Oppsummering | Om enigheten og dagene i et kravspor teller. |
| 6 | `spor/forhold/utledning.ts:246` | `forholdssvaretsVirkning` | Lager `frafalt`, også mens en ny versjon venter på svar. | Oppsummering | Leses av fire regler, se radene under. |
| 7 | `spor/forhold/kommando.ts:340` | `akseptAvFrafallet` | `frafalt` | Oppsummering | Avviser aksepten. `frafaller(svaret)` leser utsagnet direkte og finnes alt. |
| 8 | `spor/forhold/utledning.ts:45` | `KONTROLLER_I_FORHOLDET` | `frafalt` | Oppsummering | Om svaret kan godtas. |
| 9 | `spor/forhold/utledning.ts:273` | `forholdetErIkkeBesvartEllerAvslaatt` | `frafalt` og at det ikke finnes et gjeldende svar | Oppsummering | Teksten i endringsordren. |
| 10 | `kommandoer/nyttelast.ts:785` | `svaretUtenforLoesningen` | `frafalt` og om det finnes et gjeldende svar | Oppsummering | Om brevet kan vise til et svar utenfor løsningen. |
| 11 | `spor/forhold/utledning.ts:257` | `trekkAvPaaberopelsenErSperret` | `endringsordre` lik «ja» | Oppsummering | Sperrer trekk av påberopelsen. Bør lese svaret som er endringsordren. |
| 12 | `utledning/predikater.ts:77` | `maaPaaberopesPaaNytt` | `forholdAvvist` og at kravsporene er tomme | Oppsummering | Om et krav kan sendes. |
| 13 | `utledning/predikater.ts:84` | `avsluttetAvTe` | Trukket påberopelse eller godtatt avslag uten noe nytt etterpå | Oppsummering | Saksstatusen «avsluttet». Leses av regler, tellingen, serveren og visningen. |
| 14 | `kommandoer/endringsordre.ts:265` | `hindrer` | `avsluttetAvTe` | Oppsummering | Avviser at saken inngår i en endringsordre. |
| 15 | `kommandoer/endringsordre.ts:258` | `hindrer` | `paaberopelsenErTrukket` | Sammensatt | Samme avvisning. Leser hva påberopelsen falt bort ved. |
| 16 | `utledning/predikater.ts:110` | `kanInngaaIEo` | `avsluttetAvTe` | Oppsummering | Prøver det samme en gang til. |
| 17 | `utledning/bortfallet.ts:102` | `akseptenAvAvslaget` | `forholdAvvist` | Oppsummering | Finner aksepten på nytt etter å ha lest feltet. Feltet er unødvendig her. |
| 18 | `utledning/bestridelsen.ts:45` | `opphevedeGrupper` | `forholdAvvist` og om noe er falt bort i forholdet | Oppsummering | Opphever hele bestridelsen. |
| 19 | `utledning/bestridelsen.ts:66` | `avslagetErGodtatt` | `forholdAvklart` | Oppsummering | Om avslaget på det bestridte er godtatt. |
| 20 | `utledning/bestridelsen.ts:21` | `trukkedeGrupper` | At `bortfalt` har krav i sporet | Oppsummering | Setter gruppen som trukket. |
| 21 | `kommandoer/bestridelse.ts:107` | `alleredeBestridt` | `gjortOpp` og `ikkeOpphevet` | Sammensatt | Om et utsagn kan bestrides på nytt. Regnes av kravene, enigheten og henvisningen. |
| 22 | `kommandoer/bestridelse.ts:351` | `kravetIBestridelsen` | `opphevedeGrupper` og `godtattAvslaatt` | Oppsummering | Om kravet kan tas inn igjen. |
| 23 | `kommandoer/forutsetninger.ts:202` | `paaberopelsenMangler` | `paaberopelsenErTrukket` og `maaPaaberopesPaaNytt` | Oppsummering | Om et krav eller varsel kan sendes. |
| 24 | `kommandoer/forutsetninger.ts:175` | `ingenKrav` | `bortfalletISporet` | Sammensatt | Velger avvisningen etter trekket eller aksepten. |
| 25 | `kommandoer/forutsetninger.ts:362` | `forutsetninger` | `bortfalletISporet` | Sammensatt | Stenger aksepten når sporet ikke har et nytt krav. |
| 26 | `kommandoer/forutsetninger.ts:376` | `forutsetninger` | `enighetenOm` det siste svaret | Sammensatt | Avviser en ny aksept. Leser relasjonen aksept til svar, men også sammenfallet. |
| 27 | `kommandoer/forutsetninger.ts:168` | `sperret` | Henvisningsraden `inngaarIEndringsordre` | Utsagn | Sperrer saken. Leser en relasjon. Meldingen sier likevel at saken er «lukket». |
| 28 | `utledning/registreringen.ts:296` | `sperret` | Henvisningsraden `inngaarIEndringsordre` | Utsagn | Samme sperre i utledningen. |
| 29 | `kommandoer/forutsetninger.ts:350` | `forutsetninger` | `gjeldendeKrav` og `gjeldendeSvar` | Sammensatt | «Besvart» er at feltet ikke er tomt. Pekere til utsagn, men én per spor. |
| 30 | `utledning/aksepten.ts:33` | `akseptenStrider` | `enighet` i sporet | Oppsummering | Avviser aksepten. Linje 39–45 leser aksepten selv. |
| 31 | `utledning/aksepten.ts:37` | `akseptenStrider` | `sammenfall` i svaret | Oppsummering | Avviser aksepten av et svar som godkjenner alt. |
| 32 | `utledning/utfylling.ts:244` | `settEnighetene` | `sammenfall` i svaret | Oppsummering | Lager enighet uten aksept. |
| 33 | `spor/forhold/frysing.ts:116` | `blirEndringsordre` | `sammenfall` og `varslingsplikt` | Oppsummering | Avgjør om svaret er en endringsordre. For forholdet er sammenfallet det samme som godkjent uten preklusjon. |
| 34 | `regler/akseptfrist.ts:21` | `utenAkseptfrist` | `sammenfall` | Oppsummering | Om svaret kan ha akseptfrist. |
| 35 | `spor/vederlag/frysing.ts:394` | `godkjennerHeleKravet` | `resultat` lik «godkjent» i utregningen | Oppsummering | Avgjør sammenfallet i vederlaget. Beløpene per post finnes. |
| 36 | `spor/frist/frysing.ts:82` | `fristenGodkjent` | `resultat` lik «godkjent» for hver frist | Oppsummering | Avgjør sammenfallet i fristen. |
| 37 | `spor/frist/utledning.ts:229` | `forlengelseneISaken` | `inngaarIEndringsordre` | Utsagn | Tar saken ut av datoen for fullmakten. |
| 38 | `spor/frist/utledning.ts:237` | `forlengelseneISaken` | `forholdetErAvvistVedEnighet` | Oppsummering | Setter dagene til null. |
| 39 | `spor/frist/utledning.ts:248` | `forlengelseneISaken` | Om `subsidiaer` har innhold | Oppsummering | Skiller godkjente dager fra subsidiære. |
| 40 | `spor/frist/utledning.ts:177` | `prinsipaltAvslaatteDager` | Om `subsidiaer` har innhold | Oppsummering | Om forsering kan velges. |
| 41 | `utledning/visning.ts:524` | `forseringKanVelges` | `svarIkkeGodtatt`, `forholdetErAvvistVedEnighet` og `prinsipaltAvslaatteDager` | Oppsummering | En regel som ligger i visningen og leses av `Sporlesing.svelte`. |
| 42 | `utledning/predikater.ts:141` | `svarIkkeGodtatt` | `svaretSomKanGodtas`, enigheten og sperren | Sammensatt | Akseptfristen og forseringen. |
| 43 | `utledning/predikater.ts:124` | `venterPaaSvar` | `forholdAvvist` og at det ikke finnes et gjeldende svar | Oppsummering | Betegnelsen i visningen og rapporten. Ingen kommando leser den. |
| 44 | `utledning/predikater.ts:44` | `kraveneErAvgjort` | `forholdAvklart` og virkningen av enigheten i sporene | Oppsummering | Bare visningen. |
| 45 | `utledning/telling.ts:353` | `stillingen` | `paaberopelsenErTrukket`, `avsluttetAvTe` og `kravetErTrukketForSeg` | Oppsummering | Lager en status per spor for rapporten. |
| 46 | `utledning/telling.ts:382` | `koen` | Statusen `vederlag` fra `stillingen` | Oppsummering | Avgjør hvilke beløp som er med i summen. |
| 47 | `utledning/telling.ts:428` | `summene` | Statusene fra `stillingen` | Oppsummering | Antallene i rapporten. |
| 48 | `utledning/telling.ts:379` | `koen` | `enighetensVirkning` lik «virksom» | Oppsummering | Setter differansen til 0. |
| 49 | `spor/forhold/kommando.ts:175` | `datosperre` | `paaberopelsenErTrukket` og `paaberopesPaaNytt` | Sammensatt | Om datoen kan endres. |
| 50 | `utledning/slikdenvises.ts:57` | `visesSomBortfalt` | `forholdAvvist` | Oppsummering | Bare visningen. |
| 51 | `utledning/innsigelser.ts:189` | `uttalelsen` | Utfallet «står» fra `vurderingen` | Sammensatt | Regnes av standpunktene hver gang og lagres ikke. Følger beslutningstabellen i VS-U137. |
| 52 | `utledning/innsigelser.ts:188` | `uttalelsen` | `iTide` i standpunktet | Utsagn | Det byggherren sier om ett varsel. Riktig nivå. |
| 53 | `utledning/innsigelser.ts:207` | `erGittOpp` | `sier` i uttalelsen før og etter | Sammensatt | Navnet likner en status, men regnes av to standpunkter. |
| 54 | `regler/vederlag.ts:152` | `begrensningPaaberopt` | `varslet_i_tide` eller `paaberopt_foer` | Sammensatt | Slår sammen dette svaret og et svar før. Kilden bør være standpunktet som står. |
| 55 | `regler/vederlag.ts:154` | `beregnPreklusjon` | `varslet_i_tide` for hele kravet og for den særskilte posten | Utsagn | Leser byggherrens svar på ett spørsmål per varsel. |
| 56 | `frosset/standpunkt.ts:112` | `avvisesPrinsipalt` | `iTide`, `oppfylt` og virkningen i standpunktene | Utsagn | Om hele kravet avvises i første lag. |
| 57 | `spor/forhold/utledning.ts:158` | `avslaarForholdet` | `resultat` i standpunktet til forholdet | Utsagn | Riktig nivå: ett standpunkt om én ting. |
| 58 | `spor/forhold/utledning.ts:153` | `frafaller` | `resultat` i standpunktet til forholdet | Utsagn | Riktig nivå. |

**Følger av tabellen**

- `KJENTE_AVVIK` i `kjerne/tester/arkitektur.test.ts:649` er tom, og en test krever at den er tom (linje 1072–1073). Testen fanger altså ingen av oppsummeringene over.
- Grunnen er klassen «predikat» i `kjerne/tester/lesbart/klasse.ts`. `kjerne/tester/lesbart/utledningen.ts:210` fører `forholdAvvist`, `preklusjonGodtatt` og `frafalt` som predikat, uten å begrense hvem som leser dem. `forholdAvklart` (linje 249), `avsluttetAvTe` (linje 199) og `enighetensVirkning` (linje 842) er også ført, med leserne nevnt.
- `sammenfall` er ført som «frosset» i `kjerne/tester/lesbart/dokumentene.ts:262`, uten begrensning på leserne.
- Ingen kommando leser etikettene eller statusen i `visning.ts`. `status`, `betegnelse` og `saksbetegnelse` er bare visning.

## 4. Hvor utfallet avgjøres

Linjetallet er fra første til siste linje i funksjonen, uten dokumentasjonskommentaren. Kallerne er filene som importerer navnet, også gjennom en videreeksport. Kallere i `utledning/`, `regler/` og `spor/*/utledning.ts` er utelatt, men visningen, rapporten og tellingen er med. «–»: bare internt.

| Del | Sted | Funksjon | Linjer | Avgjør | Kallere utenfor |
|---|---|---|---|---|---|
| Gjeldende krav og svar | `utledning/utled.ts:180–230` | `utledKravOmEndringsordre` | 51 | Går gjennom journalen og samler alt utfallet bygger på. | `sakstyper/register.ts` |
| Gjeldende krav og svar | `utledning/utled.ts:238–661` | `utledSporene` | 424 | Leser elementene inn i sporene og kaller resten. | – |
| Gjeldende krav og svar | `utledning/utfylling.ts:82–101` | `delSporene` | 20 | Deler sporene i det som står, og det som er falt bort. | – |
| Gjeldende krav og svar | `utledning/utfylling.ts:104–125` | `fyllSporene` | 22 | Setter gjeldende krav, siste svar og gjeldende svar. | – |
| Gjeldende krav og svar | `utledning/gjeldende.ts:15–19` | `ikkeErstattet` | 5 | Svaret på et krav som ikke er erstattet. | – |
| Gjeldende krav og svar | `utledning/gjeldende.ts:22–28` | `sisteSvaret` | 7 | Siste svar i sporet. | – |
| Gjeldende krav og svar | `utledning/utfylling.ts:127–140` | `svarberegninger` | 14 | Virkningene i hvert svar. | – |
| Gjeldende krav og svar | `utledning/kontroller.ts:67–83` | `kontrollerKravkjedene` | 17 | At kravversjonene er én kjede. | – |
| Gjeldende krav og svar | `utledning/kontroller.ts:86–135` | `kontrollerSvarene` | 50 | At svaret viser til riktig krav og påberopelse. | – |
| Gjeldende krav og svar | `utledning/kontroller.ts:273–310` | `kontrollerSvarkjedene` | 38 | At svarene er én kjede. | – |
| Gjeldende krav og svar | `spor/vederlag/utledning.ts:487–510` | `kontrollerPostene` | 24 | At svaret har alle kravpostene. | – |
| Gjeldende krav og svar | `spor/vederlag/utledning.ts:61–73` | `kravposteneStrider` | 13 | At en ny versjon har eller trekker kravpostene. | `spor/vederlag/kommando.ts` |
| Gjeldende krav og svar | `spor/vederlag/utledning.ts:79–98` | `saerskiltStrider` | 20 | Det samme for den særskilte posten. | `spor/vederlag/kommando.ts` |
| Gjeldende krav og svar | `spor/poster/utledning.ts:45–93` | `posteneStrider` | 49 | Versjonsregelen for postene. | – |
| Gjeldende krav og svar | `spor/poster/utledning.ts:101–113` | `trekketStrider` | 13 | Kontroll av trekk i en ny versjon. | – |
| Gjeldende krav og svar | `spor/poster/utledning.ts:119–128` | `utelattUtenTrekk` | 10 | Poster som mangler i en ny versjon. | – |
| Gjeldende krav og svar | `spor/frist/utledning.ts:403–408` | `fristeneStrider` | 6 | Versjonsregelen for fristene, i utledningen. | – |
| Gjeldende krav og svar | `spor/frist/utledning.ts:414–458` | `stridenIFristene` | 45 | Versjonsregelen for fristene. | `spor/frist/kommando.ts` |
| Gjeldende krav og svar | `spor/frist/utledning.ts:375–392` | `fristeneISporet` | 18 | Fristene i tidligere versjoner. | `spor/frist/kommando.ts`, `spor/frist/visning.ts` |
| Gjeldende krav og svar | `utledning/predikater.ts:119–127` | `venterPaaSvar` | 9 | Om kravet er ubesvart. | `utledning/rapport.ts`, `utledning/visning.ts` |
| Aksept og enighet | `utledning/utfylling.ts:229–256` | `settEnighetene` | 28 | Enigheten per spor. | – |
| Aksept og enighet | `utledning/aksepten.ts:12–16` | `enighetenOm` | 5 | Enigheten om ett svar. | `kommandoer/forutsetninger.ts` |
| Aksept og enighet | `utledning/aksepten.ts:22–47` | `akseptenStrider` | 26 | Om en aksept kan gis. | `kommandoer/handlinger.ts` |
| Aksept og enighet | `utledning/aksepten.ts:49–65` | `kontrollerAksepter` | 17 | Om en aksept kan leses. | – |
| Aksept og enighet | `utledning/gjeldende.ts:217–221` | `svaretSomKanGodtas` | 5 | Svaret som kan godtas nå. | `kommandoer/forutsetninger.ts`, `kommandoer/nyttelast.ts` |
| Aksept og enighet | `utledning/predikater.ts:26–34` | `enighetensVirkning` | 9 | Om enigheten virker. | `utledning/telling.ts`, `utledning/visning.ts` |
| Aksept og enighet | `utledning/predikater.ts:44–51` | `kraveneErAvgjort` | 8 | Om alle kravene er avgjort. | `utledning/visning.ts` |
| Aksept og enighet | `utledning/predikater.ts:134–143` | `svarIkkeGodtatt` | 10 | Om svaret fortsatt kan godtas. | `utledning/visning.ts` |
| Aksept og enighet | `utledning/bestridelsen.ts:56–71` | `avslagetErGodtatt` | 16 | Om avslaget på det bestridte er godtatt. | – |
| Aksept og enighet | `utledning/bestridelsen.ts:74–79` | `godtattAvslaatt` | 6 | De bestridte utsagnene med godtatt avslag. | `kommandoer/bestridelse.ts`, `utledning/telling.ts` |
| Innsigelser | `utledning/innsigelser.ts:88–102` | `medFristen` | 15 | Hva fristen for varselet regnes fra. | – |
| Innsigelser | `utledning/innsigelser.ts:126–143` | `vurderingen` | 18 | Om innsigelsen står, eller byggherren må ta stilling. | – |
| Innsigelser | `utledning/innsigelser.ts:172–197` | `uttalelsen` | 26 | Hva ett svar sier om ett varsel. | – |
| Innsigelser | `utledning/innsigelser.ts:207–217` | `erGittOpp` | 11 | Om innsigelsen er gitt opp. | – |
| Innsigelser | `utledning/innsigelser.ts:223–227` | `fremsettesPaaNytt` | 5 | Om innsigelsen er gjort på nytt. | – |
| Innsigelser | `utledning/innsigelser.ts:233–259` | `detSomErSagt` | 27 | Det siste byggherren har sagt om hvert varsel. | – |
| Innsigelser | `utledning/innsigelser.ts:265–292` | `varsleneSvaretGjelder` | 28 | Varslene et nytt svar tar stilling til. | – |
| Innsigelser | `utledning/innsigelser.ts:295–303` | `lest` | 9 | Samler vurderingene. | – |
| Innsigelser | `utledning/innsigelser.ts:312–319` | `innsigelseneFoer` | 8 | Innsigelsene som står før et brev. | `kommandoer/nyttelast.ts`, `kommandoer/utkastlag.ts`, `spor/forhold/kommando.ts`, `spor/frist/kommando.ts`, `spor/vederlag/kommando.ts`, `lib/kjernesak/fristsvar.ts` |
| Innsigelser | `utledning/innsigelser.ts:402–407` | `uavklarteInnsigelser` | 6 | Innsigelsene byggherren må ta stilling til. | `spor/vederlag/kommando.ts`, `utledning/visning.ts`, `lib/kjernesak/vederlagskrav.ts` |
| Innsigelser | `utledning/innsigelser.ts:410–417` | `innsigelserAaSvarePaa` | 8 | Innsigelsene et «i tide» svarer på. | `kommandoer/nyttelast.ts`, `spor/vederlag/kommando.ts` |
| Innsigelser | `utledning/innsigelser.ts:346–399` | `tidligereInnsigelser` | 54 | Innsigelsene skjemaet viser. | `utledning/visning.ts`, `varden/innsigelser.ts`, `varden/kommandoer.ts` |
| Innsigelser | `utledning/innsigelser.ts:423–438` | `standpunkteneTilVarslene` | 16 | Siste standpunkt til hvert varsel. | `lib/kjernesak/vederlagskrav.ts` |
| Innsigelser | `utledning/innsigelser.ts:466–498` | `innsigelserUtenKravpost` | 33 | Innsigelser uten kravpost, for visningen. | `varden/varsellinjene.ts`, `lib/kjernesak/vederlagskrav.ts` |
| Innsigelser | `utledning/innsigelser.ts:505–509` | `svarenePaaKravFoer` | 5 | Svarene som stenger for svar på varselet alene. | `spor/frist/kommando.ts`, `spor/vederlag/kommando.ts` |
| Innsigelser | `utledning/innsigelser.ts:511–525` | `tilOgMedDagen` | 15 | Svarene til og med dagen. | – |
| Innsigelser | `utledning/innsigelser.ts:528–540` | `innsigelseneISporene` | 13 | Innsigelsene i alle sporene, til frysingen. | `kommandoer/nyttelast.ts`, `kommandoer/skriving.ts`, `kommandoer/utkastlag.ts`, `lib/kjernesak/forholdssvar.ts` |
| Innsigelser | `utledning/innsigelser.ts:546–554` | `varseletGjelderOgsaa3412` | 9 | Om svaret også gjelder punkt 34.1.2. | `kommandoer/lag.ts`, `spor/vederlag/kommando.ts`, `lib/kjernesak/vederlagskrav.ts` |
| Varsler | `utledning/varslene.ts:47–58` | `kravSomVarsler` | 12 | Kravene som kan være varselet. | `kommandoer/forutsetninger.ts`, `kommandoer/nyttelast.ts`, `kommandoer/vedlegg.ts`, `spor/forhold/kommando.ts` |
| Varsler | `utledning/varslene.ts:84–99` | `varseletFoerSvaret` | 16 | Det første varselet før et svar. | `spor/forhold/kommando.ts` |
| Varsler | `utledning/varslene.ts:133–149` | `varseletFoerBrevet` | 17 | Det første varselet saken har nå. | `kommandoer/skriving.ts`, `spor/frist/kommando.ts`, `spor/vederlag/kommando.ts`, `utledning/visning.ts`, `varden/Forholdssvar.svelte`, `varden/Fristsvar.svelte`, `varden/Varselsvar.svelte` og 3 til i `src/` |
| Varsler | `utledning/varslene.ts:105–110` | `varseletForNyttSvar` | 6 | Varselet et nytt svar gjelder. | `spor/forhold/kommando.ts`, `spor/frist/kommando.ts`, `spor/vederlag/kommando.ts` |
| Varsler | `spor/vederlag/utledning.ts:305–328` | `kravpostvarslene` | 24 | Varselet for hver kravpost. | `spor/vederlag/kommando.ts`, `lib/kjernesak/vederlagskrav.ts` |
| Varsler | `spor/vederlag/utledning.ts:272–289` | `varseletForKravposten` | 18 | Varselet for én kravpost nå. | `spor/vederlag/kommando.ts`, `varden/Vederlagssvar.svelte`, `lib/kjernesak/vederlagskrav.ts` |
| Varsler | `spor/vederlag/utledning.ts:365–379` | `varsleneIKravversjonen` | 15 | Varslene i én kravversjon. | – |
| Varsler | `spor/vederlag/utledning.ts:409–418` | `varsleneForKravpostene` | 10 | Varselet eller kravposten selv. | – |
| Trekk og bortfall | `utledning/bortfallet.ts:66–70` | `omfatter` | 5 | Hva et trekk eller en aksept tar med seg. | – |
| Trekk og bortfall | `utledning/bortfallet.ts:76–97` | `avslutningeneI` | 22 | Trekkene og aksepten av avslaget i et brev. | – |
| Trekk og bortfall | `utledning/bortfallet.ts:100–116` | `akseptenAvAvslaget` | 17 | Den siste aksepten av avslaget. | – |
| Trekk og bortfall | `utledning/bortfallet.ts:149–206` | `bortfalletVed` | 58 | Det som faller bort med et brev. | – |
| Trekk og bortfall | `utledning/bortfallet.ts:209–213` | `tattOppIgjen` | 5 | Om forholdet er tatt opp igjen. | – |
| Trekk og bortfall | `utledning/bortfallet.ts:122–125` | `paaberopesPaaNytt` | 4 | Om forholdet påberopes på nytt. | `kommandoer/forutsetninger.ts`, `kommandoer/skriving.ts`, `spor/forhold/kommando.ts` |
| Trekk og bortfall | `utledning/bortfallet.ts:128–132` | `varsletPaaNytt` | 5 | Om forholdet er varslet på nytt. | `kommandoer/forutsetninger.ts` |
| Trekk og bortfall | `utledning/bortfallet.ts:281–301` | `del` | 21 | Kravene og svarene som står eller er falt bort. | – |
| Trekk og bortfall | `utledning/bortfallet.ts:268–271` | `bortfalletISporet` | 4 | Det kravet i sporet falt bort ved. | `kommandoer/forutsetninger.ts`, `utledning/visning.ts`, `server/fullmakt.ts`, `varden/Trekkmerknad.svelte` |
| Trekk og bortfall | `utledning/bortfallet.ts:250–251` | `paaberopelsenErTrukket` | 2 | Om påberopelsen er trukket. | `kommandoer/endringsordre.ts`, `kommandoer/forutsetninger.ts`, `spor/forhold/kommando.ts`, `spor/forhold/visning.ts`, `utledning/telling.ts`, `utledning/visning.ts` |
| Trekk og bortfall | `utledning/bortfallet.ts:261–262` | `kravetErTrukketForSeg` | 2 | Om kravet er trukket alene. | `utledning/telling.ts`, `utledning/visning.ts` |
| Trekk og bortfall | `utledning/kontroller.ts:313–326` | `kontrollerTrekk` | 14 | At trekket gjelder det gjeldende kravet. | – |
| Trekk og bortfall | `utledning/predikater.ts:76–77` | `maaPaaberopesPaaNytt` | 2 | Om forholdet må påberopes på nytt. | `kommandoer/forutsetninger.ts` |
| Trekk og bortfall | `utledning/predikater.ts:84–85` | `avsluttetAvTe` | 2 | Om saken er avsluttet av totalentreprenøren. | `kommandoer/endringsordre.ts`, `utledning/telling.ts`, `utledning/visning.ts`, `server/kontraktsstatus.ts`, `varden/Forholdsoversikt.svelte`, `varden/Korrigering.svelte`, `varden/Kunnskapsdato.svelte` og 2 til i `src/` |
| Trekk og bortfall | `utledning/bestridelsen.ts:21–37` | `trukkedeGrupper` | 17 | Trukne krav mot det bestridte. | – |
| Trekk og bortfall | `utledning/bestridelsen.ts:44–48` | `opphevedeGrupper` | 5 | Opphevede bestridelser. | `kommandoer/bestridelse.ts` |
| Trekk og bortfall | `utledning/bestridelsen.ts:85–90` | `kraveneSomStaar` | 6 | Kravene en endringsordre må ta stilling til. | `kommandoer/poster.ts`, `utledning/telling.ts` |
| Trekk og bortfall | `utledning/bestridelsen.ts:97–102` | `ikkeOpphevet` | 6 | Bestridelser som ikke er opphevet. | `kommandoer/bestridelse.ts` |
| Forholdet | `spor/forhold/utledning.ts:200–248` | `forholdssvaretsVirkning` | 49 | Avklart, avvist, frafalt og endringsordre. | – |
| Forholdet | `spor/forhold/utledning.ts:166–170` | `godtattForholdssvar` | 5 | Svaret på forholdet som er godtatt. | – |
| Forholdet | `spor/forhold/utledning.ts:178–194` | `godtattAvslag` | 17 | Om avslaget på forholdet er godtatt. | – |
| Forholdet | `spor/forhold/utledning.ts:153–155` | `frafaller` | 3 | Om svaret frafaller pålegget. | – |
| Forholdet | `spor/forhold/utledning.ts:158–159` | `avslaarForholdet` | 2 | Om svaret avslår forholdet. | – |
| Forholdet | `spor/forhold/utledning.ts:263–264` | `forholdetErAvvistVedEnighet` | 2 | Om enighetene i kravsporene er uten virkning. | `utledning/visning.ts` |
| Forholdet | `spor/forhold/utledning.ts:257–257` | `trekkAvPaaberopelsenErSperret` | 1 | Om påberopelsen kan trekkes. | `spor/forhold/kommando.ts` |
| Forholdet | `utledning/utfylling.ts:269–286` | `settSubsidiaer` | 18 | Om svaret i et kravspor er subsidiært. | – |
| Forholdet | `utledning/predikater.ts:61–69` | `paaberopelseFor` | 9 | Påberopelsen et svar regnes mot. | `kommandoer/skriving.ts`, `spor/forhold/kommando.ts`, `utledning/visning.ts` |
| Beløp, dager og sum | `regler/vederlag.ts:154–161` | `beregnPreklusjon` | 8 | Innsigelsene med virkning på beløpet. | – |
| Beløp, dager og sum | `regler/vederlag.ts:303–310` | `lagIKravposten` | 8 | Lagene i en kravpost. | `spor/vederlag/frysing.ts` |
| Beløp, dager og sum | `regler/vederlag.ts:318–336` | `lagene` | 19 | Lagene i sporet. | – |
| Beløp, dager og sum | `regler/vederlag.ts:347–372` | `postresultater` | 26 | Beløpet per post og lag. | – |
| Beløp, dager og sum | `regler/vederlag.ts:389–398` | `resultatAvBeloep` | 10 | Godkjent, delvis eller avslått. | – |
| Beløp, dager og sum | `regler/vederlag.ts:515–552` | `beregnVederlag` | 38 | Summen og resultatet. | `spor/vederlag/frysing.ts` |
| Beløp, dager og sum | `regler/frist.ts:55–68` | `resultatAvDager` | 14 | Resultatet for en frist. | `spor/frist/frysing.ts` |
| Beløp, dager og sum | `frosset/standpunkt.ts:104–120` | `avvisesPrinsipalt` | 17 | Om hele kravet avvises. | – |
| Beløp, dager og sum | `frosset/standpunkt.ts:139–142` | `godkjennerHeleKravet` | 4 | Om svaret godkjenner alt. | – |
| Beløp, dager og sum | `frosset/standpunkt.ts:195–201` | `sammenfallet` | 7 | Sammenfallet som fryses. | `frosset/frysing.ts` |
| Beløp, dager og sum | `frosset/standpunkt.ts:221–232` | `enighetsgrunnlag` | 12 | Innholdet i enigheten. | – |
| Beløp, dager og sum | `spor/vederlag/frysing.ts:336–362` | `prinsipaltIVederlaget` | 27 | Beløpet i enigheten. | – |
| Beløp, dager og sum | `spor/vederlag/frysing.ts:375–395` | `godkjennerHeleKravet` | 21 | Fullt godkjent vederlagskrav. | – |
| Beløp, dager og sum | `spor/frist/frysing.ts:69–83` | `fristenGodkjent` | 15 | Fullt godkjent fristkrav. | – |
| Beløp, dager og sum | `spor/frist/utledning.ts:174–182` | `prinsipaltAvslaatteDager` | 9 | Om dager er avslått prinsipalt. | `utledning/visning.ts` |
| Beløp, dager og sum | `spor/frist/utledning.ts:216–264` | `forlengelseneISaken` | 49 | Dagene som forlenger fristen. | – |
| Beløp, dager og sum | `spor/frist/utledning.ts:272–286` | `enighetenOmDagene` | 15 | Dagene partene er enige om. | `kommandoer/endringsordre.ts`, `kommandoer/poster.ts`, `lib/kjernesak/endringsordre.ts` |
| Beløp, dager og sum | `utledning/oppgjoeret.ts:126–133` | `kravetMotDetSomStaar` | 8 | Beløpet mot det som står. | `kommandoer/poster.ts`, `utledning/telling.ts` |
| Beløp, dager og sum | `utledning/oppgjoeret.ts:193–209` | `dageneMotDetSomStaar` | 17 | Dagene mot det som står. | `kommandoer/poster.ts` |
| Registrert og dato | `utledning/registreringen.ts:116–162` | `registreringer` | 47 | De registrerte brevene og rettingene av dem. | – |
| Registrert og dato | `utledning/registreringen.ts:260–263` | `dokumentasjonIBrevet` | 4 | Hva i et registrert brev som er uten virkning. | – |
| Registrert og dato | `utledning/registreringen.ts:274–292` | `strid` | 19 | Hva som strider mot journalen. | – |
| Registrert og dato | `utledning/registreringen.ts:308–374` | `registreringenStrider` | 67 | Om et registrert brev får virkning. | – |
| Registrert og dato | `utledning/registreringen.ts:380–391` | `kravetStrider` | 12 | Om et krav strider mot journalen. | – |
| Registrert og dato | `utledning/registreringen.ts:394–404` | `svaretStrider` | 11 | Om et svar strider mot journalen. | – |
| Registrert og dato | `utledning/registreringen.ts:407–421` | `utsagnetStrider` | 15 | Om et utsagn strider mot journalen. | – |
| Registrert og dato | `utledning/gjeldende.ts:35–43` | `sendtFoerSisteKrav` | 9 | Registrert krav med eldre dato. | `kommandoer/skriving.ts`, `spor/forhold/kommando.ts`, `lib/kjernesak/eldrekrav.ts` |
| Registrert og dato | `utledning/gjeldende.ts:52–71` | `kravversjoneneKravetProevesMot` | 20 | Versjonene et krav prøves mot. | `spor/frist/kommando.ts`, `spor/vederlag/kommando.ts`, `lib/kjernesak/eldrekrav.ts` |
| Registrert og dato | `utledning/gjeldende.ts:78–90` | `sendtFoerGjeldendeSvar` | 13 | Registrert svar med eldre dato. | `kommandoer/forutsetninger.ts`, `kommandoer/nyttelast.ts`, `kommandoer/skriving.ts` |
| Registrert og dato | `utledning/gjeldende.ts:98–101` | `kravversjonenPaaDagen` | 4 | Kravversjonen på en dag. | `kommandoer/handlinger.ts`, `varden/Forholdssvar.svelte`, `varden/kommandoer.ts` |
| Registrert og dato | `utledning/gjeldende.ts:108–115` | `paaberopelsenPaaDagen` | 8 | Påberopelsen på en dag. | `kommandoer/handlinger.ts`, `kommandoer/nyttelast.ts`, `kommandoer/utkastlag.ts`, `spor/vederlag/kommando.ts`, `varden/kommandoer.ts` |
| Registrert og dato | `utledning/gjeldende.ts:134–153` | `forholdssvaretPaaDagen` | 20 | Svaret på forholdet på en dag. | – |
| Registrert og dato | `utledning/gjeldende.ts:162–179` | `svaretPaaForholdetPaaDagen` | 18 | Det samme, for frysingen. | `kommandoer/skriving.ts`, `kommandoer/utkastlag.ts`, `varden/kommandoer.ts` |
| Registrert og dato | `utledning/gjeldende.ts:185–194` | `kravversjonenGjaldt` | 10 | Om en versjon gjaldt på dagen. | – |
| Registrert og dato | `utledning/gjeldende.ts:197–211` | `gjaldtIKjeden` | 15 | Hjelper for den over. | – |
| Registrert og dato | `utledning/gjeldende.ts:228–247` | `svaretKunneGodtas` | 20 | Om et svar kunne godtas på dagen. | `kommandoer/handlinger.ts`, `varden/korrespondansen.ts` |
| Registrert og dato | `utledning/gjeldende.ts:254–273` | `svaretStod` | 20 | Om et svar sto på dagen. | – |
| Registrert og dato | `utledning/slikdensto.ts:19–44` | `slikDenSto` | 26 | Saken slik den sto på dagen. | – |
| Registrert og dato | `utledning/bortfallet.ts:240–241` | `stoPaaDagen` | 2 | Om noe sto på dagen. | – |
| Registrert og dato | `utledning/rettingen.ts:66–75` | `sakenPaaDagen` | 10 | Dagen og rettingene et brev leses med. | `kommandoer/avvisning.ts`, `kommandoer/handlinger.ts`, `kommandoer/skriving.ts`, `spor/vederlag/kommando.ts`, `utledning/visning.ts`, `varden/Forholdssvar.svelte`, `varden/Fristkrav.svelte`, `varden/Fristsvar.svelte` og 9 til i `src/` |
| Registrert og dato | `utledning/utfylling.ts:198–223` | `settForholdssvarene` | 26 | Svaret på forholdet hvert svar ble regnet med. | – |
| Registrert og dato | `utledning/utfylling.ts:50–76` | `settAnnetVarsel` | 27 | Svar som gjaldt et annet varsel. | – |
| Registrert og dato | `spor/vederlag/utledning.ts:163–166` | `eldreKravFoer` | 4 | Registrerte krav før en dag. | `spor/vederlag/kommando.ts`, `lib/kjernesak/vederlagskrav.ts` |
| Registrert og dato | `spor/vederlag/utledning.ts:350–354` | `etterDatoen` | 5 | Kravene sortert etter dato. | – |
| Registrert og dato | `spor/vederlag/utledning.ts:392–403` | `varslerIEldreKrav` | 12 | Varsler i eldre registrerte krav. | `spor/vederlag/visning.ts` |

**Linjer per del**

| Del | Funksjoner | Linjer |
|---|---|---|
| Gjeldende krav og svar | 20 | 855 |
| Aksept og enighet | 10 | 130 |
| Innsigelser | 18 | 306 |
| Varsler | 8 | 118 |
| Trekk og bortfall | 18 | 197 |
| Forholdet | 9 | 106 |
| Beløp, dager og sum | 19 | 324 |
| Registrert og dato | 26 | 444 |
| Sum | 128 | 2480 |

**Felt i utledningen som `server/` og `src/` leser direkte**

Søket gjelder `<saken>.spor.<spor>.<felt>` og `u.<felt>`, `saken.<felt>` og `utledning.<felt>` uten testfiler. Felt lest ved destrukturering eller gjennom en lokal variabel mangler, så tallene er minstetall.

| Felt | Treff | Filer | Eksempel |
|---|---|---|---|
| `spor.gjeldendeKrav` | 51 | 25 | `server/fullmakt.ts:169` |
| `spor.gjeldendeSvar` | 25 | 18 | `src/lib/components/varden/Forbeholdet.svelte:26` |
| `journal` | 17 | 9 | `server/brev.ts:100` |
| `spor.krav` | 16 | 11 | `src/lib/components/varden/Fristkrav.svelte:914` |
| `svar` | 8 | 4 | `src/lib/components/varden/Vederlagsoversikt.svelte:91` |
| `spor.svarPaaVarsler` | 7 | 5 | `src/lib/components/varden/Sporlesing.svelte:429` |
| `forstaatt` | 7 | 6 | `server/forlengelser.ts:30` |
| `inngaarIEndringsordre` | 7 | 5 | `server/kommandoer.ts:846` |
| `spor.kravUtenforRekken` | 6 | 4 | `src/lib/components/varden/Lagttilmerknader.svelte:46` |
| `ikkeVurderteBrev` | 5 | 5 | `src/lib/components/varden/Forholdsoversikt.svelte:95` |
| `spor.enighet` | 4 | 4 | `src/lib/components/varden/Paaberopelsesversjon.svelte:68` |
| `rettinger` | 4 | 3 | `src/lib/components/varden/lesing.ts:833` |
| `versjon` | 4 | 4 | `server/saker.ts:129` |
| `spor.svarUtenforRekken` | 3 | 2 | `src/lib/components/varden/Lagttilmerknader.svelte:49` |
| `bortfall` | 3 | 3 | `src/lib/components/varden/oppdatertkrav.ts:195` |
| `spor.varsler` | 2 | 2 | `src/lib/components/varden/Fristoversikt.svelte:63` |
| `spor.foresporsler` | 2 | 1 | `src/lib/components/varden/Fristoversikt.svelte:66` |
| `datoopplysninger` | 2 | 1 | `src/lib/components/varden/lesing.ts:626` |
| `kunnskapsdatoer` | 2 | 1 | `src/lib/components/varden/lesing.ts:631` |
| `frafalt` | 2 | 2 | `src/lib/components/varden/svaretutenfor.ts:46` |
| `registrerteBrev` | 2 | 2 | `src/lib/components/varden/Sporlesing.svelte:389` |
| `endringsordre` | 2 | 1 | `src/lib/components/varden/nysak.ts:232` |
| `spor.enigheterOmEldreSvar` | 1 | 1 | `src/lib/components/varden/Sporlesing.svelte:612` |
| `spor.kravpostvarsler` | 1 | 1 | `src/lib/kjernesak/vederlagskrav.ts:139` |
| `spor.subsidiaer` | 1 | 1 | `src/lib/components/varden/Sporlesing.svelte:835` |
| `spor.svar` | 1 | 1 | `src/lib/components/varden/lesing.ts:538` |
| `elementer` | 1 | 1 | `src/lib/kjernesak/vederlagskrav.ts:178` |
| `datoerVedSvar` | 1 | 1 | `src/lib/components/varden/lesing.ts:885` |
| `forholdAvklart` | 1 | 1 | `src/lib/components/varden/Sporlesing.svelte:602` |
| `sammeKorrespondanse` | 1 | 1 | `src/lib/components/varden/lesing.ts:282` |
| `sendtSammeDag` | 1 | 1 | `src/lib/components/varden/lesing.ts:585` |
| `opplysninger` | 1 | 1 | `src/lib/components/varden/lesing.ts:642` |

Ingen direkte treff: `spor.sisteSvar`, `spor.tidligereVarsler`, `begrensninger`, `varsleneVedSvaret`, `utenVirkning`, `bortfalt`, `forholdAvvist`, `bestridelsen`, `preklusjonGodtatt`, `paaberopelserUtenVarsel3412`, `regelversjon`. Disse feltene når visningen gjennom funksjonene i kjernen, for eksempel `beggeDelene` og `slikDenVises`.

