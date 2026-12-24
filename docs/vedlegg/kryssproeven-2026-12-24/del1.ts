/** Del 1: fasiten i målingen mot modellen på alle forløpene. `KILDER=<mappa fra hent.sh> node del1.ts [-v]` */
import { readFileSync } from 'node:fs';
import { type Brev, felt, maalingen, modellen, ulike } from './oversett.ts';
const vis = (b: Brev[]) => b.map((x) => `${x.dag}: ${x.navn}${x.gjelder ? ` → ${x.gjelder}` : ''}${x.tall ? ` (${x.tall})` : ''}${x.varselet ? ` [${x.varselet}]` : ''}`).join('\n      ');
const sum: Record<string, any> = {};
const grupper = new Map<string, { n: number; eks: string[] }>();
for (const nr of [1, 2, 3])
  for (const f of JSON.parse(readFileSync(`${process.env.KILDER}/maaling/sett-${nr}.json`, 'utf8')) as { id: string; sett: string; brev: Brev[]; rekker: string[][] }[]) {
    const m = maalingen(f.brev), s = modellen(f.brev), u = ulike(m, s);
    // Modellen skal gi det samme i alle rekkefølgene.
    const rekker = f.rekker.filter((r) => ulike(s, modellen(r.map((n) => f.brev.find((b) => b.navn === n)!))).length).length;
    const x = (sum[f.sett] ??= { forløp: 0, svarer: 0, enige: 0, uenige: 0, åpne: 0, 'åpne, samme svar': 0, 'åpne, ulikt svar': 0, 'modellen er uavklart': 0, 'ulikt i en rekkefølge': 0 });
    x.forløp++;
    x['ulikt i en rekkefølge'] += rekker ? 1 : 0;
    if (JSON.stringify(s).includes('ikke avklart')) x['modellen er uavklart']++;
    if (m.aapent.length) { x.åpne++; x[u.length ? 'åpne, ulikt svar' : 'åpne, samme svar']++; } else { x.svarer++; x[u.length ? 'uenige' : 'enige']++; }
    if (u.length) {
      const k = `${f.sett} ${m.aapent.length ? `åpen (${m.aapent.join('; ')})` : 'svarer'}: ${u.join(', ')}`;
      const g = grupper.get(k) ?? { n: 0, eks: [] };
      g.n++; g.eks.push(`${nr}-${f.id}\n      ${vis(f.brev)}\n      ${u.map((y) => `${y}: målingen ${JSON.stringify(felt(m, y))}, modellen ${JSON.stringify(felt(s, y))}`).join('\n      ')}`);
      grupper.set(k, g);
    }
  }
console.table(sum);
for (const [k, g] of [...grupper].sort((a, b) => b[1].n - a[1].n)) {
  console.log(`${g.n}  ${k}`);
  if (process.argv.includes('-v')) for (const e of g.eks.slice(0, 2)) console.log(`    ${e}`);
}
