# Den nye modellen, og hva som endres i arkitekturen

Til [#3414](https://github.com/khjohns/endringsmeldinger/issues/3414), 23.12.2026. Et forslag. Ingenting er bygget, og vedtakene er ikke ført. Koden er lest på
`main` (`5e55263`) og på grenen til #3331 (`7a8135a`). Oppdragsgivers svar står i [framleggingen](framlegging.md#svarene).

![Den nye regelen](7c-den-nye-regelen.svg)

## Kort sagt

**Varslene, kravene og brevene er som før. Det som endres, er hvordan kjernen finner ut hva en innsigelse gjelder.** I dag er det tre måter. Etterpå er det én.

## Før og etter

| | I dag | Etter |
| --- | --- | --- |
| Hva innsigelsen er knyttet til | Varselet, kravposten eller kravversjonen, etter hvilken bestemmelse det er | Varselet og det fristen regnes fra, og det byggherren selv har sagt om omfanget |
| Hvem som regner det ut | Egen lesning for vederlaget, og en felles for forholdet og fristen med særregler. `innsigelser.ts` har vokst fra 170 til 661 linjer på #3331 | Én funksjon for alle bestemmelsene. Den svarer *står*, *ta stilling* eller *vis* |
| Det som er ulikt per bestemmelse | Spredt i reglene | Én liste: hva fristen regnes fra, og om løsningen vet det |
| En e-post som ikke nevner innsigelsen | Innsigelsen leses inn når svaret fryses. Byggherren blir ikke spurt | Byggherren bekrefter innsigelsen eller gir den opp når e-posten legges til |
| Aksepten | Kan gi enighet om 0 kr uten at noen har skrevet det | Totalentreprenøren ser 0 kr, eller 80 000 kr hvis varselet kom i tide, før de godtar |

## Regelen

Først: Har byggherren alt svart for kravposten, eller avgrenset innsigelsen, gjelder det. Ellers:

| | Fristen regnes fra det samme | Fristen regnes fra noe nytt, eller løsningen vet det ikke |
| --- | --- | --- |
| **Det samme varselet** | Står | Byggherren tar stilling |
| **Et nytt varsel** | Byggherren tar stilling | Vises, men hindrer ikke noe |

**Én forskjell blir igjen, med grunn i kontrakten:** Nevner byggherren bare P1 når P1 og P2 sto i det samme kravet, gjelder innsigelsen etter 34.4 ikke P2, og
byggherren blir ikke spurt (VS-U133). Etter 34.3.3 er P2 ikke avklart (svar 6 A), fordi byggherren har svarplikt der.

**Prøvd på papiret** mot de ti forløpene i [modeller.md](modeller.md#forløpene), VS-U133, Å-17 og Å-18. Utfallet stemmer med svarene i alle. For forløp 7b er det en
forenkling: De fire nye dagene kan være beregnet senere, men byggherren tar stilling til kravet samlet.

## Listen per bestemmelse

| Bestemmelsen | Fristen regnes fra | Når er det nytt? |
| --- | --- | --- |
| 32.2, 33.4 og 34.1.2 | Pålegget eller forholdet | Aldri i samme sak |
| 34.1.3 | Utgiftene | Aldri i samme sak, så lenge saken har ett særskilt varsel |
| 33.6.1 | Dagene kan beregnes | Regnes som det samme i saken. Hver ny kravversjon er et nytt varsel om dagene, så byggherren tar stilling |
| 33.6.2 | Forespørselen | Aldri i samme sak. Løsningen sender høyst én |
| 34.3.3 | Grunnen | Når totalentreprenøren oppgir en ny. Ukjent når den mangler |
| 34.4 | Arbeidet | Det samme for den samme kravposten. Ukjent for en ny |

## Når en e-post legges til

Reglene står i [svaret på spørsmål 1](framlegging.md#svaret-på-spørsmål-1). Løsningen trenger ingen ny tilstand for aksepten:

- Skjemaet spør om hver innsigelse som står, og om hver kravpost byggherren må ta stilling til. Kjernen avviser svaret uten det.
- Bekreftelsen lagres som et eget utsagn med dagens dato, og brevet eller visningen viser til det første brevet.
- En aksept totalentreprenøren har gitt på egen hånd før bekreftelsen, gir ikke enighet når innsigelsen står. Den vises som korrespondanse.

## Det som ikke endres

- **Hendelsestypene:** Ingen nye. Sendte brev og lagrede svar beholdes, og de gamle leses som før.
- **Regler som står:** Løsningen avgjør ikke om noe kom for sent, og taushet gir aldri opp en innsigelse.
- **Skjemaene** for et svar fra løsningen: Byggherren tar stilling til varselet der, som i dag.

## Det som endres i lagringen

- **Byggherrens bekreftelse** må lagres slik at den ikke ser ut som noe e-posten sa. Om det blir et eget utsagn eller et felt på svaret, avgjøres i #3294, etter «Lagrede navn er
  kontrakter» i `CLAUDE.md`.
- **`innsigelser_lest_med`** trengs ikke for nye svar når byggherren alltid har svart. Lagrede svar med feltet leses som før.

## Rekkefølgen

1. **#3331** bygges ferdig og merges. Spørsmålet til byggherren om en ny kravpost, som er bygget der, brukes videre.
2. **#3415** merges, og svarene her føres i en egen vedtaks-PR.
3. **#3294** får ny bestilling: den felles funksjonen, listen og spørsmålet når en e-post legges til. Den erstatter det issuet ber om i dag.
4. **#3413** (grunnen for enhetsprisene) bygges oppå den, og trenger da ingen egen regel for innsigelsen.
5. **Fristene** vises ved varslene og svarene (spørsmål 5), i et eget issue.

## Det svakeste punktet

Regelen er enklere bare hvis de gamle lesningene faktisk fjernes. Bygges den ved siden av dem, blir det fire. Akseptkriteriet i #3294 bør derfor være at særreglene er borte,
og at IV- og EP-tabellene prøves mot den ene funksjonen.

## Ikke kontrollert

- Forslaget er lest ut av koden og ikke prøvd med en prototype. Jeg vet derfor ikke hvor mye kode som faller bort.
- Hvordan en aksept gitt før bekreftelsen kan legges til uten å gi enighet, er ikke undersøkt. Det må kartlegges først i #3294.
