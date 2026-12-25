# Hullene i dekningen mot formatet

25.12.2026, for [#3498](https://github.com/khjohns/endringsmeldinger/issues/3498), etter [bestillingen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075815663). Kartlegging, ikke vedtak. TE er totalentreprenøren, BH er byggherren.

**Seks opplysninger mangler eller har feil form i formatet, og de må inn før den første ekte saken.** Bare én av dem kommer fra de 33 hullene. De andre fem er funnet i vedtakene, også de fra 25.12. Ingen spørsmål må besvares av oppdragsgiver før formatet bygges.

| Utfallet | Antall | Hullene |
| --- | --- | --- |
| Lukket | 21 | D1–D8, D10–D18, H4, H5, H9, H10 |
| Åpent og endrer det som lagres | 1 | D9 |
| Åpent, og kan tas senere uten å endre det som er lagret | 9 | H1, H2, H6, H7, H8, H11, H12, H13, H14 |
| Bevisst utenfor | 2 | H3, H15 |

**Lest på:** vedtaksteksten (`ab836d5`, og endringene i `3d1b7d0`), modellen (`be6559c`), formatet (`82bb932`) og NS 8407. «Punkt» uten mer er punktene i OV-U150 og VS-U146. «FM» er radene i [formatet](https://github.com/khjohns/endringsmeldinger/blob/82bb932/docs/vedlegg/maalbilde-kjernen-2026-12/formatet.md). «Svar 34» og lignende er svarene fra oppdragsgiver i [#3462](https://github.com/khjohns/endringsmeldinger/issues/3462).

## 1. Det som må inn i formatet

Navnene er forslag.

| Nr. | Det som mangler | Forslaget | Hvorfor det ikke kan vente | Kilden |
| --- | --- | --- | --- | --- |
| **M1** (D9) | Varselet etter 34.1.3 sier bare i fritekst hvilken type utgifter det gjelder (FM-18) | `utgifter`: `produktivitet` eller `rigg_og_drift`, ved siden av `gjelder` | Løsningen kan ikke tolke teksten i et sendt varsel | V6, OV-U89 punkt 1, 2 og 5. Også funnet i [prøven av kjernen](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8075340008) |
| **M2** | Journalen har ikke saksbehandleren eller tidspunktet for godkjenningen, og brevhodet har høyst én underskrift, uten stilling. FM-09 sier at brevhodet står | `godkjenning` i raden: ID-en til saksbehandleren og godkjenneren, med tidspunktene. Brevhodet får en liste med underskrivere og stilling | Brevhodet er frosset, og raden kan ikke endres | GFK-U34 punkt 5 og 6, EO-U49 punkt 3, [#818](https://github.com/khjohns/endringsmeldinger/issues/818) |
| **M3** | Punktene i et dokument har ikke egen ID (FM-03). Et brev kan bare vise til hele dokumentet | `id` på hvert punkt i `innhold`, og `element` i stedet kan vise til den | Brevet er sendt, så henvisningen kan ikke bli mer presis senere | Punkt 3, 4 og 8 |
| **M4** | Endringsordren kan ikke si at den også gjaldt en avsluttet sak (FM-68) | `gjelder_avsluttet`: sakene den gjelder, men ikke tar med | Endringsordren kan ikke rettes (EO-U49 punkt 41 og beslutningsdelen) | EO-U78, punkt 20, og designdelen i EO-U49 om en sak som var lukket |
| **M5** | Forespørselen følger bare varselet fra en avsluttet sak (FM-76). Tre felt bygger på en regel som er borte | `forespurt` også fra en åpen og en stengt sak. `svarte_dager`, `bygger_paa` og `krevd_foer` faller. **`dager` i svaret må stå** | Kjernen leser bare den ene saken | VS-U151, VS-U154 og VS-U155 |
| **M6** | En frist kan bare bestride én post i typene (`formatet.ts`). Teksten i FM-79 sier at den kan trenge flere | `bestrider` er en liste på fristen | Dagens form og en liste blir to former for det samme | RS-41, EO-U75, #3325 |

**Kontrollert:** Typesjekken av `formatet.ts` avviser M1, M3 og M6 (kjørt). M2, M4 og M5 er lest.

**M5 går mot [vurderingen av vernet](https://github.com/khjohns/endringsmeldinger/blob/be6559c/docs/vedlegg/vernet-2026-12-25/README.md)**, som sier at også `dager` faller. Teksten etter svar 67 B sier at løsningen skal vise «med hvor mange dager» TE svarte, og SU-50 sier at den nye saken gjør det. Uten feltet må serveren slå opp i den gamle saken hver gang.

### Forløpene

**M1.** TE varsler 3. oktober etter 34.1.3 og skriver «økte utgifter ved vegg B». 1. november krever de 200 000 kr for rigg og drift og 120 000 kr for nedsatt produktivitet. Med byggherrens konkurransegrunnlag trenger bare de 120 000 kr varselet. Løsningen vet ikke om brevet varslet det, og kan verken foreslå det eller spørre BH om riktig varsel.

**M2.** Saksbehandleren hos BH skriver 10. november et svar på 400 000 kr. Prosjektlederen godkjenner 11. november, og brevet sendes. Raden i journalen har bare prosjektlederen som avsender. Hvem som skrev svaret, og når det ble godkjent, står bare i tabellene for godkjenningen, mens GFK-U34 punkt 5 sier journalen. Brevet har én underskrift uten stilling. Orkestratoren kan velge at tabellene er nok, men underskriftene må inn i brevhodet uansett.

**M3.** I en e-post 1. oktober varsler TE etter 33.4 om stein og om vinterarbeid. Kravet 20. oktober gjelder 6 dager for stein og viser til e-posten. Lista i punkt 4 skal fortsatt vise at vinterarbeid bare er varslet i et dokument. Henvisningen er lik for begge, så løsningen må tolke ordet «stein».

**M4.** BH avslår forholdet i KOE-017 10. februar, og sender en endringsordre på papir med 5 dager 15. februar. TE godtar avslaget 20. februar, og saken er avsluttet. BH legger inn endringsordren 25. februar. Fristen får 5 dager, men ingenting sier at de gjaldt KOE-017. Det samme gjelder en endringsordre fra løsningen, der henvisningen kan være valgfri.

**M5.** BH ber 1. mars om dagene for stein i KOE-1. TE svarer 5. mars med 6 dager. Saken er åpen. 1. april krever TE 8 dager for stein i KOE-2 med det samme varselet. BH og TE skal se at BH spurte 1. mars, og at TE svarte 5. mars med 6 dager. Det må stå i kravet i KOE-2.

**M6.** En endringsordre har 5 dager i én post og 7 i en annen, for den samme fristen. TE bestrider begge 10. oktober og krever at det skal bli 14. Med plass til én post ser den andre ut som om den står, og fristen kan bli 14 + 7.

### Byggherrens egne krav og endringsordren på papir

- **#2714 og #3418:** Fant ingen felt som mangler. Parten står på raden, og resten kan legges til (FM-71). Løsningen må likevel si til BH at varselet deres sendes utenfor løsningen, før den første ekte saken (#3418).
- **#3000:** FM-68 sier at endringsordren på papir kan bygges senere. [Kravet i #3000](https://github.com/khjohns/endringsmeldinger/issues/3000) fra 25.12 sier at skjemaet må kunne ta imot den før den første ekte saken. FM-68, FM-70 og M4 må derfor avgjøres nå.
- **Resten av del D i #3498** er dekket av FM-10 til FM-12, FM-17 til FM-26 og FM-44 til FM-60, med M1, M3 og M5 i tillegg.

## 2. De 33 hullene

### Lukket

| Hullet | Stedet |
| --- | --- |
| D1 Hindringen | Punkt 15 (52 A). Modellen, rad 22. FM-54 |
| D2 Force majeure: dager, men ikke penger | Svar 31: ett svar på forholdet, som i dag. Punkt 12. TE må da starte en ny sak om force majeure, se H15 |
| D3 Frafalt pålegg | Svar 32 og punkt 19: Beløpene står til BH svarer på nytt |
| D4 Endringsordren svarer også på forholdet og kravene | EO-U49 punkt 15, 19 og 69. Modellen, rad 43 a. Teksten i VS-U146 gjentar det ikke |
| D5 Varsel fra den forrige saken | Punkt 10 (33 A). FM-21. For forespørselen, se M5 |
| D6 To brev som krysser hverandre | Punkt 12: Et eldre svar kan ikke godtas. `aksept.gjelder` er svaret (FM-66) |
| D7 Fullmakten før et registrert svar godtas | Punkt 1: Et dokument kan ikke godtas. For godkjenningen av brevet, se M2 |
| D8 Avslaget etter en ny påberopelse | Punkt 12 og KA-U92. Modellen, rad 34 |
| D10 V1 nevner bare pålegg | V1 og punkt 17 (35 A). FM-34 |
| D11 «Begrunnelsen er ikke et svar» | «V4 og V3»: vises uten følge. FM-55 |
| D12 Et eldre varsel om forholdet | Punkt 9 og 11 gjelder også påberopelsen. FM-24 og FM-28 |
| D13 Sluttoppgjøret | Punkt 18, og svar 24-14a om at det er utenfor |
| D14 Sperrene mot trekk | Punkt 19 og KA-U94. For et trukket krav mot en endringsordre gjelder EO-U76 punkt 4 |
| D15 Varslene om byggherrens løsninger | «Andre meldinger» under tabellen, og punkt 9: Brevet kan også brukes som varsel |
| D16 Innsigelse mot formen | Punkt 14: vanlig innsigelse, med formfeilen i begrunnelsen |
| D17 Rigg og drift forutsetter dagene | OV-U89 punkt 18 står. Orkestratoren [stilte det ikke](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8062375949) |
| D18 Avgrensningen | Svar 34 A |
| H4 Fradrag i modellen | KA-U94: Et krav er over 0 kr. Fradrag i endringsordren er et beløp under 0, eller `fradrag` uten beløp |
| H5 Forespørselen i modellen | Svar 58 og 67 B. Modellen, rad 28 og 29. Formatet må rettes, se M5 |
| H9 Svaret på det nye kravet | Punkt 12 (40 A). Modellen, rad 8 og 19. FM-57 og FM-58 |
| H10 Rettet dato og merket | Merket er borte. Punkt 11, modellen, rad 14 |

### Åpent, og kan tas senere

Et sendt brev mangler ingenting det må ha, og en senere løsning legger bare til noe.

| Hullet | Hvorfor det kan vente |
| --- | --- |
| H1 Pengekrav uten en egen rad (16.3, 20.4 og flere) | Ikke besvart. TE kan bruke «annet forhold» med 34.1.2, og BH skriver at en annen bestemmelse gjelder. En ny underkategori kan legges til |
| H2 15 % og avbestilling (44) | Avbestilling er utenfor etter svar 34 A. Et varsel om grensen regnes av endringsordrene |
| H6 En frist på en fridag (6) | Endringsordren lagrer dagene og ikke den nye datoen. Flyttingen er visning |
| H7 Tiltransport endrer fristene (12.2.2) | Fristene står i prosjektet. Punkt 7 sier at bare en endringsordre endrer fristen løsningen regner med, så setningen må da få et unntak |
| H8 Betegnelsene gjelder sporet | Visning |
| H11 Vedtatt, men ikke bygget | Registreringsbrevet og OV-U149 er borte. Igjen er fristen etter 35.2, som er visning, og regnestykket for rigg og drift, se under |
| H12 Mindre vedtak som mangler | Ett dokument for flere saker er løst i punkt 2, og ett brev for hver sak i M5 i VS-U146. Kravet om kostnadsoverslag (30.2, #1434) blir et nytt utsagn, og gebyrer etter regning bruker en form som finnes |
| H13 Brukerforløp uten steg | Test |
| H14 En frist som flyttes fram (31.2) | Posten tar 0 dager eller mer. Negative dager kan tillates senere, og en ny post kan erstatte den gamle. Til da er fristen løsningen viser, feil, og skjemaet bør si det |

**Regnestykket for rigg og drift (OV-U89 punkt 20–25):** FM-37 sier at det kan komme senere, mens #1724 sier at feltene må inn før den første ekte hendelsen. Begge kan ikke stemme. **Jeg anbefaler FM-37:** Beløpet er kravet uansett regnestykket (punkt 20), og ingen regel om utfallet leser tallene. *Eksempel:* TE krever 280 000 kr for 28 dager 1. november. Tallene står da i beskrivelsen, som enhetsprisen gjør (FM-36). Prisen er at de ikke kan sammenlignes med BHs egne tall i et eldre krav.

### Bevisst utenfor

| Hullet | Hvem som bestemte det |
| --- | --- |
| H3 Andre varsler og forespørsler (9, 29.2, 35.1, 38.1, 40.4) | Oppdragsgiver 25.12, svar 34 A, og «Andre meldinger» i den godkjente teksten |
| H15 Dager fordi BH har rett til dager (33.3) | Oppdragsgiver 12.10 og 17.10 i [#367](https://github.com/khjohns/endringsmeldinger/issues/367): «Ja 33.3 venter vi med». Gjelder all force majeure |

**H15 er større enn hullet sier:** Kategorien force majeure finnes, men formatet krever en underkategori, og den har ingen (kjørt mot typene i formatet, lest i kjernen). En påberopelse av force majeure kan derfor ikke sendes. Feltet kan gjøres valgfritt senere uten at gamle saker må endres.

## 3. Radene merket «må bekreftes»

**Ja, alle 186 er bekreftet.** Spørsmål 34 sa «186 rader i tabellen bygger på A», og oppdragsgiver svarte [«34 A»](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8064494872). Radene i `kontrakt.toml` er ikke endret, så merket står der fortsatt.

- **88 rader** bygger på KT-U8. Svar 34 A sier det samme.
- **70 rader** er BHs egne krav, gebyrer og dagmulkt. Også svar 24-14a, «ja, riktig», men bare «nå».
- **28 rader** gjelder regler i endringssakene løsningen ikke avgjør, for eksempel om TE må utføre arbeidet (35.1). Svar 34 A handler om det som *ikke* er en endringssak. De har bedre støtte i «Felles for vedtakene», som oppdragsgiver har godkjent: Partene avgjør hva de er bundet av.

## 4. Nye rader siden kl. 09.32

| Kilden | Nytt | Det som trengs |
| --- | --- | --- |
| Vedtakene | 19 poster: KA-U94 til KA-U96, OV-U150 til OV-U152, VS-U146 til VS-U155, EO-U77, EO-U78 og FO-U11. VS-U147, VS-U150 og VS-U152 er alt opphevet | Bare VS-U151, VS-U154, VS-U155 og EO-U78 endrer det som lagres (M4 og M5) |
| Handlingsregisteret, på vedtaksgrenen | To nye handlinger: U12, bytte av varsel, og I6, svar på et dokument og forespørsel om at det sendes. U6, U11, V1 og U10 er opphevet og heter O4 til O7. De 15 betegnelsene er uendret | U12 og I6 har form i FM-28 og FM-15. Tabellen må få de to radene og de nye ID-ene |
| Kjernehendelsene, bevis-sakene og brukerforløpene | Ingen | De må endres når vedtakene bygges |
| Forløpene og tabellene i vedtaksmappa | N52–N63, SU-21a, SU-50a til SU-50c og RS-38 til RS-43. RS-38 og RS-39 er utgått | Kontrollen av formatet leser en eldre commit (`b984de4`) og er grønn. Mot `ab836d5` mangler alle 22 (kjørt). De må skrives som data |

## 5. Rader kontrollert på nytt

Av «Bevisst utenfor» og «Sikret på en annen måte» er radene som gjelder innholdet i et brev, kontrollert. Tre fører til noe:

| Raden | Funnet |
| --- | --- |
| `HANDLING:U8`, `DII:A.1.4-1` | Godkjenningen er ikke i formatet. Se M2 |
| `HANDLING:V3` | Endringsordren på papir. Se M4 og #3000 |
| `NS:26.2-1` | Ingen vedtak sier om et beløp er med eller uten indeksregulering. *Eksempel:* TE krever 500 000 kr i 2028, og brevet sier bare «eks. mva.». Et valgfritt felt kan komme senere, og til da må det stå i beskrivelsen |

Disse tåler formatet, for de blir nye utsagn eller verdier som viser til ID-er som finnes:

- **Oppgavene over regningsarbeid (30.3.1),** som oppdragsgiver vil ha senere: Oppgaven viser til kravposten eller posten i endringsordren. BHs innsigelse (OV-U141) blir en ny verdi i `hvis`.
- **Forsering (33.8, FO-U11):** en egen sak som viser til fristsvaret.
- **At BH svarte for sent (32.3, 33.7 og 34.3.3),** og innsigelser mot et referat: innlegg.

## 6. Spørsmålene til oppdragsgiver

**Ingen må besvares før formatet bygges.** Navnene i M1 til M6 går inn i lista over navn som skal godkjennes.

**Ett spørsmål bør likevel stilles, for et nytt svar bygger på noe som er utsatt.** Det er ikke besvart i #3462 eller #3498.

**Skal totalentreprenøren kunne påberope force majeure i løsningen fra den første ekte saken?**
*Bakgrunn:* Oppdragsgiver utsatte punkt 33.3 i oktober. Svar 31 fra 25.12 sier at totalentreprenøren må opprette en ny KOE-sak når byggherren har rett i at det er feil forhold. I dag kan ikke den saken sendes.
*Eksempel:* Totalentreprenøren krever 14 dager og 300 000 kr 3. oktober på grunn av et offentlig påbud. Byggherren avslår forholdet 12. oktober og mener at det er force majeure. Totalentreprenøren vil ta de 14 dagene i en ny sak.

- **A (anbefalt):** Ja, som et eget forhold, der totalentreprenøren skriver grunnen. Løsningen avgjør ikke om vilkårene i punkt 33.3 er oppfylt. *Opphever utsettelsen i #367.*
- **B, som i dag:** Nei. Totalentreprenøren velger «annet forhold» og skriver at det er force majeure, eller sender kravet utenfor løsningen.

**Hvorfor A:** Med B blir forholdet lagret som noe det ikke er, og det kan ikke endres etterpå. **Mot A:** Byggherrens svar og brevene må lages, og oppdragsgiver har sagt at temaet er komplisert.

**Til orkestratoren, som arbeidsvalg:** M4 (henvisningen til den avsluttede saken), M5 (at `dager` står), regnestykket for rigg og drift, og at endringsordren på papir må være klar før den første ekte saken.

## Ikke kontrollert

- Ingen andre har lest dette. M2, M4 og M5 er lest og ikke prøvd som typer.
- De 849 radene er ikke gått gjennom på nytt. Av radene i «Sikret på en annen måte» er bare teksten i raden og vedtaket lest, ikke testene.
- Bevis-sakene i de to gruppene er ikke lest hver for seg.
- Svarene på spørsmål 69 og 70 var ikke kommet. Spørsmål 70 gjelder visningen og endrer ikke formatet.
