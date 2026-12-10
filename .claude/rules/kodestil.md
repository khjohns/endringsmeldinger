---
paths:
  - "kjerne/**"
  - "server/**"
  - "src/**"
  - "sprakprove/**"
  - "database/**"
  - "verktoy/**"
  - "docs/verktoy/**"
  - "scripts/**"
  - "prove/**"
  - ".claude/hooks/**"
  - ".github/scripts/**"
---

# Kodestil

Reglene for språket i koden, at egne navn er norske, og at lagrede navn er kontrakter,
står i `CLAUDE.md`, «Språk». Her står skrivemåtene og formen på kommentarer og
feilmeldinger. Testnavn og forventninger står i [`tester.md`](tester.md).

## Skrivemåtene

Python i verktøyene bruker `snake_case`. TypeScript bruker `camelCase`, `PascalCase` for
typer og Svelte-komponenter, `STORE_BOKSTAVER` bare for koder og faste konstanter på
modulnivå, og union av strenger i stedet for `enum`. Data over grensen (hendelsestyper,
felt og verdier i journal, API og database) er `snake_case` med små bokstaver. I kjernen
skrives æ, ø og å som ae, oe og aa (`kanInngaaIEo`); ellers følger du modulens skrivemåte
uten å blande.

## Skriv etter hva teksten gjør

Samme regel for kommentarer, testnavn, forventninger og feilmeldinger:

- en kommentar beskriver hva koden gjør, og viser til vedtaket;
- en feilmelding sier hva som hindrer, ikke den generelle regelen.

Testnavn og forventninger står i [`tester.md`](tester.md#skriv-etter-hva-teksten-gjør).
