# Prøvekoden fra desember 2026

**Merknad 31.12.2026.** Prøvene hører til [målbildet fra 26.12](../maalbildet.md). [VS-U178](../../../plans/vedtak.md#vs-u178) opphever VS-U171 og VS-U176. For punkt 34.4 gjelder også [VS-U179](../../../plans/vedtak.md#vs-u179). Tre deler av prøven må leses med denne avgrensningen.

- [`FoerstGitt` i formatet.ts](formatet.ts) har én henvisning med et mulig `gjaldt`. Feltet kan ikke uttrykke et valg av flere tidligere svar. For andre utsagn som bygger på et dokument, gjelder fortsatt OV-U150 punkt 3.
- [`frafalt` og `FRAFALT` i formatkontroll.ts](formatkontroll.ts) sammenligner innsigelser mellom svar. De 20 kontrollene er historiske. Et nytt svar uten innsigelsen gir ikke grunnlag for å skrive at den er frafalt. Dette berører ikke frafall av et pålegg.
- [`varseletKanBesvares` i kansendes.ts](kansendes.ts) bruker samme varsel i `innsagt`, slik [Lean-modellen](../../vernet-2026-12-25/modell/README.md) gjør. Sammenligningen i [mot-modellen.ts](mot-modellen.ts) kan derfor ikke avdekke at en innsigelse mot et annet varsel etter samme bestemmelse er nok.

Se [tidligere svar om et varsel](../formatet.md#tidligere-svar-om-et-varsel) for skillet mellom det nye standpunktet, hva brevet viser til og hva som bestemmer utfallet.
