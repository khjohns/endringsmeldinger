# Henger varselmodellen sammen?

Til [#3414](https://github.com/khjohns/endringsmeldinger/issues/3414), 23.12.2026. [Alle varslene på ett bilde](7a-alle-varslene.png) ·
[Eksempelet](7b-eksempelet-samlet.png) · [Delene](README.md) · [Modellene som er prøvd](modeller.md), også av Codex

**Ja, i hovedsak. Behold varslene slik de er, men erstatt reglene om hvor lenge en innsigelse gjelder, med én regel.**

- **Ulikt med grunn i kontrakten:** hva fristen regnes fra, hva som tapes, og om byggherren må svare.
- **Ulikt uten grunn i kontrakten:** hva som skjer med innsigelsen når noe endres. Svaret er i dag ulikt for dagene, regningsarbeid, enhetspriser og
  et varsel som dukker opp senere. Derfor har de samme spørsmålene kommet igjen.

**Den nye regelen:** Innsigelsen står til byggherren gir den opp, men løsningen legger den ikke inn i et svar som ikke nevner den. Er varselet
eller det fristen regnes fra nytt, tar byggherren stilling på nytt.

**Det sterkeste argumentet mot:** Byggherren kan ha skrevet tidligere at alle senere godkjenninger er subsidiære. Godtar totalentreprenøren en kort
e-post på 80 000 kr, registrerer løsningen likevel enighet om 80 000 kr. Skjemaet må derfor advare byggherren når e-posten legges til.

## Spørsmålene

**1. Hva betyr et svar som ikke nevner innsigelsen?** Dette er det viktigste.
Totalentreprenøren krever 80 000 kr 26. oktober. Byggherren svarer 2. november at varselet kom for sent. 20. november godkjenner byggherren 80 000 kr i
en e-post som ikke nevner varselet. E-posten legges til, og totalentreprenøren godtar den.

- **A (anbefalt): De er enige om 80 000 kr.** Uten aksepten er de ikke enige, og innsigelsen vises ved siden av svaret. Koster: En glemt innsigelse
  er avsluttet når totalentreprenøren godtar.
- **B: 0 kr, som i dag.** Koster: Verken e-posten eller aksepten sier 0 kr.
- **C: Ingen enighet før byggherren har tatt stilling.** Koster: Totalentreprenøren må vente, også når godkjenningen var ment slik.

**A endrer tidligere svar** (VS-U96 punkt 9, 12 og 36, VS-U120, VS-U128, VS-U130 og VS-U131), men bare for svar som legges til. At taushet ikke gir opp innsigelsen, står.

**2. Når må byggherren ta stilling på nytt?**
Pigging i felt 1 starter 15. oktober og varsles 19. oktober. Byggherren svarer at det var for sent. Pigging i felt 2 starter 10. november, og
kravet viser til det samme varselet. For felt 2 kan varselet være i tide.

- **A (anbefalt): Når varselet eller det fristen regnes fra er nytt.** Byggherren sier ja eller nei til om innsigelsen gjelder. Det samme gjelder når et annet
  varsel blir brukt, når kravet om dager kommer på nytt, og når et trukket krav sendes igjen. Koster: noen flere spørsmål til byggherren.
  **Endrer** VS-U96 punkt 34, og VS-U128, VS-U130 og VS-U131, der innsigelsen i dag følger med eller faller bort av seg selv.
- **B: Som i dag,** med en egen regel for hvert tilfelle. Koster: Innsigelsen kan stå mot arbeid som er varslet i tide, eller falle bort uten at byggherren merker det.

**3. Kan byggherren svare bare på varselet når vederlagskravet selv er varselet (34.1.2 og 34.1.3)?**
Kravet på 300 000 kr er det første varselet. Byggherren mener det er for sent, men trenger tid til beløpet.

- **A (anbefalt): Ja,** som for fristen, enhetspriser og regningsarbeid. Koster: to svar på det samme kravet.
- **B: Nei, som i dag.** Koster: Innsigelsen må vente på hele svaret, og kan da komme for sent (punkt 5).

**4. Kan totalentreprenøren bruke et tidligere varsel som var glemt (34.3.3 og 34.4)?**
Kravet 26. oktober regnes som varselet. 10. desember finner totalentreprenøren en e-post av 9. oktober om det samme.

- **A (anbefalt): Ja, i neste versjon.** Totalentreprenøren sier hva e-posten varslet. For enhetspriser er det hvilken grunn, eller at det ikke framgår. Da
  endres ikke datoen. Byggherren tar stilling på nytt. Koster: ett valg til for hver av dem.
- **B: Bare når kravet uttrykkelig sa at det var varselet, som i dag.** Koster: Et varsel gitt i tide kan ikke brukes i skjemaet.

**5. Byggherren svarer for sent. Skal totalentreprenøren kunne si det strukturert?**
Det gjelder 32.3, 33.7, 34.3.3 og 34.2.1.

- **A (anbefalt): Nei, et innlegg holder.** Punkt 5 krever bare at det sies skriftlig uten ugrunnet opphold. Men i dag får ikke totalentreprenøren vite det.
  Ved svaret skal det derfor stå datoer, hva punkt 5 krever, og en knapp til innlegget. Koster: Svaret ser likt ut til noen leser innlegget.
- **B: Et eget valg.** Koster: et nytt utsagn som ingen regel bruker, og en endring av VS-U89 og VS-U90.

## Vedtaks-PR-en for enhetsprisene (#3415)

**Den kan merges uten endringer i VS-U134 til VS-U136.** De passer med regelen. Svarer du A på spørsmål 1 og 2, fører det nye vedtaket endringene.

| Åpent i #3415 | Hva som skjer |
| --- | --- |
| Å-17: innsigelsen nevner bare P1 | Faller bort med 1 A og 2 A. P2 er ikke avklart, og byggherren tar stilling i neste svar |
| Å-18: kravet oppgir ingen grunn | Faller bort med 2 A. Løsningen vet ikke om grunnen er den samme, så byggherren tar stilling til den nye kravposten |
| Å-19: et eldre krav uten grunn | Stilles sammen med spørsmål 4 |

## Ikke kontrollert

- Lesningen av NS 8407 er kontrollert av øktene for hver del, men ikke av en jurist. Rettspraksis er ikke lest.
- Skjemaene er lest i koden og ikke åpnet i nettleseren. Den nye regelen er ikke bygget.
- 0 kr i spørsmål 1 er kjørt i kjernen for 34.1.2, på `main` og på grenen til #3331. For dagene er det ikke kjørt.
