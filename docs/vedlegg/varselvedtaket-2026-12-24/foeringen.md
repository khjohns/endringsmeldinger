# Til føringen av vedtaket

Utkast 5, 24.12.2026. Listene hører til [vedtaket](vedtaket.md), men er ikke en del av det. Ingenting her er ført eller bygget.

## 1. Kan dette gjøres enklere?

**Fjernet eller slått sammen:**

| Fjernet | Hvorfor det ikke trengs |
| --- | --- |
| «Det fristen regnes fra» som vilkår, og tabellen på to ganger to | Svaret følger varselet. Fristen står bare som en kolonne |
| Regelen om at det tidligste brevet er varselet, og letingen bakover i versjonene | Totalentreprenøren sier hvilket varsel kravet bygger på |
| De to betydningene av «nei» | «I tide» gjelder varselet. «Gjelder ikke P2» gjelder kravposten |
| Særregelen for datoen når et svar legges til | Ett prinsipp: datoen da det ble sagt. Parten sier om det står i brevet |
| Prinsipp 3 til 5 i utkast 1 | De er nå to: Hva svaret gjelder, og når løsningen spør |
| Lista med fem tilfeller i prinsipp 4 (utkast 2) | Prinsipp 3 sier hva svaret ikke gjelder av seg selv. Da er spørsmålet én setning |
| Spørsmålet når innsigelsen gjentas uten å nevne en kravpost som er holdt utenfor | Det byggherren har sagt, står. Byggherren kan si noe annet |
| Hele delen med unntak | Det kontrakten sier særskilt, står i raden det gjelder |
| Unntaket for en trukket påberopelse | Kontrakten sier ikke noe om det. Svaret følger varselet, som når et krav trekkes |
| Unntaket om at andre vederlagsvarsler også gjelder 34.1.2 | Totalentreprenøren kan vise til dem |
| Alt om 34.4 ut over én merknad | Kontrakten sier ingen følge |

**Det som ikke lot seg forenkle:**

| Står | Hvorfor |
| --- | --- |
| Avgrensningen i prinsipp 3, og de tre tilfellene i prinsipp 4 | Uten dem rammer innsigelsen kravposter byggherren ikke har uttalt seg om, og totalentreprenøren kan flytte en kravpost bort fra den |
| «Det ikke går fram hva varselet gjelder» | Et brev kan varsle om både stein og vinterarbeid. Uten forbeholdet rammer innsigelsen for steinen også vinterarbeidet, som kan være varslet i tide. Totalentreprenøren taper da uten at noen har sagt det. Løsningen vet det bare fordi totalentreprenøren sier det: Et eldre brev legges til med grunnen, eller med at den ikke framgår (VS-U139) |
| At byggherren svarer om innsigelsen når et svar legges til | Uten det blir innsigelsen stående uavklart, og ingenting får byggherren til å svare (svaret på 2a) |
| At et varsel uten innsigelse kan være ubesvart når et svar legges til | Ellers må byggherren si noe om varselet som brevet ikke sier (VS-U119) |
| Unntaket når totalentreprenøren har godtatt i løsningen | Uten det kan byggherren ta bort en enighet totalentreprenøren selv har bekreftet |
| At en ny versjon av dagene (33.6.1) er et nytt varsel, men ikke et nytt svar på forespørselen (33.6.2) | Kontrakten knytter det ene til dagene og det andre til forespørselen |
| At enigheten er uklar når ingen nevner innsigelsen | Løsningen kan ikke vite hva partene mente |

## 2. Postene

**Oppheves,** når normene som flyttes, har fått et nytt hjem:

- VS-U86 og VS-U96, og tilleggene fra VS-U98 til VS-U129 som står i normene.md
- VS-U89, VS-U95 og VS-U132 til VS-U141 (VS-U141 er ikke merget, og bør ikke føres for seg)
- OV-U120, OV-U148 og MM-U64

**Oppheves delvis:** varselreglene i VS-U88 (punkt 8 og 9), VS-U97 (punkt 1, 2 og 4 til 9), OV-U89 og OV-U115 (punkt 11, 23 og 25), og det LV-U98 og LV-U109 sier om følgen av 34.4.

**Normene som gjenstår,** flyttes slik [normene.md](normene.md) sier i kolonnen «Forslag»:

| Nytt hjem | Normer |
| --- | --- |
| Brukerforløpet | 31, mest fra VS-U96 og VS-U137 |
| OV-U123, brev utenfor løsningen | 26 |
| LV-U84, LV-U85 og LV-U87, brevene | 28 |
| VS-U97, som blir vedtaket om passivitet og frister, med VS-U90 | 4 |
| MM-U59 og VS-U58, datoene | 11 |
| OV-U89, KT-U8 og hendelsesformatet | 14 |
| Andre vedtak, med høyst fem hver | 23 |

Til sammen 137. Tallene er en opptelling av kolonnen, og noen av normene står alt i det nye hjemmet. De 22 normene som bare står i feltet «Følge», må leses særskilt.

**Står uendret:** Grensen for å svare bare på varselet (til byggherren har svart på kravet, 96-33b) er praktisk og flyttes til brukerforløpet. Punkt 97-5 sier at løsningen bare viser utsagnet etter 33.7 og 34.3.3 annet ledd. Tabellen sier hva kontrakten bestemmer der, og endrer ikke hva løsningen viser.

## 3. Lagringen før den første reelle hendelsen (B-17)

| Det som må lagres | Status |
| --- | --- |
| Varselet hvert svar gjelder: brevet, bestemmelsen og tingen (grunnen, utgiften, forespørselen eller versjonen) | **Mangler for kravpostene.** Tas med i #3432 |
| Hva byggherren sa: `for_sent`, `i_tide`, `gir_opp` eller `gjelder_ikke` | Navnene er godkjent i #3432 |
| Om det gjelder varselet eller en kravpost | **Mangler.** Forskjellen avgjør om en ny kravpost er med. Tas med i #3432 |
| Om det står i brevet eller først ble sagt i løsningen, med datoen | Dekket av `om_innsigelsen` i #3432. Verdien `staar` trengs, for byggherren svarer om innsigelsen når et svar legges til (svaret på 2a) |
| At det ikke er varslet for kravposten | **Mangler.** Trenger en egen verdi. Tas med i #3432 eller #3413 |
| Varselet kravet bygger på, i hver versjon og for hver bestemmelse | #3347 krever valget bare i to tilfeller. **Må utvides** |
| Grunnen til justeringen | Dekket av #3413 |
| Om totalentreprenøren har godtatt i løsningen, eller aksepten er lagt til | Avgjør om enigheten regnes på nytt (spørsmål 4). Må kontrolleres i formatet |
| Hvilken dato varselet hadde da byggherren svarte | **Mangler.** Trengs for å se at datoen er rettet etterpå, hvis det ikke leses av rekkefølgen i journalen |
| Om aksepten også gjelder innsigelsen | **Mangler** for en aksept som legges til. Trenger et issue |
| Kontraktens verdier i tabellen | **Mangler.** Trenger et issue. Ingen verdi trengs i hendelsene |

## 4. Det oppdragsgiver må se

Fire spørsmål og fem valg står i [framleggingen](framlegging.md), med [svarene](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8027588687).

## 5. Koden, PR-ene og issuene

| Hvor | Hva |
| --- | --- |
| `kjerne/utledning/innsigelser.ts` | `FRISTEN_REGNES_FRA`, `avgrensetTilAndre` og `erGittOpp` kan falle bort. Oppslaget blir varselet og kravposten |
| `sakenForSvaret` og `varseletForKravposten` | Trengs ikke for saker der svaret og kravet lagrer varselet |
| #3446 | Retter en feil som finnes i dag. Letingen den samler, faller bort senere. Orkestratoren avgjør om den merges før ombyggingen |
| #3456 | Venter. VS-U138 følger av prinsipp 3. «Glemt varsel» blir den samme handlingen som i prinsipp 2 |
| #3463 | Visningen av innsigelsen kan stå. «Vises bare» faller bort for et nytt varsel, og teksten når byggherren gir den opp, må skille varselet fra kravposten |
| #3294, PR 2 | Bekreftelsen står (svaret på 2a). Bestillingen må skrives om for datoen (2b) og for svaret som totalentreprenøren legger til |
| #3432 | Utvides etter del 3 |
| #3413 | Fortsetter. Skjemaet spør for P2 i det samme svaret. En egen verdi for «ikke varslet» |
| #3347 | Utvides etter spørsmål 1: hver versjon sier varselet. Sperren etter et trekk av påberopelsen (SL-44 og SL-45) faller bort etter spørsmål 3 |
| Radene IM, IV og EP | Fasiten rettes for radene som er merket «endret» i [eksemplene](eksempler.md), og IV-radene for 34.4 utgår eller skrives om |

## 6. Det som skal hindre at vedtaket vokser

En vakt i `docs/verktoy/vedtaksregister.py` kan kontrollere dette, og feile i CI:

1. **Lengden.** Teksten er høyst 8 000 tegn. I dag gir verktøyet bare et varsel ved 30 000.
2. **Ingen tillegg.** En post kan ikke endre, presisere eller snevre inn dette vedtaket. Den må erstatte teksten.
3. **Ingen tilfeller.** Teksten har ingen datoer, beløp, kravpostnumre som P1, eller ID-er som IM-41.
4. **Ingen egen del med unntak.** En særregel står i raden for bestemmelsen, med punktet i NS 8407. Uten et punkt er den ikke en særregel.
5. **Én rad per bestemmelse.** Testen sammenligner radene i tabellen med bestemmelsene i kjernen.

**Arbeidsregelen for et nytt spørsmål:** Svarer et prinsipp på det, føres det som en rad i eksemplene, ikke som et vedtak. Gjør det ikke det, er spørsmålet til oppdragsgiver hvilket prinsipp som skal endres.
