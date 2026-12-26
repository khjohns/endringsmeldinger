/**
 * Skriver testene om til formen etter fase 1 av målmodellen (#3552). Skriptet endrer oppsettet,
 * kallene og formen på det testene leser, og aldri hva de forventer. Det fjernes når fasene er ferdige.
 *
 *   node kjerne/tester/omskriving.ts [--skriv] [filer]
 *
 * - `sakenNaa(u)` og `sakenPaaDagen(u, dag)` blir `u` (DO-03).
 * - Kommandoen `varsel` blir `registrert_brev` med varslene som punkter i `innhold`.
 * - `spor` og `avsender` i `registrert_brev` blir punkter i `innhold`.
 * - `Utledning.endringsordre` er ID-en til svaret eller `null`, så `'ja'` blir «ikke `null`» og `'nei'`
 *   blir `null`.
 * - Forventningen om at `utenVirkning`, `ikkeVurderteBrev` eller `sendtSammeDag` er tom, tas ut, fordi
 *   feltene er falt (DO-04, DO-17 og DO-18).
 *
 * Et sted skriptet ikke kan skrive om, står i utdataene.
 */

import { readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { basename, dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  type Expression,
  isArrayLiteralExpression,
  isCallExpression,
  isIdentifier,
  isImportDeclaration,
  isObjectLiteralExpression,
  isPropertyAssignment,
  isShorthandPropertyAssignment,
  type Node,
  type ObjectLiteralElementLike,
  type ObjectLiteralExpression,
  type SourceFile,
} from '@typescript/native/ast';
import { erStrenglitteral, kildefil } from './kompilator.ts';

const MAPPA = dirname(fileURLToPath(import.meta.url));

/** Filene andre endrer, eller som hører til en senere fase. */
const ROERES_IKKE = new Set([
  'innsigelsesforloep.ts',
  'innsigelsessak.ts',
  'innsigelsestilfeller.ts',
  'taustsaerskilt.ts',
  'motmodellen.test.ts',
  'sammenligning.ts',
  'omskriving.ts',
]);

interface Endring {
  fra: number;
  til: number;
  tekst: string;
}

const navnet = (e: ObjectLiteralElementLike): string | undefined => {
  if (!isPropertyAssignment(e) && !isShorthandPropertyAssignment(e)) return undefined;
  return isIdentifier(e.name) || erStrenglitteral(e.name) ? e.name.text : undefined;
};
const feltet = (o: ObjectLiteralExpression, felt: string) =>
  o.properties.find((e) => navnet(e) === felt);
const verdien = (e: ObjectLiteralElementLike | undefined): Expression | undefined =>
  e && isPropertyAssignment(e) ? e.initializer : undefined;

/** Parten i det nærmeste kallet rundt `n`, som `s.send('TE', …)` eller `godtatt(…, 'TE')`. */
function partenRundt(n: Node): string | undefined {
  for (let p: Node | undefined = n.parent; p; p = p.parent)
    if (isCallExpression(p))
      for (const a of p.arguments)
        if (erStrenglitteral(a) && (a.text === 'TE' || a.text === 'BH')) return a.text;
  return undefined;
}

export function omskrevet(fil: string, kilde: string): { tekst: string; forHaand: string[] } {
  let tekst = kilde;
  const forHaand: string[] = [];
  // Kallene kan stå inni hverandre, så hver runde tar de innerste.
  for (;;) {
    const sf = kildefil(fil, tekst);
    const endringer = finn(sf, tekst, forHaand);
    if (!endringer.length) break;
    endringer.sort((a, b) => b.fra - a.fra);
    let grense = Infinity;
    for (const e of endringer) {
      if (e.til > grense) continue;
      tekst = tekst.slice(0, e.fra) + e.tekst + tekst.slice(e.til);
      grense = e.fra;
    }
  }
  // Feltene er falt med dokumentene som hadde virkning, så en forventning om at de er tomme, er oppfylt.
  tekst = tekst.replace(
    /^ *expect\([^;\n]*\.(?:utenVirkning|ikkeVurderteBrev|sendtSammeDag)\)\.toEqual\(\[\]\);\n/gm,
    ''
  );
  if (tekst !== kilde) tekst = medImportene(tekst);
  return { tekst, forHaand: [...new Set(forHaand)] };
}

function finn(sf: SourceFile, tekst: string, forHaand: string[]): Endring[] {
  const endringer: Endring[] = [];
  const kode = (n: Node) => tekst.slice(n.getStart(), n.end);
  const bytt = (n: Node, ny: string) =>
    endringer.push({ fra: n.getStart(), til: n.end, tekst: ny });
  const linjen = (n: Node) => sf.getLineAndCharacterOfPosition(n.getStart()).line + 1;

  const varselet = (o: ObjectLiteralExpression) => {
    const varsler = feltet(o, 'varsler');
    const v = verdien(varsler);
    if (!varsler) return void forHaand.push(`${linjen(o)}: varsel uten varsler`);
    if (v && isArrayLiteralExpression(v)) {
      if (kode(v).includes('klar_over_utgiftene'))
        return void forHaand.push(`${linjen(o)}: varsel med klar_over_utgiftene`);
      bytt(varsler, `innhold: [${v.elements.map((e) => `varselpunktet(${kode(e)})`).join(', ')}]`);
    } else bytt(varsler, `innhold: ${v ? kode(v) : 'varsler'}.map(varselpunktet)`);
    bytt(verdien(feltet(o, 'type'))!, `'registrert_brev'`);
  };

  const dokumentet = (o: ObjectLiteralExpression) => {
    if (feltet(o, 'innhold')) return;
    const spor = feltet(o, 'spor');
    const avsender = feltet(o, 'avsender');
    const parten = partenRundt(o);
    const vist = verdien(avsender)
      ? kode(verdien(avsender)!)
      : avsender
        ? 'avsender'
        : parten && `'${parten}'`;
    if (!vist) return void forHaand.push(`${linjen(o)}: dokument uten kjent avsender`);
    const v = verdien(spor);
    const felles =
      vist === 'avsender' ? `avsender, art: 'annet'` : `avsender: ${vist}, art: 'annet'`;
    let innhold: string;
    if (!spor || (v && isArrayLiteralExpression(v) && !v.elements.length))
      innhold = `[{ ${felles} }]`;
    else if (v && isArrayLiteralExpression(v))
      innhold = `[${v.elements.map((e) => `{ ${felles}, spor: ${kode(e)} }`).join(', ')}]`;
    else return void forHaand.push(`${linjen(o)}: dokument med utregnet spor`);
    if (spor) {
      bytt(spor, `innhold: ${innhold}`);
      if (avsender) {
        const slutt = tekst[avsender.end] === ',' ? avsender.end + 1 : avsender.end;
        endringer.push({ fra: avsender.pos, til: slutt, tekst: '' });
      }
    } else if (avsender) bytt(avsender, `innhold: ${innhold}`);
    else {
      const type = feltet(o, 'type')!;
      bytt(type, `${kode(type)}, innhold: ${innhold}`);
    }
  };

  const besoek = (n: Node): void => {
    if (
      isCallExpression(n) &&
      isIdentifier(n.expression) &&
      (n.expression.text === 'sakenNaa' || n.expression.text === 'sakenPaaDagen')
    )
      bytt(n, kode(n.arguments[0]!));
    else if (isIdentifier(n) && n.text === 'SakenPaaDagen' && !iImport(n)) bytt(n, 'Utledning');
    else if (isObjectLiteralExpression(n)) {
      const type = verdien(feltet(n, 'type'));
      if (type && erStrenglitteral(type)) {
        if (type.text === 'varsel') varselet(n);
        else if (type.text === 'registrert_brev') dokumentet(n);
        else if (type.text === 'retting') forHaand.push(`${linjen(n)}: retting`);
      }
    }
    if (isCallExpression(n)) {
      const treff = ENDRINGSORDREN.exec(kode(n));
      if (treff) bytt(n, `${treff[1]}${treff[2] === 'ja' ? '.not' : ''}.toBeNull()`);
    }
    n.forEachChild(besoek);
  };
  besoek(sf);
  return endringer;
}

/** `expect(u.endringsordre).toBe('ja')`, også med en melding i `expect`. */
const ENDRINGSORDREN = /^(expect\([^;]*?\.endringsordre\b[^;]*\))\.toBe\('(ja|nei)'\)$/;

const iImport = (n: Node): boolean => {
  for (let p: Node | undefined = n; p; p = p.parent) if (isImportDeclaration(p)) return true;
  return false;
};

/** Importene etter omskrivingen: uten `utledning/rettingen.ts`, og med `varselpunktet`. */
function medImportene(tekst: string): string {
  let ut = tekst.replace(/^import \{[^}]*\} from '\.\.\/utledning\/rettingen\.ts';\n/m, '');
  if (/\bUtledning\b/.test(ut) && !/import[^;]*\bUtledning\b[^;]*from/.test(ut))
    ut = ut.replace(
      /^import /m,
      `import type { Utledning } from '../utledning/typer.ts';\nimport `
    );
  if (/\bvarselpunktet\b/.test(ut) && !/import[^;]*\bvarselpunktet\b[^;]*from/.test(ut))
    ut = /from '\.\/brevet\.ts'/.test(ut)
      ? ut.replace(
          /import \{([^}]*?),?\s*\} from '\.\/brevet\.ts'/,
          `import {$1, varselpunktet } from './brevet.ts'`
        )
      : ut.replace(/^import /m, `import { varselpunktet } from './brevet.ts';\nimport `);
  return ut;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const skriv = process.argv.includes('--skriv');
  const valgte = process.argv.slice(2).filter((a) => !a.startsWith('--'));
  const filer = valgte.length
    ? valgte
    : readdirSync(MAPPA)
        .filter((f) => f.endsWith('.ts') && !ROERES_IKKE.has(f))
        .map((f) => join(MAPPA, f));
  for (const fil of filer) {
    const kilde = readFileSync(fil, 'utf8');
    const { tekst, forHaand } = omskrevet(fil, kilde);
    if (tekst !== kilde) {
      console.log(`${basename(fil)}: skrevet om`);
      if (skriv) writeFileSync(fil, tekst);
    }
    for (const f of forHaand) console.log(`  ${basename(fil)}:${f}`);
  }
  process.exit(0);
}
