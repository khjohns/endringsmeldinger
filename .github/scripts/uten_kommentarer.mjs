// Skriver TypeScript-koden på stdin uten kommentarer og JSDoc, for
// regelversjonsvakten (#1549). Argumentet er stien, som avgjør språket.
// Kan ikke koden parses, er utgangskoden 3, og vakten regner fila som endret.
// Tokenene skrives med ett mellomrom mellom og én setning per linje, så formateringen
// teller ikke (#2969).
import { readFileSync } from 'node:fs';
import { getChildren, SyntaxKind } from '@typescript/native/ast';
import { API } from '@typescript/native/sync';

const sti = process.argv[2] ?? '';
const endelse = /\.[mc]?ts$/.test(sti) ? '.ts' : /\.[mc]?js$/.test(sti) ? '.js' : null;
if (endelse === null) process.exit(3);

const kilde = readFileSync(0, 'utf8');
const api = new API({ cwd: process.cwd() });
const fil = `${process.cwd()}/uten_kommentarer${endelse}`;
const { diagnostics } = api.transpileModule(kilde, { fileName: fil, reportDiagnostics: true });
if (diagnostics?.length) process.exit(3);

const kildefil = api.createSourceFile(fil, kilde).sourceFile;
// En setning i en setningsliste slutter alltid med `;` i utskriften, så en grense ASI setter
// (`return` og `x` på hver sin linje) ikke ser ut som `return x`.
const iSetningsliste = (n) => n.parent?.statements?.includes(n) === true;
const tokener = (n, ut = []) => {
  if (SyntaxKind[n.kind]?.startsWith('JSDoc')) return ut;
  const barn = getChildren(n, kildefil);
  if (barn.length === 0) {
    const tekst = n.getText(kildefil);
    if (n.kind !== SyntaxKind.EndOfFile && tekst !== '') ut.push(tekst);
  } else for (const b of barn) tokener(b, ut);
  if (iSetningsliste(n) && ut.at(-1) !== ';') ut.push(';');
  return ut;
};
// Én linje per setning på toppnivå, med semikolonet inntil, som `SETNING` i flytting.py leser.
const linje = (t) => t.reduce((l, x, i) => (i === 0 ? x : x === ';' ? `${l};` : `${l} ${x}`), '');
const linjer = kildefil.statements.map((s) => linje(tokener(s)));
process.stdout.write(`${linjer.join('\n')}\n`);
