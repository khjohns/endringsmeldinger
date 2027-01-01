/**
 * Grensen mellom appen og TS-kjernen (B-14, B-15, #313).
 *
 * - Appen når kjernen gjennom `#kjerne`.
 * - Ingen fil i `src/` utenom testene importerer fra `kjerne/tester/`, verken med
 *   aliaset eller med en relativ sti. Testene i `kjerne/tester/` bruker Node, Vitest og
 *   bevis-sakene. En test i `src/` kan bruke kjøreren for brukerforløpene, så demoruta
 *   prøves mot samme kontroller (#1330); testene kommer ikke i nettleserbunten.
 * - Det appen kan importere fra kjernen, når bare andre moduler i kjernen
 *   utenfor `kjerne/tester/`, direkte eller gjennom en annen modul. Ingen
 *   `node:`-modul og ingen pakke kommer med i nettleserbunten.
 * - Ingen fil i `src/` utenom testene importerer fra serveren. Kontrollen av kroppen for
 *   ny sak i `src/lib/kontroll/` deles med serveren, så demoruta prøver kroppen med
 *   serverens egen kontroll (#1526 punkt 3). Den ligger utenfor `server/`, som SvelteKit 3
 *   holder ute av nettleserbunten (#2092). Modulene der når bare kjernen og hverandre, med
 *   samme grense som appen (#2036). Vakten ser ikke
 *   en import med et navn som settes sammen under kjøringen, og ikke en global fra Node,
 *   som `process` eller `Buffer`, i modulen.
 *
 * - En fil i `src/` utenom testene importerer fra kjernen bare gjennom inngangene i
 *   `INNGANGER`, med `import type` eller med et par av fil og kjernemodul som står i
 *   `kjernegrense.unntak.txt` (#2822). Lista fryser importene slik de var, og et par som
 *   forsvinner, kan bli stående til lista ryddes, så parallelle PR-er ikke får konflikt i den.
 *
 * Importene leses med TypeScript-parseren, så `import`, `import type`,
 * `export … from`, `import()` og `require()` teller likt, med og uten filendelse.
 */

import { existsSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import {
  isExportDeclaration,
  isImportDeclaration,
  isStringLiteral,
  SyntaxKind,
} from '@typescript/native/ast';
import { importstier, kildefil } from '#kjerne/tester/kompilator.ts';
import { PROJEKSJONSVERSJON } from '#kjerne/versjon.ts';

const ROT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');
const SRC = join(ROT, 'src');
const KJERNE = join(ROT, 'kjerne');
const TESTER = join(KJERNE, 'tester');
const SERVER = join(ROT, 'server');
const KONTROLL = join(SRC, 'lib', 'kontroll');
/**
 * Kontrollen av kroppen, som appen og serveren deler (#1526 punkt 3, #2036, #2092). Hver
 * modul der følges som kjernen.
 */
const NETTLESERMODULER = readdirSync(KONTROLL)
  .filter((f) => f.endsWith('.ts'))
  .map((f) => join(KONTROLL, f));
const ALIAS = '#kjerne';

function filer(mappe: string, endelser: RegExp): string[] {
  return readdirSync(mappe, { recursive: true, encoding: 'utf8' })
    .map((f) => join(mappe, f))
    .filter((f) => endelser.test(f) && statSync(f).isFile());
}

/** Skriptblokkene i en Svelte-komponent; ellers hele fila. */
function kode(fil: string, kilde: string): string {
  if (!fil.endsWith('.svelte')) return kilde;
  return [...kilde.matchAll(/<script\b[^>]*>([\s\S]*?)<\/script>/g)].map((m) => m[1]).join('\n');
}

/** Aliasene som kan føre inn i kjernen, med mappa de peker på. */
const ALIASER: [string, string][] = [
  [ALIAS, KJERNE],
  ['#lib', join(SRC, 'lib')],
];

/** Importene i `kilde`: aliasene og relative stier løst til absolutte, pakkenavn som de står. */
export function importer(fil: string, kilde: string): string[] {
  return importstier(kode(fil, kilde)).map((navn) => losImport(fil, navn));
}

/** `navn` importert fra `fil`: aliaset eller den relative stien løst til absolutt, et pakkenavn som det står. */
function losImport(fil: string, navn: string): string {
  const alias = ALIASER.find(([a]) => navn === a || navn.startsWith(a + '/'));
  if (alias) return join(alias[1], navn.slice(alias[0].length));
  if (navn.startsWith('/')) return join(ROT, navn);
  return navn.startsWith('.') ? resolve(dirname(fil), navn) : navn;
}

const iKjernen = (sti: string) => sti === KJERNE || sti.startsWith(KJERNE + sep);
const iTestene = (sti: string) => sti === TESTER || sti.startsWith(TESTER + sep);

/** Stien relativt til roten når den ligger der, ellers som den står. */
const vis = (sti: string) => (sti.startsWith(ROT + sep) ? relative(ROT, sti) : sti);

/** Innholdet i fila, eller `undefined` når den ikke finnes. */
type Leser = (fil: string) => string | undefined;

const lesFil: Leser = (fil) =>
  existsSync(fil) && statSync(fil).isFile() ? readFileSync(fil, 'utf8') : undefined;

const erTest = (fil: string) => /\.test\.ts$/.test(fil) || fil.split(sep).includes('__tests__');

/** Importene fra `src/` utenom testene som går til `kjerne/tester/`. */
export function testimporter(kilder: Map<string, string>): string[] {
  return [...kilder]
    .filter(([fil]) => !erTest(fil))
    .flatMap(([fil, kilde]) =>
      importer(fil, kilde)
        .filter(iTestene)
        .map((i) => `${vis(fil)} → ${vis(i)}`)
    );
}

const iServeren = (sti: string) => sti === SERVER || sti.startsWith(SERVER + sep);
const utenEndelse = (sti: string) => sti.replace(/\.(ts|js)$/, '');

/** Importene fra `src/` utenom testene som går til serveren. */
export function serverimporter(kilder: Map<string, string>): string[] {
  return [...kilder]
    .filter(([fil]) => !erTest(fil))
    .flatMap(([fil, kilde]) =>
      importer(fil, kilde)
        .filter(iServeren)
        .map((i) => `${vis(fil)} → ${vis(i)}`)
    );
}

/**
 * Det appen kan nå i kjernen og `NETTLESERMODULER`, fra `start`: hver import som går til en
 * pakke, en `node:`-modul, `kjerne/tester/` eller ut av kjernen, med stien dit.
 */
export function utenforNettleseren(start: string[], les: Leser): string[] {
  const funnet: string[] = [];
  const besokt = new Set<string>();
  const ko = start.map((fil) => [fil]);
  while (ko.length) {
    const sti = ko.shift()!;
    const fil = sti[sti.length - 1];
    if (besokt.has(fil)) continue;
    besokt.add(fil);
    for (const i of importer(fil, les(fil) ?? '')) {
      const neste =
        (iKjernen(i) && !iTestene(i)) ||
        NETTLESERMODULER.some((m) => utenEndelse(m) === utenEndelse(i))
          ? [i, `${i}.ts`, i.replace(/\.js$/, '.ts'), join(i, 'index.ts')].find(
              (f) => les(f) !== undefined
            )
          : undefined;
      if (neste) ko.push([...sti, neste]);
      else funnet.push([...sti, i].map(vis).join(' → '));
    }
  }
  return funnet;
}

/** Kjernemodulene appen kan importere verdier fra uten å stå i lista (#2822). */
const INNGANGER = [
  'kjerne/utledning/visning.ts',
  'kjerne/typer.ts',
  'kjerne/innganger/blankett.ts',
  'kjerne/innganger/endringsordre.ts',
  'kjerne/innganger/godkjenning.ts',
  'kjerne/innganger/varselvalget.ts',
].map((m) => join(ROT, m));
const UNNTAK = join(SRC, 'lib', 'kjernegrense.unntak.txt');

/** Hvor mange ganger hver spesifikator står i `import type` eller `export type … from`. */
function typeimporter(fil: string, kilde: string): Map<string, number> {
  const svelte = fil.endsWith('.svelte');
  const antall = new Map<string, number>();
  for (const s of kildefil(svelte ? `${fil}.ts` : fil, kode(fil, kilde)).statements) {
    if (!isImportDeclaration(s) && !isExportDeclaration(s)) continue;
    const erType = isImportDeclaration(s)
      ? s.importClause?.phaseModifier === SyntaxKind.TypeKeyword
      : s.isTypeOnly;
    if (!erType || !s.moduleSpecifier || !isStringLiteral(s.moduleSpecifier)) continue;
    antall.set(s.moduleSpecifier.text, (antall.get(s.moduleSpecifier.text) ?? 0) + 1);
  }
  return antall;
}

/**
 * Parene av fil i `src/` utenom testene og kjernemodul utenfor `kjerne/tester/` og
 * `INNGANGER` som fila importerer verdier fra, som «fil → modul», sortert og uten
 * gjentakelser. En import uten filendelse løses til fila den peker på.
 */
export function kjerneimporter(kilder: Map<string, string>, les: Leser): string[] {
  const par = [...kilder]
    .filter(([fil]) => !erTest(fil))
    .flatMap(([fil, kilde]) => {
      const typer = typeimporter(fil, kilde);
      const verdier = importstier(kode(fil, kilde)).filter((navn) => {
        const igjen = typer.get(navn) ?? 0;
        typer.set(navn, igjen - 1);
        return igjen <= 0;
      });
      return verdier
        .map((navn) => losImport(fil, navn))
        .filter((i) => iKjernen(i) && !iTestene(i))
        .map(
          (i) =>
            [i, `${i}.ts`, i.replace(/\.js$/, '.ts'), join(i, 'index.ts')].find(
              (f) => les(f) !== undefined
            ) ?? i
        )
        .filter((i) => !INNGANGER.includes(i))
        .map((i) => `${vis(fil)} → ${vis(i)}`);
    });
  return [...new Set(par)].sort();
}

/** Parene i `brudd` som ikke står i `liste`. */
export function nyePar(brudd: string[], liste: string[]): string[] {
  const kjent = new Set(liste);
  return brudd.filter((p) => !kjent.has(p));
}

const lesListe = (fil: string) =>
  readFileSync(fil, 'utf8')
    .split('\n')
    .map((l) => l.trim())
    .filter((l) => l && !l.startsWith('#'));

const appfiler = filer(SRC, /\.(ts|js|svelte)$/);
const kjernefiler = filer(KJERNE, /\.ts$/).filter((f) => !iTestene(f));

describe('grensen mellom appen og kjernen', () => {
  it('appen når kjernen gjennom aliaset', () => {
    expect(PROJEKSJONSVERSJON).toBeGreaterThan(0);
  });

  it('ingen fil i src/ utenom testene importerer fra kjerne/tester/', () => {
    expect(testimporter(new Map(appfiler.map((f) => [f, readFileSync(f, 'utf8')])))).toEqual([]);
  });

  it('ingen fil i src/ utenom testene importerer fra serveren', () => {
    expect(serverimporter(new Map(appfiler.map((f) => [f, readFileSync(f, 'utf8')])))).toEqual([]);
  });

  it('src/lib/kontroll/, som serveren også importerer, når bare kjernen, og ingen pakke, node-modul eller test', () => {
    expect(NETTLESERMODULER.map(vis)).toEqual(
      expect.arrayContaining(['src/lib/kontroll/nysak.ts', 'src/lib/kontroll/kroppsfelt.ts'])
    );
    expect(utenforNettleseren(NETTLESERMODULER, lesFil)).toEqual([]);
  });

  it('det appen kan importere fra kjernen, når ingen pakke, node-modul eller test', () => {
    expect(kjernefiler.length).toBeGreaterThan(0);
    expect(utenforNettleseren(kjernefiler, lesFil)).toEqual([]);
  });

  it('en fil i src/ utenom testene importerer verdier fra kjernen bare gjennom inngangene eller et par i lista', () => {
    const brudd = kjerneimporter(
      new Map(appfiler.map((f) => [f, readFileSync(f, 'utf8')])),
      lesFil
    );
    expect(brudd.length).toBeGreaterThan(0);
    expect(nyePar(brudd, lesListe(UNNTAK))).toEqual([]);
  });

  it('vakten for kjernen slipper gjennom inngangene, import type og testene, og løser stien', () => {
    const kjernekilder: Record<string, string> = {
      [join(KJERNE, 'frosset', 'tekst.ts')]: '',
      [join(KJERNE, 'regler', 'index.ts')]: '',
      [join(KJERNE, 'utledning', 'visning.ts')]: '',
      [join(KJERNE, 'utledning', 'innsigelser.ts')]: '',
      [join(KJERNE, 'utledning', 'varslene.ts')]: '',
    };
    const les: Leser = (f) => kjernekilder[f];
    const kilder = new Map([
      [
        join(SRC, 'lib', 'a.ts'),
        `import { visning } from '#kjerne/utledning/visning.ts';\nimport type { Spor } from '../../kjerne/typer.ts';`,
      ],
      [
        join(SRC, 'lib', 'b.ts'),
        `import type { T } from '#kjerne/frosset/tekst.ts';\nexport type { U } from '#kjerne/frosset/tekst.ts';`,
      ],
      [join(SRC, 'lib', 'c.ts'), `import { tekst } from '#kjerne/frosset/tekst';`],
      [join(SRC, 'lib', 'd.ts'), `import { type T } from '#kjerne/frosset/tekst.js';`],
      [
        join(SRC, 'lib', 'e.svelte'),
        `<script lang="ts">\n  import type { T } from '#kjerne/frosset/tekst.ts';\n  const m = await import('#kjerne/frosset/tekst.ts');\n</script>`,
      ],
      [join(SRC, 'lib', 'f.ts'), `export * from '#lib/../../kjerne/regler';`],
      [join(SRC, 'lib', 'g.test.ts'), `import { tekst } from '#kjerne/frosset/tekst.ts';`],
      [
        join(SRC, 'lib', 'h.ts'),
        `import { tekst } from '../../kjerne/frosset/tekst.ts';\nimport { visning } from '#kjerne/utledning/visning';`,
      ],
    ]);
    kilder.set(
      join(SRC, 'lib', 'i.ts'),
      `
      import { tidligereSvar } from '#kjerne/utledning/visning.ts';
      import { tidligereSvar as eget } from '#kjerne/utledning/innsigelser.ts';
      export * from '../../kjerne/utledning/varslene.ts';
    `
    );
    const brudd = kjerneimporter(kilder, les);
    expect(brudd).toEqual([
      'src/lib/c.ts → kjerne/frosset/tekst.ts',
      'src/lib/d.ts → kjerne/frosset/tekst.ts',
      'src/lib/e.svelte → kjerne/frosset/tekst.ts',
      'src/lib/f.ts → kjerne/regler/index.ts',
      'src/lib/h.ts → kjerne/frosset/tekst.ts',
      'src/lib/i.ts → kjerne/utledning/innsigelser.ts',
      'src/lib/i.ts → kjerne/utledning/varslene.ts',
    ]);
    expect(nyePar(brudd, brudd.slice(1))).toEqual(['src/lib/c.ts → kjerne/frosset/tekst.ts']);
    expect(nyePar(brudd.slice(1), brudd)).toEqual([]);
  });

  it('vakten kjenner igjen de forbudte importene', () => {
    const app = join(SRC, 'lib', 'eksempel.svelte');
    const kilder = new Map([
      [
        app,
        `<script lang="ts">\n  import { lagKlient } from '#kjerne/tester/klient.ts';\n</script>`,
      ],
      [join(SRC, 'lib', 'a.ts'), `export * from '../../kjerne/tester/bane.ts';`],
      [join(SRC, 'lib', 'b.ts'), `const m = await import('#kjerne/tester');`],
      [join(SRC, 'lib', 'c.ts'), `import { KJERNE } from '#kjerne/versjon.ts';`],
      [join(SRC, 'lib', 'd.ts'), `import { lagKlient } from '#lib/../../kjerne/tester/klient.ts';`],
      [join(SRC, 'lib', 'e.ts'), `import { lagKlient } from '/kjerne/./tester/klient';`],
      [join(SRC, 'lib', 'f.test.ts'), `import { kjoer } from '#kjerne/tester/kjoerer.ts';`],
      [join(SRC, 'lib', '__tests__', 'g.ts'), `import { kjoer } from '#kjerne/tester/kjoerer.ts';`],
    ]);
    expect(testimporter(kilder)).toEqual([
      'src/lib/eksempel.svelte → kjerne/tester/klient.ts',
      'src/lib/a.ts → kjerne/tester/bane.ts',
      'src/lib/b.ts → kjerne/tester',
      'src/lib/d.ts → kjerne/tester/klient.ts',
      'src/lib/e.ts → kjerne/tester/klient',
    ]);

    const serverkilder = new Map([
      [join(SRC, 'lib', 'h.ts'), `import { feilINySak } from './kontroll/nysak';`],
      [join(SRC, 'lib', 'i.ts'), `import { feilINySak } from '../../server/nysak.js';`],
      [join(SRC, 'lib', 'j.ts'), `import { UUID } from '../../server/datalag.ts';`],
      [join(SRC, 'lib', 'k.ts'), `import { lagre } from '#lib/../../server/lager.ts';`],
      [join(SRC, 'lib', 'l.js'), `const m = await import('/server/app.ts');`],
      [join(SRC, 'lib', 'm.test.ts'), `import { lagre } from '../../server/lager';`],
    ]);
    expect(serverimporter(serverkilder)).toEqual([
      'src/lib/i.ts → server/nysak.js',
      'src/lib/j.ts → server/datalag.ts',
      'src/lib/k.ts → server/lager.ts',
      'src/lib/l.js → server/app.ts',
    ]);

    const modul = join(KJERNE, 'modul.ts');
    const hjelper = join(KJERNE, 'hjelper.ts');
    const kjernekilder: Record<string, string> = {
      [modul]: `import { b } from './hjelper.js';\nimport { c } from './tester/klient.ts';`,
      [hjelper]: `import { randomUUID } from 'node:crypto';\nimport type { Pool } from 'pg';`,
    };
    expect(utenforNettleseren([modul], (f) => kjernekilder[f])).toEqual([
      'kjerne/modul.ts → kjerne/tester/klient.ts',
      'kjerne/modul.ts → kjerne/hjelper.ts → node:crypto',
      'kjerne/modul.ts → kjerne/hjelper.ts → pg',
    ]);

    const nysak = join(KONTROLL, 'nysak.ts');
    const nysakkilder: Record<string, string> = {
      [nysak]: `import { b } from '../../../kjerne/hjelper.ts';
import { feilnummer } from '../../../server/datalag.ts';`,
      [hjelper]: `export const b = 1;`,
    };
    expect(utenforNettleseren([nysak], (f) => nysakkilder[f])).toEqual([
      'src/lib/kontroll/nysak.ts → server/datalag.ts',
    ]);
  });
});
