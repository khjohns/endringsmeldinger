/**
 * Leser forløpene fra Forloep.lean på stdin og sammenligner dem med JavaScript fra Dafny eller den håndskrevne.
 * Bruk: `node sammenlign.ts <uten-endring | endring> [bro | haandskrevet] < forloep.jsonl`
 */
import { createInterface } from 'node:readline';
import type { utfallet as Utfallet } from './bro.ts';
import { nyTeller, sammenlign } from './forloep.ts';

const [sett, valg = 'bro'] = process.argv.slice(2);
const { utfallet } = (await import(`./${valg}.ts`)) as { utfallet: typeof Utfallet };
const n = nyTeller();
for await (const rad of createInterface({ input: process.stdin })) sammenlign(rad, utfallet, sett === 'endring', n);
const { foerste, ...resten } = n;
if (foerste) console.error('Første avvik:', foerste);
console.log(JSON.stringify(resten));
if (n.ulike > 0 || n.antall === 0) process.exitCode = 1;
