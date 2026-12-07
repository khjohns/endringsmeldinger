# Prototypen i nettleseren

Del av [skillen `mockup-nettleser`](SKILL.md).

## Prototypen for et brukerforløp

`prototype.mjs` er den mekaniske forprøven av en HTML-skisse av et nytt mønster i
`docs/design/prototyper/` (steg 6 i skillen [brukerforlop](../brukerforlop/SKILL.md), #1347).
Et helt forløp forprøves i demoruta med `demoruta.mjs` (#1331). Demoruta
driver i dag BF-01 og BF-04, så andre forløp må bygges der før de kan forprøves. Den åpner prototypen med
`file://`, uten vite, og følger klikkstiene under `prototype` i forløpsfila. Formatet står i
[README for brukerforløpene](../../../docs/domenetabell/brukerforlop/README.md#formatet).

```bash
node .claude/skills/mockup-nettleser/prototype.mjs BF-03 [--utdata <mappe>]
```

Skriptet klikker lenkene i hver klikksti med 1440 px bredde og kontrollerer at hvert klikk
fører til ankeret i stien, og at tekstene i `staar` er synlige. Bare starten settes med
ankeret. Så kontrollerer det at hver `href="#…"` har et mål, at ankrene og stegene i
stegtabellen i bestillingen finnes og er dekket av en klikksti som når ankrene i steget, og at `data-spor` stemmer
med ID-ene i bestillingen begge veier. axe (WCAG 2.1 A og AA) kjøres i hver tilstand stiene
når, og konsollfeilene samles. Forespørsler til nettet blokkeres, så nettfontene mangler på
skjermbildene. Det tas ett skjermbilde per tilstand, ett med «Vis sporbarhet» og ett per
tilstand på 390 px. Bredden rapporteres, men stopper ikke. Ellers gir
et avvik exit 1. Rapporten skrives til standard ut og er kort nok til å legges i en PR.
