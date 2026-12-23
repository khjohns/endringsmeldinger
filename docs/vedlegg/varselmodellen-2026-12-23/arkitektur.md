# Den nye modellen, og hva som endres i arkitekturen

Til [#3414](https://github.com/khjohns/endringsmeldinger/issues/3414), 23.12.2026. Et forslag. Ingenting er bygget, og vedtakene er ikke ført. Koden er lest på
`main` (`5e55263`) og på grenen til #3331 (`7a8135a`). Oppdragsgivers svar står i [framleggingen](framlegging.md#svarene).

![Den nye regelen](7c-den-nye-regelen.png)

## Kort sagt

**Varslene, kravene og brevene er som før. Det som endres, er hvordan kjernen finner ut hva en innsigelse gjelder.** I dag er det tre måter. Etterpå er det én.

## Før og etter

| | I dag | Etter |
| --- | --- | --- |
| Hva innsigelsen er knyttet til | Varselet, kravposten eller kravversjonen, etter hvilken bestemmelse det er | Alltid to ting: varselet og det fristen regnes fra |
| Hvem som regner det ut | Egen lesning for vederlaget, og en felles for forholdet og fristen med særregler. `innsigelser.ts` har vokst fra 170 til 661 linjer på #3331 | Én funksjon for alle bestemmelsene. Den svarer *står*, *ta stilling* eller *vis* |
| Det som er ulikt per bestemmelse | Spredt i reglene | Én liste: hva fristen regnes fra, og om løsningen vet det |
| Et svar som ikke nevner innsigelsen | Innsigelsen leses inn og fryses i svaret. 80 000 kr blir 0 kr | Svaret fryses slik det er. Innsigelsen vises ved siden av |
| Aksepten av et slikt svar | Gir enighet om 0 kr | Gir ikke enighet før byggherren har svart |

## Listen per bestemmelse

| Bestemmelsen | Fristen regnes fra | Når det er nytt |
| --- | --- | --- |
| 32.2, 33.4 og 34.1.2 | Pålegget eller forholdet | Aldri i samme sak |
| 34.1.3 | Utgiftene | Aldri i samme sak, så lenge saken har ett særskilt varsel |
| 33.6.1 | Dagene kan beregnes | I hver ny kravversjon |
| 33.6.2 | Forespørselen | Ved en ny forespørsel |
| 34.3.3 | Grunnen | Når totalentreprenøren oppgir en ny. Ukjent når den mangler |
| 34.4 | Arbeidet | Ukjent for en ny kravpost |

## Slik virker svaret C

Løsningen trenger ingen ny handling:

1. Totalentreprenøren godtar. Aksepten sendes og lagres som i dag, men enigheten utledes ikke.
2. Byggherren ser: «Står innsigelsen fra 2. november?», og svarer med et nytt svar på kravet.
3. Gir byggherren den opp, og svaret godkjenner hele kravet, er partene enige med en gang. Er bare en del godkjent, må totalentreprenøren godta det nye svaret.

**Bedre for byggherren:** Skjemaet spør alt når e-posten legges til. Svarer byggherren da, trenger ikke totalentreprenøren vente.

## Det som ikke endres

- **Journalen:** Ingen nye hendelsestyper. Sendte brev og lagrede svar beholdes. Feltet `innsigelser_lest_med` kan fortsatt leses, men skrives ikke lenger.
- **Regler som står:** Løsningen avgjør ikke om noe kom for sent, og taushet gir aldri opp en innsigelse.
- **Skjemaene** for et svar fra løsningen: Byggherren tar stilling til varselet der, som i dag.

## Rekkefølgen

1. **#3331** bygges ferdig og merges. Spørsmålet til byggherren om en ny kravpost, som er bygget der, brukes videre.
2. **#3415** merges, og svarene her føres i en egen vedtaks-PR.
3. **#3294** får ny bestilling: den felles funksjonen, listen og aksepten. Den erstatter det issuet ber om i dag.
4. **#3413** (grunnen for enhetsprisene) bygges oppå den, og trenger da ingen egen regel for innsigelsen.
5. **Fristene** vises ved varslene og svarene (spørsmål 5), i et eget issue.

## Det svakeste punktet

Regelen er enklere bare hvis de gamle lesningene faktisk fjernes. Bygges den ved siden av dem, blir det fire. Akseptkriteriet i #3294 bør derfor være at særreglene er borte,
og at IV- og EP-tabellene prøves mot den ene funksjonen.

## Ikke kontrollert

- Forslaget er lest ut av koden og ikke prøvd med en prototype. Jeg vet derfor ikke hvor mye kode som faller bort.
- Hvordan aksepten uten enighet virker på sperrene og statusen i visningen, er ikke undersøkt. Det må kartlegges først i #3294.
