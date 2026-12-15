/**
 * Vakten for `.interface-design/system.md` (#1080). Systemfila nevner tokenene, klassene og
 * komponentene visningen bruker, men verdiene står i
 * `theme.css` og `app.css`. Vakten feiler når en av dem nevner et token eller en
 * klasse som ikke finnes, eller systemfila en komponent som ikke finnes.
 *
 * Den leser bare det som står i backticks: `--token`, `.klasse` og, i systemfila,
 * en sti som slutter på `.svelte`, relativ til `src/lib/components/`. Et token
 * regnes som definert bare i en blokk for lys modus (`:root`, `.tema-varden` eller `@theme`),
 * og en klasse bare i en selektor, ikke i en kommentar. Avgjørelsen går på
 * plassering: stilene har ingen nøstet CSS og ingen `:root` i `@media` eller `@layer`.
 * En filtype i backticks («`.svelte`-filer», «`.css`») er ikke en klasse.
 * Vakten kontrollerer ikke at prosaen er riktig. At et token komponentene bruker,
 * er definert, kontrollerer `fargetokens.test.ts` (#1184).
 *
 * Vakten for skriftskalaen (#2913) leser skalaen fra setningen om grunnskalaen i systemfila og
 * melder hver størrelse i `font-size` og `font` i `varden/` som står utenfor den, også i `clamp()`.
 * Brevskriftene er unntatt bare i filene som setter brevet: 11 pt og størrelser i `em`.
 */

import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { basename, dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const ROT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SYSTEMFIL = join(ROT, '.interface-design', 'system.md');
const STILFILER = [
  join(ROT, 'src', 'lib', 'components', 'kontraktsbord', 'theme.css'),
  join(ROT, 'src', 'app.css'),
];
const KOMPONENTER = join(ROT, 'src', 'lib', 'components');
const FILTYPER = new Set(['.svelte', '.css', '.ts', '.js', '.json', '.md', '.html', '.py']);
const VARDEN = join(KOMPONENTER, 'varden');
/** Filene som setter brevet i avsenderens skrift (system.md, «Typografi»). */
const BREVFILER = new Set(['Brev.svelte', 'Forholdssvar.svelte']);

/** Det en tekst nevner i backticks, sortert på art. */
export function henvisninger(tekst: string): {
  tokens: string[];
  klasser: string[];
  komponenter: string[];
} {
  const koder = [...tekst.matchAll(/`([^`\n]+)`/g)].map((m) => m[1].trim());
  return {
    tokens: koder.filter((k) => /^--[a-z0-9-]+$/.test(k)),
    klasser: koder.filter((k) => /^\.[a-z][a-z0-9-]*$/.test(k) && !FILTYPER.has(k)),
    komponenter: koder.filter((k) => /^[\w/-]+\.svelte$/.test(k)),
  };
}

function utenKommentarer(css: string): string {
  return css.replace(/\/\*[\s\S]*?\*\//g, '');
}

/** Innholdet i blokkene som gjelder i lys modus i Varden. */
function blokkerForLysModus(css: string): string {
  return [
    ...utenKommentarer(css).matchAll(
      /(?<=^|[};])\s*(?::root|\.tema-varden|@theme[^{]*?)\s*\{([^}]*)\}/g
    ),
  ]
    .map((m) => m[1])
    .join('\n');
}

/** Tokenene som nevnes, men ikke er definert for lys modus i stilene. */
export function udefinerteTokens(tokens: string[], css: string): string[] {
  const blokker = blokkerForLysModus(css);
  return tokens.filter((t) => !new RegExp(`(^|[\\s;{])${t}\\s*:`, 'm').test(blokker));
}

/** Klassene som nevnes, men ikke finnes i en selektor. */
export function manglendeKlasser(klasser: string[], css: string): string[] {
  const selektorer = [...utenKommentarer(css).matchAll(/([^{}]+)\{/g)].map((m) => m[1]).join('\n');
  return klasser.filter((k) => !new RegExp(`\\${k}(?![\\w-])`).test(selektorer));
}

/** Størrelsene i px systemfila tillater, fra setningen om grunnskalaen og overskriftstrinnene. */
export function skriftskala(systemfil: string): number[] {
  const setning = systemfil.match(
    /Grunnskalaen er (\d[\d, og]*) px, og overskriftstrinnene (\d[\d, og]*) px/
  );
  if (!setning) return [];
  return [setning[1], setning[2]].flatMap((del) => (del.match(/\d+/g) ?? []).map(Number));
}

const LENGDE = /(\d*\.?\d+)([a-z%]+)(?![\w-])/gi;
const NOEKKELORD =
  /(?<![\w-])(xx-small|x-small|small|medium|large|x-large|xx-large|xxx-large|smaller|larger|math)(?![\w-])/g;

/** Brevteksten hos byggherren og totalentreprenøren (system.md, «Typografi», LV-U101). */
const BREVSTOERRELSER = ['11pt', '11.5pt'];

/** Størrelsene i `font-size` og `font` som står utenfor skalaen, som «12.5px». */
export function utenforSkalaen(css: string, skala: number[], brevfil = false): string[] {
  const funn: string[] = [];
  for (const [, egenskap, verdi] of utenKommentarer(css).matchAll(
    /(?<![\w-])(font-size|font)\s*:\s*([^;}]+)/g
  )) {
    // I `font` er størrelsen den siste lengden før skråstreken; etter den står linjehøyden.
    const del = (egenskap === 'font' ? verdi.split('/')[0] : verdi).replace(/var\([^)]*\)/g, '');
    const lengder = [...del.matchAll(LENGDE)];
    for (const [hel, tall, enhet] of egenskap === 'font' ? lengder.slice(-1) : lengder) {
      const tillatt =
        (enhet === 'px' && skala.includes(Number(tall))) ||
        (brevfil && (BREVSTOERRELSER.includes(hel) || enhet === 'em'));
      if (!tillatt) funn.push(hel);
    }
    if (egenskap === 'font-size') funn.push(...[...del.matchAll(NOEKKELORD)].map((m) => m[1]));
  }
  return funn;
}

describe('systemfila for visningen', () => {
  const css = STILFILER.map((f) => readFileSync(f, 'utf8')).join('\n');
  const system = henvisninger(readFileSync(SYSTEMFIL, 'utf8'));

  it('nevner tokens, klasser og komponenter, så vakten har noe å kontrollere', () => {
    expect(system.tokens.length).toBeGreaterThan(20);
    expect(system.klasser.length).toBeGreaterThan(0);
    // Komponentene står i den genererte katalogen (#2117), og systemfila nevner bare noen få.
    expect(system.komponenter.length).toBeGreaterThan(0);
  });

  it('hvert token systemfila nevner, er definert for lys modus i theme.css eller app.css', () => {
    expect(udefinerteTokens(system.tokens, css)).toEqual([]);
  });

  it('hver klasse systemfila nevner, finnes i en selektor', () => {
    expect(manglendeKlasser(system.klasser, css)).toEqual([]);
  });

  it('hver komponent systemfila nevner, finnes under src/lib/components', () => {
    expect(system.komponenter.filter((k) => !existsSync(join(KOMPONENTER, k)))).toEqual([]);
  });
});

describe('skriftstørrelsene i varden/', () => {
  const skala = skriftskala(readFileSync(SYSTEMFIL, 'utf8'));

  it('skalaen i systemfila er grunnskalaen og overskriftstrinnene 18 og 27 px (oppdragsgiver 13.12, #2913)', () => {
    expect([...skala].sort((a, b) => a - b)).toEqual([12, 14, 16, 18, 20, 24, 27]);
  });

  it('hver størrelse i font-size og font står i skalaen, eller er brevskriften i en fil som setter brevet', () => {
    const funn = readdirSync(VARDEN)
      .filter((fil) => /\.(svelte|css)$/.test(fil))
      .flatMap((fil) =>
        utenforSkalaen(
          readFileSync(join(VARDEN, fil), 'utf8'),
          skala,
          BREVFILER.has(basename(fil))
        ).map((s) => `${fil}: ${s}`)
      );
    expect(funn).toEqual([]);
  });
});

describe('kontrollene i vakten', () => {
  const css = [
    '/* --gammel: #fff; se .stamp-gammel */',
    ':root {\n  --ink: #000;\n  --rule: 1px solid red;\n}',
    ':root.dark {\n  --bare-moerk: #111;\n}',
    '.tema-varden {\n  --flate-enige: #e6f2ea;\n}',
    ':root.dark .tema-varden {\n  --bare-varden-moerk: #111;\n}',
    '@theme inline {\n  --spacing-1: 4px;\n}',
    '.mockup .btn-primary { color: var(--ink); }',
  ].join('\n');

  it('et token som bare brukes, bare er et prefiks, bare finnes i mørk modus eller i en kommentar, regnes som udefinert', () => {
    expect(
      udefinerteTokens(
        [
          '--ink',
          '--spacing-1',
          '--flate-enige',
          '--line',
          '--ru',
          '--bare-moerk',
          '--bare-varden-moerk',
          '--gammel',
        ],
        css
      )
    ).toEqual(['--line', '--ru', '--bare-moerk', '--bare-varden-moerk', '--gammel']);
  });

  it('en klasse som bare er et prefiks av en selektor, eller bare står i en kommentar, regnes som manglende', () => {
    expect(manglendeKlasser(['.btn-primary', '.btn', '.stamp-gammel'], css)).toEqual([
      '.btn',
      '.stamp-gammel',
    ]);
  });

  it('en størrelse utenfor skalaen, i vw eller som nøkkelord meldes, også i clamp() og i font, men ikke linjehøyden etter skråstreken', () => {
    const css = [
      '.a { font-size: 13px; }',
      '.b { font-size: clamp(22px, 2vw, 27px); }',
      '.f { font-size: small; font-size: var(--x, 13px); }',
      '.c { font: 600 15px / 20px var(--font-sans); }',
      '.d { font: 16px/1.6 var(--font-sans); font-size: 1rem; }',
      '/* font-size: 9px; */ .e { font-size: 14px; font-family: inherit; }',
    ].join('\n');
    expect(utenforSkalaen(css, [14, 16, 20, 27])).toEqual([
      '13px',
      '22px',
      '2vw',
      'small',
      '15px',
      '1rem',
    ]);
  });

  it('11 pt og em godtas bare i en fil som setter brevet', () => {
    const css = '.brev { font-size: 11pt; } .h { font-size: 0.875em; }';
    expect(utenforSkalaen(css, [14])).toEqual(['11pt', '0.875em']);
    expect(utenforSkalaen(css, [14], true)).toEqual([]);
  });

  it('skalaen leses fra setningen om grunnskalaen, og uten setningen er den tom', () => {
    expect(skriftskala('Grunnskalaen er 12 og 14 px, og overskriftstrinnene 18 px (x).')).toEqual([
      12, 14, 18,
    ]);
    expect(skriftskala('Skalaen er 12 px.')).toEqual([]);
    expect(skriftskala('Grunnskalaen er og px, og overskriftstrinnene og px')).toEqual([]);
  });

  it('henvisningene leses bare fra backticks, også foran bindestrek, og en filtype er ikke en klasse', () => {
    const h = henvisninger(
      '`--ink` og --rule, `--ink-2`-nivået, `.btn`, `.svelte`-filer, `.css`, `patterns/Kort.svelte` og `kontraktsbord/theme.css`'
    );
    expect(h).toEqual({
      tokens: ['--ink', '--ink-2'],
      klasser: ['.btn'],
      komponenter: ['patterns/Kort.svelte'],
    });
  });
});
