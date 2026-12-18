/**
 * TypeScript 7.1 for vaktene (#2969). Kompilatoren kjører i en egen prosess, og hvert kall går
 * synkront til den. Pakken heter `@typescript/native`, fordi `typescript` er TypeScript 6 for
 * typescript-eslint.
 */

import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  isCallExpression,
  isExportDeclaration,
  isExternalModuleReference,
  isIdentifier,
  isImportDeclaration,
  isImportEqualsDeclaration,
  isImportTypeNode,
  isLiteralTypeNode,
  SyntaxKind,
  type Node,
  type PropertySignatureDeclaration,
  type SourceFile,
  type StringLiteralLikeNode,
} from '@typescript/native/ast';
import {
  API,
  type Checker,
  type Program,
  type Project,
  type Snapshot,
} from '@typescript/native/sync';

const ROT = resolve(dirname(fileURLToPath(import.meta.url)), '..', '..');

let kompilatoren: API | undefined;

/** Kompilatoren, som startes ved første kall og deles av vaktene i prosessen. */
export function kompilator(): API {
  return (kompilatoren ??= new API({ cwd: ROT }));
}

/** `kilde` parset som `fil`. Endelsen avgjør om den leses som TypeScript eller JavaScript. */
export function kildefil(fil: string, kilde: string): SourceFile {
  return kompilator().createSourceFile(fil, kilde).sourceFile;
}

export const erStrenglitteral = (n: Node | undefined): n is StringLiteralLikeNode =>
  n?.kind === SyntaxKind.StringLiteral || n?.kind === SyntaxKind.NoSubstitutionTemplateLiteral;

export const erEgenskapssignatur = (n: Node): n is PropertySignatureDeclaration =>
  n.kind === SyntaxKind.PropertySignature;

/**
 * Modulene `kilde` importerer, som de står: `import`, `import type`, `export … from`,
 * `import x = require()`, `import()`, `require()`, `import('…')` i en type og `declare module`.
 * Lista er den samme som `importedFiles` fra `preProcessFile` i TypeScript 6, med
 * `readImportFiles` og `detectJavaScriptImports`.
 */
export function importstier(kilde: string): string[] {
  let stier = importene.get(kilde);
  if (!stier) importene.set(kilde, (stier = lesImportstier(kilde)));
  return [...stier];
}

/** Importstiene per kildetekst. Vaktene leser samme fil mange ganger (#2969). */
const importene = new Map<string, string[]>();

function lesImportstier(kilde: string): string[] {
  const fil = kompilator().createSourceFile(`${ROT}/importstier.ts`, kilde);
  const stier: string[] = [];
  const besoek = (n: Node): void => {
    if (isImportDeclaration(n) || isExportDeclaration(n)) {
      if (erStrenglitteral(n.moduleSpecifier)) stier.push(n.moduleSpecifier.text);
    } else if (isImportEqualsDeclaration(n) && isExternalModuleReference(n.moduleReference)) {
      if (erStrenglitteral(n.moduleReference.expression))
        stier.push(n.moduleReference.expression.text);
    } else if (isCallExpression(n) && erStrenglitteral(n.arguments[0])) {
      const dynamisk = n.expression.kind === SyntaxKind.ImportKeyword;
      const krav =
        isIdentifier(n.expression) && n.expression.text === 'require' && n.arguments.length === 1;
      if (dynamisk || krav) stier.push(n.arguments[0].text);
    } else if (isImportTypeNode(n) && isLiteralTypeNode(n.argument)) {
      if (erStrenglitteral(n.argument.literal)) stier.push(n.argument.literal.text);
    } else if (n.kind === SyntaxKind.ModuleDeclaration) {
      const navn = (n as Node & { name: Node }).name;
      if (erStrenglitteral(navn)) stier.push(navn.text);
    }
    n.forEachChild(besoek);
  };
  try {
    fil.sourceFile.forEachChild(besoek);
  } finally {
    fil.dispose();
  }
  return stier;
}

/** Programmet for en tsconfig, med typesjekkeren. */
export interface Prosjekt {
  snapshot: Snapshot;
  prosjekt: Project;
  program: Program;
  checker: Checker;
}

/** Programmet for `tsconfig`, en absolutt sti til fila. */
export function prosjekt(tsconfig: string): Prosjekt {
  const snapshot = kompilator().createSnapshot({ openProjects: [tsconfig] });
  const funnet = snapshot.getConfiguredProject(tsconfig);
  if (!funnet) throw new Error(`Fant ikke prosjektet for ${tsconfig}`);
  return fra(snapshot, funnet);
}

/**
 * Programmet `fil` hører til: tsconfig-fila nærmest over den som tar den med, ellers et
 * program med bare fila, slik en editor åpner den.
 */
export function prosjektForFil(fil: string): Prosjekt {
  const snapshot = kompilator().createSnapshot({ openFiles: [fil] });
  const funnet = snapshot.getDefaultProjectForFile(fil);
  if (!funnet) throw new Error(`Fant ikke programmet for ${fil}`);
  return fra(snapshot, funnet);
}

function fra(snapshot: Snapshot, p: Project): Prosjekt {
  const program = snapshot.getProgram(p.id);
  if (!program) throw new Error(`Fant ikke programmet for ${p.id}`);
  return { snapshot, prosjekt: p, program, checker: p.checker };
}

/**
 * Svaret fra `f` på programmet med teksten i `endringer` i stedet for filene, uten at filene
 * skrives. Filene som ikke er endret, gjenbrukes fra `utgangspunkt`.
 */
export function medEndringer<T>(
  utgangspunkt: Prosjekt,
  endringer: Map<string, string>,
  f: (p: Prosjekt) => T
): T {
  const igjen = [...endringer];
  let svar: { verdi: T } | undefined;
  const neste = (snapshot: Snapshot): void => {
    const endring = igjen.shift();
    if (endring) {
      kompilator().runWithTemporaryFileUpdate(snapshot, endring[0], endring[1], neste);
      return;
    }
    const p = snapshot.getProject(utgangspunkt.prosjekt.id);
    if (!p) throw new Error(`Fant ikke prosjektet ${utgangspunkt.prosjekt.id}`);
    svar = { verdi: f(fra(snapshot, p)) };
  };
  neste(utgangspunkt.snapshot);
  if (!svar) throw new Error('Programmet med endringene ble ikke bygd');
  return svar.verdi;
}
