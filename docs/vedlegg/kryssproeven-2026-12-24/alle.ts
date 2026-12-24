/**
 * Del 1: alle forløpene opp til en lengde, også dem målingen aldri lager: et svar på en eldre versjon, det samme avslaget to ganger,
 * godtakelse av et eldre svar, og trekk etter en godtakelse. Hvert brev har sin egen dag.
 *   KILDER=<mappa> node alle.ts <lengde> <vederlag|frist> [-v]
 */
import { type Brev, felt, forloepene, grunnen, maalingen, modellen, ulike } from './oversett.ts';
const [lengde, spor] = [Number(process.argv[2] ?? 4), (process.argv[3] ?? 'vederlag') as 'vederlag' | 'frist'];
const grupper = new Map<string, { n: number; eks?: string; kortest: number }>();
const grunner: Record<string, number> = {};
let n = 0, enige = 0, aapne = 0, aapneLike = 0;
const vis = (b: Brev[]) => b.map((x) => `${x.navn}${x.gjelder ? `→${x.gjelder}` : ''}${x.tall ? `(${x.tall})` : ''}${x.varselet ? `[${x.varselet}]` : ''}`).join('  ');
for (const b of forloepene(lengde, spor)) {
  n++;
  const m = maalingen(b), s = modellen(b), u = ulike(m, s);
  if (m.aapent.length) { aapne++; if (!u.length) aapneLike++; } else if (!u.length) enige++;
  if (!u.length) continue;
  if (!m.aapent.length) grunner[grunnen(b)] = (grunner[grunnen(b)] ?? 0) + 1;
  const k = `${m.aapent.length ? `åpen (${m.aapent.join('; ')})` : 'svarer'}: ${u.join(', ')}`, g = grupper.get(k) ?? { n: 0, kortest: 99 };
  g.n++;
  if (b.length < g.kortest) { g.kortest = b.length; g.eks = `${vis(b)}\n      ${u.map((y) => `${y}: målingen ${JSON.stringify(felt(m, y))}, modellen ${JSON.stringify(felt(s, y))}`).join('\n      ')}`; }
  grupper.set(k, g);
}
console.log({ lengde, spor, forløp: n, enige, uenige: n - aapne - enige, åpne: aapne, 'åpne med samme svar': aapneLike });
console.log(grunner);
if (process.argv.includes('-v')) for (const [k, g] of [...grupper].sort((a, b) => b[1].n - a[1].n)) console.log(`${g.n}  ${k}\n      ${g.eks}`);
