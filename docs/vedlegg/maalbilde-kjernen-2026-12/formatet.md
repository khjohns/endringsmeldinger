# Formatet før den første ekte saken (#3498 del D, B-17)

84 rader: 12 faller, 32 endres, 28 mangler og 12 står. Rettet etter [74 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086785413), der byggherren fordeler det krevde og løsningen regner ut leddene, og [V38](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086856496). Før det etter [funnene fra Codex](proeving-av-codex-formatet.md), og før det etter svarene [62–65](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075202591), [66](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075225619), [67 B](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075591437), [68 A](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075676151), [69 og 70](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076098499) og [71 B, 72 B og 73 B](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076666159), [M1–M6](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8076014416) og [prøven av kjernen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075340008). Alt er prøvd mot vedtakene på `main` (`189f72c`), med VS-U157, VS-U158 og OV-U153.

- **Det viktigste funnet:** Kravet sier i dag bare hvilket varsel det bygger på etter 34.3.3 og 34.4, og svaret har ett standpunkt til de andre varslene for hele kravet. Resten regner kjernen ut av rekkefølgen og datoene i journalen (FM-19 til FM-26, FM-46). Et brev som er sendt uten opplysningen, kan ikke få den senere.
- **Avsluttede saker (59 B):** Varselet, forespørselen, standpunktet, kravposten og selve saken kan vise til en annen sak. Alt må være med før den første ekte saken. Se «Den nye saken om det samme forholdet».
- **Brevet lagrer utfallet som data** i godtakelsen og trekket for hver kravpost og frist (FM-77). Se «Utfallet i brevet».
- **Kjernen vokter ingen dager lenger (67 B og 71 B).** Løsningen hindrer aldri innsigelsene etter 33.6.1 og 33.6.2, men viser forespørselen og svaret. `svarte_dager`, `bygger_paa` og `krevd_foer` faller.
- **Fem former bærer resten:** henvisningen, varselhenvisningen med egen ID (FM-20), `foerst_gitt` (FM-10), kravposten, og svaret på en post (FM-49). De er de samme for forholdet, vederlaget og fristen, og for begge parter.
- **Svaret lagrer det byggherren oppgir, og ikke leddene.** Løsningen regner leddene ut av det i [`proeven/ledd.ts`](proeven/ledd.ts). Se «Leddene i svaret».
- **Formatet er skrevet som typer** i [`proeven/formatet.ts`](proeven/formatet.ts). Alle de 96 forløpene og 140 radene i vedtakene er skrevet som data og typesjekket, med 59 forløp til for funnene fra Codex og leddene i svaret. Se «Prøvd som typer».
- **Former som sier to ting samtidig, er typefeil.** Der typen ikke kan se feilen, avviser kontrollen den. Hver regel er prøvd med en feil.
- **Hele krav, hele svar og hele godtakelser står.** `krav.erstatter`, `svar.gjelder`, `aksept.gjelder` og `trekk.gjelder` trenger ingen endring. Bare varslene, innsigelsene og tallene er per kravpost og frist.
- **Basen kontrollerer ikke feltene.** `koe.hendelse.data` må bare være et JSON-objekt. Basen må endres bare når dokumentet får sin egen hendelsestype, og når avsenderen flyttes (FM-07).
- **Ingen lagret sak i repoet må migreres.** Journalene lages på nytt av skript. Handlingene i bevis-sakene og radene i testene må endres for hånd.

Navnene i «Må bli» er forslag. De blir lagrede kontrakter og står samlet i «Navnene». «P» er punktene og «V» radene i tabellen i OV-U150 og VS-U146. Linjenumrene uten sti gjelder `kjerne/format/format.ts`. En *varselhenvisning* og en *henvisning* er formene i FM-20.

## Feltene

| ID | Hendelse og felt i dag (fil og linje) | Utfall | Må bli | Vedtaket | Modellens type | Kan det legges til senere uten migrering? Hva er tapt hvis det mangler i den første ekte saken? | Hvem leser feltet |
| --- | --- | --- | --- | --- | --- | --- | --- |
| **Brevet og dokumentet** | | | | | | | |
| FM-01 | Hendelsestypen `dokument_registrert` er både brevet og dokumentet (:72). De skilles på om det finnes en dato (`kjerne/format/leser.ts:97` `erRegistrert`) | endres | Dokumentet får sin egen art, så leseren gir to typer. Bare brevet har `krav`, `svar` og `utsagn`. Se «Dokumentet som egen art» | P1, OV-U150 | `Hendelse.brev`, `Hendelse.dokument` | Nei. Radene kan ikke endres i basen. Et dokument med et krav kan da nå reglene om en lesergren glemmes | Nesten hele utledningen, gjennom `erRegistrert` og `kjerne/utledning/registreringen.ts` |
| FM-02 | Krav, svar, aksept og varsel i et registrert dokument (`kjerne/format/leser.ts:615` `lesInnholdet`) | faller | Dokumentet sier bare hva det gjelder (FM-03) | P1, KA-U87, OV-U99 endret | 1, `steg` | Ikke aktuelt. Lagres det slik nå, må kjernen lese to former for alltid | `utledning/utled.ts`, `registreringen.ts`, `utfylling.ts` |
| FM-03 | Dokumentet har `spor` og `beskrivelse` (:835–836). Ingen felt sier om det er et varsel, krav, svar, godtakelse eller trekk | mangler | `innhold`: en liste over hva dokumentet sier. Hvert punkt har en egen ID, så et brev kan vise til ett av dem og lista til de andre (M3), parten som sa det, hva det er (varsel, krav, svar, godtakelse, trekk, forespørsel, annet), sporet, bestemmelsen, hva varselet gjelder, og valgfritt hva det svarer på. Et varsel har også `varsel_id`. Et brev som bruker det etter den samme bestemmelsen, viser til den ID-en, også i en annen sak. Punktet beholder ID-en når dokumentet rettes. Bare visningen leser den | P2, P3, P4, P8 | Ikke i modellen | Nei. Uten den skriver løsningen «ikke varslet» når et dokument sier noe annet, eller må tolke fritekst. Uten parten på hvert punkt må et møtereferat legges til to ganger (F10) | Ny: visningen og lista i P4 |
| FM-04 | Datoen i `opplysninger` med `hva: sendt` (:479), med `gjelder` for ett varsel i dokumentet | endres | Én dato på dokumentet. `gjelder` faller, for kravet sier hvilket varsel dokumentet er | P2, P10 | `Brev.dato` | Nei. Da finnes to former | `leser.ts:144` `datoFor`, `utledning/varselsdatoene.ts`, `utledning/dagene.ts` |
| FM-05 | `opplysninger` med `hva: mottatt` (:484) | faller | – | P2 | Ikke i modellen | Ikke aktuelt. Ingen kommando skriver det, og ingen lagret sak har det (kjørt) | `utledning/visning.ts:816`, `src/lib/components/varden/lesing.ts:644` |
| FM-06 | `opplysninger` med `hva: endringsordre` (:489): svaret på forholdet var en endringsordre | faller | Endringsordren på papir legges inn i EO-saken (FM-68) | P7, OV-U2, OV-U99 og EO-U49 punkt 43 endret | 2, `papirordrenErIkkeSvar` | Ikke aktuelt | `spor/forhold/utledning.ts:54` `erRegistrertEndringsordre` |
| FM-07 | `korrespondansetype`, `sendemaate`, `avsender`, `retter`, `ikke_i_saken`, `samme_korrespondanse` (:833–840) | endres | Flyttes til dokumentet. `avsender` flyttes til hvert punkt i `innhold` (FM-03) og står alltid, også for den egne siden. `beskrivelse` er påkrevd (OV-U79), og `sendemaate` finnes bare når korrespondansen er et brev | P2, OV-U79, OV-U130 | Ikke i modellen | Nei for `avsender`. Leseren avviser den i dag for den egne siden (`kjerne/format/leser.ts:829`), så det blir to former. Ja for resten | `utledning/registreringen.ts`, visningen, `koe_drift.brev_etter_tidspunkt` leser `avsender` |
| FM-08 | `ikke_fylt_ut` (:841) | faller | Et dokument har ikke lenger et skjema for kravet eller svaret | P1, P2 | Ikke i modellen | Ikke aktuelt | Bare formatet og kommandoen |
| FM-09 | De frosne brevfeltene: `brevtekst`, `brevtittel`, `brevhode`, `rammetekst`, `blankettramme`, `tittelopplysninger`, `traadtittel`, `brevnummer`, `merking`, `deres_ref`, `dokumentasjon` (:816–832) | endres | Brevhodet får `underskrivere`: rollen, navnet og stillingen, for saksbehandleren og godkjenneren (M2). Et godkjent brev har nøyaktig én av hver. Et annet brev har én eller flere avsendere (LV-U88 punkt 6). Et dokument har alltid en fil i `dokumentasjon`, som i dag (OV-U153). Serveren kontrollerer at den er en PDF. Resten står | GFK-U34 punkt 6, #818, MM-U50, LV-U88, LV-U100, OV-U79 | Ikke i modellen | Nei for underskriverne: Brevhodet er frosset | Brevet, tråden og PDF-en. Basen leser `brevtekst` og `dokumentasjon` |
| FM-10 | Et brev kan ikke si hvor et standpunkt først ble gitt | mangler | `foerst_gitt` på hvert standpunkt som følger av et dokument, et innlegg eller et tidligere brev, også oppgjørsformen, hindringen, merknaden, påberopelsen, kravet om tilbud, det frittstående varselet, det begrensede tallet, og hver del av svaret. Innsigelsen og justeringen i et svar bare på varselet har hver sin. Den har henvisningen (FM-20), varselet innsigelsen da gjaldt når det var et annet (P13), og det dokumentet svarte på (FM-11) | P3, P13, Felles, #3498 del D | 6, `Brev.foerstGitt` | Nei. Det står da bare i brevteksten. Løsningen kan ikke vise når innsigelsen først ble gitt, og det er det striden kan gjelde | Ny: brevteksten og visningen. Ingen regel om utfallet. Også et standpunkt fra en annen sak, med `sak` i henvisningen |
| FM-11 | Et brev som bygger på et dokument, sier ikke hva dokumentet svarte på | mangler | `svarte_paa` i `foerst_gitt` (FM-10): en henvisning, når dokumentet svarte på et eldre krav | P3 | Ikke i modellen | Nei. Brevet svarer på det siste kravet. At den andre svarte på et eldre krav, er da bare tekst | Ny: brevteksten |
| FM-12 | `erklaering` (`fastholder`, `endrer`) i en brevhenvisning i blanketten (:531) | endres | Kilden er en henvisning (FM-20), også et dokument eller et brev i en annen sak. `erklaering` krever ikke at dokumentet har et element, for det har det ikke lenger | P3, BL-19 | Ikke i modellen | Nei. Brevet er frosset, og `avvikIKildene` (`kjerne/format/blanketten.ts:329`) godtar i dag bare et tidligere dokument i den samme saken | `frosset/blankettdeler.ts` |
| FM-13 | Utsagnet `henvisning_til_svar` (:362) | faller | Erstattes av at byggherren sender svaret på forholdet som brev, med `foerst_gitt` (FM-10) | GR-U47, OV-U150 punkt 3 | Ikke i modellen | Ja | `utledning/kontroller.ts:369`, `frosset/brevtekst.ts:445` |
| FM-14 | Utsagnet `innlegg` med `gjelder` (:360) | står | – | P6, P18, MM-U47 | Ikke i modellen | – | Visningen. Basen kjenner igjen innlegget i `koe_sikkerhet.innlegg` |
| FM-15 | Innlegget sier ikke at parten ber om å få dokumentet som brev | mangler | `ber_om_brev` i innlegget, med dokumentet i `gjelder` | P5 | Ikke i modellen | Nei. Et innlegg sendt uten feltet sier det bare i teksten, og lista kan ikke vise når de ba om det | Ny: lista i P4 og P5 |
| FM-73 | Avsenderens egen merking av et dokument, som K201-KOE-017-02, kan ikke lagres (`kjerne/format/leser.ts:908`) | mangler | `merking` på dokumentet når avsenderen legger det til. Oppgir avsenderen den senere på noe motparten la til, trengs et eget utsagn, for bare den som la dokumentet til, kan rette det (P2) | LV-U45, EO-U49 punkt 51 | Ikke i modellen | Ja. LV-U45 lar avsenderen oppgi den senere. Men nummeret på løsningens neste brev kan da bli det samme | Ny: `brevnummer`, brevteksten |
| FM-84 | Det samme dokumentet i to saker er to dokumenter uten en forbindelse | mangler | `samme_som` på dokumentet: dokumentet i den andre saken. Punktene og `varsel_id` er de samme. Er det ikke sagt, er det to varsler, og løsningen gjetter ikke | P2, P8, P10 | Ikke i modellen | Nei. Et brev kan ikke få en annen varsel-ID senere | Ny: serveren og visningen |
| **Varslene** | | | | | | | |
| FM-16 | Saken kan ha ett `varsel` for hver bestemmelse, utenom 34.3.3 og 34.4 (`kjerne/utledning/kontroller.ts:422` `kontrollerVarslene`, SK-12) | endres | Flere varsler etter alle bestemmelsene. Skjemaet (:309) kan stå, kontrollen faller | P8, V6, OV-U89 punkt 4, 9 og 10 endret | 12, `Varsel` | Ja, bare kontrollen er i veien. Kjørt: to varsler etter 33.4 gjør i dag saken ikke forstått | `utledning/varslene.ts` `varseletFoerBrevet` |
| FM-17 | `varsel.arbeid` for 34.3.3 og 34.4 (:314) | endres | `gjelder`: grunnen etter 34.3.3 og arbeidet etter 34.4. Påkrevd fra løsningen, som i dag | P8, V7, V8, #3413 | `Varsel.gjelder` | Navnet må endres før første sak. Innholdet er der | `frosset/brevtekst.ts:325`, skjemaene |
| FM-18 | `varsel` etter 34.1.3 har ikke noe `gjelder`. `arbeid` avvises (:317) (kjørt) | mangler | `utgifter`: `produktivitet` eller `rigg_og_drift`, som på kravposten (FM-23 og FM-37), og `gjelder` med hvilke utgifter det er, som tekst (M1). Løsningen kan ikke tolke teksten, og skjemaet kan ellers ikke foreslå riktig varsel. At byggherrens konkurransegrunnlag bare krever varselet for det siste, avgjøres når kravet sendes, ikke i formatet | P8, V6, OV-U135 endret | `Varsel.gjelder` | Nei. To varsler etter 34.1.3 kan ikke skilles, og byggherren kan ikke vise at varselet gjaldt andre utgifter | Ny: skjemaet og brevteksten |
| FM-19 | `Kravpost.varsel` har plass til ett varsel, bare etter 34.3.3 eller 34.4 (`kjerne/spor/vederlag/format.ts:147`) | endres | `varsler` på kravet er alle varslene det bygger på (FM-20). `varsler` på hver kravpost er ID-ene til dem kravposten bygger på, etter alle bestemmelsene | P9, P15, #3413 | 13 og 13 a, `Kravpost.varsler` | Nei. Hvilke varsler totalentreprenøren bygde på, må da gjettes av datoene. Kjernen gjør det i dag | `spor/vederlag/utledning.ts` `kravpostvarslene`, `varseletPostenViserTil` |
| FM-20 | En henvisning til et varsel er `kravet` eller ID-en til et varsel i saken (`kjerne/typer.ts:152`). Datoen slås opp i dokumentet | endres | *Varselhenvisningen*, den eneste formen: en egen ID, bestemmelsen, henvisningen og hva varselet gjelder. *Henvisningen* er hendelsen, eventuelt elementet i den og saken, og datoen frosset. Saken, hendelsen og elementet kontrolleres samlet. Er kravet selv varselet, viser den til det samme brevet. Står varselet i et dokument, er ID-en `varsel_id` der (FM-03). ID-en følger varselet i alle versjoner og i andre saker, også når datoen rettes. Den samme e-posten etter to bestemmelser er to varsler (P8) | P8, P10, P11, VS-U105 | `Varsel`, `Sted`. Modellen henter datoen fra dokumentet | Nei. En feil dato i dokumentet kan rettes uten at det endrer datoen kravet viser til (P2). Uten ID-en må løsningen tolke tekst for å skille stein fra vinterarbeid i det samme brevet (F24 c, F25) | Ny: datokontrollen (P17), `dagene.ts` |
| FM-21 | Kravposten kan ikke vise til et varsel fra en annen sak. Kjørt: saken blir ikke forstått | mangler | Ikke en egen form: `sak` i henvisningen (FM-20), med ID-en og det brevet kalles der, frosset. Gjelder også en forespørsel (FM-76) og et standpunkt (FM-10) derfra. Serveren kontrollerer at saken er i prosjektet. At påberopelsen der er trukket, slås opp når kravet vises, for trekket kan komme senere. `koe.sakrelasjon` trengs ikke | P10, P20, OV-U151 (59 B), GR-U40 endret, EO-U49 endret | `Sted.annenSak` | Nei. Et trekk eller et godtatt avslag avslutter saken. Uten formen, skjemaet og kontrollen på serveren går varslene tapt | Ny: serveren, brevteksten og visningen av at påberopelsen der er trukket |
| FM-22 | En frist i fristkravet har ingen varsler (`kjerne/spor/frist/format.ts:100`) | mangler | Som FM-19: ID-ene til varslene etter 33.4, 33.6.1 og eventuelt 33.6.2 på hver frist. Hver frist trenger et varsel etter både 33.4 og 33.6.1, også når kravet svarer på en forespørsel, for byggherren kan nå gjøre begge innsigelsene. Totalentreprenøren fordeler ikke dagene (68 A) | P9, V2–V4, VS-U154, VS-U155 | 13, `Kravpost.varsler` | Nei. Kjernen velger i dag det første varselet for hele sporet (`varseletFoerBrevet`) | Ny: `utledning/innsigelser.ts` `varsleneSvaretGjelder` |
| FM-23 | Den særskilte posten har ikke varselhenvisninger, og kan ikke ha justerte enhetspriser (`kjerne/spor/vederlag/format.ts:82`) | endres | Ikke en egen post: en kravpost med `saerskilt: produktivitet`. Den får da varsler, justerte enhetspriser, oppgjørsform og trekk som de andre. `trekker_saerskilt` faller. En sak kan ha flere slike kravposter for nedsatt produktivitet, hver med sin oppgjørsform og varselet den bygger på (61 A). De kan bygge på det samme varselet. Rigg og drift er fortsatt én | P9, V6, OV-U152, RS-06, RS-08, RS-36, RS-37 | 13, `Kravpost.saerskilt` | Nei. To former for de samme utgiftene, og standpunktene viser i dag til posten på to måter | `spor/vederlag/kommando.ts` |
| FM-24 | Påberopelsen sier ikke hvilket varsel etter 32.2 den bygger på (`kjerne/spor/forhold/format.ts:103`) | mangler | `varsler` på påberopelsen, som på kravet. Er den selv varselet, står den der med sitt eget brev. Innsigelsen har da alltid en ID å vise til, også når totalentreprenøren viser til begge (P9) | P9, V1 | `Paaberopelse.varsler` | Nei. Uten den kan ikke påberopelsen i den første saken si at e-posten var varselet (N24) | `utledning/varslene.ts` |
| FM-25 | Hvilke varsler kravet bygger på, regnes ut: det som ble sendt først (`kjerne/utledning/varslene.ts:85` `varseletFoerSvaret`) | faller | Feltene over sier det. Skjemaet kan foreslå | P9, CLAUDE.md om det kjernen leser (DM-06) | 13, `maaVelge` | Ikke aktuelt | Svaret, brevteksten og kontrollene |
| FM-26 | Totalentreprenøren kan ikke si at dagene for en frist ble krevd i en e-post eller et tidligere krav, uten å legge til et krav med virkning | mangler | Varselhenvisningen etter 33.6.1 på fristen, med e-posten eller det tidligere kravet i henvisningen (N55, N56). Kravet kan vise til ett eller flere slike varsler. Ingen regel leser hva dagene bygde på | V3, VS-U154 | `Kravpost.varsler` | Nei. Totalentreprenøren kan da ikke si når dagene først ble krevd | Ny: innsigelsen etter 33.6.1 og brevteksten |
| FM-27 | `krav.gjelder` er forespørselen etter 33.6.2 sendt fra løsningen (`kjerne/spor/frist/format.ts:136`) | endres | Faller som eget felt. Varselet etter 33.6.2 har `svarer_paa`: én eller flere henvisninger, til brev og dokumenter (C3), og `svarte`: `dager` eller `begrunnelse`. Hver forespørsel har ett svar. Totalentreprenøren kan oppgi når de mottok forespørselen, i `mottatt`. Er kravet ikke svaret på den, står det i `mottatte_forespoersler` på fristkravet, høyst én gang for hver forespørsel (N64). Det gjelder også når kravet viser til en tidligere begrunnelse uten datoen (CF-26). Oppgir de en ny dato i et senere brev, vises den siste. **Det første brevet der totalentreprenøren krever dager på varselet, er svaret på forespørselen, uansett hvilken sak det står i** (VS-U151). Løsningen setter det inn, og et senere krav kan ikke ta plassen (N53, CF-22, CF-24). Oppgir de den ikke, viser løsningen når forespørselen ble sendt, og sier at det er sendedatoen ([arbeidsvalg](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8077280382)). Løsningen viser også datoen for et dokument, og at forespørselen står i et dokument (70 A). Innsigelsen etter V4 krever at byggherren ba om dagene i et brev | «V4 og V3», VS-U154, VS-U156, VS-U157, LV-U86 | Ikke i modellen | Nei, for den er en del av varselhenvisningen | `spor/frist/utledning.ts:108–123` |
| FM-28 | Et varsel kan ikke byttes, og datoen kan ikke rettes | mangler | To utsagn i et kort brev. `bytte_av_varsel`: kravpostene, fristene eller påberopelsen, ID-en til varselet før, og én eller flere andre varsler etter. `retting_av_varseldato`: varselets ID, datoen før og datoen etter. Rettingen gjelder varselet i hele saken, og bare den (M5). Brevene som er sendt, beholder datoen. Den kan rettes også når bare et tidligere krav nevnte varselet | P11, MM-U65 og OV-U135 endret | 14, `Handling.viserTil`, `bytt`. Ett varsel kan byttes med to | Nei. To nye utsagn kan legges til uten å ødelegge eldre brev, men et nytt krav kan ikke gjøre den samme jobben: Da kan totalentreprenøren ikke lenger godta svaret som foreligger (P12). Datoen i en sak som er avsluttet eller stengt, kan ikke rettes i det hele tatt | Ny: hvilke innsigelser neste svar kan ha |
| FM-29 | Utsagnet `retting` av datoen for et registrert varsel eller krav (:389) | faller | Erstattes av FM-28 for varselet, og av `retter` for dokumentet. Et registrert krav har ingen virkning å rette | P2, P11, MM-U59 punkt 13 og 18 endret | 14 | Ikke aktuelt | `utledning/rettingen.ts`, `kommandoer/rettingen.ts` |
| FM-30 | Utsagnet `korrigering` av datoen for pålegget eller forholdet (:342) | står | Gir nøyaktig én av de to datoene. Avvises når påberopelsen er trukket (MM-U68), men ikke etter et godtatt avslag | P17, MM-U59 | Ikke i modellen | – | `utledning/dagene.ts`, visningen |
| FM-31 | Utsagnet `kunnskapsdato` viser til saken sitt ene varsel etter 34.1.3 eller til kravet (:356) | endres | Feltet er ID-en til varselet etter 34.1.3, også når det er et dokument eller i en annen sak | P17, M1 | Ikke i modellen | Nei. Med to varsler treffer dagens form ikke, og da blir det to former | `spor/vederlag/utledning.ts:593` `kontrollerKunnskapsdatoene` |
| FM-32 | `klar_over_utgiftene` på varselet (:313) og på den særskilte posten, bare i den første versjonen med posten (`kjerne/spor/vederlag/format.ts:88`) | endres | Hører til varselhenvisningen etter 34.1.3, også når kravet selv er varselet | P17, M1, VS-U86 punkt 12 | Ikke i modellen | Nei for et krav med to typer utgifter: Datoen sier ikke hvilke av dem den gjelder | `spor/vederlag/utledning.ts` `opplysningerOmKunnskapsdatoen` |
| FM-76 | Forespørselen etter 33.6.2 står bare i saken den ble sendt i | mangler | `forespoersel_om_dagene` på varselet etter 33.4 fra en annen sak, også en åpen eller stengt: forespørselen med datoen den ble sendt, når totalentreprenøren oppgir at de mottok den og i hvilket brev, og svaret når det finnes, med henvisningen, om det var dager eller en begrunnelse, og `dager` for hver frist som bygger på varselet. Serveren henter det fra alle sakene når kravet sendes, for svaret kan stå i en annen sak enn forespørselen. Parten skriver det ikke | V4, P20, VS-U151, VS-U154. SU-50 og SU-50a, M5 | 28 og 29 | Nei for brevet: Det sier når byggherren spurte, og når og med hvor mange dager totalentreprenøren svarte. Reglene kan slå det opp | Ny: visningen og brevteksten. **Ingen regel** |
| **Kravet** | | | | | | | |
| FM-33 | `krav.id`, `spor`, `erstatter` (:126) | står | Hele kravet i sporet. Et nytt krav erstatter det forrige. `erstatter` mangler bare på den første påberopelsen i saken, for et trekk avslutter den (P20) | P12, KA-U88 | 8, `Spor.krav` | – | `utledning/kontroller.ts:80`, `utled.ts` |
| FM-34 | Påberopelsen: kategorien, `endringsordre`, `paalegg_mottatt`, `klar_over_forholdet` (`kjerne/spor/forhold/format.ts:103`) | endres | `paalegg_mottatt` eller `klar_over_forholdet`, nøyaktig én, i alle kategorier unntatt endringsordre, som ikke har noen. Force majeure får en egen form uten underkategori når den bygges (#367). Den kan komme senere, når den avvises til da. I dag låser hovedkategorien `endring` valget til pålegget (`kjerne/spor/forhold/format.ts:40`) | P17, GR-U11, VS-U26 | `Paaberopelse.grunn`, `dato` | Nei. Ved en ny forskrift må datoen totalentreprenøren ble klar over forholdet, i dag stå som datoen for et pålegg (F78, kjørt) | `regler/forhold.ts`, `regler/vederlag.ts` |
| FM-35 | Kravposten: `id`, `betegnelse`, `beskrivelse`, `oppgjoersform`, `beloep`, `justert`, `anslag`, `kostnadsoverslag`, `pns`, `bestrider` (`kjerne/spor/vederlag/format.ts:136`) | står | `beloep` er fortsatt over 0 kr. `bestrider` kan også stå på en frist (FM-79). `pns` kan også stå på posten for rigg og drift, og på posten i endringsordren, der byggherren kan sette en annen. Ingen regel leser den (CF-29) | KA-U94, OV-U115 punkt 19–22, EO-U75 | 7, `Kravpost` | – | `krevdIVederlaget`, `regler/vederlag.ts`. Ingen regel leser anslaget og `pns` |
| FM-36 | Kravposten har ikke feltet for enhetsprisen | mangler | Én eller flere enhetspriser som tekst, for eksempel «Graving, 1 000 kr per tonn». Påkrevd når enhetsprisene er justert, ellers valgfri i den samme formen | VS-U136, #3413 | Ikke i modellen | Nei. Prisen står da bare i beskrivelsen, og det alternativet forkastet oppdragsgiver i VS-U136 | Ny: brevet. Ingen regel |
| FM-37 | Rigg og drift er ikke i formatet (`kjerne/spor/vederlag/format.ts:192`). Leseren avviser svaret på den (:612 samme fil) | mangler | En kravpost med `saerskilt: rigg_og_drift` og bare et beløp. Den har ingen oppgjørsform, for den er ikke et tilbud (OV-U115 punkt 4). Høyst én i kravet. Det samme på posten og avslaget i endringsordren (FM-67). Regnestykket i OV-U89 punkt 23 kan komme senere, men brev sendt før det, får det aldri | V6, OV-U89 punkt 6 og 17, #1724 | `Kravpost.saerskilt` | Nei. Kreves utgiftene som en vanlig kravpost, kan de ikke skilles ut igjen, heller ikke i endringsordren (EO-U49 punkt 23) | `spor/vederlag/format.ts:401` `krevdRigg`, `rammerPosten` |
| FM-38 | Fristen i kravet: `id`, `frist_id`, `nummer`, `navn`, `dager` (`kjerne/spor/frist/format.ts:100`) | står | ID-en er den samme i alle versjoner (`kjerne/spor/frist/kommando.ts:510` `fristeneSomLagres`), så FM-26 kan bygge på den | KA-U74, KA-U79 | 7, `Navn` | – | `spor/frist/*`, `server/forlengelser.ts` |
| FM-39 | `trekker` og `trekker_saerskilt` (`kjerne/spor/vederlag/format.ts:207`, `kjerne/spor/frist/format.ts:130`) | står | En ny versjon har med eller trekker hver post | Svar 36 B, OV-U115 punkt 21, VS-U88 punkt 14, M2 | 9, `Handling.krever` | – | `spor/poster/utledning.ts:119` `utelattUtenTrekk` |
| FM-40 | Utsagnet `trekk` med `gjelder` kravversjonen (:323) | står | Trekkes påberopelsen, er saken avsluttet (P20). Virkningen regnes av trekket. `utfall` er bare til teksten (FM-77) | OV-U144 punkt 2 og 3, P19 | 11 og 35, `fallerBort` | – | `utledning/bortfallet.ts` |
| FM-41 | Utsagnene `foresporsel` og `foresporselssvar` (:330) | endres | `foresporsel` har varselet etter 33.4 den gjelder, som en hel varselhenvisning, for varselet kan stå bare i et dokument (N10). `foresporselssvar` faller: Begrunnelsen for at dagene ikke kan beregnes, er et varsel etter 33.6.2 (V4), og kravet viser til det med ID (N33, N38). En forespørsel uten et varsel avvises (A-6) | V4, VS-U88 punkt 3 og 7, svar 58 (25.12) | 29, `Forespoersel` | Nei. Uten varselet vet ingen hva forespørselen gjaldt når saken får to grunner. Byggherren kan sende én for hvert varsel | `spor/frist/utledning.ts` |
| FM-74 | Påberopelsen i en ny sak sier ikke hvilken sak den tar opp igjen | mangler | `tar_opp` på påberopelsen: en henvisning til trekket eller godtakelsen i den gamle saken, med datoen, og `ved`: `trekk` eller `godtatt_avslag`. I den gamle saken skrives en henvisningsrad med den nye arten `tatt_opp_i_ny_sak` | P20, OV-U151, GR-U40. SU-49 | Ikke i modellen | Nei. Byggherren ser ikke at avslaget alt er godtatt, og den gamle saken viser ikke videre | Ny: brevteksten, visningen og serveren. Ingen regel om utfallet |
| FM-75 | Kravposten og fristen i en ny sak sier ikke hvilken de var i den gamle | mangler | `tar_opp` på kravposten og fristen: en henvisning til den gamle saken med ID-en til posten. Posten får en ny ID og betegnelse. Valgfritt, for en kravpost kan være ny | P20, OV-U151. M2 gjelder bare i den samme saken | Ikke i modellen | Nei for et brev som er sendt. Det er bare historikken, også for fristen, for ingen regel verner dagene lenger (67 B) | Ny: visningen |
| FM-83 | En ny sak om et annet forhold sier ikke hvilken sak den kom fra | mangler | `fra_sak` på påberopelsen: påberopelsen i den andre saken. Den utelukker `tar_opp`, for den andre saken er ikke avsluttet av dette | GR-U40 punkt 9 | Ikke i modellen | Nei for et brev som er sendt | Ny: visningen av begge sakene |
| FM-79 | Totalentreprenøren kan ikke si at en post i endringsordren ikke lenger er bestridt, og en frist kan ikke si hvilken post den bestrider | mangler | `bestrider_ikke_lenger` på kravet: ID-ene til postene eller avslagene. `bestrider` er en liste, også på fristen (M6). Har flere bestridte poster dager for den samme fristen, gjelder kravet dem samlet ([arbeidsvalg](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074924320)) | EO-U76 punkt 1 a, EO-U75, RS-41, #3325. Ikke vedtakene om varslene | Ikke i modellen | Nei. Et krav sendt uten feltet sier det bare i begrunnelsen, og posten står som bestridt. For fristen er i tillegg én verdi nå og en liste senere to former | `utledning/bestridelsen.ts`, `oppgjoeret.ts`, `telling.ts` |
| **Svaret** | | | | | | | |
| FM-42 | `svar.gjelder`, `erstatter`, `paaberopelse`, `akseptfrist` (:203–207) | står | Svaret gjelder hele kravet som står | P12, KA-U88 | 19, `Spor.svar` | – | `utledning/kontroller.ts:99`, `utled.ts` |
| FM-43 | Svar bare på varselet: `svar.gjelder` er varselet, eller `bare_varselet` med kravversjonen (:209) | endres | Utsagnet `svar_paa_varsel`, ett for hvert varsel: ID-en til varselet, eller forespørselen etter 33.6.2 når bare begrunnelsen er kommet, hva byggherren mener om det (for sent, mangler, ikke et svar, eller ingenting når innsigelsen frafalles), og etter 34.3.3 `justering`: om enhetsprisene skal justeres. `bare_varselet` faller: Bygger et krav som står, på varselet, svarer byggherren i svaret på kravet | P16, V7, VS-U88 punkt 8, OV-U115 punkt 14 endret | 16, `Innhold.bh.omVarsler` | Nei, for den gamle formen slettes med FM-72. Ingen lagret sak i de faste journalene har `bare_varselet` (kjørt) | `utledning/kontroller.ts:145`, `svarkjeden` |
| FM-44 | `rettidighet.i_tide` (:143). «Kom i tide», «frafalt» og «gjelder ikke kravposten» lagres likt | endres | Innsigelsen på hver kravpost eller frist har varselets ID og hva byggherren mener: for sent, eller mangler. Står varselet ikke der, er det ingen innsigelse, og da sier heller ikke brevet noe (P16). Kommandoen krever et svar for hvert varsel før brevet sendes (P12) | P12, P14, #3432 | 21, `Innsigelse.forSent`. Fravær betyr ingen innsigelse | Nei. Brevet sier det ene, og det lagrede svaret noe annet | `utledning/innsigelser.ts:183` `erGittOpp`, `erStandpunktTilVarsel` |
| FM-45 | Byggherren kan ikke si at varselet mangler | mangler | `mangler` som egen verdi. Grunnen skrives i begrunnelsen, for P14 har bare eksempler. Det gjør formfeilen også | P14, KA-U4 endret | 21. Modellen skiller dem ikke, og ingen regel trenger det | Nei. «For sent» og «mangler» krever ulike svar fra totalentreprenøren, og svaret sier da feil ting | Ny: brevteksten |
| FM-46 | Innsigelsen etter 33.4, 33.6.2, 34.1.2 og 34.1.3 har ett standpunkt for hele kravet (`kjerne/spor/vederlag/format.ts:683`, `kjerne/spor/frist/format.ts:348`) | endres | Innsigelsen står i svaret på kravposten eller fristen (FM-49). Byggherren kan la den gjelde bare noen av dem | P15, RS-19, RS-26, LV-U78 og LV-U85 endret, svar 8 A | 25 c, `Svar` | Nei. Uten den må byggherren avslå alle postene, eller ingen. Kjørt: en slik innsigelse for én kravpost gjør i dag saken ikke forstått | `rammerPosten`, `dagerILaget`, `frosset/byggeklosser.ts` |
| FM-47 | En innsigelse kan ikke gjelde noen av varslene kravposten bygger på | mangler | `deler` i svaret på posten. En del har `varsler`, `krevd`, `godkjenner`, og `begrenset` når innsigelsen etter 33.6.1 eller 34.1.3 gjelder den. `varsler` er dem byggherren mener delen bygger på, også et de har spurt om og kravet ikke viser til. En innsigelse gjelder delene som har varselet. **Deler kreves** når en innsigelse ikke gjelder alle varslene posten har etter bestemmelsen, eller gjelder et varsel kravet ikke viser til. Ellers er de frivillige. Bestrider kravet en endringsordre, er bare det som kommer i tillegg, fordelt, og `staar_fra_foer` er resten. Se «Leddene i svaret» | 74 A, P15, VS-U155, 71 B, RS-17, RS-19a, RS-33, RS-43 | 21 a, `bare`. Modellen har bare summen | Nei. Hva byggherren mente om de krevde dagene, er da bare i begrunnelsen | Ny: utregningen av leddene og brevteksten |
| FM-48 | Svaret sier ikke at en innsigelse er frafalt | faller | Trengs ikke når varselet har en egen ID: En innsigelse mot det samme varselet for den samme kravposten i det forrige svaret, som ikke står i det nye, er frafalt. Et svar bare på varselet deles først på hver post som bygger på det. Regnet for 17 svar i forløpene, 0 feil (kjørt). Brevteksten er frosset og sier det | P12, P13, LV-U118 endret, #3432 | `Kjerne.innsagt`. Regnes av at den mangler | Ikke aktuelt | Ny: P13 (bare det som er gitt etter frafallet) og P16 |
| FM-49 | Standpunktet `beloep` har ett tall uten begrensningen (`kjerne/spor/vederlag/format.ts:227`), `rettidighet.begrenset_beloep` ett til (:145), og 0 etter 34.1.2 finnes bare i utregningen | endres | Svaret på hver kravpost har `innsigelser`, og enten `godkjenner` og eventuelt `begrenset` for hele posten, eller `deler` (FM-47). `godkjenner` er et beløp eller en oppgjørsform (FM-56). **Leddene lagres ikke.** Utfallsdelen regner dem ut i rekkefølgen V5, V6, den andre oppgjørsformen og V7, og med avslaget på justeringen V5, den andre oppgjørsformen, avslaget, V6 og V7. Til slutt kommer det som gjelder når ingen fører fram | 74 A, P15, RS-03 til RS-10, svar 45 A | 20 og 20 a, `Tilfeller` | Nei. Uten kravposten på hver innsigelse (FM-46) kan ikke tallene regnes ut etterpå | `beloepILaget`, `spor/vederlag/frysing.ts` |
| FM-50 | Dagene står bare i utregningen, ikke i standpunktet `dager` (`kjerne/spor/frist/format.ts:170`). `spesifisering` gjelder hele kravet, med `maatte_forstaa` per frist (:157 samme fil) | endres | Samme form for hver frist, med dager. Leddene regnes ut i rekkefølgen V2, V4, at fremdriften ikke ble hindret, og V3 | 74 A, P15, RS-05, RS-09, RS-26 til RS-29, #3432 | 20, `Tilfeller` | Nei. Hvilken frist og hvilke deler tallet gjelder, er tapt | `dagerILaget`, `utledning/visning.ts` |
| FM-51 | Hver rad i utregningen har like mange lag (`kjerne/spor/poster/format.ts:32` `kontrollerRadene`). Fristen har plass til fem lag. Det meste i en lagret sak er fire (kjørt) | endres | Lagene faller. Antall ledd følger av innsigelsene mot kravposten | RS-08, RS-26, RS-29 | `Tilfeller` per kravpost | Nei. Kjørt: En frist med tre lag og en med ett gjør i dag saken ikke forstått | `spor/vederlag/format.ts:811`, `spor/frist/format.ts:428`, `src/lib/components/varden/svarlagene.ts` |
| FM-52 | `resultat`, `subsidiaert_resultat` og totalene i utregningen (`kjerne/spor/vederlag/format.ts:267`, `kjerne/spor/frist/format.ts:184`) | faller | Regnes av tallene og `blir_null`. Beholdes de, må en sak der de ikke stemmer, ikke forstås | #3432 punkt 3, CLAUDE.md om oppsummeringer, KA-U88 | `stemmer` | Ikke aktuelt. Beholdes de, er de et ekstra hjem for det samme | `spor/vederlag/frysing.ts:394`, `spor/frist/frysing.ts:82`, `spor/frist/format.ts:281` `dagsvarene` |
| FM-53 | `blir_null` på `beloep` og `dager` | står | Skiller at posten skal bli 0, fra et avslag. Kan bare stå sammen med 0 | EO-U73 ledd 2 | Ikke i modellen | – | `vederlagskravetErAvslaatt` |
| FM-54 | Standpunktet `hindring` (`kjerne/spor/frist/format.ts:150`) | endres | `ikke_hindret` på hver frist. Det gir 0 dager for alle delene. At byggherren mener det samme for alle fristene, kontrolleres når brevet sendes | P15, VS-U88 punkt 16 og 17, RS-27 | 22, `ikkeHindret` | – | `spor/frist/frysing.ts` |
| FM-55 | Standpunktet `ikke_svar` (`kjerne/spor/frist/format.ts:144`) | endres | En merknad på fristen (FM-59), med varselet etter 33.6.2, altså begrunnelsen. Kan stå i hvert svar. I dag krever `kjerne/utledning/kontroller.ts:209` den første kravversjonen | V4 og V3, VS-U95 | Ikke i modellen | Nei, for den gamle arten ville bli en egen form | Visningen og brevteksten |
| FM-56 | Standpunktet `oppgjoersform` med `oensket_oppgjoersform` og `krever_tilbud` (`kjerne/spor/vederlag/format.ts:241`) | endres | `godkjenner` er oppgjørsformen byggherren mener gjelder, eller `oppgjoersform_avslaatt` når de avslår kravets form uten å si en annen. Svarer de også for det tilfellet at kravets form likevel gjelder, står det i `hvis_kravets_oppgjoersform`: enhetspriser, justert eller ikke (RS-31, CF-31). Det er påkrevd når de mener en annen form og har en innsigelse etter 34.3.3, og utelukket når kravet er et tilbud, for da tar ikke svaret stilling til beløpet. `krever_tilbud` finnes bare sammen med en annen form eller et avslag på formen | 74 A, V31, RS-31, OV-U115 punkt 5, 5a, 23 og 24 | 25 e, `annenForm`. Kravet om tilbud er ikke i modellen | Nei. Den er en del av svaret i FM-49 | `utenFastBeloep`, `erInnsigelseIVederlaget` |
| FM-57 | Når oppgjørsformen ikke gjelder de påløpte utgiftene, regnes det av `i_tide: false` uten beløp | mangler | Ikke et felt i svaret. Begrensningen regnes ut av innsigelsen etter 34.1.3, også for regningsarbeid og for enhetspriser uten justering (V33 og V38). I `utfall` i godtakelsen står den som `begrenset_av` (FM-77). Når innsigelsen etter 34.1.2 bare gjelder noen av varslene, og posten ikke har et beløp, står de varslene der (V32) | V6, P15, V32, V33, V38, RS-22, RS-28, OV-U115 punkt 23 | 25 d, `Oppgjoer.begrenset` | Nei for innsigelsen, som er i FM-46. Tilfellet der både V6 og V7 fører fram (RS-06), regnes av den | Ny: brevteksten og sammenfallet |
| FM-58 | Standpunktet `justering` er ja eller nei (`kjerne/spor/vederlag/format.ts:255`) | endres | `justert` på oppgjørsformen. At prisene bare justeres slik byggherren måtte forstå, regnes av innsigelsene etter 34.3.3 (RS-17). Aldri et beløp, og ikke noe felt for beskrivelsen nå (S8) | VS-U148, P15, RS-17, RS-23 | `Oppgjoer.begrenset` | Nei for hvilke varsler det gjelder, som er i FM-46. Feltet for beskrivelsen kan komme senere | `lagIKravposten`, brevteksten |
| FM-82 | Byggherren kan ikke både avslå at enhetsprisene justeres, og gjøre innsigelsen etter 34.3.3 i vedtakenes form | mangler | Ikke et eget felt. `godkjenner`, eller `hvis_kravets_oppgjoersform`, er enhetspriser uten justering, og innsigelsen står i `innsigelser`. Løsningen regner ut leddet `ingen_justering`: etter V5, og foran V6 og V7. Hva som gjelder når ingen fører fram, er da ikke sagt. Godtas svaret, justeres prisene ikke, og kom varselet etter 34.1.3 for sent, gjelder det ikke utgiftene som alt var påløpt (V38, CF-21). Mener byggherren også at en annen oppgjørsform gjelder, står den foran avslaget (V31, CF-31) | VS-U158, V30, V31, V38, RS-45, RS-46 | `ingenJustering`, `ikkeSagt` | Nei. Står bare avslaget eller bare innsigelsen i svaret, er det andre i begrunnelsen | Ny: brevteksten |
| FM-59 | `rettidighet` etter 34.4 (:142) er samme art som innsigelsene | endres | `merknader` på kravposten, ved siden av innsigelsene: varselets ID og for sent eller mangler. En merknad kan da ikke hindre sammenfall. I dag gjør den det (`kjerne/spor/vederlag/frysing.ts:387`) | V8, SU-04, RS-20, OV-U115 punkt 25 endret | 25 a. Ikke i modellen | Nei. Det blir to former for det samme, og «mangler» kan ikke sies | `erInnsigelseIVederlaget`, `spor/vederlag/frysing.ts` |
| FM-60 | Standpunktet `forhold` og `rettidighet` etter 32.2 | endres | Ett svar for hele saken i den samme formen: `innsigelser` etter 32.2, med ett eller flere varsler, og `godkjenner` | P12, V1, svar 31 B | 30, `Standpunkt` | Nei, for FM-44 og FM-49 gjelder også her | `spor/forhold/utledning.ts` |
| **Beslutningsgrunnlaget** | | | | | | | |
| FM-61 | `beslutningsgrunnlag.sammenfall` (:175) | endres | `godkjenner_hele_kravet`, ja eller nei, og alltid med. Er det ja, kan svaret ikke ha en akseptfrist. Sammenfallet er noe annet, for det avhenger av de tidligere godtakelsene, og regnes. Må det nye svaret godtas, sier brevet det (FM-78) | P12, SU-10, SU-17a, MM-U60 punkt 3, HF-U23 | 39, `stemmer`, `Spor.fulltSamsvar` | Nei. Akseptfristen bygger på det | `utledning/utfylling.ts:244`, `aksepten.ts:37`, `regler/akseptfrist.ts:21`, `spor/forhold/frysing.ts:116`, `kommandoer/nyttelast.ts:689`, visningen og Varden |
| FM-78 | Svaret sier ikke at totalentreprenøren må godta det, når de har godtatt et annet svar på det samme kravet | mangler | `maa_godtas_paa_nytt`, bare når `godkjenner_hele_kravet` er ja | P12, [F4](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074012320), SU-10 | 40, `Spor.harGodtatt` | Ja. Det kan regnes av journalen. Men brevteksten er frosset, og bør lages av feltet | Ny: brevteksten. Ingen regel |
| FM-62 | `beslutningsgrunnlag.linje` (:174) | faller | – | #3432 punkt 4 | Ikke i modellen | Ikke aktuelt | Feltet leses bare av tester |
| FM-63 | `beslutningsgrunnlag.innsigelser_lest_med` (:178) | faller | Et svar som ikke har innsigelsen, har frafalt den. Et registrert svar har ingen virkning | P12, MM-U60 punkt 3 og 11 endret, KA-U52 endret | 19, `Spor.etterBh` | Ikke aktuelt. To svar i de faste journalene har feltet | `leser.ts:314`, `kommandoer/handlinger.ts:291`, `frosset/standpunkt.ts` |
| FM-64 | `virkninger`, `upaavirket` og `uten_virkning`: laget hvert standpunkt står i (:165–173) | faller | Lagene faller. Leddene i FM-49 og FM-50 regnes ut for hver post. Et lag for hele svaret passer ikke når postene har ulike innsigelser | P15, OV-U32 | `Tilfeller`, `Innsigelse.plass` | Nei. Må endres sammen med FM-46 | `kontrollerRadene`, brevteksten, `svarlagene.ts`, `lesing.ts` |
| FM-65 | `regelversjon` og `varslingsplikt` (:163, :176) | står | – | B-13, GR-U12, MM-U50 | Ikke i modellen | – | `spor/forhold/tekst.ts:178`, `spor/forhold/frysing.ts:116` |
| **Godtakelsen** | | | | | | | |
| FM-66 | Utsagnet `aksept` med `gjelder` svaret og `regelversjon` (:324) | står | Gjelder hele svaret, med innsigelsene, også etter 32.2. Å godta innsigelsen er ikke et eget utsagn. Godtakelsen av avslaget på forholdet avslutter saken (P20). `utfall` kommer i tillegg (FM-77). `foerst_gitt` (FM-10) når den ble gitt i et dokument | P12, KA-U92, SU-06, SU-34 | 34 og 38, `Handling.godtar`, `godtarAvslaget` | – | `utledning/aksepten.ts`, `godtattavslag.ts` |
| FM-77 | Godtakelsen og trekket sier ikke hva de fører til | mangler | `utfall`: for hver kravpost og frist det som var `krevd`, det som er `godtatt`, som er det første leddet, og alle innsigelsene i svaret på posten, for hele svaret er godtatt. Er svaret i deler, er `godtatt` summen, og delene står i svaret. Ellers har utfallet nøyaktig én av tre andre former: at et krav er trukket, at forholdet er tapt etter 32.2, eller at saken er avsluttet, med kravene som faller bort. `betinget` når forholdet ikke er avklart. Kolonnen «Gitt opp» tas ikke med (se «Utfallet i brevet»). Utfallsdelen regner det før brevet låses | [F1 og F5](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074012320), P12, P20, MM-U50. Arbeidsvalg i bestillingen | Regnes av `Kjerne`. Ikke lagret | Nei for teksten: Den samme godtakelsen kan bety 400 000 kr eller 0 kr når brevet leses alene. Utfallet selv er ikke tapt | Ny: brevteksten, tabellen og kontrollen i CI. **Ingen regel** |
| **Endringsordren** | | | | | | | |
| FM-67 | Utsagnene `endringsordre`, `post` og `avslag` (:396–439) | endres | `saerskilt` får `rigg_og_drift` på posten. Utsagnet `endringsordre` får `paalegger_endring`, påkrevd når ingen av sakene gjelder en endring (EO-U71, #3288), og `gjelder_ogsaa` (FM-81). Fristen er den samme formen som i kravet, med `frist_id`, `nummer` og `navn`, for to frister kan hete det samme. `fradrag` og `overslag` står som i dag: et fradrag uten beløp har ingen kravposter, og bare regningsarbeid har et overslag. `avslag.gjelder` er kravposten, og `saerskilt` faller der, for den særskilte posten er en kravpost (FM-23) `pns` på posten (FM-35). | EO-U49, EO-U77 | 43, `Ordre`. Vederlaget og avslaget er ikke i modellen | Nei for `avslag`. `paalegger_endring` må være med før den første endringsordren: Uten den gir brevet et pålegg byggherren ikke har valgt. Ja for resten | `utledning/endringsordre.ts`, `spor/frist/utledning.ts` |
| FM-68 | Leseren avviser en endringsordre som ikke er et brev fra løsningen (`kjerne/format/leser.ts:797`) | mangler | En egen hendelsestype for endringsordren på papir i EO-saken: datoen den ble sendt, dokumentkoden i brevet, vedlegget, godkjenningen av registreringen (begge påkrevd, EO-U49 punkt 51 og 52), og de samme utsagnene som i en sendt endringsordre. Datoen på raden er dagen den ble godkjent. Den virker, så den er ikke et dokument | P7, EO-U49 punkt 51–58, LV-U45, EO-U77 | 2, `Ordre.paaPapir` | Ja for formen. Men skjemaet må kunne ta den imot før den første ekte saken (#3000) | `utledning/endringsordre.ts`, `server/kommandoer.ts:867` |
| FM-81 | Endringsordren kan ikke si at den også gjelder en sak den ikke stenger | mangler | `gjelder_ogsaa`: sakene den gjelder, men ikke stenger, med det sakene kalles (M4) og hvorfor: `avsluttet`, eller `bestrider` når saken bestrider en post endringsordren ikke sier noe om. Uten virkning på saken | EO-U78, EO-U49 punkt 57, SU-50c, N54 | Ikke i modellen | Nei. Endringsordren kan ikke rettes | Ny: visningen av begge sakene |
| FM-69 | `post.gjengir`: hendelsen med enigheten posten gjengir (:414) | endres | Bare svaret eller godtakelsen i et brev kan være den. Navnet «enighet» i teksten følger «sammenfall» | P1, EO-U77 punkt 2 | Ikke i modellen | Ja. ID-en er entydig | `spor/frist/utledning.ts:302`, `frosset/brevtekst.ts:925` |
| FM-70 | Utsagnet `bestridelse_av_utsagn`, hendelsen `henvisning_fra_sak` og `sak_opprettet` (:442, :847, :853) | endres | `bestridelse_av_utsagn` kan også ha `ubesvart`: kravene en endringsordre på papir ikke svarte på. `utsagn` er da ikke påkrevd (N11 c, C10), men én av de to er det. `staar` beholdes: postene som står bak et avslag. EO-saken må også ta imot innlegg (EO-U49 punkt 58), som `utledning/endringsordre.ts:118` avviser i dag | EO-U54, EO-U49 punkt 6, 35, 58 og 71 | Ikke i modellen | Ja, sammen med FM-68 | `utledning/bestridelsen.ts`, `koe_api.skriv_hendelse` |
| **Partene og versjonen** | | | | | | | |
| FM-80 | Raden har bare avsenderen. Saksbehandleren og tidspunktet for godkjenningen står bare i tabellene for godkjenningen | mangler | `godkjenning` i raden: ID-en til saksbehandleren og godkjenneren, og når svaret ble lagt fram og godkjent (M2). Også på endringsordren på papir. Serveren stempler den, og kommandoen kan ikke ha den. Den kontrollerer at de to er ulike personer. Bekreftelsen av fullmakten hører til godkjenningshistorikken | GFK-U34 punkt 5 og 6 | Ikke i modellen | Nei. Raden kan ikke endres | Ny: brevet og historikken |
| FM-71 | Leseren krever at krav og varsel er fra totalentreprenøren og svar fra byggherren (`kjerne/format/leser.ts:438` `PART_FOR_UTSAGN`, `:618`) (kjørt) | står | Se «Byggherrens egne varsler og krav» | #2714, OV-U127 punkt 3, 34.3.2 | Ikke i modellen (`Innhold.te`, `Innhold.bh`) | Ja. Et nytt format kan åpne for det, og ingenting i de gamle radene er tapt | `leser.ts` |
| FM-72 | Format 1–5 leses, og `REGELVERSJON_VS_U98` skiller eldre svar (:70, `kjerne/utledning/kontroller.ts:48`) | endres | Ett nytt format som er det eneste som leses. Format 1–5 og grenen for eldre svar slettes | B-17, B-10, #3432 punkt 4 | Ikke i modellen | Ikke aktuelt. Etter første ekte sak må hvert format leses for alltid | `leser.ts:1154` `lesJournal`, `utledning/kontroller.ts:252` |

## De fire punktene i del D

| Punktet i #3498 | Radene |
| --- | --- |
| Hvilket dokument et brev svarer på eller holder fast ved, med datoen | FM-03, FM-10, FM-11, FM-12, FM-84 |
| Hvilke varsler hver kravpost og frist bygger på, og grunnen (#3413) | FM-17 til FM-26, FM-36 |
| Hva byggherren sa om varselet for hver kravpost (#3432) | FM-44 til FM-60, FM-82 |
| Byggherrens egne varsler og krav (#2714) | FM-03, FM-07 og FM-71 |

**Skillet er om noe som kunne sies i et sendt brev, går tapt.** At et felt kan legges til senere uten å ødelegge lesingen av gamle brev, er ikke nok. Formen avgjøres nå for alle radene, og alle stegene bygges før den første ekte saken. Dette er det eneste som kan vente til etter den:

| Opplysningen | Kan den vente? | Hvorfor |
| --- | --- | --- |
| **Enhetsprisen** (FM-36) | **Nei** | VS-U136 krever den i hvert krav med justerte enhetspriser. Typen har det |
| **PNS** (FM-35 og FM-67) | **Nei** | OV-U115 punkt 22 lar totalentreprenøren oppgi den for hver kravpost, og byggherren sette en annen i endringsordren. Den står på kravposten i kravet og på posten i endringsordren |
| **Bytte av varsel, og retting av datoen** (FM-28) | **Nei** | Punkt 11 i VS-U146 gir totalentreprenøren det korte brevet. Et nytt krav erstatter det ikke, for da kan svaret de har fått, ikke lenger godtas |
| **At parten ber om å få et dokument som brev** (FM-15), og **at en post ikke lenger bestrides** (FM-79) | **Nei** | Uten feltene står det bare i teksten i brevet, og løsningen kan ikke vise det |
| Regnestykket for rigg og drift (#1724) | Ja | Beløpet, som er kravet uansett (OV-U89 punkt 20), og hva slags post det er, er med fra starten. **Et brev som er sendt før regnestykket bygges, får det aldri** |
| Byggherrens egne krav (#2714) | Ja, når løsningen avviser dem til da | Hvem som har sendt brevet, og hvem som varslet i et dokument, er med fra starten. Byggherrens varsel i et dokument kan da brukes senere |
| Force majeure (#367) | Ja, når løsningen avviser den til da | Den er en egen form uten underkategori. [Oppdragsgiver blir spurt](spoersmaal-til-oppdragsgiver.md) |
| Merkingen, oppgitt senere på et dokument den andre parten la til (FM-73) | Ja | LV-U45 lar avsenderen oppgi den senere. Ingenting i et sendt brev mangler |

De tre siste formene er prøvd som typer i [`proeven/senere.ts`](proeven/senere.ts), unntatt merkingen: Et krav og et svar sendt i dag er fortsatt gyldige etterpå.

**Rekkefølgen** står i [byggestegene](byggestegene.md). Typene for hele formatet avgjøres før steg 1a, også [leddene i svaret](#leddene-i-svaret). Hvert steg bygger lesing og skriving av formene forløpet trenger.

## Prøvd som typer

`node proeven/formatkontroll.ts` leser forløpene og tabellene fra `main` (`189f72c`) og stopper hvis én av dem ikke finnes som data. Typene kontrolleres med `tsc --strict`.

| Hva | Resultat (kjørt 26.12) |
| --- | --- |
| Forløpene i `forloep.md` og `forloep-codex.md` | 86 av 86 og 10 av 10 |
| Radene SU, RS, GP og VF i `tabeller.md` | 140 av 140. Sju RS-rader, SU-39a og GP-31 er utgått og har ingen data |
| Forløp for funnene fra Codex (CF-1 til CF-31), og for leddene i svaret (LD-1 til LD-10) | 44 og 15 forløp, 0 feil |
| Hver henvisning treffer riktig sak, hendelse og element, delene blir til sammen det krevde, og intet tall er bedre enn det neste | 0 feil. Radene og forløpene som ikke kan sendes, avvises |
| Utfallet regnet rett av formatet, mot tabellene, og dagene de kan forsere for (VF) | 99 rader, 0 ulike |
| `utfall` i godtakelsen og trekket, skrevet for hånd, mot det som regnes av kravet og svaret | 86 brev, 0 ulike. Utfallet etter godtakelsen sier det samme, også når byggherren krever et tilbud |
| Tallene i svaret, regnet ut av det byggherren har oppgitt, mot kolonnen «Tallene i svaret» i tabellene og svar 74 A | 63 svar, 0 ulike. 19 er lest direkte av tabellen. RS-46 følger V38, og tabellen rettes i vedtaks-PR-en |
| De samme tallene mot leddene som var skrevet for hånd før 74 A (`926c91e`), kjørt én gang | 236 av 242 svar er like. [De seks andre](#de-seks-svarene-som-ble-endret) er forklart |
| Dagene i fristen og fullmakten, dag for dag, også på papir og for en avsluttet sak (EO-U77, EO-U78) | 19 dager, 0 ulike |
| Hvilke innsigelser som er frafalt, regnet av ID-ene | 17 svar, 0 ulike |
| En feil lagt inn for hver ny regel, i samme kjøring | 85 av 85 fanget |
| En regel slått av i kontrollen av svaret, eller endret i utregningen av leddene, én om gangen | 27 av 27 og 16 av 16 fanget |
| Former som sier to ting, eller mangler noe brevet må si ([`umulig.ts`](proeven/umulig.ts)) | 43 av 43 er typefeil |
| Par som bare skiller seg i én opplysning | 9 av 9 har ulik form |

**Hva det ikke viser:** Dataene er skrevet av de samme øktene som formatet. En annen kan ha lest et forløp annerledes. `godkjenner_hele_kravet` er satt etter det kontrollen regnet, ikke lest av forløpene. De frosne brevfeltene (FM-09), forseringssaken og hvordan skjemaet fyller ut dataene er ikke med. SU-51 til SU-53 er bare uttrykt, ikke regnet. `bestrider_ikke_lenger` har form, men ingen data. Deler av et krav mot et fradrag er ikke prøvd. Når to utsagn i én endringsordre erstatter det samme fradraget, kontrolleres det ikke at de sammen er lov (EO-U72).

## Leddene i svaret

**Byggherren skriver hvert tall én gang, og løsningen regner ut resten** ([74 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086785413)). Et ledd er det byggherren godkjenner når standpunktet i leddet og alle de neste fører fram, og de foran ikke gjør det.

| Det byggherren oppgir | Feltet | Når |
| --- | --- | --- |
| Hvilke varsler eller forespørsler som mangler eller kom for sent | `innsigelser`. For en forespørsel også `om_varsel`, varselet de spurte om, for det kan mangle i kravet | Alltid når de har en innsigelse |
| At fremdriften ikke ble hindret | `ikke_hindret` | Bare fristen. Gjelder alle delene |
| Det de godkjenner når ingen av dem fører fram | `godkjenner` | For hele posten, eller for hver del |
| Det de godkjenner når innsigelsen bare begrenser | `begrenset` | Bare når innsigelsen etter 33.6.1 eller 34.1.3 gjelder posten eller delen |
| Hvordan det krevde er fordelt | `deler`, med `varsler` og `krevd` | Når innsigelsene gjelder ulike deler |

*Eksempel (LD-1):* 11 dager for stein og vinterarbeid. Varselet om vinterarbeid og svaret om stein kom for sent. Byggherren oppgir to deler, 5 og 6 dager, og godkjenner ellers begge. Løsningen regner ut 0, 6 og 11.

**For en del med et tall:** Delen er 0 når et standpunkt som gir tap, gjelder den, og ellers det begrensede tallet når en innsigelse etter 33.6.1 eller 34.1.3 gjelder den. Leddet er summen.

**For en oppgjørsform** er leddet formen som gjelder da, uten det de senere innsigelsene tar bort.

**Kontrollen før sending:**

- Delene blir til sammen det krevde, hver er over 0, og to deler har ikke de samme varslene.
- `begrenset` er ikke høyere enn `godkjenner`, og `godkjenner` ikke høyere enn det som er krevd for delen.
- Hver del har et varsel etter hver bestemmelse posten bygger på. Er det en innsigelse etter 33.6.2, har den nøyaktig ett etter 33.4, for byggherren svarer for hvert varsel (VS-U155).
- Et varsel med en innsigelse står i minst én del. Et varsel i kravet som ikke står i noen del, bærer ingen dager etter byggherrens syn.
- Én del alene godtas bare når den må til, som når kravet viser til et annet varsel (N64).
- **Null har én form:** Godkjenner byggherren ingenting og har ingen innsigelse, er svaret 0 for hele posten. Unntaket er når delene ble avslått hver sin gang (`foerst_gitt`).

**Bestrider kravet en endringsordre,** er bare det som kommer i tillegg, fordelt. *Eksempel (LD-9):* Endringsordren gir 10 dager, og kravet er at det skal bli 15. Er alle de 5 tapt, er svaret et avslag, og de 10 står (EO-U73). Er bare de 3 for stein tapt, er det 11.

**Forenklet fra [forslaget i overleveringen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086843929):** En del har ingen egen ID, for ingenting viser til den, og varslene skiller delene. Svaret på et beløp, på dager og på en oppgjørsform bruker det samme feltet, `godkjenner`.

### De seks svarene som ble endret

| Svaret | Før | Nå | Hvorfor |
| --- | --- | --- | --- |
| N47 | 8 / 9 / 14 | 3 / 9 / 14 | 74 A. I det første leddet fører også innsigelsen etter 33.6.1 fram, så dagene for vinterarbeid er begrenset |
| N50 | 5 / 5 / 11 | 2 / 5 / 11 | Det samme |
| CF-2, CF-21, CF-31-34.1.3 og RS-46 | Avslaget: enhetspriser uten justering | Også uten utgiftene som alt var påløpt | V38. Varselet etter 34.1.3 kom for sent |

## Forespørselen

**Forespørselen etter 33.6.2 gjelder ett varsel etter 33.4** (VS-U149). Ingen regel hindrer innsigelsene etter 33.6.1 og 33.6.2 (67 B og 71 B). Formatet har bare det partene sier, og det løsningen viser.

| Regelen | I formatet |
| --- | --- |
| Et varsel etter 33.4 har en grunn og en egen ID, og en sak kan ha flere | `gjelder` er påkrevd (FM-16, FM-20) |
| Forespørselen viser til varselet, også i et dokument | Hele varselhenvisningen (FM-41) |
| Svaret følger forespørselen | Varselet etter 33.6.2 har `svarer_paa` (FM-27) |
| Det første kravet på dagene er svaret, også i en annen sak (VS-U151) | Brevet har varselet etter 33.6.2 med seg selv i henvisningen. **Løsningen setter det inn.** Har totalentreprenøren svart i et eldre dokument, kan et senere krav vise til det i stedet (CF-27) |
| Bytter totalentreprenøren til varselet byggherren spurte om, krever de dagene på det for første gang | Brevet med byttet er svaret, og etterpå kan byggherren ikke spørre om det varselet (CF-24, CF-25) |
| Innsigelsen etter 33.6.2 sier hvilken forespørsel den gjelder, også når kravet viser til et annet varsel (VS-U157) | `foresporsel` i innsigelsen viser alltid til forespørselen, aldri til svaret. Den kan stå i en annen sak (NY-6, N64, N53). `om_varsel` er varselet de spurte om |
| Løsningen viser når totalentreprenøren mottok forespørselen, eller når den ble sendt | `mottatt`, oppgitt av totalentreprenøren når de svarer eller krever dagene (FM-27). **Valgfritt, og kan tas ut:** [Spørsmål 75](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086787601) er ikke besvart. Ingen regel leser det |
| Den rammer dagene byggherren sier bygger på varselet de spurte om, og byggherren fordeler de krevde dagene (VS-U157, 74 A) | `krevd` i hver del, også når byggherren ikke godkjenner noen dager (FM-47, LD-5, CF-6) |
| Forespørselen følger varselet til hver sak der det brukes (63 A) | `forespoersel_om_dagene` på varselet (FM-76) |
| Løsningen viser når byggherren spurte, og når og med hvor mange dager totalentreprenøren svarte (67 B) | I samme sak leses det av brevene. Fra en annen sak står det i `forespoersel_om_dagene` |
| Byggherren kan ikke be om dagene når de alt er krevd på varselet, heller ikke i en annen sak (VS-U151) | Ikke et felt. **Serveren slår opp kravene i de andre sakene** når forespørselen sendes (N53d). Er de sendt samme dag, avgjør rekkefølgen, ikke datoen: Kom kravet først, avvises forespørselen. Ellers er kravet svaret (CF-23) |
| Et varsel kan ikke være senere enn et krav som bygger på det, heller ikke et krav i en annen sak (P17) | Som over. Et nytt krav kan ikke gi varselet en annen dato |

*Eksempel (N63):* 11 dager for stein og vinterarbeid. Byggherren spurte bare om stein. De fordeler dagene med 6 på stein og 5 på vinterarbeid, og godkjenner ellers begge. Løsningen regner ut 5 dager hvis svaret på forespørselen kom for sent, og ellers 11.

- **`foresporsel` i innsigelsen trengs, og er nå den eneste formen.** [Lista fra modelløkta](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8076353280) regnet med at den kunne falle. Det snudde med 71 B: Et krav som bare viser til et annet varsel, har ikke noe svar å vise til.
- **Oppslagene i andre saker hører til serveren, ikke formatet.** En kopi i brevet ville vært riktig bare da brevet ble sendt.

## Den nye saken om det samme forholdet

Trekker totalentreprenøren påberopelsen, eller godtar de avslaget på forholdet, er saken avsluttet, og forholdet tas opp i en ny sak (59 B, OV-U151 og punkt 20 i VS-U146). **Alt under må være med før den første ekte saken,** for et sendt brev kan ikke få det senere.

| Det som følger med, eller vises | I formatet |
| --- | --- |
| Hvilken sak det gjelder, og om den ble trukket eller avslaget godtatt, med datoen | `tar_opp` på påberopelsen, og en henvisningsrad i den gamle saken (FM-74) |
| Varslene, med datoene de har | `sak` i henvisningen, og den samme ID-en (FM-20, FM-21) |
| Forespørselen etter 33.6.2, med svaret eller datoen den ble mottatt | `forespoersel_om_dagene` på varselet etter 33.4, fra enhver annen sak (FM-76) |
| Et standpunkt som ble gitt i den gamle saken | `foerst_gitt` med `sak` (FM-10) |
| Hvilken kravpost eller frist det var | `tar_opp` på kravposten og fristen (FM-75) |
| Krav og svar | Følger ikke med. De sendes på nytt |

*Eksempel (N49):* Byggherren ba 1.3 om dagene for stein. Totalentreprenøren svarte ikke, trakk påberopelsen 10.3 og krever 14 dager i en ny sak 1.6. Varselet har forespørselen med datoen 1.3, og byggherren kan si at svaret kom for sent: 0 / 14. Svarte de med 14 dager 5.3, viser den nye saken det, og byggherren kan likevel si at dagene kom for sent (67 B).

- **Serveren henter forespørselen, og kjernen leser bare den nye saken.** Er den andre saken åpen, viser brevet det som var sant da det ble sendt.
- **`tatt_opp_i_ny_sak` er en ny rad i `koe.relasjonsart`,** altså en migrasjon. Den følger mekanismen for en sak som inngår i en endringsordre, og skrives i den samme transaksjonen som påberopelsen.

## Utfallet i brevet

Funnene er fra [prøven av brevene](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074012320). **Ingen regel leser `utfall` eller `maa_godtas_paa_nytt`.** Et senere utfall regnes av kravet, svaret og godtakelsen. Teksten og tabellen lages av feltene, og CI sammenligner dem med det utfallsdelen regner.

| Funnet | Det brevet må si | Hvor det står |
| --- | --- | --- |
| F1 | Hva som er godtatt og gitt opp for hver kravpost og frist | `utfall.poster` i godtakelsen: `krevd`, `godtatt` og alle `innsigelser` (FM-77) |
| F2 | Om justeringen av enhetsprisene er godtatt, begrenset eller avslått | `justert` og `begrenset_av` på oppgjørsformen i `godtatt` (FM-57, FM-58) |
| F4 | At totalentreprenøren må godta på nytt | `maa_godtas_paa_nytt` på svaret (FM-78) |
| F5 | At kravene faller bort, og om saken er avsluttet | `utfall.faller_bort` og `utfall.saken` i godtakelsen og trekket (FM-77) |
| F6 | At et avslag på forholdet er gitt før, og ikke nå | Ikke noe nytt felt. Brevet har bare svarene det gir, og `paaberopelse` på svaret (FM-42) |
| F7 | Om svaret har et forbehold | Ikke noe felt. Forbehold er fritekst i begrunnelsen, så setningen bør bare vise til den |
| F8 | Dagene for hver frist i hvert tilfelle | Leddene for hver frist, regnet ut (FM-50, FM-51) |

**«Gitt opp» er ikke med.** Ingen regel trenger det: Modellen, utfallsdelen og kontrollen har det ikke, og i prøven av kjernen leses `gitt_opp` bare av brevteksten. Kravet kan heller ikke alltid regnes som et tall, for regningsarbeid og enhetspriser har ikke noe beløp. Brevet viser «Krevd» og «Godtatt» side om side, med innsigelsene som er godtatt. Det står ikke «Enige om», for løsningen sier ikke at partene er enige («Felles for vedtakene»).

*Eksempel (C7):* Kravet er 320 000 kr for nedsatt produktivitet (34.1.3). Byggherren sier at varselet kom for sent, og godkjenner 140 000 kr hvis det fører fram. Godtakelsen lagrer: krevd 320 000, godtatt 140 000, innsigelsen mot varselet 28.7.

## Byggherrens egne varsler og krav (#2714)

Byggherrens krav etter 34.3.2, med varsel etter 34.3.3, avvises i dag (OV-U127). Prøvd med forløpet BH-1: Varselet, kravet og totalentreprenørens svar går inn i de samme formene, når `paaberopelse` på svaret blir valgfri.

**Må være med nå,** og er det:

- Dokumentet kan si at byggherren varslet, etter hvilken bestemmelse og om hva (FM-03, FM-07). Ellers er et varsel byggherren alt har sendt, bare fritekst.
- Ingen form har parten i navnet. Parten er `aktor_rolle` på raden. Varselhenvisningen, kravposten og svaret er de samme for begge.

**Kan komme senere uten migrering:**

- Leseren åpner for krav og varsel fra byggherren og svar fra totalentreprenøren (`PART_FOR_UTSAGN`). To rekker av krav i det samme sporet skilles på parten og på `erstatter`. Prøvd med krav fra begge om de samme enhetsprisene (CF-19).
- `paaberopelse` på svaret blir valgfri. Alle svarene fra før har den.
- En post i endringsordren med justerte enhetspriser kan vise til byggherrens varsel. Varselet kan stå i et dokument alt nå, men en endringsordre sendt før det bygges, viser ikke til det. Hvordan de henger sammen, er ikke avgjort (EO-U43).
- Hva som skjer med byggherrens krav når påberopelsen trekkes, eller avslaget godtas. Prøvekoden lar bare totalentreprenørens krav falle bort.
- Hva kravposten til byggherren kalles. `betegnelse` er i dag P1, P2 og så videre.

## Navnene

De blir lagrede kontrakter. Navn som finnes fra før, er ikke med. Oppdragsgiver bør si om ordene er riktige.

| Forslaget | Betyr | Alternativet | Hvorfor forslaget |
| --- | --- | --- | --- |
| `henvisning` | Brevet eller dokumentet noe står i, med datoen | `sted`, `kilde` | Sier hva feltet gjør |
| `varsler` | Varslene kravet, kravposten eller fristen bygger på | `bygger_paa` | Ordet i P9 |
| `gjelder` på varselet | Grunnen, utgiftene eller arbeidet. Erstatter `arbeid` | `grunn` | Tabellen: «Varselet gjelder». Men `gjelder` er også ID-en til noe i andre utsagn |
| `svarer_paa` | Forespørselen varselet etter 33.6.2 svarer på | – | Vanlig ord |
| `utgifter` med `produktivitet` og `rigg_og_drift` | De to typene utgifter i 34.1.3, på varselet og i dokumentet. De samme verdiene står i `saerskilt` på kravposten | `nedsatt_produktivitet` | Kortest, og finnes fra før |
| `foresporsel` i innsigelsen | Forespørselen innsigelsen etter 33.6.2 gjelder | – | 71 B: «hvilken forespørsel innsigelsen gjelder» |
| `foerst_gitt` | Hvor og når standpunktet først ble gitt | – | Ordlyden i «Felles» |
| `gjaldt`, `svarte_paa` | Varselet innsigelsen da gjaldt, og kravet dokumentet svarte på | – | P13 og P3 |
| `poster` og `post` | Kravpostene eller fristene, og den svaret gjelder | `kravposter` og `frister` | Én form for begge. Men endringsordren har også en `post` |
| `godkjenner` | Beløpet, dagene eller oppgjørsformen byggherren godkjenner når ingen av innsigelsene fører fram | – | P15 |
| `begrenset` | Det de godkjenner når innsigelsen etter 33.6.1 eller 34.1.3 fører fram | – | P15: «Begrenset» i tabellen over varslene |
| `deler` med `varsler` og `krevd` | Delene av det krevde, og varslene hver del bygger på | – | 74 A |
| `staar_fra_foer` | Det endringsordren alt gir, når kravet bestrider den | – | EO-U73: «står … som før» |
| `ikke_hindret` | Byggherren mener at fremdriften ikke ble hindret | – | P15 |
| `hvis_kravets_oppgjoersform` | Det byggherren mener hvis kravets oppgjørsform likevel gjelder | `subsidiaert` | OV-U115 punkt 23. Sier når det gjelder |
| `om_varsel` | Varselet byggherren ba om dagene for | – | VS-U157 |
| `begrenset_av` i `utfall` | Varslene som begrenser oppgjørsformen som er godtatt | `begrenset_etter` | P15 |
| `innsigelser` med `mener`: `for_sent`, `mangler` | Innsigelsen mot et varsel | `i_tide: false` | P14 skiller dem |
| `merknader` med `ikke_et_svar` | Det som sies uten følge | – | V8 og VS-U95 |
| `kravet_tapt` | Byggherren mener at kravet er tapt, når posten ikke har et beløp | `ingenting` | «Ingenting» kan også være et avslag eller 0 |
| `oppgjoersform_avslaatt` | Byggherren avslår formen uten å si en annen | – | OV-U115 punkt 5 |
| `mottatt`, `mottatte_forespoersler` | Når totalentreprenøren oppgir at de mottok forespørselen | – | VS-U157 |
| `svarte` med `dager` og `begrunnelse` | Hva det første svaret på forespørselen var | – | V4 |
| `varsel_id`, `samme_som` | Varselet i et dokument, og det samme dokumentet i en annen sak | – | P8 |
| `fra_sak` | Saken et annet forhold ble påberopt fra | – | GR-U40 punkt 9 |
| `tar_opp` med `ved`: `trekk`, `godtatt_avslag` | Saken, kravposten eller fristen som tas opp igjen i en ny sak | `fortsetter` | P20: «ta forholdet opp igjen» |
| `tatt_opp_i_ny_sak` | Arten av henvisningen i den gamle saken | – | Som over |
| `forespoersel_om_dagene` med `svar` og `dager` | Forespørselen som følger varselet fra en annen sak | `forespurt` | Det er mer enn at noe er spurt om. `foresporsel` er alt utsagnet |
| `utfall` med `krevd`, `godtatt`, `innsigelser`, `betinget`, `faller_bort`, `forholdet` og `saken` | Hva godtakelsen eller trekket fører til | `virkning` | «Felles» bruker ordet *utfallet* |
| `venter_paa` | Kravposten er ikke gjort opp, for byggherren har bedt om et tilbud | – | OV-U115 punkt 5a |
| `maa_godtas_paa_nytt` | Totalentreprenøren må godta det nye svaret, for de har godtatt et før | `maa_godtas` | P12: «må de likevel godta det nye» |
| `bestrider_ikke_lenger` | Posten er ikke lenger bestridt | – | EO-U76 punkt 1 a |
| `paalegger_endring` | Endringsordren pålegger en endring | – | EO-U71 |
| `gjelder_ogsaa` med `hvorfor`: `avsluttet`, `bestrider` | Sakene endringsordren gjelder, men ikke stenger | – | EO-U78 og EO-U49 punkt 57 |
| `godkjenning` med `saksbehandler`, `lagt_fram`, `godkjenner` og `godkjent` | Hvem som la svaret fram og godkjente det, og når | – | GFK-U34 |
| `underskrivere` med `rolle`, `navn` og `stilling` | Underskriverne i brevhodet | – | GFK-U34 punkt 6 |
| `godkjenner_hele_kravet` | Om svaret godkjenner hele kravet | `godkjenner_alt` | «Alt» kan leses som hele saken. Sammenfall er noe annet nå |
| `bytte_av_varsel` og `retting_av_varseldato`, med `fra` og `til` | Et annet varsel, og en rettet dato for det samme | `varselbytte` for begge | P11 skiller dem |
| `svar_paa_varsel` | Svaret bare på et varsel | `varselssvar` | P16 |
| `innhold` på dokumentet | Hva dokumentet sier, og hvem som sa det | `gjelder` | P2 |
| `ber_om_brev` | Parten ber om at dokumentet sendes som brev | – | P5 |
| `ubesvart` | Kravene en endringsordre på papir ikke svarte på | – | EO-U49 punkt 35 |
| Hendelsestypene `brev`, `dokument` og `papirordre` | Raden i journalen. Brevet heter i dag `dokument_registrert` | Behold `dokument_registrert` for brevet | «Felles» skiller brev og dokument. Navneendringen berører basen |

**Leddene har navn bare i koden** (`ingen_justering`, `annen_oppgjoersform` og `ikke_sagt`). De lagres ikke og kan endres senere.

## Den eldre lista vurdert på nytt

Den bygde på at hvert standpunkt gjelder for seg. Hele kravet, hele svaret og hele godtakelsen gjelder.

| Nr. | Feltet | Nå |
| --- | --- | --- |
| 1 | Utsagn for én ting | Faller. Krav, svar og godtakelse gjelder sporet. Bare varslene og innsigelsene er per post |
| 2 | Ny versjon med bare postene som endres | Faller. Dagens regel står (FM-39) |
| 7 | Kravversjonen svaret gjelder, per kravpost | Faller. `svar.gjelder` står (FM-42) |
| 8 | Hvilket svar en godtakelse gjelder, per post og tilfelle | Faller. `aksept.gjelder` står. Tilfellet er det første leddet i svaret (FM-66) |
| 9 | Å godta innsigelsen for seg | Faller. Den godtas med svaret (FM-66) |
| 13 | Svaret på forholdet for bare vederlag eller bare frist | Faller. Ett svar for hele saken (FM-60) |
| 14 | Brevet sier hvilke krav som trekkes når avslaget godtas | Faller. Kravene faller bort av regelen, som i dag (FM-40, FM-66) |
| 3–6, 10–12, 15, 16 | – | Gjelder: FM-19 til FM-24, FM-17 og FM-18, FM-44 og FM-45, FM-49, FM-10, FM-01, FM-71, FM-61 |

## Dokumentet som egen art

Begge formene kan bygges. Valget er et arbeidsvalg, ikke et spørsmål om reglene.

| | A. Ny hendelsestype for dokumentet (anbefalt) | B. Samme hendelsestype, med et felt for arten |
| --- | --- | --- |
| Typen i kjernen | `Domenehendelse` får en egen art. Utledningen som bare tar brev, kan ikke få et dokument | Samme virkning hvis leseren deler dem. Glemmes det ett sted, virker dokumentet |
| Basen | `koe_api.skriv_hendelse` krever et leveringsoppdrag for `dokument_registrert` og avviser det for alle andre typer. Den må endres, for vedlegget i dokumentet skal leveres til Catenda. Det er en objektfil, ikke en migrasjon | Ingen endring |
| Serveren | `loepenummerFor` (`server/kommandoer.ts:470`) og leveringen må kjenne typen | Ingen endring |
| Navnet | Brevet heter fortsatt `dokument_registrert`, som da er misvisende. Skal det hete noe annet, må også `koe_sikkerhet.innlegg` (migrasjon, bundet til radsikkerheten) og `koe.hendelse_prosjekt_med_brev` endres | Det samme problemet med navnet |

## Hva databasen kontrollerer

**Den kontrollerer ikke krav, svar, varsler eller standpunkter.** Det finnes ikke noe JSON-skjema, og ingen `CHECK` eller trigger leser dem. Lest i `database/objekter/` og migrasjonene, ikke spurt i en base.

| Sted | Hva det leser i nyttelasten | Må endres |
| --- | --- | --- |
| `koe.hendelse`, `hendelse_data_er_objekt` og `hendelse_format` (`20261016100000_journal.sql`) | At `data` er et JSON-objekt, og at `format` er 1 eller høyere | Nei |
| `koe.hendelse_uforanderlig` | Ingenting. Avviser all endring og sletting | Nei. Men en lagret rad kan derfor ikke migreres |
| `koe_api.skriv_hendelse` | `$.brevtekst` (gir løpenummeret), `$.art`, `$.fra_sak`, `$.fra_hendelse`, og leveringsoppdraget etter hendelsestypen | Bare for alternativ A, og kanskje for FM-68: Basen gir bare en sak kode og løpenummer når raden har brevteksten fra løsningen. En endringsordre på papir får derfor ikke noe nummer, som LV-U45 sier, og bestridelsen må bruke dokumentkoden i brevet |
| `koe_sikkerhet.innlegg` | At raden bare har utsagnet `innlegg` | Nei. FM-15 er et felt på det samme utsagnet |
| `koe.hendelse_prosjekt_med_brev`, `koe_api.bind_vedlegg`, `koe.sakrelasjon_fra_journalen`, `koe_api.opprett_sak` | `$.brevtekst`, `$.dokumentasjon`, henvisningen, og sakstypen og tittelen | Nei |
| `koe.leveringsoppdrag`, `koe.brevets_vedlegg`, `koe_drift.brev_etter_tidspunkt` | En frosset kopi av hele `data` i `innhold.brev.dokument`: `dokumentasjon` og `avsender` | Ja. `avsender` flyttes til punktene i dokumentet (FM-07), og et møtereferat kan ha to |
| `koe.relasjonsart` | Artene av henvisning mellom saker | Ja. En ny rad for FM-74. FM-21 er et felt i kravet |

## Lagrede saker

| Hvor | Hva det er (talt i dag) | Hvem bruker det | Hvordan det lages | Migreres, lages på nytt eller kastes |
| --- | --- | --- | --- | --- |
| `docs/domenetabell/brukerforlop/startjournaler.json` | 155 rader i 24 saker, format 1 og 5. 16 registrerte krav, svar og varsler | Demoen (`src/lib/kjernesak/demosak.ts`), `kjerne/tester/brukerforloep.test.ts` og flere | `node kjerne/tester/brukerforloep.ts --skriv`, fra `BF-*.json` | **Lages på nytt.** Forløpene som legger til krav, svar eller varsler, må først endres for hånd |
| `docs/domenetabell/brukerforlop/rapportprosjekt.json` | 89 rader i 25 saker | Demorapporten (`src/lib/kjernesak/demorapport.ts`) og rapporttestene | Samme kommando, fra `kjerne/tester/rapportprosjekt.ts` | **Lages på nytt** |
| `docs/domenetabell/journalsett/1651.jsonl` og `3280.jsonl` | 194 forløp, 342 saker, 1 481 rader, alle i format 5. Kjernen forstår alle (kjørt) | `kjerne/tester/journalsett.test.ts` og `.github/scripts/journalvakt.py` | `node kjerne/tester/journalsett.ts --lag-paa-nytt <issue> "<grunn>"` | **Lages på nytt** med grunnen i `omstarter.json`. Vakten tillater det til `FOERSTE_EKTE_SAK` er satt |
| `docs/domenetabell/bevis-saker-maalmodell.json` | 251 forløp og 200 genererte. Handlinger, ikke rader. 73 steg setter inn en rad direkte | `kjerne/tester/kjoerer.ts`, `server/tester/bevissaker.test.ts` | For hånd | Forløpene står, men handlingene, radene og forventningene må **endres for hånd**. 25 forløp har et krav, svar, varsel eller en aksept med datoen `sendt` |
| `docs/domenetabell/bevis-saker.json` | 63 forløp fra Python-kjernen | Bare `docs/verktoy/domenetabell.py` og dokumentkontrollene | For hånd | Berøres ikke av formatet. Kjernen leser dem ikke |
| Demoen i nettleseren | En journal i minnet fra startjournalene | Demoruta | Når ruta åpnes | Ingen lagring. Følger startjournalene |
| `sprakprove/kjernelagring/` og `sprakprove/skrivesti/` | Ingen faste saker. Kjører de samme forløpene mot testbasen | CI | Lages i hver kjøring | **Lages på nytt av seg selv.** `kompatibilitet.test.ts` prøver lesing av et eldre format |
| Testbasen i SQL Server | Bygges for hver kjøring (`opprettMigrertTestbase`), ingen seed-fil | CI og `saksrute.ts` | Fra `database/`, og sakene av testene | **Kastes** |
| `.claude/skills/mockup-nettleser/testsaker.ts` | Handlinger, ikke rader | `saksrute.ts --testsak` | Kjøres mot testbasen | Handlingene som legger til med virkning, må **endres for hånd** |
| Rader skrevet i testene i `kjerne/tester/`, `server/tester/`, `src/` og `prove/azuresql/` | Ikke talt som saker | Testene selv | For hånd | **Endres for hånd** der de har feltene over |
| Testmiljøet i Azure, basen `koe` | Ukjent antall. `infra/README.md` sier at en webhook har opprettet minst én sak der | Oppdragsgiver | Brukt for hånd | **Kan kastes** etter B-17 («Dagens testsaker forkastes»), etter ja fra oppdragsgiver. Radene kan ikke endres i basen, så det betyr en ny base. Leveringsoppdragene har en kopi av de samme feltene. Blir de liggende, viser løsningen at saken ikke er forstått |
| Godkjenningspakkene, `koe.godkjenningspakke.brev` | Brevet slik det ble lagt fram, som JSON | `server/godkjenning.ts`. `lagPakke` kalles i dag bare av testene | – | Ingen å migrere i repoet. Formen følger svaret og må endres med det |
| Utkastene i nettleseren (`src/lib/components/varden/lagredeutkast.ts`) | Valgene i skjemaene, i `localStorage` | Den som skrev dem | Lagres mens parten skriver | **Kastes**: Øk `UTKASTFORMAT`. Tekstene vises fortsatt |
| Bufferen, `koe.kjernebuffer` | Avledet av journalen | Sakslisten | Regnes ut | **Regnes på nytt** når versjonen øker |

## Kjernen og modellen

**Vedtaket gjelder til det er endret.** Et avvik mellom kjernen og modellen vurderes konkret ([byggemåten](byggemaaten.md#hva-som-er-fasit)).

- **Der kjernen har rett og modellen mangler noe (lest):** Modellen har `foerstGitt` på hele brevet. P3 og P13 krever det for hvert standpunkt (FM-10). Modellen legger delene for hvert varsel sammen til ett tall. P15 og 74 A lar byggherren svare for hver del (FM-47).
- **Avslaget på justeringen er likt i modellen og formatet (lest på `claude/modell-71-3498`, `be917fe`).** Det står etter 34.1.2 og foran 34.1.3 og 34.3.3, og svaret sier da ikke hva som gjelder ellers (VS-U158). Det gjelder også når bare varselet etter 34.1.3 kom for sent ([V30](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8077492764), CF-21). To forskjeller gjenstår:
  1. Modellen avviser avslaget sammen med at en annen oppgjørsform gjelder. Formatet tar imot begge, med den andre oppgjørsformen først ([V31](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8085972643)). Det følger av OV-U115 punkt 23 og VS-U158, så her er det modellen som mangler noe.
  2. Modellen skriver avslaget som beløpet 0. Formatet skriver enhetspriser uten justering, for svaret har ikke noe beløp (RS-45).
- **Modellen er ikke endret etter 74 A og V32, V33 og V38.** Den prøver derfor ikke leddene slik de regnes ut nå. Til den er endret, er tabellene og prøven i «Prøvd som typer» det eneste de er kontrollert mot.
- **Datoen for et varsel i et dokument** hentes fra dokumentet i modellen, og er frosset i henvisningen i formatet. Etter rettingen (FM-28) har begge én dato for varselet i saken.
- **Modellen var videre enn vedtaket (lest):** Der kan flere kravposter være særskilte. Det gjelder nå etter 61 A (FM-23).
- **Modellen krever ikke at byggherren svarer «ingen innsigelse».** P12 krever det før sending. Kommandoen krever svaret. Det lagrede brevet har bare innsigelsene (FM-44).
- **Modellen har ikke** merknaden etter 34.4, beskrivelsen av justeringen, enhetsprisen, datoen utgiftene ble kjent, forespørselen i et dokument eller frafallet som et eget utsagn.
- **Kjernen har alt** rekkefølgen med hindringen mellom 33.6.2 og 33.6.1 (FM-54), og den faste ID-en på fristen (FM-38).
- **Kjernen kan alt ha tre og fire tall.** Fire lag finnes i en lagret sak (kjørt). Det som mangler, er ulike innsigelser for postene i det samme svaret.

## Valg som ikke følger av et vedtak

Arbeidsvalg i denne runden. Nr. 2, 4, 6 og 7 er nå [svar fra oppdragsgiver](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082) (V36, V34, V35 og V30 med V33).

1. **Avslår byggherren justeringen og har en innsigelse etter 34.1.3 eller 34.3.3, står avslaget foran** (FM-82). Det følger VS-U158 og V30.
2. **Byggherren kan vise til en forespørsel i en annen sak, også når kravet ikke viser til varselet det gjaldt.** VS-U157 sier at innsigelsen aldri hindres, og V4 at forespørselen følger varselet «til hver sak der varselet brukes». Formatet tar imot begge lesningene. Er den videre lesningen feil, er det kontrollen før sending som endres.
3. **Beskrivelsen av justeringen får ikke noe felt** ([S8](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073002137)). Byggherren kan forklare den i begrunnelsen.
4. **Totalentreprenøren kan oppgi når de mottok en forespørsel, også i et krav som ikke svarer på den** (FM-27). VS-U157 gjelder nettopp det tilfellet.
5. **Et krav i et dokument har ikke noen varsel-ID,** bare et varsel. Brukes e-posten med kravet som varsel i to saker, er det to varsler.

6. **Et brev som bytter til varselet byggherren spurte om, er svaret på forespørselen** når dagene ikke er krevd på det varselet før (CF-24). Vedtakene sier det bare om kravet. Det endrer ikke utfallet, bare hva løsningen viser som svar.
7. **Avslår byggherren justeringen, mener de at en annen oppgjørsform gjelder, og kom også varselet etter 34.1.3 for sent, er rekkefølgen:** den andre oppgjørsformen, avslaget, 34.1.3 og 34.3.3 (CF-31-34.1.3). Det er den eneste rekkefølgen som følger både V30 og V31. Uten avslaget står 34.1.3 foran oppgjørsformen, som før. Godtar totalentreprenøren svaret, er det regningsarbeid uten utgiftene som alt var påløpt (V33).
8. **Avslår byggherren bare justeringen, og kom varselet etter 34.1.3 for sent,** gjelder enhetsprisene uten justering og uten utgiftene som alt var påløpt ([V38](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086856496)). Valget er orkestratorens og vises oppdragsgiver i vedtaks-PR-en.

## Venter

- **Spørsmål 75:** om totalentreprenøren skal oppgi når de mottok forespørselen, når den er sendt fra løsningen. Feltene `mottatt` og `mottatte_forespoersler` er valgfrie. Blir svaret nei, tas de ut for forespørsler i et brev, og ingenting annet endres.
- **Vedtaks-PR-en for 74 A og V30–V38** endrer VS-U146 punkt 15 og raden RS-46. Formatet følger svarene alt.

## Ikke lest eller ikke kontrollert

- Katalogen i en base er ikke spurt. Det som står om basen, er lest i objektfilene og migrasjonene. Testmiljøet i Azure er ikke åpnet.
- Leserne i siste kolonne er de viktigste, funnet med søk og lest i kjernen. De er ikke en full liste for Varden og `server/`. `LESBART` i `kjerne/tester/lesbart/` har alle leserne i reglene og må gås gjennom for hver rad.
- `relasjoner.toml` og `handlinger.toml` er bare slått opp i, ikke lest helt. Antallet tester som treffes, er ikke talt.
- Kommandoformatet (`kjerne/kommandoer/kommando.ts`) er bare lest der det gir formen på det lagrede. Det må endres med formatet, men er ikke lagret.
- Kjørt: `utledJournal` over alle de faste journalene, og ti endrede rader, med et skript utenfor repoet. Radene merket «(kjørt)» bygger på det. Resten er lest.
