/** Kjøres i Chromium av nettleser.mjs. */
import { utfallet } from './bro.ts';
import { nyTeller, sammenlign } from './forloep.ts';
import { maal } from './maal.ts';

const rader: string[] = maal();
for (const sett of ['uten-endring', 'endring']) {
  const n = nyTeller();
  const tekst = await (await fetch(`/${sett}.jsonl`)).text();
  for (const rad of tekst.trim().split('\n')) sammenlign(rad, utfallet, sett === 'endring', n);
  rader.push(`${sett}: ${n.antall} forløp, ${n.ulike} ulike`);
}
const pre = document.createElement('pre');
pre.id = 'resultat';
pre.textContent = rader.join('\n');
document.body.append(pre);
