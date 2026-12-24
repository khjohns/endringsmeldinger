// Teller sorteringen av reglene i docs/domenetabell/regler.json mot modellen. Sorteringen er lest, ikke kjørt.   node regler.ts [-v]
import { readFileSync } from 'node:fs';
const les = (sti: string) => JSON.parse(readFileSync(new URL(sti, import.meta.url), 'utf8'));
const sortert: Record<string, { svar: string; hvorfor?: string }> = les('./regler.json');
const regler: { id: string }[] = les('../../domenetabell/regler.json').rader;
const uten = regler.filter((r) => !sortert[r.id]).map((r) => r.id);
const grupper = Map.groupBy(Object.entries(sortert), ([, x]) => x.svar);
console.log(`== Reglene: ${regler.length}`);
for (const [g, x] of grupper) {
  console.log(`  ${g}: ${x.length}`);
  if (g === 'samme' && !process.argv.includes('-v')) continue;
  for (const [hvorfor, y] of Map.groupBy(x, ([, z]) => z.hvorfor ?? '')) if (hvorfor) console.log(`    ${y.map(([id]) => id).join(' ')}: ${hvorfor}`);
}
if (uten.length) console.log(`  IKKE SORTERT: ${uten.join(' ')}`);
process.exitCode = uten.length ? 1 : 0;
