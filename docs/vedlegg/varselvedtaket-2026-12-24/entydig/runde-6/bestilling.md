# Bestilling til en uavhengig leser, runde 6

Skriv reglene i `vedtaket.md` i denne mappa som kode, i én TypeScript-fil. Målet er å finne ut om teksten er entydig. Målet er ikke å lage gode regler.

**Du får bare lese to filer:** `vedtaket.md` og `format.ts` i denne mappa (`docs/vedlegg/varselvedtaket-2026-12-24/entydig/runde-6/`). Les ikke noe annet i repoet: ikke mappa over, andre skript, vedtaksregisteret, `CLAUDE.md`, Git-historikken eller issuet. Bruk ikke kunnskap om NS 8407 utover det som står i vedtaket.

**Fila:**

- Den eksporterer `les(utsagn: Utsagn[]): Svar` og `hull`, slik `Leser` i formatet beskriver. Den importerer bare fra `./format.ts`, og kjører med Node 22 uten bygging (bare typer som kan strykes, ingen `enum`).
- Funksjonen er ren og rask. Den kjøres på noen hundre tusen saker med opptil ti utsagn.
- Skriv en kommentar ved hver regel med nummeret på punktet eller raden i tabellen den kommer fra.
- Ta med alle felt i `Svar`, også når verdien er `null`. Skriv nøklene i hvilken som helst rekkefølge.

**Gir ikke teksten svaret, skriver du `U` i feltet.** Velg ikke det du synes er rimelig, det som er enklest å kode, eller det du tror er ment. Er to lesninger av en setning begge rimelige og gir ulikt svar i saken, er det også `U`. Skriv `UAVKLART` bare der vedtaket selv sier at det ikke er avklart hva som gjelder. Setter du `U`, skal det bare gjelde feltene og sakene der teksten er uklar. Følger svaret av punktene lest sammen, er det ikke uklart.

**Lista `hull`** har hvert sted der du skrev `U`, og hvert sted der du valgte en lesning, men ser at en annen er mulig. Oppgi setningen, et kort forløp med dager og beløp, og lesningene.
