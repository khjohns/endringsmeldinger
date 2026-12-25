# Utkast 13 mot Modell.lean

Forløpene (U1, i, p13 osv.) er kjørt i `Avvik.lean`.

| Punkt | Ledd | Definisjon | Utfall | Forløp eller grunn |
| --- | --- | --- | --- | --- |
| 1 | Bare brev og dokumenter meddeler | Hendelse, steg | lik |  |
| 1 | Skjemavalg er ikke sagt før brevet er sendt | – | kan ikke modelleres | Skjemaet er visning, ikke en hendelse |
| 2 | Avgjør ikke, kontrollerer ikke | – | kan ikke modelleres | En avgrensning. Modellen har ingen definisjon som avgjør det |
| 3 | Dokumentet endrer ikke utfallet | steg (bareBrevVirker) | lik |  |
| 3 | Unntak: papirordre | steg, Hendelse.ordre | lik |  |
| 4 | Det siste i brev, poster som ikke er nevnt er uendret | siPost, siForhold | lik |  |
| 4 | Ny versjon er ubesvart, frafalt pålegg består | siPost .krever, siForhold .paaberoper | lik |  |
| 4 | Svaret gjelder versjonen det viser til | siPost .svarer, Oppslag.krav | ulik | U2 |
| 5 | Ubesvart er ikke 0, form uten beløp | Stilling.krevd, Oppgjoer.form | lik |  |
| 5 | Overslag er en opplysning | – | bare i teksten | Modellen har ikke overslag |
| 6 | Bare egne utsagn er standpunkt | Brev.egne, registrert, harMerket | ulik | U3 (virkningen er lik, merket er ulikt) |
| 6 | Flere saker, fordeling | – | kan ikke modelleres | Modellen har én sak |
| 7 | Merket ved utfallet | harMerket | lik | Brukt på partens egne utsagn |
| 7 | Følger til summen, sakslisten og skjemaet, og hva brevene sier | – | kan ikke modelleres | Visning og brevtekst |
| 8 | Holde fast, frafalle | frafaltI, fulgtOpp, Emne.i | ulik | U6, U6b |
| 8 | Den andre kan svare eller godta (rettelse a), svar 29 A | gjelder, registrert, godtarRegistrert | lik | iv, 29A |
| 8 | Standpunktet går inn når det er godtatt, med forutsetningen | siPost .godtarRegistrert | ulik | U7 |
| 8 | Svar på en registrert godtakelse | – | bare i teksten | U21 |
| 8 | Spørsmålet, «ikke nå» | – | kan ikke modelleres | Visning |
| 9 | Merket borte etter brev om det samme, senere dag | fulgtOpp, sagtNyere | lik | p13 |
| 9 | Innsigelsen: holde fast eller frafalle | fulgtOpp (innsigelseAlltidMerket) | ulik | U4 |
| 9 | Gjentatt innsigelse som alt er med | alleredeMed | ulik | U5 |
| 9 | Kort brev om varselet er et brev om kravposten? | Utsagn.omhandler .viserTil | ulik | U19 (teksten er uklar) |
| 10 | Brevet viser til dokumentet og datoen | – | kan ikke modelleres | Brevtekst |
| 11 | Hele kravposten godkjent uten innsigelser | sammenfallet | ulik | U17 (bare betegnelsen, summen er lik), U8c |
| 11 | Godtar det siste svaret, nytt svar godtas på nytt | sisteSvar, besvarDetSomStaar | lik | i |
| 11 | Sammenfall om formen, summen, dager hver for seg | Svar.finn, summen, utfall | lik | F17 |
| 11 | Byggherren kan svare på det nye kravet etter godtakelsen | besvarDetSomStaar | ulik | U1 |
| 12 | Forutsetningen om forholdet | Utfall.utenForutsetninger | lik | p12 |
| 12 | Forholdet er en endringsordre | – | bare i teksten | U20 |
| 13 | Trekk av post, krav og påberopelse | Stilling.trekk, siPost | lik |  |
| 13 | Registrert trekk av påberopelsen trekker alle kravene | siPost .godtarTrekket | ulik | U14 |
| 13 | Tas opp ved nytt krav eller godtakelse, svar på trukket krav | besvarDetSomStaar (trukketStaar) | lik | vii |
| 13 | Registrert krav fra før trekket er uten merke, varslene er ikke trukket | fulgtOpp, siVarsel | lik | p13 |
| 13 | Sier hvilke krav de trekker når avslaget godtas | – | bare i teksten | Modellen krever det ikke |
| 14 | Når saken er avsluttet | – | bare i teksten | Modellen har ikke «avsluttet» |
| 14 | Åpnes bare ved ny påberopelse, og kravene sendes på nytt | siForhold .godtarOmForholdet, siPost .godtar | ulik | U15, U16 |
| 15 | Bare endringsordren endrer fristen, stenger, uten merke | fristen, steg, harMerket | lik | p15, p20 |
| 15 | Datoen på papirordren, «ikke i en endringsordre ennå», forsering | – | bare i teksten | Ingen dato i Hendelse.ordre |
| 16 | Én ting etter én bestemmelse | Varsel | lik |  |
| 17 | Varslene i hver versjon, flere varsler | Krav.varsler | lik |  |
| 17 | Kravet er selv varselet når det ikke viser til et | – | bare i teksten | Tom liste godtas og kan ikke rammes |
| 18 | Kort brev, uendret til svar på varselet | viserTil, medHenvisningen, svarPaaHenvisningen | ulik | U9, U10, v (to varsler) |
| 18 | Kan ikke bytte til et varsel som ikke sier hva det gjelder | siPost .viserTil / .krever | ulik | U11 |
| 19 | Rammer alt som bygger på varselet, også nye poster | siVarsel, rammer, bygger | lik |  |
| 19 | Nevner bare noen: de andre er ute av summen | siVarsel (.uavklart) | ulik | U13 (lik når innsigelsen er i brev, iii) |
| 19 | V3: hver versjon er et nytt varsel | – | bare i teksten | U23 |
| 19 | Datoen for en ny innsigelse | – | kan ikke modelleres | Brevtekst |
| 20 | To beløp, tapt gir 0, ellers ubesvart | Svar.beloep, Svar.finn, erTapt | lik | p20 |
| 21 | Står til den er frafalt, frafall for noen | siVarsel .iTide | lik |  |
| 21 | Etter frafallet gjelder beløpet hvis varselet kom i tide | sammenfallet (.godtatt) | ulik | U8c |
| 22 | Godtar innsigelsen, tapt gir 0, gjentakelse godtas på nytt | siVarsel .godtarOmVarselet, erTapt | lik |  |
| 22 | Ellers må beløpet også godtas | sammenfallet (.krevd) | ulik | U18 |
| 22 | Ny kravpost er ubesvart, med innsigelsen godtatt | sammenfallet, erTapt | ulik | U12 |
| 23 | Spørsmålene, og hva brevet sier | – | kan ikke modelleres | Visning |
| 23 | Ubesvart: svar bare på varselet | siVarsel, svarPaaHenvisningen | lik | F3 |
| 23 | Besvart: frafall bare i et nytt svar med beløp | siVarsel .iTide | ulik | U22 (ii) |
| 24 | Si fra skriftlig, innlegg | – | kan ikke modelleres | Løsningen leser ikke innlegget |
| 25 | Datoene må stemme | – | bare i teksten | Varsel har ingen dato i modellen |
| V1 | Følgen: tapt, alle kravene | Punkt.foelge, bygger | lik |  |
| V2 | Følgen: tapt | Punkt.foelge | lik |  |
| V3 | Følgen: begrenset | Punkt.foelge | lik | Ny versjon: se 19 |
| V4 | Følgen: tapt | Punkt.foelge | lik |  |
| V4 | Ikke innsigelse etter 33.6.1 når svaret har dager, bare det første svaret | – | bare i teksten | U24 |
| V5 | Følgen: tapt | Punkt.foelge | lik |  |
| V5 | Kravet kan også bygge på 34.1.3, 34.3.3 eller 34.4 | erTapt | ulik | U25 (teksten er uklar) |
| V6 | Følgen: begrenset | Punkt.foelge | lik |  |
| V7 | Følgen: begrenset | Punkt.foelge | lik |  |
| V8 | Følgen: merknad, hindrer ikke sammenfall | medStilling | lik | V8 |
| V1–V8 | Fristen og om byggherren må svare | – | kan ikke modelleres | Løsningen avgjør det ikke (punkt 2) |
