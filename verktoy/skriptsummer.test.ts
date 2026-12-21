/**
 * Summene av skriptene i `index.html` til CSP-en (#1807). Summen er eksempelet i
 * CSP Level 3, og er kontrollert med `openssl dgst -sha256`.
 */

import { expect, it } from 'vitest';
import { skriptsummer } from '../scripts/skriptsummer.ts';

const SUMMEN = "'sha256-qznLcsROx4GACP2dm0UCKCzCG+HiZ1guq6ZZDob/Tng='";
const SKRIPT = "alert('Hello, world.');";

it('gir summen av hvert skript i siden, også med attributter', () => {
  expect(
    skriptsummer(`<script>${SKRIPT}</script><p></p><script type="module">${SKRIPT}</script>`)
  ).toEqual([SUMMEN, SUMMEN]);
});

it('tar ikke med et skript fra en egen fil', () => {
  expect(skriptsummer('<script src="/app.js"></script>')).toEqual([]);
});

it('mellomrom og linjeskift i skriptet er med i summen', () => {
  const [sum] = skriptsummer(`<script>\n${SKRIPT}\n</script>`);
  expect(sum).toMatch(/^'sha256-[A-Za-z0-9+/]{43}='$/);
  expect(sum).not.toBe(SUMMEN);
});
