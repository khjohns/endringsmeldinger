# Formatet før den første ekte saken (#3498 del D, B-17)

> **Merknad 31.12.2026.** [Tidligere svar om et varsel](#tidligere-svar-om-et-varsel) endrer målbildet for svarene. Tallene og kjøringene nedenfor gjelder [prototypen fra 26.12](proeven/README.md).

84 rader: 12 faller, 32 endres, 27 mangler og 13 står. **Rettet 26.12 etter [82 B](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089885017) og [83 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089945476)** (se [rettelsene](#rettet-etter-82-b-og-83-a)). Før det etter [den samlede kontrollen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089544710) og [80 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089609400) (se [rettelsene](#rettet-etter-den-samlede-kontrollen)). Før det etter [78 C](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089001897): Byggherren skriver tallet for hver innsigelse på hver kravpost og frist, og verken dager eller beløp deles. Før det etter [76 D og 77 D](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088068658) ([teksten](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088037418)): Varselet etter punkt 33.4 og 34.1.2 gjelder forholdet, altså årsaken. Se «Det som falt bort». Og etter [V38](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086856496). Tidligere etter [funnene fra Codex](proeving-av-codex-formatet.md) og svarene [62–65](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075202591), [66](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075225619), [67 B](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075591437), [68 A](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8075676151), [69 og 70](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076098499) og [71 B, 72 B og 73 B](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8076666159), [M1–M6](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8076014416) og [prøven av kjernen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075340008). Alt er prøvd mot vedtakene på `main` (`189f72c`), unntatt der 76 D, 77 D og 78 C endrer dem.

- **Det viktigste funnet:** Kravet sier i dag bare hvilket varsel det bygger på etter 34.3.3 og 34.4, og svaret har ett standpunkt til de andre varslene for hele kravet. Resten regner kjernen ut av rekkefølgen og datoene i journalen (FM-19 til FM-26, FM-46). Et brev som er sendt uten opplysningen, kan ikke få den senere.
- **Avsluttede saker (59 B):** Varselet, svaret på en forespørsel, standpunktet, kravposten og selve saken kan vise til en annen sak. Alt må være med før den første ekte saken. Se «Den nye saken om det samme forholdet».
- **Brevet lagrer utfallet som data** i godtakelsen og trekket for hver kravpost og frist (FM-77). Se «Utfallet i brevet».
- **Kjernen vokter ingen dager lenger (67 B og 71 B).** Løsningen hindrer aldri innsigelsene etter 33.6.1 og 33.6.2, men viser forespørselen og svaret. `svarte_dager`, `bygger_paa` og `krevd_foer` faller.
- **Fem former i prototypen:** henvisningen, varselhenvisningen med egen ID (FM-20), `foerst_gitt` (FM-10), kravposten, og svaret på en post (FM-49). De er de samme for forholdet, vederlaget og fristen, og for begge parter.
- **Svaret lagrer tallene byggherren skriver,** ett for hver innsigelse på hver kravpost og frist. Løsningen setter dem bare i rekkefølge ([`proeven/ledd.ts`](proeven/ledd.ts)). Se «Leddene i svaret».
- **Innsigelsene etter 33.4, 33.6.2 og 34.1.2 er standpunkter til hele kravet.** For hver kravpost og frist lagrer brevet tallet, at innsigelsen ikke gjelder den, eller at byggherren ikke skrev noe. Mangler en av dem, kan ikke svaret sendes.
- **Formatet fra 26.12 er skrevet som typer** i [`proeven/formatet.ts`](proeven/formatet.ts). Alle de 106 forløpene og 158 radene i vedtakene er skrevet som data og typesjekket. I tillegg kommer egne forløp for svarene fra oppdragsgiver, leddene i svaret og funnene i kontrollene. Se «Prøvd som typer».
- **Former som sier to ting samtidig, er typefeil.** Der typen ikke kan se feilen, avviser kontrollen den. Hver regel er prøvd med en feil.
- **Hele krav, hele svar og hele godtakelser står.** `krav.erstatter`, `svar.gjelder`, `aksept.gjelder` og `trekk.gjelder` trenger ingen endring. Tallene er per kravpost og frist. Varslene er det også, unntatt dem etter 33.4 og 34.1.2, som gjelder hele kravet.
- **Basen kontrollerer ikke feltene.** `koe.hendelse.data` må bare være et JSON-objekt. Basen må endres bare når dokumentet får sin egen hendelsestype, og når avsenderen flyttes (FM-07).
- **Ingen lagret sak i repoet må migreres.** Journalene lages på nytt av skript. Handlingene i bevis-sakene og radene i testene må endres for hånd.

Navnene i «Må bli» er forslag. De blir lagrede kontrakter og står samlet i «Navnene». «P» er punktene og «V» radene i tabellen i OV-U150 og VS-U146. Linjenumrene uten sti gjelder `kjerne/format/format.ts`. En *varselhenvisning* og en *henvisning* er formene i FM-20.

## Tidligere svar om et varsel

[VS-U178](../../plans/vedtak.md#vs-u178) opphever VS-U171 og VS-U176 og endrer blant annet VS-U146 punkt 12, 13 og 16. [VS-U179](../../plans/vedtak.md#vs-u179) endrer VS-U63 for regningsarbeid. Forholdet, vederlaget og fristen har samme skille mellom tre spørsmål.

| Spørsmål | Grunnlag |
| --- | --- |
| Hva må byggherren ta stilling til nå? | Har byggherren meddelt en innsigelse i et tidligere brev i saken etter **samme bestemmelse**, må de velge, også ved et annet varsel, krav eller en annen kravpost. Det gjelder også der spørsmålet ellers er valgfritt, som punkt 34.1.2 ved en endring. |
| Hva sier det nye brevet uten innsigelse? | Etter en slik innsigelse sier brevet uttrykkelig at byggherren ikke har noen innsigelse. Byggherren kan svare bare for å si dette så lenge verken påberopelsen eller et krav som står, bygger på varselet. Uten tidligere innsigelse er brevet taust om varselet, med unntak for punkt 34.3.3. Etter punkt 34.4 sier brevet 7. oktober i VS-U179 «Byggherren har ingen innsigelse mot varselet.» Det sier ikke at varselet kom i tide. |
| Hva skal brevet vise til? | Byggherren omtaler selv tidligere svar i begrunnelsen ([VS-U180](../../plans/vedtak.md#vs-u180)). Et nytt svar identifiserer brevet det erstatter uten å gjenta standpunktet (HF-U36 punkt 5). Beløp og dager følger det siste svaret. |

**Det som ble meddelt.** Et internt valg som brevet ikke meddelte, er ikke et tidligere svar om varselet ([MM-U60 punkt 7](../../plans/vedtak.md#mm-u60)). Utkast og godkjenningspakker er heller ikke sendte brev. Byggherren kan omtale et innlegg, et dokument eller et brev i en annen sak, også for fristen. Omtalen alene utløser ikke krav om uttrykkelig svar i denne saken.

**Lagring og lesing.** «Vis til» setter inn en setning i begrunnelsen. Byggherren kan endre eller slette den. Bare teksten følger brevet. Det finnes ingen egen henvisning å kontrollere ved sending, godkjenning eller lesing. En senere retting endrer ikke et sendt brev ([MM-U50](../../plans/vedtak.md#mm-u50)). Se [de to oppslagene i kjernen](maalbildet.md#slik-henger-delene-sammen).

## Feltene

> **Merknad 1.1.2027.** Etter [EO-U81](../../plans/vedtak.md#eo-u81) kan `beloep` i en kravpost som bestrider et fradrag, være 0 kr eller et fradrag, og kravet og svaret sier hva fradraget skal bli. Ellers er det fortsatt over 0 kr (FM-35). Avslag er et eget valg, så `blir_null` (FM-53) må vurderes på nytt når dette bygges.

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
| FM-10 | Opphavet til et standpunkt og henvisninger til tidligere svar | mangler | For byggherrens svar om varsler gjelder [fri tekst i begrunnelsen](#tidligere-svar-om-et-varsel). Ingen første dato beregnes eller arves. For andre standpunkter som følger av et dokument, viser brevet fortsatt til dokumentet med dato og hva det svarte på (FM-11). Det gjelder blant annet oppgjørsformen, hindringen, påberopelsen, kravet om tilbud og beløpet for hver post | OV-U150 punkt 3, VS-U178, VS-U180, LV-U118 og LV-U119 som endret | Begrunnelsen er utenfor modellen | Ja for omtalen. Den er vanlig tekst | Skjemaet og brevteksten |
| FM-11 | Et brev som bygger på et dokument, sier ikke hva dokumentet svarte på | mangler | `svarte_paa` i `foerst_gitt` (FM-10): en henvisning, når dokumentet svarte på et eldre krav | P3 | Ikke i modellen | Nei. Brevet svarer på det siste kravet. At den andre svarte på et eldre krav, er da bare tekst | Ny: brevteksten |
| FM-12 | `erklaering` (`fastholder`, `endrer`) i en brevhenvisning i blanketten (:531) | endres | Kilden er en henvisning (FM-20), også et dokument eller et brev i en annen sak. `erklaering` krever ikke at dokumentet har et element, for det har det ikke lenger | P3, BL-19 | Ikke i modellen | Nei. Brevet er frosset, og `avvikIKildene` (`kjerne/format/blanketten.ts:329`) godtar i dag bare et tidligere dokument i den samme saken | `frosset/blankettdeler.ts` |
| FM-13 | Utsagnet `henvisning_til_svar` (:362) | faller | Byggherren sender svaret på forholdet som brev. Opphavet til et standpunkt i et dokument og omtale av tidligere svar er skilt i FM-10 | GR-U47, OV-U150 punkt 3 | Ikke i modellen | Ja | `utledning/kontroller.ts:369`, `frosset/brevtekst.ts:445` |
| FM-14 | Utsagnet `innlegg` med `gjelder` (:360) | står | – | P6, P18, MM-U47 | Ikke i modellen | – | Visningen. Basen kjenner igjen innlegget i `koe_sikkerhet.innlegg` |
| FM-15 | Innlegget sier ikke at parten ber om å få dokumentet som brev | mangler | `ber_om_brev` i innlegget, med dokumentet i `gjelder` | P5 | Ikke i modellen | Nei. Et innlegg sendt uten feltet sier det bare i teksten, og lista kan ikke vise når de ba om det | Ny: lista i P4 og P5 |
| FM-73 | Avsenderens egen merking av et dokument, som K201-KOE-017-02, kan ikke lagres (`kjerne/format/leser.ts:908`) | mangler | `merking` på dokumentet når avsenderen legger det til. Oppgir avsenderen den senere på noe motparten la til, trengs et eget utsagn, for bare den som la dokumentet til, kan rette det (P2) | LV-U45, EO-U49 punkt 51 | Ikke i modellen | Ja. LV-U45 lar avsenderen oppgi den senere. Men nummeret på løsningens neste brev kan da bli det samme | Ny: `brevnummer`, brevteksten |
| FM-84 | Det samme dokumentet i to saker er to dokumenter uten en forbindelse | mangler | `samme_som` på dokumentet: dokumentet i den andre saken. Punktene og `varsel_id` er de samme. Er det ikke sagt, er det to varsler, og løsningen gjetter ikke | P2, P8, P10 | Ikke i modellen | Nei. Et brev kan ikke få en annen varsel-ID senere | Ny: serveren og visningen |
| **Varslene** | | | | | | | |
| FM-16 | Saken kan ha ett `varsel` for hver bestemmelse, utenom 34.3.3 og 34.4 (`kjerne/utledning/kontroller.ts:422` `kontrollerVarslene`, SK-12) | endres | Flere varsler etter alle bestemmelsene. Etter 33.4 og 34.1.2 er et nytt varsel bare for det tilfellet at totalentreprenøren er i tvil, og det kan sendes også etter kravet. Skjemaet (:309) kan stå, kontrollen faller | 76 D punkt 1, 77 D, P8, V6, OV-U89 punkt 4, 9 og 10 endret | 12, `Varsel` | Ja, bare kontrollen er i veien. Kjørt: to varsler etter 33.4 gjør i dag saken ikke forstått | `utledning/varslene.ts` `varseletFoerBrevet` |
| FM-17 | `varsel.arbeid` for 34.3.3 og 34.4 (:314) | endres | `gjelder`: grunnen etter 34.3.3 og arbeidet etter 34.4. Påkrevd fra løsningen, som i dag | P8, V7, V8, #3413 | `Varsel.gjelder` | Navnet må endres før første sak. Innholdet er der | `frosset/brevtekst.ts:325`, skjemaene |
| FM-18 | `varsel` etter 34.1.3 har ikke noe `gjelder`. `arbeid` avvises (:317) (kjørt) | mangler | `utgifter`: `produktivitet` eller `rigg_og_drift`, som på kravposten (FM-23 og FM-37), og `gjelder` med hvilke utgifter det er, som tekst (M1). Løsningen kan ikke tolke teksten, og skjemaet kan ellers ikke foreslå riktig varsel. At byggherrens konkurransegrunnlag bare krever varselet for det siste, avgjøres når kravet sendes, ikke i formatet | P8, V6, OV-U135 endret | `Varsel.gjelder` | Nei. To varsler etter 34.1.3 kan ikke skilles, og byggherren kan ikke vise at varselet gjaldt andre utgifter | Ny: skjemaet og brevteksten |
| FM-19 | `Kravpost.varsel` har plass til ett varsel, bare etter 34.3.3 eller 34.4 (`kjerne/spor/vederlag/format.ts:147`) | endres | `varsler` på kravet er alle varslene det viser til (FM-20). Etter 34.1.2 er det alle i saken til og med kravet (77 D). **Løsningen setter dem inn.** `varsler` på hver kravpost er ID-ene til dem kravposten bygger på etter 34.1.3, 34.3.3 og 34.4 | 77 D, P9, P15, #3413 | 13 og 13 a, `Kravpost.varsler` | Nei. Hvilke varsler totalentreprenøren bygde på, må da gjettes av datoene. Kjernen gjør det i dag | `spor/vederlag/utledning.ts` `kravpostvarslene`, `varseletPostenViserTil` |
| FM-20 | En henvisning til et varsel er `kravet` eller ID-en til et varsel i saken (`kjerne/typer.ts:152`). Datoen slås opp i dokumentet | endres | *Varselhenvisningen*, den eneste formen: en egen ID, bestemmelsen, henvisningen og hva varselet gjelder. *Henvisningen* er hendelsen, eventuelt elementet i den og saken, og datoen frosset. Saken, hendelsen og elementet kontrolleres samlet. Er kravet selv varselet, viser den til det samme brevet. Står varselet i et dokument, er ID-en `varsel_id` der (FM-03). ID-en følger varselet i alle versjoner og i andre saker, også når datoen rettes. Den samme e-posten etter to bestemmelser er to varsler (P8) | P8, P10, P11, VS-U105 | `Varsel`, `Sted`. Modellen henter datoen fra dokumentet | Nei. En feil dato i dokumentet kan rettes uten at det endrer datoen kravet viser til (P2). Uten ID-en må løsningen tolke tekst for å skille stein fra vinterarbeid i det samme brevet (F24 c, F25) | Ny: datokontrollen (P17), `dagene.ts` |
| FM-21 | Kravposten kan ikke vise til et varsel fra en annen sak. Kjørt: saken blir ikke forstått | mangler | Ikke en egen form: `sak` i henvisningen (FM-20), med ID-en og det brevet kalles der, frosset. Gjelder også en forespørsel (FM-27 og FM-76) og et standpunkt (FM-10) derfra. Serveren kontrollerer at saken er i prosjektet. At påberopelsen der er trukket, slås opp når kravet vises, for trekket kan komme senere. `koe.sakrelasjon` trengs ikke | P10, P20, OV-U151 (59 B), GR-U40 endret, EO-U49 endret | `Sted.annenSak` | Nei. Et trekk eller et godtatt avslag avslutter saken. Uten formen, skjemaet og kontrollen på serveren går varslene tapt | Ny: serveren, brevteksten og visningen av at påberopelsen der er trukket |
| FM-22 | En frist i fristkravet har ingen varsler (`kjerne/spor/frist/format.ts:100`) | mangler | `varsler` på fristkravet, der dem etter 33.4 er alle i saken til og med kravet (76 D punkt 2). `varsler` på hver frist er bare varslene etter 33.6.1, for to frister kan være krevd hver sin gang. Kravet trenger et varsel etter 33.4, og hver frist ett etter 33.6.1, også når kravet svarer på en forespørsel. Kravet selv er varselet når det ikke finnes et annet, eller når totalentreprenøren sier det | 76 D punkt 2, V2, V3, VS-U154 | 13, `Kravpost.varsler` | Nei. Kjernen velger i dag det første varselet for hele sporet (`varseletFoerBrevet`) | Ny: `utledning/innsigelser.ts` `varsleneSvaretGjelder` |
| FM-23 | Den særskilte posten har ikke varselhenvisninger, og kan ikke ha justerte enhetspriser (`kjerne/spor/vederlag/format.ts:82`) | endres | Ikke en egen post: en kravpost med `saerskilt: produktivitet`. Den får da varsler, justerte enhetspriser, oppgjørsform og trekk som de andre. `trekker_saerskilt` faller. En sak kan ha flere slike kravposter for nedsatt produktivitet, hver med sin oppgjørsform og varselet den bygger på (61 A). De kan bygge på det samme varselet. Rigg og drift er fortsatt én | P9, V6, OV-U152, RS-06, RS-08, RS-36, RS-37 | 13, `Kravpost.saerskilt` | Nei. To former for de samme utgiftene, og standpunktene viser i dag til posten på to måter | `spor/vederlag/kommando.ts` |
| FM-24 | Påberopelsen sier ikke hvilket varsel etter 32.2 den bygger på (`kjerne/spor/forhold/format.ts:103`) | mangler | `varsler` på påberopelsen, som på kravet. Er den selv varselet, står den der med sitt eget brev. Innsigelsen har da alltid en ID å vise til, også når totalentreprenøren viser til begge (P9) | P9, V1 | `Paaberopelse.varsler` | Nei. Uten den kan ikke påberopelsen i den første saken si at e-posten var varselet (N24) | `utledning/varslene.ts` |
| FM-25 | Hvilke varsler kravet bygger på, regnes ut: det som ble sendt først (`kjerne/utledning/varslene.ts:85` `varseletFoerSvaret`) | faller | Feltene over sier det. Skjemaet kan foreslå | P9, CLAUDE.md om det kjernen leser (DM-06) | 13, `maaVelge` | Ikke aktuelt | Svaret, brevteksten og kontrollene |
| FM-26 | Totalentreprenøren kan ikke si at dagene for en frist ble krevd i en e-post eller et tidligere krav, uten å legge til et krav med virkning | mangler | Varselhenvisningen etter 33.6.1 på fristen, med e-posten eller det tidligere kravet i henvisningen (N55, N56). Kravet kan vise til ett eller flere slike varsler. Ingen regel leser hva dagene bygde på | V3, VS-U154 | `Kravpost.varsler` | Nei. Totalentreprenøren kan da ikke si når dagene først ble krevd | Ny: innsigelsen etter 33.6.1 og brevteksten |
| FM-27 | `krav.gjelder` er forespørselen etter 33.6.2 sendt fra løsningen (`kjerne/spor/frist/format.ts:136`) | endres | `svarer_paa` på kravet, og på begrunnelsen (FM-41): én eller flere henvisninger til forespørsler, også i en annen sak eller et dokument (C3). Totalentreprenøren sier det i skjemaet. **Sier de det ikke, viser løsningen det første kravet etter forespørselen,** og ikke at svaret mangler (D-8). Løsningen viser når forespørselen ble sendt og levert, og ingen av delene er et felt her ([75 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086917752)). Står forespørselen i et dokument, har henvisningen datoen parten har oppgitt (70 A). Et dokument som svarer på forespørselen, sier det selv (FM-03, CF-27) | 76 D punkt 4, VS-U156, LV-U86 | Ikke i modellen | Nei. At brevet svarer på en forespørsel i en annen sak, er da bare tekst | `spor/frist/utledning.ts:108–123` |
| FM-28 | Et varsel kan ikke byttes, og datoen kan ikke rettes | mangler | Tre utsagn i et kort brev. `viser_til_varsel`: et varsel etter 33.4 eller 34.1.2 i et dokument eller i en annen sak. Det endrer ikke kravet, svaret eller retten til å godta svaret (76 D punkt 2). `bytte_av_varsel`, for de andre bestemmelsene: kravpostene, fristene eller påberopelsen, ID-en til varselet før, og én eller flere andre varsler etter. `retting_av_varseldato`: varselets ID, datoen før og datoen etter. Rettingen gjelder varselet i hele saken, og bare den (M5). Brevene som er sendt, beholder datoen. Den kan rettes også når bare et tidligere krav nevnte varselet. Etter `viser_til_varsel` bygger kravet på varselet: Byggherren svarer da på det i svaret på kravet, og datoen kan ikke være senere enn kravet (K-2). Det siste gjelder også etter et bytte (K-3) | 76 D punkt 2, 77 D, P11, MM-U65 og OV-U135 endret | 14, `Handling.viserTil`, `bytt`. Ett varsel kan byttes med to | Nei. To nye utsagn kan legges til uten å ødelegge eldre brev, men et nytt krav kan ikke gjøre den samme jobben: Da kan totalentreprenøren ikke lenger godta svaret som foreligger (P12). Datoen i en sak som er avsluttet eller stengt, kan ikke rettes i det hele tatt | Ny: hvilke innsigelser neste svar kan ha |
| FM-29 | Utsagnet `retting` av datoen for et registrert varsel eller krav (:389) | faller | Erstattes av FM-28 for varselet, og av `retter` for dokumentet. Et registrert krav har ingen virkning å rette | P2, P11, MM-U59 punkt 13 og 18 endret | 14 | Ikke aktuelt | `utledning/rettingen.ts`, `kommandoer/rettingen.ts` |
| FM-30 | Utsagnet `korrigering` av datoen for pålegget eller forholdet (:342) | står | Gir nøyaktig én av de to datoene. Avvises når påberopelsen er trukket (MM-U68), men ikke etter et godtatt avslag | P17, MM-U59 | Ikke i modellen | – | `utledning/dagene.ts`, visningen |
| FM-31 | Utsagnet `kunnskapsdato` viser til saken sitt ene varsel etter 34.1.3 eller til kravet (:356) | endres | Feltet er ID-en til varselet etter 34.1.3, også når det er et dokument eller i en annen sak | P17, M1 | Ikke i modellen | Nei. Med to varsler treffer dagens form ikke, og da blir det to former | `spor/vederlag/utledning.ts:593` `kontrollerKunnskapsdatoene` |
| FM-32 | `klar_over_utgiftene` på varselet (:313) og på den særskilte posten, bare i den første versjonen med posten (`kjerne/spor/vederlag/format.ts:88`) | endres | Hører til varselhenvisningen etter 34.1.3, også når kravet selv er varselet | P17, M1, VS-U86 punkt 12 | Ikke i modellen | Nei for et krav med to typer utgifter: Datoen sier ikke hvilke av dem den gjelder | `spor/vederlag/utledning.ts` `opplysningerOmKunnskapsdatoen` |
| FM-76 | Forespørselen etter 33.6.2 står bare i saken den ble sendt i | står | Den følger ikke varselet til en annen sak. Totalentreprenøren viser til den i `svarer_paa` (FM-27), og byggherren i innsigelsen: `foresporsler` har én eller flere, også i en annen sak. Serveren slår opp når den ble sendt og levert, og når den ble besvart | 76 D punkt 4 og 5, 63 A endret, VS-U157 | 28 og 29. Modellen lar den følge varselet | – | Ny: visningen. **Ingen regel** |
| **Kravet** | | | | | | | |
| FM-33 | `krav.id`, `spor`, `erstatter` (:126) | står | Hele kravet i sporet. Et nytt krav erstatter det forrige. `erstatter` mangler bare på den første påberopelsen i saken, for et trekk avslutter den (P20) | P12, KA-U88 | 8, `Spor.krav` | – | `utledning/kontroller.ts:80`, `utled.ts` |
| FM-34 | Påberopelsen: kategorien, `endringsordre`, `paalegg_mottatt`, `klar_over_forholdet` (`kjerne/spor/forhold/format.ts:103`) | endres | `paalegg_mottatt` eller `klar_over_forholdet`, nøyaktig én, i alle kategorier unntatt endringsordre, som ikke har noen. Force majeure får en egen form uten underkategori når den bygges (#367). Den kan komme senere, når den avvises til da. I dag låser hovedkategorien `endring` valget til pålegget (`kjerne/spor/forhold/format.ts:40`) | P17, GR-U11, VS-U26 | `Paaberopelse.grunn`, `dato` | Nei. Ved en ny forskrift må datoen totalentreprenøren ble klar over forholdet, i dag stå som datoen for et pålegg (F78, kjørt) | `regler/forhold.ts`, `regler/vederlag.ts` |
| FM-35 | Kravposten: `id`, `betegnelse`, `beskrivelse`, `oppgjoersform`, `beloep`, `justert`, `anslag`, `kostnadsoverslag`, `pns`, `bestrider` (`kjerne/spor/vederlag/format.ts:136`) | står | `beloep` er fortsatt over 0 kr. `bestrider` kan også stå på en frist (FM-79). `pns` kan også stå på posten for rigg og drift, og på posten i endringsordren, der byggherren kan sette en annen. Ingen regel leser den (CF-29) | KA-U94, OV-U115 punkt 19–22, EO-U75 | 7, `Kravpost` | – | `krevdIVederlaget`, `regler/vederlag.ts`. Ingen regel leser anslaget og `pns` |
| FM-36 | Kravposten har ikke feltet for enhetsprisen | mangler | Én eller flere enhetspriser som tekst, for eksempel «Graving, 1 000 kr per tonn». Påkrevd når enhetsprisene er justert, ellers valgfri i den samme formen | VS-U136, #3413 | Ikke i modellen | Nei. Prisen står da bare i beskrivelsen, og det alternativet forkastet oppdragsgiver i VS-U136 | Ny: brevet. Ingen regel |
| FM-37 | Rigg og drift er ikke i formatet (`kjerne/spor/vederlag/format.ts:192`). Leseren avviser svaret på den (:612 samme fil) | mangler | En kravpost med `saerskilt: rigg_og_drift` og bare et beløp. Den har ingen oppgjørsform, for den er ikke et tilbud (OV-U115 punkt 4). Høyst én i kravet. Det samme på posten og avslaget i endringsordren (FM-67). Regnestykket i OV-U89 punkt 23 kan komme senere, men brev sendt før det, får det aldri | V6, OV-U89 punkt 6 og 17, #1724 | `Kravpost.saerskilt` | Nei. Kreves utgiftene som en vanlig kravpost, kan de ikke skilles ut igjen, heller ikke i endringsordren (EO-U49 punkt 23) | `spor/vederlag/format.ts:401` `krevdRigg`, `rammerPosten` |
| FM-38 | Fristen i kravet: `id`, `frist_id`, `nummer`, `navn`, `dager` (`kjerne/spor/frist/format.ts:100`) | står | ID-en er den samme i alle versjoner (`kjerne/spor/frist/kommando.ts:510` `fristeneSomLagres`), så FM-26 kan bygge på den | KA-U74, KA-U79 | 7, `Navn` | – | `spor/frist/*`, `server/forlengelser.ts` |
| FM-39 | `trekker` og `trekker_saerskilt` (`kjerne/spor/vederlag/format.ts:207`, `kjerne/spor/frist/format.ts:130`) | står | En ny versjon har med eller trekker hver post | Svar 36 B, OV-U115 punkt 21, VS-U88 punkt 14, M2 | 9, `Handling.krever` | – | `spor/poster/utledning.ts:119` `utelattUtenTrekk` |
| FM-40 | Utsagnet `trekk` med `gjelder` kravversjonen (:323) | står | Trekkes påberopelsen, er saken avsluttet (P20). Virkningen regnes av trekket. `utfall` er bare til teksten (FM-77) | OV-U144 punkt 2 og 3, P19 | 11 og 35, `fallerBort` | – | `utledning/bortfallet.ts` |
| FM-41 | Utsagnene `foresporsel` og `foresporselssvar` (:330) | endres | `foresporsel` har `gjelder`: det byggherren skriver at den gjelder. Den er ikke knyttet til et varsel, og kan sendes så lenge saken ikke er avsluttet eller stengt, også når dagene er krevd. Da sier brevet det, og det leses av kravene i saken. `foresporselssvar` blir `kan_ikke_beregne_dagene` med `svarer_paa` (FM-27) | 76 D punkt 4, VS-U88 punkt 3 og 7 endret | 29, `Forespoersel`. Modellen knytter den til et varsel | Nei. Hva forespørselen gjelder, er da bare i brevteksten | `spor/frist/utledning.ts` |
| FM-74 | Påberopelsen i en ny sak sier ikke hvilken sak den tar opp igjen | mangler | `tar_opp` på påberopelsen: en henvisning til trekket eller godtakelsen i den gamle saken, med datoen, og `ved`: `trekk` eller `godtatt_avslag`. I den gamle saken skrives en henvisningsrad med den nye arten `tatt_opp_i_ny_sak` | P20, OV-U151, GR-U40. SU-49 | Ikke i modellen | Nei. Byggherren ser ikke at avslaget alt er godtatt, og den gamle saken viser ikke videre | Ny: brevteksten, visningen og serveren. Ingen regel om utfallet |
| FM-75 | Kravposten og fristen i en ny sak sier ikke hvilken de var i den gamle | mangler | `tar_opp` på kravposten og fristen: en henvisning til den gamle saken med ID-en til posten. Posten får en ny ID og betegnelse. Valgfritt, for en kravpost kan være ny | P20, OV-U151. M2 gjelder bare i den samme saken | Ikke i modellen | Nei for et brev som er sendt. Det er bare historikken, også for fristen, for ingen regel verner dagene lenger (67 B) | Ny: visningen |
| FM-83 | En ny sak om et annet forhold sier ikke hvilken sak den kom fra | mangler | `fra_sak` på påberopelsen: påberopelsen i den andre saken. Den utelukker `tar_opp`, for den andre saken er ikke avsluttet av dette | GR-U40 punkt 9 | Ikke i modellen | Nei for et brev som er sendt | Ny: visningen av begge sakene |
| FM-79 | Totalentreprenøren kan ikke si at en post i endringsordren ikke lenger er bestridt, og en frist kan ikke si hvilken post den bestrider | mangler | `bestrider_ikke_lenger` på kravet: ID-ene til postene eller avslagene. `bestrider` er en liste, også på fristen (M6). Har flere bestridte poster dager for den samme fristen, gjelder kravet dem samlet ([arbeidsvalg](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074924320)) | EO-U76 punkt 1 a, EO-U75, RS-41, #3325. Ikke vedtakene om varslene | Ikke i modellen | Nei. Et krav sendt uten feltet sier det bare i begrunnelsen, og posten står som bestridt. For fristen er i tillegg én verdi nå og en liste senere to former | `utledning/bestridelsen.ts`, `oppgjoeret.ts`, `telling.ts` |
| **Svaret** | | | | | | | |
| FM-42 | `svar.gjelder`, `erstatter`, `paaberopelse`, `akseptfrist` (:203–207) | står | Svaret gjelder hele kravet som står | P12, KA-U88 | 19, `Spor.svar` | – | `utledning/kontroller.ts:99`, `utled.ts` |
| FM-43 | Svar bare på varselet: `svar.gjelder` er varselet, eller `bare_varselet` med kravversjonen (:209) | endres | Utsagnet `svar_paa_varsel`, ett for hvert varsel: ID-en til varselet, forespørselen etter 33.6.2, eller begrunnelsen for at dagene ikke kan beregnes, hva byggherren mener om det (for sent, mangler, ikke et svar, eller «ingen innsigelse» etter [VS-U178](#tidligere-svar-om-et-varsel)), og etter 34.3.3 `justering`: om enhetsprisene skal justeres. Etter 33.4 og 34.1.2 kan det sendes til et krav viser til varselet, også om et nytt varsel sendt etter kravet (D-3-svaret). `bare_varselet` faller: Viser et krav som står, til varselet, svarer byggherren i svaret på kravet. Ved en endring viser ikke kravet til varselet etter 34.1.2, så da kan det besvares for seg på vilkårene i punkt 16 (83 A, K-8) | P16 endret av VS-U178, 76 D punkt 2, V7, VS-U88 punkt 8, OV-U115 punkt 14 endret | 16, `Innhold.bh.omVarsler` | Nei, for den gamle formen slettes med FM-72. Ingen lagret sak i de faste journalene har `bare_varselet` (kjørt) | `utledning/kontroller.ts:145`, `svarkjeden` |
| FM-44 | `rettidighet.i_tide` (:143). «Kom i tide», «frafalt» og «gjelder ikke kravposten» lagres likt | endres | Hver innsigelse sier hva byggherren mener: for sent, mangler, eller begge deler. Etter 34.1.3 og 34.3.3 har den ID-en til varselet. Ellers har den bestemmelsen, for byggherren svarer samlet (76 D punkt 3 og 80 A), og da kan de mene begge deler. «Gjelder ikke kravposten» har sin egen verdi (FM-46). Skillet mellom taushet og et uttrykkelig svar følger [VS-U178](#tidligere-svar-om-et-varsel) | VS-U178, VS-U179, P12, P14, 76 D punkt 3, 77 D, 80 A, arbeidsvalg 1, #3432 | 21, `Innsigelse.forSent`. Fravær viser ikke hva brevet meddelte | Nei. Brevet sier det ene, og det lagrede svaret noe annet | [`tidligereSvar` og `meddeles`](../../../kjerne/utledning/innsigelser.ts) |
| FM-45 | Byggherren kan ikke si at varselet mangler | mangler | `mangler` som egen verdi. Grunnen skrives i begrunnelsen, for P14 har bare eksempler. Det gjør formfeilen også | P14, KA-U4 endret | 21. Modellen skiller dem ikke, og ingen regel trenger det | Nei. «For sent» og «mangler» krever ulike svar fra totalentreprenøren, og svaret sier da feil ting | Ny: brevteksten |
| FM-46 | Innsigelsen etter 33.4, 33.6.2, 34.1.2 og 34.1.3 har ett standpunkt for hele kravet (`kjerne/spor/vederlag/format.ts:683`, `kjerne/spor/frist/format.ts:348`) | endres | Innsigelsen etter 33.4, 33.6.2 og 34.1.2 står på svaret, som `innsigelser` med `poster`. Lista har hver kravpost eller frist i kravet, med én av tre ting: tallet, `gjelder_ikke` eller `ikke_skrevet`. Er ikke noe skrevet, er tallet 0. Mangler en post i lista, kan ikke svaret sendes. Innsigelsene etter 34.1.3, 34.3.3 og 33.6.1 står i svaret på kravposten eller fristen (FM-49). Gjelder innsigelsen etter 34.1.3 eller 34.3.3 ikke et varsel kravposten bygger på, har den `hjemmel` i stedet for `varsel` (83 A) | P15, 78 C, 83 A, RS-19, RS-26, LV-U78 og LV-U85 endret, svar 8 A for 34.1.3 og 34.3.3 | 25 c, `Svar` | Nei. Uten den må byggherren avslå alle postene, eller ingen. Kjørt: en slik innsigelse for én kravpost gjør i dag saken ikke forstått | `rammerPosten`, `dagerILaget`, `frosset/byggeklosser.ts` |
| FM-47 | En innsigelse kan ikke gjelde noen av varslene kravposten bygger på | mangler | Innsigelsen har ID-en til varselet. Gjelder den bare ett av varslene kravposten har etter 34.1.3, skriver byggherren ett tall for hele posten i `begrenset`, og begrunnelsen sier hva det gjelder (LD-2-samlet). Verken beløp eller dager deles. Er byggherren uenig i at posten samler flere ting, kan de avslå den, og totalentreprenøren kan sende et nytt krav med flere kravposter (LD-2-avslag) | 78 C, 76 D punkt 6, P15, RS-17 | 21 a, `bare` | Nei. Hvilket varsel innsigelsen gjaldt, er da bare i begrunnelsen | Ny: brevteksten |
| FM-48 | Utregning av hvilke innsigelser byggherren har frafalt | faller | Brevet sier ikke av seg selv at en innsigelse er frafalt eller gitt opp. Se [tidligere svar](#tidligere-svar-om-et-varsel) | VS-U178 og VS-U179 | `Kjerne.innsagt` gjelder bestemte varsler, se [avgrensningen](../vernet-2026-12-25/modell/README.md) | Ikke aktuelt | Ingen utregning av frafall |
| FM-49 | Standpunktet `beloep` har ett tall uten begrensningen (`kjerne/spor/vederlag/format.ts:227`), `rettidighet.begrenset_beloep` ett til (:145), og 0 etter 34.1.2 finnes bare i utregningen | endres | Svaret på hver kravpost har `innsigelser`, `godkjenner` og eventuelt `begrenset`: det byggherren godkjenner hvis innsigelsene etter 34.1.3 fører fram. `godkjenner` er et beløp eller en oppgjørsform (FM-56). Tallet for innsigelsen etter 34.1.2 står i den (FM-46): et beløp, eller `staar_igjen` når byggherren godkjenner en oppgjørsform og ikke et beløp, også når kravposten har fast sum. **Leddene lagres ikke.** Utfallsdelen setter dem i rekkefølgen V5, V6, den andre oppgjørsformen og V7, og med avslaget på justeringen V5, den andre oppgjørsformen, avslaget, V6 og V7. Til slutt kommer det som gjelder når ingen fører fram | 78 C, 77 D, arbeidsvalg 2, P15, RS-03 til RS-10, svar 45 A | 20 og 20 a, `Tilfeller` | Nei. Uten kravposten på hver innsigelse (FM-46) kan ikke tallene regnes ut etterpå | `beloepILaget`, `spor/vederlag/frysing.ts` |
| FM-50 | Dagene står bare i utregningen, ikke i standpunktet `dager` (`kjerne/spor/frist/format.ts:170`). `spesifisering` gjelder hele kravet, med `maatte_forstaa` per frist (:157 samme fil) | endres | Innsigelsene etter 33.4 og 33.6.2 har dagene for hver frist (FM-46). Innsigelsen etter 33.6.1 står på fristen, med dagene i `godkjenner`. Hvert tall er dagene byggherren godkjenner hvis innsigelsen og alle de neste fører fram. `godkjenner` på fristen er dagene når ingen fører fram. Rekkefølgen er V2, V4, at fremdriften ikke ble hindret, og V3 | 78 C, 76 D punkt 3, 5 og 6, P15, RS-05, RS-09, RS-26 til RS-29, #3432 | 20, `Tilfeller` | Nei. Hvilken frist og hvilken innsigelse tallet gjelder, er tapt | `dagerILaget`, `utledning/visning.ts` |
| FM-51 | Hver rad i utregningen har like mange lag (`kjerne/spor/poster/format.ts:32` `kontrollerRadene`). Fristen har plass til fem lag. Det meste i en lagret sak er fire (kjørt) | endres | Lagene faller. Antall ledd følger av innsigelsene mot kravposten | RS-08, RS-26, RS-29 | `Tilfeller` per kravpost | Nei. Kjørt: En frist med tre lag og en med ett gjør i dag saken ikke forstått | `spor/vederlag/format.ts:811`, `spor/frist/format.ts:428`, `src/lib/components/varden/svarlagene.ts` |
| FM-52 | `resultat`, `subsidiaert_resultat` og totalene i utregningen (`kjerne/spor/vederlag/format.ts:267`, `kjerne/spor/frist/format.ts:184`) | faller | Regnes av tallene og `blir_null`. Beholdes de, må en sak der de ikke stemmer, ikke forstås | #3432 punkt 3, CLAUDE.md om oppsummeringer, KA-U88 | `stemmer` | Ikke aktuelt. Beholdes de, er de et ekstra hjem for det samme | `spor/vederlag/frysing.ts:394`, `spor/frist/frysing.ts:82`, `spor/frist/format.ts:281` `dagsvarene` |
| FM-53 | `blir_null` på `beloep` og `dager` | står | Skiller at posten skal bli 0, fra et avslag. Kan bare stå sammen med 0 | EO-U73 ledd 2 | Ikke i modellen | – | `vederlagskravetErAvslaatt` |
| FM-54 | Standpunktet `hindring` (`kjerne/spor/frist/format.ts:150`) | endres | `ikke_hindret` på svaret, én gang for hele kravet. Det gir 0 dager for hver frist, og da er også tallene i innsigelsene etter 33.4 og 33.6.2 0. Gjelder det bare én av fristene, godkjenner byggherren 0 dager for den og begrunner det (KA-U80) | P15, KA-U80, VS-U88 punkt 16 og 17, RS-27, K-5 | 22, `ikkeHindret` | – | `spor/frist/frysing.ts` |
| FM-55 | Standpunktet `ikke_svar` (`kjerne/spor/frist/format.ts:144`) | endres | En merknad på fristen (FM-59), med ID-en til begrunnelsen (FM-41). Kan stå i hvert svar. I dag krever `kjerne/utledning/kontroller.ts:209` den første kravversjonen | V4 og V3, VS-U95 | Ikke i modellen | Nei, for den gamle arten ville bli en egen form | Visningen og brevteksten |
| FM-56 | Standpunktet `oppgjoersform` med `oensket_oppgjoersform` og `krever_tilbud` (`kjerne/spor/vederlag/format.ts:241`) | endres | `godkjenner` er oppgjørsformen byggherren mener gjelder, eller `oppgjoersform_avslaatt` når de avslår kravets form uten å si en annen. Svarer de også for det tilfellet at kravets form likevel gjelder, står det i `hvis_kravets_oppgjoersform`: enhetspriser, justert eller ikke (RS-31, CF-31). Godtar de ikke en fast sum, må de si hvilken form som gjelder (OV-U115 punkt 24). `hvis_kravets_oppgjoersform` er påkrevd når de mener en annen form og har en innsigelse etter 34.3.3, og utelukket når kravet er et tilbud, for da tar ikke svaret stilling til beløpet. `krever_tilbud` finnes bare når `godkjenner` ikke er kravets form | V31, RS-31, OV-U115 punkt 5, 5a, 23 og 24 | 25 e, `annenForm`. | Nei. Den er en del av svaret i FM-49 | `utenFastBeloep`, `erInnsigelseIVederlaget` |
| FM-57 | Når oppgjørsformen ikke gjelder de påløpte utgiftene, regnes det av `i_tide: false` uten beløp | mangler | Ikke et felt i svaret. Begrensningen følger av innsigelsen etter 34.1.3, også for regningsarbeid og for enhetspriser uten justering (V33, og fordi hvert ledd forutsetter at også de neste innsigelsene fører fram, VS-U165). I `utfall` i godtakelsen står den som `begrenset_av` (FM-77). Fører innsigelsen etter 34.1.2 fram, og byggherren ikke godkjenner et beløp, står det de skrev om resten, som `staar_igjen` (77 D) | V6, P15, 77 D, V33, VS-U165, RS-22, RS-28, OV-U115 punkt 23 | 25 d, `Oppgjoer.begrenset` | Nei for innsigelsen, som er i FM-46. Tilfellet der både V6 og V7 fører fram (RS-06), regnes av den | Ny: brevteksten og sammenfallet |
| FM-58 | Standpunktet `justering` er ja eller nei (`kjerne/spor/vederlag/format.ts:255`) | endres | `justert` på oppgjørsformen. At prisene bare justeres slik byggherren måtte forstå, regnes av innsigelsene etter 34.3.3 (RS-17). Aldri et beløp, og ikke noe felt for beskrivelsen nå (S8) | VS-U148, P15, RS-17, RS-23 | `Oppgjoer.begrenset` | Nei for hvilke varsler det gjelder, som er i FM-46. Feltet for beskrivelsen kan komme senere | `lagIKravposten`, brevteksten |
| FM-82 | Byggherren kan ikke både avslå at enhetsprisene justeres, og gjøre innsigelsen etter 34.3.3 i vedtakenes form | mangler | Ikke et eget felt. `godkjenner`, eller `hvis_kravets_oppgjoersform`, er enhetspriser uten justering, og innsigelsen står i `innsigelser`. Avslaget er da et eget ledd, `ingen_justering`: etter V5, og foran V6 og V7. Hva som gjelder når ingen fører fram, er da ikke sagt. Godtas svaret, justeres prisene ikke, og kom varselet etter 34.1.3 for sent, gjelder det ikke utgiftene som alt var påløpt (VS-U165, CF-21). Mener byggherren også at en annen oppgjørsform gjelder, står den foran avslaget (V31, CF-31). Det gjelder også når de krever et tilbud (81 A, D-17) | VS-U158, VS-U165, V30, V31, RS-45, RS-46 | `ingenJustering`, `ikkeSagt` | Nei. Står bare avslaget eller bare innsigelsen i svaret, er det andre i begrunnelsen | Ny: brevteksten |
| FM-59 | `rettidighet` etter 34.4 (:142) er samme art som innsigelsene | endres | `merknader` på kravposten, ved siden av innsigelsene: varselets ID og for sent eller mangler. Bare varselet etter 34.4 kan ha en merknad. Innsigelsen etter de andre bestemmelsene er aldri en merknad, for den hindrer sammenfall (P12). En merknad hindrer det ikke. For brevets ordlyd uten ny merknad gjelder [VS-U179](#tidligere-svar-om-et-varsel) | VS-U179, V8, SU-04, RS-20, OV-U115 punkt 25 endret | 25 a. `merknaden_hindrer_ikke` i [Bevis3.lean](../vernet-2026-12-25/modell/Bevis3.lean) | Nei. Det blir to former for det samme, og «mangler» kan ikke sies | `erInnsigelseIVederlaget`, `spor/vederlag/frysing.ts` |
| FM-60 | Standpunktet `forhold` og `rettidighet` etter 32.2 | endres | Ett svar for hele saken: høyst én innsigelse etter 32.2, med bestemmelsen og ikke et varsel, og `godkjenner`. Mener byggherren at ett av varslene kom i tide, har de ingen innsigelse (K-6) | P12, V1, svar 31 B og 80 A | 30, `Standpunkt` | Nei, for FM-44 og FM-49 gjelder også her | `spor/forhold/utledning.ts` |
| **Beslutningsgrunnlaget** | | | | | | | |
| FM-61 | `beslutningsgrunnlag.sammenfall` (:175) | endres | `godkjenner_hele_kravet`, ja eller nei, og alltid med. Er det ja, kan svaret ikke ha en akseptfrist. Sammenfallet er noe annet, for det avhenger av de tidligere godtakelsene, og regnes. Må det nye svaret godtas, sier brevet det (FM-78) | P12, SU-10, SU-17a, MM-U60 punkt 3, HF-U23 | 39, `stemmer`, `Spor.fulltSamsvar` | Nei. Akseptfristen bygger på det | `utledning/utfylling.ts:244`, `aksepten.ts:37`, `regler/akseptfrist.ts:21`, `spor/forhold/frysing.ts:116`, `kommandoer/nyttelast.ts:689`, visningen og Varden |
| FM-78 | Svaret sier ikke at totalentreprenøren må godta det, når de har godtatt et annet svar på det samme kravet | mangler | `maa_godtas_paa_nytt`, bare når `godkjenner_hele_kravet` er ja | P12, [F4](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074012320), SU-10 | 40, `Spor.harGodtatt` | Ja. Det kan regnes av journalen. Men brevteksten er frosset, og bør lages av feltet | Ny: brevteksten. Ingen regel |
| FM-62 | `beslutningsgrunnlag.linje` (:174) | faller | – | #3432 punkt 4 | Ikke i modellen | Ikke aktuelt | Feltet leses bare av tester |
| FM-63 | `beslutningsgrunnlag.innsigelser_lest_med` (:178) | faller | Utfallet følger siste svar. En tidligere innsigelse følger ikke med. Et registrert svar har ingen virkning | VS-U178, P12, MM-U60 punkt 3 og 11 endret, KA-U52 endret | 19, `Spor.etterBh` | Ikke aktuelt. To svar i de faste journalene har feltet | `leser.ts:314`, `kommandoer/handlinger.ts:291`, `frosset/standpunkt.ts` |
| FM-64 | `virkninger`, `upaavirket` og `uten_virkning`: laget hvert standpunkt står i (:165–173) | faller | Lagene faller. Leddene i FM-49 og FM-50 regnes ut for hver post. Et lag for hele svaret passer ikke når postene har ulike innsigelser | P15, OV-U32 | `Tilfeller`, `Innsigelse.plass` | Nei. Må endres sammen med FM-46 | `kontrollerRadene`, brevteksten, `svarlagene.ts`, `lesing.ts` |
| FM-65 | `regelversjon` og `varslingsplikt` (:163, :176) | står | – | B-13, GR-U12, MM-U50 | Ikke i modellen | – | `spor/forhold/tekst.ts:178`, `spor/forhold/frysing.ts:116` |
| **Godtakelsen** | | | | | | | |
| FM-66 | Utsagnet `aksept` med `gjelder` svaret og `regelversjon` (:324) | står | Gjelder hele svaret, med innsigelsene, også etter 32.2. Å godta innsigelsen er ikke et eget utsagn. Godtakelsen av avslaget på forholdet avslutter saken (P20). `utfall` kommer i tillegg (FM-77). `foerst_gitt` (FM-10) når den ble gitt i et dokument | P12, KA-U92, SU-06, SU-34 | 34 og 38, `Handling.godtar`, `godtarAvslaget` | – | `utledning/aksepten.ts`, `godtattavslag.ts` |
| FM-77 | Godtakelsen og trekket sier ikke hva de fører til | mangler | `utfall`: for hver kravpost og frist det som var `krevd`, det som er `godtatt`, som er det første leddet, og alle innsigelsene i svaret på posten, med varselet eller bestemmelsen, for hele svaret er godtatt. Ellers har utfallet nøyaktig én av tre andre former: at et krav er trukket, at forholdet er tapt etter 32.2, eller at saken er avsluttet, med kravene som faller bort. `betinget` når forholdet ikke er avklart. Kolonnen «Gitt opp» tas ikke med (se «Utfallet i brevet»). Utfallsdelen regner det før brevet låses | [F1 og F5](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074012320), P12, P20, MM-U50. Arbeidsvalg i bestillingen | Regnes av `Kjerne`. Ikke lagret | Nei for teksten: Den samme godtakelsen kan bety 400 000 kr eller 0 kr når brevet leses alene. Utfallet selv er ikke tapt | Ny: brevteksten, tabellen og kontrollen i CI. **Ingen regel** |
| **Endringsordren** | | | | | | | |
| FM-67 | Utsagnene `endringsordre`, `post` og `avslag` (:396–439) | endres | `saerskilt` får `rigg_og_drift` på posten. Utsagnet `endringsordre` får `paalegger_endring`, påkrevd når ingen av sakene gjelder en endring (EO-U71, #3288), og `gjelder_ogsaa` (FM-81). Fristen er den samme formen som i kravet, med `frist_id`, `nummer` og `navn`, for to frister kan hete det samme. `fradrag` og `overslag` står som i dag: et fradrag uten beløp har ingen kravposter, og bare regningsarbeid har et overslag. `avslag.gjelder` er kravposten, og `saerskilt` faller der, for den særskilte posten er en kravpost (FM-23) `pns` på posten (FM-35). | EO-U49, EO-U77 | 43, `Ordre`. Vederlaget og avslaget er ikke i modellen | Nei for `avslag`. `paalegger_endring` må være med før den første endringsordren: Uten den gir brevet et pålegg byggherren ikke har valgt. Ja for resten | `utledning/endringsordre.ts`, `spor/frist/utledning.ts` |
| FM-68 | Leseren avviser en endringsordre som ikke er et brev fra løsningen (`kjerne/format/leser.ts:797`) | mangler | En egen hendelsestype for endringsordren på papir i EO-saken: datoen den ble sendt, dokumentkoden i brevet, vedlegget, godkjenningen av registreringen (begge påkrevd, EO-U49 punkt 51 og 52), og de samme utsagnene som i en sendt endringsordre. Datoen på raden er dagen den ble godkjent. Den virker, så den er ikke et dokument | P7, EO-U49 punkt 51–58, LV-U45, EO-U77 | 2, `Ordre.paaPapir` | Ja for formen. Men skjemaet må kunne ta den imot før den første ekte saken (#3000) | `utledning/endringsordre.ts`, `server/kommandoer.ts:867` |
| FM-81 | Endringsordren kan ikke si at den også gjelder en sak den ikke stenger | mangler | `gjelder_ogsaa`: sakene den gjelder, men ikke stenger, med det sakene kalles (M4) og hvorfor: `avsluttet`, eller `bestrider` når saken bestrider en post endringsordren ikke sier noe om. Uten virkning på saken | EO-U78, EO-U49 punkt 57, SU-50c, N54 | Ikke i modellen | Nei. Endringsordren kan ikke rettes | Ny: visningen av begge sakene |
| FM-69 | `post.gjengir`: hendelsen med enigheten posten gjengir (:414) | endres | Bare svaret eller godtakelsen i et brev kan være den. Navnet «enighet» i teksten følger «sammenfall» | P1, EO-U77 punkt 2 | Ikke i modellen | Ja. ID-en er entydig | `spor/frist/utledning.ts:302`, `frosset/brevtekst.ts:925` |
| FM-70 | Utsagnet `bestridelse_av_utsagn`, hendelsen `henvisning_fra_sak` og `sak_opprettet` (:442, :847, :853) | endres | `bestridelse_av_utsagn` kan også ha `ubesvart`: kravene en endringsordre på papir ikke svarte på. `utsagn` er da ikke påkrevd (N11 c, C10), men én av de to er det. `staar` beholdes: postene som står bak et avslag. EO-saken må også ta imot innlegg (EO-U49 punkt 58), som `utledning/endringsordre.ts:118` avviser i dag | EO-U54, EO-U49 punkt 6, 35, 58 og 71 | Ikke i modellen | Ja, sammen med FM-68 | `utledning/bestridelsen.ts`, `koe_api.skriv_hendelse` |
| **Partene og versjonen** | | | | | | | |
| FM-80 | Raden har bare avsenderen. Saksbehandleren og tidspunktet for godkjenningen står bare i tabellene for godkjenningen | mangler | `godkjenning` i raden: ID-en til saksbehandleren og godkjenneren, og når svaret ble lagt fram og godkjent (M2). Også på endringsordren på papir. Serveren stempler den, og kommandoen kan ikke ha den. Den kontrollerer at de to er ulike personer. Bekreftelsen av fullmakten hører til godkjenningshistorikken | GFK-U34 punkt 5 og 6 | Ikke i modellen | Nei. Raden kan ikke endres | Ny: brevet og historikken |
| FM-71 | Leseren krever at krav og varsel er fra totalentreprenøren og svar fra byggherren (`kjerne/format/leser.ts:438` `PART_FOR_UTSAGN`, `:618`) (kjørt) | står | Se «Byggherrens egne varsler og krav» | #2714, OV-U127 punkt 3, 34.3.2 | Ikke i modellen (`Innhold.te`, `Innhold.bh`) | Ja. Et nytt format kan åpne for det, og ingenting i de gamle radene er tapt | `leser.ts` |
| FM-72 | Format 1–5 leses, og `REGELVERSJON_VS_U98` skiller eldre svar (:70, `kjerne/utledning/kontroller.ts:48`) | endres | Ett nytt format som er det eneste som leses. Format 1–5 og grenen for eldre svar slettes ved den samlede omleggingen av testsakene. Dette er et mål før første ekte sak. For utrulling mellom TS-utgivelser gjelder [B-10](../../plans/vedtak.md#b-10) | B-17, B-10, #3432 punkt 4 | Ikke i modellen | Ikke aktuelt. Etter første ekte sak må hvert format leses for alltid | `leser.ts:1154` `lesJournal`, `utledning/kontroller.ts:252` |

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
| **Å vise til et eldre varsel, bytte av varsel, og retting av datoen** (FM-28) | **Nei** | 76 D punkt 2 og punkt 11 i VS-U146 gir totalentreprenøren det korte brevet. Et nytt krav erstatter det ikke, for da kan svaret de har fått, ikke lenger godtas |
| **At parten ber om å få et dokument som brev** (FM-15), og **at en post ikke lenger bestrides** (FM-79) | **Nei** | Uten feltene står det bare i teksten i brevet, og løsningen kan ikke vise det |
| Regnestykket for rigg og drift (#1724) | Ja | Beløpet, som er kravet uansett (OV-U89 punkt 20), og hva slags post det er, er med fra starten. **Et brev som er sendt før regnestykket bygges, får det aldri** |
| Byggherrens egne krav (#2714) | Ja, når løsningen avviser dem til da | Hvem som har sendt brevet, og hvem som varslet i et dokument, er med fra starten. Byggherrens varsel i et dokument kan da brukes senere |
| Force majeure (#367) | Ja, når løsningen avviser den til da | Den er en egen form uten underkategori. Den venter, og kravet sendes utenfor løsningen til da ([8090686451](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090686451)) |
| Merkingen, oppgitt senere på et dokument den andre parten la til (FM-73) | Ja | LV-U45 lar avsenderen oppgi den senere. Ingenting i et sendt brev mangler |

De tre siste formene er prøvd som typer i [`proeven/senere.ts`](proeven/senere.ts), unntatt merkingen: Et krav og et svar sendt i dag er fortsatt gyldige etterpå.

**Rekkefølgen** står i [byggestegene](byggestegene.md). Typene for hele formatet avgjøres før steg 1a, også [leddene i svaret](#leddene-i-svaret). Hvert steg bygger lesing og skriving av formene forløpet trenger.

## Prøvd som typer

`node proeven/formatkontroll.ts` leser forløpene og tabellene fra vedtaksgrenen (`5b4ecb629`, #3519) og stopper hvis én av dem ikke finnes som data. Typene kontrolleres med `tsc --strict`.

| Hva | Resultat (kjørt 26.12) |
| --- | --- |
| Forløpene i `forloep.md` og `forloep-codex.md` | 99 av 99 og 10 av 10 |
| Radene SU, RS, GP og VF i `tabeller.md` | 161 av 161. Sju RS-rader, SU-39a og GP-31 er utgått og har ingen data |
| Forløp for 76 D, 77 D og 78 C (D), for funnene fra Codex (CF), for leddene i svaret (LD), for den samlede kontrollen (K) og for 82 B og 83 A (I) | 22, 35, 11, 12 og 9 forløp, 0 feil |
| Alle innsigelsene samtidig, for hver oppgjørsform byggherren kan mene gjelder, med og uten et krav om tilbud (81 A), når de frafaller pålegget (82 B), og når kravposten ikke bygger på noe varsel (83 A) | 46 svar, 0 feil |
| Et varsel, en henvisning til et varsel, en forespørsel eller et svar bare på et varsel tas bort fra forløpet. Utfallet skal være det samme (76 D punkt 2) | 159 kontroller, 0 ulike |
| Det løsningen viser om en forespørsel: om dagene var krevd før, hvor og når den ble besvart, og kravet når totalentreprenøren ikke har sagt at de svarer | 16 forespørsler, 0 ulike |
| Hver henvisning treffer riktig sak, hendelse og element, kravet viser til alle varslene om årsaken i saken, en innsigelse mot hele kravet sier noe om hver post, og intet tall er bedre enn det neste | 0 feil. Radene og forløpene som ikke kan sendes, avvises |
| Utfallet regnet rett av formatet, mot tabellene, og dagene de kan forsere for (VF) | 116 rader, 0 ulike |
| `utfall` i godtakelsen og trekket, skrevet for hånd, mot det som regnes av kravet og svaret | 124 brev, 0 ulike. Utfallet etter godtakelsen sier det samme, også når byggherren krever et tilbud |
| Tallene i svaret, mot kolonnen «Tallene i svaret» i tabellene, 76 D og 78 C | 102 svar, 0 ulike. 30 er lest direkte av tabellen |
| Dagene i fristen og fullmakten, dag for dag, også på papir og for en avsluttet sak (EO-U77, EO-U78) | 19 dager, 0 ulike |
| Historisk prøve av beregnet frafall, [utgått ved VS-U178](proeven/README.md) | 20 svar, 0 ulike |
| En feil lagt inn for hver ny regel, i samme kjøring | 105 av 105 fanget |
| En regel slått av i kontrollen av kravet og svaret, eller endret i `ledd.ts`, én om gangen (kjørt utenfor repoet) | 37 av 37 og 16 av 16 fanget før den samlede kontrollen, og 15 av 15 for reglene som kom til i den |
| Former som sier to ting, eller mangler noe brevet må si ([`umulig.ts`](proeven/umulig.ts)) | 65 av 65 er typefeil |
| Par som bare skiller seg i én opplysning | 10 av 10 har ulik form |

**Hva det ikke viser:** Dataene er skrevet av de samme øktene som formatet. En annen kan ha lest et forløp annerledes. `godkjenner_hele_kravet` er satt etter det kontrollen regnet, ikke lest av forløpene. De frosne brevfeltene (FM-09), forseringssaken og hvordan skjemaet fyller ut dataene er ikke med. SU-51 til SU-53 er bare uttrykt, ikke regnet. `bestrider_ikke_lenger` har form, men ingen data. Når to utsagn i én endringsordre erstatter det samme fradraget, kontrolleres det ikke at de sammen er lov (EO-U72).

## Leddene i svaret

Et ledd er det byggherren godkjenner når standpunktet i leddet og alle de neste fører fram, og de foran ikke gjør det.

**Byggherren skriver hvert tall selv, ett for hver innsigelse på hver kravpost og frist** ([78 C](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089001897)). Verken dager eller beløp deles.

*Eksempel (D-5):* 14 dager er krevd. Byggherren mener at 4 av dem skyldes et annet forhold som det ikke er varslet om (33.4), og at svaret om 6 andre kom for sent (33.6.2). Ellers godkjenner de alle.

| Hva som fører fram | Det byggherren skriver | Hvor |
| --- | --- | --- |
| Begge | 4 dager | `poster` i innsigelsen etter 33.4 |
| Bare den etter 33.6.2 | 8 dager | `poster` i innsigelsen etter 33.6.2 |
| Ingen | 14 dager | `godkjenner` på fristen |

Hva som gjelder hvis bare innsigelsen etter 33.4 fører fram (10 dager), er ikke et tall i svaret. Det kan stå i begrunnelsen. Er de 4 dagene blant de 6, skriver byggherren 8 og 8 i stedet for 4 og 8 (D-6). Løsningen legger ikke sammen, så den kan ikke trekke fra de samme dagene to ganger.

*Eksempel (LD-2):* Totalentreprenøren krever 120 000 kr for betongen og 80 000 kr for armeringen, som to kravposter for nedsatt produktivitet. Byggherren mener at varselet om betongen etter 34.1.3 kom for sent, og at det ble varslet for sent om armeringen etter 34.1.2.

| Hva som fører fram | Betongen | Armeringen | Til sammen |
| --- | --- | --- | --- |
| Innsigelsen etter 34.1.2, og den etter 34.1.3 | 40 000 kr. Den etter 34.1.2 gjelder ikke betongen | 0 kr | **40 000 kr** |
| Bare den etter 34.1.3 | 40 000 kr | 80 000 kr | 120 000 kr |
| Ingen | 120 000 kr | 80 000 kr | 200 000 kr |

Sier ikke byggherren noe om betongen for innsigelsen etter 34.1.2, er tallet 0 der også, og til sammen 0 kr (LD-2-ikke-skrevet).

| Det byggherren oppgir | Feltet | Når |
| --- | --- | --- |
| Innsigelsen mot forholdet | `innsigelser` på svaret, med `hjemmel` og `mener`, uten et tall | 32.2 |
| Innsigelsen mot hele kravet | `innsigelser` på svaret, med `hjemmel`, `mener` og `poster`. Etter 33.6.2 også `foresporsler`, med alle den gjelder (K-1) | 33.4, 33.6.2 og 34.1.2 |
| Det den betyr for hver kravpost eller frist | `dager`, `beloep` eller `staar_igjen`, og ellers `gjelder_ikke` eller `ikke_skrevet` | For hver post i kravet |
| Innsigelsen mot ett varsel | `varsel` og `mener`, eller `hjemmel` og `mener` når kravposten ikke bygger på varselet (83 A) | 34.1.3 og 34.3.3 |
| Innsigelsen mot dagene i kravet | `hjemmel`, `mener` og `godkjenner` på fristen | 33.6.1 |
| At fremdriften ikke ble hindret | `ikke_hindret` på svaret, én gang for alle fristene | Bare fristen |
| Det de godkjenner når ingen av dem fører fram | `godkjenner` | Hver kravpost og frist |
| Det de godkjenner når varselet etter 34.1.3 kom for sent | `begrenset` | Når kravposten har den innsigelsen og svaret er et beløp |

**Godkjenner byggherren en oppgjørsform og ikke et beløp,** er leddet formen som gjelder da, uten det de senere innsigelsene tar bort. Fører innsigelsen etter 34.1.2 fram, står det igjen som byggherren skriver med ord (LD-3), også når kravposten har fast sum og de mener at det er regningsarbeid (D-15). Et beløp kan de ikke skrive der, for da tar ikke svaret stilling til beløpet (OV-U115 punkt 24, arbeidsvalg fra orkestratoren). Vil de godkjenne et lavere fast beløp, svarer de med det beløpet. Skriver de ikke noe, er kravposten tapt.

**Begge deler:** Mener byggherren at varselet kom for sent, og at noen av dagene ikke er varslet i det hele tatt, er det én innsigelse med ett tall: det som gjelder når begge fører fram (D-14). Det samme gjelder to forespørsler der den ene ble besvart for sent og den andre ikke er besvart (D-9). Gjelder forespørslene hver sin frist, viser svaret til begge, og begrunnelsen sier hvilken frist hver av dem gjelder (K-1).

**For rigg og drift skriver byggherren alltid et tall** (OV-U89 punkt 17, OV-U152 og VS-U165). De kan ikke svare med regningsarbeid og ord (K-7).

**Mener byggherren at en kravpost med justerte enhetspriser er regningsarbeid, og har de innsigelsen etter 34.3.3,** sier svaret også hva som gjelder for enhetsprisene hvis kravets oppgjørsform likevel gjelder (OV-U115 punkt 23, RS-31).

**Krever byggherren et tilbud,** er det de godkjenner først, ikke kravets oppgjørsform (OV-U115 punkt 5a). Svaret sier likevel hva det sene varselet etter 34.3.3 fører til, også når de mener at kravposten er regningsarbeid ([81 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089715637), D-17 og D-17-regning). Kravposten er ikke gjort opp når totalentreprenøren godtar svaret.

**Skjemaet fjerner aldri byggherrens mulighet til å gjøre innsigelsen** (81 A, 82 B og 83 A). Det gjelder også når byggherren mener at totalentreprenøren krever noe som skulle vært varslet, uten å si det ([VS-U167](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090347303)). Skjemaet spør ikke om innsigelsen da, men byggherren kan legge den til. Partene avgjør om den fører fram. Det er prøvd i 46 svar med alle innsigelsene kravposten eller fristen kan ha.

Valgene byggherren gjør:

| Stedet | Før | Nå |
| --- | --- | --- |
| Krav om tilbud, og nei til justeringen | Innsigelsen etter 34.3.3 sto i svaret, men uten følge | Svaret sier følgen (D-17) |
| Krav om tilbud, og regningsarbeid i stedet for justerte enhetspriser | Svaret ble avvist når det sa hva som gjelder hvis enhetsprisene likevel gjelder | Tas imot (D-17-regning) |
| Frafall av pålegget (punkt 32.3 første ledd c) | Kunne ikke stå i det samme svaret som innsigelsen etter 32.2 (GR-U41 punkt 2) | Frafallet er subsidiært ([82 B](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089885017)). Forholdet er ikke avklart. Godtar totalentreprenøren svaret, er retten tapt (I-1 og I-1-godtatt). Uten innsigelsen virker frafallet som før |

Innsigelsen når totalentreprenøren har beskrevet kravet annerledes ([83 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089945476)):

| Bestemmelsen | Slik totalentreprenøren har beskrevet det | Hva byggherren kan si | Prøvd i |
| --- | --- | --- | --- |
| 32.2 | Totalentreprenøren påberoper ikke en endring | At det er en endring, og at varselet mangler eller kom for sent | I-4 |
| 33.4 og 33.6.1 | Trengs i alle krav om fristforlengelse | Som før | RS-05 |
| 33.6.2 | Svaret på forespørselen er alltid ventet når byggherren har spurt. Forespørselen kan stå i et dokument, for eksempel en e-post | At svaret mangler eller kom for sent. De viser til forespørselen, med datoen de oppgir. Partene avgjør om e-posten er nok (VS-U156) | I-6 |
| 34.1.2 | De påberoper en endring | At varselet mangler eller kom for sent, i svaret på kravet eller på varselet for seg | I-3 og K-8 |
| 34.1.3 | Kravposten er ikke krevd særskilt | Det samme, med beløpet de godkjenner hvis innsigelsen fører fram | I-2 og I-5 |
| 34.3.3 | Kravposten har enhetspriser, og totalentreprenøren sier ikke at de er justert | Det samme, uten et beløp. Ikke mot en fast sum eller regningsarbeid | I-7 og I-7-fast-sum |
| 34.4 | – | Merknaden bare når kravposten er krevd som regningsarbeid, som før | F36 |

Gjelder innsigelsen et varsel kravposten bygger på, viser den til varselet, og ellers til bestemmelsen.

Dette står: Viser et krav til varselet, står innsigelsen i svaret på kravet og ikke i et svar bare på varselet (punkt 16).

**Kontrollen før sending:**

- En innsigelse mot hele kravet sier noe om hver kravpost eller frist, og gjelder minst én.
- Ikke noe tall er bedre for totalentreprenøren enn det neste, eller enn kravet. Mener byggherren at fremdriften ikke ble hindret, må tallene foran derfor være 0.
- Innsigelsen etter 33.6.2 viser til minst én forespørsel, i et brev eller et dokument.

**Bestrider kravet en endringsordre,** skriver byggherren hva det skal bli til sammen, for dager og for beløp. *Eksempel (LD-9):* Endringsordren gir 10 dager, og kravet er at det skal bli 15. Fører begge innsigelsene fram, skriver de 0. Det er et avslag, og de 10 står (EO-U73).

## Det som falt bort

**Med 78 C,** sammenlignet med formatet på `1a0543f`:

| Det som falt bort | Hvorfor |
| --- | --- |
| `deler`, med `varsler`, `krevd`, `godkjenner` og `begrenset` | Byggherren skriver tallet for hver kravpost |
| `staar_fra_foer`, og kontrollen mot endringsordren | Tallet er det beløpet skal bli, som for dager |
| Ni kontroller av delene, og utregningen av leddene av dem | Det er ikke noe å regne ut |
| `kravet_tapt` i svaret | Godkjenner byggherren en oppgjørsform, og skriver de ikke hva som står igjen, er kravposten tapt |
| Regelen om at byggherren må fordele beløpet når innsigelsen bare gjelder ett av varslene | De skriver ett tall |

**Til gjengjeld kom** `poster` i innsigelsen mot hele kravet, `gjelder_ikke`, `ikke_skrevet` og `for_sent_og_mangler`. Typene er 271 linjer uten kommentarene, mot 288. Det enklere er at løsningen ikke regner ut noe av det byggherren skriver.

**Med 76 D og 77 D,** sammenlignet med formatet på `8e8a3b1`:

| Det som falt bort | Hvorfor |
| --- | --- |
| `deler` og `staar_fra_foer` for dager, og `begrenset` på fristen | Byggherren skriver tallet for hver innsigelse |
| ID-en til varselet etter 33.4 på hver frist, og etter 34.1.2 på hver kravpost | Kravet viser til alle |
| ID-en til varselet i innsigelsen etter 33.4, 33.6.1 og 34.1.2 | Byggherren svarer samlet |
| Varselet i forespørselen, og `om_varsel` i innsigelsen etter 33.6.2 | Forespørselen sier med ord hva den gjelder |
| Varselet etter 33.6.2, med `svarte` | Svaret er kravet eller begrunnelsen, som har `svarer_paa` |
| `forespoersel_om_dagene` med `svar` og `dager`, kopiert fra en annen sak | Partene viser selv til forespørselen |
| Byttet av varsel som svar på forespørselen, og bytte av varsel etter 33.4 og 34.1.2 | `viser_til_varsel` endrer ikke noe |
| Regelen om at dagene ikke alt er krevd, oppslaget i de andre sakene, og rekkefølgen på samme dag | Forespørselen tas alltid imot i en åpen sak |
| 20 av forløpene, som bare prøvde dette | – |

**Til gjengjeld kom** `viser_til_varsel`, `kan_ikke_beregne_dagene`, `svarer_paa` på kravet, `staar_igjen`, og bestemmelsen med tallet i innsigelsen. Det som er enklere, er at ingen regel må finne ut hvilket varsel dagene eller forespørselen hører til, og at serveren ikke lenger må lese de andre sakene før en forespørsel sendes.

**Beholdt:** Varselet etter 33.6.1 står fortsatt på hver frist. Raden V3 er ikke endret, og to frister kan være krevd hver sin gang: 14 dager for overtakelsen på e-post 1. mars, og 5 dager for en delfrist først i kravet 20. mars.

<a id="de-seks-svarene-som-ble-endret"></a>
### Rettet etter den samlede kontrollen

Funnene fra [Codex](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089529359) (C) og [Gemini](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089529564) (G). Hvert av dem er først kjørt mot formatet før rettingen, og alle stemte.

| Funnet | Rettet slik | Prøvd i |
| --- | --- | --- |
| C1 og G4: innsigelsen etter 32.2 mot ett av flere varsler ga tap | Byggherren svarer samlet (80 A). Innsigelsen har ikke noe varsel | K-6 og K-6-innsigelsen |
| C3 og G1: et krav i en annen sak ble vist som «ikke besvart» | Kravet vises | N74 og D-9 |
| C4: innsigelsen etter 34.3.3 kunne også være en merknad | Bare 34.4 kan være en merknad. Etter 32.2 og 33.6.1 er det en typefeil | RS-23 med en feil, og `umulig.ts` |
| C5: to forespørsler ble til én | Svaret viser til begge. Feilen var i byggeren for prøvedataene. Typen tillot to | K-1 |
| C6 og G6 a: varselet i et kort brev ble ikke knyttet til kravet | Kravet bygger på det fra brevet er sendt | K-2-svaret, K-2-datoen og K-2-senere |
| C7: regningsarbeid uten tall for rigg og drift | Avvises | K-7 |
| C8 og G6 b: regningsarbeid og innsigelsen etter 34.3.3, uten svar om enhetsprisene | Kontrollen i `kansendes.ts` avviser det. `formatkontroll.ts` gjorde det fra før | Forløp 18 i `forloepene.ts` og modellen |
| G2: begrensningen etter 34.3.3 forsvant når byggherren krevde et tilbud | Svaret sier hva det sene varselet fører til (81 A) | D-17, D-17-regning og forløp 14 i `forloepene.ts` |
| G6 c: et trukket krav ble vist som krevd før | Leses av det som var krevd da forespørselen ble sendt | K-4 |
| G6 d: hindringen kunne gjelde én frist | Den står på svaret | K-5 og `umulig.ts` |

**Funnet underveis:** Formatet tok imot et bytte til et varsel som er sendt etter kravet. Det avvises nå (punkt 17, K-3). To andre svar ble også avvist da: frafallet av pålegget sammen med innsigelsen etter 32.2, og byggherrens svar på et varsel etter 34.1.2 ved en endring (K-8). De tas imot etter 82 B og 83 A.

### Rettet etter 82 B og 83 A

| Regelen | Før | Nå |
| --- | --- | --- |
| 82 B: innsigelsen etter 32.2 og frafallet av pålegget | Avvist etter GR-U41 punkt 2 | Tas imot. Et subsidiært frafall gjør ikke forholdet avklart |
| 83 A: innsigelsen etter 32.2 når totalentreprenøren ikke påberoper en endring | Avvist, for påberopelsen har ikke noe varsel | Tas imot |
| 83 A: innsigelsen etter 34.1.2 ved en endring, og svaret på et slikt varsel for seg | Avvist (V5) | Tas imot |
| 83 A: innsigelsen etter 34.1.3 mot en kravpost som ikke er krevd særskilt | Kunne ikke skrives, for innsigelsen måtte vise til varselet | `hjemmel` i stedet for `varsel` |
| 83 A: innsigelsen etter 33.6.2 når forespørselen står i et dokument | Avvist (71 B og VS-U156) | Tas imot. Innsigelsen viser til dokumentet, med datoen byggherren oppgir. Den endrer ikke datoen totalentreprenøren har oppgitt |
| VS-U167: innsigelsen etter 34.3.3 mot enhetspriser totalentreprenøren ikke sier er justert | Kunne ikke skrives | Tas imot. Mot en fast sum eller regningsarbeid avvises den fortsatt |
| `begrenset_av` i utfallet | Bare ID-ene til varslene | Varselet eller bestemmelsen, som i `innsigelser` |

**[Fem setninger](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089945476) går ut av vedtakene**, fordi de følger av andre regler. Utfallet i formatet er det samme, og henvisningene gjelder nå regelen de følger av.

<a id="det-76-d-ikke-avgjoer"></a>

### Det 76 D og 77 D ikke avgjorde

De to forløpene er avgjort som [arbeidsvalg 1 og 2](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8088403261) fra orkestratoren, og er ikke ordene til oppdragsgiver: Byggherren kan mene både at varselet kom for sent og at det mangler, med ett tall (D-14). De kan skrive med ord hva som står igjen av en kravpost med fast sum som de mener er regningsarbeid (D-15).

## Forespørselen

**Forespørselen etter 33.6.2 er et brev der byggherren skriver hva den gjelder** (76 D punkt 4). Ingen regel hindrer den i en åpen sak, og ingen regel hindrer innsigelsene etter 33.6.1 og 33.6.2 (67 B og 71 B). Formatet har bare det partene sier, og det løsningen viser.

> **Merknad 1.1.2027.** Etter [VS-U183](../../plans/vedtak.md#vs-u183) legges en forespørsel fra en annen sak til som dokument i den nye saken. Der tabellen sier «en annen sak» (N49, N53, N74 og D-9), gjelder det dokumentet.

| Regelen | I formatet |
| --- | --- |
| Byggherren kan be om dagene så lenge saken ikke er avsluttet eller stengt | Utsagnet `foresporsel` med `gjelder` (FM-41, D-13) |
| Er dagene alt krevd, sier brevet det, og løsningen viser hva punkt 33.6.2 sier | Ikke et felt. Det leses av kravene i saken (D-7). Er kravet trukket, er dagene ikke krevd (K-4) |
| Totalentreprenøren sier om brevet svarer på en forespørsel, også fra en annen sak | `svarer_paa` på kravet, eller på `kan_ikke_beregne_dagene` (N49, N53) |
| Sier de det ikke, viser løsningen kravet, og ikke at svaret mangler | Ikke et felt. Det er det første kravet etter forespørselen, i saken (D-8, N64), eller i en annen sak der byggherren har vist til den. I den andre saken vises det med en gang (N74) |
| Mener byggherren at svaret mangler eller kom for sent, skriver de dagene | Innsigelsen etter 33.6.2, med `foresporsler` og dagene for hver frist. Forespørslene kan stå i en annen sak (D-9) eller i et dokument (I-6) |
| Løsningen viser når forespørselen ble sendt og levert, og når den ble besvart | Sendt står på brevet. Levert leses av kvitteringen ([under](#når-forespørselen-ble-levert)). Besvart er det første brevet eller dokumentet som sier at det svarer |

*Eksempel (N63):* 11 dager er krevd. Byggherren spurte om dagene for steinen, og svaret kom for sent. De skriver 5 dager hvis innsigelsen fører fram, og ellers 11. Begrunnelsen sier at 6 av dagene gjelder steinen.

**Et varsel kan fortsatt ikke være senere enn et krav som viser til det** (P17). Et nytt krav kan ikke gi varselet en annen dato.

### Når forespørselen ble levert

> **Merknad 1.1.2027.** Etter [VS-U183](../../plans/vedtak.md#vs-u183) vises leveringen bare i saken forespørselen er sendt i. Oppslaget i den andre saken bygges ikke.

**Tidspunktet kan leses uten å lagres i brevet.** Lest i koden, ikke kjørt:

- `koe.leveringskvittering` har en rad når referansen til brevet står i prosjekthotellet. Raden endres ikke. `lesOppdrag` i `server/lager.ts` leser den allerede som `levert`, og saken gir den til visningen.
- Står forespørselen i en annen sak, har `svarer_paa` eller innsigelsen ID-en til saken og brevet. `lesOppdrag` leser bare én sak, så **serveren må slå opp i den andre saken i tillegg**, med den samme tilgangskontrollen (steg 5).
- Er brevet ikke levert ennå, er verdien tom, og da vises bare når det ble sendt.
- Tidspunktet hører til visningen. Brevet og PDF-en er frosset, og viser når forespørselen ble sendt.

## Den nye saken om det samme forholdet

> **Merknad 1.1.2027.** Etter [VS-U183](../../plans/vedtak.md#vs-u183) legger parten varselet eller forespørselen fra den gamle saken til som dokument i den nye, og oppgir datoen. Henvisningene med `sak` til et varsel eller en forespørsel (FM-20, FM-21, FM-27, FM-76 og FM-84) bygges ikke. Navnene på koblingen mellom sakene er `opprettet_fra_sak` i den nye saken og `ny_sak_opprettet` i den gamle, og ikke `tar_opp`, `fra_sak` og `tatt_opp_i_ny_sak` (oppdragsgiver 1.1, svar 1 A, [8275805076](https://github.com/khjohns/endringsmeldinger/issues/3670#issuecomment-8275805076)).

Trekker totalentreprenøren påberopelsen, eller godtar de avslaget på forholdet, er saken avsluttet, og forholdet tas opp i en ny sak (59 B, OV-U151 og punkt 20 i VS-U146). **Alt under må være med før den første ekte saken,** for et sendt brev kan ikke få det senere.

| Det som følger med, eller vises | I formatet |
| --- | --- |
| Hvilken sak det gjelder, og om den ble trukket eller avslaget godtatt, med datoen | `tar_opp` på påberopelsen, og en henvisningsrad i den gamle saken (FM-74) |
| Varslene, med datoene de har | `sak` i henvisningen, og den samme ID-en (FM-20, FM-21) |
| Forespørselen etter 33.6.2 | Den følger ikke med av seg selv. Partene viser til den med `sak` i henvisningen (FM-27, FM-76) |
| Et standpunkt som ble gitt i den gamle saken | Byggherren omtaler selv det tidligere brevet i begrunnelsen (FM-10, VS-U180). |
| Hvilken kravpost eller frist det var | `tar_opp` på kravposten og fristen (FM-75) |
| Krav og svar | Følger ikke med. De sendes på nytt |

*Eksempel (N49):* Byggherren ba 1.3 om dagene for stein. Totalentreprenøren svarte ikke, trakk påberopelsen 10.3 og krever 14 dager i en ny sak 1.6. Kravet sier at det svarer på forespørselen i den gamle saken, og byggherren kan si at svaret kom for sent: 0 / 14.

- **Kjernen leser bare den nye saken.** Serveren kontrollerer at forespørselen det vises til, finnes i prosjektet.
- **`tatt_opp_i_ny_sak` er en ny rad i `koe.relasjonsart`,** altså en migrasjon. Den følger mekanismen for en sak som inngår i en endringsordre, og skrives i den samme transaksjonen som påberopelsen.

## Utfallet i brevet

Funnene er fra [prøven av brevene](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074012320). **Ingen regel leser `utfall` eller `maa_godtas_paa_nytt`.** Et senere utfall regnes av kravet, svaret og godtakelsen. Teksten og tabellen lages av feltene, og CI sammenligner dem med det utfallsdelen regner.

| Funnet | Det brevet må si | Hvor det står |
| --- | --- | --- |
| F1 | Hva som er godtatt og gitt opp for hver kravpost og frist | `utfall.poster` i godtakelsen: `krevd`, `godtatt` og alle `innsigelser`, med varselet eller bestemmelsen (FM-77) |
| F2 | Om justeringen av enhetsprisene er godtatt, begrenset eller avslått | `justert` og `begrenset_av` på oppgjørsformen i `godtatt` (FM-57, FM-58) |
| F4 | At totalentreprenøren må godta på nytt | `maa_godtas_paa_nytt` på svaret (FM-78) |
| F5 | At kravene faller bort, og om saken er avsluttet | `utfall.faller_bort` og `utfall.saken` i godtakelsen og trekket (FM-77) |
| F6 | At et avslag på forholdet er gitt før, og ikke nå | Ikke noe nytt felt. Brevet har bare svarene det gir, og `paaberopelse` på svaret (FM-42) |
| F7 | Om svaret har et forbehold | Ikke noe felt. Forbehold er fritekst i begrunnelsen, så setningen bør bare vise til den |
| F8 | Dagene for hver frist i hvert tilfelle | Tallene byggherren har skrevet for hver frist (FM-50, FM-51) |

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

De blir lagrede kontrakter. Navn som finnes fra før, er ikke med. **Partene ser ikke navnene.** Ordene de ser i brevene, står i [ordene.md](ordene.md), og det er bare dem oppdragsgiver blir spurt om.

| Forslaget | Betyr | Alternativet | Hvorfor forslaget |
| --- | --- | --- | --- |
| `henvisning` | Brevet eller dokumentet noe står i, med datoen | `sted`, `kilde` | Sier hva feltet gjør |
| `varsler` | Varslene kravet, kravposten eller fristen bygger på | `bygger_paa` | Ordet i P9 |
| `gjelder` på varselet og forespørselen | Utgiftene, grunnen, arbeidet, eller det byggherren ber om. Erstatter `arbeid` | `grunn` | Tabellen: «Varselet gjelder». Men `gjelder` er også ID-en til noe i andre utsagn |
| `svarer_paa` | Forespørselen kravet eller begrunnelsen svarer på | – | Vanlig ord |
| `viser_til_varsel` | Totalentreprenøren viser til et eldre varsel om årsaken i et dokument eller en annen sak | – | Ordet i 76 D |
| `kan_ikke_beregne_dagene` | Begrunnelsen for at dagene ikke kan beregnes ennå | `foresporselssvar` | 33.6.2 annet ledd b. Sier hva svaret er |
| `utgifter` med `produktivitet` og `rigg_og_drift` | De to typene utgifter i 34.1.3, på varselet og i dokumentet. De samme verdiene står i `saerskilt` på kravposten | `nedsatt_produktivitet` | Kortest, og finnes fra før |
| `foresporsler` i innsigelsen | Forespørslene innsigelsen etter 33.6.2 gjelder | – | 76 D punkt 5 |
| `hjemmel` i innsigelsen | Bestemmelsen innsigelsen gjelder, når den ikke gjelder ett varsel | – | Det samme ordet som på varselet |
| `gjaldt`, `svarte_paa` | I prototypen viste `gjaldt` til varselet. Hva et tidligere svar gjaldt, hentes fra brevet. `svarte_paa` gjelder kravet dokumentet svarte på | – | VS-U178 og P3 |
| `poster` og `post` | Kravpostene eller fristene, og den svaret gjelder | `kravposter` og `frister` | Én form for begge. Men endringsordren har også en `post` |
| `godkjenner` | Beløpet, dagene eller oppgjørsformen byggherren godkjenner når ingen av innsigelsene fører fram. I innsigelsen etter 33.6.1: dagene de godkjenner hvis den fører fram | – | P15 og 76 D |
| `staar_igjen` | Det som står igjen når varselet etter 34.1.2 mangler eller kom for sent og byggherren ikke godkjenner et beløp, med byggherrens ord | – | 77 D: «hva som eventuelt står igjen» |
| `poster` med `gjelder_ikke` og `ikke_skrevet` i innsigelsen | Hva innsigelsen mot hele kravet betyr for hver post: tallet, at den ikke gjelder posten, eller at byggherren ikke skrev noe | – | 78 C: «ikke gjelder», «sier de ikke noe» |
| `begrenset` | Beløpet de godkjenner når innsigelsen etter 34.1.3 fører fram | – | P15: «Begrenset» i tabellen over varslene |
| `ikke_hindret` | Byggherren mener at fremdriften ikke ble hindret | – | P15 |
| `hvis_kravets_oppgjoersform` | Det byggherren mener hvis kravets oppgjørsform likevel gjelder | `subsidiaert` | OV-U115 punkt 23. Sier når det gjelder |
| `begrenset_av` i `utfall` | Varslene, eller bestemmelsen når det ikke er noe varsel, som begrenser oppgjørsformen som er godtatt | `begrenset_etter` | P15 |
| `innsigelser` med `mener`: `for_sent`, `mangler`, `for_sent_og_mangler` | Innsigelsen etter en bestemmelse, eller mot ett varsel etter 34.1.3 eller 34.3.3. Den siste verdien bare etter en bestemmelse | `i_tide: false` | P14 skiller dem. Arbeidsvalg 1 |
| `merknader` med `ikke_et_svar` | Det som sies uten følge | – | V8 og VS-U95 |
| `kravet_tapt` i `utfall` | Kravposten er tapt: Byggherren godkjenner ikke et beløp, og har ikke skrevet hva som står igjen | `ingenting` | «Ingenting» kan også være et avslag eller 0 |
| `oppgjoersform_avslaatt` | Byggherren avslår formen uten å si en annen | – | OV-U115 punkt 5 |
| `varsel_id`, `samme_som` | Varselet i et dokument, og det samme dokumentet i en annen sak | – | P8 |
| `fra_sak` | Saken et annet forhold ble påberopt fra | – | GR-U40 punkt 9 |
| `tar_opp` med `ved`: `trekk`, `godtatt_avslag` | Saken, kravposten eller fristen som tas opp igjen i en ny sak | `fortsetter` | P20: «ta forholdet opp igjen» |
| `tatt_opp_i_ny_sak` | Arten av henvisningen i den gamle saken | – | Som over |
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

- **Modellen skiller ikke gjennomgående mellom taushet og et meddelt svar** (FM-10). Se [avgrensningen av beviset for punkt 16](../vernet-2026-12-25/modell/README.md).
- **I prøven 26.12 ga modellen og prototypen de samme leddene og det samme utfallet.** Modellen er rettet etter den samlede kontrollen, 81 A, 82 B og 83 A ([`2b495adc8`](https://github.com/khjohns/endringsmeldinger/tree/2b495adc8/docs/vedlegg/vernet-2026-12-25/modell)). `mot-modellen.ts` skriver svarene om til formatet, regner leddene med `ledd.ts` og sammenligner: 32 281 og 224 hendelser, 0 ulike.
- **Modellen skiller ikke rigg og drift fra andre poster med et beløp.** Regelen om at byggherren skriver et tall der (K-7), er derfor bare prøvd i formatet.
- **Én forskjell ble funnet, og modellen fulgte teksten.** Formatet lot byggherren avslå oppgjørsformen for en kravpost med fast sum uten å si hvilken de mener gjelder. OV-U115 punkt 24 krever at brevet sier det. Formatet er rettet. Vil byggherren ikke godkjenne noe for posten, svarer de 0.
- **Prøven og modellen er skrevet hver for seg, men etter det samme vedtaket.** Kontrollen i `kansendes.ts` er skrevet med modellen som forbilde. At de er like, viser ikke at reglene er riktige.
- **Datoen for et varsel i et dokument** hentes fra dokumentet i modellen, og er frosset i henvisningen i formatet. Etter rettingen (FM-28) har begge én dato for varselet i saken.
- **Modellen var videre enn vedtaket (lest):** Der kan flere kravposter være særskilte. Det gjelder nå etter 61 A (FM-23).
- **Modellen prøver ikke hva som ble meddelt** når innsigelsen mangler (FM-44).
- **Modellen har ikke** beskrivelsen av justeringen, enhetsprisen, datoen utgiftene ble kjent, krav som bestrider en endringsordre, eller frafallet som et eget utsagn.
- **Kjernen har alt** rekkefølgen med hindringen mellom 33.6.2 og 33.6.1 (FM-54), og den faste ID-en på fristen (FM-38).
- **Kjernen kan alt ha tre og fire tall.** Fire lag finnes i en lagret sak (kjørt). Det som mangler, er ulike innsigelser for postene i det samme svaret.

## Valg som ikke følger av et vedtak

Arbeidsvalg i denne runden. Nr. 7 er nå [svar fra oppdragsgiver](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086427082) (V30 med V33). Nr. 2, 4 og 6 er utgått.

1. **Avslår byggherren justeringen og har en innsigelse etter 34.1.3 eller 34.3.3, står avslaget foran** (FM-82). Det følger VS-U158 og V30.
2. **Utgått.** 76 D punkt 5 sier at byggherren kan vise til en forespørsel i en annen sak.
3. **Beskrivelsen av justeringen får ikke noe felt** ([S8](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073002137)). Byggherren kan forklare den i begrunnelsen.
4. **Utgått.** Totalentreprenøren oppgir ikke når de mottok forespørselen ([75 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086917752)).
5. **Et krav i et dokument har ikke noen varsel-ID,** bare et varsel. Brukes e-posten med kravet som varsel i to saker, er det to varsler.

6. **Utgått.** Forespørselen gjelder ikke et varsel (76 D punkt 4).
7. **Avslår byggherren justeringen, mener de at en annen oppgjørsform gjelder, og kom også varselet etter 34.1.3 for sent, er rekkefølgen:** den andre oppgjørsformen, avslaget, 34.1.3 og 34.3.3 (CF-31-34.1.3). Det er den eneste rekkefølgen som følger både V30 og V31. Uten avslaget står 34.1.3 foran oppgjørsformen, som før. Godtar totalentreprenøren svaret, er det regningsarbeid uten utgiftene som alt var påløpt (V33).
8. **Avslår byggherren bare justeringen, og kom varselet etter 34.1.3 for sent,** gjelder enhetsprisene uten justering og uten utgiftene som alt var påløpt ([V38](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086856496)). [Oppdragsgiver har godkjent det](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089016653).
9. **Innsigelsen etter 33.6.1 gjelder fristen, og ikke ett varsel.** 76 D punkt 6 sier at dagene ikke deles på varsler.
10. **Svaret på om årsaken er den samme, lagres ikke for seg.** Skjemaet spør når totalentreprenøren sender et nytt varsel (76 D punkt 1). Går de videre i den samme saken, sier `gjelder` på varselet hva det handler om. Ingen regel trenger svaret.
11. **«Alt krevd dager» gjelder den samme saken.** Er dagene krevd i en annen sak, sier ikke brevet med forespørselen det (N53d).
12. **Brevet skiller mellom et tall som er 0, og at byggherren ikke skrev noe.** Begge gir 0 (78 C). Skjemaet viser 0 før de sender, og brevet kan si at de ikke skrev noe.
13. **Mener byggherren at innsigelsen ikke gjelder noen av postene, har svaret ikke innsigelsen.** `gjelder_ikke` for alle avvises.

## Venter

- **Vedtaks-PR-en** (#3519). Formatet følger den alt.

## Ikke lest eller ikke kontrollert

- Katalogen i en base er ikke spurt. Det som står om basen, er lest i objektfilene og migrasjonene. Testmiljøet i Azure er ikke åpnet.
- Leserne i siste kolonne er de viktigste, funnet med søk og lest i kjernen. De er ikke en full liste for Varden og `server/`. `LESBART` i `kjerne/tester/lesbart/` har alle leserne i reglene og må gås gjennom for hver rad.
- `relasjoner.toml` og `handlinger.toml` er bare slått opp i, ikke lest helt. Antallet tester som treffes, er ikke talt.
- Kommandoformatet (`kjerne/kommandoer/kommando.ts`) er bare lest der det gir formen på det lagrede. Det må endres med formatet, men er ikke lagret.
- Kjørt: `utledJournal` over alle de faste journalene, og ti endrede rader, med et skript utenfor repoet. Radene merket «(kjørt)» bygger på det. Resten er lest.
