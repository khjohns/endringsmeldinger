# Kartlegging 3: fristen og datoene

Kjernen på commit `d981b8d`, lest mot VS-U146, OV-U150, VS-U147, EO-U77 og KA-U96. **55 rader: 7 faller, 22 endres, 9 mangler, 17 står.**

- **Viktigst:** Vernet for dagene i svaret på forespørselen gjelder i dag hele kravet og alle senere krav. Krevde totalentreprenøren 10 dager i svaret og 14 i neste krav, kan byggherren ikke gjøre innsigelse mot de fire nye (FR-10).
- Regnestykket med tre, fire og fem tall finnes alt, i riktig rekkefølge. Det som mangler, er at innsigelsen kan gjelde noen av fristene (FR-13).
- Fristkravet sier ikke hvilke varsler det bygger på. Det er grunnlaget for de fleste av de andre endringene (FR-29).
- Datoen løsningen regner med, følger i dag sammenfallet og ikke endringsordren. En endringsordre med 10 dager som ikke gjengir en enighet, flytter ikke datoen (FR-21).

«Kjørt» er forløp i `/tmp/claude-0/s/698668342022/scratchpad/kjoer/fristen/` (`a.ts` til `e.ts`). «Lest» er lest fram til laget som gir virkningen. Testfilene ligger i `kjerne/tester/`.

## Faller

| ID | Regelen i dag, fil og funksjon | Hva som slettes (om lag antall linjer) | Hva som bruker det | Vedtaket | Modellen | Tester |
| --- | --- | --- | --- | --- | --- | --- |
| FR-01 | Et krav i et dokument med eldre dato enn forespørselen gjør at den ikke lenger venter på svar, og at vernet og innsigelsen etter 33.6.2 faller bort for alltid. `kjerne/spor/frist/frysing.ts:435` `svarPaaForesporsler`, `:454` `foresporselsrelasjon`, `kjerne/spor/frist/kommando.ts:175` `FORUTSETNINGER_I_FRISTEN` og `kjerne/spor/frist/utledning.ts:112` `kontrollerSvaretPaaForesporselen` | Feltet `kravFoer` og grenene som leser det (30). FR-31 må bygges først, ellers forsvinner den eneste veien til RS-16 | `Fristoversikt.svelte`, `kontrollerStandpunktet` i `kontroller.ts` | OV-U150 punkt 1 og 3, VS-U88 punkt 4 (siste setning faller), VS-U147 | 1 `steg`, 28 a `krevdeFoer` | `foresporselen.test.ts`, `kunnskapsdatoen.test.ts`. Ikke talt |
| FR-02 | Datoen for et varsel i kravskjemaet blir til et eget registrert brev foran kravet, og varselet kan bare oppgis én gang. `kjerne/spor/frist/kommando.ts:574` `medVarselet`, `:596` `varseldokumentetISaken`, `:629` `varseletIKravet` og `kjerne/kommandoer/nyttelast.ts:978` `fristvarseletVedKravet` | De fire funksjonene og feltet `varsel` i kravet (145) | Skjemaet for fristkravet | VS-U146 punkt 9 og 10 | 13 `varsleneKanStemme` | `rettingen.test.ts`, `foresporselen.test.ts` og alle som bruker `FRISTKRAV` i `brevsak.ts`. Ikke talt |
| FR-03 | Et varsel om forholdet kan ikke være eldre enn datoen i påberopelsen. Gjelder når det legges til og når datoen rettes. `kjerne/kommandoer/nyttelast.ts:384` `varseletFoerGrunnlagsdatoen`, `:354` `varseletsDato`, `:500` `kontrollerRettingen` | Avvisningen (50). Sammenligningen beholdes for FR-37 | Tilbudet av varselet i skjemaene, vederlaget og forholdet | VS-U146 punkt 17, VS-U58 og MM-U63 slik de er endret | 18 (ingen slik kontroll) | `varslene.test.ts`, `rettingen.test.ts` |
| FR-04 | Et krav om frist eller vederlag i et dokument kan ikke være eldre enn datoen i påberopelsen. `kjerne/kommandoer/nyttelast.ts:414` `kravetsDato`, og grenen for krav i `:500` `kontrollerRettingen` | Avvisningen (30). Dokumentet er bare dokumentasjon | Tilbudet av kravet | OV-U150 punkt 1 og 2, VS-U146 punkt 17 | 1 `steg`, 18 | `kravdatoen.test.ts` (8), `rettingen.test.ts` |
| FR-05 | Et svar på fristkravet i et dokument kan tie om varslene, og leses da med innsigelsen fra før. Det kan også mangle dagene byggherren måtte forstå. `kjerne/spor/frist/frysing.ts:90` `tausOmVarselet`, `kjerne/spor/frist/format.ts:404` `dagerILaget`, `kjerne/regler/frist.ts:85` `paakrevdeSpoersmaal`, `kjerne/regler/svarkontroll.ts:75` `kontrollerSpesifiseringen` | Parameterne `lagtTil` og `lestMed`, og tall som mangler i et lag (70 i fristen) | `utkastlag.ts`, `byggeklosser.ts`, visningen av dager som er `null` | OV-U150 punkt 1 og 3, VS-U88 punkt 11 (faller) | 1 `steg`, 19 `Svar` | `taustomvarselet.test.ts` (38, også vederlaget og forholdet), `foresporselen.test.ts` |
| FR-06 | Byggherren kan svare bare på varselet i et krav som selv er varselet. `kjerne/spor/frist/kommando.ts:214` `fristvarseletIKravet` og `kjerne/spor/frist/utledning.ts:45` `svaretBarePaaVarselet` | Funksjonen, kontrollen og grenen i `hindrerSvaretPaaFristvarselet` (30) `kjerne/kommandoer/standpunkter.ts` | `forutsetninger.ts:129`, feltet `bareVarselet` | VS-U146 punkt 16 | 16 `varseletKanBesvares`, `byggerPaa` | `barevarselet.test.ts` (22), `barevarseletlag.test.ts` (6), `fristvarselsvar.test.ts` |
| FR-07 | En enighet i en sak som er stengt, teller i datoen, men ikke for fullmakten, og bare når endringsordren ikke gjengir den. `kjerne/spor/frist/utledning.ts:229` `forlengelseneISaken`, `:294` `forlengelseneIPostene` og feltet `ikkeForFullmakten` | Grenen, `gjengitt` og feltet (30) | `server/fullmakt.ts:254` | EO-U77 punkt 1 | 43 `fristen` | `forlengelser.test.ts` (20 i fila), `fristtabell.test.ts` |

## Endres

| ID | Fil og funksjon | Regelen i dag | Regelen nå | Forløp der utfallet blir et annet | Vedtaket | Modellen | Tester |
| --- | --- | --- | --- | --- | --- | --- | --- |
| FR-08 | `kjerne/spor/frist/utledning.ts:163` `fristkravErFremmet`, `:75` `kontrollerForesporslene` | Et krav om dager i et dokument stopper forespørselen etter 33.6.2 | Bare et krav i et brev stopper den | 1.10: krav om 14 dager i en e-post, lagt til. 3.10: byggherren vil be om dagene. I dag: `FRISTKRAV_SENDT`. Nå: sendes | OV-U150 punkt 1, VS-U88 punkt 3 | 29 `Forespoersel` | `foresporselen.test.ts` |
| FR-09 | `kjerne/spor/frist/utledning.ts:131` `foresporselenKravetSvarerPaa`, `kjerne/spor/frist/frysing.ts:431` `svarPaaForesporsler` | Et krav i et dokument svarer på forespørselen | Bare et krav eller en begrunnelse i et brev svarer på den | Forespørsel 3.10, e-post med 10 dager 4.10. I dag er den besvart, og begrunnelsen avvises med `FORESPORSEL_BESVART`. Nå venter den fortsatt på svar i et brev | OV-U150 punkt 1 | 1, 29 `Forespoersel.etterTe` | `foresporselen.test.ts` |
| FR-10 | `kjerne/regler/frist.ts:138` `kontroller`, `kjerne/spor/frist/frysing.ts:454` `foresporselsrelasjon` | Har et krav svart på forespørselen, kan innsigelsen etter 33.6.1 aldri gjøres | Den kan gjøres mot nye dager | Svaret på forespørselen: 10 dager. Neste krav: 14. Byggherren svarer 10 / 14. I dag: `UGYLDIG_VURDERING`. Nå: tas imot (RS-14) | «V4 og V3», VS-U88 punkt 6 | 28 `vern`, `innsigelsenPasser` | `foresporselen.test.ts`, `svaret.test.ts`, `svarlagene.test.ts` |
| FR-11 | Samme | Vernet gjelder hele kravet | Vernet gjelder per frist. En frist som ikke sto i svaret, er ikke vernet | Svaret: overtakelsen 10 dager. Neste krav: også delfristen 5 dager. I dag kan innsigelsen ikke gjøres for delfristen. Nå kan den | VS-U147, «V4 og V3», RS-16b | 28 og 28 a, `Kjerne.sagtFoer` | Nye. `foresporselen.test.ts` |
| FR-12 | Samme | Vernet følger alle senere krav, også etter at kravet som svarte, er trukket | Vernet gjelder senere krav som viser til svaret | Kravet på 10 dager er trukket, og et nytt på 10 sier at dagene ble varslet i det nye brevet. I dag: vernet. Nå: ikke vernet. Kjørt for trekket. Henvisningen finnes ikke i dag | «V4 og V3» | 28 `vern` (`staar`, `sted = brev nr`) | `foresporselen.test.ts` |
| FR-13 | `kjerne/spor/frist/format.ts:404` `dagerILaget`, `:428` `kontrollerUtregningenIFristen`, `kjerne/spor/poster/format.ts:26` `kontrollerRadene`, `kjerne/frosset/byggeklosser.ts:344` `virkningerIForholdetOgFristen` | Innsigelsene etter 33.4, 33.6.2 og 33.6.1 gjelder alle fristene. Hver frist må ha like mange tall | Innsigelsen gjelder fristene som bygger på varselet, og byggherren kan si at den bare gjelder noen av dem. Hver frist har sine egne tall | 14 dager for overtakelsen og 5 for delfristen, innsigelse bare for overtakelsen. I dag: 0/6/14 og 0/5/5, og 0 og 0 når det godtas. Nå: 0/6/14 og 5, og 0 og 5 når det godtas (RS-26) | VS-U146 punkt 15 og «Felles», LV-U85 punkt 7 slik det er endret | 20, 25 c `Svar`, `alleLedd` | `svarlagene.test.ts` (69), `fristene.test.ts`, `blankettfrist.test.ts` (28). Ikke talt hvor mange som treffes |
| FR-14 | `kjerne/spor/frist/kommando.ts:191` `STANDPUNKTER_I_FRISTEN`, `kjerne/utledning/varslene.ts:84` `varseletFoerSvaret`, `kjerne/utledning/kontroller.ts:241` | Innsigelsen etter 33.4 gjelder det varselet som ble sendt først. Løsningen velger det | Den gjelder varselet totalentreprenøren viser til i kravet. De kan også vise til kravet selv, eller begge | Varsel 28.9, krav 3.10. Totalentreprenøren viser bare til kravet. I dag gjelder innsigelsen varselet 28.9. Nå kravet 3.10 | VS-U146 punkt 9 | 13 `maaVelge` | `varslene.test.ts`, `varslerfoerkravet.test.ts` (17), `fristvarselsvar.test.ts` (30) |
| FR-15 | `kjerne/spor/frist/frysing.ts:250` `standpunkterIFristen`, `kjerne/utledning/kontroller.ts:206` | Innsigelsen etter 33.6.1 gjelder alltid kravversjonen svaret gjelder | Den gjelder varselet dagene bygger på. Det kan være et tidligere krav, et brev eller et dokument | Krav 3.10 på 14 dager, sendt på nytt 10.10 med henvisning til 3.10. I dag gjelder innsigelsen brevet 10.10. Nå gjelder den brevet 3.10 | VS-U146 punkt 9 og 10, V3 | 12, 13 `maaVelge` | `innsigelsesregelen.test.ts`, `svaret.test.ts` |
| FR-16 | `kjerne/spor/frist/kommando.ts:229` `hindrerSvaretPaaFristvarselet` | Byggherren kan svare bare på varselet til de har svart på kravet | De kan det bare så lenge ikke noe krav som står, bygger på varselet | Varsel 3.10, krav 4.10, svar bare på varselet 5.10. I dag: tas imot. Nå: avvises, og svaret gis på kravet | VS-U146 punkt 16, OV-U115 punkt 14 slik det er endret | 16 `varseletKanBesvares` | `fristvarselsvar.test.ts` (30 i fila) |
| FR-17 | `kjerne/spor/frist/utledning.ts:54` `KONTROLLER_I_FRISTEN`, `kjerne/utledning/utfylling.ts:229` `settEnighetene` | Et svar, en aksept, et krav eller et trekk i et dokument endrer utfallet for fristen | Bare et brev gjør det | Krav på 14 dager. E-post med full godkjenning legges til. I dag: sammenfall om 14. Nå: ubesvart (SU-20). Det samme for en aksept av 6 dager | OV-U150 punkt 1 | 1 `steg` | `forlengelser.test.ts`, `akseptfristen.test.ts`, `eldrekrav.test.ts` (39). Ikke talt |
| FR-18 | `kjerne/frosset/standpunkt.ts:195` `sammenfallet`, `kjerne/utledning/utfylling.ts:244` `settEnighetene` `kjerne/utledning/aksepten.ts:22` `akseptenStrider` og `:49` `kontrollerAksepter` | Godkjenner byggherren alle dagene, er det alltid sammenfall med en gang | Ikke når totalentreprenøren har godtatt et svar på det samme kravet før | Krav 14. Svar 6, godtatt. Nytt svar 14. I dag: sammenfall om 14. Nå: først når de godtar (SU-10) | VS-U146 punkt 12, GR-U38 slik det er endret | 39 `Spor.fulltSamsvar` | `enighetsveien.test.ts`, `akseptfristen.test.ts`. Ikke talt |
| FR-19 | `kjerne/kommandoer/nyttelast.ts:676` `akseptfristeneIBrevet`, `kjerne/regler/akseptfrist.ts:17` `utenAkseptfrist` | Et svar som gir sammenfall, kan ikke ha en akseptfrist | Et svar som godkjenner hele kravet, kan ikke ha det. Regelen må lese godkjenningen, ikke sammenfallet | Ellers blir akseptfristen tillatt i SU-10 når FR-18 er bygd | HF-U23 punkt 1 (står) | Ikke i modellen | `akseptfristen.test.ts` (13) |
| FR-20 | `kjerne/kommandoer/nyttelast.ts:448` `korrigeringEtterVarslene` | Datoen i påberopelsen kan ikke rettes til en dag etter varselet eller kravet | Den tas imot. Skjemaet ber totalentreprenøren kontrollere datoene | Varsel 28.9. Pålegget rettes til mottatt 30.9. I dag: `VARSEL_FOER_GRUNNLAGSDATOEN`. Nå: tas imot | VS-U146 punkt 17, MM-U59 punkt 10 og 24 slik de er endret | 18 | `rettingen.test.ts`, `kravdatoen.test.ts` |
| FR-21 | `kjerne/spor/frist/visning.ts:361` `fristtabellsvaret`, `kjerne/spor/frist/utledning.ts:294` `forlengelseneIPostene` | Datoen flyttes av dager det er sammenfall om, og av en endringsordre bare når den gjengir en enighet | Datoen flyttes av alle sendte endringsordrer, og ikke av noe annet | Frist 1.1.2027. Sammenfall om 14: i dag 15.1, nå 1.1. Endringsordre med 10 dager uten enighet: i dag 1.1, nå 11.1 | EO-U77 punkt 1, OV-U150 punkt 7. VS-U88 punkt 15 og KA-U77 er da endret | 43 `fristen`, `bareOrdrenEndrerFristen` | `fristtabell.test.ts` (5), `forlengelser.test.ts` (20) |
| FR-22 | `kjerne/spor/frist/visning.ts:361` `fristtabellsvaret`, feltene `forlengelser` og `ikke_tatt_med` | Dager det er sammenfall om, står blant forlengelsene | De godkjente dagene som ikke står i en endringsordre, vises for seg, også ved sammenfall | Sammenfall om 14 dager uten endringsordre: flyttes fra `forlengelser` til de som vises for seg (SU-54) | EO-U77 punkt 2 | 41 `Kjerne.avklart` | Samme |
| FR-23 | `kjerne/spor/frist/visning.ts:110` `fristsvaretISakslisten`, `:213` `fristsvaretIRapporten` | Sakslisten viser det siste tallet, merket subsidiært. Rapporten viser det første og det siste | Når totalentreprenøren godtar, gjelder det første. Visningen bør ha alle tallene, eller si hvilket som vises. Valget hører til designet | 0/0/6/14: sakslisten viser 14 og «godkjent», og rapporten 0 og 14. Tallet 6 vises ingen av stedene | VS-U146 punkt 12 og 15 | 23 `Tilfeller.foerst` | `rapport.test.ts`. Ikke talt |
| FR-24 | `kjerne/utledning/dagene.ts:39` `datoenPaaDagen`, `:52` `datoenSomGjelder`, `kjerne/kommandoer/rettingen.ts` `rettingen` | Å rette datoen for et dokument endrer varselets dato overalt, og kan endre hvilket varsel som er det første | Å rette dokumentet endrer ikke datoen kravet alt viser til. Den rettes i et kort brev om kravet | E-post 28.9, som kravet viser til, rettes til 29.9. I dag får varselet 29.9. Nå står 28.9 ved kravet til det korte brevet er sendt | OV-U150 punkt 2, VS-U146 punkt 11 | 14 `bytt`, `Handling.viserTil` | `rettingen.test.ts` (43), `varselsdatoene.test.ts` (7) |
| FR-25 | `kjerne/utledning/kontroller.ts:422` `kontrollerVarslene`, `kjerne/kommandoer/forutsetninger.ts:321` | Saken kan ha ett varsel etter 33.4. Et nytt lagt til avvises | Saken kan ha flere, og kravet sier hvilke det bygger på | Varsel 28.9 i saken. En e-post fra 26.9 skal brukes. I dag: `VARSEL_REGISTRERT`. Nå: kravet viser til den | VS-U146 punkt 8, 9 og 10 | 13 a `varsleneKanStemme` | `varslene.test.ts` |
| FR-26 | `kjerne/utledning/bortfallet.ts:281` `del`, `kjerne/utledning/utfylling.ts:82` `delSporene` | Varselet etter 33.4 faller bort med påberopelsen. Det nye kravet blir da varselet | Varselet kan brukes igjen. Visningen sier at påberopelsen er trukket, med datoen | Varsel 28.9, påberopelsen trukket, påberopt på nytt, nytt krav. I dag gjelder innsigelsen kravet. Nå varselet 28.9 når kravet viser til det | VS-U146 punkt 10, KA-U51 punkt 4 slik det er endret | 15 | `bortfallet.test.ts`, `fristvarselsvar.test.ts` |
| FR-27 | `kjerne/utledning/varselsdatoene.ts:75` `datoeneVedVarselet`, `kjerne/utledning/utfylling.ts:50` `settAnnetVarsel` | Datoene gjelder det første varselet. Et svar merkes når et eldre varsel er lagt til etterpå | Datoene gjelder varslene kravet viser til. Svaret merkes når totalentreprenøren har byttet varsel etter det | Følger FR-14 | VS-U146 punkt 9 og 11 | 13, 14 | `varselsdatoene.test.ts` (7), `varslene.test.ts` |
| FR-28 | `kjerne/spor/vederlag/kommando.ts:924` `kunnskapsdatoenErOppgitt`, `:988` `kunnskapsdatoen`, `kjerne/utledning/dagene.ts:12` `kunnskapsdatoenSendtTil` | Saken har én dato for når totalentreprenøren ble klar over utgiftene, og bare for det første varselet | Hvert varsel etter 34.1.3 kan ha sin egen dato. Den endres bare i et eget utsagn med henvisning til varselet | Nedsatt produktivitet varslet 1.10 med dato 28.9, og nye utgifter til det 5.10 med dato 3.10. I dag avvises det andre varselet: `VARSEL_REGISTRERT` (kjørt). Nå: tas imot | VS-U146 punkt 17, M1, V6 | Ikke i modellen | `kunnskapsdatoen.test.ts` (31) |
| FR-55 | `kjerne/utledning/bortfallet.ts:183` og `kjerne/spor/frist/kommando.ts:148` `FORUTSETNINGER_I_FRISTEN` | Forespørselen etter 33.6.2 faller bort når påberopelsen trekkes, men stopper likevel en ny | Forespørselen og svaret på den står etter trekket. Byggherren kan gjøre innsigelsen etter 33.6.2 mot dagene som bygger på varselet de spurte om, og totalentreprenøren beholder vernet for dem. Byggherren kan sende én forespørsel for hvert varsel etter 33.4, så lenge totalentreprenøren ikke har krevd dager som bygger på det (58) | Forespørsel 3.10 om varselet 1.10, ikke besvart. Påberopelsen trekkes 5.10 og sendes på nytt 7.10, med et nytt varsel etter 33.4. 9.10 kreves 14 dager som bygger på varselet 1.10. I dag kan byggherren ikke gjøre innsigelsen (kjørt), og ikke spørre om det nye varselet 8.10 (`FORESPORSEL_SENDT`, kjørt). Nå kan de begge deler. De kan ikke spørre på nytt om varselet 1.10 | Punkt 10 og 19, VS-U88, [svaret på 58](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8073696661) | 28 b, 29, 29 a og 29 b | `bortfallet.test.ts:834`, `foresporselen.test.ts` |

## Mangler

| ID | Hva som må bygges, og hvor | Hvorfor (vedtaket) | Modellen | Testene som må til |
| --- | --- | --- | --- | --- |
| FR-29 | Henvisninger for hver frist i kravet: varselet etter 33.4 og etter 33.6.1, stedet (dette brevet, et brev, et dokument, en annen sak) og datoen. `kjerne/spor/frist/format.ts:100` `fristIKravet` og `kommandoer/kommando.ts`. Kjørt: et slikt felt avvises i dag som ukjent | VS-U146 punkt 9 og 10 | 12, 13 `Varsel`, `maaVelge` | Uten varsel, ett, flere, kravet selv, et varsel etter en annen bestemmelse, og en annen sak |
| FR-30 | Kontrollen av tallet for 33.6.1 når bare noen av dagene er nye: tallet er minst det minste av de vernede dagene og det byggherren ellers godkjenner. `kjerne/regler/svarkontroll.ts:75` `kontrollerSpesifiseringen` | «V4 og V3», formelen i tabellene | 28 `tallKanStemme`, V5 | RS-14: 10 / 14 tas imot, 9 / 14 avvises, og 8 / 8 tas imot |
| FR-31 | At totalentreprenøren krevde dagene for en frist før forespørselen, med datoen. Det gjelder den fristen i alle senere krav til datoen er rettet. `kjerne/spor/frist/frysing.ts` og `format.ts` Et nytt krav med en annen dato, et bytte av varselet og et trekk av kravet er ikke en retting. Bare det korte brevet er det | VS-U147, VS-U88 punkt 6 | 28 a `Kjerne.sagtFoer` og `sagtOmDagene` | RS-16, RS-16a, RS-16b, og et krav etter at datoen er rettet |
| FR-32 | Det korte brevet som bytter varsel, eller retter datoen for et dokument, for et krav som står. Utfallet er uendret, og svaret kan fortsatt godtas Datoen for dagene kan rettes også når bare et tidligere krav nevnte dem. I en stengt sak tas en rettet dato imot, men ikke et bytte | VS-U146 punkt 11 | 14 `bytt` | SU-18, også to varsler for ett |
| FR-33 | Et svar for hvert varsel når en frist bygger på flere etter samme bestemmelse. Delene legges sammen | VS-U146 punkt 15 | 21 a `Innsigelse.forSent` med `bare`, V17 | 14 dager på to varsler: 8 + 0 / 14 |
| FR-34 | Innsigelsen etter 33.6.2 mot begrunnelsen alene, før det er sendt et krav med dager. I dag: `INGEN_KRAV` (kjørt). `kjerne/spor/frist/kommando.ts` og `kjerne/kommandoer/forutsetninger.ts:121` `henvisning` Det samme gjelder svaret bare på varselet etter 33.6.1 og 33.6.2 når fristkravet er trukket. I dag: `KRAV_TRUKKET` og `INGEN_VARSEL` (kjørt). De vernede dagene kan ikke rammes av det | VS-U88 punkt 8 slik det er endret, VS-U146 punkt 16 | 16 `varseletKanBesvares`, 28 b | Innsigelsen før kravet, og at svaret på kravet erstatter den |
| FR-35 | Kontrollen av at varselet ikke er sendt en senere dag enn kravet som bygger på det, også når det byttes eller datoen rettes. I dag tas begge imot: krav 3.10 og varsel rettet til, eller lagt til med, 4.10 (kjørt) | VS-U146 punkt 17 | 17 a `Kjerne.kravdato` | Dagen før, samme dag og dagen etter, i kravet og i det korte brevet |
| FR-36 | At kravet kan vise til en forespørsel i et dokument som det svarte på. Den sperrer ikke innsigelsen etter 33.6.1 | «Forespørselen i V4» | Ikke i modellen | RS-15a med henvisning |
| FR-37 | Merket skjemaene viser når et varsel er eldre enn datoen i påberopelsen, og det forseringssaken viser om et trukket eller godtatt fristkrav. Forseringssaken finnes ikke i kjernen, bare `kjerne/utledning/visning.ts` `forseringKanVelges` | VS-U146 punkt 17, KA-U96 | 18. Forsering er utenfor modellen | Merket. SU-24 og SU-25 når forsering bygges |

## Står

| ID | Fil og funksjon | Regelen | Hvordan det er kontrollert | Vedtaket | Modellen |
| --- | --- | --- | --- | --- | --- |
| FR-38 | `kjerne/spor/frist/kommando.ts:148` `FORUTSETNINGER_I_FRISTEN` | Forespørselen sendes høyst én gang, og ikke etter et krav i et brev eller etter begrunnelsen | Kjørt: `a.ts`, `b.ts` og `foresporselen.test.ts` | VS-U88 punkt 3 og beslutningsdelen | 29 |
| FR-39 | `kjerne/spor/frist/frysing.ts:431` `svarPaaForesporsler` | Et krav i et brev, eller begrunnelsen, svarer på forespørselen. Et senere krav er ikke et nytt svar | Kjørt: `a.ts` | «V4 og V3», V4 | 29 `Forespoersel.etterTe` |
| FR-40 | `kjerne/regler/frist.ts:138` `kontroller` | Innsigelsen etter 33.6.1 kan ikke gjøres mot dagene i svaret på forespørselen | Kjørt: RS-15 | «V4 og V3» | 28 `erVernet` |
| FR-41 | `kjerne/spor/frist/frysing.ts:176` `fristkravet` | Etter en begrunnelse uten dager kan byggherren gjøre innsigelse etter både 33.6.2 og 33.6.1 | Kjørt: RS-15b, RS-09 og RS-29 | VS-U88 punkt 7 | 28 b, `vern` |
| FR-42 | `kjerne/spor/frist/format.ts:300` `ikke_svar` | At begrunnelsen ikke er et svar, vises uten noen følge | Kjørt: sammenfall om 14 med en gang | VS-U95, «V4 og V3» | Ikke i modellen |
| FR-43 | `kjerne/frosset/byggeklosser.ts:344` `virkningerIForholdetOgFristen`, `kjerne/spor/frist/format.ts:358` | Rekkefølgen er 33.4, 33.6.2, hindringen, 33.6.1 og dagene | Kjørt: RS-05, 07, 09, 27, 29 og 30 | VS-U146 punkt 15, VS-U88 punkt 16 | 20 a `Innsigelse.plass` |
| FR-44 | `kjerne/spor/frist/format.ts:404` `dagerILaget` | Tallet er 0 når innsigelsen etter 33.4 eller 33.6.2 fører fram, og når fremdriften ikke ble hindret | Kjørt, som FR-43. Med flere varsler gjelder det bare delen (FR-33) | V2, V4, VS-U88 punkt 16 | 24 `Innsigelse.tap` |
| FR-45 | `kjerne/regler/svarkontroll.ts:97`, `kjerne/regler/frist.ts:146` | Intet tall er høyere enn det neste, eller enn kravet | Kjørt: 7 / 6 og 15 av 14 avvises, og 10 / 10 tas imot | VS-U146 punkt 15 | 26 `ikkeMer` |
| FR-46 | `kjerne/spor/frist/format.ts:150` `hindring` | Ett standpunkt om hindringen for hele kravet. Sammenfall først når det godtas, og da om 0 | Kjørt: RS-30, SU-08a | VS-U88 punkt 16 og 17 | 22 `Innsigelse.ikkeHindret` |
| FR-47 | `kjerne/regler/frist.ts:85` `paakrevdeSpoersmaal` | Svaret kan ikke sendes før byggherren har sagt om de har en innsigelse. Det gjelder også på et nytt krav | Kjørt: `frist_varsel_ok: mangler` på krav nummer to | VS-U146 punkt 12 | Skjemaregel, ikke i modellen |
| FR-48 | `kjerne/spor/frist/format.ts:348`, `kjerne/spor/frist/utledning.ts:37` | Svaret gjelder alle fristene i kravet, og det nyeste erstatter hele det forrige | Kjørt: svar for én av to frister avvises | VS-U146 punkt 12 | 19 `Svar` |
| FR-49 | `kjerne/spor/frist/frysing.ts:69` `fristenGodkjent`, `:55` `utfallIFristen` | Sammenfall når alle fristene er fullt godkjent uten en innsigelse. Ellers om det første tallet når det godtas | Kjørt: SU-03, 05–09 og 13. En innsigelse med 14 / 14 må også godtas | VS-U146 punkt 12 | 38 og 39 |
| FR-50 | `kjerne/spor/frist/utledning.ts:414` `stridenIFristene` | Et nytt krav har med eller trekker hver frist. Dagene er minst 1 | Kjørt: utelatt frist og 0 dager avvises | VS-U88 punkt 12–14 | 7 og 9 |
| FR-51 | `kjerne/kommandoer/forutsetninger.ts:167` `sperret`, `:361` | Bare en endringsordre hindrer at fristkravet trekkes eller avslaget godtas | Kjørt: SU-24 og SU-25 tas imot, og etter en endringsordre avvises trekket | KA-U96, OV-U144 punkt 3 | 11, 38, 44 |
| FR-52 | `kjerne/kommandoer/nyttelast.ts:591` `oppgittDatoEtterBrevet`, `:633` `kunnskapsdatoEtterBrevet` | Ingen oppgitt dato er senere enn brevet som oppgir den | Kjørt for varselet. `kunnskapsdatoen.test.ts` for utgiftene | VS-U146 punkt 17 | 17 `datoeneKanStemme` |
| FR-53 | `kjerne/regler/hverdager.ts`, `kjerne/spor/frist/visning.ts:341` `datoenEtterForlengelsene`, `kjerne/spor/frist/utledning.ts:248` `forlengelseneISaken` | Hverdagene telles etter 40.3. Fullmakten bruker de godkjente dagene i andre saker, også uten endringsordre. En sak som ikke er forstått, gjør datoen ukjent Lista fullmakten leser, må likevel deles (FO-18) | Kjørt: `hverdager.test.ts` og `forlengelser.test.ts`. `server/fullmakt.ts` er lest | EO-U77 punkt 4, GFK-U24 og MM-U2 | Fullmakten er utenfor |
| FR-54 | `kjerne/utledning/telling.ts:353` `stillingen`, og ingen svarfrist for et varsel | Tellingen skiller krevd, varslet og ikke krevd. Kjernen har ingen svarfrist for et varsel etter 33.4 som står alene. Et svar uten innsigelse avvises | Lest i fristen, og et søk etter «svarfrist» i `kjerne/` og `src/` ga bare navnet `svarFrist` og testhjelpere. `INGEN_INNSIGELSE` er kjørt. Et krav i et dokument teller i dag som krevd. Det følger av FR-17 | M4, VS-U146 punkt 16 | 16 |

## Tallene i svaret

- **Formatet:** `lag` for hver frist er en liste uten øvre grense. I tillegg står det første og det siste tallet i egne felt.
- **Utregningen:** Ett tall uten innsigelse, og ett til for hver av 33.4, 33.6.2, hindringen og 33.6.1. Det er kjørt med ett til fem tall. Fem er 0/0/0/6/14.
- **Tre og fire tall krever ikke noe nytt format** når alle fristene har de samme innsigelsene. Tre er RS-05 og RS-27. Fire er RS-09, og det virker i dag bare etter en begrunnelse uten dager. Etter et svar med dager kreves FR-10 og FR-30.
- **Det som kreves i tillegg:** ulikt antall tall per frist (FR-13), et tall byggherren oppgir selv for 33.4 og 33.6.2 når bare noen av varslene er for sene (FR-33), og visninger med alle tallene (FR-23).

## Radene i tabellene

«Ja» er at kjernen gir utfallet i dag.

| Rad | I dag | Merknad |
| --- | --- | --- |
| RS-01, 05, 10, 11, 27, 30 | Ja | Kjørt |
| RS-07 | Ja | Kjørt, når kravet svarte på forespørselen |
| RS-09, 29 | Delvis | Kjørt. Ja etter en begrunnelse uten dager. Nei etter et svar med dager når kravet har nye dager (FR-10) |
| RS-14 | Nei | Avvises (FR-10, FR-30) |
| RS-15, 15b | Ja | Kjørt |
| RS-15a | Ja | Innsigelsen er åpen uten en forespørsel i et brev. Henvisningen til dokumentet mangler (FR-36) |
| RS-16, 16a | Delvis | Kjørt. Bare når kravet fra før forespørselen er lagt til som dokument. Den veien faller (FR-01, FR-31) |
| RS-16b | Nei | I dag virker det for hele kravet (FR-11, FR-31) |
| RS-26 | Nei | 0/6/14 og 0/5/5 (FR-13) |
| SU-01, 03, 05–09, 08a, 12–16, 17a, 19, 22, 23 | Ja | SU-01, 07 og 08 følger av de kjørte forløpene |
| SU-02 | Ja | Kjørt |
| SU-10 | Nei | Sammenfall med en gang (FR-18) |
| SU-11 | Ja | Kjørt med 6 dager, også med en ny innsigelse |
| SU-17 | Ja | En ny frist er et nytt krav. Lest |
| SU-18 | Delvis | Rettes datoen for et registrert varsel, står svaret og kan godtas. Kjørt. Å bytte varsel finnes ikke (FR-32) |
| SU-20 | Nei | Et svar og en aksept i et dokument virker (FR-17) |
| SU-21 | Ja | Saken er stengt. Kjørt med henvisningen til endringsordren, ikke med hele endringsordren |
| SU-24, 25 | Ja | I KOE-saken. Visningen i forseringssaken finnes ikke (FR-37) |
| SU-42 | Nei | Trekket avvises med `FORHOLD_ER_ENDRINGSORDRE`. Raden hører til området forholdet |
| SU-51, 52 | Ja | Vilkåret er frosset som `forhold_avklart`. Lest |
| SU-54 | Nei | Dagene flytter datoen før endringsordren er sendt (FR-21) |

## Kjernen og modellen

**Kjernen har det, og modellen mangler det**

- At begrunnelsen ikke er et svar (VS-U95), uten følge. Kjørt.
- At 0 dager kan være det fristen skal bli, og ikke et avslag (EO-U73 ledd 2, `blir_null`). Lest.
- Fristen har en fast ID, også når navnet rettes eller den blir registrert, og en registrert frist kan ikke byttes. Modellen har bare et navn. Vernet må følge ID-en. Lest.
- Datoen i påberopelsen, datoen for utgiftene, akseptfristen, og de betingede dagene i fullmakten. Lest.

**Modellen har det, og kjernen mangler det**

- Varslene per frist, byttet av varsel, vernet per dag og grensen varselet ≤ kravet (FR-10 til FR-15, FR-29 til FR-35).

**Der de er uenige**

- **Forespørselen når påberopelsen trekkes (regel 29 a i modellen).** I modellen står forespørselen, og et nytt krav svarer på den. I kjernen er den borte for det nye kravet, men stopper likevel en ny. Kjørt: `FORESPORSEL_SENDT`, og innsigelsen etter 33.6.2 mot det nye kravet avvises. Byggherren kan da verken gjøre innsigelsen eller spørre om et nytt varsel. Kjernen er feil. Det riktige står i FR-55, etter svaret på 58.
- **Vernet.** Modellen har rett om de nye dagene (regel 28). Modellen på `40e0833` lar det også falle per frist til datoen er rettet. Kjernen gjør ikke det.
- **Kravet trukket for seg.** Begge lar forespørselen stå som besvart. Modellen krever at det nye kravet viser til svaret for å få vernet. Kjernen gir det alltid. Modellen har rett etter «V4 og V3».

## Spørsmål

1. Besvart av orkestratoren som et arbeidsvalg ([S5](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073002137)): Begge deler, se FR-55.
2. **Kan byggherren si at begrunnelsen ikke er et svar (VS-U95), også i svaret på et senere krav?**
   - A: Bare i svaret på det første kravet etter begrunnelsen, som i dag.
   - B: I hvert svar.
   - Teksten: VS-U95 sier «første krav». Raden om VS-U88 punkt 8 sier at «innsigelsen» kan gjøres i hvert svar, men nevner ikke dette standpunktet. Det har ingen følge for dagene.

## Ikke lest eller ikke kontrollert

- `tekst.ts` og `ordlyd.ts` i fristen, og det brevet sier om når en innsigelse først ble gitt eller er frafalt.
- `utledning/utled.ts`, `utledning/innsigelser.ts` og `kommandoer/skriving.ts` er bare delvis lest. `telling.ts` er lest, men ikke kjørt.
- Varsler fra en annen sak er ikke prøvd. Kjernen har ikke noe felt for dem.
- En endringsordre fra EO-saken til fristtabellen er kjørt på postene, ikke gjennom hele løsningen eller serveren. Det samme gjelder en endringsordre på papir.
- Skjemaene i `src/` og bevis-sakene er ikke gjennomgått. Antall linjer er anslag. Tall i parentes ved en testfil er alle testene i fila, ikke de som treffes.
