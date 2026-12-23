/**
 * Grensene rundt TS-serveren (B-18, B-17):
 * - Serveren importerer kjernen fra `kjerne/`, ikke kjernens tester (bare testene her
 *   kan, for å kjøre bevis-sakene over HTTP, #933) og ikke
 *   språkprøven (`sprakprove/` er prøvekode, CLAUDE.md) eller frontenden. Unntaket er
 *   `src/lib/kontroll/`: kontrollen av kroppen, som demoruta deler (#1526 punkt 3, #2092), og
 *   ordene i rapporten, som rapportsiden deler (#3099).
 *   `src/lib/kjernegrense.test.ts` holder den til kjernen.
 * - Ut over det bruker serveren bare Node. Testene kan i tillegg bruke Vitest.
 * - Ingen fil i `kjerne/`, `server/` eller `sprakprove/`, også `.js`, `.mjs` og
 *   `.cjs`, importerer `pg`, `pg-pool`, `pg-native` eller `postgres`, eller leser
 *   `KOE_TESTBASE_URL` (#661, #932). Testen ser navnet som identifikator,
 *   egenskap, destrukturering og som hver streng med bare navnet, også i en
 *   konstant og i `in`. Den ser ikke et navn som settes sammen under kjøringen.
 * - `mssql` importeres bare i datalaget (`datalag.ts`, #419), i migreringen
 *   (`migrering.ts`, #53), i testen av datalaget (`tester/datalag.test.ts`) og
 *   i testbasen (`tester/sqlserver*.ts`, #532). De andre testene, også
 *   `tester/migrering.test.ts`, får `sql` fra testbasen (#567).
 * - En forespørsel mot SQL Server lages bare i datalaget, i migreringen og i
 *   testene (#542). Ellers går et kall gjennom `transaksjon`, med konteksten satt,
 *   eller `utenKontekst`, uten den. Testen ser hver bruk av egenskapen `request` eller
 *   `Request` som verdi, også gjennom et annet navn enn `pool`, med hakeparentes og
 *   i en destrukturering. Den ser ikke en forespørsel gjennom en variabel
 *   med et annet navn eller en dynamisk nøkkel, og typen `sql.Request` er lov.
 *   I tillegg løser typekontrolløren i TypeScript hvert medlem som leses, til
 *   deklarasjonen, gjennom alias, og gir funn for en metode i `MSSQL_METODER` på en
 *   pool, en transaksjon eller en forberedt spørring fra `mssql` og for
 *   modulfunksjonene `connect`, `query` og `batch`, som bruker den globale poolen
 *   (#877, #894-2, #923). Da er kallet, en destrukturering, hakeparentes med en
 *   streng, verdien uten kall (`sql.query.call`, `map(sql.query)`) og en subklasse,
 *   et snitt, en union eller en typeparameter som mottaker synlige (#1517). Det gjelder også
 *   en tilordning med destrukturering og en nøkkel i hakeparentes eller i en
 *   beregnet egenskap som har en bokstavelig type, også fra en konstant.
 *   `commit`, `rollback` og `begin` er med, siden de avslutter eller åpner en
 *   transaksjon forbi `transaksjon` i datalaget. Hver `new` og `super(…)` som når
 *   konstruktøren til en pool, en transaksjon, en forberedt spørring eller en
 *   forespørsel, er også et funn. `batch` har ingen type i `@types/mssql`, så `tsc`
 *   avviser den før testen. Den ser ikke en verdi med typen `any` eller `unknown`,
 *   en nøkkel med typen `string`, en verdi som er kastet til en type utenfor `mssql`
 *   eller en metode som en subklasse overstyrer, når subklassen er deklarert i en
 *   fil som har lov.
 * - `pdf-lib` og `@pdf-lib/fontkit` importeres bare i `brevpdf.ts`, som lager PDF-en
 *   av brevet med skriften bygd inn (#371, #799), og `pdf-lib` også i `pdfa.ts`, som
 *   merker den som PDF/A (#3318).
 * - `fflate` importeres bare i `xlsx.ts`, som pakker Excel-fila, og i leseren testene bruker (#3099).
 *
 * - Alderen på medlemslisten røper om et prosjekt er koblet og når listen ble
 *   hentet, så utenom testene leser bare `autorisasjon.ts` den, etter at koblingen
 *   er kontrollert (#638 punkt 2). Testen ser navnene `medlemslistensAlder` og
 *   `ferskeMedlemmer` (som synkroniserer uten kontrollen av koblingen, #724 punkt
 *   3) og prosedyrenavnet `medlemsliste_alder` i kildeteksten, ikke et kall
 *   gjennom et annet navn.
 *
 * Importene leses med TypeScript-parseren, så `import`, `import type`,
 * `export … from`, `import()` og `require()` teller likt, med og uten endelse.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { dirname, join, relative, resolve, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  getNameOfDeclaration,
  isBinaryExpression,
  isBindingElement,
  isCallExpression,
  isClassDeclaration,
  isComputedPropertyName,
  isConstructorDeclaration,
  isElementAccessExpression,
  isForInStatement,
  isForOfStatement,
  isFunctionDeclaration,
  isIdentifier,
  isImportClause,
  isImportSpecifier,
  isInterfaceDeclaration,
  isNewExpression,
  isNumericLiteral,
  isObjectBindingPattern,
  isObjectLiteralExpression,
  isPropertyAccessExpression,
  isPropertyAssignment,
  isShorthandPropertyAssignment,
  isSourceFile,
  isStringLiteral,
  SyntaxKind,
  type Declaration,
  type Expression,
  type Node,
  type ObjectLiteralExpression,
  type PropertyName,
} from '@typescript/native/ast';
import {
  SymbolFlags,
  type LiteralType,
  type Symbol as Symbolet,
  type Type,
} from '@typescript/native/sync';
import { describe, expect, it } from 'vitest';
import {
  erStrenglitteral,
  importstier,
  kildefil,
  medEndringer,
  prosjekt,
  type Prosjekt,
} from '../../kjerne/tester/kompilator.ts';

const SERVER = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const ROT = resolve(SERVER, '..');
const KJERNE = join(ROT, 'kjerne');
/** Kontrollen av kroppen, som serveren og demoruta deler (#2092). */
const KONTROLL = join(ROT, 'src', 'lib', 'kontroll');
const TESTER = join(SERVER, 'tester');
const PAKKER = new Set<string>();
const TESTPAKKER = new Set(['vitest', '@typescript/native/ast', '@typescript/native/sync']);
const PDF = new Set(['pdf-lib', '@pdf-lib/fontkit']);
/** JWKS og JWT for innloggingen med Entra ID, bare i `entra.ts` og testen av den (#831). */
const OIDC = new Set(['jose']);
/** Zip-arkivet i Excel-fila for rapporten, bare i `xlsx.ts` og leseren i testene (#3099). */
const ZIP = new Set(['fflate']);

/** Filene som kan importere `mssql`. */
function datalaget(fil: string): boolean {
  const navn = relative(SERVER, fil).split(sep).join('/');
  return (
    navn === 'datalag.ts' ||
    // Runneren anvender migrasjonsfilene som DDL i egne transaksjoner, med en
    // egen pool og utenfor `transaksjon` i datalaget: den binder ingen kontekst
    // og leser ingen saksdata, og den skal kjøres med migrasjonsidentiteten (#53).
    navn === 'migrering.ts' ||
    navn === 'tester/datalag.test.ts' ||
    /^tester\/sqlserver[^/]*\.ts$/.test(navn)
  );
}

/** Importene i `kilde` som ikke er tillatt for `fil`. */
export function forbudteImporter(fil: string, kilde: string): string[] {
  const test = fil.startsWith(TESTER + sep);
  return importstier(kilde).flatMap((i) => {
    if (!i.startsWith('.'))
      return i.startsWith('node:') ||
        PAKKER.has(i) ||
        (i === 'mssql' && datalaget(fil)) ||
        (PDF.has(i) && relative(SERVER, fil) === 'brevpdf.ts') ||
        (i === 'pdf-lib' && relative(SERVER, fil) === 'pdfa.ts') ||
        (OIDC.has(i) &&
          ['entra.ts', 'tester/entra.test.ts'].includes(
            relative(SERVER, fil).split(sep).join('/')
          )) ||
        (ZIP.has(i) &&
          ['xlsx.ts', 'tester/xlsxleser.ts'].includes(
            relative(SERVER, fil).split(sep).join('/')
          )) ||
        (test && TESTPAKKER.has(i))
        ? []
        : [i];
    const sti = resolve(dirname(fil), i);
    if (sti.startsWith(SERVER + sep)) return [];
    // Testene kan kjøre bevis-sakene med kjernens kjører og baner (#933).
    if (sti.startsWith(KJERNE + sep) && (test || !sti.startsWith(join(KJERNE, 'tester') + sep)))
      return [];
    if (sti.startsWith(KONTROLL + sep)) return [];
    return [i];
  });
}

/** Filene utenom testene som kan lage en forespørsel selv (#542). */
const FORESPOERSEL = new Set(['datalag.ts', 'migrering.ts']);

const FORESPOERSELSNAVN = new Set(['request', 'Request']);

/** Stedene i `kilde` som bruker `request` eller `Request` som verdi (#542). */
export function forespoersler(kilde: string): string[] {
  const fil = kildefil('kilde.ts', kilde);
  const funn: string[] = [];
  const besok = (node: Node) => {
    const navn = isPropertyAccessExpression(node)
      ? node.name
      : isBindingElement(node)
        ? (node.propertyName ?? node.name)
        : isElementAccessExpression(node)
          ? node.argumentExpression
          : undefined;
    if (navn && (isIdentifier(navn) || erStrenglitteral(navn)) && FORESPOERSELSNAVN.has(navn.text))
      funn.push(node.getText(fil));
    node.forEachChild(besok);
  };
  besok(fil);
  return funn;
}

/** Klassene i `mssql` som kan sende en spørring; å lage en av dem er et funn. */
const MSSQL_TYPER = new Set(['ConnectionPool', 'Transaction', 'PreparedStatement', 'Request']);
/** Mottakerne for `MSSQL_METODER`; en `Request` kommer fra `transaksjon` eller `utenKontekst`. */
const MSSQL_MOTTAKERE = new Set(['ConnectionPool', 'Transaction', 'PreparedStatement']);
/** Modulfunksjonene i `mssql` som sender en spørring gjennom den globale poolen (#923 punkt 3). */
const MSSQL_MODULFUNKSJONER = new Set(['connect', 'query', 'batch']);
/**
 * Metodene som sender en spørring, og `commit`, `rollback` og `begin`, som ellers ville
 * avslutte eller åpne en transaksjon forbi `transaksjon` i datalaget (#1517).
 */
const MSSQL_METODER = new Set([
  'request',
  'query',
  'batch',
  'bulk',
  'transaction',
  'prepare',
  'execute',
  'commit',
  'rollback',
  'begin',
]);

let serveren: Prosjekt | undefined;

/**
 * Stedene i filene i `sjekk` som lager en pool, en transaksjon, en forberedt
 * spørring eller en forespørsel fra `mssql`, også gjennom en subklasse, eller viser
 * til en metode i `MSSQL_METODER` på en pool, en transaksjon eller en forberedt
 * spørring (#894-2), eller til en modulfunksjon som bruker den globale poolen
 * (#923 punkt 3). Hvert medlem som leses, løses til deklarasjonen sin, så kallet,
 * destruktureringen, hakeparentesen og verdien uten kall er synlige (#1517).
 * `kilder` erstatter teksten i filene det gjelder.
 */
export function mssqlKall(sjekk: string[], kilder = new Map<string, string>()): string[] {
  serveren ??= prosjekt(join(SERVER, 'tsconfig.json'));
  return medEndringer(serveren, kilder, (p) => mssqlKallI(p, sjekk));
}

function mssqlKallI(
  { prosjekt: prosjektet, program, checker: kontroll }: Prosjekt,
  sjekk: string[]
) {
  const iMssql = (d: Node) => d.getSourceFile().fileName.includes('/mssql/');
  const klassen = (d: Node) =>
    (isClassDeclaration(d.parent) || isInterfaceDeclaration(d.parent)) && d.parent.name
      ? d.parent.name.text
      : undefined;
  const forbudt = (d: Declaration) => {
    if (!iMssql(d)) return false;
    if (isFunctionDeclaration(d))
      return !!d.name && MSSQL_MODULFUNKSJONER.has(d.name.text) && isSourceFile(d.parent);
    if (isConstructorDeclaration(d)) return MSSQL_TYPER.has(klassen(d) ?? '');
    const navn = getNameOfDeclaration(d);
    return (
      !!navn &&
      isIdentifier(navn) &&
      MSSQL_METODER.has(navn.text) &&
      MSSQL_MOTTAKERE.has(klassen(d) ?? '')
    );
  };
  // Et alias er en import eller en eksport. Et medlem i et snitt eller en union har
  // deklarasjonene fra hver del.
  const deklarasjoner = (symbol: Symbolet | undefined): Declaration[] => {
    if (!symbol) return [];
    const ekte = symbol.flags & SymbolFlags.Alias ? kontroll.getAliasedSymbol(symbol) : symbol;
    return ekte.declarations.flatMap((h) => h.resolve(prosjektet) ?? []);
  };
  // Et navn i et mønster er navnet. En nøkkel i hakeparentes eller i en beregnet
  // egenskap gir navnene i den bokstavelige typen sin, også fra en konstant eller en
  // union av strenger.
  const navnene = (noekkel: PropertyName | Expression): string[] => {
    if (
      (isIdentifier(noekkel) || isStringLiteral(noekkel) || isNumericLiteral(noekkel)) &&
      !isElementAccessExpression(noekkel.parent)
    )
      return [noekkel.text];
    const uttrykk = isComputedPropertyName(noekkel) ? noekkel.expression : noekkel;
    const type = kontroll.getTypeAtLocation(uttrykk);
    return (type.isUnionType() ? type.getTypes() : [type]).flatMap((t) =>
      t.isStringLiteralType() || t.isNumberLiteralType() ? [String((t as LiteralType).value)] : []
    );
  };
  // Typen løses uten `undefined`, som `p?.['query']`.
  const forbudtEgenskap = (type: Type, noekkel: PropertyName | Expression) =>
    navnene(noekkel).some((navn) =>
      deklarasjoner(kontroll.getPropertyOfType(kontroll.getNonNullableType(type), navn)).some(
        (d) => !isConstructorDeclaration(d) && forbudt(d)
      )
    );
  // Et objekt som tilordnes til med destrukturering, også inne i et annet mønster.
  const moenster = (o: ObjectLiteralExpression): boolean => {
    const opp = o.parent;
    if (isBinaryExpression(opp))
      return opp.left === o && opp.operatorToken.kind === SyntaxKind.EqualsToken;
    if (isForOfStatement(opp) || isForInStatement(opp)) return opp.initializer === o;
    if (isPropertyAssignment(opp) && isObjectLiteralExpression(opp.parent))
      return opp.initializer === o && moenster(opp.parent);
    return false;
  };
  const funn: string[] = [];
  for (const navn of sjekk) {
    const fil = program.getSourceFile(navn);
    if (!fil) throw new Error(`${relative(SERVER, navn)} er ikke i programmet for serveren`);
    const meld = (node: Node) => funn.push(`${relative(SERVER, navn)}: ${node.getText(fil)}`);
    const besok = (node: Node) => {
      if (
        isNewExpression(node) ||
        (isCallExpression(node) && node.expression.kind === SyntaxKind.SuperKeyword)
      ) {
        const d = kontroll.getResolvedSignature(node)?.declaration?.resolve(prosjektet);
        if (d && isConstructorDeclaration(d) && forbudt(d)) meld(node);
      } else if (isElementAccessExpression(node)) {
        if (forbudtEgenskap(kontroll.getTypeAtLocation(node.expression), node.argumentExpression))
          meld(node);
      } else if (isBindingElement(node) && isObjectBindingPattern(node.parent)) {
        const noekkel =
          node.propertyName ?? (node.name && isIdentifier(node.name) ? node.name : undefined);
        if (noekkel && forbudtEgenskap(kontroll.getTypeAtLocation(node.parent), noekkel))
          meld(node);
      } else if (
        (isPropertyAssignment(node) || isShorthandPropertyAssignment(node)) &&
        isObjectLiteralExpression(node.parent) &&
        moenster(node.parent)
      ) {
        const type = kontroll.getTypeOfAssignmentPattern(node.parent);
        if (!type) throw new Error(`Fant ikke typen til mønsteret ${node.parent.getText(fil)}`);
        if (forbudtEgenskap(type, node.name)) meld(node);
      } else if (
        isIdentifier(node) &&
        !isImportSpecifier(node.parent) &&
        !isImportClause(node.parent) &&
        !(isBindingElement(node.parent) && node.parent.propertyName === node) &&
        deklarasjoner(kontroll.getSymbolAtLocation(node)).some(
          (d) => !isConstructorDeclaration(d) && forbudt(d)
        )
      )
        meld(isPropertyAccessExpression(node.parent) ? node.parent : node);
      node.forEachChild(besok);
    };
    besok(fil);
  }
  return funn;
}

/** Filene som kan lese alderen på medlemslisten (#638 punkt 2). */
const ALDEREN = new Set(['autorisasjon.ts']);

const ALDERSNAVN = new Set(['medlemslistensAlder', 'ferskeMedlemmer']);

/** Om `kilde` viser til alderen på medlemslisten, som navn eller som prosedyre. */
export function viserTilAlderen(kilde: string): boolean {
  const fil = kildefil('kilde.ts', kilde);
  let funnet = false;
  const besok = (node: Node) => {
    if (isIdentifier(node) && ALDERSNAVN.has(node.text)) funnet = true;
    if (erStrenglitteral(node) && node.text.includes('medlemsliste_alder')) funnet = true;
    node.forEachChild(besok);
  };
  besok(fil);
  return funnet;
}

// Satt sammen, så denne fila ikke har navnet som streng.
const TESTBASE_URL = ['KOE', 'TESTBASE', 'URL'].join('_');

const PG_MODUL = /^(pg|pg-pool|pg-native|postgres)(\/|$)/;

/** Stedene i `kilde` som importerer en klient for PostgreSQL eller leser `KOE_TESTBASE_URL` (#932). */
export function postgresql(kilde: string): string[] {
  const funn = importstier(kilde).filter((i) => PG_MODUL.test(i));
  const fil = kildefil('kilde.ts', kilde);
  const besok = (node: Node) => {
    if ((isIdentifier(node) || erStrenglitteral(node)) && node.text === TESTBASE_URL)
      funn.push((isElementAccessExpression(node.parent) ? node.parent : node).getText(fil));
    node.forEachChild(besok);
  };
  besok(fil);
  return funn;
}

function direkteKonsoll(kilde: string): string[] {
  const funn: string[] = importstier(kilde).filter((i) => i === 'console' || i === 'node:console');
  const fil = kildefil('kilde.ts', kilde);
  const besok = (node: Node) => {
    if (isIdentifier(node) && node.text === 'console') funn.push(node.getText(fil));
    if (
      erStrenglitteral(node) &&
      node.text === 'console' &&
      (isElementAccessExpression(node.parent) || isBindingElement(node.parent))
    )
      funn.push(node.parent.getText(fil));
    node.forEachChild(besok);
  };
  besok(fil);
  return funn;
}

function alleFiler(mappe: string, endelse = /\.ts$/): string[] {
  return readdirSync(mappe, { withFileTypes: true }).flatMap((d) =>
    d.isDirectory()
      ? alleFiler(join(mappe, d.name), endelse)
      : endelse.test(d.name)
        ? [join(mappe, d.name)]
        : []
  );
}

const filer = alleFiler(SERVER);

describe('grensene rundt TS-serveren', () => {
  it('bare loggmodulen skriver til console (#1805)', () => {
    const funn = filer
      .filter((f) => !f.startsWith(TESTER + sep) && relative(SERVER, f) !== 'logg.ts')
      .flatMap((f) =>
        direkteKonsoll(readFileSync(f, 'utf8')).map((uttrykk) => [relative(SERVER, f), uttrykk])
      );
    expect(funn).toEqual([]);
  });

  it.each([
    "console.warn('melding');",
    "const ut = globalThis['console']; ut.error('melding');",
    "import { error } from 'node:console';",
  ])('konsollvakten avviser %s', (kilde) => {
    expect(direkteKonsoll(kilde)).not.toEqual([]);
  });

  it('finner serverens moduler og testene', () => {
    expect(filer.map((f) => relative(SERVER, f))).toEqual(
      expect.arrayContaining(['app.ts', 'datalag.ts', 'lager.ts', 'tester/arkitektur.test.ts'])
    );
  });

  it.each(filer.map((f) => [relative(SERVER, f), f] as const))(
    '%s importerer bare kjernen, serveren, Node og, i datalaget, mssql',
    (_navn, fil) => {
      expect(forbudteImporter(fil, readFileSync(fil, 'utf8'))).toEqual([]);
    }
  );

  it('appen for partene når ikke registreringen, valgene fra Catenda og oversikten, som er for drift (#3249)', () => {
    const FOR_DRIFT = [
      'catendavalg.ts',
      'driftsskript.ts',
      'kontraktsoversikt.ts',
      'registrering.ts',
    ];
    const naadd = new Set<string>();
    const koe = [join(SERVER, 'start.ts')];
    for (let fil = koe.pop(); fil; fil = koe.pop()) {
      if (naadd.has(fil)) continue;
      naadd.add(fil);
      for (const sti of importstier(readFileSync(fil, 'utf8')))
        if (sti.startsWith('.')) koe.push(resolve(dirname(fil), sti));
    }
    const navn = [...naadd].map((f) => relative(SERVER, f));
    expect(navn).toEqual(expect.arrayContaining(['app.ts', 'catenda.ts', 'saker.ts']));
    expect(navn.filter((n) => FOR_DRIFT.includes(n))).toEqual([]);
  });

  it('utenom testene leser bare autorisasjonen alderen på medlemslisten', () => {
    const lesere = filer
      .filter((f) => !f.startsWith(TESTER + sep))
      .filter((f) => viserTilAlderen(readFileSync(f, 'utf8')))
      .map((f) => relative(SERVER, f));
    expect(lesere.sort()).toEqual([...ALDEREN].sort());
  });

  it.each(
    filer
      .filter((f) => !f.startsWith(TESTER + sep) && !FORESPOERSEL.has(relative(SERVER, f)))
      .map((f) => [relative(SERVER, f), f] as const)
  )('%s lager ingen forespørsel utenom transaksjon og utenKontekst', (_navn, fil) => {
    expect(forespoersler(readFileSync(fil, 'utf8'))).toEqual([]);
  });

  const utenForespoersel = filer.filter(
    (f) => !f.startsWith(TESTER + sep) && !FORESPOERSEL.has(relative(SERVER, f))
  );

  it('utenom datalaget, migreringen og testene kaller ingen fil mssql forbi transaksjon og utenKontekst', () => {
    expect(mssqlKall(utenForespoersel)).toEqual([]);
  }, 60_000);

  it('vakten ser transaksjonshjelperen i datalaget, som har lov', () => {
    expect(mssqlKall([join(SERVER, 'datalag.ts')])).toEqual(
      expect.arrayContaining([
        'datalag.ts: new sql.Transaction(forelder)',
        'datalag.ts: tx.begin',
        'datalag.ts: tx.commit',
        'datalag.ts: tx.rollback',
      ])
    );
  }, 60_000);

  it.each([
    ["(p: Pool) => p.query('SELECT 1');"],
    ["(p: Pool) => p.batch('SELECT 1');"],
    ['(p: Pool) => p.transaction();'],
    ['(p: Pool) => new sql.Transaction(p);'],
    ['(p: Pool) => new sql.PreparedStatement(p);'],
    ['(p: Pool) => new sql.Request(p);'],
    ['(t: sql.Transaction) => t.request();'],
    ["(p: Pool | undefined) => p?.query('SELECT 1');"],
    ["(p: sql.ConnectionPool | null) => p?.batch('SELECT 1');"],
    ['(t: sql.Transaction | undefined) => t?.request();'],
    ['(k: string) => sql.connect(k);'],
    ["() => sql.query('SELECT 1');"],
    ['() => sql.query`SELECT 1`;'],
    ["() => { const q = sql.query; return q('SELECT 1'); };"],
    // #1517 punkt 1: destrukturering og hakeparentes på en pool.
    ["(p: Pool) => { const { query } = p; return query('SELECT 1'); };"],
    ["(p: Pool) => { const { batch: b } = p; return b('SELECT 1'); };"],
    ["(p: Pool) => p['query']('SELECT 1');"],
    ["(p: Pool | undefined) => p?.['transaction']();"],
    // Reviewet av #1524: tilordning med destrukturering, beregnet nøkkel og konstant nøkkel.
    ["(p: Pool) => { let query; ({ query } = p); return query!('SELECT 1'); };"],
    ["(p: Pool) => { let q; ({ query: q } = p); return q!('SELECT 1'); };"],
    ["(p: Pool) => { let q; ({ 'query': q } = p); return q!('SELECT 1'); };"],
    ["(p: Pool) => { const { ['query']: q } = p; return q('SELECT 1'); };"],
    ["(p: Pool) => { const { 'query': q } = p; return q('SELECT 1'); };"],
    ["(p: Pool) => { const k = 'query' as const; return p[k]('SELECT 1'); };"],
    ["(p: Pool, k: 'query' | 'connected') => p[k];"],
    // #1517 punkt 2: modulfunksjonene kalt indirekte.
    ["() => sql.query.call(undefined, 'SELECT 1');"],
    ["() => ['SELECT 1'].map(sql.query);"],
    ['(k: string) => sql.connect.apply(undefined, [k]);'],
    // #1517 punkt 3: subklasse, snitt og typeparameter som mottaker.
    ["(() => { class P extends sql.ConnectionPool {} return (p: P) => p.query('SELECT 1'); })();"],
    ["(() => { class P extends sql.ConnectionPool {} return () => new P('k'); })();"],
    [
      "(() => { class P extends sql.ConnectionPool { constructor() { super('k'); } } return P; })();",
    ],
    ["(p: Pool & { navn: string }) => p.query('SELECT 1');"],
    ["<T extends Pool>(p: T) => p.query('SELECT 1');"],
    ['<T extends sql.Transaction>(t: T) => t.request();'],
    ['(p: Pool | sql.Transaction) => p.request();'],
    // #1517 punkt 4: commit, rollback og begin på en transaksjon.
    ['(t: sql.Transaction) => t.commit();'],
    ['(t: sql.Transaction) => t.rollback();'],
    ['(t: sql.Transaction) => t.begin();'],
    ['(f: () => sql.Request) => f().transaction.commit();'],
    ['(t: sql.Transaction | undefined) => t?.rollback();'],
  ])(
    'typekontrolløren oppdager %s i sesjon.ts',
    (linje) => {
      const fil = join(SERVER, 'sesjon.ts');
      const kilde = readFileSync(fil, 'utf8');
      expect(mssqlKall([fil])).toEqual([]);
      expect(
        mssqlKall([fil], new Map([[fil, `${kilde}\nexport const proeve = ${linje}\n`]]))
      ).toHaveLength(1);
    },
    60_000
  );

  it('typekontrolløren leser nøkkelen i hakeparentes som verdien, ikke navnet på variabelen', () => {
    const fil = join(SERVER, 'sesjon.ts');
    const linje = "(p: Pool) => { const query = 'connected' as const; return p[query]; };";
    expect(
      mssqlKall(
        [fil],
        new Map([[fil, `${readFileSync(fil, 'utf8')}\nexport const proeve = ${linje}\n`]])
      )
    ).toEqual([]);
  }, 60_000);

  it.each([
    ["await pool.request().query('SELECT 1');"],
    ["await avh.datalag.request().execute('koe_api.migrasjonshistorikk');"],
    ['const r = new sql.Request(pool);'],
    ["await pool['request']().query('SELECT 1');"],
    ['const { request } = pool;'],
    ['const f = db.request.bind(db);'],
  ])('oppdager forespørselen %s i sesjon.ts', (linje) => {
    const kilde = readFileSync(join(SERVER, 'sesjon.ts'), 'utf8');
    expect(forespoersler(kilde)).toEqual([]);
    expect(forespoersler(`${linje}\n${kilde}`)).not.toEqual([]);
  });

  it.each([
    ["import { medlemslistensAlder } from './autorisasjon.ts';"],
    ["import * as m from './autorisasjon.ts';\nawait m.medlemslistensAlder(pool, p);"],
    ["import { ferskeMedlemmer } from './autorisasjon.ts';"],
    ["await pool.request().execute('koe_api.medlemsliste_alder');"],
    ['await pool.request().query(`EXEC koe_api.medlemsliste_alder @prosjekt = 1`);'],
  ])('oppdager at app.ts leser alderen med %s', (linje) => {
    const fil = join(SERVER, 'app.ts');
    expect(viserTilAlderen(readFileSync(fil, 'utf8'))).toBe(false);
    expect(viserTilAlderen(`${linje}\n${readFileSync(fil, 'utf8')}`)).toBe(true);
  });

  it.each([
    ["import { leggTil } from '../sprakprove/server/lager.ts';", 'app.ts'],
    ["import type { Hendelse } from '../sprakprove/kjerne/typer';", 'lager.ts'],
    ["export * from '../src/lib/api/client.ts';", 'levering.ts'],
    ["import { x } from '../src/lib/kontroll/../api/client.ts';", 'saker.ts'],
    ["import { x } from '../src/lib/kontrollen/nysak.ts';", 'saker.ts'],
    ["import { kjoer } from '../kjerne/tester/kjoerer.ts';", 'app.ts'],
    ["const z = await import('zod');", 'app.ts'],
    ["const { x } = require('../../sprakprove/tester/testbase.ts');", 'tester/testbase.ts'],
    ["import sql from 'mssql';", 'lager.ts'],
    ["import sql from 'mssql';", 'tester/migrering.test.ts'],
    ["import type { ConnectionPool } from 'mssql';", 'app.ts'],
    ["const sql = require('mssql');", 'tester/register.test.ts'],
    ["import { PDFDocument } from 'pdf-lib';", 'levering.ts'],
    ["import fontkit from '@pdf-lib/fontkit';", 'jobber.ts'],
    ["import fontkit from '@pdf-lib/fontkit';", 'pdfa.ts'],
    ["import { zipSync } from 'fflate';", 'rapport.ts'],
    ["import pg from 'pg';", 'lager.ts'],
    ["import type { Pool } from 'pg';", 'app.ts'],
    ["const pg = require('pg');", 'tester/testbase.ts'],
  ])('oppdager %s i %s', (linje, navn) => {
    const fil = join(SERVER, navn);
    expect(forbudteImporter(fil, `${linje}\n${readFileSync(fil, 'utf8')}`)).not.toEqual([]);
  });

  it('godtar kjøreren i kjernens tester i en test, ikke utenom testene (#933)', () => {
    const fra = (sti: string) => `import { kjoer } from '${sti}kjerne/tester/kjoerer.ts';`;
    expect(forbudteImporter(join(TESTER, 'register.test.ts'), fra('../../'))).toEqual([]);
    expect(forbudteImporter(join(SERVER, 'lager.ts'), fra('../'))).toEqual([
      '../kjerne/tester/kjoerer.ts',
    ]);
  });
});

describe('PostgreSQL er ute av kjernen, serveren og språkprøven (#932)', () => {
  const uten = ['kjerne', 'server', 'sprakprove', 'src/lib/kontroll'].flatMap((m) =>
    alleFiler(join(ROT, m), /\.[cm]?[jt]s$/)
  );

  it('finner filene i mappene', () => {
    expect(uten.map((f) => relative(ROT, f))).toEqual(
      expect.arrayContaining([
        'kjerne/versjon.ts',
        'server/lager.ts',
        'sprakprove/kjernelagring/bane.ts',
        'src/lib/kontroll/nysak.ts',
      ])
    );
  });

  it.each(uten.map((f) => [relative(ROT, f), f] as const))(
    '%s importerer ikke pg og leser ikke KOE_TESTBASE_URL',
    (_navn, fil) => {
      expect(postgresql(readFileSync(fil, 'utf8'))).toEqual([]);
    }
  );

  it.each([
    ["import pg from 'pg';"],
    ["import type { ClientBase } from 'pg';"],
    ["const { Pool } = require('pg');"],
    ["const p = await import('pg/lib/client');"],
    ["export { Pool } from 'pg';"],
    ['const url = process.env.KOE_TESTBASE_URL;'],
    ["const url = process.env['KOE_TESTBASE_URL'];"],
    ['const { KOE_TESTBASE_URL: url } = process.env;'],
    ["const N = 'KOE_TESTBASE_URL'; const url = process.env[N];"],
    ["const har = 'KOE_TESTBASE_URL' in process.env;"],
    ['const url = process.env[`KOE_TESTBASE_URL`];'],
    ["import Pool from 'pg-pool';"],
    ["import postgres from 'postgres';"],
    ["const { native } = require('pg-native');"],
  ])('oppdager %s i sprakprove/kjernelagring/bane.ts', (linje) => {
    const kilde = readFileSync(join(ROT, 'sprakprove/kjernelagring/bane.ts'), 'utf8');
    expect(postgresql(kilde)).toEqual([]);
    expect(postgresql(`${linje}\n${kilde}`)).not.toEqual([]);
  });
});
