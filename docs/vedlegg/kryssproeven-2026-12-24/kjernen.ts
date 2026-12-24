/**
 * Del 2: det kjernen gir, mot modellen. Leser resultatene fra `rekkefoelgenproeve.test.ts` og teller hvert forløp i hver rekkefølge.
 *   KILDER=<mappa> node kjernen.ts <mappa med utgave-SETT-sett-del.json> <brevsettene som nr=fil ...> [-v] [-u]
 * Avvist: et brev i forløpet ble ikke tatt imot. Feil sak: bortfall, beløp, enighet, innsigelse eller forholdet er noe annet enn modellen.
 */
import { globSync, readFileSync } from 'node:fs';
import { type Brev, felt, modellen, regelA, regelABareKravet, ulike } from './oversett.ts';
const [mappa, ...rest] = process.argv.slice(2);
const filer = Object.fromEntries(rest.filter((x) => x.includes('=')).map((x) => x.split('=')));
const forloep: Record<string, Map<string, any>> = {};
for (const [nr, fil] of Object.entries(filer)) forloep[nr] = new Map(JSON.parse(readFileSync(fil as string, 'utf8')).map((f: any) => [f.id, f]));
const vis = (b: Brev[], r: string[]) => r.map((n) => b.find((x) => x.navn === n)!).map((x) => `${x.navn}${x.gjelder ? `→${x.gjelder}` : ''}${x.tall ? `(${x.tall})` : ''}${x.varselet ? `[${x.varselet}]` : ''}${x.utenfor ? '' : ' (løsningen)'}`).join(' | ');
const sum: Record<string, any> = {}, grupper: Record<string, Map<string, { n: Set<string>; eks: string }>> = {};
const cache = new Map<string, any>(), visning = new Map<string, string>();
/** Hvorfor kjernen avviker: den følger en regel modellen vil endre, eller ingen av reglene gir svaret. */
const REGLENE = [
  ['OV-U146 punkt 1', { regel: regelA }], ['OV-U146 punkt 1', { regel: regelABareKravet }], ['KA-U88 punkt 7', { heleSvaret: true }],
  ['OV-U146 punkt 1 og KA-U88 punkt 7', { regel: regelA, heleSvaret: true }], ['OV-U146 punkt 1 og KA-U88 punkt 7', { regel: regelABareKravet, heleSvaret: true }],
] as const;
/** Forløpene der rekkefølgen gir ulike saker, uten at noe er avvist, og hvor mange av dem som gjelder godtakelsen av avslaget og et svar etterpå. */
const ulikt: Record<string, { n: number; svartEtter: number; eks: string[] }> = {};
for (const fil of globSync(`${mappa}/*.json`).sort()) {
  const [utgave, sett, nr] = fil.split('/').at(-1)!.replace('.json', '').split('-');
  if (!forloep[nr!]) continue;
  const slag = nr!.startsWith('k') ? `korte ${nr}` : sett!;
  const x = (sum[`${slag} ${utgave}`] ??= { forløp: 0, 'umulig i riktig rekkefølge': 0, avvist: 0, 'feil sak': 0, 'feil sak uten avvisning': 0, 'feil visning': 0, 'feil i riktig rekkefølge': 0, 'OV-U146 punkt 1': 0, 'KA-U88 punkt 7': 0, 'OV-U146 punkt 1 og KA-U88 punkt 7': 0, 'ingen av reglene': 0, 'ingen av reglene, avvist': 0, bortfall: 0, beløp: 0, enighet: 0, innsigelse: 0, forholdet: 0 });
  for (const ut of JSON.parse(readFileSync(fil, 'utf8')).ut) {
    const f = forloep[nr!]!.get(ut.id), nokkel = `${nr}-${ut.id}`;
    const m = cache.get(nokkel) ?? modellen(f.brev);
    cache.set(nokkel, m);
    x.forløp++;
    // Et brev fra løsningen som ikke kan sendes, ville ikke blitt sendt.
    if ('avvist' in ut.rekker[0] && !ut.rekker[0].utenfor) { x['umulig i riktig rekkefølge']++; continue; }
    const har = new Set<string>(), sakene = new Map<string, string[]>();
    ut.rekker.forEach((r: any, i: number) => {
      if ('avvist' in r && !r.utenfor) return;
      if ('avvist' in r) har.add('avvist');
      if (!r.lest) { har.add('feil sak'); return; }
      const krav = new Set(f.brev.filter((b: Brev) => b.art === 'krav').map((b: Brev) => b.navn));
      const lest = { ...r.lest, bortfalt: r.lest.bortfalt.filter((n: string) => krav.has(n)) };
      // Visningen: om svaret er subsidiært, som er det når byggherren avslo forholdet den dagen (GR-U1). Innsigelser bruker samme ord i kjernen.
      if (!f.brev.some((b: Brev) => b.varselet === 'for sent'))
        for (const [n, x] of Object.entries(r.lest.subsidiaert)) {
          const dag = f.brev.find((b: Brev) => b.navn === n).dag, noekkel = `${nokkel} ${dag}`;
          const da = visning.get(noekkel) ?? modellen(f.brev.filter((b: Brev) => b.dag <= dag)).forhold.svar;
          visning.set(noekkel, da ?? 'ingen');
          if (da && da !== 'ingen' && !da.startsWith('ikke avklart') && (da === 'avslått') !== x) har.add('feil visning');
        }
      // Eldre versjoner av et krav som er trukket, føres ikke i modellen, så bortfallet sammenlignes for kravet som er det siste i sporet.
      if (!('avvist' in r)) sakene.set(JSON.stringify([lest.vederlag, lest.frist, lest.innsigelse, lest.forhold.svar, lest.forhold.avslagetGodtatt]), f.rekker[i]);
      const u = ulike(lest, m).filter((y) => y !== 'bortfalt');
      if (!u.length) return;
      // Kjernen har ikke et eget ord for en godtatt innsigelse.
      const etter = (v: object) => { const y = modellen(f.brev, v); return y.innsigelse === 'godtatt' ? { ...y, innsigelse: 'åpen' as const } : y; };
      const regelen = REGLENE.find(([, v]) => !ulike(lest, etter(v)).filter((y) => y !== 'bortfalt').length)?.[0] ?? 'ingen av reglene';
      har.add(regelen);
      har.add('feil sak');
      if (regelen === 'ingen av reglene' && 'avvist' in r) har.add('ingen av reglene, avvist');
      if (!('avvist' in r)) har.add('feil sak uten avvisning');
      if (i === 0) har.add('feil i riktig rekkefølge');
      const art = new Set(u.map((y) => (y === 'innsigelse' ? 'innsigelse' : y.endsWith('.enige') ? 'enighet' : y.startsWith('forhold') ? 'forholdet' : y.endsWith('.krav') ? 'bortfall' : 'beløp')));
      for (const a of art) har.add(a);
      const k = `[${regelen}] ${'avvist' in r ? `avvist (${r.avvist.replace(/\{.*/, '')})` : 'godtatt'}: ${u.map((y) => `${y} ${kort(felt(lest, y))} ≠ ${kort(felt(m, y))}`).join(', ')}`;
      const g = ((grupper[`${slag} ${utgave}`] ??= new Map()).get(k)) ?? { n: new Set<string>(), eks: `${nokkel}: ${vis(f.brev, f.rekker[i])}\n        ${u.map((y) => `${y}: kjernen ${JSON.stringify(felt(lest, y))}, modellen ${JSON.stringify(felt(m, y))}`).join('; ')}` };
      g.n.add(nokkel);
      grupper[`${slag} ${utgave}`]!.set(k, g);
    });
    for (const h of har) x[h]++;
    if (sakene.size > 1) {
      const y = (ulikt[`${slag} ${utgave}`] ??= { n: 0, svartEtter: 0, eks: [] });
      const g = f.brev.filter((b: Brev) => b.art === 'aksept' && b.spor === 'forhold');
      const etter = g.some((a: Brev) => f.brev.some((b: Brev) => b.art === 'svar' && b.dag > a.dag));
      y.n++; if (etter) y.svartEtter++;
      if (y.eks.length < 400) y.eks.push(`${etter ? 'svart etter' : 'ANNET'} ${nokkel}\n${[...sakene].map(([s, r]) => `        ${vis(f.brev, r)}\n          ${s}`).join('\n')}`);
    }
  }
}
function kort(v: unknown) { return v === null ? 'ingen' : typeof v === 'string' ? (/krav|^K/.test(v) ? 'et krav' : /påberop|start|^P/.test(v) ? 'en påberopelse' : v) : typeof v === 'number' ? 'et tall' : String(v); }
for (const [k, x] of Object.entries(sum)) console.log(k, JSON.stringify(x));
console.log('\nUlike saker etter rekkefølgen, uten at noe er avvist:');
for (const [k, x] of Object.entries(ulikt)) console.log(k, x.n, 'der byggherren svarte etter godtakelsen:', x.svartEtter);
if (process.argv.includes('-u')) for (const [k, x] of Object.entries(ulikt)) console.log(`\n=== ${k}\n${x.eks.join('\n')}`);
if (process.argv.includes('-v')) for (const [k, g] of Object.entries(grupper)) {
  console.log(`\n=== ${k}`);
  for (const [n, x] of [...g].sort((a, b) => b[1].n.size - a[1].n.size)) console.log(`${x.n.size}  ${n}\n        ${x.eks}`);
}
