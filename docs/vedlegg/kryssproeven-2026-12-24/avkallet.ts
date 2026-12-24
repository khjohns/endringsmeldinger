/**
 * Forløpene der B og B′ kan gi ulikt svar: Totalentreprenøren godtar et beløp etter at de har godtatt avslaget på forholdet.
 *   KILDER=<mappa> node avkallet.ts [<ut.json til kjernen>]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { type Brev, forloepene, godtarEtterAvkallet, godtarFoerOgEtterAvkallet, modellen, regelB, regelBMerket, ulike } from './oversett.ts';
const sum: Record<string, any> = {}, tilKjernen: Brev[][] = [];
const tell = (navn: string, b: Brev[]) => {
  const x = (sum[navn] ??= { forløp: 0, 'godtar et beløp etter avkallet': 0, '… og også før det': 0, 'B og B′ ulike': 0, 'modellen som B': 0, 'modellen som B′': 0, 'modellen som ingen': 0 });
  x.forløp++;
  if (!godtarEtterAvkallet(b)) return false;
  x['godtar et beløp etter avkallet']++;
  x['… og også før det'] += +godtarFoerOgEtterAvkallet(b);
  const en = modellen(b, { regel: regelB }), to = modellen(b, { regel: regelBMerket }), m = modellen(b);
  if (!ulike(en, to).length) return false;
  x['B og B′ ulike']++;
  x[!ulike(m, en).length ? 'modellen som B' : !ulike(m, to).length ? 'modellen som B′' : 'modellen som ingen']++;
  return true;
};
for (const nr of [1, 2, 3]) for (const f of JSON.parse(readFileSync(`${process.env.KILDER}/maaling/sett-${nr}.json`, 'utf8'))) tell(`målingens sett ${f.sett}`, f.brev);
for (const spor of ['vederlag', 'frist'] as const)
  for (const b of forloepene(spor === 'vederlag' ? 6 : 5, spor)) if (!b.some((x) => x.art === 'trekk') && tell(`alle korte, ${spor}`, b) && b.length <= 5) tilKjernen.push(b);
console.table(sum);
const rekkene = (b: Brev[], ferdig: string[] = []): string[][] => (ferdig.length === b.length ? [ferdig] : b.filter((x) => !ferdig.includes(x.navn) && (!x.gjelder || x.gjelder === 'start' || ferdig.includes(x.gjelder))).flatMap((x) => rekkene(b, [...ferdig, x.navn])));
if (process.argv[2]) writeFileSync(process.argv[2], JSON.stringify(tilKjernen.map((brev, i) => { const sendt = brev.map((b) => b.navn).join(); return { id: `A${i + 1}`, sett: 'A', brev, rekker: rekkene(brev).sort((a, b) => +(b.join() === sendt) - +(a.join() === sendt)) }; })));
