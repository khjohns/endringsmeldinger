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
| A-7. For fristen tas kravet imot også når en annen sak bestrider posten | Den samme fristen kan få 15 + 16 dager | FO-19, FO-49 | #3325 | Kjørt |
| A-8. Et krav for én frist gjelder alle de bestridte fristene | De 7 dagene for frist B forsvinner når frist A får 8 | FO-49 | #3325 | Kjørt |
| B-12. Serveren leser ikke endringsordren som bestrides | `ENDRINGSORDREN_FINNES_IKKE` | SV-67, SV-74 | #3506 | Kjørt i kjernen, serveren lest |
| A-4 og B-3. Forsering kan ikke velges når alle dagene er godkjent subsidiært | 14 av 14 gir ikke valget, 13 av 14 gir det | FO-48, SV-64 | #3504 | Kjørt |
| A-5 og B-1. Fullmakten teller dager i erstattede poster | 24 dager, og riktig er 14. Verdien blir for lav | FR-53, SV-58, FR-21, FO-17 | #3505 | Kjørt |
| B-2. Et krav uten fast beløp er 0 kr | Riktig er «kan ikke regnes» | SV-59 | #818 | Kjørt |
| A-15. Svaret på varselet kan være en tekst | «nei» gir full godkjenning, også etter 34.1.3 | VE-49 | #3507 | Kjørt |
| A-16. Brøkdeler av øre går tapt før kontrollen | Gjelder bare et direkte kall, ikke skjemaet | VE-62 | #3508 | Kjørt i kjernen, serveren lest |
| B-15. Endringsordren viser ikke kodene til kravene | Bare koden til påberopelsen | BR-70, BR-69 | #3509 | Kjørt |
| B-6. Endringsordren om svikt har et pålegg | Formatet får `paalegger_endring` | BR-70, FM-67 | #3288 | Kjørt |
| A-11. Et nytt svar gjentar ordren, med den utvidede teksten | – | FO-41 | #3211 | Kjørt |
| A-12 og B-14. En sak uten påberopelse | Den telles også som åpen | FO-47, SV-72 | #1499 | Lest |
| B-4. Det siste avslaget kan ikke godtas i visningen | Kjernen tilbyr det | SV-56, SV-57 | #3305 | Kjernen kjørt, visningen lest |
| B-7. Bare én underskriver, og ingen godkjenningspakke ved sending | Ikke bygget ennå | BR-69 | #818 og #3038 | Lest |
| B-13. Bare ett brev til godkjenning i saken | Riktig er ett for hvert av forholdet, vederlaget og fristen | SV-60 | #818 | Lest |

## c) Holder ikke

| Funnet | Grunnen |
| --- | --- |
| A-10. Sammenfall etter en tidligere godtakelse | Beskrivelsen av koden er riktig (kjørt), men sto alt i VE-13 og FR-18. VE-51 og FR-49 har fått unntaket |
| B-8. Kravposter som falt bort med påberopelsen, mangler i skjemaet | Riktig i dag (kjørt), men kan ikke skje etter 59 B: Saken er avsluttet. Kravposten i den nye saken er FM-75 |

## Reglene som ikke var avgjort

Funnet mens funnene ble prøvd. Nr. 1 og 2 er stilt til oppdragsgiver. Nr. 3–5 er [arbeidsvalg](https://github.com/khjohns/endringsmeldinger/issues/3498#issuecomment-8074924320) fra orkestratoren, og ikke oppdragsgivers ord.

| Nr. | Regelen | Eksempelet | Svaret |
| --- | --- | --- | --- |
| 1 | Kan TE velge forsering når de har godtatt antallet dager, men ikke avslaget på forholdet? | BH avslår forholdet, og godkjenner 13 av 14 dager hvis de tar feil. TE godtar svaret om dagene | Venter på [spørsmål 62](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074924097) |
| 2 | Følger forespørselen varselet fra en sak som fortsatt er åpen? | BH spurte om stein i KOE-1 uten å få svar. TE bruker varselet i KOE-2 | Venter på [spørsmål 63](https://github.com/khjohns/endringsmeldinger/issues/3462#issuecomment-8074924097). Se [formatet](formatet.md#valg-som-ikke-følger-av-et-vedtak) |
| 3 | Frafaller en endringsordre innsigelsen når den bare gir noe av kravet? | Kravet er 100 000 kr, og endringsordren gir 60 000 | Ja, for de 60 000. Resten står som avslått, og innsigelsen vises med svaret den ble gitt i (VE-60) |
| 4 | Hva gjelder kravet når to bestridte poster har dager for den samme fristen? | 5 og 7 dager. TE krever 14 | Begge samlet, som i dag (FM-79) |
| 5 | Teller fullmakten 14 eller 24 dager når 10 dager bestrides, og BH godkjenner at det skal bli 14? | Den nye endringsordren er ikke sendt | 14 (FR-53) |

## Hvordan det er gjort

Fem lesere tok hver sin del av funnene, etter tema. Ingen funn er lest av to. Økta kontrollerte selv koden bak valget om forsering, fullmakten, svaret på varselet og oppgjøret for fristen. Forløpene ble kjørt med midlertidige skript som ikke ligger i repoet. Issuene er søkt gjennom på tittel, beskrivelse og kommentarer. **Ikke prøvd:** serveren mot en base, visningen i nettleseren, og B-13 i SQL Server.
