# Regler som bare finnes i skjemaene

Funnet av Codex og gjengitt med deres ord. Kjernen har dem ikke, så de står utenfor lista. Skrives skjemaene på nytt, må de med eller velges bort. `V/` og `S/` er `src/lib/components/varden/`, og `VT/` er testene for dem. Belegget er det Codex oppgir.

| Codex | Stedet | Regelen | Belegget |
| --- | --- | --- | --- |
| 1, 117 | `V/fristsvar` · `valgFraFristsvaret`, `VT/Fristsvar.test` · linje 646 og 828–991 | Ved nytt svar brukes relevante tidligere vurderinger og siste vurderte dager, mens foreldede spørsmål, begrunnelser og forhåndsvalg for registrert korrespondanse holdes utenfor. | VS-U95, VS-U119, 33.6.2 fjerde ledd |
| 1, 150 | `V/Sporlesing.svelte` · `forsering`, `VT/Fristoversikt.test` · linje 411, 616 og 655 | Valget vises bare for TE ved det aktuelle fristsvaret når TE kan godta det, og ved ukjent dagtall opplyses det at antallet avslåtte dager ikke er oppgitt. | FO-U1, FO-U10, OV-U2 |
| 1, 191 | `V/fristoversikt` · `kravetOgSvaretIFristen`, `fristnavnUtenDager` | Felles vilkår vises én gang etter grunnen til laget, og når bare noen frister mangler tall navngis nettopp disse. | KA-U78, VS-U88 punkt 11–12 |
| 1, 192 | `VT/Fristoversikt.test` · linje 365–411 | Før aksept av et svar uten prinsipalt tall får TE opplyst at enigheten vil mangle dagtall og at den aktuelle fristen ikke forlenges. | GR-U38, VS-U88 punkt 15 |
| 1, 193 | `V/Fristkrav.svelte` · `snarvei`, `brukSnarvei` | Snarveien kopierer dagene fra den seneste utfylte registrerte fristen til senere kontraktsfrister som ikke allerede står i skjemaet, også med vern mot å legge tilbake en trukket rad. | Ingen |
| 1, 194 | `V/Fristkrav.svelte` · `fristeneITidslinja`, `VT/Fristkrav.test` · linje 932 og 956 | Tidslinjen viser fristenes rekkefølge slik den blir ved godkjenning av kravet, og opplyser når ny dato ikke kan beregnes. | KA-U77, MM-U2 |
| 1, 195 | `VT/Forholdssvar.test` · rundt linje 294 og 536 | Et tidligere valg om å være enig må vurderes på nytt hvis endringsordrevirkningen endres i skjemaet, mens et avslag kan beholdes. | Ingen |
| 1, 196 | `VT/Fristkrav.test` · linje 1051 | Brevkontrollen sier fra når en frist i et nytt krav har samme antall dager som BH godkjente i et tidligere svar. | KA-U90 |
| 1, 197 | `VT/Forholdsoversikt.test` · linje 581–585 og 680 | Visningen av trekk bruker det relevante trekket i eget spor eller den senere påberopelsens trekk, og en datokorrigering viser til relevant forholdssvar fremfor et senere svar i et annet spor. | GR-U5, MM-U59 punkt 10–11 |
| 1, 232 | `V/fristsvar` · `godkjenteDager`, `skrivGodkjenteDager`, `VT/Fristsvar.test` · linje 417–519 | Et tomt tallfelt er ubesvart, null er et uttrykkelig svar, og «Noen» uten gyldig tall kan ikke ferdigstilles som en gyldig vurdering. | 33.5, KA-U4 |
| 1, 233 | `VT/Fristsvar.test` · linje 331 og 367 | Et nytt fristsvar starter uten valgte dager, mens «Godkjenn alle dagene» gir én positiv vurdering med det krevde antallet for hver frist. | KA-U74 |
| 1, 234 | `VT/Fristsvar.test` · linje 905–991 | En stående innsigelse kan være utgangspunkt for et nytt svar fra løsningen, men dagene må vurderes på nytt og ved registrering skal ingenting være forhåndsvalgt. | VS-U96 punkt 9, VS-U119 |
| 1, 250 | `V/Fristkrav.svelte` · `foresporselsbrev`, `VT/Fristkrav.test` · linje 791–822 | Tiden siden forespørsel og varsel vises i norske kalenderdager, med sendedato og eventuell separat registreringsdato. | VS-U97, LV-U86 |
| 1, 251 | `VT/Forholdsoversikt.test` · linje 363 og 412, `VT/Fristoversikt.test` · linje 220 | Et eldre svar fremstilles ikke som svar på et nytt ubesvart krav, og ved avslag på forholdet opplyses det om at et kommende kravsvar blir subsidiært. | GR-U32, OV-U33 |
| 1, 252 | `VT/Forholdsoversikt.test` · linje 748–812 | Samme eksterne brev registrert av begge parter vises med felles dato når kalenderdagen er lik, og ellers med hvem som oppga datoen og eventuell ulik sendemåte. | OV-U79, OV-U132 |
| 1, 253 | `V/fristoversikt` · `gjeldendeFrist`, `nyFrist` | Ny dato vises bare for registrert frist med kjent gjeldende dato og et positivt antall dager. | KA-U77, KA-U79, MM-U2 |
| 2, H156 | `S/Vederlagskrav.svelte` → `pnsOver`, `S/vederlagskrav` → `PNS_GRENSE`, `fordelingenPaaPns` | Veiledning om PNS-fordeling utløses når faste beløp pluss anslag for samme PNS-kode er strengt over 300 000 kr. | Del II punkt 184, BF-14 U-3 |
| 2, H157 | `S/Vederlagskrav.svelte` → `godkjentBeloep`, `seBrevet` | Brevkontrollen varsler når ny fast kravsum er lik et positivt beløp BH har godkjent i et av lagene, også subsidiært. | KA-U90, BF-14 U-20 |
| 2, H158 | `S/vederlagskrav` → `manglerIKravet`, `V/format` → `kravpost` | Skjemaet krever et uttrykkelig valg om justering av ordinære enhetspriser selv om kjernens format tillater at feltet mangler. | 34.3.1–2, ingen for selve forskjellen |
| 2, M12 | `src/lib/utils/belop.ts` → `lesKroner`, `grupperKroner`, `visKroner` | Ordinære beløpsfelt godtar sifre, mellomrom og desimalkomma, avviser fortegn og punktum, og formaterer øre uten å avrunde ugyldig tekst. | OV-U58 |
| 2, M13 | `S/vederlagskrav` → `summene`, `iOere`, `fordelingenPaaPns` | Skjemaet summerer aktive faste krav og anslag hver for seg i øre, inkluderer særskilt post i totalsummene og fordeler bare ordinære poster med utfylt PNS på kode. | BF-14 U-3, KA-U72 |
| 2, M84 | `S/vederlagsoversikt` → `kravetOgSvaret`, `varsleneIKravene` | Skjermbildet forklarer manglende beløp og avviste oppgjørsformer med riktig alternativ og de varslene svarene faktisk bygget på. | KA-U72, MM-U50 |
| 3, M18 | `V/endringsordre` · `medSaken`, `tomPost` | Når en KOE legges til, opprettes én post per kravpost og én for fristkravet, med samme oppgjørsform og tomt beløp. | BF-06 U-19, EO-U49 punkt 23 |
| 3, M19 | `V/endringsordre` · `tomPost` | Ved kjent enighet om dager fylles disse inn på forhånd, inklusive 0 dager. | EO-U49 punkt 25, EO-U52 |
| 3, M20 | `V/endringsordre` · `inngaarI`, `avslaatt`, `egenPost`, `utenSaken` | Flytting, avslag og fjerning av en sak rydder tidligere valg og fjerner poster som da ikke lenger har krav. | EO-U49 punkt 23 og 69 |
| 3, M21 | `V/endringsordre` · `tattUt` | Ved eksplisitt uttak av et krav fra en post blir posten stående, og kravet må velges på nytt. | Ingen |
| 3, M22 | `V/endringsordre` · `fristeneI`, `kraveneI` | Skjemaet viser hver frist én gang i rekkefølgen sakene og kravene står i. | Ingen |
| 3, M23 | `V/endringsordre` · `kanInngaaI` | En eksisterende post godtar bare krav fra samme spor og samme type vederlagsjustering som første krav i posten. | EO-U49 punkt 23 |
| 3, M24 | `V/endringsordre` · `postfeil`, `dagene` | Skjemaet krever uttrykkelig valg om justering av enhetspriser, positivt overslag og hele ikke-negative dagstall for alle viste frister. | EO-U43, EO-U49 punkt 21–24 |
| 3, M25 | `V/endringsordre` · `sumFasteBeloep` | Skjemasummen er ukjent når ingen faste beløp finnes eller ett fast beløp mangler, mens en faktisk sum på 0 beholdes. | Ingen |
| 3, M26 | `V/endringsordre` · `kravverdi`, `postverdi` | Skjemaet viser fast beløp, beregningsregel, overslag og dager forskjellig og viser manglende utfylling eksplisitt. | Ingen |
| 3, M27 | `V/Endringsordre.svelte` · `seBrevet`, `V/endringsordre` · `konsekvensene` | Før brevkontroll må BH svare på om det finnes konsekvenser og velge minst én konsekvenstype dersom svaret er ja. | BF-06, ellers ingen |
