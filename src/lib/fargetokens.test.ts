/**
 * Vakter for fargetokenene (#1184, #2575).
 *
 * **Udefinerte tokens.** Hver `var(--x)` i `src/` skal være definert i en stilfil
 * eller en komponent (`--x: …`) eller satt med `style:--x={…}` eller
 * `setProperty('--x', …)` med navnet som streng.
 * Et token som bare brukes, faller stille tilbake til fallbacken eller til ingenting,
 * også når `var()` har en fallback. Vakten ser ikke hvilken selektor som definerer
 * tokenet, så et token som bare finnes i én komponent eller bare i mørk modus,
 * regnes som definert.
 *
 * **Kontrast.** Fargeparene leses fra `theme.css` i lys og mørk modus og prøves mot
 * WCAG 2.1 AA (1.4.3 og 1.4.11): 4,5:1 for tekst og 3:1 for fokusmarkeringen. En farge
 * med alfa legges over flaten den står på. Parene er blekknivåene på flatene og
 * statusfargene på sin egen bakgrunn. `--warning`, `--draft` og `--control-border`
 * holder ikke kravet ennå og står i #1258.
 *
 * **Varden.** Fargene Varden bruker fra de globale temablokkene, skal settes i
 * begge Varden-blokkene. Kontrastprøven dekker også lenkefargen, overleggsflaten,
 * brevflatene, utkast, feltkanter, primærknappens tilstander og sidepanelet.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const SRC = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const TEMA = join(SRC, 'lib', 'components', 'kontraktsbord', 'theme.css');

function kildefiler(mappe: string): string[] {
  return readdirSync(mappe, { withFileTypes: true }).flatMap((e) => {
    const sti = join(mappe, e.name);
    if (e.isDirectory()) return kildefiler(sti);
    return /\.(css|svelte|ts|js)$/.test(e.name) && !/\.test\.ts$/.test(e.name) ? [sti] : [];
  });
}

function utenKodekommentarer(tekst: string): string {
  return tekst.replace(/\/\*[\s\S]*?\*\/|<!--[\s\S]*?-->/g, '').replace(/(?<!:)\/\/.*$/gm, '');
}

function lesteTokens(kode: string): string[] {
  return [...kode.matchAll(/var\(\s*(--[\w-]+)/g)].map((m) => m[1]);
}

/** Tokenene tekstene bruker med `var()`, men ingen av dem definerer, med filene de står i. */
export function udefinerteTokens(tekster: Record<string, string>): Record<string, string[]> {
  const definert = new Set<string>();
  const brukt = new Map<string, Set<string>>();
  for (const [fil, tekst] of Object.entries(tekster)) {
    const kode = utenKodekommentarer(tekst);
    const utenBruk = kode.replace(/var\(\s*--[\w-]+/g, '');
    for (const m of utenBruk.matchAll(
      /style:(--[\w-]+)\s*=|setProperty\(\s*['"](--[\w-]+)['"]\s*,|(?<![\w-])(--[\w-]+)(?:['"]:|\s*:)/g
    ))
      definert.add(m[1] ?? m[2] ?? m[3]);
    for (const token of lesteTokens(kode)) {
      if (!brukt.has(token)) brukt.set(token, new Set());
      brukt.get(token)!.add(fil);
    }
  }
  return Object.fromEntries(
    [...brukt].filter(([t]) => !definert.has(t)).map(([t, filer]) => [t, [...filer].sort()])
  );
}

type Modus = 'lys' | 'mørk' | 'varden' | 'varden-mørk';
type Rgba = [number, number, number, number];

function temablokker(css: string): Record<Modus, Record<string, string>> {
  const kode = css.replace(/\/\*[\s\S]*?\*\//g, '');
  const les = (selektor: RegExp) => {
    const verdier: Record<string, string> = {};
    for (const blokk of kode.matchAll(selektor))
      for (const m of blokk[1].matchAll(/(--[\w-]+)\s*:\s*([^;]+);/g)) verdier[m[1]] = m[2].trim();
    return verdier;
  };
  return {
    lys: les(/(?<=^|\})\s*:root\s*\{([^}]*)\}/g),
    mørk: les(/:root\.dark\s*\{([^}]*)\}/g),
    varden: les(/(?<=^|\})\s*\.tema-varden\s*\{([^}]*)\}/g),
    'varden-mørk': les(/:root\.dark\s+\.tema-varden\s*\{([^}]*)\}/g),
  };
}

/** Tokenverdiene med arv mellom temablokkene. */
export function tokenverdier(css: string): Record<Modus, Record<string, string>> {
  const { lys, mørk, varden, 'varden-mørk': vardenMørk } = temablokker(css);
  return {
    lys,
    mørk: { ...lys, ...mørk },
    varden: { ...lys, ...varden },
    'varden-mørk': { ...lys, ...mørk, ...varden, ...vardenMørk },
  };
}

function farge(verdier: Record<string, string>, token: string): Rgba {
  let verdi = verdier[token];
  for (let i = 0; verdi?.startsWith('var('); i++) {
    if (i > 5) throw new Error(`${token} viser til seg selv`);
    verdi = verdier[verdi.slice(4, -1).trim()];
  }
  if (!verdi) throw new Error(`${token} er ikke definert`);
  const hex = /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.exec(verdi)?.[1];
  if (hex) {
    const kanaler = hex.length === 3 ? hex.replace(/./g, (tegn) => tegn.repeat(2)) : hex;
    return [0, 2, 4].map((i) => parseInt(kanaler.slice(i, i + 2), 16)).concat(1) as Rgba;
  }
  const rgba = /^rgba?\(([^)]+)\)$/.exec(verdi);
  if (rgba) {
    const [r, g, b, a = 1] = rgba[1].split(',').map(Number);
    return [r, g, b, a];
  }
  throw new Error(`${token} har en verdi vakten ikke kan lese: ${verdi}`);
}

function over(forgrunn: Rgba, bakgrunn: Rgba): Rgba {
  const [r, g, b, a] = forgrunn;
  return [
    r * a + bakgrunn[0] * (1 - a),
    g * a + bakgrunn[1] * (1 - a),
    b * a + bakgrunn[2] * (1 - a),
    1,
  ];
}

function luminans([r, g, b]: Rgba): number {
  const kanal = (c: number) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  };
  return 0.2126 * kanal(r) + 0.7152 * kanal(g) + 0.0722 * kanal(b);
}

/** Kontrastforholdet etter WCAG 2.1. */
export function kontrast(a: Rgba, b: Rgba): number {
  const [lysest, mørkest] = [luminans(a), luminans(b)].sort((x, y) => y - x);
  return (lysest + 0.05) / (mørkest + 0.05);
}

const BLEKK = ['--ink', '--ink-2', '--ink-3', '--ink-4'];
const FLATER = ['--canvas', '--surface', '--surface-warm', '--surface-inset', '--surface-selected'];
const STATUS = ['--danger', '--success'];
/** Den aktive tonen for det som gjelder, bare i brevtråden i Varden. */
const BREVFLATER = ['--flate-gjeldende'];

/** Parene under kravet, som «modus: forgrunn på bakgrunn (forholdstall)». */
export function brudd(verdier: Record<Modus, Record<string, string>>): string[] {
  const funn: string[] = [];
  const prov = (modus: Modus, fg: string, bg: string, krav: number, underlag = bg) => {
    const flate = over(farge(verdier[modus], bg), farge(verdier[modus], underlag));
    const forhold = kontrast(over(farge(verdier[modus], fg), flate), flate);
    if (forhold < krav) funn.push(`${modus}: ${fg} på ${bg} (${forhold.toFixed(2)})`);
  };
  for (const modus of ['lys', 'mørk', 'varden', 'varden-mørk'] as const) {
    for (const bg of FLATER) {
      for (const fg of BLEKK) prov(modus, fg, bg, 4.5);
      prov(modus, '--control-focus', bg, 3);
    }
    for (const s of STATUS) prov(modus, s, `${s}-bg`, 4.5, '--surface');
  }
  for (const modus of ['varden', 'varden-mørk'] as const) {
    for (const bg of [...FLATER, '--overlay-1', ...BREVFLATER]) prov(modus, '--brand', bg, 4.5);
    for (const fg of BLEKK) prov(modus, fg, '--overlay-1', 4.5);
    prov(modus, '--control-focus', '--overlay-1', 3);
    // Flatene i brevtråden (#2560, system.md «Farge som betyr noe»): teksten og fokus står på dem.
    for (const bg of BREVFLATER) {
      for (const fg of BLEKK) prov(modus, fg, bg, 4.5);
      prov(modus, '--control-focus', bg, 3);
    }
    prov(modus, '--draft', '--draft-bg', 4.5);
    prov(modus, '--danger', '--danger-bg', 4.5);
    for (const bg of ['--brand', '--brand-hover', '--brand-active'])
      prov(modus, '--on-brand', bg, 4.5);
    for (const bg of ['--surface', '--surface-inset']) prov(modus, '--control-border-color', bg, 3);
    for (const bg of ['--sidebar-bg', '--sidebar-active', '--sidebar-hover']) {
      for (const fg of ['--sidebar-text', '--ink-2', '--sidebar-muted']) prov(modus, fg, bg, 4.5);
      prov(modus, '--sidebar-focus', bg, 3);
    }
    for (const bg of ['--sidebar-bg', '--sidebar-active']) prov(modus, '--brand', bg, 3);
    // Panelet til venstre har bare blekket og fokusmarkeringen (system.md, «Skallet»).
    for (const bg of ['--sidebar-bg', '--sidebar-active']) {
      for (const fg of BLEKK) prov(modus, fg, bg, 4.5);
      prov(modus, '--control-focus', bg, 3);
    }
  }
  return funn;
}

describe('fargetokenene i src/', () => {
  it('hver var(--x) i src/ er definert eller satt med style:', () => {
    const tekster = Object.fromEntries(
      kildefiler(SRC).map((f) => [f.slice(SRC.length + 1), readFileSync(f, 'utf8')])
    );
    expect(udefinerteTokens(tekster)).toEqual({});
  });

  it('blekknivåene, fokusmarkeringen og statusfargene i theme.css holder WCAG AA i lys og mørk modus og i Varden', () => {
    expect(brudd(tokenverdier(readFileSync(TEMA, 'utf8')))).toEqual([]);
  });

  it('--ink-ghost er pynt og har en annen verdi enn --ink-4 i begge modi', () => {
    const verdier = tokenverdier(readFileSync(TEMA, 'utf8'));
    for (const modus of ['lys', 'mørk', 'varden', 'varden-mørk'] as const)
      expect(verdier[modus]['--ink-ghost'], modus).not.toBe(verdier[modus]['--ink-4']);
  });
});

/** De ti lysverdiene for Varden i skoggrønt. */
const SKOG_LYS = {
  '--brand': '#174d44',
  '--canvas': '#e9efec',
  '--surface-warm': '#f8faf9',
  '--surface': '#fff',
  '--ink': '#162925',
  '--ink-2': '#314840',
  '--ink-3': '#496057',
  '--rule-color': '#d8e1dc',
  '--rule-subtle-color': '#e5ebe8',
  '--rule-strong-color': '#b6c8c0',
};

describe('Varden-tokenene i theme.css i skoggrønt', () => {
  const css = readFileSync(TEMA, 'utf8');
  const blokker = temablokker(css);
  const verdier = tokenverdier(css);

  it('lys modus bruker de ti verdiene for skoggrønt', () => {
    expect(verdier.varden).toMatchObject(SKOG_LYS);
  });

  it.each(['varden', 'varden-mørk'] as const)('%s har egen fokusfarge', (modus) => {
    expect(farge(verdier[modus], '--control-focus')).not.toEqual(farge(verdier[modus], '--brand'));
  });

  it.each(['varden', 'varden-mørk'] as const)(
    '%s skiller aktivt spor fra hover i panelet',
    (modus) => {
      const palett = verdier[modus];
      expect(farge(palett, '--sidebar-active')).not.toEqual(farge(palett, '--sidebar-hover'));
    }
  );

  it.each(['varden', 'varden-mørk'] as const)(
    '%s skiller knappens normaltilstand, hover og trykk (#2575)',
    (modus) => {
      const palett = verdier[modus];
      const normal = farge(palett, '--brand');
      const hover = farge(palett, '--brand-hover');
      const trykk = farge(palett, '--brand-active');
      expect(kontrast(normal, hover)).toBeGreaterThanOrEqual(1.2);
      expect(kontrast(hover, trykk)).toBeGreaterThanOrEqual(1.2);
    }
  );

  // system.md, «Radius betyr noe», og #2178 punkt 6.
  it.each(['varden', 'varden-mørk'] as const)('%s bruker vedtatt bredde og radius', (modus) => {
    expect(verdier[modus]).toMatchObject({
      '--varden-ark': '760px',
      '--varden-stoette': '360px',
      '--varden-skjemapanel': '500px',
      '--r-kort': '6px',
      '--r-knapp': '6px',
      '--r-felt': '4px',
    });
  });

  it('flaten for gjeldende brev settes i Varden selv i lys og mørk modus og skiller seg fra den nøytrale raden, og haken synes på begge (#2560)', () => {
    for (const modus of ['varden', 'varden-mørk'] as const) {
      for (const token of BREVFLATER) expect(blokker[modus], modus).toHaveProperty(token);
      for (const bakgrunn of ['--surface', '--flate-gjeldende']) {
        expect(
          kontrast(farge(verdier[modus], '--enighetsmerke'), farge(verdier[modus], bakgrunn))
        ).toBeGreaterThanOrEqual(3);
      }
      const flater = [...BREVFLATER, '--surface'].map((t) => verdier[modus][t]!.toLowerCase());
      expect(new Set(flater).size, modus).toBe(2);
    }
  });

  it.each(['varden', 'varden-mørk'] as const)(
    '%s skiller brev med en synlig linje mot begge naboflatene',
    (modus) => {
      const palett = verdier[modus];
      const skille = farge(palett, '--brevskille');
      for (const flate of [...BREVFLATER, '--surface']) {
        expect(kontrast(skille, farge(palett, flate)), flate).toBeGreaterThanOrEqual(1.15);
      }
    }
  );

  // Gjeldende brev og valgt flate er ulike (oppdragsgiver 13.12, #2912).
  it.each(['varden', 'varden-mørk'] as const)(
    '%s skiller gjeldende brev fra valgt flate, hover og innfelte flater',
    (modus) => {
      const palett = verdier[modus];
      const gjeldende = farge(palett, '--flate-gjeldende');
      for (const flate of [
        '--surface-selected',
        '--surface-warm',
        '--surface-inset',
        '--surface',
      ]) {
        expect(kontrast(gjeldende, farge(palett, flate)), flate).toBeGreaterThanOrEqual(1.15);
      }
    }
  );

  // Kanten på sekundærknappen ved sporet er ikke-tekst og skal holde 3:1 (WCAG 1.4.11, #2912).
  it.each(['varden', 'varden-mørk'] as const)(
    '%s har en kant på sekundærknappen som holder 3:1 mot flaten',
    (modus) => {
      const palett = verdier[modus];
      expect(
        kontrast(farge(palett, '--knappekant-sekundaer'), farge(palett, '--surface'))
      ).toBeGreaterThanOrEqual(3);
    }
  );

  // Treffet i søket synes på hvit og gjeldende rad, og teksten i det kan leses (#2912).
  it.each(['varden', 'varden-mørk'] as const)(
    '%s skiller treffet i søket fra hvit og gjeldende rad, og blekket holder 4,5:1 på det',
    (modus) => {
      const palett = verdier[modus];
      const treff = farge(palett, '--soeketreff');
      for (const flate of ['--surface', '--flate-gjeldende']) {
        expect(kontrast(treff, farge(palett, flate)), flate).toBeGreaterThanOrEqual(1.15);
      }
      expect(kontrast(farge(palett, '--ink'), treff)).toBeGreaterThanOrEqual(4.5);
    }
  );

  it('Varden setter fargene den leser fra temaet, i både lys og mørk modus (#2575)', () => {
    // Typografi og mål er felles for begge modi (system.md, «Typografi» og «Avstand, mål og radius»).
    const felles = new Set([
      '--font-sans',
      '--font-brev',
      '--font-brev-bh',
      '--sperring-20',
      '--sperring-24',
      '--mockup-topbar-height',
      '--varden-ark',
      '--varden-stoette',
      '--varden-skjemapanel',
      '--varden-arbeid',
      '--varden-ramme',
      '--varden-sporrom',
      '--varden-kravpanel',
      '--varden-sportittel',
      '--varden-seksjonshode',
      '--varden-topplinje-innfelt',
      '--r-knapp',
      '--r-kort',
      '--r-merke',
      '--r-felt',
      '--r-innfelt',
    ]);
    // Mappa inkluderer Vardenskall og Saksliste.
    const brukte = new Set(
      kildefiler(join(SRC, 'lib', 'components', 'varden')).flatMap((fil) =>
        lesteTokens(utenKodekommentarer(readFileSync(fil, 'utf8')))
      )
    );
    // Følg også referanser i temaet, for eksempel valgtflatens kobling til --brand-bg.
    for (const token of brukte)
      for (const modus of ['varden', 'varden-mørk'] as const)
        for (const referanse of lesteTokens(blokker[modus][token] ?? '')) brukte.add(referanse);

    const globale = { ...blokker.lys, ...blokker.mørk };
    const påkrevde = new Set([
      ...[...brukte].filter((token) => Object.hasOwn(globale, token) && !felles.has(token)),
      '--danger',
      '--danger-bg',
      '--danger-border',
      '--rule-subtle-color',
    ]);
    for (const modus of ['varden', 'varden-mørk'] as const) {
      const mangler = [...påkrevde].filter((token) => !Object.hasOwn(blokker[modus], token));
      expect(mangler.sort(), modus).toEqual([]);
    }
  });

  it('ingen fil i varden/ eller om-varden/ nevner font-mono, så tallene står i Inter (oppdragsgiver 07.11, system.md «Typografi»)', () => {
    const brukere = ['varden', 'om-varden']
      .flatMap((m) => kildefiler(join(SRC, 'lib', 'components', m)))
      .filter((f) => readFileSync(f, 'utf8').includes('font-mono'));
    expect(brukere).toEqual([]);
    expect(verdier.lys['--font-mono']).toMatch(/^'JetBrains Mono',/);
  });
});

describe('kontrollene i vaktene', () => {
  it('et token som bare brukes, også med fallback over flere linjer, definert bare i en kommentar, nevnt i en streng eller likt navnet på en BEM-modifikator, regnes som udefinert', () => {
    expect(
      udefinerteTokens({
        'a.css': ':root { --ink: #000; }\n/* --gammel: #fff; */\n.x { color: var(--ink); }',
        'b.svelte':
          '<div style:--bredde="4px" style="--hoyde: 2px"></div>\n<style>.y { width: var(--bredde); height: var(--hoyde); border: var(--line, var(--ink)); color: var(--gammel); }</style>',
        'c.ts': "el.style.setProperty('--satt', '1px');\nconst v = 'var(--satt) var(--wire)';",
        'e.ts':
          "// --linje: #fff\nconst f = fare ? '--rod' : '--ink';\nconst v = 'var(--linje) var(--rod)';",
        'f.svelte': '<!-- --ramme: 1px -->\n<style>.r { border: var(--ramme); }</style>',
        'd.css':
          '.stempel--advarsel:hover, .stempel--fare, .z { color: var(--advarsel); border: var(\n    --fare,\n    1px solid red\n  ); }',
      })
    ).toEqual({
      '--advarsel': ['d.css'],
      '--fare': ['d.css'],
      '--gammel': ['b.svelte'],
      '--line': ['b.svelte'],
      '--linje': ['e.ts'],
      '--ramme': ['f.svelte'],
      '--rod': ['e.ts'],
      '--wire': ['c.ts'],
    });
  });

  it('kontrasten regnes etter WCAG: svart på hvitt er 21:1, og en farge med alfa legges over flaten', () => {
    expect(kontrast([0, 0, 0, 1], [255, 255, 255, 1])).toBeCloseTo(21, 5);
    expect(kontrast([119, 119, 119, 1], [255, 255, 255, 1])).toBeCloseTo(4.48, 2);
  });

  it('et par under kravet meldes med modus og forholdstall, og mørk modus og Varden arver det de ikke setter selv', () => {
    const verdier = tokenverdier(
      [
        ':root {\n  --ink: #000000; --ink-2: #000000; --ink-3: #000000; --ink-4: #777777;',
        '  --control-focus: var(--ink);',
        ...FLATER.map((f) => `  ${f}: #ffffff;`),
        '  --overlay-1: #ffffff;',
        ...STATUS.map((s) => `  ${s}: #000000; ${s}-bg: rgba(0, 0, 0, 0.1);`),
        '}',
        ':root.dark {\n  --ink-4: #ffffff;\n  --canvas: #000000;\n}',
        '.tema-varden {\n  --draft: #999999; --draft-bg: #ffffff; --control-border-color: #eeeeee;',
        '  --sidebar-bg: #000000; --sidebar-active: #000000; --sidebar-hover: #111111; --sidebar-text: #ffffff;',
        '  --sidebar-muted: #444444; --sidebar-focus: #ffffff;',
        '  --brand: #000000; --brand-hover: #ffffff; --brand-active: #eeeeee; --on-brand: #ffffff;',
        '  --flate-gjeldende: #ffffff;\n}',
        ':root.dark .tema-varden {\n  --on-brand: #111111; --flate-gjeldende: #000000;\n}',
      ].join('\n')
    );
    expect(verdier.mørk['--ink-2']).toBe('#000000');
    const funn = brudd(verdier);
    expect(funn).toContain('lys: --ink-4 på --surface (4.48)');
    expect(funn).toContain('mørk: --ink-4 på --surface (1.00)');
    expect(funn).toContain('mørk: --ink på --canvas (1.00)');
    expect(funn).toContain('varden: --ink-4 på --surface (4.48)');
    expect(funn).toContain('varden: --draft på --draft-bg (2.85)');
    expect(funn).toContain('varden: --control-border-color på --surface-inset (1.16)');
    expect(funn).toContain('varden: --sidebar-muted på --sidebar-bg (2.16)');
    expect(funn).toContain('varden: --sidebar-muted på --sidebar-hover (1.94)');
    expect(funn).toContain('varden: --on-brand på --brand-hover (1.00)');
    expect(funn).toContain('varden: --on-brand på --brand-active (1.16)');
    expect(funn).toContain('varden-mørk: --brand på --canvas (1.00)');
    expect(funn).toContain('varden-mørk: --brand på --flate-gjeldende (1.00)');
    expect(funn).toContain('varden-mørk: --on-brand på --brand (1.11)');
    expect(funn).toContain('varden-mørk: --ink på --canvas (1.00)');
    expect(verdier.varden['--on-brand']).toBe('#ffffff');
    expect(funn.filter((f) => f.includes('--success'))).toEqual([]);
  });
});
