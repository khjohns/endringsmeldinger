# Prøvene for tidligere svar og varsler

> **31.12.2026 · [VS-U180](../../plans/vedtak.md#vs-u180)** erstatter avkryssingen med vanlig tekst i begrunnelsen. Oversikten nedenfor dokumenterer den tidligere kandidaten. Se [endringene etter vedtaket](proever.md#vs-u180).

[Oppdraget i #3661](https://github.com/khjohns/endringsmeldinger/issues/3661) · [Kjerneprøvene](kjerneproever.md) · [Prøvene i visningen og på serveren](visningsproever.md)

Oversikten viser hva som ble endret fra det avstemte starttreet `4631475c2345327deace6c512aeec67ac1eb538f` til `ef86e0c4208c9c1c52bbade005d13ee1cee378ab`. Filnavn og linjer i tabellene peker til disse versjonene. De to detaljoversiktene angir også hvorfor kontrollen ble endret, hvor en erstattet prøve finnes og hva som fortsatt vernes. Resultatene fra kjøringene hører til kontrollrapporten for den enkelte kandidat.

## Hva en tidligere henvisning betyr

- [VS-U178](../../plans/vedtak.md#vs-u178) lar byggherren velge hvilke tidligere standpunkter om varselet brevet gjengir. Et nytt standpunkt kreves etter en tidligere innsigelse i saken etter samme bestemmelse, også ved nytt krav eller annet varsel. Valgte henvisninger endrer verken tallene eller det nye standpunktet.
- [HF-U36 punkt 2 og 5](../../plans/vedtak.md#hf-u36) gjelder revisjonen. Den identifiserer brevet som rettes. Det tidligere standpunktet om varselet gjengis bare når byggherren velger det. F2 prøver at brevet som rettes og det valgte svaret kan være to forskjellige brev.
- [VS-U179](../../plans/vedtak.md#vs-u179) krever etter tidligere innsigelse også ved regningsarbeid at brevet sier «Byggherren har ingen innsigelse mot varselet.» Det sier verken at varselet kom i tide eller at innsigelsen er gitt opp.
- MM-U60 punkt 7 skiller et valg i utkastet fra hva som ble meddelt. Det særskilte unntaket etter 34.3.3 prøves for eget svar på varselet. MM-U50 verner tidligere sendte brev, også etter retting.

## Antall berørte prøver

91 filer med endelsen `.test.ts` er berørt. 86 er endret, fire er nye og én er slettet. Et prøveuttrykk som `it.each` teller én gang, uansett hvor mange varianter tabellen inneholder. Tellingen gjelder selve uttrykkene som er endret, flyttet, fjernet eller lagt til. Endring i et felles oppsett teller ikke som en endring i alle prøvene som bruker det.

| Område | Filer | Før | Endret | Bare nytt navn | Erstattet før → etter | Slettet | Nye | Etter |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Kjernen | 66 | 349 | 298 | 9 | 14 → 14 | 28 | 26 | 347 |
| Visningen | 23 | 65 | 52 | 8 | 5 → 2 | 0 | 3 | 65 |
| Serveren | 2 | 1 | 1 | 0 | 0 → 0 | 0 | 1 | 2 |
| **I alt** | **91** | **415** | **351** | **17** | **19 → 16** | **28** | **30** | **414** |

Kontrollen sammenligner prøveuttrykkene fil for fil, med navn og linje for å skille like navn. Formatering er holdt utenfor. «Endret» dekker også endret oppsett inne i en prøve. Ved «Omdøpt» er selve prøveuttrykket ellers likt. Felles oppsett kan fortsatt være endret. I tillegg er én prøve i støttefilen `regelendring.ts` omdøpt.

- Av 30 maler i `foerstGitt.test.ts` er 14 erstattet i `svarhenvisninger.test.ts`. De er ført én gang, ved det gamle navnet. De 16 øvrige slettingene gjelder første dato og utledning av frafall. Seks maler i `innsigelsesdatoene.test.ts`, fem i `innsigelsesregelen.test.ts` og én i `trekkogsend.test.ts` er også slettet. Grunnen og bevarte kontrollpar står ved hver sletting.
- I `innsigelseneISkjemaene.test.ts` er fire tidligere maler samlet i én tabell. Tre av radene i oversikten er merket «Samlet» og peker til samme nye prøve. Én annen mal er erstattet av én prøve om to kravposter.
- I `brevtekst.test.ts`, `deresref.test.ts`, `henvisningen.test.ts` og `importgrense.test.ts` er bare felles oppsett eller tillatelser endret.

### Avgrensning av «om lag 62»

Det brede søket i starttreet ga 94 filstier, fordelt på 79 prøvefiler og 15 støttefiler. Av prøvefilene omtalte 47 i kjernen og 15 i visningen den gamle regelen, brukte tidligere felt eller var avhengige av den gamle modellen. Det gir 62. Med C1 på serveren blir det 63.

Tre flere treff gjaldt et annet spørsmål. `bortfaltogavsluttet.test.ts` skiller meddelte svar fra interne valg. `koder.test.ts` mistet et teknisk argument. `svaret.test.ts` verner revisjonshenvisningen etter HF-U36 og er beholdt uendret. De siste 13 treffene gjaldt blant annet frafall av pålegg, godtakelse, tidligere kravversjoner, rekkefølge og innlogging. Tillatelser, nye prøver og endringer etter kartleggingen forklarer at den samlede differansen har en annen avgrensning.

## Selvstendige forventninger

Forløpene i [#3659](https://github.com/khjohns/endringsmeldinger/issues/3659#issuecomment-8254164799) prøves i [tidligereSvarForloep.test.ts](../../../kjerne/tester/tidligereSvarForloep.test.ts). Kontrollene leser brevteksten og sammenholder den med de bestemte datoene, valgene og virkningene. De gjelder kjernen. Skissen og det ferdige svarskjemaet må vurderes hver for seg.

| Forløp | Det prøven krever |
| --- | --- |
| F1 | Brevet 8. oktober viser til ingen, ett eller begge svarene 4. og 6. oktober. Dagtallene er de samme ved alle tre valg. |
| F2 | Revisjonene kl. 9 og 14 samme dag har egne identiteter. Brev 5 kan identifiseres som rettet uten at innholdet gjengis. |
| F3 | Etter bytte fra A til B omtaler det nye svaret ikke A automatisk. En innsigelse mot A utløser uttrykkelig stillingtaking også for B. |
| F4 | Ved svikt og endring krever P2 et standpunkt etter 34.1.2. Godkjent beløp er 100 000 kr. |
| F5 | «For sent» for P2 den 6. oktober og «mangler» i eget svar 8. oktober holdes fra hverandre også når begge velges. |
| F6 | Når P1 kommer tilbake etter trekk, gir null, én og tre henvisninger samme beløp, 0 kr prinsipalt og 200 000 kr subsidiært. Svaret 8. oktober gjelder bare P2. |
| F7 | Begge varslene 3. og 6. oktober ligger til grunn for det nye kravet. Henvisning til svaret 5. oktober kan velges uavhengig. |
| F8 | Brevet 15. november kan vise til innlegg, e-post, begge eller ingen. Det skiller sendedato fra registreringsdato. Et taust valg kan ikke brukes som kilde. |

I tillegg prøves regningsarbeid 5. og 7. oktober og en kopi av et svar i en annen sak. Retting av det valgte dokumentpunktet krever ny vurdering ved godkjenning. Et tidligere sendt brev beholder sin kilde.

### Varselet som kravet bygger på

De sju [feilene i #3659](https://github.com/khjohns/endringsmeldinger/issues/3659#issuecomment-8254296198) har hver sin prøve i [varselgrunnlag3661.test.ts](../../../kjerne/tester/varselgrunnlag3661.test.ts). På starttreet viste V6 og R2 feil i selve oppslaget. De fem øvrige forløpene hadde vern fra tidligere rettinger.

| Prøve | Kontroll og vedtak |
| --- | --- |
| D-F1 | Leseren godtar et varsel etter 34.1.2 samme dag som kravet og avviser dagen etter. De tilsvarende kontrollene for 34.4 og 34.1.3 står i `varseldatoogdokument.test.ts` (VS-U146 punkt 17). |
| V trekk | Både eget varsel i trukket krav 3. oktober og senere fritt varsel 5. oktober følger det nye kravet (VS-U173). |
| V feil fil | Uttrykkelig gjenvalg bevarer varsel og dato. Bare det nye brevet bruker den rettede fila (VS-U174). |
| V6 | Den rettede fila følger med også uten uttrykkelig gjenvalg. Brev, oppslag og vedlegg må stemme (VS-U125 og VS-U174). |
| V7 | To varsler samme dag kan stå i et kort brev. Flyttes det siste til dagen etter kravet, avviser leseren (VS-U146 punkt 17). |
| V8 | Et trukket krav i en endringssak skjuler ikke et senere fritt varsel. Uten det egne varselet er oppslaget tomt (OV-U15 og VS-U173). |
| R2 | Kravet 2. oktober beholder det opprinnelige brevet. Nytt krav 4. oktober og svar 5. oktober bruker e-posten etter rettingen 3. oktober. En senere retting endrer ikke svargrunnlaget 5. oktober (VS-U174 og MM-U50). |

Et åttende kontrollpar skiller to dokumenter med samme dato og filnavn. Bare den rettede fila endres ved nytt krav. Spørsmålet om stedet i korte brev i #3658 er avgrenset fra dette.

## Fasiter, lesing og feilinnføringer

### Tre forskjeller i de faste forløpene

[Grunnlaget](../../domenetabell/sammenligning/grunnlag.json) er uendret. Det gjelder 194 faste forløp og rapportprosjektet. SHA-256 er `cf1e237a4f5a3b487fe29998ffe8df7b66786fcb4739f65bdaedae9cfce06581`. I [registeret over forskjeller](../../domenetabell/sammenligning/forskjeller.json) har tre steder fått ny kontrollsum og VS-U178 i tillegg til tidligere vedtak.

| Forløp i KOE-17 | Før | Etter | Eneste endring i det nye brevet |
| --- | --- | --- | --- |
| F-1600-1, brev 3 | `9795d39b06e89798` | `726ce71fe26631a2` | Utelat «, jf. innsigelsen i brev 2 av 20. september 2026» |
| F-1600-2, brev 3 | `9795d39b06e89798` | `726ce71fe26631a2` | Samme utelatelse |
| F-MM-V-34-1-2-ny-kravversjon, brev 5 | `19529aeaf60ce0ce` | `484d43fe8ca7a59d` | Utelat «, jf. innsigelsen i brev 3 av 20. september 2026,» |

Både de gamle og de nye kontrollsummene er etterprøvd mot teksten i journalsettet fra #3629. Det var nok å stryke de tre angitte leddene for å få de nye summene. Identifikasjonen av brevet som rettes, beløp, dager og rapport er uendret. Sammenligningen etter føringen ga 341 forskjeller fra det opprinnelige grunnlaget, alle ført.

### Historisk kommunikasjon og nye kommandoer

- [F-1306a](../../../kjerne/tester/historikk/F-1306a.jsonl) er en byteidentisk kopi av den opprinnelige linjen i `3629.jsonl`, med SHA-256 `9f3e6d83f4546614d74c63cea17a311e1882a02121229d71f076d02d044b8a16`. GR-U47 gjør at skriveren ikke lenger kan lage brevet. I `henvisningen.test.ts` prøver «det sendte vederlagssvaret beholder ordlyden og henvisningen uten å besvare forholdet» fortsatt både den opprinnelige teksten og virkningen. Kontrollene for feil avsender, sted, versjon og rekkefølge er beholdt (MM-U50 og MM-U60 punkt 1–2).
- Feilinnføringen `F1306a` gjelder på sin side nye svar. Den avviser feilaktig et svar med eget forbehold mens forholdet er ubesvart. «Svaret med eget forbehold godtas mens forholdet er ubesvart» skal avsløre feilen (GR-U43 og GR-U47).
- [Omstarten av journalsettet](../../domenetabell/journalsett/omstarter.json) etter B-17 gjelder før første reelle hendelse. Startjournalene og rapportprosjektet mister `foerst_gitt`. Også lesefasiten følger formatet uten beregnet første dato. Den historiske linjen i F-1306a er holdt utenfor omstarten.
- De tre forløpene F-MM-C3e, F-MM-AC og F-MM-G28 i [målmodellen](../../domenetabell/bevis-saker-maalmodell.json) gir uttrykkelig svar etter en tidligere innsigelse etter 32.2. Ingen av dem tilhører det faste sammenligningsgrunnlaget.

### Uavhengighet og kontroll av eierne

`innsigelsesfasit.ts` bygger forventet meddelelse fra hendelsene i prøven uten å importere produktkoden. Bare tidligere sendte brev får utløse plikten til nytt valg. `innsigelsesforloep.ts`, `innsigelsessak.ts` og `innsigelsestilfeller.ts` skiller oppsettet av kommandoene fra forventningene. Tabellene over hvilke innsigelser som «står» eller «vises» er fjernet. Prøveklienten bruker kjernens oppslag i oppsettet for 34.3.3 og 34.4. Den lar et påkrevd, utelatt valg nå valideringen.

[Arkitekturprøven](../../../kjerne/tester/oppslag.test.ts) omfatter fem alternative oppslag i kjernen, serveren og visningen, pluss en lovlig bruk av begge oppslag. Den følger symboler og kontrollerer tillatte lesesteder. En ny beregning fra andre data kan falle utenfor. Lesetillatelsene under `kjerne/tester/lesbart/` er tilpasset de fjernede feltene og de to faglige eierne.

[Feilinnføringene](../../../kjerne/tester/feilinnfoering.ts) prøver også innholdet i oppslagene. F3661a–j gjelder blant annet valg, datoer og brevtekst. F3661k–t gjelder meddelelse, feil kilde, tidspunkt og samsvar mellom lagret valg og brev. F3661u–z gjelder omfang og uttrykkelig standpunkt. F3661aa–ag prøver historisk dokumentversjon, oppdiktet dato, dager, beløp, første dato og obligatorisk identifikasjon av brevet som rettes. Dette beskriver hva feilene prøver. Utfallet av hver kjøring må knyttes til kandidaten som ble kjørt.

## Tillegg etter ef86e0c42

| Fil og prøve | Det tidligere vernet | Hva som er endret eller lagt til |
| --- | --- | --- |
| `docs/domenetabell/bevis-saker-maalmodell.json`, F-MM-AC | Gjentatt svar etter 32.2 | Utvidet kontrollpar. En revisjon krever et valg selv om det nye svaret godkjenner forholdet. Manglende valg avvises, «Ingen innsigelse» godtas (VS-U178). |
| `Varselsvar.test.ts`, «uten innsigelse sendes svaret på justeringen» | Justering med taushet om 34.3.3 | Erstattet av «eget svar etter punkt 34.3.3 meddeler også «Ingen innsigelse» uten tidligere innsigelse». Brevet sier fortsatt ingenting om rettidighet eller frafall (VS-U178). |
| `nykravpost.test.ts`, «er svaret for det nye varselet til P1 ikke valgt» | Avgrensning til riktig varsel | «viser alle svar om %s uten å fylle ut valget for det nye varselet til P1». Sjekker alle brevnumrene også når det samme brevet gjelder begge postene (VS-U146 punkt 12 og VS-U178). |
| `frafalletiforholdssvaret.test.ts` | Endring av varsel | Filen heter nå `varselbytteiforholdssvaret.test.ts`. Ingen endring av prøveuttrykk i denne flyttingen. |
| `tidligereSvarForloep.test.ts`, «F1 · brevet 6. oktober fra før VS-U178» | Ny historisk prøve | Uendret journal fra 4631475 i `historikk/F1-uten-meddelelse.jsonl`. Brevet ga ti dager og sa ingenting om spesifiseringen. Avviser henvisning til et usagt standpunkt. Sammenlign F1 skrevet etter vedtaket. MM-U50, MM-U60 punkt 7 og F3661ah. |
| `svarhenvisninger.test.ts`, «valgt svar på to varsler i samme brev beholder avgrensningen til %s» | Nytt kontrollpar | Samme kravpost, brev og dato. Betong og Armering skal gi ulike henvisninger. VS-U178 og F3661ai. |
| `foresporsleroginnsigelser.test.ts`, «et valgt svar etter 33.6.2 identifiserer forespørselen» | Ny prøve | En forespørsel 3. oktober er ikke et varsel. VS-U178 og F3661aj. |
| `oppslag.test.ts`, «ingen nye lesere av kildene utenfor oppslagene» med negative kontrollpar | Ulovlige direkte oppslag | Utvidet til siste og gjeldende svar, aliaser og Svelte-uttrykk. «Svelte-malen kan vise meddelte svar og varsler fra oppslagene» bevarer lovlig visning. #3661 punkt 11. |

### Motmodellens inndata

`kjerne/tester/motmodellen.ts` oversetter de uavhengige forløpene fra Lean. Den utelot tidligere enkelte svar når spørsmålet vanligvis var valgfritt. Etter en innsigelse i saken krever VS-U178 et aktivt valg også da. Oversetteren sender nå modellens eget standpunkt uten å spørre produktet om når det er påkrevd.

| Bestemmelse | Hva modellens svar betyr | Røde eksempler før retting |
| --- | --- | --- |
| 32.2 | Uten et eget utfall ved for sen varsling har byggherren ingen innsigelse. | `begge/207`, `begge/565`, `tilfeldig-46/1827` |
| 34.1.2 | `forSent` angir om byggherren har en innsigelse. | `tilfeldig-15/580`, `/581`, `/582` og `/587` i samme serie |
| 34.1.3 | `mot34_1_3` lik `null` betyr ingen innsigelse også for ordinære poster. En tom liste betyr at varselet mangler. | `begge/229`, `begge/230`, `tilfeldig-3/105`, `/107` og `/115` i samme serie |

Alle 12 forløpene ble avvist for manglende valg på `53a7aa913`. Etter endringen i `917306694` ga 13 avspillinger av de samme 12 forløpene forventet utfall. Fire ble prøvd med brevfunksjonen til V8, blant dem `tilfeldig-15/580` som også ble prøvd direkte. Utvalget til V8 hadde fortsatt 711 forløp. Den avgrensede kontrollen prøvde ikke hele utvalget eller alle tekstsammenligningene i V8.

Endringen gjelder inndata til de eksisterende prøvene av forholdet, de fire delene av «gir utfallet i modellen i kjernen», «et dokumentvarsel rettes og rettes tilbake etter svaret» og «ulike ledd og godtakelser i motmodellen får ulike brev». Ingen prøve er slettet. Lean-modellen, rådata, forventet avvisning, beløp, dagtall, tekstkontroll, utvalg og tidsgrenser er uendret.

### Kontrollpar etter den andre gjennomgangen

Disse prøvene er nye. De tre første gjenskapte seks feil i gjengivelsen av det valgte standpunktet før rettingen.

| Prøve | Hva som skal bevares | Grunnlag |
| --- | --- | --- |
| `svarhenvisninger.test.ts`, «valgte svar på to frie varsler etter %s i samme brev skiller arbeidene» | Betong og Armering i samme brev kan skilles også når ingen av varslene står i et krav. Prøves etter 34.3.3 og 34.4. | VS-U178, F3661ak |
| `svarhenvisninger.test.ts`, «valgt svar om dagene beholder unntaket for Fasade da bare Overtakelse var berørt» | Den tidligere innsigelsen gjaldt bare Overtakelse. Henvisningen må vise unntaket selv om det nye svaret gjelder begge fristene. Dagtallene følger det nye svaret. | VS-U178, VS-U169 og F3661al |
| `foresporsleroginnsigelser.test.ts`, «valgt svar etter 33.6.2 gjelder %s av to begrunnelser» | Første, andre eller begge begrunnelsene. Brevene 5. og 6. oktober må kunne skilles. | VS-U178, F3661am |
| `server/tester/godkjenning.test.ts`, «godkjenneren ser henvisningen etter 32.2 (rettet før godkjenning %s, VS-U178, GFK-U43)» | Godkjenneren ser både valget og brevteksten. Samme tekst sendes med det uendrede grunnlaget. Retting fra 2. til 3. oktober stopper sending med krav om ny vurdering. | VS-U178 og GFK-U43 |
| `server/tester/fullmaktFristvarsel.test.ts`, «en valgt henvisning i et nytt svar bare om varselet endrer ikke fullmakten, godkjent forhold %s» | Svaret gjelder bare det senere varselet. Henvisningen endrer ikke verdien av det ubesvarte kravet. | VS-U178 og #3647 |

F2409b, F2456c, F2766e, F3411a, F3411d og F3411f bruker to oppslag som ikke lenger trengs i kommandoen. Feilinnføringene henter dem selv når de gjeninnfører feilen. Uten importene ville en navnefeil stanset prøven før den nådde påstanden. Målene er uendret.

### Samme dato, samme arbeid og retting av brev

| Prøve | Tidligere vern og endring | Vern nå |
| --- | --- | --- |
| `svarhenvisninger.test.ts`, «to frie varsler om Graving etter 34.1.3 skiller rigg fra nedsatt produktivitet i samme brev» | Ny prøve. Arbeidet alene skilte ikke to innsigelser. | Utgiftstypen og arbeidet i hver av de to valgte henvisningene. VS-U178 og F3661an. |
| `foresporsleroginnsigelser.test.ts`, «valgt svar på forespørsler samme dag viser brevnummer ved felles begrunnelse, %s» og «valgt svar om fristen for å besvare forespørsler samme dag viser riktig brev, %s» | Nye kontrollpar. Den opprinnelige prøven «et valgt svar etter 33.6.2 identifiserer forespørselen» krevde bare riktig dag og dokumenttype. | Krever også brevnummer. Brev 2 og 3 er sendt 3. oktober. Valg av første, andre og begge må kunne skilles. Begrunnelsen har eget brevnummer. VS-U178 og F3661ao. |
| `varselvalgISvaret.test.ts`, «viser forespørslene i to brev samme dag som forespørsler etter 33.6.2» og «skiller to svar om samme arbeid og ulike utgifter etter 34.1.3» | Nye prøver av opplysningene i den eksisterende visningen. | Kontrollerer dokumenttype, brevnummer og utgiftstype etter VS-U178. |
| `Varselsvar.test.ts`, «BF-50: et nytt svar uten innsigelse etter «$valg» i brev 3 (VS-U178)» | Prøven avviste også en obligatorisk henvisning til brevet som rettes. | HF-U36 punkt 5 og avklaringen i #3661. Krever akkurat én identifikasjon av brev 3 av 16. oktober. Avviser gjengivelse av forrige standpunkt, frafall og påstand om rettidighet. |
| `nykravpost.test.ts`, «i neste svar spør skjemaet på nytt om varselet for P2» og «et nytt svar på det samme kravet må si på nytt om byggherren har en innsigelse mot varselet for P1 og P2» | P2 og brev 6 skulle være synlige og leses opp. | Krever også datoen 7. oktober og at det står at varselet gjaldt «Arbeid 1», selv om posten er P2 Arbeid 2. Fortsatt eget standpunkt etter VS-U146 punkt 12 og VS-U178. |

### Varselet som ble besvart

I `kjerne/tester/svarhenvisninger.test.ts` verner disse prøvene det opprinnelige svaret etter VS-U178, VS-U146 punkt 8 og 9 og MM-U50.

| Prøve | Tidligere vern og endring | Vern nå |
| --- | --- | --- |
| «34.1.3 beholder varselets opprinnelige utgiftstype %s når posten gjelder %s (%s i %s)» | Ny. To frie varsler var allerede skilt, men kravposten kunne endre omtalen av et tidligere varsel. | Utgiftstypen i varselet følger opprinnelig brev, oppslag og henvisning, også ved registrert dokument. Kontrollpar i motsatt retning. F3661ap. |
| «henvisningen til svaret om %s beholder opprinnelig dokumentpunkt» | Ny. Punktnummeret kunne forsvinne i en henvisning til svaret. | Både nummer og ID for punkt 1 ved 32.2 og 33.4. Ved bytte gjelder nåværende svar punkt 2. F3661aq. |
| «32.2 bare et meddelt punkt fra riktig brev kan velges og leses, også samme dag» | Utvidet. Leseren avviste allerede et senere og et samtidig brev, også ved avvik i blanketten. | Krever særskilt avvisning av selve tidsrekkefølgen. F3661l og F3661m endrer bare versjonsgrensen. |

### Valgte kilder ved angitt sendetid

I `kjerne/tester/tidligereSvarForloep.test.ts` bruker disse prøvene `sendVed`. De prøver fortsatt dato, brev, meddelelse og dagtall. MM-U2 og VS-U178 krever også at kjernen forstår brevet med de valgte kildene. Forhåndsvisning og sending prøver nå dette når tidspunktet er angitt, slik `sak().send` gjør ellers.

| Prøve | Feilinnføring | Hva som skal oppdages |
| --- | --- | --- |
| F2 · to revisjoner samme dag skiller standpunktene kl. 9 og kl. 14 | F3661a, F3661b, F3661w | Begge brevene 6. oktober skal med, også svaret uten innsigelse. |
| F7 · begge fristvarsler følger neste krav | F3661g | Valget av svaret 5. oktober gjelder fortsatt ved nytt krav. |
| F8 · 15. november viser byggherren til begge | F3661a | Både innlegget og e-posten skal med. |

I første kjøring av F3661a, b og g oppdaget kjernen at svaret og brevteksten viste til ulike tidligere svar. Feilen stoppet prøven før den kunne sammenligne teksten. `sendVed` gjør nå en slik `Skrivefeil` til et brudd på prøvekravet og beholder meldingen. Andre unntak kastes videre. Ingen endring i produktet, feilinnføringsverktøyet, målene eller tekstforventningene. Åtte ordinære prøver i F2, F7, F8 og VS-U179 var grønne i avgrenset kontroll. Faktisk feilinnføring etter rettingen føres i samlet kontroll.

I F3646v sto negasjonen igjen da feilinnføringen erstattet kallet til `svarplikt3412`. Det gjorde at andre prøver ble røde mens «i en sak om en endring følger fila bare med når brevet viser til varselet» forble grønn. Feilinnføringen slår nå av hele vilkåret for å begrense henvisningene til dem som er valgt. Den samme prøven skal fortsatt avsløre at varsel og fil følger med uten nytt valg (VS-U164).

## VS-U180

Endringene gjelder fra [47fdd7ba2](https://github.com/khjohns/endringsmeldinger/commit/47fdd7ba2038ecc36c36df6ceb04580219a4e3dc). [Avgjørelsen i #3661](https://github.com/khjohns/endringsmeldinger/issues/3661#issuecomment-8265897889) gjelder også fristen og omtale av andre saker.

| Prøve | Hva som endres |
| --- | --- |
| `tidligereSvarForloep.test.ts` | F1, F5, F6 og F7 beholder standpunkter, datoer og utregninger uten generert omtale. F2 identifiserer bare brevet som rettes. F3, F4 og 34.4 står. F8 prøver byggherrens egen tekst og tom begrunnelse. Prøven av retting av valgt kopi utgår. |
| `svarhenvisninger.test.ts` | Prøvene av validering og gjengivelse av valgte kilder utgår. Historikken prøves for meddelte og tause svar, avgrensning, utgifter, unntatte frister og dokumentpunkter. Formatet avviser det fjernede feltet. |
| `innsigelsenmotvarselet.test.ts`, `foresporsleroginnsigelser.test.ts` | Prøvene av valgte dokumentversjoner og automatisk omtale av tidligere svar på forespørsler utgår. |
| `svarbrevetomforholdet.test.ts` | Ved revisjon identifiseres brevet uten å gjenta den tidligere innsigelsen. |
| `blankettforhold.test.ts`, `brevtekst.test.ts`, `deresref.test.ts`, `varslene.test.ts` | Tom henvisningsliste utgår fra prøvegrunnlaget. |
| `varselvalgISvaret.test.ts` | To varsler med samme tema skilles ved punktnummer i visningsteksten. |
| `godkjenning.test.ts`, `fullmaktFristvarsel.test.ts` | Tilleggene som bare prøvde valgt kilde ved godkjenning og fullmakt utgår. Prøvene på main står. |

LF-157, SK-188, TK-155 og UT-139 utgår. UT-14 dekker skillet mellom varsler i historikken. F3168g og disse feilinnføringene om valgte kilder utgår fra F3661-gruppen: a, b, e, f, g, h, i, l, m, n, o, p, q, r, s, t, u, w, x, aa, ab, ac, ad, ae, af, ai, aj, ak, al, am, an, ao. F3661aq prøver nå at historikken skiller dokumentpunkter. F3661ag gjelder fortsatt identifikasjonen av brevet som rettes.
