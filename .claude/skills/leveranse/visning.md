# Review og kontroll av visningen

Tredje del av [leveranseskillen](SKILL.md). Leses når diffen rører visningen (`.svelte`- eller
CSS-filer i `src/`, `src/routes/[prosjektId]/` eller `src/lib/kjernesak/`).

## `/design-deslop` og `/design-review`

- **Endrer diffen visningen** (`.svelte`- eller CSS-filer i `src/`, synlig), rydder
  byggeøkta egen diff med kommandoen `/design-deslop` og lar PR-en stå som utkast.
- Etter `/design-deslop` legger byggeøkta skjermbildene i PR-en. Oppdragsgiver ser over dem
  bare når PR-en innfører et mønster som verken står i
  [systemfila](../../../.interface-design/system.md) eller i en prototype i
  `docs/design/prototyper/`, eller når avvikstabellen har en bevisst endring
  (oppdragsgiver 24.11). Da ber byggeøkta om det og venter med `/design-review` til
  oppdragsgiver har sagt fra. Mens den venter, arbeider den videre etter «Arbeid mens CI
  går» i [arbeidsøkt-skillen](../arbeidsokt/pr-og-ci.md#pr-en-og-ci). Kommer svaret ikke
  innen en time, følger den «Hold hurtigbufferen varm» i
  [arbeidsøkt-skillen](../arbeidsokt/SKILL.md#tid-og-kontekst).
- I de andre PR-ene kjører byggeøkta `/design-review` med en gang, og i en orkestrert runde
  ser orkestratoren over skjermbildene og sender dem til oppdragsgiver når noe er tvilsomt.
- `/design-review` kjøres i en subagent i ny kontekst, før `/code-review`, og byggeøkta
  retter funnene selv. Alvorligheten settes av `/design-review`; hva som rettes i PR-en,
  følger stoppregelen for funn i [klar.md](klar.md#review-og-funn) (#1080, #1492). Reviewet
  går i runder, etter steg 1–4 i
  [«Gjennomgang i runder» i `brukerforlop`](../brukerforlop/SKILL.md#gjennomgang-i-runder).
- Endrer en retting visningen etter at oppdragsgiver har sett skjermbildene, sier
  PR-beskrivelsen hva som ble endret i visningen, i et eget punkt.

## Med bestilling

- Med bestilling kjøres `/design-review` også mot den, etter
  [«Sammenligne en bygget visning» i `brukerforlop`](../brukerforlop/SKILL.md#sammenligne-en-bygget-visning),
  i den rekkefølgen denne skillen gir.
- Avvikstabellen og skjermbildene side om side, i samme bredde, står i PR-en før den meldes
  klar.
- `/design-deslop` endrer ikke det bestillingen fastsetter, med mindre endringen føres som
  bevisst endring i avvikstabellen. En bevisst endring er ikke godkjent før oppdragsgiver
  har sagt ja (#1492).

## Den ekte saksruta

En diff i `src/routes/[prosjektId]/` eller `src/lib/kjernesak/` krever også at den ekte
saksruta kjøres med `saksrute.ts` før PR-en meldes klar, og skjermbildene legges i PR-en
fra grenen `skjermbilder`, slik
[mockup-nettleser](../mockup-nettleser/skjermbilder.md#skjermbildene-i-pr-en) sier
(#1222). Når ingen brukerforløp når tilstanden endringen gjelder, kjøres den med en testsak
(`--testsak`), og PR-en sier «prøvd med testsaken X». Når en testsak og når et forløp
brukes, står i
[mockup-nettleser](../mockup-nettleser/saksruta.md#den-ekte-saksruta) (#2349).
