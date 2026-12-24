# Bestilling til en uavhengig leser

Skriv reglene i `vedtaket.md` som kode, i én TypeScript-fil. Målet er å finne ut om teksten er entydig. Målet er ikke å lage gode regler.

**Du får bare lese to filer:** `docs/vedlegg/varselvedtaket-2026-12-24/vedtaket.md` og `docs/vedlegg/varselvedtaket-2026-12-24/entydig/format.ts`. Les ikke noe annet i repoet, heller ikke eksemplene det lenkes til, tegningen, andre skript, vedtaksregisteret, `CLAUDE.md` eller Git-historikken. Bruk ikke kunnskap om NS 8407 utover det som står i vedtaket.

**Fila:**

- Den eksporterer `les(forloep: Forloep): Svar` og `hull`, slik `Leser` i formatet beskriver. Den importerer bare fra `./format.ts`, og kjører med Node 22 uten bygging (bare typer som kan strykes, ingen `enum`).
- Funksjonen er ren og rask. Den kjøres på noen millioner forløp med opptil sju brev.
- Skriv en kommentar ved hver regel med nummeret på punktet i modellen eller raden i tabellen den kommer fra.

**Gir ikke teksten svaret, skriver du `U` i feltet.** Velg ikke det du synes er rimelig, det som er enklest å kode, eller det du tror er ment. Er to lesninger av en setning begge rimelige og gir ulikt svar i forløpet, er det også `U`. Skriv `UAVKLART` bare der vedtaket selv sier at det ikke er avklart hva som gjelder. Setter du `U`, skal det bare gjelde feltene og forløpene der teksten er uklar. Følger svaret av punktene lest sammen, er det ikke uklart.

**Lista `hull`** har hvert sted der du skrev `U`, og hvert sted der du valgte en lesning, men ser at en annen er mulig. Oppgi setningen, et kort forløp med dager og beløp, og lesningene.
