# Varsler og innsigelser

Utkast 8, 24.12.2026 ([#3462](https://github.com/khjohns/endringsmeldinger/issues/3462)). **Ikke vedtatt.**

## Hvorfor

Et krav kan tapes eller bli begrenset når varselet kommer for sent. Den andre parten må da si fra skriftlig og uten ugrunnet opphold etter å ha mottatt varselet. Ellers regnes varselet som gitt i tide (punkt 5). **Fristen løper fra hvert varsel. Derfor svarer byggherren på varselet, og ikke på saken, brevet eller beløpet.**

En *innsigelse* er her byggherrens utsagn om at et varsel kom for sent. En *kravpost* er en del av vederlagskravet. Uten kravposter gjelder reglene kravet. «Punkt» er et punkt i NS 8407.

## Prinsippene

1. **Et varsel gjelder én ting etter én bestemmelse.** Gjelder ett brev to ting eller to bestemmelser, er det to varsler med hvert sitt svar. Kravet er selv varselet når totalentreprenøren ikke viser til et annet.

2. **Totalentreprenøren sier hvilket varsel kravet bygger på,** i hver versjon og for hver kravpost. Skjemaet fyller ut varslene kravposten sist bygde på etter den samme bestemmelsen.

3. **Svaret følger varselet, og står til byggherren sier noe annet.** Byggherren kan si at varselet kom i tide eller for sent, eller at det ikke er varslet, også før svaret på kravet. «Ikke varslet» er et forbehold, ikke en innsigelse, og en innsigelse fra før står. Svaret gjelder kravpostene som bygger på varselet, også nye, i en ny versjon og etter et trekk. Byggherren kan avgrense innsigelsen til noen av kravpostene. Er svaret avgrenset, eller går det ikke fram hva varselet gjelder, gjelder svaret bare kravpostene byggherren har nevnt, til byggherren nevner flere. Et brev som ikke nevner innsigelsen, endrer den ikke.

4. **Løsningen spør byggherren når svaret mangler for en kravpost, eller når noe svaret bygget på, er endret:** varslene kravposten bygger på, datoen for varselet, eller at påberopelsen er trukket og sendt på nytt. Bare et svar om både varselet og kravposten er nok. Til da gjelder både innsigelsen kravposten hadde fra før, og en innsigelse uten avgrensning mot varselet den nå bygger på. Byggherren må svare når de sender et svar på kravet eller legger til et svar, også om hver innsigelse et svar ikke nevner, med «Den står» fylt ut. Det er ikke en del av brevet. Uten en innsigelse kan varselet være ubesvart når svaret legges til.

5. **Et utsagn har datoen da det ble sagt.** I et brev er det dagen avsenderen oppgir at det ble sendt. Ellers er det dagen det blir sagt i løsningen. **Det løsningen viser, følger av hva som er sagt og når, og aldri av når brevet ble lagt til.** Den dagen vises også. Et eldre brev kan endre det som vises, men ikke det partene har sagt senere. Betyr rekkefølgen av to brev fra samme dag noe, vises begge, og det er ikke avklart hva som gjelder. Bare avsenderen kan si at et brev er et varsel, et krav eller et svar. Ellers er det dokumentasjon. En innsigelse som gjentas, beholder den første datoen. Gjelder den det samme brevet etter en annen bestemmelse eller en kravpost til, eller er den gitt opp i mellomtiden, vises begge datoene, og løsningen avgjør ikke hvilken som teller.

6. **Så lenge en innsigelse er åpen, gjelder svaret på kravet bare hvis varselet kom i tide, også når svaret ikke nevner innsigelsen.** Den er åpen til byggherren gir den opp eller totalentreprenøren godtar den. Å godta et svar som nevner innsigelsen, er også å godta den. Partene er enige når svaret godtar hele kravet slik det var da, eller når totalentreprenøren godtar svaret. Med en åpen innsigelse vises «enige hvis varselet kom i tide», og kravet er ikke avklart. Et forbehold virker på samme måte. Er innsigelsen godtatt, er summen null når kravet er tapt, og ellers tallet byggherren har oppgitt for det tilfellet. Mangler tallet, vises følgen uten sum. En innsigelse som blir sagt etter at de ble enige, vises, men er ikke åpen.

7. **Løsningen viser hva partene har sagt, og hva følgen er hvis varselet mangler eller kom for sent.** Den avgjør ikke om noe kom for sent, om form eller innhold var godt nok, når et brev kom fram, hva en enighet omfatter, eller hva et brev eller et trekk betyr. Et trekk og et ubesvart varsel vises.

8. **Reglene er like for begge parter, også når byggherren varsler.** Totalentreprenøren må også si fra når et svar kontrakten krever, kom for sent, og kan si det om selve innsigelsen. Løsningen avgjør ikke om det siste er nødvendig.

[Eksemplene](eksempler.md) viser hvordan prinsippene skal brukes, og koden og testene følger dem. Strider et eksempel mot et prinsipp, rettes eksemplet.

![Ett varsel, ett svar](varselet-og-svaret.svg)

## Tabellen

Tabellen har varslene løsningen leser. Fristen er «uten ugrunnet opphold» når ikke annet står. «Må kravet besvares?» gjelder om kravet er riktig. Innsigelsen må gjøres etter punkt 5 også der det står nei.

| Punkt | Hvem varsler | Varselet gjelder | Fristen regnes fra | Må kravet besvares? | Følgen når varselet mangler eller kom for sent |
| --- | --- | --- | --- | --- | --- |
| **32.2** Endring | Totalentreprenøren | Pålegget | Pålegget er mottatt | Ja. Ellers regnes pålegget som en endring (32.3) | Retten til å påberope pålegget som en endring er tapt. En endringsordre står uansett (31.3) |
| **33.4** Frist | Begge | Forholdet som hindrer | Kontrakten sier det ikke | Nei, først når dagene er krevd | Kravet på fristforlengelse er tapt |
| **33.6.1** Antall dager | Begge | Dagene. Hver ny versjon er et nytt varsel | Dagene kan beregnes | Ja, når dagene er begrunnet. Innvendinger mot dagene er tapt når de ikke gjøres i tide (33.7) | Begrenset til dagene den andre måtte forstå |
| **33.6.2** Svar på forespørselen | Totalentreprenøren | Forespørselen. Varselet er det første svaret med dager eller med en begrunnelse for å vente | Forespørselen er mottatt. Den må være sendt som brev og ha opplysningene 33.6.2 krever | Ja, når svaret har dager (33.7). Byggherren kan da ikke gjøre gjeldende at dagene kom for sent etter 33.6.1. Løsningen viser regelen, men sperrer ikke. Den avgjør ikke om vilkårene er oppfylt eller hvilke dager det gjelder | Kravet på fristforlengelse er tapt |
| **34.1.2** Vederlag | Totalentreprenøren. Ikke når saken gjelder en endring (34.1.1) | Forholdet. Et brev med et varsel etter 34.1.3, 34.3.3 eller 34.4 kan også brukes | Totalentreprenøren ble eller burde blitt klar over forholdet | Nei | Kravet på vederlagsjustering er tapt |
| **34.1.3** Særskilte utgifter | Totalentreprenøren | Hver type utgift | Totalentreprenøren ble eller burde blitt klar over at utgiftene ville komme | Nei | Retten til å kreve påløpte utgifter er tapt |
| **34.3.3** Justert enhetspris | Begge | Grunnen til justeringen | Grunnlaget for justering foreligger | Ja, også uten en pris. Innvendinger mot kravet er tapt når de ikke gjøres i tide | Justeringen for den grunnen er begrenset til det den andre måtte forstå |
| **34.4** Regningsarbeid | Totalentreprenøren | Arbeidet | Før arbeidet settes i gang | Nei | Kontrakten sier ingen følge. Innsigelsen er bare en merknad og er ikke åpen. Den er et forbehold først når byggherren skriver hvilken følge den har |

**Sluttoppgjøret** føres utenfor løsningen. Punkt 5 gjelder ikke krav som kommer første gang der. Der må byggherren som hovedregel gjenta innsigelsene sine innen betalingsfristen, ellers er de tapt (39.2).

**Kontrakten kan endre radene.** Da gjelder kontrakten. I byggherrens konkurransegrunnlag gjelder 34.1.3 bare nedsatt produktivitet og forstyrrelser, og ikke rigg og drift. Kravene til formen i punkt 5 er også strengere.
