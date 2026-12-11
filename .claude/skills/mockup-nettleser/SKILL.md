---
name: mockup-nettleser
description: Kjører den ekte saksruta og demoruta i Chromium i skyøkta. saksrute.ts sender stegene i et brukerforløp eller en testsak mot TS-serveren og testbasen i SQL Server, med innlogging og skjermbilder. demoruta.mjs driver brukerforløpene i Varden mot en journal i minnet. prototype.mjs forprøver en HTML-skisse av et nytt mønster. skjermbilder.sh legger skjermbildene i en PR. uu.mjs kjører axe for WCAG 2.1 A og AA. Brukes for å se en frontendendring i nettleseren, ta skjermbilder til en PR og prøve universell utforming.
---

# Saksruta og demoruta i nettleseren

Hvert verktøy har sin egen fil. Les bare den oppgaven trenger:

| Oppgave | Fil |
| --- | --- |
| Kjøre et brukerforløp eller en testsak mot TS-serveren og testbasen, med innlogging | [`saksruta.md`](saksruta.md) |
| Drive brukerforløpene i Varden mot en journal i minnet | [`demoruta.md`](demoruta.md) |
| Kjøre lokal prøve ende til ende mot ekte Catenda med `catenda-ui.mjs` | [`catenda-ui.md`](catenda-ui.md) |
| Forprøve en HTML-skisse av et nytt mønster | [`prototype.md`](prototype.md) |
| Legge skjermbilder i en PR | [`skjermbilder.md`](skjermbilder.md) |
| Kjøre axe for WCAG 2.1 A og AA | [`uu.md`](uu.md) |
| Drive Catendas nettklient under prøven ende til ende, bare lokalt (#2668) | Oppskriften øverst i `catenda-ui.mjs` |

Under står det som er felles for verktøyene.

## I en git-worktree

`vite.config.ts` gir `vite dev` tilgang til `kjerne/`, og til målet for `node_modules`
når den er en symbolsk lenke, som i en worktree (#2565).

## Stoppe en vite-server man har startet selv

`pkill -f "vite dev"` dreper Bash-skallet selv, som har mønsteret i kommandolinja
(exit 144). Bruk klammer i mønsteret, så skallets egen linje ikke treffer:
`pgrep -f "node_modules/[.]bin/vite" | xargs -r kill`. `saksrute.ts` stopper bare
sin egen server.

## Nettleseren

Bruk den globale playwright-pakken (`npm root -g`), ikke `npm i playwright`.
Den globale er låst til nettleserne i `PLAYWRIGHT_BROWSERS_PATH`
(`/opt/pw-browsers`); en nyere versjon leter etter en revisjon som ikke finnes,
og `launch()` feiler med «Executable doesn't exist». Kjør aldri
`playwright install`. Skriptene laster pakken med `createRequire` fra den
globale mappa, fordi `import` ikke leser `NODE_PATH`. `demoruta.mjs`, `uu.mjs` og
`prototype.mjs` stopper med en tydelig melding hvis revisjonen ikke finnes.
`saksrute.ts` stopper med feilen fra `launch()`.

Skal du skrive et eget skript, kopier `globalPlaywright()` og `startNettleser()` fra
`uu.mjs`. `globalPlaywright()` gir pakken med `start`, valgene til `launch()`.

**Lokalt** (#1410) trengs den globale pakken og en nettleser. `demoruta.mjs` og `uu.mjs`
viser hit når en av dem mangler.

1. Installer pakken globalt, utenfor repoet: `npm i -g playwright`. Skriptene finner den med
   `npm root -g`. `npm i playwright` i repoet er ikke lov.
2. La `PLAYWRIGHT_BROWSERS_PATH` være usatt. Da starter `demoruta.mjs` og `uu.mjs` installert
   Google Chrome (`channel: 'chrome'`), og ingen `playwright install` trengs. Chrome må ligge
   der Playwright venter den, på en Mac i `/Applications/Google Chrome.app`.
3. Er `PLAYWRIGHT_BROWSERS_PATH` satt, som i skyøkta, må mappa ha
   `chromium_headless_shell-<revisjon>` for revisjonen den globale pakken venter. Ellers
   stopper skriptet og sier hvilken mappe det lette etter.

`catenda-ui.mjs` starter også installert Chrome. De andre skriptene i skillen krever
fortsatt `PLAYWRIGHT_BROWSERS_PATH`.

## Det statiske bygget

`npm run build` og `npx vite preview --port <port>` viser SPA-fallbacken: en dyp
rute som `/P001/SAK-1` skal svare med appen. En sti uten rute gir 404 i
`vite preview`. I produksjon står fallbacken i `try_files` i `nginx.conf`.
