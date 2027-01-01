# Kontroll av kartleggingen

> **Merknad 31.12.2026.** K-07 og K-33 og vurderingen av `foerstGitt` er historiske for innsigelsene. Se [VS-U178 og VS-U179](formatet.md#tidligere-svar-om-et-varsel) og [avgrensningen av modellen](../vernet-2026-12-25/modell/README.md).

25.12.2026. Kjernen er på `71ce0dc`, og modellen på `40e0833` med reglene etter svar 55–57. Kontrollert mot OV-U150, VS-U146, EO-U77, KA-U94–KA-U96, VS-U147 og VS-U148.

- **Resultatet:** 36 rader med «Står» er prøvd, og 33 holdt. Alle de ti påstandene om det som er kjørt, holdt. DO-56 trenger en presisering.
- **Det viktigste:** Regelen om å godta et svar på nytt (SU-10) kan ikke bygges uten å endre `kjerne/utledning/aksepten.ts`, som står som «Står» (K-01). Når kravene faller bort etter SU-34, viser sakslisten og tellingen feil (K-19). To rader sier «Står» om en regel et vedtak har fjernet (K-02).
- **Modellen:** Påstandene om V10, V14 og V19 er foreldet. To nye forskjeller er funnet (K-45 og K-46).

«Kjørt» er forløpene i `kjoer/skjoetene/` (`a.ts` til `d.ts`) i arbeidsmappa, eller testen som er nevnt. ID-er med K er kontrollens egne.

## 1. Skjøtene

### Samme regel med ulikt utfall

| Nr. | Rad | Påstanden | Funnet | Lest eller kjørt | Rettingen som trengs |
| --- | --- | --- | --- | --- | --- |
| K-01 | FO-40 mot VE-13, DO-37, FR-18 og BR-20 | FO-40: `akseptenStrider` står. De andre: Et fullt svar må godtas når totalentreprenøren har godtatt et svar på det samme kravet før | `akseptenStrider` (`kjerne/utledning/aksepten.ts:22`) avviser en godtakelse av et svar med sammenfall, og `kontrollerAksepter` (`:49`) gjør saken ikke forstått. Ingen av de fire radene nevner dem. Bare FM-61 nevner fila | Kjørt: `ENIGHET_I_SPORET` for vederlaget og fristen. Resten er lest | FO-40 står bare for forholdet. Før de to funksjonene i VE-13, DO-37 og FR-18 |
| K-02 | DO-89 og FM-13 mot FO-09 og BR-06 | DO-89 og FM-13: Henvisningen til et svar på forholdet utenfor løsningen står. FO-09 og BR-06: Den faller | GR-U47 sier at byggherren «ikke lenger kan vise til et tidligere svar på forholdet med egne felt». OV-U150 endrer bare at svaret sendes som brev. DO-89 bygger på GR-U34 og GR-U43, som er eldre | Lest i registeret og i `kjerne/utledning/kontroller.ts:354` | DO-89 og FM-13 blir «Faller». SV-31 må si at valget i forbeholdet faller, og at `foerst_gitt` (FM-10) er noe nytt |
| K-03 | DO-22 mot FO-12 og spørsmål 2 i kartlegging 1 | DO-22: Et varsel sendt i et brev etter godtakelsen av avslaget åpner saken. FO: Kjernen avviser et slikt varsel, og det er et åpent spørsmål | Kjernen avviser varselet med `FORHOLD_AVVIST`. DO-22 har svart på spørsmålet uten å si det | Lest i `kjerne/kommandoer/forutsetninger.ts:197` | DO-22 viser til spørsmål 2 i kartlegging 1 |
| K-04 | VE-22 mot DO-13 og spørsmål 3 i kartlegging 4 | VE-22: Et nytt varsel etter punkt 34.1.2 avvises fortsatt når vederlagskravet er sendt (OV-U89 punkt 3). DO spør om det, og sier at regelen sto i OV-U123 | OV-U89 punkt 3 er ikke nevnt i «Endret innhold», så det står. Kjernen avviser med `VEDERLAGSKRAV_SENDT`, og tar imot et nytt varsel etter punkt 34.1.3 | Kjørt | Spørsmål 3 går ut. DO-13 og FM-16 sier at bare grensen på ett varsel faller, og at sperren etter kravet står for 33.4 og 34.1.2 |
| K-05 | FM-18, BR-49, FR-28, DO-35 og spørsmål 4 i kartlegging 2 | Rigg og drift skal kunne varsles etter punkt 34.1.3, eller det er et åpent spørsmål | OV-U89 punkt 1, 2 og 5 står: Løsningen har ikke noe særskilt varsel for rigg og drift. Vedtaksteksten sier det samme («Kontrakten kan endre radene»). FM-37 har det riktig | Lest | Spørsmål 4 går ut. FM-18 trenger bare hvilke utgifter varselet gjelder. Bytt eksempelet i FR-28 og DO-35 til to varsler om nedsatt produktivitet. I BR-49 faller leddet om en vanlig kravpost for rigg |
| K-06 | BR-58 og SV-62 mot FM-58 og de to spørsmålene om det samme | «Står»: Beskrivelsen av justeringen skrives i begrunnelsen. FM-58: Den er et eget felt, og er tapt hvis den mangler | VS-U148 sier at byggherren «beskriver justeringen». Om det er et eget felt, og om det er påkrevd, er ett spørsmål, stilt to steder (spørsmål 3 i kartlegging 2 og spørsmål 1 i formatet) | Lest | Slå sammen spørsmålene. BR-58 og SV-62 står bare for at det aldri er et beløp |
| K-07 | SV-22 mot SV-21, DO-27 og VE-15 | SV-22: Et nytt svar uten et valg gir at innsigelsen er frafalt. De andre: Svaret kan ikke sendes før byggherren har valgt | Punkt 12: «Svaret kan ikke sendes før byggherren har sagt om de har en innsigelse» | Lest | I SV-22: Skjemaet krever et valg, og «ingen innsigelse» gir frafallet |
| K-08 | FO-06 mot DO-77 | FO-06: `varseletEtter322` faller. DO-77: Den står | Kontrollen flyttes til henvisningen (FO-22). Funksjonen faller, regelen står | Kjørt: varselet samme dag tas imot, dagen etter avvises | I DO-77: Regelen står, og den bygges i FO-22 |
| K-09 | FR-53 og SV-58 mot FO-18, FR-07 og SV-08 | FR-53 og SV-58: Fullmakten og `forlengelseneISaken` står. FO-18: Lista må deles. FR-07 og SV-08: En gren i dem faller | Resultatet for fullmakten står. Koden må endres, for ellers gir EO-U77 punkt 1 for få dager i verdien | Lest i `server/fullmakt.ts` og `kjerne/spor/frist/utledning.ts` | FR-53 og SV-58 viser til FO-18 |
| K-10 | VE-57 mot DO-26, DO-56 og FR-35 | VE-57: Et varsel kan ikke være senere enn kravet som bygger på det | Det gjelder bare når kravet skrives. Datoen kan rettes til etter kravet, også for et varsel etter punkt 34.4 en kravpost viser til | Kjørt, se K-32 | Se K-32 |
| K-11 | DO-55 mot FR-32, BR-43, SV-39 og FM-28 | DO-55: Det korte brevet avvises når saken er stengt. De andre sier ikke noe | Punkt 7: En stengt sak tar imot «rettinger av dokumenter og datoer». Byttet av varsel avvises, og rettingen av datoen tas imot. I dag tas en rettet dato imot i en stengt sak | Kjørt for datoen i påberopelsen og for utgiftene. DO-84 har kjørt varselet | Del regelen i to i alle fem radene |

FO-05, FR-20, DO-12, FO-20, VE-25, DO-16, FR-02 og DO-06 deler funksjoner og har ulik plass («Faller» og «Endres»), men sier det samme om utfallet.

### Det som mangler en rad

| Nr. | Regelen | Hva som mangler | Funnet | Lest eller kjørt | Raden som trengs |
| --- | --- | --- | --- | --- | --- |
| K-19 | SU-34 og SU-39 i visningen | Følgen av FO-10 i `kjerne/utledning/telling.ts:353` `stillingen`, `betegnelse` og `saksbetegnelse` i `kjerne/utledning/visning.ts`, og `slikdenvises.ts` | Når kravene er falt bort og saken er åpen, er betegnelsen `ingen_varsel_eller_krav`, og `stillingen` gir `ikke_krevd`. Det skjer alt for SU-39. Etter FO-10 skjer det også for SU-34 | Kjørt for SU-39. Tellingen er lest | Endres: Visningen sier at kravet falt bort, med datoen |
| K-20 | V20 | Sperren i `paaberopelsenMangler` (`kjerne/kommandoer/forutsetninger.ts:197`) leser bare et godtatt avslag | Se valget V20 i del 3 | Kjørt | Avhenger av svaret på V20 |
| K-21 | Punkt 16 for punkt 33.6.1 og 33.6.2 | Svaret bare på varselet når fristkravet er trukket | Varselet i et trukket krav kan ikke besvares: `KRAV_TRUKKET` og `INGEN_VARSEL`. FR-34 gjelder bare begrunnelsen, og VE-06 bare vederlaget. Modellen tillater det, unntatt mot vernede dager (regel 16) | Kjørt | Mangler, i `kjerne/spor/frist/kommando.ts:229` |
| K-22 | Punkt 12, første kulepunkt, siste setning | Byggherren frafaller en innsigelse ved å godkjenne kravet i en endringsordre | Endringsordren nevner ikke innsigelsen, og den står i saken. Ingen rad sier om det er riktig | Kjørt | En rad ved FO-44 eller BR-70 |
| K-23 | Punkt 17, andre setning | Byggherren kan mene at totalentreprenøren «burde ha blitt klar over» forholdet før | Ikke nevnt. Det kan skrives i begrunnelsen | Søkt i radene | En rad ved BR-25 |
| K-24 | GP-01 og GP-06 | Et varsel kan ikke trekkes, og en godtakelse kan ikke tas tilbake | Ikke nevnt. Kjernen har ingen kommando for det | Lest i kommandotypene | To rader med «Står» |
| K-25 | EO-U51, GR-U16 og OV-U139 i «Endret innhold» | Ingen rad nevner dem | EO-U51: Byggherren svarer fra løsningen og viser til endringsordren. GR-U16 og OV-U139 dekkes av DO-01. Også EO-U76 punkt 2, GR-U42, HF-U36 punkt 11 og LV-U85 punkt 12 mangler, men de er dekket av DO-01, FO-02 og DO-07–DO-09 | Søkt og lest | Før EO-U51 i FO-02. Før de andre på raden som dekker dem |
| K-26 | `kjerne/kommandoer/standpunkter.ts` | Fila er ikke nevnt | `svaretsVarsel` og `standpunkter` har grenene for `bare_varselet` | Lest | Før fila i VE-06, FR-06 og DO-11 |

**Dekket:** Alle SU- og RS-rader er nevnt. GP-02–GP-05, GP-07, GP-09, GP-10 og GP-23a er ikke nevnt med ID, men dekkes av SU-radene og av FR-16, DO-30, DO-76 og FO-31. Alle V1–V8, M1, M2, M4 og M5, og EO-U77, KA-U94–KA-U96, VS-U147 og VS-U148 har rader. M3, og setningen om sluttoppgjøret i punkt 18, har ingen rad, og ingen regel i løsningen trenger dem. For M4 gjelder FR-54 bare punkt 33.4. Søket der dekker også 34.4.

**Tellingen av rader** stemmer i alle filene.

## 2. «Står»-radene og det som er kjørt

| Nr. | Rad | Påstanden | Funnet | Lest eller kjørt | Rettingen som trengs |
| --- | --- | --- | --- | --- | --- |
| K-32 | VE-57 | Et varsel er ikke sendt en senere dag enn kravet som bygger på det | Holder ikke. Kravet 4. oktober viser til et varsel etter punkt 34.4 fra 28. september. Datoen rettes til 5. oktober og tas imot. Svaret sier så at innsigelsen gjelder varselet «av 5. oktober», etter kravet | Kjørt | Flytt til «Endres» sammen med DO-56 og FR-35 |
| K-33 | BR-59 | Setningen «Byggherren har svart på varselet.» faller, for uten innsigelse kan svaret ikke sendes | Holder ikke etter punkt 16. Har byggherren hatt en innsigelse i et brev og frafalt den, kan de svare igjen uten en (VE-17 og DO-31). Da er det ikke noe å gi opp, og brevet trenger en tekst. I dag avvises svaret med `INGEN_INNSIGELSE` | Kjørt for dagens avvisning | Setningen, eller en annen, må stå for dette tilfellet |
| K-34 | DO-89 | Henvisningen til svaret på forholdet står | Holder ikke, se K-02 | Lest | «Faller» |
| K-35 | DO-56 | Rettes datoen til etter kravet, blir kravet varselet | Holder for punkt 33.4. For 34.4 beholder kravposten henvisningen, og svaret viser en dato etter kravet | Kjørt | Skriv begge virkningene |
| K-36 | Innledningen i kartlegging 4 | «DO-41» | Raden finnes ikke. Det skal være DO-56 | Søkt | Rett ID-en |

**Holdt, kjørt:** FO-41, FO-44, FO-45, FO-48, VE-51 (V6 med 100 / 100), VE-55, VE-56, VE-60, VE-61, VE-62, FR-54 (betegnelsen «varslet», ikke tellingen), DO-77, DO-80, DO-81, DO-82, DO-84, DO-85, BR-62, BR-64, BR-66 og SV-72. For FO-49 og DO-74 er testfilene kjørt (`bestridelsenbrevet` og `sammekorrespondanse`).

**Holdt, lest helt fram:** SV-56, SV-57, SV-60, SV-61, SV-62 (utenom K-06), SV-63, SV-64, SV-67, SV-68 og SV-70.

**Påstandene om det som er kjørt, holdt:**

| Rad | Forløpet på nytt |
| --- | --- |
| VE-13, DO-37 og FR-18 (SU-10) | Delvis godkjent, godtatt og så godkjent helt: sammenfall med en gang i begge sporene. Godtakelsen avvises |
| VE-14 | Et svar med krav om tilbud, godtatt: virkningen er «virksom», og alt er avgjort |
| FO-10 (SU-34) | Kravene står. Endringsordren må ta stilling til 2 krav. Sammenfallet blir virksomt når byggherren svarer uten innsigelsen, **og betinget når totalentreprenøren sender en ny versjon eller byggherren avslår**. Det siste mangler i raden |
| FO-16 | Lovendring og gebyr: bare datoen for et pålegg tas imot |
| FR-10 | 10 dager i svaret på forespørselen, så 14: innsigelsen avvises, også med standpunktet til punkt 33.6.2 fylt ut. Uten forespørselen tas 10 / 14 imot |
| DO-09 og DO-28 | Et nytt svar som tier om 33.4 eller 34.4, avvises, også på et nytt krav |
| DO-56 | Se K-35 |
| SV-12 (også FO-17 og FR-21) | Kjørt gjennom `utstedelse`, som de andre ikke gjorde. Sammenfall om 20 dager uten endringsordre: 20.07.2027. Endringsordre med 20 dager på et ubesvart krav: 30.06.2027. Sammenfall om 20 og endringsordre med 15: 20.07.2027 |

SV-12 og SV-19 kan derfor stryke forbeholdet om at endringsordren er laget for hånd.

## 3. Modellen på 40e0833

### Valgene V20 og V21

- **V20, nytt krav rett etter SU-34:** Kjernen tar det imot, også når forholdet ikke er påberopt på nytt. Godkjenner byggherren hele kravet, er sammenfallet uten virkning. Modellen avviser kravet til byggherren har svart på nytt, eller forholdet er påberopt på nytt. Diagrammet i tabellene sier at kravet kan sendes «når saken er åpen», og det taler for kjernen. OV-U144 punkt 3 krever ny påberopelse etter et godtatt avslag, og det taler for modellen. Kjørt.
- **V21, nytt avslag mens saken er åpen:** Kjernen gjør som modellen. Saken er åpen etter det nye avslaget, også når det har innsigelsen, og avsluttet når totalentreprenøren godtar det. Men i kjernen står de gamle kravene i mellomtiden, og totalentreprenøren kan sende nye. Kjørt.

### Rader som må rettes

| Nr. | Rad | Påstanden | Funnet | Lest eller kjørt | Rettingen som trengs |
| --- | --- | --- | --- | --- | --- |
| K-40 | FO-10, FO-43, SV-52 og SV-72 | «35, rettet for SU-34», «44» og «45» | Regelen er nå 45 a, `Forhold.aapent` | Lest | Vis til 45 a |
| K-41 | FO, spørsmål 3 og «De er ulike» | Modellen åpner trolig ikke saken når byggherren godkjenner med innsigelsen etter et godtatt avslag | Modellen åpner den nå, for bare et helt avslag holder den lukket (`heltAvslag`, `godkjenningen_aapner`). Kjernen gjør det samme | Kjørt i kjernen, lest i modellen | Kjernen og modellen er like. Spørsmålet kan gå ut hvis oppdragsgiver ikke har ment noe annet |
| K-42 | FO, spørsmål 4 | Kravet kan sendes etter SU-34 | Det er selve valget V20 | Lest | Still V20 først. Spørsmål 4 gjelder bare hvis svaret er kjernens |
| K-43 | VE-52, «V19» i kartlegging 2, BR «Modellen er feil», BR-58, SV-62 og FM-58 | V19 er feil, og modellen har beløp for justerte enhetspriser | Rettet: `formenHarIkkeBeloep` gjelder alle leddene | Lest | Skriv at de er like |
| K-44 | VE-26, FM-57 og FM-58 | `Oppgjoer.utenPaaloepte` | Heter `Oppgjoer.begrenset`, med bestemmelsene den er begrenset etter. V6 og V7 sammen (RS-06) kan nå uttrykkes | Lest | Rett navnet |
| K-45 | VE, spørsmål 1 og siste kulepunkt om modellen | Kjernen og modellen slipper begge gjennom «justert slik vi måtte forstå» foran «ingen justering» | Modellen avviser det nå: Er det siste leddet et avslag, må leddet for V7 også være det (`tallKanStemme`). Kjernen tar det imot | Kjørt i kjernen, lest i modellen | Skriv at de er ulike, og at modellen har valgt A. Teksten «intet tall kan være bedre» støtter A |
| K-46 | FO-33 | Modellens regel 34 er den samme | Modellen lar totalentreprenøren godta en godkjenning med innsigelsen etter en ny versjon, for det første leddet er et avslag (`forholdetKanSendes`). Kjernen avviser det med `IKKE_GJELDENDE_SVAR`. Punkt 12 har bare unntak for «byggherrens siste avslag», så kjernen ser ut til å ha rett | Kjørt i kjernen, lest i modellen | Før det under «Kjernen kan ha rett» |
| K-47 | FR-11, FR-31 og «Vernet» i kartlegging 3 | «V14 rettes», og «hele kravet» i V14 er feil | Rettet: vernet gjelder per frist og til datoen er rettet (`Kjerne.sagtFoer`) | Lest | Skriv at modellen har rett |
| K-48 | FR-31, FM-26 og SV-42 | Opplysningen gjelder til datoen er rettet | Modellen har tre ledd til: Et nytt krav med en annen dato, et bytte av varselet og et trekk av kravet er ikke en retting. Bare det korte brevet er det (V14) | Lest | Ta leddene med, og i testene |
| K-49 | FR-32, DO-55, BR-43, SV-39 og FM-28 | Det korte brevet gjelder varslene i kravet som står | Datoen for dagene til en frist kan rettes også når bare et tidligere krav nevnte dem (regel 14). At ett varsel kan byttes med to, er nå i modellen (`bytt`) | Lest | Ta med det tidligere kravet |
| K-50 | FR-40, FR-34, BR-50 og FM-46 | Innsigelsen kan ikke gjøres mot de vernede dagene | Modellen sier nå også at det gjelder svaret bare på varselet, og at en innsigelse uten avgrensning ikke regnes mot svaret på forespørselen. Det siste avgjør hva som senere er frafalt | Lest | Ta med begge leddene |
| K-51 | FR, spørsmål 1 (V11) | Modellen har valgt at forespørselen står, og teksten avgjør det ikke | README sier nå at V11 følger av teksten. VS-U88 («høyst én i saken») støtter det, men punkt 19 («som i en ny sak») gjør det ikke | Lest | Behold spørsmålet, og skriv at README sier noe annet |

### Påstander om modellen som står

- **Trekk etter et godtatt avslag:** Modellen avviser det fortsatt når saken er avsluttet. Kjernen tar det imot (kjørt). Etter SU-34 tar begge det imot.
- **Datoen i påberopelsen:** Modellen lar en ny versjon ha en annen dato.
- **Forholdet «endringsordre»** mangler, og også kravet om tilbud, V8, datoen for utgiftene, frafallet for hvert varsel og skillet mellom «mangler» og «for sent».
- **Rettet dato i en stengt sak:** Modellen avviser alle brev etter endringsordren.
- **Frafallet etter en senere godkjenning** (FO, spørsmål 1) og **sammenfallet etter endringsordren** (spørsmål 5) er ulike som før.
- **`foerstGitt`** står for hele brevet, og datoen prøves ikke mot et frafall.

## Ikke kontrollert

- Modellen er lest, ikke kjørt. Lean er ikke kjørt.
- Skjemaene er ikke åpnet i nettleseren, og basen er ikke spurt. SV-55, SV-59, SV-65, SV-66, SV-69 og SV-71 er ikke prøvd på nytt.
- Disse «Står»-radene som bare er lest, er ikke prøvd: FR-52 og DO-86–DO-88, DO-90, BR-65 (delen som er lest) og BR-67–BR-70. I formatet er bare FM-13 vurdert.
- Radene i «Faller» er sammenlignet mellom filene, men linjetallene og hva som bruker koden, er ikke kontrollert.
- Kolonnen «Tester» og antallet tester er ikke kontrollert.
- Punktene i vedtakene er slått opp der to rader var uenige, ikke for hver rad.
