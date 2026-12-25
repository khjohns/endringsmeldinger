# Kartlegging 4: dokumentene, varslene og innsigelsen

Kjernen på `d981b8d`, lest mot OV-U150, VS-U146, VS-U147, VS-U148 og EO-U77. 71 rader: 19 faller, 19 endres, 12 mangler og 21 står.

- **Viktigste funn (DO-01, DO-02 og DO-03):** Et krav, et svar, en godtakelse eller et varsel som er lagt til med datoen, virker i dag som et brev. Det bærer tre mekanismer som faller helt: virkningen på oppgitt dato, rekkene utenfor rekken og «saken på dagen».
- **DO-07:** Løsningen velger varselet etter dato. I vedtakene velger totalentreprenøren det i hvert krav. Bare justerte enhetspriser og regningsarbeid har et slikt valg i dag.
- **DO-09:** En innsigelse følger varselet fra svar til svar. I vedtakene er den en del av svaret. Om lag 480 av 554 linjer i `innsigelser.ts` faller.
- **DO-37:** Etter en godtakelse gir en ny full godkjenning sammenfall med en gang. Vedtaket sier at totalentreprenøren må godta det nye svaret.
- **DO-41:** Datoen for et varsel kan rettes til etter kravet. Kravet blir da selv varselet, uten at noen har sagt det.

Skriptene for det som er kjørt, var midlertidige og er ikke lagt i repoet. Utfallet står i radene. Linjetall uten fil gjelder fila i samme rad.

## Faller

Linjetallene er om lag og gjelder kjernen uten testene. Tallet etter en testfil er antallet `it` og `test` i fila, ikke antallet som blir rødt.

| ID | Regelen i dag, fil og funksjon | Hva som slettes | Hva som bruker det | Vedtaket | Modellen | Tester |
| --- | --- | --- | --- | --- | --- | --- |
| DO-01 | Et krav, et svar, en godtakelse og et varsel i et brev lagt til virker med datoen parten oppgir. `kjerne/utledning/registreringen.ts:252` `REGISTRERT_MED_VIRKNING`, `:260` `dokumentasjonIBrevet`, `:308` `registreringenStrider` og grenen i `:274` `strid` | 110 linjer. Et dokument har ingen elementer med virkning | `utled.ts:198`, `:203` og `:310`, `kilden`, `skriv` | OV-U150 punkt 1. OV-U99 og MM-U60 punkt 19 | 1, `steg` | `registrering.test.ts` (83), `rekkefoelgen.test.ts` (5) |
| DO-02 | Et krav eller et svar med eldre dato leses inn i en egen liste utenfor rekken. `utledning/typer.ts:148` `kravUtenforRekken`, `:155` `svarUtenforRekken`, `gjeldende.ts:35` `sendtFoerSisteKrav`, `:78` `sendtFoerGjeldendeSvar`, `spor/vederlag/utledning.ts:163` `eldreKravFoer` og `:392` `varslerIEldreKrav` | 170 linjer i 16 filer | Seks filer i `src/`, se feltene under. Ingen i `server/` | OV-U150 punkt 1 | 1 og 8, `Spor.etterTe` | `eldrekrav.test.ts` (39), `eldrekravretting.test.ts` (28), `eldrekravsomvarsel.test.ts` (36), deler av ti filer til |
| DO-03 | Saken leses slik den sto på dagen et brev er oppgitt sendt. `gjeldende.ts:98` `kravversjonenPaaDagen`, `:108` `paaberopelsenPaaDagen`, `:185` `kravversjonenGjaldt`, `:228` `svaretKunneGodtas`, `:254` `svaretStod`, `slikdensto.ts:19` `slikDenSto`, `bortfallet.ts:240` `stoPaaDagen`, og `dag` i `rettingen.ts:53` `SakenPaaDagen` | 230 linjer. `slikdensto.ts` slettes. Oppslagene blir den gjeldende påberopelsen, det gjeldende kravet og det siste svaret | 12 filer i `src/` lager `sakenPaaDagen` for skjemaene | OV-U150 punkt 1 | 1 og 8 | `lesningpaadagen.test.ts` (6). `sakenPaaDagen` står i 27 testfiler |
| DO-04 | Er to brev sendt samme dag, merkes rekkefølgen som ukjent. `typer.ts:372` `sendtSammeDag`, `registreringen.ts:301` `SammeDag`, `utled.ts:185` og `:199` | 40 linjer, og `samme` i ni funksjoner | `lesing.ts`, `Sporlesing.svelte`, `Registreringene.svelte` | OV-U150 punkt 1. Rekkefølgen i journalen er rekkefølgen brevene er sendt | 1 | `rekkefoelgen.test.ts` (5), deler av fire filer |
| DO-05 | Kommandoene og tilbudet for å legge til med virkning. `kommandoer/kommando.ts:141` `Registrering`, `:174` `erRegistrering`, kommandotypen `varsel`, formkontrollene for et krav og et svar lagt til, `skriving.ts:441` `registrering` og `:1046`, `handlinger.ts:172` `LAGT_TIL`, `:187` `tilbudteLagtTil`, `:221` og `:232` | 260 linjer. `registrert_brev` og `ikke_i_saken` blir igjen | `Korrespondanseskjema.svelte`, `korrespondansen.ts`, `kontekst.svelte.ts` | OV-U150 punkt 1 og 3, OV-U99 | 1 | `registrering.test.ts` (83), `kategoriene.test.ts` (7), `kravdatoen.test.ts` (8), deler av `enighetsveien.test.ts` |
| DO-06 | Kravskjemaet skriver et eget varsel lagt til før kravet, med oppgitt dato. `spor/frist/kommando.ts:574` `medVarselet`, `:629` `varseletIKravet`, `spor/vederlag/kommando.ts:1109` `medDokumentvarslene`, `:1163` `medVarslene`, `nyttelast.ts:978` `fristvarseletVedKravet` | 190 linjer. Kravet viser i stedet til dokumentet (DO-54) | `Sporsskriving.handlingen`, `Skrivesteg.proevd` | OV-U150 punkt 1, VS-U146 punkt 9 og 10 | 12, `Sted.dokument` | `varslerfoerkravet.test.ts` (17), deler av `varslene.test.ts` |
| DO-07 | Det tidligste varselet etter bestemmelsen, eller det første kravet, er varselet svaret gjelder. `varslene.ts:47` `kravSomVarsler`, `:64` `foerstSendt`, `:84` `varseletFoerSvaret`, `:105` `varseletForNyttSvar`, `:133` `varseletFoerBrevet`, `kontroller.ts:238` til `:265` | 150 linjer. Kalleren leser varslene kravet eller påberopelsen viser til | Åtte andre filer i kjernen, sju i `src/` | VS-U146 punkt 9 og 11 | 13, `varsleneKanStemme` | `varslene.test.ts` (133), `varselsdatoene.test.ts` (7) |
| DO-08 | Et varsel etter punkt 34.1.3, 34.3.3 eller 34.4 regnes også som varselet etter punkt 34.1.2. `varslene.ts:118` `varsleneOgsaaEtter3412`, `:157` `varselIBrevetOgsaaEtter3412`, `innsigelser.ts:546` `varseletGjelderOgsaa3412`, `regler/vederlag.ts` `varslerOgsaaEtter3412` | 80 linjer i ti filer. Kjørt: et varsel etter 34.3.3 er i dag det første etter 34.1.2 | `kjernesak/vederlagskrav.ts` | VS-U146 punkt 8. To bestemmelser er to varsler | 12, `Varsel` | `varsel3412.test.ts` (43) |
| DO-09 | Innsigelsen følger varselet og fristen for det fra svar til svar: den står, må besvares eller er gitt opp. `innsigelser.ts:43` `FRISTEN_REGNES_FRA`, `:126` `vurderingen`, `:172` `uttalelsen`, `:207` `erGittOpp`, `:233` `detSomErSagt`, `:295` `lest`, `:402` `uavklarteInnsigelser`, `:466` `innsigelserUtenKravpost` | 480 av 554 linjer. En lesing av når innsigelsen først ble gitt, blir igjen (DO-29) | `nyttelast.ts`, `skriving.ts`, `frosset/`, `spor/vederlag/`, `visning.ts:308` og `:320`. Ni filer i `src/` | VS-U146 punkt 12, KA-U52 punkt 9 og 10, MM-U27, LV-U118 | 19, `Spor.etterBh` | `innsigelsesregelen.test.ts` (72), `innsigelsestabellen.test.ts` (45), `trekkogsend.test.ts` (25), `innsamlingen.test.ts` (6) |
| DO-10 | Et svar som ikke nevner varselet, leses med innsigelsen fra et tidligere svar, og det fryses. `frosset/standpunkt.ts:161` `innsigelserSvaretLesesMed`, `:182` `tierOmUavklart`, `tausOmVarselet` i de tre sporene, feltet `innsigelser_lest_med` | 140 linjer og ett felt i formatet | `enighetsveien`, `frosset/frysing.ts`, `lesing.ts`, `svarlagene.ts` | VS-U146 punkt 12. MM-U60, siste setning i punkt 3 og 11, faller | 19 og 40 | `lestmed.test.ts` (6), `taustomvarselet.test.ts` (38) |
| DO-11 | Byggherren kan svare bare på varselet i et krav som selv er varselet. Feltet `bare_varselet`, `lag.ts:206` `lagForSvaretBarePaaVarslene`, `spor/vederlag/kommando.ts:582` `kravposteneSomVarsler` og `:615` `hindrerSvaretBarePaaVarselet`, `spor/frist/kommando.ts:214` `fristvarseletIKravet`, `typer.ts:427` `svaretBarePaaVarselet` | 330 linjer i 20 filer | Fire filer i `src/` | VS-U146 punkt 16. Kravet bygger på varselet, så byggherren svarer på kravet | 16, `varseletKanBesvares` | `barevarselet.test.ts` (22), `barevarseletlag.test.ts` (6), deler av 12 filer |
| DO-12 | Et varsel, et krav eller en påberopelse avvises når datoen er før datoen i påberopelsen, og en korrigering avvises når den nye datoen er etter varselet. `nyttelast.ts:384` `varseletFoerGrunnlagsdatoen`, `:414` `kravetsDato`, `:448` `korrigeringEtterVarslene`, `:536`, `spor/forhold/kommando.ts:177` i `datosperre` og `sendtFoerEgenDato` | 130 linjer. Kjørt: et varsel fra 20. september avvises når pålegget er mottatt 25. september | `tilbudteLagtTil`, `kontrollerRettingen` | VS-U146 punkt 17, VS-U58, MM-U59 punkt 10 og 24, MM-U63 | 18, `datoeneKanStemme` | `kravdatoen.test.ts` (8), deler av `varslene.test.ts` og `rettingen.test.ts` |
| DO-13 | Saken har høyst ett varsel etter punkt 32.2, 33.4, 34.1.2 og 34.1.3. `kontroller.ts:422` `kontrollerVarslene`, `forutsetninger.ts:319` til `:332`, `typer.ts:42` `Enkeltvarselhjemmel` og `:181` `tidligereVarsler` | 45 linjer. Kjørt: varsel nummer to avvises med `VARSEL_REGISTRERT` | `Sporutledning.varsler`, som blir en liste | VS-U146 punkt 8, 10 og 11, V6, OV-U89, OV-U135 | 12 og 13 a | `saerskilt.test.ts` (43), deler av `varslene.test.ts` |
| DO-14 | Byggherrens endringsordre lagt til er svaret på forholdet. `nyttelast.ts:828` `endringsordren`, `kommando.ts:161` `Endringsordren`, `:266` og formkontrollen | 60 linjer | `Korrespondanseskjema.svelte` | OV-U150 punkt 7, OV-U99, MM-U59 punkt 6 | 2, `papirordrenErIkkeSvar` | `endringsordrenlagttil.test.ts` (7) |
| DO-15 | Et svar lagt til trenger ikke begrunnelse, akseptfristen regnes fra oppgitt dato, og svaret merkes som vurdert ved registreringen. `skriving.ts:882` og `:949`, `utledning/predikater.ts:91` `vurdertVedRegistreringen`, etiketten i `visning.ts:640` | 20 linjer | `visning.ts`, brevteksten | KA-U46 punkt 6, OV-U150 punkt 3, KA-U18 og KA-U37 | – | Deler av `registrering.test.ts` |
| DO-16 | Det samme dokumentet kan ikke være både varsel og krav, eller varsel to ganger. `vedlegg.ts:71` `kravetErVarselet`, `:55` `brevetMedVarseletStaarISaken`, `spor/frist/kommando.ts:596` `varseldokumentetISaken`, `spor/vederlag/kommando.ts:1287` `vedleggetErEtVarsel` | 150 linjer | `skriv`, `saksperre` | VS-U146 punkt 8 og 10. Ett dokument kan være varsel etter to bestemmelser | 12 | Deler av `varslene.test.ts` og `varslerfoerkravet.test.ts` |
| DO-17 | Et element i et brev lagt til kan være bevart uten virkning, med en grunn. `utled.ts:181` `uten`, `typer.ts:305` `utenVirkning`, merknaden i `visning.ts:783`, avvisningen `IKKE_GJELDENDE_PAA_SENDEDATOEN` | 50 linjer. Et dokument er alltid uten virkning, så det trenger ingen grunn | Ingen i `src/` eller `server/` leser feltet. Etiketten vises | OV-U150 punkt 1. MM-U43 punkt 10 | 1 | 20 testfiler nevner feltet |
| DO-18 | Kilden er partens opplysning når dokumentet virker, og da regnes ikke motpartens utgave med. `registreringen.ts:47` `Kilde`, `:74` i `ikkeVurderte`, `rapport.ts:235` `utenSvar` | 25 linjer. To kilder er nok: sendt herfra og dokument | `visning.ts:755` og `:835` | OV-U150 punkt 1. Siste setning i OV-U132 har ikke noe å gjelde for | 1 | Deler av `sammekorrespondanse.test.ts` og `kjerne.test.ts` |
| DO-19 | Påberopelsen kan ikke trekkes etter at byggherren har godkjent forholdet uten innsigelse. `spor/forhold/kommando.ts` `trekkAvPaaberopelsen` | Se kartleggingen av forholdet. Kjørt: avvises med `FORHOLD_ER_ENDRINGSORDRE` | `forutsetninger` | VS-U146 punkt 19, KA-U51 punkt 5 til 8 | 37, `forholdetKanSendes` | `revisjonen.test.ts` og `svaret.test.ts`, ikke talt |

### Felt som faller i `Utledning`

Ingen fil i `server/` leser feltene. Serveren leser utledningen gjennom `visning`, `predikater`, `rapport` og kommandoene.

| Felt | Linje i `typer.ts` | Brukt i `src/` | Hva som skjer |
| --- | --- | --- | --- |
| `kravUtenforRekken` | 148 | `varsellinjene.ts`, `vederlagsoversikt.ts`, `Lagttilmerknader.svelte`, `Vederlagskrav.svelte`, `tekster/korrespondansen.ts`, `kjernesak/vederlagskrav.ts` | Faller |
| `svarUtenforRekken` | 155 | `lesing.ts`, `Lagttilmerknader.svelte`, `tekster/korrespondansen.ts` | Faller |
| `tidligereVarsler` | 181 | Bare en test | Faller, `varsler` (171) blir en liste |
| `utenVirkning` | 305 | Ingen | Faller |
| `sendtSammeDag` | 372 | `lesing.ts`, `Sporlesing.svelte`, `Registreringene.svelte` | Faller |
| `fra` og `sendt` i `Bortfall` | 124 og 138 | Ikke undersøkt | `fra` faller. `sendt` vises |
| `kravFoer` i `ForesporselOgSvar` | `spor/frist/frysing.ts` | Ikke undersøkt | Faller. Se kartleggingen av fristen |
| `gjaldtEtAnnetVarsel` | 53 | Ingen direkte, gjennom etiketten | Endres (DO-34) |
| `ikkeVurderteBrev` | 367 | Fem filer | Endres til lista over det som ikke er sendt (DO-52) |
| `rettinger`, `varsleneVedSvaret`, `datoerVedSvar` | 294, 296 og 298 | `lesing.ts`, `varsellinjene.ts` og fire til | Står, med et bytte i tillegg til en retting |

Parametrene `utenfor`, `eldre` og `sendtFoerKravet` i `Sporskontroller.kravene` (412) faller også.

### Hva utledningen regner på nytt i dag

- `utledKravOmEndringsordre` går gjennom journalen og utleder hele saken før hvert dokument med et krav, et svar, en godtakelse, et trekk eller et varsel (`utled.ts:188` til `:216`). Kostnaden vokser med kvadratet av antallet slike dokumenter.
- For hvert svar bygger `utledSporene` i tillegg saken slik den var da svaret ble sendt, med rettingene og datoene (`:438`, `:572`, `:590` og `:608`).
- `detSomErSagt` leser alle svarene i sporet på nytt for hvert kall, og skjemaene kaller den for hvert varsel.

Når bare brev virker:

- Et dokument hopper over løkken. `kanStride` er alltid nei for det.
- Rekkefølgen i journalen er rekkefølgen brevene er sendt. Hvert brev kan prøves mot saken før det i én gjennomgang, uten nye utledninger. Det er en mulig forenkling, ikke et krav i vedtakene.
- `varsleneVedSvaret` leses rett av kravet svaret gjelder. `forholdssvaret` er det siste svaret i journalen før brevet.
- Kontrollen av at kjernen forstår raden den skriver, og sperrene etter en endringsordre og et trekk, trengs fortsatt.

## Endres

Datoene er oppdiktede. Påberopelsen er sendt 2. oktober når ikke annet står, med pålegget mottatt 25. september.

| ID | Fil og funksjon | Regelen i dag | Regelen nå | Forløp der utfallet blir et annet | Vedtaket | Modellen | Tester |
| --- | --- | --- | --- | --- | --- | --- | --- |
| DO-20 | `utledning/utled.ts:180` `utledKravOmEndringsordre` og `:308` `lesDokumentet` | Elementene i et dokument leses inn i sporene | Bare brev leses inn. Dokumentet står i sin egen liste med det parten sier det gjelder | Kravet om 20 dager legges til med datoen 2. oktober, svaret om 10 dager med 3. oktober og godtakelsen med 4. oktober. I dag: enighet om 10 dager (kjørt). Nå: ikke noe krav | OV-U150 punkt 1 | 1, `steg` | Se DO-01 |
| DO-21 | `utledning/bortfallet.ts:149` `bortfalletVed` | Trekkes påberopelsen, faller varslene bort | Varslene står og kan brukes igjen. Løsningen viser at påberopelsen ble trukket, med datoen | Varsel etter 33.4 sendes 3. oktober, påberopelsen trekkes 4. oktober og sendes på nytt 5. oktober. Fristkravet kommer 6. oktober. I dag er kravet varselet, 6. oktober (kjørt). Nå kan totalentreprenøren vise til 3. oktober | VS-U146 punkt 10, KA-U51 punkt 4 og designdelen | 15, `Kjerne.varslet` | `bortfallet.test.ts` (67) |
| DO-22 | `utledning/bortfallet.ts:119` til `:132`, `:193` og `predikater.ts` `maaPaaberopesPaaNytt` og `avsluttetAvTe` | Et varsel lagt til med en dato etter godtakelsen av avslaget åpner saken | Bare et varsel sendt i et brev etterpå åpner den. Et varsel fra før holder den ikke åpen, selv om det nå står (DO-21) | Avslaget godtas 4. oktober. Et varsel med datoen 5. oktober legges til. I dag er saken åpen (kjørt). Nå er den avsluttet | OV-U150 punkt 1, VS-U146 punkt 10 | 45, `avsluttet` | `bortfallet.test.ts` (67), `lukkingen.test.ts` (6) |
| DO-23 | `kjerne/typer.ts` `Kravpostvarselet`, `spor/vederlag/utledning.ts:305` `kravpostvarslene` og `:256` `varseletForKravposten` | En kravpost med justerte enhetspriser eller regningsarbeid viser til ett varsel, og valget arves fra forrige versjon | Hver kravpost og hver frist viser til ett eller flere varsler, etter hver bestemmelse den trenger, i hver versjon | Fristkravet 6. oktober bygger på et varsel 3. oktober for overtakelsen og 5. oktober for delfristen. I dag avvises varsel nummer to etter 33.4 (kjørt), så begge bygger på 3. oktober | VS-U146 punkt 9 | 13 og 13 a, `maaVelge` | `varselforkravposten.test.ts` (19), `flerevarsler.test.ts` (23) |
| DO-24 | `spor/vederlag/utledning.ts` `kravpostvarseletStrider` | Varselet må være etter samme bestemmelse som kravposten | Totalentreprenøren kan vise til et brev eller et dokument som varslet etter en annen bestemmelse. Byggherren kan mene at det ikke gjelder dette | Brevet 3. oktober varslet etter 34.4. Kravposten har justerte enhetspriser og viser til det. I dag avvises kravet med `KRAVPOSTVARSELET` (kjørt) | VS-U146 punkt 9 og 14, MM-U66 | 12 | Deler av `varslene.test.ts` |
| DO-25 | `spor/vederlag/kommando.ts:1327` `varselvalgetMangler` | Valget kreves bare for en ny kravpost etter 34.3.3 og 34.4, og bare når varselet ikke er brukt av en annen kravpost | Valget kreves for alle bestemmelsene når saken har et varsel etter bestemmelsen, også når det er brukt før | Saken har et varsel etter 33.4 fra 3. oktober. Fristkravet 6. oktober sier ikke hvilket varsel. I dag tas det imot | VS-U146 punkt 9 | 13, `varseletMaaVelges` | `eldrekravsomvarsel.test.ts` (36), deler av `varslene.test.ts` |
| DO-26 | `spor/vederlag/utledning.ts:146` `varslerSendtTilOgMed` og `utled.ts:455` | Varselet for en kravpost må være sendt samme dag som kravet eller før | Det samme for hvert varsel et krav eller en påberopelse viser til, også et dokument og et brev i en annen sak | Kravet 6. oktober viser til et brev i en annen sak fra 8. oktober. Det avvises | VS-U146 punkt 10 og 17 | 17 og 17 a, `datoeneKanStemme` | Deler av `varselforkravposten.test.ts` |
| DO-27 | Vurderingene i svaret, `spor/vederlag/kommando.ts` `feilIOppgjoersformen` og `kanSvareITide` | For 34.3.3 og 34.4 kan svaret la være å si noe om varselet. For 34.4 avvises «i tide» når det ikke er noen innsigelse å gi opp | Byggherren sier for hvert varsel om de har en innsigelse, før svaret kan sendes. Uten en innsigelse, nå eller før, nevner brevet ikke varselet | Svaret på regningsarbeid 6. oktober tier om varselet. I dag tas det imot og gir sammenfall (kjørt). Nå må byggherren velge først | VS-U146 punkt 12 og 16 | 19, `svaretKanSendes` | `taustomvarselet.test.ts` (38), `svaret.test.ts` (73) |
| DO-28 | `nyttelast.ts:206`, `feilIVurderingene…` i vederlaget og `oppgivelseUtenInnsigelse` | Et nytt svar må gjenta innsigelsen eller gi den opp, også når kravposten har fått et annet varsel | Et nytt svar uten innsigelsen er nok. Brevet sier at den er frafalt når den gjaldt det samme varselet | 5. oktober: varselet kom for sent. 7. oktober: nytt svar uten et ord om det. I dag avvises det med `UGYLDIG_VURDERING` (kjørt). Nå er innsigelsen frafalt, når byggherren har svart «ingen innsigelse» i skjemaet | VS-U146 punkt 12, LV-U118 | 19 og 39 | Se DO-09 |
| DO-29 | `innsigelser.ts:306` `innsigelsen`, `skriving.ts:528` og `frosset/linje.ts` | Brevet der innsigelsen først ble gitt, regnes ut av svarene og følger fristen for varselet | Løsningen kan foreslå brevet, og byggherren sier hvor og når den først ble gitt. Er den frafalt i et brev, regnes bare det som kom etter. Gjaldt den et annet varsel, sier brevet det | Innsigelsen i en e-post 4. oktober. Svaret 6. oktober tier, og svaret 9. oktober har den. Nå sier brevet 4. oktober | VS-U146 punkt 13, LV-U119 | 6, `Brev.foerstGitt` | `innsigelsestabellen.test.ts` (45) |
| DO-30 | `spor/vederlag/kommando.ts:496` `hindrerSvaretPaaVarselet` og `spor/frist/kommando.ts:229` `hindrerSvaretPaaFristvarselet` | Byggherren kan svare bare på varselet til de har svart på et krav som bygger på det | De kan det bare så lenge ikke noe krav eller noen påberopelse som står, bygger på det | Varsel 3. oktober og fristkrav 4. oktober. Svaret bare på varselet 5. oktober tas imot i dag (kjørt). Nå avvises det. Etter et trekk av kravet kan varselet igjen besvares for seg | VS-U146 punkt 16, OV-U115 punkt 14 | 16, `byggerPaa` | `varselsvar.test.ts` (45), `fristvarselsvar.test.ts` (30) |
| DO-31 | `nyttelast.ts:271` `utenInnsigelseAvvisning` og `:307` `sierNoeOmVarselet` | Svaret trenger en innsigelse, en å gi opp, eller justeringen etter 34.3.3 | Som i dag, men «hatt en innsigelse» er et tidligere brev i saken om det samme varselet, også etter frafallet | 4. oktober: innsigelse. 5. oktober: frafalt. 6. oktober: et nytt svar om at varselet er i orden. I dag avvises det med `INGEN_INNSIGELSE` (kjørt). Nå tas det imot | VS-U146 punkt 16 | 16, `Kjerne.innsagt`, V16 | `varselsvar.test.ts` (45) |
| DO-32 | `nyttelast.ts:500` `kontrollerRettingen`, `rettingen.ts:22` `detSomRettes`, `kontroller.ts:396` `kontrollerRettingene` | Totalentreprenøren retter datoen for et varsel eller et krav som er lagt til. Rettingen kan endre hva som er det første varselet | De retter datoen for et dokument et krav eller en påberopelse viser til som varsel. Den endrer ikke hvilket varsel det er | Dokumentet er oppgitt sendt 28. september og rettes til 20. september, før pålegget 25. september. I dag avvises det (kjørt). Nå tas det imot, og skjemaet ber om kontroll | VS-U146 punkt 11 og 17, MM-U59 punkt 13 og 18, MM-U63 | 14 og 18 | `rettingen.test.ts` (43), `rettingogsvaret.test.ts` (21) |
| DO-33 | `format/leser.ts` og `spor/forhold/utledning.ts` `opplysningerOmDatoen` | En påberopelse med eldre dato kan legges til med sin egen opplysning om når pålegget ble mottatt | Siste ledd i MM-U59 punkt 10 faller. Bare en korrigering endrer datoen | En påberopelse med datoen 28. september legges til etter den 2. oktober. I dag tas den imot med forbehold. Nå er den bare et dokument | MM-U59 punkt 10, OV-U150 punkt 1 | 1 | `oppgittpaaberopelse.test.ts` (6) |
| DO-34 | `utledning/utfylling.ts:50` `settAnnetVarsel` | Svaret merkes når totalentreprenøren senere legger til et varsel som er eldre enn det svaret gjaldt | Svaret merkes når kravet nå viser til et annet varsel enn da svaret ble sendt | Svaret 6. oktober gjelder varselet 3. oktober. 8. oktober bytter totalentreprenøren til 28. september. Merket kommer av byttet, ikke av datoen | VS-U146 punkt 11, MM-U60 punkt 21 til 23 | 14, `bytt` | Deler av `varslene.test.ts`, `varsel3412.test.ts` og `saerskilt.test.ts` |
| DO-35 | `spor/vederlag/kommando.ts:979` `varseletForKunnskapsdatoen`, `:988`, `:1004` og `typer.ts:96` `Kunnskapsopplysning` | Saken har én dato for når totalentreprenøren ble klar over utgiftene, ved det første varselet etter 34.1.3 | Hvert varsel etter 34.1.3 har sin egen dato. Den endres i et eget utsagn med henvisning til varselet | Rigg og drift varsles 3. oktober og nedsatt produktivitet 10. oktober, med hver sin dato. I dag avvises varsel nummer to | VS-U146 punkt 17 og M1, V6 | Mangler i modellen | `kunnskapsdatoen.test.ts` (31) |
| DO-36 | `kommando.ts` `varselfeil` | Varslene i ett brev fra løsningen står i ett spor, og høyst ett varsel etter 34.1.3 | Vederlaget og fristen kan stå i samme brev, og nye utgifter etter 34.1.3 kan varsles for seg | Ett brev 3. oktober varsler etter 33.4 og 34.1.3. I dag avvises det med `UGYLDIG_FORM` (kjørt) | M5, VS-U123, VS-U127, V6 | 3 og 12 | `flerevarsler.test.ts` (23) |
| DO-37 | `utfylling.ts:229` `settEnighetene` og `frosset/standpunkt.ts:195` `sammenfallet` | Sammenfall i det siste svaret gir enighet, også når totalentreprenøren har godtatt et tidligere svar på det samme kravet | Har de godtatt et svar på kravet, må de godta det nye | Kravet er 20 dager. 5. oktober godkjenner byggherren 10, og de godtas 6. oktober. 7. oktober godkjenner byggherren 20. I dag: enighet om 20 med en gang, og en godtakelse avvises (kjørt). Nå: ikke sammenfall før den godtas | VS-U146 punkt 12, KA-U88 punkt 10, 11 og 13, GR-U38 | 39, `Spor.fulltSamsvar` og `Spor.harGodtatt` | `revisjonen.test.ts` (82), `enighetsveien.test.ts` (44) |
| DO-38 | `utledning/visning.ts:248` `ingenVarselEllerKrav`, `:251` og `spor/*/visning.ts` | Sporet sier at det ikke er noe varsel eller krav, selv om et dokument sier noe annet | Løsningen skriver ikke «ikke varslet» eller «ikke besvart» når et dokument sier noe annet. Den viser dokumentet | Totalentreprenøren legger til en e-post 2. oktober med et krav om dager. Betegnelsen er `ingen_varsel_eller_krav` i dag, uten et brev ved kravet (kjørt) | OV-U150 punkt 4, OV-U125, MM-U30, MM-U45 | Utenfor modellen | `betegnelse.test.ts` (34) |

## Mangler

| ID | Hva som må bygges, og hvor | Hvorfor | Modellen | Testene som må til |
| --- | --- | --- | --- | --- |
| DO-50 | Et felt i brevet for hvor og når et standpunkt først ble gitt: et brev, et innlegg eller et dokument, også i en annen sak. Per standpunkt, i `format/`, `kommando.ts`, `skriving.ts` og brevteksten. `henvisning_til_svar` er mønsteret, men gjelder bare svaret på forholdet | Felles, OV-U150 punkt 3, VS-U146 punkt 13 | 6, `Brev.foerstGitt` | Datoen er ikke etter brevet. Utfallet er likt med og uten feltet. Et brev med to standpunkter og én kilde |
| DO-51 | Hva dokumentet gjelder: krav, svar, godtakelse, trekk, varsel med bestemmelse, forespørsel eller annet. `registrert_brev` har i dag bare spor, beskrivelse og `ikke_fylt_ut` med to verdier | OV-U150 punkt 2 og 4. DO-38 kan ikke bygges uten | 1, `dokument` | Feltet endrer aldri utfallet. En retting erstatter det |
| DO-52 | Lista over det som ikke er sendt som brev, for begge partene. Den bygger på `gjeldendeRegistreringer`, `ikkeVurderte` og henvisningene i DO-50. Et dokument begge har lagt til, står én gang | OV-U150 punkt 4, OV-U132 | Utenfor | Rettet, feil sak, sendt som brev, samme dokument fra begge partene |
| DO-53 | Et innlegg som ber om at dokumentet sendes som brev, slik at lista viser når det ble bedt om. Fritekst i et innlegg leses ikke | OV-U150 punkt 5 | Utenfor | Bare den andre parten kan be. Utfallet er uendret |
| DO-54 | En henvisning til varselet som kan peke på et dokument med oppgitt dato, et brev, et tidligere krav eller et brev i en annen sak. Serveren må gi kjernen brevene fra den andre saken, som for bestridelsen (`Kontekst.endringsordren`), og prøve tilgangen | VS-U146 punkt 10, GR-U40, EO-U49 designdelen | 12, `Sted` | Alle fire stedene. Svaret fra den andre saken følger ikke med. En sak uten tilgang avvises |
| DO-55 | Kommandoen og utsagnet for å bytte varsel i et kort brev, for et krav eller en påberopelse som står. Den sier hvilket varsel som byttes, og ett kan byttes med to. Den trenger en rad i handlingsregisteret | VS-U146 punkt 11, MM-U65 | 14, `bytt` | Svaret, sammenfallet og godtakelsen er uendret. Avvises når saken er stengt |
| DO-56 | Avvisning når den rettede eller byttede datoen er etter kravet eller påberopelsen. I dag prøves det bare for 32.2. **Kjørt:** varselet 28. september og kravet 4. oktober. Datoen rettes til 5. oktober og tas imot, og kravet blir varselet | VS-U146 punkt 17 | 17 a, `Kjerne.kravdato` | Samme dag godtas. Dagen etter avvises. Alle bestemmelsene |
| DO-57 | Et valg i innsigelsen for at varselet mangler, med grunnen: det gjelder noe annet, det kom fra en annen, eller det ble trukket med påberopelsen. Standpunktet har i dag bare «i tide» eller ikke | VS-U146 punkt 14, KA-U4 | 21, `Innsigelse.forSent`. Modellen skiller dem ikke | Samme tall og samme følge som «for sent». Brevet sier grunnen |
| DO-58 | Påberopelsen viser til varselet etter 32.2, eller er det selv. I dag er det eldste varselet lagt til (`varslene.ts:133`) | VS-U146 punkt 9 | 13, `paaberoper` | Dokument, brev i en annen sak, og uten henvisning |
| DO-59 | Flere utsagn i ett brev fra totalentreprenøren: påberopelsen med varsler eller krav, og krav og varsler i begge sporene. En `krav`-kommando har ett spor i dag. VS-U123, VS-U126 og VS-U127 er ikke nevnt i kjernen | M5 | 3, `Innhold` | Avvises ett utsagn, sendes ingenting. Et krav som er varselet, har ikke et eget varsel |
| DO-60 | En dato som ikke stemmer med påberopelsen, som opplysning til skjemaet i stedet for en avvisning. `foerDatoenIPaaberopelsen` kan brukes til det | VS-U146 punkt 17, MM-U59 punkt 10 | 18 | Skjemaet får opplysningen, og brevet sendes |
| DO-61 | Byggherren kan ikke legge til et dokument før saken har kode. Kjørt: kjernen tar imot dokumentet i en sak uten påberopelse. Vedtaket er ikke nevnt i kjernen eller serveren. Hvor kontrollen skal stå, er ikke avgjort | OV-U142, som står | Utenfor | Med og uten kode, for begge partene |

## Står

| ID | Fil og funksjon | Regelen | Hvordan det er kontrollert | Vedtaket | Modellen |
| --- | --- | --- | --- | --- | --- |
| DO-70 | `forutsetninger.ts:280` og `nyttelast.ts:877` | Begge parter kan legge til et dokument, også fra motparten, og også når saken er stengt eller påberopelsen er trukket | Kjørt: begge partene i en stengt sak, og byggherren etter et trekk | OV-U150 punkt 2 | 1 |
| DO-71 | `nyttelast.ts:703` `retting` og `registreringen.ts:116` `registreringer` | Bare siden som la dokumentet til, kan rette det, og den siste utgaven rettes | Kjørt: motparten får `FEIL_PART` | OV-U150 punkt 2 | Utenfor |
| DO-72 | Kommandoen `ikke_i_saken`, `nyttelast.ts:885` | Et dokument i feil sak rettes bort og kan legges til i den riktige | Kjørt | OV-U150 punkt 2, MM-U66 | Utenfor |
| DO-73 | `forutsetninger.ts:283` og `nyttelast.ts:813` `henvisningenIInnlegget` | Begge parter kan sende et innlegg om et dokument når som helst. Det endrer ikke utfallet | Kjørt | OV-U150 punkt 6, KA-U46 punkt 9 til 11, VS-U146 punkt 18 | Utenfor |
| DO-74 | `registreringen.ts:168` og `:188` `sammeKorrespondanse`, `nyttelast.ts:731` | En part kan si at dokumentet er det samme som motparten la til. Begge datoene vises, og opplysningen rettes med dokumentet | Lest | OV-U130, OV-U131, OV-U132 uten siste setning, OV-U133 og OV-U134 | Utenfor |
| DO-75 | `spor/frist/utledning.ts` `fristkravErFremmet` | Et dokument uten elementer stopper ikke forespørselen. Funksjonen selv kan stå når ingen dokumenter har krav | Kjørt: `registrert_brev` stopper den ikke. Et krav lagt til gjør det i dag, og det faller med DO-05 | OV-U150 punkt 1, VS-U88 punkt 3 | 29 |
| DO-76 | `bortfallet.ts:66` `omfatter` | Et trekk av bare kravet lar varselet stå | Kjørt: varselet brukes i det nye fristkravet | VS-U146 punkt 10, KA-U51 punkt 2 | 11 og 15 |
| DO-77 | `nyttelast.ts:591` `oppgittDatoEtterBrevet` og `spor/forhold/kommando.ts` `varseletEtter322` | Ingen oppgitt dato er etter brevet, og varselet etter 32.2 er ikke etter påberopelsen | Lest | VS-U146 punkt 17 | 17 og 17 a |
| DO-78 | `utled.ts:438` `rettingVedSvaret` og `:608` | Et svar står med datoen som gjaldt da det ble sendt, og kan godtas etter en retting | Kjørt: datoen 28. september vises ved svaret, og svaret kan godtas | VS-U146 punkt 11, MM-U59 punkt 11, MM-U63 | 14, H10 |
| DO-79 | `utled.ts:329` og `utfylling.ts:104` `fyllSporene` | Et svar bare på varselet gjør ikke kravet besvart | Kjørt | VS-U146 punkt 12 | 16, SU-02 |
| DO-80 | `kontroller.ts:49` `svarkjeden` og `:273` `kontrollerSvarkjedene` | Et nytt svar på et varsel erstatter det forrige på det samme varselet. Grenen for `bareVarselet` faller med DO-11 | Lest | VS-U146 punkt 16 | 16 |
| DO-81 | `nyttelast.ts:1017` `svarbrevet` | Forholdet, vederlaget og fristen har hvert sitt svar i samme brev | Lest | VS-U146 punkt 12 | 3 og H4 |
| DO-82 | `kontroller.ts:67` `kontrollerKravkjedene`, `skriving.ts:497` og `kontrollerTrekk` | Det nyeste kravet og det nyeste svaret erstatter hele det forrige | Lest. Grenene for eldre dato faller med DO-02 | VS-U146 punkt 12 | 8 og 19 |
| DO-83 | `registreringen.ts:295` `sperret` og `forutsetninger.ts:167` | En endringsordre stenger saken for krav, svar, godtakelse, trekk og varsel | Kjørt for krav og varsel | OV-U150 punkt 7 | 44, `ordrenStenger` |
| DO-84 | `rettingen.ts:59` `rettingen` og `spor/vederlag/kommando.ts:988` | Datoer kan rettes også når saken er stengt | Kjørt for varselet, lest for resten | OV-U150 punkt 7, MM-U59 punkt 24 | Mangler, se under |
| DO-85 | `registreringen.ts:394` `svaretStrider` og `utfylling.ts:82` `delSporene` | Det som er falt bort, står for seg, og ingen regel leser det i et nytt krav | Lest | OV-U144 punkt 2 og 3 | 35 |
| DO-86 | `utledning/slikdenvises.ts:15` | Visningen viser det som er falt bort, til noe nytt er sendt. `tidligereVarsler` går ut | Lest | KA-U51, designdelen uten «Trukket» for varselet | Utenfor |
| DO-87 | `utledning/buffer.ts` | Bufferen gjelder bare for den samme kjernen og saksversjonen | Lest | B-10 | Utenfor |
| DO-88 | `utledning/kjedene.ts` og `kommandoer/henvisning.ts` | Kjedene i rapporten og henvisningsraden gjelder endringsordrene, ikke dokumentene | Lest | EO-U49 | Utenfor |
| DO-89 | `kontroller.ts:354` `kontrollerHenvisningeneTilSvar` og `nyttelast.ts:775` | Er forholdet ubesvart, kan svaret på vederlaget eller fristen vise til byggherrens svar i et dokument. Dokumentet virker ikke | Lest. Kan slås sammen med DO-50 | GR-U34, GR-U43 | 6 |
| DO-90 | Ingen kommando for å endre bestemmelsen i et sendt brev | En feil bestemmelse i et brev fra løsningen rettes i et innlegg | Lest i lista over kommandoer | MM-U65, MM-U66 | 12 |

## Det gamle kartet, del 1

Alle de 85 radene er gått gjennom. Stiene og funksjonene stemmer fortsatt. Vurderingen endres for disse:

| Rad i det gamle kartet | Ny vurdering |
| --- | --- |
| 29 og 61, rettingen av datoen | Ikke bare en opplysning. Datoen brukes i kontrollen mot kravet (DO-56) og i vernet etter 33.6.2 (VS-U147) |
| 33, 43, 44, 45 og 81, varselet etter dato | Hele valget etter dato faller, også mellom sendte varsler (DO-07) |
| 41, svaret gjaldt et annet varsel | Faller ikke. Merket følger av byttet (DO-34) |
| 48, varselet er ikke etter kravet | Utvides til alle bestemmelsene (DO-26) |
| 55 til 59, innsigelsen | Faller i hovedsak, også for sendte svar (DO-09 og DO-10). Det gamle kartet tok bare bort de registrerte |
| 75, datoen før påberopelsen | Avvisningen faller. Opplysningen til skjemaet er ny (DO-12 og DO-60) |
| 78, datoen for varselet i fristkravet | Kravet viser til dokumentet. Det skrives ikke et varsel før det (DO-06) |

De andre radene er dekket av DO-01 til DO-05, DO-14, DO-15, DO-20 og DO-22, og rad 60 og 83 står.

## Kjernen og modellen

- **Kjernen har rett (kjørt):** Datoen for et varsel kan rettes når saken er stengt (DO-84). OV-U150 punkt 7 sier det samme. Modellen avviser alle brev etter endringsordren (`gyldig`).
- **Modellen har rett (kjørt):** En rettet dato etter kravet avvises (17 a). Kjernen tar den imot (DO-56).
- **Modellen har rett (kjørt):** Etter en godtakelse må det nye svaret godtas (39). Kjernen gir sammenfall (DO-37).
- **Modellen har rett (kjørt):** Et varsel fra før trekket kan brukes igjen (15). I kjernen faller det bort (DO-21).
- **Modellen mangler (lest):** datoen for et varsel i en annen sak kontrolleres ikke mot den saken. Kjernen må få brevet fra serveren (DO-54).
- **Modellen mangler (lest):** når totalentreprenøren ble klar over utgiftene (DO-35), hvem som la til og rettet et dokument, lista, innleggene og grunnen til at varselet mangler.
- **Modellen er strengere enn teksten kan leses (lest):** den krever at hver frist uttrykkelig viser til et varsel etter 33.6.1 (V15). Teksten sier at kravet selv er varselet når saken ikke har et varsel etter bestemmelsen. Kjernen regner i dag alltid kravet som varselet etter 33.6.1. Skjemaet kan fylle ut kravet selv, så utfallet blir det samme.
- **Kjernen har mer (lest):** den viser til varselet med ID-en i journalen. Modellen sammenligner bestemmelsen, stedet og grunnen (`Varsel.samme`).

## Spørsmål

1. **Når er et dokument ute av lista over det som ikke er sendt?** Et dokument kan ha både et krav og en godtakelse. OV-U150 punkt 4 sier bare «det som ikke er sendt som brev», og punkt 3 sier at brevet viser til dokumentet for hvert standpunkt.
   - A: Når det første brevet viser til dokumentet.
   - B: Når hvert standpunkt parten har oppgitt at dokumentet har, er sendt.
2. **Gjelder en rettet dato dokumentet eller varselet?** Det samme dokumentet kan være varsel etter to bestemmelser og for flere krav. VS-U146 punkt 11 sier «datoen de har oppgitt for et dokument». Punkt 17 sier «datoen på et varsel». Punkt 8 sier at det er to varsler.
   - A: Rettingen gjelder dokumentet, og alle varslene i saken som viser til det, får den nye datoen.
   - B: Rettingen gjelder varselet den nevner, og de andre står.
3. **Kan totalentreprenøren sende et nytt varsel etter 34.1.2 når vederlagskravet er sendt?** VS-U93 punkt 4 står og avviser det for 33.4. For 34.1.2 sto regelen i OV-U123, som er samlet. V6 tillater det for nye utgifter etter 34.1.3. Kjernen avviser både 33.4 og 34.1.2 i dag (kjørt).
   - A: Avvis det også for 34.1.2, som for 33.4.
   - B: Ta det imot. Det kan bare brukes i en senere versjon av kravet.

**Til vedtaksregisteret, ikke spørsmål:** To poster står som gjeldende uten å være med i «Endret innhold». SK-12 sier at datoen for et varsel settes én gang. VS-U93 punkt 5 sier at et varsel sendt utenfor løsningen legges til med virkning. Begge strider mot VS-U146 punkt 11 eller OV-U150 punkt 1.

## Ikke lest eller ikke kontrollert

- `spor/*/tekst.ts` og `ordlyd.ts` er bare søkt i. Setningene om eldre krav, varsler lagt til og innsigelser fra før er ikke kartlagt.
- `rapport.ts`, `telling.ts` og `visning.ts` er lest i utdrag. `utkastlag.ts` og `lagI…` i sporene er ikke lest i detalj.
- Vurderingene per bestemmelse, tallene i lagene, vernet etter 33.6.2 og regelen om `kravFoer` hører til kartleggingene av sporene.
- Skjermene i `src/` er bare søkt i etter feltene.
- Avslutningen etter DO-21 er lest, ikke kjørt.
- Antallet tester som blir røde, er ikke talt. I bevis-sakene har 97 av 251 forløp et steg med korrespondanse eller en rad lagt til utenom kommandoen (`rad`, `varsel`, `registrert_brev` eller `sendt`). Ikke alle er lagt til med virkning.
- Lagrede saker i `docs/domenetabell/journalsett/` har krav og svar lagt til. Hvilke som leses annerledes, er ikke undersøkt.
