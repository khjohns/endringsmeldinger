/**
 * Formen på utkastene som er lagret i nettleseren, slik typene beskriver den (#3465). Feiler
 * testen, er et skjema endret, og et utkast som alt er lagret, kan ha den gamle formen.
 *
 * Øk `UTKASTFORMAT` og lag fila på nytt med `npx vitest run utkastformat -u`. Bare når det eneste nye er et
 * felt som kan mangle, kan tallet stå.
 */
import path from 'node:path';
import ts from 'typescript';
import { expect, it } from 'vitest';
import { UTKASTFORMAT } from '../lagredeutkast';

const FILENE = ['utkastene.ts', 'utkastet.ts'].map((f) =>
  path.resolve('src/lib/components/varden', f)
);

function formen(): string {
  const oppsett = ts.readConfigFile(path.resolve('tsconfig.json'), ts.sys.readFile).config;
  const { options } = ts.convertCompilerOptionsFromJson(
    { ...oppsett.compilerOptions, module: 'esnext', moduleResolution: 'bundler', types: [] },
    path.resolve('.')
  );
  const program = ts.createProgram(FILENE, { ...options, strict: true, noEmit: true });
  const sjekker = program.getTypeChecker();
  const eksporterte = FILENE.flatMap((f) =>
    sjekker.getExportsOfModule(sjekker.getSymbolAtLocation(program.getSourceFile(f)!)!)
  );
  const skrevet = new Map<string, string>();

  /** Typen med alle feltene, også i typene den viser til. Et navngitt objekt står én gang. */
  function skriv(type: ts.Type): string {
    if (type.isUnion()) return type.types.map(skriv).sort().join(' | ');
    if (sjekker.isArrayType(type) || sjekker.isTupleType(type))
      return `[${sjekker
        .getTypeArguments(type as ts.TypeReference)
        .map(skriv)
        .join(', ')}]`;
    if (!(type.flags & (ts.TypeFlags.Object | ts.TypeFlags.Intersection)))
      return sjekker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation);
    const navn = sjekker.typeToString(type, undefined, ts.TypeFormatFlags.NoTruncation);
    if (!skrevet.has(navn)) {
      skrevet.set(navn, '');
      const felt = sjekker.getPropertiesOfType(type).map((f) => {
        const kanMangle = f.flags & ts.SymbolFlags.Optional ? '?' : '';
        return `  ${f.name}${kanMangle}: ${skriv(sjekker.getTypeOfSymbol(f))}`;
      });
      const indeks = sjekker.getIndexInfosOfType(type).map((i) => `  [ ]: ${skriv(i.type)}`);
      skrevet.set(navn, [...felt.sort(), ...indeks].join('\n'));
    }
    return navn;
  }
  for (const navn of ['Utkast', 'LagretUtkast', 'LagretEndringsordre'])
    skriv(sjekker.getDeclaredTypeOfSymbol(eksporterte.find((s) => s.name === navn)!));
  return [...skrevet].map(([navn, felt]) => `${navn}\n${felt}`).join('\n\n');
}

it('formen er den samme som sist `UTKASTFORMAT` ble satt', async () => {
  await expect(`UTKASTFORMAT ${UTKASTFORMAT}\n\n${formen()}\n`).toMatchFileSnapshot(
    './utkastformat.txt'
  );
});
