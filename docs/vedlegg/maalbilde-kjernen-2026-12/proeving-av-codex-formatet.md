# Funnene fra Codex om formatet og byggemåten, prøvd

> **Merknad 31.12.2026.** Punkt 1.6 om beregnet frafall og delen av punkt 7.2 om første dato for innsigelsen gjelder bare den historiske prøven. Se [avgrensningen etter VS-U178 og VS-U179](proeven/README.md).

25.12.2026, til #3498. TE er totalentreprenøren, BH er byggherren. Funnene er [formatet](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8077180988) og [byggemåten](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8077158576), etter [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8077191096).

**Rettelsene er ført inn** i typene, kontrollen, forløpene og [formatet.md](formatet.md), og kjørt (se «Prøvd som typer» i formatet). Byggemåten er rettet i [byggemaaten.md](byggemaaten.md), [byggestegene.md](byggestegene.md) og [kortversjon.md](kortversjon.md). Der de sier noe annet enn utfallene under, gjelder de. 71–73 er lest i #3515 (`da5c4ad`): VS-U157, VS-U158 og OV-U153.

**Merknad 26.12, etter [78 C](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8089001897):** 74 A er opphevet, og et beløp deles ikke lenger. Det som står under om deler, er historisk.

**Merknad 26.12, etter [74 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086785413):** Leddene lagres ikke lenger. `ledd`, `ellers`, `dager_paa_varselet`, `begrenset_av` og `ikke_sagt` i utfallene under er derfor borte fra svaret. Det som gjelder nå, står i [formatet](formatet.md#leddene-i-svaret).

«Rettes» er en endring i typen. «Kontroll» er en endring i `formatkontroll.ts`, uten et nytt felt. «Feil» er et funn som ikke stemmer.

## Når forespørselen er mottatt

**Endret 26.12 av [75 A](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8086917752):** Totalentreprenøren oppgir ikke datoen for en forespørsel sendt fra løsningen. `mottatt` og CF-26 er tatt ut, også i utfallene under. [Slik vises det nå](formatet.md#når-forespørselen-ble-levert).

**Avgjort som [arbeidsvalg](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8077280382):** Totalentreprenøren kan oppgi når de mottok forespørselen, når de svarer på den eller krever dagene. Ellers viser løsningen når den ble sendt, og sier at det er sendedatoen. VS-U157 krever at datoen vises, og LV-U86 sier at løsningen ikke avgjør når et brev er kommet fram. Feltet er `mottatt`.

## 1. Svaret med flere innsigelser

| Funn | Utfall | Hva som gjøres |
| --- | --- | --- |
| 1.1 Godtakelsen mister innsigelsene | **Rettes** | `Postutfall.innsigelser` er alle innsigelsene i svaret på posten. `ledd` er ID-en til leddet som bestemmer beløpet. `virkningen()` leser i dag bare det første |
| 1.2 Rekkefølgen for avslaget | **Rettes** | `REKKE`: 34.1.2, `ingen_justering`, 34.1.3, `annen_oppgjoersform`, 34.3.3 (VS-U158 b). `ikke_sagt` krever `ingen_justering`, og en innsigelse etter 34.1.3 eller 34.3.3 bak den ([V30](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8077492764)). Nytt forløp: avslag, V6 og V7 samtidig. Godtas svaret, justeres ikke prisene |
| 1.3 Flere innsigelser etter samme bestemmelse | **Feil** om formen, **kontroll** | Leddet gjelder når alle innsigelsene i det fører fram. Andre kombinasjoner står i begrunnelsen (arbeidsvalget i VS-U146). Skriv det i typen. Hvert varsel står én gang i `deler` |
| 1.4 To beløp samtidig | **Rettes** | `beloep` og `deler` utelukker hverandre med `never`. Det samme for `dager` |
| 1.5 Begrensningen gjelder et annet varsel | **Kontroll** | `begrenset_av` har alle innsigelsene i leddet, og ellers bare innsigelser i leddene etter |
| 1.6 Frafallet etter et svar bare på varselet | **Kontroll** | `frafalt()` deler det frittstående svaret på hver post som bygger på varselet. Eksempelet fra Codex blir et forløp |

## 2. Forespørselen

| Funn | Utfall | Hva som gjøres |
| --- | --- | --- |
| 2.1 Mottatt | **Rettes** | `mottatt` ved siden av datoen brevet ble sendt |
| 2.2 Svaret i en annen sak | **Kontroll** | `forespoerselenI()` leser alle sakene, ikke bare den varselet kom fra. **Rettet 26.12:** N53 var feil avgjort her. Det første kravet på dagene er svaret (VS-U151 a), og brevet sier det |
| 2.3 nr. 1 Varselet i stedet for forespørselen | **Kontroll** | Typen kan ikke se hvilken bestemmelse en ID gjelder. Kontrollen avviser det alt |
| 2.3 nr. 2 Svaret bare på begrunnelsen | **Rettes** | `svar_paa_varsel` viser til `varsel` eller `foresporsel`, som innsigelsen (VS-U88 punkt 8) |
| 2.3 nr. 3 Alle tallene er 0 | **Rettes** | `dager_paa_varselet` i innsigelsen etter 33.6.2: hvor mange av de krevde dagene BH mener bygger på varselet. Påkrevd når fristen også bygger på andre varsler og alle tallene er 0. Ellers står det i `deler` |
| 2.4 To første svar | **Rettes** og **kontroll** | Varselet etter 33.6.2 får `svarte: 'dager' \| 'begrunnelse'`, for det kan stå i et dokument, og VS-U157 krever at det vises. Hver forespørsel har ett svar |

## 3. To saker

| Funn | Utfall | Hva som gjøres |
| --- | --- | --- |
| 3.1 Identiteten til varselet i et dokument | **Rettes** | Dokumentpunktet med et varsel får `varsel_id`. Et brev som bruker det etter den samme bestemmelsen, har den ID-en. Etter en annen bestemmelse er det et nytt varsel (punkt 8). Legges dokumentet til i en sak til, sier `samme_som` hvilket dokument det er, og punktene beholder `varsel_id`. Er det ikke sagt, er det to varsler, og løsningen gjetter ikke |
| 3.2 Riktig sak, feil brev | **Kontroll** | Sak, hendelse og element kontrolleres samlet, også for dokumentpunkter i en annen sak |
| 3.3 En ny sak om et annet forhold | **Rettes** | `fra_sak` på påberopelsen, ved siden av `tar_opp` (GR-U40 punkt 9). De to utelukker hverandre |

## 4. Endringsordren

| Funn | Utfall | Hva som gjøres |
| --- | --- | --- |
| 4.1 Vedlegget | **Rettes** | `dokumentasjon`, påkrevd (EO-U49 punkt 51) |
| 4.2 Godkjenningen | **Rettes** | `godkjenning`, påkrevd (punkt 52). `sendt` er datoen på brevet, og `dato` på raden når registreringen ble godkjent. Underskriftene på papiret står i fila |
| 4.3 Hvilken frist | **Rettes** | Samme form som i kravet: `frist_id`, `nummer` og `navn` |
| 4.4 Fradrag | **Rettes** | `fradrag: true`, bare med enhetspriser, uten beløp og med tom `gjelder` (GFK-U38). Et fradrag med beløp er under 0 kr |
| 4.5 Overslag | **Rettes** | `overslag`, bare ved regningsarbeid. Anslaget til fullmakten står fortsatt ikke i brevet |
| 4.6 Hva som står bak et avslag | **Rettes** | `staar` i `bestridelse_av_utsagn` settes inn igjen, som i dag. Begge postene i EO-U72 form 3 har det samme fradraget i `erstatter` |
| 4.7 En sak som ikke stenges | **Rettes** | `gjelder_avsluttet` blir `gjelder_ogsaa`, med `hvorfor: 'avsluttet' \| 'bestrider'` (EO-U78, EO-U49 punkt 57) |

4.3 til 4.6 er felt som finnes på `main`, og som prøveformatet mistet.

## 5. Godkjenningen

**Rettes.** Brevet har to former: med `godkjenning`, og da nøyaktig én saksbehandler og én godkjenner, eller uten, og da én eller flere med rollen `avsender`. TE kan ha flere (LV-U88 punkt 6). At de to er ulike personer, og hvilke brev som må godkjennes, kontrollerer serveren. **Feil:** Bekreftelsen av fullmakten trenger ikke stå i formatet. Uten den sendes ikke svaret (GFK-U34 punkt 4), og den hører til godkjenningshistorikken.

## 6. Retting av datoer

| Funn | Utfall | Hva som gjøres |
| --- | --- | --- |
| 6.1 og 6.2 | **Rettes** | To utsagn: `retting_av_varseldato` (varselets ID, den gamle og den nye datoen) og `bytte_av_varsel`, der varselet må være et annet. Rettingen gjelder varselet i hele saken, og bare den saken (M5). Brevene som er sendt, beholder datoen |
| 6.3 To datoer | **Rettes** | `never` på de tre grenene av påberopelsen og de to av korrigeringen. Kontrollen avviser korrigeringen når påberopelsen er trukket (MM-U68), men ikke etter et godtatt avslag |
| 6.4 Punktene i et rettet dokument | **Rettes** | Et punkt beholder ID-en når dokumentet rettes |

## 7 og 8. Opprinnelsen, og regningsarbeid

| Funn | Utfall | Hva som gjøres |
| --- | --- | --- |
| 7.1 | **Rettes** | `sendemaate` for et brev, `beskrivelse` påkrevd (OV-U79), og `dokumentasjon` på brevet. At fila er en PDF, kontrollerer serveren |
| 7.2 | **Rettes** | `foerst_gitt` på hver del, på `krever_tilbud`, og hver for seg på innsigelsen og justeringen i `svar_paa_varsel` |
| 7.3 | **Rettes** | `foerst_gitt` på utsagnet `varsel`. `sted` er alltid brevet som sender det |
| 8.1 | **Rettes** | `oppgjoersform_avslaatt: true` som egen verdi (OV-U115 punkt 5 og 5a) |
| 8.2 | **Rettes** | `krever_tilbud` finnes bare sammen med en annen form eller et avslag på formen |
| 8.3 | **Rettes** | `ingenting` blir `kravet_tapt`. `tall()` gir ikke 0 for et krav uten beløp |
| 8.4 | **Rettes** | Enhetsprisene kan oppgis også når de ikke justeres (VS-U136) |

## 9. Former som motsier seg selv

- **Rettes i typen:** `poster` er påkrevd i vederlagskravet, for å trekke alt er et eget utsagn. `varsler` er påkrevd i fristkravet. `hvis` følger sporet. `blir_null` finnes bare med 0. `Postutfall` følger sporet. `utfall` har én av tre former: postene, kravene som faller bort, eller at saken er avsluttet. `godkjenner_alt` blir `godkjenner_hele_kravet: boolean`, alltid med, og et svar som har den, har ingen akseptfrist (HF-U23).
- **Kontroll:** beløp over 0 (KA-U94), hele dager over 0, en post som både kreves og trekkes, og et krav som også sendes som eget varsel om det samme (VS-U127).

## 10. Det som kan vente

- **Force majeure: Rettes i teksten.** Det er en ny form uten underkategori, ikke bare en ny verdi. Den kan legges til senere når den avvises til da.
- **Rigg og drift: Rettes.** Egen form med bare beløpet, ikke `tilbud` (OV-U115 punkt 4). Høyst én i kravet. Regnestykket kan vente, men **brev sendt før det, får det aldri.** Det må stå i kortversjonen. `senere.ts` mangler reguleringen, periodene og datoene, og BH kan oppgi bare noen av verdiene (OV-U89 punkt 21 og 23).
- **BHs egne krav: Rettes i teksten.** Varselet kan stå i et dokument alt nå. `utfallet()` må skille på parten, og et forløp må ha krav fra begge i det samme sporet.

## 11. Navnene

Endres: `sted` til `henvisning`, `godkjenner_alt` til `godkjenner_hele_kravet`, `ingenting` til `kravet_tapt`, `maa_godtas` til `maa_godtas_paa_nytt`, `varselbytte` i to, `forespurt` til `forespoersel_om_dagene`. **Beholdes:** `produktivitet` og `frafalt`, som finnes på `main`, og `papirordre`, etter ordene i OV-U150 punkt 7. «Enige om» blir «Godtatt», for løsningen sier ikke at partene er enige («Felles for vedtakene»).

## 12. Prøven

Leddene får hver sin ID, for `'l'` på alle skjuler feil henvisninger. Kontrollen leser vedtakene etter #3515, ikke `0002b1c`. Nye **par** som bare skiller seg i én opplysning, må gi ulik form: post og fradrag uten beløp, overslag og tilbud, D1 og D2, alle dagene 0 med ulik fordeling, avslag på formen og tapt krav.

## Byggemåten

**Merknad 26.12:** Avsnittet er historisk. Oppdragsgiver har bestemt at dagens kode endres der den står, på `main`, uten en ny mappe, testbygging eller integrasjonsgren ([8090686451](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8090686451)). [Byggemåten](byggemaaten.md) gjelder.

**Valget etter den første hele saken.** Behold den nye mappa når testbyggingen bruker de samme filene i `server/` og `src/`, og bare importen av kjernen er ulik. Må filer der kopieres for å virke med begge, velges integrasjonsgrenen, med grønn CI for hvert forløp. Codex sin måling gjelder: Prøven med 593 av 596 grønne tester var en hel kopi, og en del av kjernen alene er ikke prøvd.

**Testbyggingen:** `#kjerne` peker på den nye mappa når løsningen bygges med en egen betingelse, med egen testbase. Hver bygging har én kjerne. Regelen om at bare demoen og testene leser den nye kjernen, faller. Mekanismen er ikke prøvd.

| Steg | Forløpet som virker fra skjema til visning | Regelen fra avsnitt 5 som prøves her |
| --- | --- | --- |
| 0 | Sammenligningsgrunnlaget er lagret, og registeret kan ha flere prøver | |
| 1 | **Første hele sak:** TE oppretter, BH svarer, TE godtar. Med et eldre varsel i et dokument (N24) i samme transaksjon. Et gammelt svar avvises, etter at det siste er godtatt i samme prøve | |
| 2 | Dokumentene, filkravet, datoene, varselbyttet og den avsluttede saken | 73 B: skjemaet og serveren avviser et dokument uten fil |
| 3 | Vederlaget | 72 B: avslaget sammen med V6 og V7, i kjernen og brevet. VS-U146 punkt 16: `standpunkter.ts` gjennomgås og kopieres ikke uendret |
| 4 | Fristen, med forespørselen i samme sak | 71 B: BH spør om varsel A, og TE krever på B |
| 5 | Flere saker, med låsing. N53d prøves i begge rekkefølger, og et annet prosjekt røpes ikke | |
| 6 | Endringsordren, fristdatoen og fullmakten | SU-54 og EO-U77: 10 dager, bestridt, erstattet med 14. Prøves med dager, i skjemaet, fullmakten og brevet |
| 7 | Endringsordren på papir | EO-U77 på nytt, med en avsluttet sak |
| 8 | Bestridelsen, fradragene og rapporten samlet | |
| 9 | Sluttkontrollen, og prøven av byttet **og av å gå tilbake**, mot egen base, før brev leveres | |
| 10 | Byttet | |

En `git revert` tar bare tilbake koden, ikke journalen, leveringsoppdragene eller basen. Steg 3 og 4 kan gå samtidig når det felles for kravversjonen, posten og varselet er på plass i steg 3.

**Registeret:** `proeves = ["kjernen", "lagringen", "brevet", "visningen"]` på raden, valgfritt. Står det der, har `bygget` testene under hvert av navnene, og raden er bygget når alle har en. Uten feltet virker det som i dag. Det er en endring i `docs/verktoy/saerregler.py` og README, og hører til steg 0.

## Kortversjonen

- «Enige om 140 000 kr» blir «Godtatt 140 000 kr». Eksempelet er C7: Varselet er etter 34.1.3, og da er et delbeløp riktig. Si at det gjelder utgifter til nedsatt produktivitet.
- Den lover for mye om byggemåten. Den må si at den første hele saken avgjør om en ny mappe er riktig.
- Åpne spørsmål: godkjenningen av byggemåten, navnene, force majeure og det korte brevet. 71–73 og rekkefølgen i 72 B er godkjent.

## Kan starte før målbildet er godkjent

#3506, #3508 og #3512. Skissene. Sammenligningsgrunnlaget: journalene, brevene og rapporttallene lagret slik de er nå, før de lages på nytt. Prøvene av skriveveien i basen: opprettelse, filer, gjentatt og samtidig sending, og levering. Tester for radene uten test, bare dem som er med videre. **Venter:** formatet, hendelsesnavnene og migrasjonen.

## Mot modellen

- Avslaget på justeringen står likt i modellen og formatet, etter 34.1.2 og foran 34.1.3 og 34.3.3. Forskjellene som gjenstår, står i [formatet](formatet.md#kjernen-og-modellen).
- Modellen henter datoen fra dokumentet, og formatet fryser den i henvisningen. Begge har én dato for varselet i saken etter 6.1.

## Ikke kontrollert

NS 8407 er ikke lest for disse utfallene, og svarregisteret er bare søkt i for spørsmålet over. De andre vedtakene Codex viser til, er lest i vedtaksteksten, men OV-U89 og MM-U59 bare i utdrag. Radene er fordelt på stegene av et skript, og ikke lest rad for rad.

# Kontrollen av versjon 2

26.12.2026. [De ti funnene](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8077776437), prøvd mot vedtakene på `main` (`189f72c`).

| Nr. | Utfall | Hva som er gjort |
| --- | --- | --- |
| 1. Svaret i en annen sak | **Rettet** | Det første brevet med dager på varselet er svaret og sier det selv, uansett sak. Et senere krav kan ikke ta plassen. Prøvd med tre saker, med bytte av varsel og i begge rekkefølger samme dag (N53, CF-22 til CF-25, CF-27). Mottaksdatoen kan også oppgis etter en begrunnelse uten den (CF-26) |
| 2. Fordelingen av de krevde dagene | **Rettet (74 A)** | Hver del har `krevd` ved siden av det byggherren godkjenner. 9 og 10 av 14 dager på stein gir ulike brev med de samme tallene (LD-5). Null for hele posten har én form |
| 3. Regningsarbeid og avslag på justeringen | **Rettet, uten et nytt spørsmål** | Den andre oppgjørsformen, avslaget og så 34.3.3 (V31, CF-31). Svarregisteret sier ikke noe annet |
| 4. Svar vedtakene utelukker | **Rettet** | Begrensningene, avslaget på justeringen og det som ikke er sagt, regnes ut, så de kan ikke utelates (RS-06, CF-21 og N65). Et beløp for en post uten beløp avvises. Er det krevd et tilbud, er det ikke noe sammenfall om posten (CF-28). En forespørsel har høyst én mottaksdato i hvert brev |
| 5. Hva som kan vente | **Rettet** | Nytt skille i [formatet](formatet.md#de-fire-punktene-i-del-d). PNS er lagt til (CF-29). Enhetsprisen og det korte brevet kan ikke vente |
| 6. Fristen og fullmakten | **Rettet** | 10 og 10, så 10 og 14, og så 14 og 14, også på papir (CF-30). SU-54 er regnet med dager |
| 7. Steg som ikke kan oppfylle sitt eget krav | **Rettet** | [Hvert steg](byggestegene.md) sier hva som prøves på nytt senere, og hvilke deler av #818 det trenger |
| 8. Den første hele saken | **Rettet** | Steg 1a og 1b, og ett kriterium for byggemåten, som falt 26.12 |
| 9. Registeret | **Rettet** | Hver rad uten et steg har en ansvarlig og et tidspunkt. Registeret slettes ikke før sammenhengen mellom regel og prøve finnes et annet sted |
| 10. Kortversjonen | **Rettet** | [Skrevet på nytt](kortversjon.md). Den sier hva som er vedtatt, hva som er prøvd, og hva oppdragsgiver blir spurt om |

**Avvist (i nr. 9):** at SL-22 og SL-23 gjelder noe annet i steg 8. Steget mente to rader med samme ID i [tabellene 23.12](../../vedtaksregister/vurdering-tabeller-til-vedtakene-2026-12-23.md), og ikke radene i registeret. Steget sier det nå.
