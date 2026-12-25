/** Setup-fil for vitest: skriver hver journal `utledKravOmEndringsordre` får, med testen. Se README. */
import { appendFileSync, mkdirSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { expect } from 'vitest';
const ut = process.env.KORPUS!;
mkdirSync(ut, { recursive: true });
const sett = new Set<string>();
const par = new Set<string>();

(globalThis as any).__korpus = (journal: unknown) => {
  const t = JSON.stringify(journal);
  const h = createHash('sha1').update(t).digest('hex').slice(0, 16);
  if (!sett.has(h)) { sett.add(h); appendFileSync(`${ut}/j-${process.pid}.jsonl`, `${h}\t${t}\n`); }
  let navn = '?'; try { const s = expect.getState(); navn = `${s.testPath?.split('/').pop()} > ${s.currentTestName ?? '(samling)'}`; } catch {}
  const k = h + navn;
  if (!par.has(k)) { par.add(k); appendFileSync(`${ut}/t-${process.pid}.jsonl`, `${h}\t${navn}\n`); }
};
