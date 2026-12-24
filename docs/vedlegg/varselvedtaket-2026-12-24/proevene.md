# Prøvene av utkastet

24.12.2026. Fasiten til de åtte første forløpene ble skrevet før den første leseren fikk teksten, og fasiten til 9–11 før den andre.

## Lesere uten forkunnskap

Tre ulike subagenter fikk bare teksten og [forløpene](forloep-for-leseren.md). De fikk ikke tegningen, eksemplene eller fasiten.

| Prøve | Teksten | Riktig | «Usikker» | Hva som ble rettet etterpå |
| --- | --- | --- | --- | --- |
| Dagens tekst, fra [vedlegget](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8023100256) | 56 000 tegn | 10 av 13 | – | – |
| 1 | Første utgave | 18 av 18 | 2a, deler av 2b og 8c | Forholdet mellom prinsipp 3, 4 og 5, de to datoreglene, dagen for enigheten, og hva skjemaet fyller ut når kravposten skifter bestemmelse. «Innsigelser» ble brukt i to betydninger i tabellen |
| 2 | Andre utgave, med tre nye forløp | 21 av 21 | Deler av 3c og 8c | Hvilken dato brevet nevner, unntaket i prinsipp 3, og ordlyden om punkt 33.7 |
| 3 | Tredje utgave | 21 av 21 | Ingen | Én setning i prinsipp 6, så «noe annet» bare gjelder dette varselet. **Rettingen er ikke prøvd på en ny leser** |

Forløpene i dagens prøve og i disse er ikke de samme, så tallene kan ikke sammenlignes direkte. **De tre forløpene dagens tekst ga feil svar på (1a, 2 og 3), er riktige i alle tre prøvene.**

**Svakheter ved prøven:** Jeg skrev både teksten, forløpene og fasiten. Leserne er språkmodeller, ikke fagfolk. Etter prøve 1 endret jeg spørsmål 8b: Fasiten sa at vernet i 33.6.2 også gjelder 14 dager i en senere versjon, og det sier ikke bestemmelsen klart. Nå gjelder spørsmålet de 10 dagene i svaret. Spørsmål 8c fikk et tillegg, og før prøve 3 sier forløp 3c at totalentreprenøren viser til e-posten.

### Fasiten

| Forløp | Fasiten | Kilden |
| --- | --- | --- |
| 1a | Nei. Byggherren svarer for P2 før svaret sendes | Svaret «Ja C», punkt 5 |
| 1b | Ikke av seg selv. Byggherren svarer for P3 | Svaret «Ja C», punkt 2 |
| 1c | Nei. Varselet om vinterarbeid er et eget varsel, og byggherren svarer på det | Svaret «Ja C», punkt 6, og punkt 34.3.3 |
| 2a | Det totalentreprenøren sier i versjonen 22. mars. E-posten av 10. mars varslet etter en annen bestemmelse | Svaret «Ja C», punkt 7, og svar 12 av 24.12 |
| 2b | Bygger P1 på varselet av 20. februar, står innsigelsen fra 8. mars. Bygger P1 på et nytt varsel, svarer byggherren på det, med den nye datoen | Svaret «Ja C», punkt 1 og 3 |
| 3a | Kravet 2. juni, til totalentreprenøren sier at kravet bygger på e-posten. Da er det e-posten | Svaret «Ja C», punkt 7 (her også for 34.1.2) |
| 3b | Den står mot kravet 2. juni. Byggherren svarer på e-posten når den er varselet | Svaret «Ja C», punkt 1 |
| 3c | 8. juli. Brevet viser både 9. juni og 8. juli | Svaret «Ja C», punkt 3 |
| 4a | Nei, innsigelsen står | VS-U137 punkt 18, svar 1.1 fra 23.12 |
| 4b | Uklart. Løsningen viser brevene, og ikke enighet | VS-U137 punkt 19, svar 1.4 fra 23.12 |
| 4c | 20. februar, begge deler | Prinsipp 6 (endrer svaret om datoen for et svar som legges til) |
| 5 | Enigheten står. Brevet vises | VS-U137 punkt 20, svar 6 av 24.12 |
| 6a | Nei. Svaret av 8. september står til byggherren sier noe annet | Punkt 5: fristen løper fra hvert varsel. Ny lesning |
| 6b | Ja, med datoen 24. september. Løsningen avgjør ikke om den kom i tide | Punkt 5, MM-U43 punkt 11 |
| 7 | Ja. P1 har datoen 10. mai, og P2 har datoen 17. mai | IV-83, uten det ekstra spørsmålet |
| 8a | Den står. Bare det første svaret på forespørselen er varselet | VS-U140 |
| 8b | Nei | Punkt 33.6.2 fjerde ledd |
| 8c | Innsigelsene mot kravet kan være tapt | Punkt 33.7 |
| 8c, tillegg | Innsigelsen av 27. oktober står | Trinn 1a, U2 syn A, og prinsipp 5 |
| 9 | Ja. Innsigelsen etter 34.4 er bare en merknad | Svaret om punkt 34.4 |
| 10 | Totalentreprenøren sier fra skriftlig uten ugrunnet opphold. Ellers regnes varselet som gitt i tide. Løsningen avgjør ikke når fristen er ute | Punkt 5 tredje ledd og 33.4 |
| 11 | Nei, svaret på B gjelder. Innsigelsen mot A står, og gjelder P1 igjen med den første datoen når totalentreprenøren viser til A | Svaret «Ja C», punkt 1 og 4 |

## De fem punktene som ikke var prøvd

Kjørt med [`aapne-punkter.ts`](proeve/aapne-punkter.ts), 17 kontroller uten avvik.

| Punkt | Svaret | Egen regel? |
| --- | --- | --- |
| 1. Enighet | En innsigelse som står, er en del av svaret. Partene er da bare enige når totalentreprenøren godtar den. Nevner ingen den, viser løsningen brevene og avgjør ikke | Prinsipp 7 |
| 2. En e-post som tier, eller bare nevner P1 | Taushet endrer ingenting. Byggherren svarer for P2 når e-posten legges til, med den dagens dato | Nei, prinsipp 4 til 6 |
| 3. Datoen for varselet rettes | Det er det samme varselet, så svaret står. Byggherren kan si noe annet, med ny dato | Nei, prinsipp 2 og 5 |
| 4. IV-83 | Innsigelsen gjelder P2 fra datoen for det siste brevet. Ingen spørsmål | Nei, prinsipp 5 |
| 5. Gitt opp idet et eldre brev legges til | Den dagen byggherren sier det, hvis det ikke står i brevet | Nei, prinsipp 6 |

## Radene

Kjørt med [`radene.ts`](proeve/radene.ts): 121 forløp uten 34.4, med 109 rader. **95 gir samme svar som i dag.** Leses et «nei» for alle kravpostene som at innsigelsen er gitt opp for varselet, er det 96. Avvikene har disse årsakene:

| Avviket | Rader | Årsak |
| --- | --- | --- |
| Byggherren får et spørsmål om et nytt varsel | EP-10, 11, 17, 18, 19, 26, 33, IM-09, 10, 44, 50, 65, IV-25, 26, 28, 65 | Punkt 1 i «Modellen er valgt» |
| Byggherren svarer for en ny kravpost | EP-04, 07, 08, IV-70 | Punkt 2 |
| Innsigelsen mot et annet varsel får ny dato | IM-08, 42, 57, og ti forløp der byggherren svarer på spørsmålet | Punkt 3 |
| Innsigelsen mot det første varselet står | IM-76, IV-06 | Punkt 4 |
| IV-83 | IV-83 | Endring D i [føringen](foeringen.md#4-det-oppdragsgiver-må-se) |
| Bare ved den andre lesningen av «nei» | IV-41, 45, 79 | Den lagrede raden sier ikke om «nei» gjaldt varselet eller kravposten. Se lagringen i føringen |

Når påberopelsen er trukket (IM-55, IV-33 og IV-62), er innsigelsen borte som i dag, og det nye varselet er ubesvart. Skriptet regner ikke det som et avvik.

**Oppgavene over regningsarbeid (30.3.1 og 30.3.2):** Tre ukeoppgaver, der den andre kommer for sent, går uten en ny regel. Hver oppgave er et varsel, og innsigelsen gjelder bare den andre. Kontrollerer byggherren den tredje for sent, er det totalentreprenøren som sier fra (prinsipp 9). Tabellen får to nye rader, og fristkolonnen må tåle dager. Om punkt 5 gjelder for oppgavene, er ikke avklart.

## Ikke prøvd

- Kjernen er ikke endret eller kjørt. Bare fasiten i testene er sammenlignet.
- De andre radene, blant annet dem for 34.4, er ikke kjørt.
- Rettspraksis og teori er ikke lest.
- Ingen andre enn denne økta har kontrollert kildelista.
