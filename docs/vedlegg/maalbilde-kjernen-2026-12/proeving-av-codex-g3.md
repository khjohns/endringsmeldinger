# Prøvingen av funnene fra Codex om radene med «Står» (G3)

25.12.2026. [G3a](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074602702) og [G3b](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074630732) er prøvd mot koden på `d981b8d` og vedtakene på `84c4bb3e` og `b984de4`. Appen er ikke i produksjon og har ingen reelle data. TE er totalentreprenøren, BH er byggherren.

**32 funn, som er 27 ulike. 30 av 32 holder.** Kolonnen «Prøvd» sier om forløpet er kjørt i kjernen eller bare lest.

| Utfallet | Rader | Ulike funn |
| --- | --- | --- |
| a) Endrer målbildet eller formatet | 8 | 7 |
| b) En feil eller mangel i dagens kjerne eller server, uavhengig av vedtakene om varslene | 22 | 18 |
| c) Holder ikke | 2 | 2 |

Formatet manglet bare to felt: `paalegger_endring` og `bestrider_ikke_lenger`. Resten av feilene i kartleggingen sto i rader med «Står».

## a) Endrer målbildet eller formatet

| Funnet | Hva som er rettet | Radene | PR | Prøvd |
| --- | --- | --- | --- | --- |
| A-1 og B-5. Forespørselen gjelder hele saken | Én for hvert varsel. Tre feilkoder stanser den feil i dag | FR-38, DO-75, FR-08 | 2 | Kjørt |
| A-2. Hele kravet får vernet og følgen av et sent svar | Bare dagene som bygger på varselet det ble spurt om, også i det første kravet: 4 / 10 og ikke 0 / 10 | FR-39, FR-40, FR-10, FR-11, FR-30 | 2 og 4 | Kjørt |
| A-6. Forespørselen tas imot uten et varsel etter 33.4 | Den avvises | FR-38, FM-41 | 2 | Kjørt |
| A-13. At begrunnelsen ikke er et svar, bare til det første kravet | I hvert svar. Spørsmål 2 i kartleggingen av fristen var alt besvart i vedtaket | FR-42 | 4 | Kjørt |
| A-14. «Kravet selv» i to versjoner etter hverandre er det samme varselet | Det er hver gang versjonen som sier det | VE-56 | 2 | Kjørt |
| A-9. Innsigelsen står etter at endringsordren godkjente kravet | Den er frafalt. Regnes av posten | VE-60 | 5 | Kjørt |
| B-16. Svar bare på varselet uten en innsigelse | Raden var feil, og kjernen er riktig: Etter V7 kan svaret alltid sendes | BR-59, VE-17 | – | Kjørt |

## b) Feil i dagens kjerne eller server

| Funnet | Resultatet | Radene | Issuet | Prøvd |
| --- | --- | --- | --- | --- |
| A-3 og B-11. Uenigheten regnes per gruppe | −20 000 kr, og riktig er +30 000 | FO-49, DO-88 | #3325 | Kjørt |
| B-10. Bestridelsen opphører ikke for én post | En annen sak kan ikke bestride posten, og en endringsordre om den andre avvises | FO-19, FM-79 | #3325 | Kjørt |
| B-9. Et nytt krav for posten avvises i den samme saken | `KRAVET_ER_TRUKKET` og `AVSLAGET_ER_GODTATT`. Etter 59 B gjelder det bare når kravet er trukket eller avslaget på kravet er godtatt | FO-19 | #3325 | Kjørt |
| A-7. For fristen tas kravet imot også når en annen sak bestrider posten | Den samme fristen kan få 15 + 16 dager | FO-19, FO-49 | #3325, føyes til | Kjørt |
| A-8. Et krav for én frist gjelder alle de bestridte fristene | De 7 dagene for frist B forsvinner når frist A får 8 | FO-49 | #3325, føyes til | Kjørt |
| B-12. Serveren leser ikke endringsordren som bestrides | `ENDRINGSORDREN_FINNES_IKKE` | SV-67, SV-74 | Mangler | Kjørt i kjernen, serveren lest |
| A-4 og B-3. Forsering kan ikke velges når alle dagene er godkjent subsidiært | 14 av 14 gir ikke valget, 13 av 14 gir det | FO-48, SV-64 | Mangler | Kjørt |
| A-5 og B-1. Fullmakten teller dager i erstattede poster | 24 dager, og riktig er 14. Verdien blir for lav | FR-53, SV-58, FR-21, FO-17 | Mangler | Kjørt |
| B-2. Et krav uten fast beløp er 0 kr | Riktig er «kan ikke regnes» | SV-59 | Mangler | Kjørt |
| A-15. Svaret på varselet kan være en tekst | «nei» gir full godkjenning, også etter 34.1.3 | VE-49 | Mangler | Kjørt |
| A-16. Brøkdeler av øre går tapt før kontrollen | Gjelder bare et direkte kall, ikke skjemaet | VE-62 | Mangler | Kjørt i kjernen, serveren lest |
| B-15. Endringsordren viser ikke kodene til kravene | Bare koden til påberopelsen | BR-70, BR-69 | Mangler | Kjørt |
| B-6. Endringsordren om svikt har et pålegg | Formatet får `paalegger_endring` | BR-70, FM-67 | #3288 | Kjørt |
| A-11. Et nytt svar gjentar ordren, med den utvidede teksten | – | FO-41 | #3211, forløpet føyes til | Kjørt |
| A-12 og B-14. En sak uten påberopelse | Den telles også som åpen | FO-47, SV-72 | #1499 | Lest |
| B-4. Det siste avslaget kan ikke godtas i visningen | Kjernen tilbyr det | SV-56, SV-57 | #3305 | Kjernen kjørt, visningen lest |
| B-7. Bare én underskriver, og ingen godkjenningspakke ved sending | Ikke bygget ennå | BR-69 | #818 og #3038 | Lest |
| B-13. Bare ett brev til godkjenning i saken | Riktig er ett for hvert av forholdet, vederlaget og fristen | SV-60 | #818, føyes til | Lest |

## c) Holder ikke

| Funnet | Grunnen |
| --- | --- |
| A-10. Sammenfall etter en tidligere godtakelse | Beskrivelsen av koden er riktig (kjørt), men sto alt i VE-13 og FR-18. VE-51 og FR-49 har fått unntaket |
| B-8. Kravposter som falt bort med påberopelsen, mangler i skjemaet | Riktig i dag (kjørt), men kan ikke skje etter 59 B: Saken er avsluttet. Kravposten i den nye saken er FM-75 |

## Regler som ikke er avgjort

Funnet mens funnene ble prøvd. Ingen av dem er lagt inn som en regel.

1. **Kan TE velge forsering når de har godtatt svaret på fristkravet, men ikke avslaget på forholdet?** *Eksempel:* BH avslår forholdet og godkjenner 13 av 14 dager hvis de tar feil. TE godtar svaret om dagene. I dag forsvinner valget. FO-U10 sier «ikke godtatt avslaget», og KA-U88 punkt 6 at godtakelsen ikke gjelder ansvaret. **Vi anbefaler ja:** Valget står til avslaget på forholdet er godtatt. Mot: Godtakelsen gjelder hele svaret på fristkravet, også avslaget på den siste dagen.
2. **Frafaller en post i endringsordren innsigelsen når den bare gir noe av kravet?** *Eksempel:* TE krever 100 000 kr, og BH sier at varselet kom for sent. Endringsordren gir 60 000 kr. Punkt 12 sier «ved å godkjenne kravet». **Vi anbefaler ja, for det posten gir,** og nei for et avslag eller 0 kr. Saken er stengt, så det påvirker bare det som vises, og en ny sak som bestrider posten.
3. **Hva gjelder et krav når to bestridte poster har dager for den samme fristen?** *Eksempel:* 5 dager i den ene og 7 i den andre, og TE krever 14. **Vi anbefaler** at kravet gjelder begge samlet, 14 mot 12, som i dag. Alternativet er at TE må velge én post.
4. **Teller fullmakten dagene i saken som bestrider en post, i stedet for dagene i posten, før den nye endringsordren er sendt?** *Eksempel:* 10 dager i endringsordren, og BH godkjenner at det skal bli 14. **Vi anbefaler 14, ikke 24.** Det følger av EO-U73 og EO-U77 punkt 4 lest sammen, men er ikke sagt.
5. **Følger forespørselen varselet også fra en sak som fortsatt er åpen?** Står i [formatet](formatet.md#spørsmål).

## Hvordan det er gjort

Fem lesere tok hver sin del av funnene, etter tema. Ingen funn er lest av to. Økta kontrollerte selv koden bak valget om forsering, fullmakten, svaret på varselet og oppgjøret for fristen. Forløpene ble kjørt med midlertidige skript som ikke ligger i repoet. Issuene er søkt gjennom på tittel og beskrivelse, ikke kommentarene. **Ikke prøvd:** serveren mot en base, visningen i nettleseren, og B-13 i SQL Server.
