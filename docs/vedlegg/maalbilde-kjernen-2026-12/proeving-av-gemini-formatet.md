# Prøvingen av funnene fra Gemini om formatet (G4)

> **Merknad 31.12.2026.** G4-06 og G4-13 er historiske for første dato og frafall av innsigelsen. Se [avgrensningen etter VS-U178 og VS-U179](proeven/README.md).

25.12.2026. [Funnene](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8073531054) er prøvd mot vedtakene på `b7a275f`, svarene ordrett og koden på `d981b8d`. Rettingene er ført inn i [formatet](formatet.md). Appen er ikke i produksjon og har ingen reelle data.

**25 funn: 17 holder, 7 holder delvis, og 1 er feil.** 21 er rettet i formatet nå. Tre gjelder noe som kan bygges senere uten to former. Gemini har rett i konklusjonen: Formatet slik det sto, uttrykte ikke alle forløpene. De fleste funnene har den samme grunnen: Varselet hadde ingen egen ID, og flere rader lot et særtilfelle stå.

«Nå» betyr at formen må være riktig før den første ekte saken. «Kjørt» er prøvd med et skript mot skjemaene i `kjerne/format/`. Resten er lest.

| ID | Funnet, og raden i formatet | Utfall | Når | Grunnen, og hva som er gjort |
| --- | --- | --- | --- | --- |
| G4-01 | Bare én særskilt post for nedsatt produktivitet (FM-23, FM-19) | Holder delvis | Nå | Skjemaet avviser to (kjørt), og C6 har to. Men OV-U115 punkt 19 sier én, og er ikke endret. Den særskilte posten er nå en vanlig kravpost med `saerskilt`, så formatet tåler begge. Om flere er lov, er spørsmål 61 til oppdragsgiver |
| G4-02 | En ny forskrift må oppgi datoen for et pålegg (FM-34) | Holder | Nå | `klar_over_forholdet` avvises for `lovendring_prosess`, og `paalegg_mottatt` tas imot (kjørt). P17 og fasiten til F78 sier det motsatte. FM-34 sto feil som «står» |
| G4-03 | Justeringen kan ikke være begrenset etter V6 og V7 samtidig (FM-49, FM-57, FM-58) | Holder | Nå | RS-06, RS-08 og RS-17 krever det. Oppgjørsformen har nå `begrenset_av`, med varslene som begrenser den |
| G4-04 | Kravet kan ikke vise til begrunnelsen for at dagene ikke kan beregnes (FM-20, FM-41) | Holder | Nå | V4 sier at begrunnelsen er varselet etter 33.6.2. Den er nå et varsel med ID, og `foresporselssvar` faller |
| G4-05 | Varselet har ingen egen ID (FM-20, FM-03, FM-31) | Holder | Nå | F24 c og F25: Bare fri tekst skiller to varsler i det samme brevet, og løsningen leser den ikke (VS-U105). Det viktigste funnet. ID-en er nå kjernen i varselhenvisningen |
| G4-06 | `foerst_gitt` sier ikke hvilket varsel innsigelsen da gjaldt, og mangler på flere standpunkter (FM-10) | Holder | Nå | P13: «Gjaldt den da et annet varsel, sier brevet det.» `gjaldt` er lagt til, og feltet kan stå på alle standpunkter |
| G4-07 | Kravet kan bare svare på én forespørsel (FM-27) | Holder | Nå | `krav.gjelder` tar bare én ID (kjørt). C3 har to, og fasiten sier ja. Varselet etter 33.6.2 har nå `svarer_paa` med ett eller flere steder |
| G4-08 | Uten det korte brevet kan ikke en dato rettes (FM-28, FM-29) | Holder delvis | Kan bygges senere | Riktig om N46 og C10 c. Men det er et eget utsagn som kan legges til uten to former. Formatet anbefaler nå at det ikke venter |
| G4-09 | Dokumentet har én avsender, og F10 har to (FM-07) | Holder | Nå | Uten det må referatet legges til to ganger. Parten står nå på hvert punkt i dokumentet. Leseren avviser i dag også feltet for den egne siden (`leser.ts:829`) |
| G4-10 | Dokumentet sier ikke hvilket krav det svarer på (FM-03) | Holder delvis | Nå | Fasiten til C1 trenger det ikke, men forløpet sier at totalentreprenøren oppgir det. Lagt til som et valgfritt felt |
| G4-11 | Formatet tåler ikke byggherrens krav (FM-71, FM-33, FM-42, FM-67) | Holder delvis | Bare FM-03 nå | De to rekkene av krav kolliderer ikke: Parten står på raden, og rekken følger `erstatter`. At `paaberopelse` er påkrevd (kjørt), kan lempes på senere. At dokumentet manglet hva varselet gjelder, holder. Posten i endringsordren kan vente, for EO-U43 har ikke avgjort hva den skal si |
| G4-12 | Rigg og drift kan ikke skilles ut senere (FM-18, FM-37, FM-67) | Holder | Nå | Skjemaet avviser posten i dag (kjørt). Den er nå en kravpost med `saerskilt`, også i endringsordren. FM-18 begrenser ikke lenger varselet i formatet |
| G4-13 | Svaret bare på varselet dekker ikke begrunnelsen, begrensningen eller frafallet (FM-43) | Holder | Nå | Kunne ikke vente når de gamle formatene slettes. Nytt utsagn, `svar_paa_varsel`. Begrensningen etter V7 følger av innsigelsen og trenger ikke noe felt |
| G4-14 | Blanketten kan ikke vise til en annen sak eller et dokument (FM-12) | Holder | Nå | `avvikIKildene` krever et tidligere dokument i den samme saken, og et element når parten holder fast. Kilden er nå et sted |
| G4-15 | Datoen for utgiftene kan ikke gjelde ett av to varsler (FM-31) | Holder | Nå | M1 krever henvisning til varselet. Feltet er nå varselets ID |
| G4-16 | Frafallet må lagres (FM-48) | Feil | – | N31, C6 og N17 d kan regnes av varselets ID og kravposten. Kjørt for 15 svar, og alle stemmer. Feltet faller. Gemini har rett i at raden manglet i begge listene |
| G4-17 | Påberopelsen må kunne vise til flere varsler nå, og svaret gjelde begge (FM-24, FM-60) | Holder | Nå | N24 gjelder nettopp den første saken. Er påberopelsen selv varselet, står den nå i lista som de andre |
| G4-18 | Den nye saken kan ikke gjelde et krav papirordren ikke svarte på, og EO-saken tar ikke imot innlegg (FM-70, FM-68) | Holder | Kan bygges senere | Skjemaet krever `utsagn` (kjørt). EO-U49 punkt 35 krever det Gemini sier. Hører sammen med papirordren. Innlegget er en kontroll i koden (`endringsordre.ts:118`), ikke et felt |
| G4-19 | Delene mangler for varsler uten innsigelse og i det siste leddet (FM-47, FM-49) | Holder | Nå | RS-19a og C4. `deler` kan nå stå i alle leddene |
| G4-20 | Oppgjørsformen er beskrevet bare for regningsarbeid (FM-56) | Holder | Nå | OV-U115 punkt 5a, 23 og 24. Formen byggherren mener, står i `ellers`, eller i et ledd når de også svarer for totalentreprenørens form |
| G4-21 | Varselet fra en annen sak kan ikke vente, og saken må ha en relasjon (FM-21) | Holder delvis | Formen nå | `sak` er et valgfritt felt i stedet, og ikke en egen form. Relasjonen trengs ikke: Trekket kan komme senere og må uansett slås opp når kravet vises |
| G4-22 | Datoen på dokumentet sto i ingen av listene (FM-04) | Holder | Nå | En feil i formatet. Rettet |
| G4-23 | Merknaden etter 34.4 kan ikke vente (FM-59) | Holder | Nå | Den hindrer sammenfall i dag (`spor/vederlag/frysing.ts:387`), og «mangler» kan ikke sies (kjørt). Merknadene står nå utenfor leddene |
| G4-24 | Merkingen kan ikke oppgis senere på motpartens dokument (FM-73) | Holder delvis | Kan bygges senere | Riktig at bare siden som la det til, kan rette det. Et eget utsagn kan legges til uten to former. Feltet på dokumentet er med nå |
| G4-25 | Bestemmelsen på henvisningen og på varselet er to ting, og `ikke_svar` kan bare stå på det første kravet (FM-20, FM-55) | Holder delvis | Nå | Det første løses av at det samme brevet etter to bestemmelser er to varsler (P8). Hva brevet sa, står i brevet. Det andre holder: `kontroller.ts:209` følger ikke VS-U95 slik den er endret. FM-55 sto feil som «står» |

## Verifikasjon og grenser

- NS 8407 er ikke lest, bare vedtakene.
- Linjene i koden er lest på `d981b8d`. Forløpene Gemini viser til, er skrevet som data i [`proeven/formatforloepene.ts`](proeven/formatforloepene.ts) og kontrollert med `formatkontroll.ts`.
- Radene Gemini ikke har merknader til, er ikke prøvd på nytt her.
