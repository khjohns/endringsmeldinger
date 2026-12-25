# Punkt 15–25 og tabellen mot modellen

Antall: lik 39, bare i teksten 13, kjent, ikke rapportert 3, kan ikke modelleres 6, ulik 10. I alt 71.

Navn som `c0` er forløp i `AvvikB.lean`. Numrene er ulikhetene i sluttrapporten.

| Ledd | Definisjon | Utfall | Merknad |
| --- | --- | --- | --- |
| 15a bare endringsordren endrer fristene | `fristen`, `steg` | lik |  |
| 15b på papir, registrert i skjemaet | `Hendelse.ordre`, `papirordrenVirker` | lik | o0 |
| 15c «ikke i en endringsordre ennå», forsering | ingen | bare i teksten | visning |
| 15d svarer på forholdet og kravene, summen av ordrene | ingen | kjent, ikke rapportert |  |
| 15e stenger sakene | `stengt`, `ordrenStenger` | lik | o0 |
| 15f dokumenter uten merke etterpå | `etterOrdren`, `ordrenTarBortMerkene` | lik |  |
| 15g uenig: ny sak | `tom true` | lik | én sak om gangen |
| 16a én ting etter én bestemmelse | `Varsel` | lik |  |
| 16b to ting eller to bestemmelser er to varsler | `Varsel` | lik | unntak: se 22/V5, d2 |
| 17a varslene sies i hver versjon | `Krav.varsler`, `Versjon` | lik |  |
| 17b flere varsler, også et registrert krav | `Krav.varsler` | lik |  |
| 17c svar i en annen sak følger ikke med | ingen | kan ikke modelleres | modellen har én sak |
| 17d kravposter uten varsel ved en endring | ingen | kjent, ikke rapportert |  |
| 17e kravet er selv varselet når et varsel mangler | `varsletIKravet` (bare 33.6.1) | ulik | nr. 7 |
| 17f påberopelsen er varselet etter 32.2 | `nyttForhold` | ulik | nr. 7 |
| 18a bytte for kravposten i et kort brev | `viserTil`, `medHenvisning` | lik | c0 |
| 18b bytte for påberopelsen | ingen | kjent, ikke rapportert |  |
| 18c uendret til byggherren har svart | `henvisningenVenter` | lik | c0; teksten uklar i c2 |
| 18d varsel uten grunn kan ikke byttes til | `grunnenMaaSies` | lik |  |
| 19a følger nye versjoner og kravposter | `nyVarselstilling`, `Gjelder.alle` | lik |  |
| 19b innsigelse bare for noen: de andre uendret, nye må besvares | `bareForAndre`, `uavklart` | lik | n2 |
| 19c det samme etter frafall for noen, eller når «i tide» er sagt før | `bareForAndre`, `maaAvklares` | ulik | nr. 5 |
| 19d varsel uten grunn: svar for hver kravpost | `maaAvklares` | lik |  |
| 19e bygger på noe annet: varselet mangler | `forSent v (.bare [p])` | lik | grunnen skilles ikke ut |
| 19f egen dato, begge datoene i brevet | ingen | bare i teksten | brevet |
| 20a to eller flere beløp med forutsetninger | `Svar.beloep`, `Tilfelle` | lik | a0 |
| 20b 0 kr uten at det oppgis, når kravet er tapt eller fremdriften ikke ble hindret | `erTapt`, `svaretKanSendes` | ulik | nr. 3 |
| 20c innsigelsen om hindringen er en del av svaret | `ikkeHindret` | lik |  |
| 20d den gjelder alle fristene | `ikkeHindret` per frist | ulik | nr. 4 |
| 20e bare én frist ikke hindret: dagene avslås | `svarer` med 0 for `[]` | lik |  |
| 21a frafall mot et varsel i et kort brev, godtakelsen står | `iTide`, `frafallAlene` | lik | k0 (30 A) |
| 21b det samme for hindringen | ingen | ulik | nr. 1 |
| 22a innsigelsen godtatt: beløpet hvis den fører fram | `tilfellet`, `godtarOmVarselet` | lik |  |
| 22b 0 kr etter punkt 20 er sammenfall | `erTapt`, `forutsetninger` | ulik | nr. 2 |
| 22c ellers må beløpet også godtas | `godtattBeloep` | lik | vx |
| 22d å godta et beløp er ikke å godta innsigelsen | `Godtakelse.medgir` | lik | b0 |
| 22e senere kravpost er ubesvart, innsigelsen godtatt | `gjelderVersjonen` | lik | ny versjon: ee |
| 23a spør om hvert varsel før svaret | `svaretKanSendes` (bare uavklart) | bare i teksten | visning |
| 23b spør igjen etter rettet dato, nytt varsel eller ny påberopelse | ingen | kan ikke modelleres | varselet har ingen dato |
| 23c aldri innsigelse: ikke «i tide» | `ikkeNevnt` | lik |  |
| 23d ubesvart eller ikke krevd: bare varselet | `omVarseletKanSendes` | lik |  |
| 23e besvart: ny innsigelse i et nytt svar | `innsigelseMedSvar` | lik | siste ved 23 |
| 23f det samme for et varsel det byttes til | `omVarseletKanSendes`, `Henvisning.nye` | lik | c0 |
| 24a si fra uten ugrunnet opphold | ingen | bare i teksten | partenes plikt |
| 24b innlegg om at byggherren svarte for sent | ingen | bare i teksten | leses ikke |
| 25a datoen for pålegget eller kunnskapen | ingen | kan ikke modelleres | ingen slik dato |
| 25b varselet ikke før den dagen eller etter kravet | ingen | kan ikke modelleres | varselet har ingen dato |
| 25c svaret ikke før kravet | `registrertSvar`, ikke `lovlig .svarer` | ulik | nr. 8 |
| 25d datoen etter 34.1.3 | ingen | kan ikke modelleres | ingen slik dato |
| V1 varsel, frist og svarplikt | `p32_2` | bare i teksten | opplysninger |
| V1 alle kravene er tapt | `bygger`, `erTapt` | lik | v1 |
| V2 varsel, frist og svarplikt | `p33_4` | bare i teksten |  |
| V2 hele fristkravet er tapt | `foelge` | lik | b4 |
| V3 frist og svarplikt | ingen | bare i teksten |  |
| V3 hver versjon er et nytt varsel | `hverVersjonErEtVarsel` | lik |  |
| V3 begrenset | `foelge` | lik |  |
| V4 bare det første svaret er varselet | `Forespoersel.besvart` | lik | men se 17e |
| V4 ingen innsigelse etter 33.6.1 mot de svarte dagene, også i nye versjoner | `vernet`, `sperren` | ulik | nr. 6 |
| V4 uten dager gjelder 33.6.1 | `begrunner` | lik | kjørt |
| V4 begrunnelsen er ikke et svar: vises bare | ingen | bare i teksten | VS-U95 |
| V4 hele fristkravet er tapt | `foelge` | lik | kjørt |
| V5 frist og svarplikt | ingen | bare i teksten |  |
| V5 hele vederlagskravet er tapt, og andre varsler kan brukes | `Varsel.dekker`, `erTapt` | ulik | nr. 9, teksten gir to svar |
| V6 én type utgifter, frist, svarplikt | `Varsel` | bare i teksten | typen er bare nummeret |
| V6 begrenset | `foelge` | lik | vx |
| V7 frist, svarplikt, svar bare på varselet | ingen | bare i teksten |  |
| V7 begrenset | `foelge` | lik | vx |
| V8 bare en merknad | `Foelge.merknad`, `varslerMed` | lik | vx |
| Avsnitt 1: kontrakten kan endre radene | `Punkt.foelge` er fast | kan ikke modelleres | ingen kontraktsvalg |
| Avsnitt 1: formkravene og avtaleloven | ingen | bare i teksten |  |
| Avsnitt 2: andre meldinger leses ikke | `Punkt`, `Utsagn` | lik | finnes ikke som utsagn |
