<!-- Generert av dekning.py fra hull.toml. -->

# Hullene i dekningen, rangert

D-hullene kan endre teksten i utkast 13 og bør lukkes før vedtakene føres. H-hullene kan vente. TE er totalentreprenøren, BH er byggherren. «Kjørt» er kjørt i modellen ([resultatet](lean/resultat.txt)).

## Fellesnevnerne

| ID | Årsaken | Hullene | Løsningen |
| --- | --- | --- | --- |
| R1 | **En forutsetning er bare forholdet eller et varsel.** «Ordene» i utkast 13 definerer forutsetningen åpent, men reglene gjelder bare forholdet for hele saken (punkt 12) og varslene (punkt 19–23). Alt annet byggherren kan forutsette, har ingen regel. | D1, D2, D3, D17 | Én regel: En forutsetning gjelder det den nevner, for eksempel kravet på fristen. Byggherren sier beløpet når den slår til og når den ikke gjør det. Den står til byggherren frafaller den, og totalentreprenøren kan godta den. Prøvd i modellen for hindringen: to linjer, og alle bevisene holder. |
| R2 | **Brevet sier ikke hva det svarer på.** Et svar eller en godtakelse gjelder «det siste» i stedet for et bestemt brev. | D6, D8, D12, H9 | Svaret og godtakelsen viser til brevet de gjelder. Er det kommet et nyere, sendes de ikke. |
| R3 | **Teksten gjelder én sak.** Varsler, endringsordrer og dokumenter går på tvers av sakene, men teksten og modellen har bare én. | D5, D4, H2 | Si uttrykkelig hva som følger med fra en sak til en annen. Modellen trenger to saker for å prøve det. |
| R4 | **Tabellen har varslene om endringer, men sier ikke hva som gjelder for de andre.** NS 8407 har flere varsler, forespørsler og krav enn V1–V8. Avsnittet «Utenfor løsningen» nevner bare fem. | D18, D10, D13, D15, H1, H3, H15 | Avsnittet sier først hva løsningen leser: V1–V8 og kravene som bygger på dem. Alt annet er utenfor, med de viktigste nevnt. |

## Kan endre teksten før vedtakene føres

### D1 Hindringen av fremdriften (33.1)

Endrer: teksten og modellen. Årsak: R1.

TE krever 10 dager 3. oktober. BH svarer 12. oktober: 0 dager, for fremdriften ble ikke hindret, men 10 hvis den ble det. Modellen tar bare ett av tallene. Med 10 er det sammenfall om 10 dager uten forutsetninger (kjørt).

**Rettelsen:** En rad i tabellen: «33.1, hindringen. Ikke et varsel. Gjelder dagene i én versjon av kravet, og svares på i hver versjon. Følgen: 0 dager.» Og i punkt 20: «Reglene om innsigelser gjelder også når BH mener at fremdriften ikke ble hindret.» Følger av VS-U88 punkt 16 og 17.

Rader: `NS:33.1-1-hindring`, `KJERNE:standpunkt:hindring`, `BEVIS-MM:F-MM-F-33-6-1-nei-etter-33-4`

### D2 Force majeure: rett til dager, men ikke til vederlag (33.3)

Endrer: teksten og modellen. Årsak: R1.

TE påberoper et offentlig påbud som BHs risiko 3. oktober og krever 14 dager og 300 000 kr. BH mener at det er force majeure, og svarer 12. oktober 14 dager og 0 kr, men 300 000 kr hvis de har risikoen. BH kan bare godkjenne eller avslå forholdet for hele saken (kjørt).

**Spørsmål til oppdragsgiver:** Kan BH godkjenne forholdet bare for fristen?

- **A:** Ja (anbefalt). Dagene er da uten forutsetning, og beløpet forutsetter fortsatt at forholdet gir rett til vederlag.
- **B:** Nei. BH avslår forholdet, og TE starter en ny sak om force majeure, som i dag (GR-U40 punkt 9). Da må D5 løses.

Rader: `NS:33.3-5`

### D3 Et frafalt pålegg gjelder bare arbeid som er utført (32.3 c)

Endrer: teksten. Årsak: R1.

TE krever 600 000 kr 3. oktober. BH avslår forholdet 5. oktober, men sier 600 000 kr hvis det gir rett. BH frafaller pålegget 12. oktober, når en femdel av arbeidet er utført. Etter punkt 12 er 600 000 kr med i summen uten forutsetninger (kjørt).

**Spørsmål til oppdragsgiver:** Hva gjelder for beløpene BH har oppgitt før, når pålegget frafalles?

- **A:** BH oppgir i det samme brevet beløpet og dagene for arbeidet som er utført (anbefalt). Endringsordren for det kommer for seg. Til da er de gamle beløpene ikke med i summen.
- **B:** Som i dag (raden #235 og GR-U41): Beløpene gjelder uten forutsetning, og BH må selv sende et nytt svar.

Rader: `NS:32.3-1-c`

### D5 Varselet fra den forrige saken

Endrer: teksten. Årsak: R3.

TE varsler etter 33.4 i et brev 3. oktober og krever 20 dager. BH sender en endringsordre på 8 dager 9. oktober. TE starter en ny sak 12. oktober. Et registrert dokument er skrevet utenfor løsningen, så brevet fra 3. oktober kan ikke registreres der, og kravet 12. oktober blir selv varselet (punkt 17).

**Spørsmål til oppdragsgiver:** Kan TE vise til et varsel i en annen sak, også når det er sendt fra løsningen?

- **A:** Ja, for alle radene V1–V8 (anbefalt). BH svarer på det i den nye saken.
- **B:** Bare for 32.2, som i dag (GR-U40 punkt 11).

### D17 Rigg og drift i forlenget byggetid forutsetter dagene (34.1.3 og del II, B.2.16)

Endrer: teksten. Årsak: R1.

TE krever 28 dager og 280 000 kr for rigg og drift 1. november. BH svarer 10. november: 0 dager fordi varselet etter 33.4 kom for sent, 28 dager hvis det kom i tide, og 280 000 kr. TE godtar beløpet. 280 000 kr er med i summen uten forutsetning, selv om fristen står på 0 dager.

**Spørsmål til oppdragsgiver:** Kan BH si at beløpet for rigg og drift forutsetter dagene?

- **A:** Nei, som i dag (OV-U89 punkt 18) (anbefalt). BH kan svare 0 kr, eller skrive det i begrunnelsen. Teksten sier at innsigelsen etter 33.4 bare gjelder dagene.
- **B:** Ja. Beløpet får dagene som forutsetning og er ikke med i summen før de er avklart.

Rader: `DII:B.2.16-3`

### D18 Avgrensningen mot resten av kontrakten

Endrer: teksten. Årsak: R4.

TE krever 200 000 kr tilbake 3. november fordi BH har trukket et gebyr etter del II, B.4. Teksten nevner byggherrens egne krav, men ikke gebyrer, godkjenninger, reklamasjon, heving eller de andre meldingene i kontrakten. KT-U8 sier at løsningen dekker endringssakene, uten å nevne dem. 186 rader bygger på en slik lesning og er merket «må bekreftes».

**Spørsmål til oppdragsgiver:** Er alt i NS 8407 og konkurransegrunnlaget del II som ikke er en påberopelse, et varsel etter V1–V8, et krav på vederlag eller frist, et svar på dem eller en endringsordre, utenfor løsningen?

- **A:** Ja (anbefalt). «Utenfor løsningen» sier det i én setning, og nevner de viktigste. Partene kan sende andre meldinger i en sak som innlegg, og løsningen leser dem ikke.
- **B:** Nei. Oppdragsgiver sier hvilke av gruppene som skal med.

### D4 Endringsordren svarer også på forholdet og kravene

Endrer: teksten og modellen. Årsak: R3.

TE krever 500 000 kr 3. oktober. BH svarer 400 000 kr 5. oktober uten å ha svart på forholdet, og sender en endringsordre 9. oktober. Forholdet står som ubesvart for alltid, og summen er 0 kr (kjørt).

**Rettelsen:** Punkt 15: «Endringsordren svarer også på forholdet og på hvert krav i sakene den omfatter (EO-U49). Beløpene i den telles i summen av endringsordrene, ikke i sakens sum.» Vis til EO-U49 punkt 57 for når en ordre på papir ikke stenger saken.

Rader: `NS:32.3-1-a-ordre`

### D6 To brev som krysser hverandre

Endrer: teksten og modellen. Årsak: R2.

BH svarer 400 000 kr 5. oktober. TE skriver at de godtar. Før brevet sendes 7. oktober, svarer BH 350 000 kr. Godtakelsen gjelder da 350 000 kr (kjørt).

**Rettelsen:** Punkt 11: «Godtakelsen sier hvilket svar den gjelder. Er det kommet et nytt svar, blir den ikke sendt.» Følger av KA-U88 punkt 7 og 8.

### D7 Fullmakten før et registrert svar kan godtas

Endrer: teksten.

Prosjektlederen hos BH registrerer 12. oktober en e-post der de godkjenner 400 000 kr. TE godtar 13. oktober, før noen med fullmakt har sett den.

**Rettelsen:** Punkt 8: «Et svar byggherren har registrert, kan først godtas når det er godkjent etter fullmakten.» Følger av OV-U123 punkt 6. Testen mangler.

Rader: `DII:A.1.4-2`, `NS:4.2-2`, `HANDLING:U8`

### D8 Avslaget på forholdet etter en ny påberopelse

Endrer: teksten og modellen. Årsak: R2.

BH avslår forholdet 5. oktober, TE påberoper det på nytt 8. oktober og godtar avslaget 10. oktober. Godtakelsen har ingen virkning i modellen (kjørt), men KA-U92 sier at de kan.

**Rettelsen:** Punkt 11: «Det gjelder også avslaget på forholdet.»

Rader: `BEVIS:F-GR-06`, `BEVIS-MM:F-MM-G29`, `BEVIS-MM:F-1651-2`

### D9 Rigg og drift i byggherrens kontrakter (del II, B.2.16)

Endrer: teksten.

TE krever 200 000 kr for rigg og drift 20. november. Løsningen spør om varselet etter 34.1.3, og BH sier «for sent». Beløpet går ut av summen for et varsel kontrakten ikke krever.

**Rettelsen:** Under tabellen: «Løsningen følger dette og spør ikke om et slikt varsel for rigg og drift.» Følger av OV-U89 punkt 1, 2, 5 og 9.

Rader: `DII:B.2.16-4`

### D10 V1 nevner bare pålegg

Endrer: teksten. Årsak: R4.

En avgift øker 1. oktober. TE skal varsle etter 32.2 (26.3), men avgiften er ikke et pålegg, og fristen kan ikke regnes fra «pålegget er mottatt».

**Rettelsen:** V1: «Et pålegg, eller en annen endring som skal varsles etter 32.2 (14.4, 14.6, 15.2, 21.4, 24.2.2 og 26.3)». Fristen regnes da fra TE ble klar over forholdet. Følger av GR-U11.

Rader: `NS:14.4-2-a`, `NS:15.2-1-a`, `NS:21.4-2`

### D11 «Begrunnelsen er ikke et svar» er ikke et manglende varsel (33.6.2)

Endrer: teksten.

TE svarer 8. oktober på forespørselen at dagene ikke kan beregnes, og krever 10 dager 1. november. BH svarer at brevet fra 8. oktober ikke var et svar. Etter «Ordene» og V4 er hele kravet tapt hvis innsigelsen fører fram. Etter VS-U95 har standpunktet ingen virkning.

**Rettelsen:** V4: «At begrunnelsen ikke er et svar, vises bare (VS-U95).»

Rader: `NS:33.6.2-2-b`, `KJERNE:standpunkt:ikke_svar`

### D12 Et eldre varsel om forholdet (32.2)

Endrer: teksten. Årsak: R2.

BH sier 25. oktober at varselet etter 32.2 kom for sent. TE registrerer et varsel fra 18. oktober. Punkt 18 gjelder bare kravposter, ikke påberopelsen.

**Rettelsen:** Punkt 18: «Det samme gjelder påberopelsen og varselet etter 32.2.»

Rader: `BEVIS-MM:F-1600-1`

### D13 Sluttoppgjøret har egne regler (punkt 5 og 39.2)

Endrer: teksten. Årsak: R4.

BH gjør innsigelse 5. mars og gjentar den ikke i sluttoppgjøret. Punkt 21 sier at den står. Punkt 24 nevner ikke at krav som først kommer i sluttoppgjøret, er unntatt.

**Rettelsen:** Punkt 24: «Sluttoppgjøret har egne regler, og løsningen leser det ikke.»

Rader: `NS:5-3-d`

### D14 Sperrene mot å trekke og kreve på nytt

Endrer: teksten.

BH godkjenner et pålegg som en endring 5. oktober, og TE trekker påberopelsen 8. oktober. Punkt 13 tillater det, men i dag avvises det (KA-U51 punkt 7).

**Rettelsen:** Punkt 13: «Sperrene i KA-U51 punkt 7 og 8 og EO-U59 punkt 6 står.»

### D15 Varslene om byggherrens løsninger, og svarene på dem (24.2.2, 25.1.2, 25.2 og 25.3)

Endrer: teksten. Årsak: R4.

TE varsler 5. januar om en feil i en tegning. BH svarer 12. januar at løsningen står. TE krever 600 000 kr 1. mars. Etter 24.2.2 og 24.1 kan BH da ha risikoen. Registreres svaret som svar på forholdet, ser det ut som et avslag.

**Rettelsen:** «Utenfor løsningen»: «Løsningen leser heller ikke varslene etter 21.3, 23.3, 24.2.2, 25.1.2 og 25.2, eller svarene på dem. Det samme brevet kan også være et varsel etter V1, V2 eller V5 når TE sier det.»

Rader: `DII:B.2.11-2`, `NS:24.2.2-1`, `NS:24.2.2-2`, `NS:24.2.2-3`, `NS:25.1.2-1`, `NS:25.2-2-a`, `NS:25.3-1`

### D16 En innsigelse mot formen (punkt 5 og del II, B.2.4)

Endrer: teksten.

TE varsler på e-post 6. oktober og krever 100 000 kr 20. november. BH mener at e-posten ikke har formen kontrakten krever. Teksten sier ikke om varselet da mangler, eller om det kom for sent 20. november.

**Rettelsen:** «Ordene»: «Mener byggherren at varselet ikke har riktig form, sier de at det mangler, og skriver hvorfor.» Løsningen avgjør ikke formen (VS-U96 punkt 29).

Rader: `DII:B.2.4-4`

## Kan vente

### H1 Pengekrav uten en egen rad (16.3, 20.3, 20.4, 42.3.1, 49.4 og påslag ved tiltransport)

Endrer: vedtak mangler. Årsak: R4.

BH krever ti ekstra prøver 3. februar, og alle er i orden 17. februar. TE krever 85 000 kr 2. mai etter 20.4. Kravet har sin egen frist, men ingen følge er oppgitt. Føres det etter V5, kan hele kravet vises som tapt.

**Spørsmål til oppdragsgiver:** Hvor føres pengekrav som verken er en endring eller svikt hos BH?

- **A:** I en sak som «annet forhold», med varselet etter 34.1.2, og BH skriver i begrunnelsen at en annen bestemmelse gjelder (anbefalt).
- **B:** Utenfor løsningen.

Rader: `DII:B.2.9`, `DII:F.3.1`, `DII:F.3.2`, `NS:12.2.4-1`, `NS:12.4.2-1`, `NS:13.2.2-4`, `NS:13.2.2-5`, `NS:16.3-3`, `NS:20.3-2-b`, `NS:20.4-2-a`, `NS:20.4-3-a`, `NS:42.3.1-2`, `NS:49.4-2`

### H2 Reduksjoner på 15 % eller mer er avbestilling (44)

Endrer: vedtak mangler. Årsak: R3.

Kontraktssummen er 100 millioner kr, og fradragene er 13 millioner kr. Et nytt fradrag på 3 millioner kr gir 16 %. Da er hele reduksjonen avbestilling, og de tidligere fradragene er ikke lenger endringer.

**Spørsmål til oppdragsgiver:** Skal løsningen si fra når grensen nærmer seg?

- **A:** Nei. Løsningen avgjør det ikke, og partene følger det selv (anbefalt).
- **B:** Ja, som en opplysning når en endringsordre med fradrag lages.

Rader: `NS:44-2`

### H3 Andre varsler og forespørsler løsningen ikke leser (9, 29.2, 35.1, 38.1 og 40.4)

Endrer: vedtak mangler. Årsak: R4.

Delfristen er 1. oktober. TE spør 10. oktober om BH vil kreve dagmulkt, og BH svarer ikke. Dagmulkten for delfristen er tapt etter 40.4. Kravene i saken er uendret.

**Rettelsen:** Nevn dem i «Utenfor løsningen» sammen med D15. De kan sendes som innlegg.

Rader: `NS:9-1-b`, `NS:29.2-1`, `NS:34.2.2-2-b`, `NS:35.1-2`, `NS:35.1-3`, `NS:38.1-3`, `NS:40.4-1`

### H4 Fradrag i modellen (34.4)

Endrer: modellen.

TE krever 500 000 kr for P1 og −80 000 kr for P2, og BH godkjenner begge. Summen er 420 000 kr, men modellen regner bare med tall fra 0 og opp.

**Rettelsen:** Regn summen med fortegn (`summen` med heltall). KA-U88 punkt 3 har regelen.

Rader: `NS:34.4-2`

### H5 Forespørselen etter 33.6.2 i modellen

Endrer: modellen.

TE svarer på forespørselen med 14 begrunnede dager 5. oktober. BH sier at dagene kom for sent etter 33.6.1, og 6 dager hvis innsigelsen står. V4 og kjernen avviser det, men modellen tar det imot (kjørt).

**Rettelsen:** Legg inn forespørselen, svaret på den og sperren i V4.

### H6 En frist som ender på en fridag (6)

Endrer: vedtak mangler.

Overtakelsen er 1. oktober 2027. En endringsordre gir 15 dager. Løsningen viser lørdag 16. oktober. Gjelder punkt 6 for overtakelsen, er fristen mandag 18. oktober.

**Spørsmål til oppdragsgiver:** Skal løsningen flytte en ny frist som ender på en fridag?

- **A:** Nei. Løsningen viser den regnede datoen og sier fra når den er en fridag (anbefalt).
- **B:** Ja, til nærmeste virkedag.

Rader: `NS:6-1-b`

### H7 Tiltransport endrer fristene uten en endringsordre (12.2.2)

Endrer: vedtak mangler.

Overtakelsen er 1. oktober 2027. En kontrakt med overtakelse 1. desember tiltransporteres. Da er 1. desember den nye overtakelsen og 1. oktober en delfrist, uten endringsordre.

**Rettelsen:** Punkt 15: «I sakene er det bare en endringsordre som endrer fristene.» Fristene i kontrakten rettes i prosjektet.

Rader: `NS:12.2.2-1-c`

### H8 Betegnelsene gjelder sporet, men utfallet gjelder kravposten

Endrer: visningen.

P1 er trukket, P2 er godtatt og P3 er ubesvart. Teksten sier ikke hva sporet heter. Det finnes heller ikke en betegnelse når avslaget er godtatt og ett krav fortsatt står (punkt 13 og 14).

**Rettelsen:** Avgjøres når visningen tegnes. OV-U144 og MM-U62 punkt 4 må rettes samtidig.

Rader: `BETEGNELSE:spor:venter_paa_svar`, `BETEGNELSE:spor:enige`, `BETEGNELSE:spor:byggherren_har_svart`, `BETEGNELSE:spor:krav_sendt`, `BETEGNELSE:sak:avslaget_paa_forholdet_godtatt`, `BETEGNELSE:sak:kravene_avgjort`

### H9 Svar på det nye kravet, og justeringen som godtas bare hvis varselet kom i tide

Endrer: modellen. Årsak: R2.

TE krever 1 200 000 kr 3. oktober, BH svarer 400 000 kr 10. oktober, TE krever 1 900 000 kr 17. oktober og godtar 400 000 kr 24. oktober. BH godkjenner 1 900 000 kr 31. oktober. Svaret treffer kravet på 1 200 000 kr (kjørt).

**Rettelsen:** Modellen husker hver versjon av kravet (alt bestilt i #3462). En oppgjørsform må også kunne forutsette varselet etter 34.3.3.

Rader: `KJERNE:svar:vederlag`, `KJERNE:svar:frist`, `KJERNE:standpunkt:justering`

### H10 En rettet dato og merket

Endrer: modellen.

TE trekker kravet i et brev 10. oktober og registrerer en e-post datert 4. oktober. Den får ikke merket. TE retter datoen til 14. oktober.

**Rettelsen:** Punkt 9: «Er datoen rettet, gjelder den rettede datoen for merket.» Utfallet er uendret til et brev er sendt (punkt 3).

Rader: `HANDLING:U7`, `KJERNE:utsagn:retting`

### H11 Vedtatt, men ikke bygget eller testet

Endrer: testen.

Registreringsbrevet (LV-U110), retting av et feilregistrert krav (OV-U149), formelen for rigg og drift (OV-U89) og fristen etter 35.2 (VS-U97 punkt 10).

**Rettelsen:** Bygges og testes før den første ekte saken. Avvisningen av en godtatt endringsordre trenger bare en test.

Rader: `DII:B.2.16-2`, `DII:B.2.17`, `DII:D.1.9-3`, `NS:35.2-1`, `HANDLING:U10`, `HANDLING:U11`, `BEVIS:F-EO-15`

### H12 Mindre vedtak som mangler

Endrer: vedtak mangler.

Hvordan BH ber om et kostnadsoverslag (30.2, åpent i #1434). Om økte gebyrer kan gjøres opp etter regning, med påslag (26.3). At korrespondanse bare skal gjelde én sak (del II, D.1.2.1), når punkt 6 lar et dokument gjelde flere. Hva som skjer med en sak en sendt endringsordre ikke nevner.

**Rettelsen:** Tas når temaet bygges.

Rader: `DII:D.1.2.1-1`, `NS:26.3-3`, `NS:30.2-1-a`, `BEVIS:F-EO-24`

### H13 Planlagte brukerforløp uten steg

Endrer: testen.

BF-01V, 02B, 06, 14, 54, 55, 56, 57 og 58 er planlagt og kan ikke kjøres. Fant ikke vedtak som utsetter dem.

**Rettelsen:** Hvert forløp får steg eller et vedtak om å vente.

Rader: `FORLOP:BF-01V`, `FORLOP:BF-02B`, `FORLOP:BF-06`, `FORLOP:BF-14`, `FORLOP:BF-54`, `FORLOP:BF-55`, `FORLOP:BF-56`, `FORLOP:BF-57`, `FORLOP:BF-58`

### H14 En frist som flyttes fram (31.2)

Endrer: vedtak mangler.

En delfrist er 1. oktober. BH pålegger 9. august omlegging med ny frist 15. september. Den nye fristen kan bli dagmulktbelagt. En post om fristen i endringsordren tar bare 0 dager eller mer, så løsningen viser fortsatt 1. oktober.

**Spørsmål til oppdragsgiver:** Skal en endringsordre kunne flytte en frist fram?

- **A:** Ikke nå. Punkt 15 sier at en framskutt frist føres utenfor løsningen (anbefalt).
- **B:** Ja. Posten kan ha negative dager, og løsningen viser den nye datoen.

Rader: `NS:31.2-3-b`

### H15 Dager fordi byggherren har rett til dager (33.3)

Endrer: vedtak mangler. Årsak: R4.

En streik hos BHs leverandør gir BH rett til 14 dager 3. oktober. Det hindrer TE, som da også har rett til dager. TE har ingen egen måte å si det på, og BHs eget krav er utenfor løsningen.

**Rettelsen:** Ett forhold til under force majeure, eller en setning om at TE påberoper force majeure og skriver grunnen. Varselet er etter 33.4 (V2).

Rader: `NS:33.3-4`
