# Kartlegging 2: vederlaget

Kjernen på `d981b8d` mot VS-U146 og OV-U150, 25.12.2026 (#3498 del C). Radene: 6 faller, 18 endres, 7 mangler, og 23 står.

- **Det viktigste:** Svaret regnes alt i rekkefølgen V5, V6, oppgjørsform og V7, med ett tall eller én oppgjørsform for hvert ledd. Grunnlaget er feil: Kravposten sier ikke hvilke varsler den bygger på etter punkt 34.1.2 og 34.1.3. Løsningen velger dem etter dato (VE-10).
- **V5 gjelder alltid hele kravet.** RS-19 og RS-19a kan ikke uttrykkes (VE-11 og VE-30).
- **To utfall er feil i dag:** V8 hindrer sammenfall (VE-12), og et nytt fullt svar gir sammenfall selv om totalentreprenøren har godtatt et svar på det samme kravet før (VE-13).
- **En feil uavhengig av de nye vedtakene:** Godtar totalentreprenøren et svar der byggherren ber om tilbud, regnes kravet som avgjort (VE-14, OV-U115 punkt 5a og 25).
- **Justerte enhetspriser** får aldri et beløp i kjernen. Modellen på `40e0833` gjør det samme (VE-52).

«Kjørt» betyr et forløp i kjernen med skriptene `rs.ts` og `kjor1.ts`–`kjor5.ts`, som ligger i økta og ikke i repoet. Alle beløp er i kroner. Testtallene er en grov telling av testblokker i `kjerne/tester/*.test.ts` som nevner regelen. Samme test kan stå i flere rader.

## Faller

| ID | Regelen i dag, fil og funksjon | Hva som slettes | Hva som bruker det | Vedtaket | Modellen | Tester |
| --- | --- | --- | --- | --- | --- | --- |
| VE-01 | Et varsel etter punkt 34.1.3, 34.3.3 eller 34.4 regnes også som varsel etter punkt 34.1.2. `kjerne/regler/vederlag.ts:31` `varslerOgsaaEtter3412`, `kjerne/utledning/varslene.ts:118` `varsleneOgsaaEtter3412` og `varselIBrevetOgsaaEtter3412`, `kjerne/utledning/innsigelser.ts:546` `varseletGjelderOgsaa3412`, `kjerne/regler/vederlag.ts:758` `kontrollerHovedvarseletISvaret` | Om lag 130 linjer. Totalentreprenøren viser i stedet til brevet etter begge bestemmelsene, og da er det to varsler | `kommandoer/nyttelast.ts`, `kommandoer/skriving.ts`, `kommandoer/lag.ts`, `utledning/kontroller.ts:161`, `frosset/brevdeler.ts`, `spor/vederlag/tekst.ts`, `src/lib/kjernesak/vederlagskrav.ts` | VS-U146 punkt 8 og 9. Samler VS-U98, VS-U100 og VS-U102 | 12, `Varsel` har ett `punkt` | 28, mest `varsel3412.test.ts` (11) |
| VE-02 | Et krav lagt til med en eldre dato er varselet for kravposten av seg selv, og versjonene sorteres etter dato. `kjerne/spor/vederlag/utledning.ts:128`–`:202`, `:305`–`:403`: `lestPaaDagen`, `eldreKravFoer`, `kraveneEtterDatoen`, `etterDatoen`, `varslerIEldreKrav` og grenen for eldre krav i `kravpostvarslene`. Også `kjerne/spor/vederlag/visning.ts:133` `varseleneIEldreKrav` | Om lag 200 linjer. Dokumentet er et varsel når totalentreprenøren viser til det | `spor/vederlag/kommando.ts` (`kravpostsperre`, `kravpostvarslerIBrevet`, `varselvalgetMangler`), `utledning/visning.ts`, visningen av vederlaget | VS-U146 punkt 9 og 10, OV-U150 punkt 1. Samler OV-U120 og VS-U115 | 1 og 13, `steg` og `Kravpost.varsler` | 46: `eldrekrav`, `eldrekravretting`, `eldrekravsomvarsel` og `varselforkravposten` |
| VE-03 | Et svar som ikke sier noe om varselet, leses med innsigelsen fra et svar før. `kjerne/spor/vederlag/frysing.ts:404` `tausOmVarselet`, parameterne `staar`, `lagtTil` og `forSentFoer` i `:70`, `:147`, `:207`, `:336`, `:560` og `:597`, `kjerne/regler/vederlag.ts:70` `paaberopt_foer` og `:93` `kan_tie_om`, `kjerne/spor/vederlag/format.ts:816` `lestMed` | Om lag 120 linjer. Byggherren svarer på hvert varsel i hvert svar, og et svar lagt til virker ikke | `frosset/standpunkt.ts` `innsigelserSvaretLesesMed` og `sammenfallet`, `kommandoer/nyttelast.ts` `kontrollerSvar` | VS-U146 punkt 12, OV-U150 punkt 1. Samler VS-U81, VS-U119 og VS-U120 | 19, `Spor.etterBh` | 42, mest `taustomvarselet.test.ts` (21) |
| VE-04 | Svaret må gjenta eller gi opp en innsigelse som står, og ta stilling til en som ble gjort for en annen kravpost. `kjerne/regler/vederlag.ts:781` `kontrollerInnsigelsenSomStaar` og `:799` `kontrollerInnsigelsenForAnnenKravpost`, `kjerne/spor/vederlag/kommando.ts:898` `oppgivelseUtenInnsigelse`, `:882` `etter344` og `:889` `kanSvareITide` | Om lag 80 linjer, og vurderingen «står» og «ta stilling» i `utledning/innsigelser.ts` for vederlaget. Datoen da innsigelsen først ble gitt, trengs fortsatt i brevet (punkt 13) | `NYTTELAST_I_VEDERLAGET.svarsperre`, `kommandoer/lag.ts`, svarskjemaet | VS-U146 punkt 12 og 13, KA-U52 punkt 9 og 10 | 19 og 25 c, `Svar` | 71 for alle sporene, mest `innsigelsesregelen`, `trekkogsend` og `kravpostene` |
| VE-05 | Byggherren kan bare si at varselet etter punkt 34.4 kom i tide, når de gir opp en innsigelse. `kjerne/regler/vederlag.ts:820` `kontrollerOppgivelsenEtter344` | Om lag 25 linjer. Svaret «ingen innsigelse» må kunne gis for hvert varsel | VE-04 og `kontrollerSvaretPaaVarselet` | VS-U146 punkt 12. Samler VS-U63 | 25 a. Modellen har ikke V8 | Er med i VE-04 |
| VE-06 | Svar bare på varselet når vederlagskravet selv er varselet (`bare_varselet`). `kjerne/spor/vederlag/kommando.ts:577`–`:766`: `kravposteneSomVarsler`, `ubesvartePoster`, `hindrerSvaretBarePaaVarselet`, `feilIVurderingeneBarePaaVarselet`, `postsvarene` og `standpunkterBarePaaVarselet`, og `kjerne/spor/vederlag/utledning.ts:516` `kontrollerVarslenePaaPostene` | Om lag 230 linjer. Kravet bygger på varselet så lenge det står, så varselet besvares i svaret på kravet. Er kravet trukket, kan varselet i det besvares på samme måte som andre varsler | `kommandoer/forutsetninger.ts`, `kommandoer/lag.ts`, `kommandoer/handlinger.ts` `kandidater`, `utledning/kontroller.ts` `kommandoer/standpunkter.ts` | VS-U146 punkt 16. Samler VS-U96 punkt 38 | 16, `varseletKanBesvares` | 37, mest `barevarselet.test.ts` (22 tester i fila) og `barevarseletlag.test.ts` |

## Endres

| ID | Fil og funksjon | Regelen i dag | Regelen nå | Forløp der utfallet blir et annet | Vedtaket | Modellen | Tester |
| --- | --- | --- | --- | --- | --- | --- | --- |
| VE-10 | `kjerne/utledning/varslene.ts:133` `varseletFoerBrevet` og `:105` `varseletForNyttSvar`, `kjerne/spor/vederlag/kommando.ts:164` `STANDPUNKTER_I_VEDERLAGET` | Varselet etter punkt 34.1.2 og 34.1.3 er det tidligste løsningen kjenner, og det er ett for hele kravet | Totalentreprenøren sier i hvert krav hvilke varsler hver kravpost bygger på. Byggherren svarer på dem | Varsel om regningsarbeid 3.10. Varsel etter punkt 34.1.2 4.10. Krav på 100 5.10. I dag gjelder innsigelsen etter 34.1.2 varselet 3.10. Nå gjelder den varselet kravposten viser til. Kjørt | VS-U146 punkt 9 | 13, `maaVelge` og `varsleneKanStemme` | `varsel3412` (43 i fila), `varslene` og `vederlagsvarslene` (7 i fila) |
| VE-11 | `kjerne/regler/vederlag.ts:318` `lagene` og `:347` `postresultater`, `kjerne/spor/vederlag/format.ts:481` `beloepILaget` og `:811` `kontrollerUtregningenPerPost`, `kjerne/spor/vederlag/frysing.ts:70` `vederlagsvirkninger` | Innsigelsen etter punkt 34.1.2 gir 0 for alle kravpostene, også den særskilte. Antallet ledd er felles for kravpostene | Innsigelsen gjelder kravpostene som bygger på varselet, og byggherren kan si at den bare gjelder noen. Leddene regnes for hver kravpost | RS-19: P1 på 100 og P2 på 50 bygger på samme varsel, og innsigelsen gjelder bare P1. I dag 0 / 150. Nå 50 / 150, og 50 når svaret godtas | VS-U146 punkt 15, OV-U89 punkt 11 og 12, OV-U115 punkt 23, LV-U78 | 25 c, `Svar` | `svarlagene` (69 i fila), `varsel3412` og `kravpostene`. Ikke talt |
| VE-12 | `kjerne/spor/vederlag/frysing.ts:375` `godkjennerHeleKravet` | En innsigelse etter punkt 34.4 hindrer sammenfall | V8 er en merknad. Er resten godkjent, er det sammenfall med en gang | RS-20 og SU-04: Regningsarbeid kreves 3.10. 4.10 godkjenner byggherren oppgjørsformen og sier at varselet kom for sent. I dag ikke sammenfall. Nå sammenfall 4.10. Kjørt. `erInnsigelse` for enighetsveien (`kommando.ts:2001`) bør følge etter. Der endres bare forklaringen, for regningsarbeid har aldri et tall | VS-U146 punkt 12 og V8, OV-U115 punkt 25 | 25 a og 39, `stemmer` | `kravpostene.test.ts:853`, og D-17 i brukerforløpet for BF-14 |
| VE-13 | `kjerne/utledning/utfylling.ts:229` `settEnighetene` og `kjerne/frosset/standpunkt.ts` `sammenfallet` og `kjerne/utledning/aksepten.ts:22` `akseptenStrider` og `:49` `kontrollerAksepter`, som i dag avviser godtakelsen og gjør saken ikke forstått | Et fullt svar gir alltid sammenfall | Har totalentreprenøren godtatt et svar på det samme kravet før, må de godta det nye, også når det godkjenner alt | SU-10: Krav på 100 2.10. Byggherren godkjenner 60 3.10. Totalentreprenøren godtar 4.10. Byggherren godkjenner 100 5.10. I dag sammenfall om 100, og godtakelsen avvises med `ENIGHET_I_SPORET`. Nå ikke sammenfall før totalentreprenøren godtar. Kjørt. Regelen er felles med fristen | VS-U146 punkt 12, KA-U88 punkt 10, 11 og 13, OV-U115 punkt 25 | 39, `Spor.fulltSamsvar` og `harGodtatt` | 57 blokker om sammenfall. Ingen av dem har dette forløpet i navnet |
| VE-14 | `kjerne/utledning/predikater.ts:26` `enighetensVirkning` og `:44` `kraveneErAvgjort`, og `kjerne/spor/vederlag/frysing.ts:336` `prinsipaltIVederlaget` | Har byggherren bedt om tilbud for kravposten, og totalentreprenøren godtar svaret, er kravet avgjort. Ingen regel om enigheten leser kravet om tilbud | Godtakelsen gir ikke sammenfall for den kravposten | Forholdet godkjennes 3.10. Regningsarbeid kreves 4.10. Byggherren ber om tilbud 5.10. Totalentreprenøren godtar 6.10. I dag er alt avgjort, og virkningen er «virksom». Nå venter kravposten på tilbudet. Kjørt | OV-U115 punkt 5a, 13 og 25. Regelen er eldre enn VS-U146 | Mangler, se «Kjernen og modellen» | Ingen test funnet |
| VE-15 | `kjerne/regler/vederlag.ts:221` `stilteSpoersmaal` og `:576` `ubesvartIKravposten` | Svaret på varselet etter punkt 34.3.3 og 34.4 er frivillig | Svaret kan ikke sendes før byggherren har sagt om de har en innsigelse mot hvert varsel. Brevet nevner bare det punkt 16 krever | Justerte enhetspriser kreves 3.10. Byggherren godkjenner justeringen 4.10 uten å si noe om varselet. I dag sendes svaret, og det er sammenfall. Nå må de først svare på spørsmålet. Det samme gjelder P3 i en ny versjon. Kjørt | VS-U146 punkt 12 og 16 | 12 og 20. Modellen har ikke et taust svar | `kravpostene`, `svarlagene` og `vederlagsvarslene`. Ikke talt |
| VE-16 | `kjerne/spor/vederlag/kommando.ts:496` `hindrerSvaretPaaVarselet` | Byggherren kan svare bare på varselet til de har svart på et krav som bygger på det | De kan det bare så lenge ikke noe krav som står, bygger på varselet | Varsel etter punkt 34.4 2.10. Krav som viser til det 3.10. Byggherren svarer bare på varselet 4.10. I dag tas svaret imot, også et nytt svar etter punkt 34.1.3. Nå avvises det. Kjørt | VS-U146 punkt 16, OV-U115 punkt 14 | 16, `byggerPaa` | 10 blokker med `KRAVET_ER_BESVART` |
| VE-17 | `kjerne/kommandoer/nyttelast.ts:307` `sierNoeOmVarselet` | Et svar uten innsigelse på varselet krever en innsigelse som står nå | Det er nok at byggherren har hatt en innsigelse i et brev i saken | Innsigelse mot varselet etter punkt 34.1.3 3.10, frafalt 4.10, og et likt svar 5.10. I dag avvist med `INGEN_INNSIGELSE`. Nå tatt imot. Utfallet er likt. Kjørt | VS-U146 punkt 16 | 16 og V16, `Kjerne.innsagt` | `varselsvar` (45 i fila). Ikke talt |
| VE-18 | `kjerne/spor/vederlag/kommando.ts:1327` `varselvalgetMangler` og `kjerne/spor/vederlag/utledning.ts:252` `kravetVilleVaertVarselet` | Valget av varsel er bare påkrevd når saken har et varsel ingen kravpost har brukt. Uten valg er kravet varselet | Har saken et varsel etter bestemmelsen, velger totalentreprenøren alltid mellom det og kravet, eller begge | P1 og P2 viser til varselet 2.10. Ny versjon 4.10 med P3 på regningsarbeid uten valg. I dag tatt imot, og kravet er varselet. Nå må de velge. Kjørt | VS-U146 punkt 9 | 13, `varseletMaaVelges` | 6 med `VARSELVALGET_MANGLER` |
| VE-19 | `kjerne/spor/vederlag/utledning.ts:233` `valgetRettes`, `:272` `varseletForKravposten` og `:305` `kravpostvarslene` | Valget følger med fra forrige versjon når den nye er taus | Hvert krav sier hvilke varsler det er. Skjemaet kan foreslå de forrige | P1 har varsel A i versjon 1. Versjon 2 sier ikke noe. I dag er A varselet. Nå avvises versjon 2 til valget er med. Lest | VS-U146 punkt 9 | 13, `kravetKanSendes` | `varselforkravposten` (19 i fila) |
| VE-20 | `kjerne/spor/vederlag/utledning.ts:428` `kravpostvarseletStrider` | Kravposten kan bare vise til et varsel gitt etter den samme bestemmelsen, 34.3.3 eller 34.4, og ikke til et krav | Den kan vise til et brev, et dokument eller et tidligere krav, også når det varslet etter en annen bestemmelse. Byggherren kan mene at det ikke gjelder | Varsel etter punkt 34.4 2.10. Justerte enhetspriser kreves 5.10 med henvisning til det brevet. I dag avvist med `KRAVPOSTVARSELET`. Nå tatt imot. En kravpost med fast sum kan i dag ikke vise til varselet etter punkt 34.1.2. Kjørt for fast sum, ellers lest | VS-U146 punkt 8, 9 og 14 | 12 og 13, `Varsel.sted` | `kravpostene` og `varselforkravposten`. Ikke talt |
| VE-21 | `kjerne/utledning/utfylling.ts:104` `fyllSporene` og `kjerne/utledning/bortfallet.ts` `del` | Et varsel fra før påberopelsen ble trukket, er falt bort og kan ikke brukes | Det kan brukes igjen. Løsningen viser trekket med datoen | Varsel 2.10, krav 3.10, påberopelsen trekkes 4.10, ny påberopelse 5.10, krav 6.10 som viser til varselet. I dag avvist med `KRAVPOSTVARSELET`. Nå tatt imot. Kjørt | VS-U146 punkt 10, KA-U51 punkt 4 | 15, `Kjerne.varslet` | `bortfallet` og `trekkogsend`. Ikke talt |
| VE-22 | `kjerne/kommandoer/forutsetninger.ts:307`–`:334` og `kjerne/kommandoer/kommando.ts:729` `varselfeil` | Saken har ett varsel etter punkt 34.1.3, og et brev har høyst ett. Har kravet varslet, avvises et nytt | Nye utgifter kan varsles for seg | Varsel om forstyrrelser 2.10, og om nye utgifter 20.10. I dag avvist med `VARSEL_REGISTRERT`. Nå tatt imot. Kjørt. For punkt 34.1.2 står sperren etter kravet (OV-U89 punkt 3) | VS-U146 V6 og punkt 9, OV-U89 punkt 4, 9 og 10, OV-U90, OV-U135 | 12 og 13 a, `Punkt.harGrunn` | 14, og `saerskilt` |
| VE-23 | `kjerne/spor/vederlag/kommando.ts:924` `kunnskapsdatoenErOppgitt`, `:939`, `:960` og `:988` `kunnskapsdatoen`, og `kjerne/spor/vederlag/utledning.ts:593` og `:661` `sisteKunnskapsdato` | Saken har én dato for når totalentreprenøren ble klar over utgiftene, og den gjelder det første varselet | Datoen kan oppgis for hvert varsel etter punkt 34.1.3 og endres i et eget utsagn om det varselet. At kravet ikke kan endre den, står | Varsel 1 med datoen 28.9 og varsel 2 med datoen 15.10. I dag avvises den andre. Nå har hvert varsel sin dato. Lest. At kravet ikke kan endre den, er kjørt | VS-U146 punkt 17 og M1 | Mangler. README sier at datoen ikke er med | 27, mest `kunnskapsdatoen` (31 i fila) |
| VE-24 | `kjerne/spor/vederlag/kommando.ts:376` `kravetMotFradraget`, og `sisteUtgaveAvKravposten` og `byggherrenHarBedtOmTilbud` i `utledning.ts:205` og `:219` | Et krav og et svar lagt til teller når kravet prøves mot et bestridt fradrag. Et krav lagt til prøves ikke | Bare sendte brev teller, og hvert brev prøves | Kravet i en e-post hadde fast sum 200. KOE-en bestrider et fradrag uten beløp. I dag kan fast sum sendes med inntil 200. Nå må byggherren først ha bedt om tilbud i et brev. Lest | OV-U150 punkt 1, EO-U69 | 1, `steg`. Modellen har ikke fradraget | `kravmotfradrag` (4) |
| VE-25 | `kjerne/spor/vederlag/kommando.ts:1103` `medDokumentvarslene` og `:1247` `dokumentetISaken` | Er dokumentet alt i saken som ett varsel, kan kravet ikke oppgi det etter en annen bestemmelse | Samme dokument kan vises til etter to bestemmelser, og er da to varsler | E-post 28.9 er lagt til som varsel etter punkt 34.1.3. Kravet 5.10 viser til den etter punkt 34.1.2. I dag avvist med `VARSEL_REGISTRERT`. Nå tatt imot. I ett og samme krav går det alt i dag. Kjørt | VS-U146 punkt 8 | 12, `Varsel` | `varslerfoerkravet` (18 i fila) |
| VE-26 | `kjerne/spor/vederlag/frysing.ts:336` `prinsipaltIVederlaget` | Uten fast beløp sier utfallet bare hvilke kravposter det gjelder. Det er likt for regningsarbeid, regningsarbeid uten påløpte utgifter, begrenset justering og en annen oppgjørsform. Resten må leses av standpunktene | Utfallet er det byggherren godkjenner når innsigelsen fører fram: oppgjørsformen, med begrensningen | RS-23: Svaret godtas. Utfallet i dag: 0 kr og «uten fast beløp». Nå: enhetsprisene justeres slik byggherren måtte forstå. Det samme for RS-22, RS-28 og RS-31. Kjørt | VS-U146 punkt 12 og 15 | 38, `Oppgjoer.begrenset` og `Tilfeller.foerst` | `rapport` og `kravpostene`. Ikke talt |
| VE-57 | `kjerne/spor/vederlag/utledning.ts:458` `kontrollerKravpostvarslene` og `:146` `varslerSendtTilOgMed` | Et varsel kan ikke være senere enn kravet når kravet skrives, men datoen kan rettes til etter kravet | Også rettingen og byttet avvises når datoen er etter kravet. Se DO-56 | Kravet 4.10 viser til et varsel etter punkt 34.4 fra 28.9. Datoen rettes til 5.10. I dag tatt imot, og svaret gjelder varselet «av 5. oktober». Nå avvist. Kjørt | VS-U146 punkt 17 | 17 a, `varselFoerKravet` | Ikke talt |

## Mangler

| ID | Hva som må bygges, og hvor | Hvorfor | Modellen | Testene som må til |
| --- | --- | --- | --- | --- |
| VE-30 | En kravpost med en liste av varsler, hvert med bestemmelsen, stedet og datoen, i `kjerne/spor/vederlag/format.ts:136` `kravpost` og `:82` `PRODUKTIVITETSPOST`. I dag har den ett valg, «kravet» eller ett varsel, og bare etter punkt 34.3.3 og 34.4. Svaret må ha ett standpunkt og en del av beløpet for hvert varsel, og utregningen summerer delene | VS-U146 punkt 9 og 15 | 13 a og 21 a, `Kravpost.varsler` og `forSent p bare` | RS-19a: 100 / 150. «Begge» når noe er nytt i kravet |
| VE-31 | Et kort brev der totalentreprenøren bytter varsel for en kravpost, eller retter datoen for et dokument. Svaret og godtakelsen påvirkes ikke. Ny kommandotype og nytt utsagn. Kravdatoen er grensen for det nye varselet | VS-U146 punkt 11 | 14 og 17 a, `bytt` og `Handling.viserTil` | SU-18 for vederlaget: bytte etter svaret, og godtakelse av det gamle svaret |
| VE-32 | Henvisning til et varsel i en annen sak. Kjernen leser én sak, så serveren må gi datoen og brevet, med kontroll av tilgangen til den andre saken | VS-U146 punkt 10, GR-U40 | 12, `Sted.annenSak` | Et varsel fra en lukket KOE. Svaret derfra følger ikke med |
| VE-33 | Justerte enhetspriser, og varslene etter punkt 34.3.3 og 34.4, for den særskilte vederlagsjusteringen. `ikkeByggetISaerskilt` (`kommando.ts:310`) avviser dem (#1294) | OV-U115 punkt 19, VS-U146 punkt 15 | 13 og 25, `maaVelge` | RS-06, og RS-08 med V6 |
| VE-34 | Grunnen til å justere enhetsprisene i hvert varsel etter punkt 34.3.3, og hvilke av grunnene innsigelsen gjelder. Varselet har i dag bare en fri beskrivelse av arbeidet | VS-U146 V7 og punkt 15, VS-U148 | 12 og 21 a, `Varsel.gjelder` | RS-17: begrenset for stein, justert for vinter |
| VE-35 | Hvilke utgifter varselet etter punkt 34.1.3 gjelder. Varselet har i dag ingen beskrivelse, så to varsler kan ikke skilles | VS-U146 punkt 8 og V6 | 12, `Varsel.gjelder` | To varsler om ulike utgifter, med hvert sitt svar |
| VE-36 | Skillet mellom at varselet kom for sent og at det mangler, i standpunktet for vederlaget. Kjernen har bare «i tide» eller ikke. Grunnen kan i dag bare stå i begrunnelsen | VS-U146 punkt 14 | 21. Modellen skiller dem heller ikke | Brevet ved «gjelder noe annet» og «trukket med påberopelsen» |

## Står

| ID | Fil og funksjon | Regelen | Kontrollert | Vedtaket | Modellen |
| --- | --- | --- | --- | --- | --- |
| VE-40 | `kjerne/regler/vederlag.ts:303` `lagIKravposten` og `:318` `lagene` | Rekkefølgen er V5, V6, oppgjørsformen og V7. Hvert ledd gjelder når de foran ikke fører fram | Kjørt: V5, annen form og V7 for samme kravpost gir fire ledd. V5 og V6 gir 0 / 40 / 80 | VS-U146 punkt 15 | 20 og 20 a, `Innsigelse.plass` |
| VE-41 | `kjerne/regler/vederlag.ts:401` `kontroller` | Intet tall er bedre for totalentreprenøren enn det neste, eller enn kravet | Kjørt: RS-12 (60 / 40) og RS-13 (120 av 100) avvises | VS-U146 punkt 15 | 26, `ikkeMer` |
| VE-42 | `kjerne/spor/vederlag/format.ts:481` `beloepILaget` | V5 gir 0, også for en oppgjørsform | Kjørt: RS-03 og RS-21 | VS-U146 punkt 15 og V5 | 24, `Innsigelse.tap` |
| VE-43 | `kjerne/regler/vederlag.ts:468` `kontrollerBegrensningen` i `kontroller` | V6 mot fast sum begrenser beløpet. Mot en annen oppgjørsform har begrensningen ikke noe beløp | Kjørt: RS-04, RS-22 og RS-28 | VS-U146 V6, OV-U115 punkt 23 | 25 og 25 d, `begrensningenSies` |
| VE-44 | `kjerne/regler/vederlag.ts:137` `gjelderVarslingspliktenForVederlag` og `:555` `kontrollerVarseletForVederlag` | V5 gjelder ikke når totalentreprenøren påberoper en endring, og byggherren kan ikke svare på varselet | Kjørt: avvist i svaret. Lest: `hindrerSvaretPaaVarselet` | VS-U146 V5 | 27, `Kjerne.erEndring` |
| VE-45 | `kjerne/spor/vederlag/format.ts:75` `POSITIVT_BELOEP` | Et vederlagskrav er over 0 kr. Et fradrag kan ikke kreves | Kjørt: 0 og −50 avvises | KA-U94 | 7, `beloepetErOverNull` |
| VE-46 | `kjerne/spor/poster/utledning.ts:45` `posteneStrider` og `:119` `utelattUtenTrekk`, og `saerskiltStrider` | En ny versjon har med eller trekker hver kravpost. Den siste kravposten kan ikke trekkes alene | Kjørt | OV-U115 punkt 21 | 9, `kravetKanSendes` |
| VE-47 | `kjerne/spor/poster/utledning.ts:45` `posteneStrider` og `kjerne/spor/vederlag/kommando.ts:1031` `medKravposter` | En kravpost fra et trukket eller bortfalt krav kan tas med igjen med samme betegnelse. De andre må ikke med | Kjørt: bare P2 etter at påberopelsen ble trukket | M2 | 7 og 11, `Kravpost.navn` |
| VE-48 | `kjerne/utledning/utfylling.ts:104` `fyllSporene` | Et nytt krav er ubesvart i sin helhet, også når det er uendret eller har fått en ny kravpost | Kjørt: SU-16, SU-17 og SU-17a | VS-U146 punkt 12 | 8, `Spor.etterTe` |
| VE-49 | `kjerne/spor/vederlag/utledning.ts:487` `kontrollerPostene` og `kjerne/spor/vederlag/frysing.ts:528` `kravpostvurderinger` | Svaret gjelder hele kravet, med ett svar for hver kravpost. Det nye erstatter hele det forrige | Kjørt: SU-12, SU-14 og SU-15 | VS-U146 punkt 12 | 19, `alleLedd` |
| VE-50 | `kjerne/kommandoer/nyttelast.ts:1066` `aksepten` | Totalentreprenøren godtar hele det siste svaret med innsigelsen, og får det første tallet | Kjørt: SU-06 gir 0, SU-09 gir 40. SU-22 avvises | VS-U146 punkt 12 | 38, `Tilfeller.foerst` |
| VE-51 | `kjerne/spor/vederlag/frysing.ts:375` `godkjennerHeleKravet`, utenom V8 | Godkjennes hele kravet uten innsigelse, er det sammenfall med en gang | Kjørt: SU-03, SU-05 og SU-13. V6 med 100 / 100 gir ikke sammenfall (lest) | VS-U146 punkt 12 | 39, `stemmer` |
| VE-52 | `kjerne/regler/vederlag.ts:417` `kontrollerBeloepet` i `kontroller`, og `kjerne/spor/vederlag/format.ts:541` | Regningsarbeid og justerte enhetspriser får aldri et beløp i svaret, heller ikke etter V6 eller V7 | Kjørt: RS-23 med 40 kr avvises, også i svaret bare på varselet | VS-U148, VS-U146 punkt 15 | 25 b, `formenHarIkkeBeloep`. V19 har falt |
| VE-53 | `kjerne/regler/vederlag.ts:632` `kontrollerOppgjoersformen` | Byggherren kan mene at en annen oppgjørsform gjelder, og subsidiært gjøre innsigelse etter V7 | Kjørt: RS-31 | OV-U115 punkt 23 | 25 e, `annenForm` |
| VE-54 | Samme funksjon og `kjerne/spor/vederlag/kommando.ts:439` `motFradragUtenBeloep` | Byggherren kan be om tilbud for en kravpost etter en beregningsregel når de ikke godtar regelen. Deretter kan totalentreprenøren kreve fast sum | Kjørt: svaret, og fast sum i neste versjon | OV-U115 punkt 5a, EO-U69 | Mangler |
| VE-55 | `kjerne/regler/vederlag.ts:427` | Aksepteres ikke tilbudet, tar svaret ikke stilling til beløpet | Lest, og `kravpostene.test.ts` kjørt | OV-U115 punkt 24 | 25 b, V7 |
| VE-56 | `kjerne/spor/vederlag/utledning.ts:233`–`:263` | Den første versjonen med kravposten er varselet når den ikke viser til et eldre | Lest, og `varselforkravposten.test.ts` kjørt. Neste versjon må si det selv (VE-19) | VS-U146 punkt 9 | 13, `Sted.brev` |
| VE-58 | `kjerne/regler/vederlag.ts:700` `kontrollerSvaretPaaVarselet` | Svaret bare på varselet etter punkt 34.3.3 sier om enhetsprisene skal justeres, uten en pris. Etter 34.1.2, 34.1.3 og 34.4 trengs en innsigelse | Kjørt | VS-U146 punkt 16 og V7 | 16 |
| VE-59 | `kjerne/utledning/predikater.ts:26` `enighetensVirkning` | Sammenfallet er betinget til forholdet er avklart, og kravet faller bort med påberopelsen | Kjørt: vilkåret og trekket. Lest: virkningen | KA-U88 punkt 12, OV-U144 punkt 2 | 35 og 41, `Kjerne.avklart` |
| VE-60 | `kjerne/kommandoer/poster.ts:137` `postene` og `:55` `kraveneISaken` | Endringsordren svarer på hver kravpost, stenger saken og endrer ikke sammenfallet. Ingen regel her leser varslene eller innsigelsene | Lest, og kjørt for stengingen (SU-21) | EO-U49, OV-U150 punkt 7 | 44, `ordrenKanGis` |
| VE-61 | `kjerne/spor/vederlag/kommando.ts:1982` `godkjentVederlagskrav` | Etter en ny versjon kan totalentreprenøren kreve det byggherren godkjente, og ikke godta det gamle svaret | Lest | KA-U92, GP-08 | 38 |
| VE-62 | `kjerne/regler/beloep.ts` og `kjerne/spor/vederlag/kommando.ts:271` `oerefeil` | Beløp regnes i hele øre, og brøkdeler avvises | Lest, og `beloep.test.ts` kjørt | OV-U58 | 7 |
| VE-63 | `kjerne/spor/vederlag/kommando.ts:415` `motFradragMedBeloep` og `kjerne/spor/poster/utledning.ts` | En KOE som bestrider et fradrag i en endringsordre, krever et tillegg over 0 kr. Fradraget selv står i endringsordren | `kravmotfradrag.test.ts` kjørt | KA-U94, EO-U58 | Mangler |

## Tallene i svaret på en kravpost

**Formatet** (`utregning.poster[].lag`) har en liste med valgfri lengde, så det tåler tre og fire ledd. Leddet har et nummer og et beløp. Beløpet mangler når leddet er en oppgjørsform. Hva leddet betyr, leses av standpunktene og virkningene.

| Kravposten | Ledd i dag | Etter vedtakene |
| --- | --- | --- |
| Fast sum | 2: V5 / ellers | 2, men V5 for hver kravpost og med deler (VE-11 og VE-30) |
| Særskilt med fast sum | 3: V5 / V6 / ellers. Kjørt: 0 / 40 / 80 | 3, med en del for hvert varsel |
| Regningsarbeid og enhetspriser som ikke justeres | 2, uten tall etter V5: V5 / oppgjørsformen byggherren mener | Likt, og V8 er en merknad |
| Særskilt, med de samme oppgjørsformene | 3, uten tall etter V5: V5 / V6 / oppgjørsformen | Likt, med hvert varsel for seg |
| Justerte enhetspriser | Inntil 4, uten tall etter V5: V5 / annen form / V7 / justeringen. Kjørt | 4 |
| Særskilt, justerte enhetspriser | Ikke bygget | Inntil 5: V5 / V6 / annen form / V7 / justeringen (VE-33) |

Fire **beløp** trengs aldri for vederlaget, fordi bare V5, V6 og «ellers» kan ha et beløp. Dette må endres for å bruke leddene etter vedtakene:

- Antallet ledd må høre til kravposten. I dag får alle det høyeste antallet, og leddene gjentas.
- `kontrollerUtregningenPerPost` krever 0 i det første leddet for alle kravpostene når V5 er med.
- Standpunktet etter punkt 34.1.2 står én gang for hele kravet, og det etter punkt 34.1.3 én gang for den særskilte kravposten. De må stå for hver kravpost og hvert varsel.
- Totalene har bare det første og det siste leddet. Det midterste står bare i radene. Det holder for utfallet.

## Radene i tabellene

| Rad | Gir kjernen utfallet i dag? |
| --- | --- |
| RS-02, RS-03, RS-04, RS-12, RS-13, RS-18 og RS-21 | Ja. Kjørt |
| RS-22, RS-23, RS-28 og RS-31 | Ja for leddene. Utfallet når svaret godtas, sier ikke begrensningen eller formen (VE-26). Kjørt |
| RS-08 | Ja for V5 og V7. Ikke med V6 (VE-33). Kjørt |
| RS-06, RS-17, RS-19 og RS-19a | Nei: VE-33, VE-34, VE-11 og VE-30 |
| RS-20 | Nei. Ikke sammenfall (VE-12). Kjørt |
| RS-25 | Utgått, og kjernen avviser fradraget. Kjørt |
| RS-10 og RS-11, brukt på vederlaget | Ja: 0 / 0 og 10 / 10. Kjørt |
| RS-01, RS-05, RS-07, RS-09, RS-14–RS-16b, RS-26, RS-27, RS-29 og RS-30 | Gjelder fristen. RS-24 gjelder forholdet |
| SU-01, SU-02, SU-03, SU-05–SU-09, SU-12–SU-17a, SU-21–SU-23 | Ja. SU-01, SU-07 og SU-08 følger av de andre forløpene, resten er kjørt |
| SU-04 og SU-10 | Nei: VE-12 og VE-13. Kjørt |
| SU-11 | Ja når det nye svaret ikke er en full godkjenning. Ellers som SU-10 |
| SU-18 | Kan ikke gjøres: VE-31 |
| SU-19 | Ja for sammenfallet, men byggherren må si «i tide» for å frafalle. Kjørt. Hva brevet sier om frafallet, er ikke kontrollert her |
| SU-20 | Nei. Et svar, en godtakelse eller et trekk lagt til kan virke. Se kartleggingen av dokumentene |
| SU-51–SU-53 | Ja for vederlaget. SU-51 og trekket i SU-53 er kjørt, resten er lest. SU-08a, SU-24, SU-25 og SU-54 gjelder fristen |

## Kjernen og modellen

**Kjernen har rett, og modellen mangler eller er feil:**

- **Kravet om tilbud:** Kjernen har punkt 5a i OV-U115. Modellen har det ikke. Den trenger det for å fange feilen i VE-14.
- **V8:** Kjernen har innsigelsen. Modellen har den bare som en merknad som ikke er med, og kan derfor ikke prøve SU-04.
- **0 kr som nytt oppgjør** når kravposten bestrider noe i en endringsordre (`blir_null`, EO-U73), og reglene for krav mot et fradrag (EO-U58): bare i kjernen. Lest.
- **Kunnskapsdatoen etter punkt 34.1.3:** bare i kjernen.
- **Det bestridte utsagnet:** Bestrider KOE-en flere utsagn, må kravposten si hvilket den gjelder (EO-U75). Modellen har det ikke. Lest.

**Modellen har rett, og kjernen mangler:** varsler for hver kravpost, flere varsler etter samme bestemmelse, kortbrevet, innsigelse for noen av kravpostene, og regelen om godtakelse før (VE-10, VE-11, VE-13, VE-30 og VE-31).

**De er ulike, og begge kan være riktige:**

- Modellen tillater flere særskilte kravposter. Kjernen har én, som OV-U115 punkt 19. Med VE-30 er én nok: Den bygger på flere varsler, og delene summeres.
- Modellen lar byggherren svare 0 på en kravpost uten beløp. Kjernen krever at de sier hvilken oppgjørsform de mener, eller ber om tilbud. Se spørsmål 2.
- Modellen avviser «justert slik vi måtte forstå» foran et avslag på justeringen. Kjernen tar det imot (kjørt). Se spørsmål 1.

## Spørsmål

1. **Kan byggherren si at varselet etter punkt 34.3.3 kom for sent, og samtidig avslå justeringen?** Da er svaret «justert slik vi måtte forstå», og ellers «ingen justering». Det første er bedre for totalentreprenøren enn det siste. Kjernen tar det imot (kjørt).
   - A: Det kan ikke sendes. Teksten: «Intet tall kan være bedre for totalentreprenøren enn det neste.»
   - B: Det kan sendes. Tabellene sier at kontrollen ikke har noen tall å prøve for justerte enhetspriser.
2. **Kan byggherren avslå en kravpost på regningsarbeid eller enhetspriser helt, uten å mene en annen oppgjørsform?** Kjernen avviser det (kjørt).
   - A: Ja, med bare et avslag. Teksten: «For regningsarbeid godkjenner eller avslår byggherren oppgjørsformen.» Modellen tillater 0.
   - B: Nei. Byggherren oppgir formen de mener, eller ber om tilbud, og avslår ellers forholdet. OV-U115 punkt 5 og 24 sier hva byggherren mener om oppgjørsformen, ikke hva som skjer uten en.
3. **Er beskrivelsen av den begrensede justeringen påkrevd?** VS-U148 sier at byggherren «beskriver justeringen, for eksempel 1 100 kr per tonn». Kjernen har ikke noe felt for den.
   - A: Et eget, påkrevd tekstfelt for innsigelsen etter V7. Løsningen regner ikke med det.
   - B: Beskrivelsen står i begrunnelsen, uten kontroll. Punkt 15 sier at «en konkret innvending skriver de i begrunnelsen».
4. Utgått. OV-U89 punkt 1, 2 og 5 står: Løsningen har ikke noe særskilt varsel for rigg og drift.

## Ikke lest eller ikke kontrollert

- `tekst.ts` og `ordlyd.ts` i vederlaget er ikke lest. Hva brevet sier om en frafalt innsigelse, og om når den først ble gitt, er ikke kontrollert.
- Leddene i svarutkastet (`lagIVederlaget`, `kommando.ts:1445`–`:1965`) er bare skummet. Den må følge VE-11, VE-15 og VE-33.
- `visning.ts` i vederlaget er lest i oversikt. Innsigelsene i `utledning/innsigelser.ts` er lest, men forholdet og fristen er ikke vurdert her.
- Kontrollen av datoene mot påberopelsen (`KRAV_FOER_GRUNNLAGSDATOEN` og `VARSEL_FOER_GRUNNLAGSDATOEN`) hører til kartleggingen av varslene og forholdet.
- `src/` og `server/` er bare søkt i, ikke lest. Lagrede felt som endres (`rettidighet`, `varsel` i kravposten og `resultat`), trenger en egen vurdering av kompatibiliteten.
- Modellen er lest, ikke kjørt. Forløpene er kjørt i seks testfiler (277 tester grønne) og fem egne skript. Hele suiten er ikke kjørt.
- Linjetallene i «Faller» er anslag. Testtallene er søk etter regelkoder, ikke en prøve på hvilke tester som blir røde.
