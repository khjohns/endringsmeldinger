# Komponentene i Varden

_Generert av [`komponentkatalog.ts`](../src/lib/komponentkatalog.ts) fra hodekommentaren i hver
komponent. Rett hodekommentaren, ikke denne fila, og skriv fila på nytt med
`node src/lib/komponentkatalog.ts`._

En komponent i `src/lib/components/varden/` står her når to filer eller flere i `src/`
importerer den. Testene og komponentdemoen i `src/routes/demo/komponenter/` telles ikke.
Kolonnen til høyre er første setning i hodekommentaren. Beslutningene om hvordan et mønster
virker, står i [«Mønstre» i `system.md`](system.md#mønstre).

| Komponent | Importører | Hva den er |
| --- | ---: | --- |
| [`Arbeidsflate`](../src/lib/components/varden/Arbeidsflate.svelte) | 8 | Arbeidet i sporet (Varden, prinsipp 8): hovedkolonnen med det brukeren gjør nå, og høyre kolonne med det som støtter arbeidet. |
| [`Avkrysninger`](../src/lib/components/varden/Avkrysninger.svelte) | 10 | Flere avkrysninger i én gruppe, som kort med samme høyde og flate som valgkortene i `Valg`: kravene en post i endringsordren gjelder (#3000). |
| [`Blankettdel`](../src/lib/components/varden/Blankettdel.svelte) | 2 | En del av et brev i blankettform (#3165, BL-1–BL-27 i docs/design/prototyper/brevblankett.md): overskriften med delnummeret, rutene, tabellene med fotnotene og partens egne ord. |
| [`Brev`](../src/lib/components/varden/Brev.svelte) | 4 | Brevet som lesespalte (Varden, skjerm C og D). |
| [`Brevkontroll`](../src/lib/components/varden/Brevkontroll.svelte) | 25 | Brevet før sending (Varden, skjerm C): den låste teksten kjernen lager for kommandoen som lesespalte, og sendepanelet med virkningen av brevet. |
| [`Brevpanel`](../src/lib/components/varden/Brevpanel.svelte) | 6 | Oppføringen som er valgt i brevtråden, ved siden av tråden (U-16 i BF-44 og BF-49): brevet slik det ble sendt, eller registreringene av korrespondanse lagt til. |
| [`Brevskjema`](../src/lib/components/varden/Brevskjema.svelte) | 6 | Skallet for et skjema som blir et brev (#2119): utkastkortet, oppsummeringen av det som mangler, spørsmålene, knappen til brevkontrollen og «Forkast utkast» nederst (#3020), og høyre kolonne med panelet og tidslinja, eller brevet ved siden av. |
| [`Brevsteg`](../src/lib/components/varden/Brevsteg.svelte) | 2 | Stegviseren for skjemaet og brevkontrollen (#2190). |
| [`Brevtraad`](../src/lib/components/varden/Brevtraad.svelte) | 3 | Brevtråden, felles for sidene for forholdet, vederlaget og fristen (#1898, system.md «Brevene»): brevene nyest først, med parten i ringen, datoen, hva brevet er og brevnummeret, i én radform for alle oppføringene (U-5 og U-8 i BF-44, system.md «Brevtråden, versjon 3»). |
| [`Catendalenke`](../src/lib/components/varden/Catendalenke.svelte) | 2 | Lenken til saken i Catenda, på raden med «Saker»: i omslaget, i raden for saken der panelet er felt inn, og over tittelen på mobil (#2994). |
| [`Datobrev`](../src/lib/components/varden/Datobrev.svelte) | 3 | Skjemaet for et eget brev der TE oppgir én dato: korrigeringen av datoen i påberopelsen (BF-02A), datoen etter punkt 34.1.3 (BF-48) og rettingen av datoen for et varsel i et dokument (VS-U146 punkt 11). |
| [`Datofelt`](../src/lib/components/varden/Datofelt.svelte) | 8 | Et datofelt i skjemaene, i rammen `Felt` (system.md, «Feltene står under hverandre», #2119). |
| [`Datokontroll`](../src/lib/components/varden/Datokontroll.svelte) | 8 | Påminnelsen om å kontrollere datoene når varselet er eldre enn dagen pålegget ble mottatt eller forholdet ble kjent (VS-U146 punkt 17). |
| [`Datolinjer`](../src/lib/components/varden/Datolinjer.svelte) | 2 | Datoene under et brev i tråden på siden for et krav: linjene fra siden, som datoen etter § 34.1.3, og akseptfristen over handlingene ved byggherrens svar (U-11, HF-U23 punkt 4). |
| [`Datorader`](../src/lib/components/varden/Datorader.svelte) | 6 | Datoene ved spørsmålet om varselet i svarskjemaene, som rader med navn, dato og kilde, og summen i kalenderdager (`system.md`, «Datoene ved varselet står som rader», #3016, #3018). |
| [`Dokumentpunkter`](../src/lib/components/varden/Dokumentpunkter.svelte) | 2 | Det partene har sagt i et dokument lagt til (OV-U150 punkt 2 og 4): hva det er, hva det gjelder, hvem som har sagt det, og hva det svarer på. |
| [`Dokumentsier`](../src/lib/components/varden/Dokumentsier.svelte) | 3 | Linja der saken ellers sier at noe ikke er besvart: kravet er trukket eller falt bort, endringsordren er svaret eller omfatter saken, eller et dokument sier noe annet, og det endrer ikke utfallet (OV-U150 punkt 4). |
| [`Endretkrav`](../src/lib/components/varden/Endretkrav.svelte) | 2 | Det totalentreprenøren har endret i posten siden byggherren begynte på svaret, rett over valgene som må tas på nytt (U-9 i BF-55, #3465). |
| [`Endringsordrenavn`](../src/lib/components/varden/Endringsordrenavn.svelte) | 6 | Endringsordren med nummeret som lenke til den, som «Endringsordre EO-1», og «Endringsordren» så lenge nummeret ikke er kjent. |
| [`Feilside`](../src/lib/components/varden/Feilside.svelte) | 2 | Hele siden når prosjektet, innloggingen eller siden selv ikke kan åpnes (system.md, «Meldingene har tre former»). |
| [`Felt`](../src/lib/components/varden/Felt.svelte) | 4 | Rammen rundt et felt i skjemaene: labelen over, hjelpeteksten under labelen, feltet og feilmeldingen under (system.md, «Feltene står under hverandre», #2119). |
| [`Feltetikett`](../src/lib/components/varden/Feltetikett.svelte) | 2 | Labelen over et felt i skjemaene, med «Valgfri» til høyre på linja (system.md, «Feltene står under hverandre» og «Høyst tre nivåer av flater», #2059). |
| [`Filvalg`](../src/lib/components/varden/Filvalg.svelte) | 4 | Filvalget i Varden (F-7 i BF-05, #1037): nettleserens filvelger, som i skissen, med filene lastet opp etter hvert som de velges. |
| [`Fold`](../src/lib/components/varden/Fold.svelte) | 4 | En seksjon som kan foldes. |
| [`Forbehold`](../src/lib/components/varden/Forbehold.svelte) | 3 | Forbeholdet sist i kravskjemaene og svarskjemaene (LV-U74, LV-U95, #2720): en egen valgfri seksjon med et felt som vokser med teksten. |
| [`Forbeholdet`](../src/lib/components/varden/Forbeholdet.svelte) | 2 | Forbeholdet etter GR-U34 i kortet «Kravet og svaret», én gang: det svaret ble sendt med, og stillingen i forholdet nå (U-3 og D-3 i BF-44, D-11 i BF-45), med lenke til forholdet. |
| [`Forholdsgrunn`](../src/lib/components/varden/Forholdsgrunn.svelte) | 4 | Grunnen fra svaret på forholdet i «Gjelder hvis» i svaret på et krav. |
| [`Forkastutkast`](../src/lib/components/varden/Forkastutkast.svelte) | 7 | «Forkast utkast» nederst i utkastet, med en dialog som spør først (oppdragsgiver 06.11 og 07.11, PR 1650). |
| [`Gjeldendefrist`](../src/lib/components/varden/Gjeldendefrist.svelte) | 2 | Gjeldende frist for én frist i fristtabellen (D-9, EO-U77): datoen i kontrakten med dagene i de sendte endringsordrene, og dagene som ikke er med i den, med lenker til sakene, eller hvorfor den ikke kan regnes (MM-U2, KA-U79). |
| [`Gjelderhvis`](../src/lib/components/varden/Gjelderhvis.svelte) | 5 | «Subsidiært» over et spørsmål i svaret, som dempet tekst (#3024). |
| [`Hjemmel`](../src/lib/components/varden/Hjemmel.svelte) | 4 | Bestemmelsen i NS 8407 til høyre på linja med overskriften i et skjema og med punktet i panelet (#3021), som dempet tekst og ikke som et merke (OV-U75, system.md, «Høyst tre nivåer av flater», #1925). |
| [`Hovedlinjer`](../src/lib/components/varden/Hovedlinjer.svelte) | 2 | Hovedlinjene i brevet (Varden, skjerm B): standpunktene og beløpene slik kjernen forhåndsviser brevet, i brevets rekkefølge og med laget. |
| [`IkkeSendtSomBrev`](../src/lib/components/varden/IkkeSendtSomBrev.svelte) | 3 | Lista over det partene har sagt i dokumenter, og som ikke er sendt som brev (OV-U150 punkt 4). |
| [`Knapp`](../src/lib/components/varden/Knapp.svelte) | 53 | Knappen i Varden: 6 px radius, minst 44 px høy. |
| [`Knapperad`](../src/lib/components/varden/Knapperad.svelte) | 11 | To eller tre korte svar som utelukker hverandre, som vannrette knapper i et spor (`system.md`, «Knapperaden», variant A i skissen `vederlagssvar-knapper.html`, #3016). |
| [`Korrespondansen`](../src/lib/components/varden/Korrespondansen.svelte) | 2 | Dokumentet partene har sendt eller fått utenfor løsningen (OV-U150 punkt 2): typen, datoen det ble sendt, sendemåten for et brev (U-1 i BF-49), filen (OV-U153) og den korte beskrivelsen. |
| [`Kortbrev`](../src/lib/components/varden/Kortbrev.svelte) | 4 | Rammen for et kort brev fra TE om én opplysning i saken: `Datobrev` for en dato, og byttet av varselet. |
| [`Kravkort`](../src/lib/components/varden/Kravkort.svelte) | 5 | Kortet under tråden på siden for et krav: overskriften, brevene kortet leser av, og innholdet (U-2 i BF-44 og BF-45). |
| [`Kravpunkter`](../src/lib/components/varden/Kravpunkter.svelte) | 5 | Panelet «Punktene i brevet» til høyre i TEs krav om vederlagsjustering (U-5, U-15 og U-16 i BF-14) og fristforlengelse (#2696), og i byggherrens svar (#2709): ett punkt per avsnitt i skjemaet med status, og kravpostene under punktet. |
| [`Lastefeil`](../src/lib/components/varden/Lastefeil.svelte) | 7 | Innholdet kunne ikke hentes: tittelen, forklaringen, «Prøv igjen» og klokkeslettet for siste forsøk (system.md, «Meldingene har tre former»). |
| [`Linjefelt`](../src/lib/components/varden/Linjefelt.svelte) | 13 | Et felt i skjemaene med labelen over, hjelpeteksten under labelen, feltet med enheten og feilmeldingen under (system.md, «Feltene står under hverandre», #1925). |
| [`Maalrad`](../src/lib/components/varden/Maalrad.svelte) | 2 | Én rad på målestokken i kortet «Kravet og svaret» (BF-44 og BF-45, U-2): navnet og verdien, og målet under, åpent for kravet og fylt for et lag i svaret. |
| [`Manglene`](../src/lib/components/varden/Manglene.svelte) | 4 | Oppsummeringen øverst i et krav- eller svarskjema av det som mangler før brevet kan lages, med en lenke til hvert felt (MM-U32). |
| [`Melding`](../src/lib/components/varden/Melding.svelte) | 30 | En status eller en forklaring på nøytral flate (system.md, «Meldingene har tre former»). |
| [`Nedtrekk`](../src/lib/components/varden/Nedtrekk.svelte) | 3 | En nedtrekksliste, når alternativene er for mange til å vises (system.md, «Label og hjelpetekst»): brevet et innlegg viser til, og hva et punkt i et dokument er og svarer på. |
| [`NySak`](../src/lib/components/varden/NySak.svelte) | 4 | Skjemaet for ny sak (BF-05, #1481): TE velger forholdet, skriver tittelen og beskrivelsen, oppgir datoen og kontrollerer brevet før det sendes. |
| [`Oppdatersiden`](../src/lib/components/varden/Oppdatersiden.svelte) | 2 | Lenken «Oppdater siden» i en melding om noe som ikke kunne hentes eller beregnes (system.md, «Meldingene har tre former»). |
| [`Oppgjoersfelt`](../src/lib/components/varden/Oppgjoersfelt.svelte) | 2 | Oppgjørsformen med feltet den tar, i en post om vederlaget: fast sum med beløpet, enhetsprisene med valget av kontraktens eller justerte (punkt 34.3.2) og regningsarbeid med overslaget. |
| [`Panelramme`](../src/lib/components/varden/Panelramme.svelte) | 6 | Rammen om panelet i høyre kolonne i et skjema som blir et brev: stegviseren og utkaststempelet i hodet, og stiplet kant (system.md, «Utkastet er brevet mens det skrives», og «Krav om vederlagsjustering»). |
| [`Postliste`](../src/lib/components/varden/Postliste.svelte) | 2 | Postene i et svar med én åpen post om gangen; de andre står som en leselinje med svaret slik det står i brevet (#1739, system.md). |
| [`Prosjektfaner`](../src/lib/components/varden/Prosjektfaner.svelte) | 2 | Fanene «Saker» og «Rapport» rett under topplinja, på sakslisten og rapporten (U-1 i BF-53). |
| [`Rapport`](../src/lib/components/varden/Rapport.svelte) | 2 | Rapporten for prosjektet (BF-53, #3101), etter prototypen `docs/design/prototyper/rapporten-for-prosjektet.html`: nøkkeltallene, forklaringen og sakene gruppert etter forholdet, med utvalget bak et nøkkeltall, søket, filtrene og sorteringen. |
| [`Rapportcelle`](../src/lib/components/varden/Rapportcelle.svelte) | 2 | Verdiene i en celle i rapporten, med linjene under og stolpen (U-7, U-8 og U-13 i BF-53). |
| [`Rapportgruppeknapp`](../src/lib/components/varden/Rapportgruppeknapp.svelte) | 2 | Knappen som åpner og lukker en gruppe i rapporten (U-2 i BF-53). |
| [`Rapportledd`](../src/lib/components/varden/Rapportledd.svelte) | 2 | En tekst i rapporten med saker leseren kan gå til (U-5 og U-16 i BF-53): linja under tittelen og regnestykket bak et nøkkeltall. |
| [`Rapportsak`](../src/lib/components/varden/Rapportsak.svelte) | 2 | Saken i en rad i rapporten: koden som lenke til saken, tittelen og linja under (U-5, U-8 og U-16 i BF-53). |
| [`Saksomslag`](../src/lib/components/varden/Saksomslag.svelte) | 2 | Panelet til venstre i saken: saksomslaget med saken, sporene og partene, og det samme for et skjema før saken finnes (panel B i `vederlagsoversikt.html`, #1899, #2994). |
| [`Samlettekst`](../src/lib/components/varden/Samlettekst.svelte) | 2 | Tekst i brevblanketten der beløp, dager, postnumre, bestemmelser og koder ikke deles ved linjeskift (#3165). |
| [`Sendeknapp`](../src/lib/components/varden/Sendeknapp.svelte) | 4 | Primærknappen i et skjema, med sendehindringen under (system.md, «En knapp er aldri sperret», #2118). |
| [`Sendtstempel`](../src/lib/components/varden/Sendtstempel.svelte) | 2 | «Sendt …» med dato og klokkeslett, utenfor arket: i verktøylinja over brevet i brevpanelet og over brevet i kvitteringen (LV-U102). |
| [`Skjemafot`](../src/lib/components/varden/Skjemafot.svelte) | 5 | Foten i et skjema som blir et brev: knappen til brevkontrollen med «Forkast utkast» ved siden av, under en linje etter det siste punktet (#3020, #3065). |
| [`Skjemasteg`](../src/lib/components/varden/Skjemasteg.svelte) | 6 | Stegviseren i et skjema som blir et brev: i panelet, eller over arket under 1181 px (#2696). |
| [`Skjematidslinje`](../src/lib/components/varden/Skjematidslinje.svelte) | 8 | Tidslinja ved siden av et skjema (U-10 til U-14 i BF-52): datoene i forholdet og i kravet brevet gjelder, datoene parten fyller ut, og fristene. |
| [`Spoersmaal`](../src/lib/components/varden/Spoersmaal.svelte) | 9 | Et spørsmål i et skjema: overskriften med bestemmelsen i NS 8407 som dempet tekst (OV-U75, «Høyst tre nivåer av flater» i `system.md`), feltene under (#1925, #2035). |
| [`Sporside`](../src/lib/components/varden/Sporside.svelte) | 3 | Kortet øverst på siden for forholdet og for et krav, med overskriften uten hjemmel (U-1 i BF-44 og BF-45), hvem som sendte siste brev, og brevtråden under (#2180). |
| [`Standpunktlinje`](../src/lib/components/varden/Standpunktlinje.svelte) | 2 | Et standpunkt i panelet ved skjemaet, slik kjernen forhåndsviser brevet: vilkåret over standpunktet når det har et, og beløpene i tabelltall (#1465, A4). |
| [`Standpunktliste`](../src/lib/components/varden/Standpunktliste.svelte) | 2 | Standpunktene i kortet «Kravet og svaret» (BF-44 U-2 og BF-45 U-3). |
| [`Stansetlevering`](../src/lib/components/varden/Stansetlevering.svelte) | 2 | Et brev der leveringen til Catenda er stanset, i kvitteringen og i tråden (LV-U16, LV-U94, skjerm E i prototypen `bf-01-svar.html`). |
| [`Subsidiaersetning`](../src/lib/components/varden/Subsidiaersetning.svelte) | 4 | Setningen under svaret som gjør svarene under subsidiære (#3024). |
| [`Svarhistorikk`](../src/lib/components/varden/Svarhistorikk.svelte) | 6 | Byggherrens tidligere svar over spørsmålet om varselet i et brevskjema (VS-U178). |
| [`Svarliste`](../src/lib/components/varden/Svarliste.svelte) | 2 | Byggherrens sendte svar om varslene, med datoen, brevet, standpunktet, kravet det gjaldt og begrunnelsen i brevet (VS-U178). |
| [`Svarskjema`](../src/lib/components/varden/Svarskjema.svelte) | 5 | Byggherrens svar på påberopelsen av forholdet og på et krav om vederlag eller frist, i skallet for brevskjemaene (`Brevskjema`, #1925, #2009, #2119): skjemaet vurderer, panelet viser hovedlinjene slik kjernen forhåndsviser svaret, og brevet viser alt (prinsipp 3). |
| [`Svarutfelling`](../src/lib/components/varden/Svarutfelling.svelte) | 4 | De tidligere svarene om et varsel på siden for saken, bak «2 tidligere svar» (VS-U178). |
| [`Tekstomraade`](../src/lib/components/varden/Tekstomraade.svelte) | 14 | Et tekstfelt over flere linjer i skjemaene, i rammen `Felt` (system.md, «Feltene står under hverandre», #2119). |
| [`Terminomerke`](../src/lib/components/varden/Terminomerke.svelte) | 3 | Kombinasjonsmerket i Termino (#3048, «Merket er Termino» i `.interface-design/system.md`). |
| [`Tidligeresvar`](../src/lib/components/varden/Tidligeresvar.svelte) | 3 | Det tidligere svaret nederst i kortet «Kravet og svaret» og «Påberopelsen og svaret» (#3107): det byggherrens gjeldende svar senker (S-1 i #2014, HF-U29 punkt 8, HF-U33), og enighetene om eldre svar med om det gjeldende svaret stemmer med dem (S-2 i #2014, OV-U110). |
| [`Tidslinje`](../src/lib/components/varden/Tidslinje.svelte) | 3 | Tidslinja i sporet (Varden, valget 27.10 i #1331): datoene partene har oppgitt (ring), brev som er sendt (fylt prikk) og brev som er registrert (firkant), med kilden for hver. |
| [`TilSakslisten`](../src/lib/components/varden/TilSakslisten.svelte) | 2 | Lenken «Saker» foran saken, til sakslisten i prosjektet (#2987 valg 3, #2992). |
| [`Tilbakelenke`](../src/lib/components/varden/Tilbakelenke.svelte) | 5 | Lenken tilbake til en annen visning, med `ArrowLeft` foran teksten: «Saker», «Tilbake til saken» og «Tilbake til utkastet» (system.md, «Navigasjonsikonene», #2992). |
| [`Trekkmerknad`](../src/lib/components/varden/Trekkmerknad.svelte) | 3 | Merknaden i sporhodet når sporet er trukket, eller når avslaget på forholdet eller innsigelsen etter punkt 32.2 er godtatt, med brevet det står i (#2642, VS-U146 punkt 12 og 20). |
| [`Usendtutkast`](../src/lib/components/varden/Usendtutkast.svelte) | 2 | Et utkast som ikke kan sendes lenger: grunnen, det parten har skrevet, så teksten kan kopieres, og «Forkast utkast» (svaret 24.12 i #3344, #2104). |
| [`Utfelling`](../src/lib/components/varden/Utfelling.svelte) | 2 | Et dempet ord med pil som åpner innholdet under, med streken til venstre (#3024). |
| [`Utkastkort`](../src/lib/components/varden/Utkastkort.svelte) | 5 | Arket mens brevet skrives. |
| [`Utkaststempel`](../src/lib/components/varden/Utkaststempel.svelte) | 6 | Stempelet i brevhodet mens brevet skrives og kontrolleres, og ved TEs utkast i sakslisten (system.md, #2178, #1508). |
| [`Valg`](../src/lib/components/varden/Valg.svelte) | 13 | Valgkortene i Varden: ekte radioknapper i en `fieldset` med spørsmålet som `legend`, eller én avkrysning med samme form. |
| [`Valgfri`](../src/lib/components/varden/Valgfri.svelte) | 4 | Teksten i en label eller et spørsmål over et valgfritt felt, med «Valgfri» til høyre på linja (system.md, «Et valgfritt felt har «Valgfri» til høyre», oppdragsgiver 16.11). |
| [`Valgfrittvarsel`](../src/lib/components/varden/Valgfrittvarsel.svelte) | 2 | Valget om å vise til et varsel når forholdet ikke krever et etter punkt 32.2 (VS-U167). |
| [`Vardensak`](../src/lib/components/varden/Vardensak.svelte) | 4 | Varden: eksperimentell saksvisning (#1331, konseptet i docs/design/konsept-varden/). |
| [`Varseldatoer`](../src/lib/components/varden/Varseldatoer.svelte) | 2 | Datoene ved spørsmålet om varselet i svarskjemaet: når TE ble klar over forholdet, når varselet og kravet ble sendt, og tiden til varselet, eller til kravet når det er varselet. |
| [`Varselendring`](../src/lib/components/varden/Varselendring.svelte) | 2 | Merket ved byggherrens svar når totalentreprenøren har byttet varselet eller rettet datoen for det etter svaret (VS-U146 punkt 11): det som er endret, og hva svaret gjelder. |
| [`Varselspoersmaal`](../src/lib/components/varden/Varselspoersmaal.svelte) | 3 | Spørsmålet om byggherren har en innsigelse mot varslene etter én bestemmelse, i svaret på vederlagskravet (VS-U146 punkt 12 og 14). |
| [`Varselvalg`](../src/lib/components/varden/Varselvalg.svelte) | 2 | Varslene etter punkt 32.2 påberopelsen bygger på, i en sak som finnes (VS-U146 punkt 9 og 10): varslene i dokumenter og brev i saken, tidligere krav, og brevet selv. |
| [`VarslerOgDatoer`](../src/lib/components/varden/VarslerOgDatoer.svelte) | 3 | Tidslinja «Varsler og datoer» under tråden på sidene for sporene (BF-52): varslene som er gitt, datoene partene har oppgitt og akseptfristene, uten brevene. |
