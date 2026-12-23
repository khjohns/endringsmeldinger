# Universell utforming med axe

Del av [skillen `mockup-nettleser`](SKILL.md).

## Universell utforming med axe

```bash
node .claude/skills/mockup-nettleser/uu.mjs [--url http://localhost:5173] [--sti <sti>] [--vis 5]
```

Legger `axe.min.js` fra devDependency-en `axe-core` inn i Varden i demoruta
(`/demo/BF-01…`) og kjører reglene for WCAG 2.1 A og AA i fire oppsett: lys og mørk
modus (`colorScheme`, som `app.html` leser), på 1440 og 390 px. `--varden` godtas og er
standard. Med `--sti <sti>`, som kan gjentas, kjører den stiene i stedet, på samme måte,
for eksempel showcasen `/demo/komponenter`. axe går ikke inn i en iframe, så rammene i
showcasen kjøres som egne stier (`/demo/komponenter/ramme?…`). Det skriver reglene som er
brutt, med inntil `--vis` steder hver og forholdstallet for kontrast, og det axe ikke kan
avgjøre («kontroller»). Et brudd gir exit 1.

En tilstand som ikke nås, eller en JavaScript-feil i siden, stopper ikke resten. Tilstanden
skrives som «IKKE KONTROLLERT» og står i lista til slutt, og kjøringen gir exit 1. Er
skjemaet endret med hensikt, rettes steget for tilstanden i `uu.mjs` i samme PR.

axe finner bare en del av feilene. Resten, og den ekte saksruta med innlogging og
feiltilstandene fra `saksrute.ts --feil`, kontrolleres for hånd etter skillen
[`uu-sjekk`](../uu-sjekk/SKILL.md).

**I CI** kjører jobben «Universell utforming (axe)» i `ci.yml` alle tilstandene når PR-en
rører visningen, kjernen eller kontrollen (#3395). Bruddene og tilstandene som ikke er
kontrollert, står i loggen og i sammendraget av kjøringen. Jobben er ikke påkrevd ennå, men
en rød jobb rettes i PR-en som gjorde den rød, eller føres i et issue. Jobben installerer
Playwright i versjonen `PLAYWRIGHT_VERSJON` og påvirkes ikke av at skyøkta får en ny. Er
resultatet et annet i CI enn i skyøkta, sammenlign linjen «Nettleseren», og sett
`PLAYWRIGHT_VERSJON` til versjonen i skyøkta i en egen PR.
