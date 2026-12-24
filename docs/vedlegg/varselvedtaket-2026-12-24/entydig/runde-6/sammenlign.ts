// Sammenligner to lesninger på alle sakene: fasiten, moteksemplene, forløpene for hele saken og settene for varslene (#3462).
//   node sammenlign.ts <a> <b> [lengde]    GRUPPER=<antall> og VIS=1 viser flere grupper og brevene.
import { FASIT } from '../fasit.ts';
import { forloep } from '../egenskaper.ts';
import { SETT, forloepene } from '../forloep.ts';
import { somUtsagn } from '../modellen.ts';
import { SAKER } from '../moteksempler.ts';
import { type Leser, U, type Utsagn } from './format.ts';

const [, , fa, fb, lengde = '3'] = process.argv;
const hent = async (f: string) => (await import(new URL(f, `file://${process.cwd()}/`).href)) as Leser;
const a = await hent(fa), b = await hent(fb);
type Setning = Utsagn & { utenfor?: true; anslag?: number };
/** Bare det formatet for leserne har. Dagene i hver versjon av fristkravet er alltid et varsel etter 33.6.1. */
const rent = (s: Setning[]): Utsagn[] => s.filter((u) => !u.utenfor).map((u) => (u.hva === 'krever' && u.spor === 'frist' ? { ...u, poster: u.poster.map((p) => ({ ...p, varsler: [...new Set([...p.varsler, `33.6.1:${u.versjon}`])] })) } : u.hva === 'gir endringsordre' ? { hva: u.hva, fra: u.fra, dag: u.dag, brev: u.brev } : u));
function* saker(): Generator<[string, string, Utsagn[]]> {
  for (const r of FASIT) if (!r.brev.some((u) => u.utenfor || u.hva === 'varsler')) yield ['fasiten', `rad ${r.nr} ${r.navn}`, rent(r.brev as Setning[])];
  for (const r of SAKER) yield ['moteksemplene', r.navn, rent(r.brev.flatMap(({ dag, fra, s }, i) => s.map((x) => ({ ...x, dag, fra, brev: `b${i}` }))) as Setning[])];
  for (const { navn, s } of forloep(3, true)) yield ['hele saken', navn, rent(s as Setning[])];
  // Settene for varslene har ikke noe svar på forholdet. Byggherren godkjenner det i annethvert forløp, så både det som er avklart og «enige hvis» blir prøvd.
  let n = 0;
  for (const sett of SETT) for (const { navn, f } of forloepene(sett, +lengde)) {
    const s = rent(somUtsagn(f) as Setning[]);
    yield [sett.navn, navn, n++ % 2 ? s : [...s, { hva: 'svarer', om: { forholdet: 'X0' }, svar: 'ja', fra: 'BH', dag: 0, brev: 'ja0' }]];
  }
}
/** Alle feltene som er ulike, med stien uten navnene på kravposter og varsler. */
const ord = (x: unknown): string => (x && typeof x === 'object' && !Array.isArray(x) ? `{${Object.entries(x).sort(([p], [q]) => (p < q ? -1 : 1)).map(([k, v]) => `${k}:${ord(v)}`)}}` : JSON.stringify(x) ?? 'mangler');
function ulike(x: unknown, y: unknown, sti = ''): [string, string, string][] {
  const er = (v: unknown) => v && typeof v === 'object' && !Array.isArray(v);
  if (er(x) && er(y)) return [...new Set([...Object.keys(x as object), ...Object.keys(y as object)])].flatMap((k) => ulike((x as Record<string, unknown>)[k], (y as Record<string, unknown>)[k], /poster$|innsigelser$/.test(sti) ? `${sti}.*` : `${sti}.${k}`));
  return ord(x) === ord(y) ? [] : [[sti, ord(x), ord(y)]];
}
const sett = new Map<string, { n: number; u: number; ulikt: number }>(), grupper = new Map<string, { n: number; eks: string; s: Utsagn[] }>();
for (const [navn, eks, s] of saker()) {
  const t = sett.get(navn) ?? { n: 0, u: 0, ulikt: 0 }; sett.set(navn, t); t.n++;
  let x: unknown, y: unknown;
  try { x = a.les(structuredClone(s)); } catch (e) { x = `KRASJ ${(e as Error).message}`; }
  try { y = b.les(structuredClone(s)); } catch (e) { y = `KRASJ ${(e as Error).message}`; }
  const d = ulike(x, y);
  if (!d.length) continue;
  const bareU = d.every(([, p, q]) => p.includes(U) || q.includes(U));
  if (bareU) t.u++; else t.ulikt++;
  for (const [sti, p, q] of new Map(d.map((z) => [z.join(), z])).values()) {
    const kort = (z: string) => (z.length > 60 ? `${z.slice(0, 57)}…` : z), k = `${sti} | ${kort(p)} | ${kort(q)}`, g = grupper.get(k);
    if (!g) grupper.set(k, { n: 1, eks: `${navn}: ${eks}`, s }); else { g.n++; if (s.length < g.s.length) { g.eks = `${navn}: ${eks}`; g.s = s; } }
  }
}
for (const [n, t] of sett) console.log(`${n}: ${t.n} saker, ${t.u} der minst én sier at teksten ikke gir svaret, ${t.ulikt} med ulikt svar`);
const alle = [...sett.values()].reduce((x, y) => ({ n: x.n + y.n, u: x.u + y.u, ulikt: x.ulikt + y.ulikt }));
console.log(`Til sammen: ${alle.n}, ${alle.u} og ${alle.ulikt}\n`);
for (const [k, g] of [...grupper].sort((x, y) => y[1].n - x[1].n).slice(0, +(process.env.GRUPPER ?? 40))) {
  console.log(`${g.n} | ${k} | ${g.eks}`);
  if (process.env.VIS) console.log(`      ${g.s.map((u) => `${u.dag} ${u.fra} ${u.hva} ${JSON.stringify(Object.fromEntries(Object.entries(u).filter(([z]) => !['dag', 'fra', 'hva'].includes(z))))}`).join('\n      ')}`);
}
