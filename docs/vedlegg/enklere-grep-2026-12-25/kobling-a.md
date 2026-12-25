# Koblingen for «Ordene» og punkt 1–14

O er «Ordene». A1–A10 og T1–T6 står i sluttrapporten, og forløpene i `AvvikA.lean`. Det som alt er kjent etter oppgaven, er ikke med.

67 ledd: 47 lik, 10 ulik, 5 kan ikke modelleres, 5 bare i teksten.

| Punkt | Ledd | Definisjon | Utfall | Kontroll |
| --- | --- | --- | --- | --- |
| O | Brev og registrert dokument | `Hendelse`, `Brev` | lik | lest |
| O | Et standpunkt gjelder én ting | `Emne`, `Utsagn.gjelder` | lik | lest |
| O | Påberopelsen | `paaberoper`, `Forhold` | lik | kjørt |
| O | Forutsetning: forholdet, varselet, hindringen | `Forutsetning`, `forutsetninger` | lik | kjørt |
| O | Innsigelse: for sent, mangler, ikke riktig form, ikke hindret | `Innsigelse`. Modellen har ett ord for de tre første | lik | lest |
| O | Frafall ved «varselet kom i tide» | `iTide`, `nyVarselstilling` | lik | kjørt (c) |
| O | Frafall ved «fremdriften ble hindret» | ingen. Bare et nytt `svarer` | ulik | A1, kjørt |
| O | Vedleggene er en del av brevet | ingen | kan ikke modelleres: modellen har ikke filer | - |
| O | Det samme for frister og dager | `Post.slag`, `Oppgjoer V` | lik | kjørt |
| 1 | Bare brev og registrerte dokumenter meddeler. Skjemavalg er ikke standpunkter | `Hendelse` har ikke andre veier inn | lik | lest |
| 2 | Løsningen avgjør ikke for sent, taushet, mening eller binding | ingen definisjon leser det | lik | lest |
| 2 | Kontrollerer ikke hvem som har sagt noe, eller datoen | ingen | kan ikke modelleres: modellen har ikke den virkelige avsenderen eller datoen | - |
| 3 | Bare et brev endrer utfallet, også i en sak ført på e-post | `steg`, `bareBrevVirker` | lik | kjørt |
| 3 | Unntaket for endringsordren på papir | `Hendelse.ordre` | lik | lest |
| 4 | Et standpunkt endrer bare det det gjelder. Kravposten som ikke er nevnt, er uendret | `nyKjerne`, `nyPost` | lik | kjørt (d) |
| 4 | Alt i brevet virker samtidig | `nyKjerne`, `Brev.sier` | lik | kjørt (c) |
| 4 | Et nytt svar erstatter det forrige, ikke det som er sagt om varselet | `faarSvar`, `nyVarselstilling` | lik | kjørt |
| 4 | Svaret gjelder versjonen det viser til, og en ny må besvares | `medSvar`, `harVersjon`, `staar` | lik | kjørt (d, e) |
| 4 | Det samme gjelder en ny versjon av påberopelsen | `registrertOmForholdet`. Svaret har ikke en versjon eller en datokontroll | ulik | A2, kjørt |
| 4 | Et frafalt pålegg er fortsatt frafalt | `ForholdTilstand.frafalt` | lik | kjørt. Uklart etter et nytt avslag, se T6 |
| 4 | Eksempelet med 350 000 kr | `nyPost` | lik | kjørt (c) |
| 5 | Forutsetningen om varselet følger beløpet, også når svaret er registrert | `foelgerMed`, `forutsetninger` | lik | kjørt |
| 5 | Forutsetningen om forholdet følger beløpet i et registrert svar | `foelgerMed` gjelder bare varselet | ulik | A3, kjørt |
| 5 | Oppfylt når byggherren godkjenner forholdet, frafaller pålegget, eller forholdet er en endringsordre | `forutsetninger` | lik | kjørt |
| 5 | Et beløp uten at innsigelsen nevnes, forutsetter at varselet kom i tide | `varslerMed`, `forutsetninger` | lik | kjørt (b) |
| 6 | Ubesvart er ikke 0 kr, også når beløpet mangler i svaret | `stilling`, `enighet` | lik | kjørt |
| 6 | Besvart uten beløp, bare oppgjørsformen | `Oppgjoer.form` | lik | kjørt |
| 6 | Et overslag er en opplysning | ingen | bare i teksten | - |
| 7 | Hver part registrerer bare det de selv har sagt | `velformet`, `Utsagn.part` | lik | lest |
| 7 | Sideentreprenørens varsler er totalentreprenørens egne | ingen | kan ikke modelleres: bare to parter | - |
| 7 | Et dokument om den andres utsagn er bare dokumentasjon | avvises i `steg`, og har da ingen virkning | lik | lest |
| 7 | Et dokument om flere saker fordeles i brev, og kan ikke besvares før det | ingen | kan ikke modelleres: én sak | - |
| 8 | Merket ved utfallet, med hva det gjelder og når | `harMerket`, `Utsagn.merkes` | lik | kjørt |
| 8 | Merket følger med til summen, sakslisten og endringsordren | ingen | bare i teksten | - |
| 8 | Varsler og en innsigelse som alt er med, får ikke merket | `merkes`, `alleredeMed` | lik | kjørt |
| 8 | Løsningen sier aldri at noe ikke er varslet, besvart eller trukket når et dokument sier noe annet | ingen. `stilling` gir «ubesvart» | bare i teksten | - |
| 9 | Frafalle i et kort brev | `frafaller`, `frafaltI` | lik | kjørt |
| 9 | Holde fast i et kort brev | `omVarseletKanSendes` krever et nytt svar når kravposten er besvart | ulik | A4, kjørt |
| 9 | Spørsmålet med en gang og «ikke nå» | ingen | bare i teksten | - |
| 9 | Merket er borte etter et brev om det samme. Tidligere brev må være fra en senere dag | `fulgtOpp` | lik | kjørt |
| 10 | Den andre kan svare eller godta til parten har sendt brev samme dag eller senere | `registrert`, `sagtSenere` | lik | kjørt |
| 10 | Byggherren kan godta et trekk når kravet også bare er registrert | `lovlig` krever `staarKrav` | ulik | A5, kjørt |
| 10 | Godtas bare beløpet, har innsigelsen i dokumentet fortsatt merket | `foelgerMed` tar innsigelsen inn, og `alleredeMed` tar bort merket | ulik | A6, kjørt |
| 10 | Å bare vise til dokumentet er ikke et svar | `varsler`, `viserTil` | lik | lest |
| 10 | En registrert godtakelse må totalentreprenøren selv sende | ingen utsagn for byggherren | lik | lest |
| 10 | Totalentreprenøren kan godta hvilket som helst av flere registrerte svar | `registrertSvar` | lik | kjørt |
| 11 | Brevet viser til dokumentet og har sin egen dato | nummeret i utsagnet, `Brev.tid` | lik | lest |
| 11 | Partene avgjør hvilken dato som gjelder | ingen | kan ikke modelleres: et forhold mellom partene | - |
| 12 | Sammenfall når hele kravposten i den siste versjonen er godkjent uten innsigelse | `enighet`, `sammenfall` | lik | kjørt (d, e) |
| 12 | Sammenfall når det siste svaret, eller et registrert svar, er godtatt | `godtattBeloep` | lik | kjørt |
| 12 | Et nytt svar og en ny innsigelse må godtas på nytt | `faarSvar`, `innsigelseMedSvar` | lik | kjørt |
| 12 | Sammenfall om bare oppgjørsformen | `Svar.form` | lik | kjørt |
| 12 | Summen, og dagene for hver frist for seg | `summen`, `avklart` | lik | kjørt |
| 12 | Et tidligere sammenfall vises bare med datoen | ingen | bare i teksten | - |
| 12 | Godtakelsen sier hvilket svar den gjelder | `godtar p svar ts` | lik | lest |
| 12 | Svaret kan godtas etter et nytt krav, som byggherren fortsatt kan svare på | `staar`, `nyPost` | lik | kjørt |
| 13 | Trekke en kravpost, kravet eller påberopelsen. Alle kravene følger påberopelsen | `trekk`, `trekkAlt` | lik | kjørt |
| 13 | Et trekk som godtas senere, rammer også et krav sendt etter trekket (a) | `trekkAlt` sletter alle versjonene uten å se på dagen | ulik | A7, kjørt |
| 13 | Sier hvilke krav de trekker når de godtar avslaget | `godtarOmForholdet` og `trekker` | lik | kjørt |
| 13 | Ta opp igjen med et nytt krav eller ved å godta det siste svaret. Et svar endrer ikke utfallet | `trukketStaar`, `nyPost` | lik | kjørt |
| 13 | Byggherren kan ta inn et registrert trekk eller krav | `registrertTrekk`, `registrertKrav` | lik | kjørt |
| 13 | Et registrert krav fra før trekket får ikke merket | `fulgtOpp` ser bare på totalentreprenørens brev | ulik | A8, kjørt |
| 13 | Varslene er ikke trukket | `trekk` endrer ikke `varsel` | lik | lest |
| 13 | Totalentreprenøren kan trekke påberopelsen når forholdet er en endringsordre | `lovlig` avviser, og `avsluttet` blir aldri sann | ulik | A9, kjørt |
| 14 | Avsluttet når påberopelsen er trukket, eller avslaget er godtatt og kravene trukket | `avsluttet` | lik | kjørt |
| 14 | Etter et trekk må forholdet påberopes og kravene sendes på nytt | `trekkAlt`, `lovlig` | lik | kjørt |
| 14 | Etter et godtatt avslag åpnes saken av et krav, en godkjenning eller et frafall | `avsluttet`. Åpnes også av en ny påberopelse og et nytt avslag | ulik | A10, kjørt |
