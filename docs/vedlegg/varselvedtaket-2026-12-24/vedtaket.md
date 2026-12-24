# Varsler og innsigelser

Utkast 7, 24.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462)). **Ikke vedtatt.**

## Hvorfor

Et krav kan tapes eller bli begrenset når varselet kommer for sent. Den andre parten må da si fra skriftlig og uten ugrunnet opphold etter å ha mottatt varselet. Ellers regnes varselet som gitt i tide (punkt 5). **Fristen løper fra hvert varsel. Derfor svarer byggherren på varselet, og ikke på saken, brevet eller beløpet.**

En *innsigelse* er her byggherrens utsagn om at et varsel kom for sent. En *kravpost* er en del av vederlagskravet. Der det ikke er kravposter, gjelder reglene kravet. «Punkt» er et punkt i NS 8407.

## Prinsippene

1. **Et varsel gjelder én ting etter én bestemmelse.** Gjelder ett brev to ting eller to bestemmelser, er det to varsler med hvert sitt svar. Kravet er selv varselet når totalentreprenøren ikke viser til et annet.

2. **Totalentreprenøren sier hvilket varsel kravet bygger på,** i hver versjon og for hver kravpost. Skjemaet fyller ut varslene kravposten sist bygde på etter den samme bestemmelsen.

3. **Svaret følger varselet, og står til byggherren sier noe annet.** Byggherren sier at varselet kom i tide eller for sent. Før svaret på kravet kan byggherren bare si at det kom for sent, eller gi en innsigelse opp. Svaret gjelder kravpostene som bygger på varselet, også nye, i en ny versjon og etter et trekk. Byggherren kan si at innsigelsen bare gjelder noen av kravpostene, eller at det ikke er varslet, for eksempel fordi trekket av påberopelsen også gjaldt varselet. «Ikke varslet» er et forbehold, ikke en innsigelse, og en innsigelse fra før står. Er svaret avgrenset, eller går det ikke fram hva varselet gjelder, gjelder svaret bare kravpostene byggherren har nevnt, til byggherren nevner flere. Et brev som ikke nevner innsigelsen, endrer den ikke.

4. **Løsningen spør byggherren når svaret mangler for en kravpost, eller når noe svaret bygget på, er endret:** varslene kravposten bygger på, datoen for varselet, eller at påberopelsen er trukket og sendt på nytt. Bare et svar om både varselet og kravposten svarer på spørsmålet. Til da gjelder innsigelsen kravposten hadde fra før, og en innsigelse uten avgrensning mot varselet den nå bygger på. Byggherren må svare når byggherren sender et svar på kravet eller legger til et svar, uansett hva det handler om. Da svarer byggherren også om hver innsigelse som står, med «Den står» fylt ut, også om en i det brevet. Står det ingen innsigelse mot varselet, kan byggherren la det være ubesvart når et svar legges til.

5. **Et utsagn har datoen da det ble sagt.** Sier avsenderen at det står i et brev, er det dagen avsenderen oppgir at brevet ble sendt. Ellers er det dagen parten sier det i løsningen. Løsningen viser også når brevet ble lagt til. Bare avsenderen kan si at et brev er et varsel, et krav eller et svar. Ellers er det dokumentasjon. En innsigelse som gjentas, beholder den første datoen. Den er ny når den gjelder et annet varsel, eller når byggherren har gitt den opp eller sagt «i tide» i mellomtiden. Brevet viser da begge datoene. Det gjør det også når innsigelsen utvides til en kravpost til, men da avgjør ikke løsningen hvilken som teller.

6. **Løsningen viser enighet når svaret godtar hele kravet uten forbehold og ingen innsigelse står, eller når totalentreprenøren godtar svaret.** Aksepten gjelder svaret slik det står, og summen er det svaret gir når innsigelsene og forbeholdene er riktige. Sto det da en innsigelse som svaret ikke nevner og byggherren ikke hadde bekreftet, gir aksepten ikke enighet. Da må totalentreprenøren godta på nytt, eller byggherren gi innsigelsen opp. Enigheten er fra dagen det siste av dette ble sagt. Er enigheten registrert, står den også når et eldre brev med en innsigelse legges til. Innsigelsen vises overalt der enigheten vises.

7. **Løsningen viser hva partene har sagt, og hva følgen er hvis varselet mangler eller kom for sent.** Den avgjør ikke om noe kom for sent, om formen eller innholdet var godt nok, når et brev kom fram, hva en enighet omfatter, eller hva et brev eller et trekk betyr. Et trekk vises med datoen ved varselet. Har byggherren ikke svart på varselet, viser løsningen det.

8. **Reglene er like for begge parter, også når byggherren varsler.** Totalentreprenøren må også si fra når et svar kontrakten krever, kom for sent. Totalentreprenøren kan si at selve innsigelsen kom for sent. Løsningen avgjør ikke om det er nødvendig.

[Eksemplene](eksempler.md) viser hvordan prinsippene skal brukes, og koden og testene følger dem. Strider et eksempel mot et prinsipp, er det eksemplet som rettes.

![Ett varsel, ett svar](varselet-og-svaret.svg)

## Tabellen

Tabellen har varslene løsningen leser. Fristen er «uten ugrunnet opphold» der ikke noe annet står. Kolonnen «Må kravet besvares?» gjelder om kravet er riktig. Innsigelsen må gjøres etter punkt 5 også der det står nei.

| Punkt | Hvem varsler | Varselet gjelder | Fristen regnes fra | Må kravet besvares? | Følgen når varselet mangler eller kom for sent |
| --- | --- | --- | --- | --- | --- |
| **32.2** Endring | Totalentreprenøren | Pålegget | Pålegget er mottatt | Ja. Ellers regnes pålegget som en endring (32.3) | Retten til å påberope pålegget som en endring er tapt |
| **33.4** Frist | Begge | Forholdet som hindrer | Kontrakten sier det ikke | Nei, først når dagene er krevd | Kravet på fristforlengelse er tapt |
| **33.6.1** Antall dager | Begge | Dagene. Hver ny versjon av dem er et nytt varsel | Dagene kan beregnes | Ja, når dagene er begrunnet. Innvendinger mot dagene er tapt når de ikke gjøres i tide (33.7) | Begrenset til dagene den andre måtte forstå |
| **33.6.2** Svar på forespørselen | Totalentreprenøren | Forespørselen. Varselet er det første svaret med dager eller med en begrunnelse for å vente | Forespørselen er mottatt. Den må ha opplysningene 33.6.2 krever | Ja, når svaret har dager (33.7). Byggherren kan ikke si at de dagene kom for sent etter 33.6.1. Kommer det flere dager i en senere versjon, gjelder en slik innsigelse bare dem | Kravet på fristforlengelse er tapt |
| **34.1.2** Vederlag | Totalentreprenøren. Ikke når saken gjelder en endring (34.1.1) | Forholdet. Et brev med et varsel etter 34.1.3, 34.3.3 eller 34.4 kan også brukes | Totalentreprenøren ble eller burde blitt klar over forholdet | Nei | Kravet på vederlagsjustering er tapt |
| **34.1.3** Særskilte utgifter | Totalentreprenøren | Hver type utgift | Totalentreprenøren ble eller burde blitt klar over at utgiftene ville komme | Nei | Retten til å kreve påløpte utgifter er tapt |
| **34.3.3** Justert enhetspris | Begge | Grunnen til justeringen | Grunnlaget for justering foreligger | Ja, også uten en pris. Innvendinger mot justeringen er tapt når de ikke gjøres i tide | Justeringen for den grunnen er begrenset til det den andre måtte forstå |
| **34.4** Regningsarbeid | Totalentreprenøren | Arbeidet | Før arbeidet settes i gang | Nei | Kontrakten sier ingen følge. Innsigelsen er bare en merknad og hindrer ikke enighet. Den er et forbehold først når byggherren skriver hvilken følge den har |

**Sluttoppgjøret** føres utenfor løsningen. Punkt 5 gjelder ikke krav som kommer første gang der. Der må byggherren som hovedregel gjenta innsigelsene sine innen betalingsfristen, ellers er de tapt (39.2).

**Kontrakten kan endre radene.** Da gjelder kontrakten. I byggherrens konkurransegrunnlag gjelder 34.1.3 bare nedsatt produktivitet og forstyrrelser, og ikke rigg og drift. Kravene til formen i punkt 5 er også strengere.
