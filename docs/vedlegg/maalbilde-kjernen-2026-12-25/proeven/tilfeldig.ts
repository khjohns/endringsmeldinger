/**
 * Tilfeldige forløp: de to utfallsfunksjonene mot hverandre, og fire egenskaper ved utfallet.
 *   node tilfeldig.ts <antall> <frø>
 */
import { deepStrictEqual } from 'node:assert';
import { F, P, Sak } from './sak.ts';
import { Avvist, motsier, sendBrevet } from './sending.ts';
import { type SendtBrev, utfallet } from './siste-ord.ts';
import { utfalletFraTilstanden } from './tilstand.ts';
import { type Brev, dagene, type Dokument, type Innsigelse, type Linje, type Registrert, type Utfall, type Utsagn, type Varsel, varselet } from './typer.ts';

const antall = Number(process.argv[2] ?? 20000);
let froe = Number(process.argv[3] ?? 1);
const tall = () => {
  froe = (froe + 0x6d2b79f5) | 0;
  let t = Math.imul(froe ^ (froe >>> 15), 1 | froe);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const en = <T>(xs: readonly T[]): T => xs[Math.floor(tall() * xs.length)];
const kanskje = (p: number) => tall() < p;

const POSTER = [P('A'), P('B'), F('O')];
const V322: Varsel = { id: 'V32', hjemmel: '32.2', gjelder: 'pålegget' };
const VARSLER: Record<string, Varsel[]> = {
  A: [{ id: 'V12', hjemmel: '34.1.2', gjelder: 'forholdet' }, { id: 'W12', hjemmel: '34.1.2', gjelder: 'forholdet' }],
  B: [{ id: 'V12', hjemmel: '34.1.2', gjelder: 'forholdet' }, { id: 'V13', hjemmel: '34.1.3', gjelder: 'rigg' }],
  O: [{ id: 'V33', hjemmel: '33.4', gjelder: 'forholdet' }],
};

function utsagnet(part: 'TE' | 'BH', dok: readonly Dokument[]): Utsagn {
  const post = en(POSTER);
  const [forholdene, kravene, svarene] = (['paaberoper', 'krever', 'svarer'] as const).map((art) =>
    dok.filter((d) => d.utsagn.some((u) => u.art === art && (art === 'paaberoper' || ('post' in u && typeof u.post === 'object' && u.post.id === post.id))))
  );
  const forholdssvar = dok.filter((d) => d.utsagn.some((u) => u.art === 'svarer_forholdet'));
  const v = en([...VARSLER[post.id], V322]);
  const krav = kravene.length ? en(kravene.slice(-2)).id : 'mangler';
  const i: Innsigelse = post.slag === 'frist' && kanskje(0.5) ? en(['ikke hindret', varselet(dagene(krav))] as const) : varselet(v);
  const f = kanskje(0.6) ? ('alle' as const) : [post.id];
  if (part === 'TE')
    switch (en(['krever', 'krever', 'krever', 'godtar', 'godtar', 'godtar', 'trekker', 'trekker_alt', 'innsigelsen', 'paaberoper', 'bygger', 'avslaget', 'trekker_p'])) {
      case 'krever':
        return { art: 'krever', post, beloep: en([10, 20, 30]), varsler: [en(VARSLER[post.id])] };
      case 'godtar':
        return { art: 'godtar', post, svar: svarene.length ? en(svarene.slice(-3)).id : 'mangler', hvis: en([[[]], [[i]], [[], [i]]]) };
      case 'trekker':
        return { art: 'trekker', post };
      case 'trekker_alt':
        return { art: 'trekker_alt', slag: post.slag };
      case 'innsigelsen': {
        const reg = dok.filter((d) => d.kanal === 'registrert' && d.part === 'BH' && d.utsagn.some((u) => u.art === 'om_innsigelsen' && u.innsigelse === i));
        return { art: 'godtar_innsigelsen', innsigelse: i, for: f, ...(reg.length && kanskje(0.5) ? { i: en(reg).id } : {}) };
      }
      case 'paaberoper':
        return { art: 'paaberoper', varsler: [V322] };
      case 'bygger':
        return { art: 'bygger_paa', ting: post.id, varsler: [en(VARSLER[post.id])] };
      case 'avslaget':
        return { art: 'godtar_avslaget', svar: forholdssvar.length ? en(forholdssvar.slice(-2)).id : 'mangler' };
      default:
        return kanskje(0.4) ? { art: 'trekker_paaberopelsen' } : { art: 'krever', post, beloep: 20, varsler: [] };
    }
  switch (en(['svarer', 'svarer', 'svarer', 'svarer', 'om', 'om', 'forholdet', 'trekket'])) {
    case 'svarer': {
      const linjer: Linje[] = [{ hvis: [], beloep: en([10, 20, 30]) }];
      if (kanskje(0.4)) linjer.push({ hvis: [i], beloep: en([0, 5, null]) });
      return { art: 'svarer', post, krav, linjer };
    }
    case 'om':
      return { art: 'om_innsigelsen', innsigelse: i, for: f, staar: kanskje(0.6) };
    case 'forholdet':
      return { art: 'svarer_forholdet', paa: forholdene.length ? en(forholdene.slice(-2)).id : 'mangler', svar: en(['godkjent', 'godkjent', 'avslaatt', 'frafalt']), ...(kanskje(0.2) ? { for: post.slag } : {}) };
    default: {
      const trekk = dok.filter((d) => d.kanal === 'registrert' && d.utsagn.some((u) => u.art.startsWith('trekker')));
      return { art: 'godtar_trekket', dokument: trekk.length ? en(trekk).id : 'mangler', post };
    }
  }
}

const rens = (u: Utfall) => ({
  ...u,
  poster: Object.entries(u.poster)
    .filter(([, p]) => p.krav || p.trukket)
    .map(([id, p]) => [id, { ...p, varsler: [...p.varsler].sort(), linjer: p.linjer.map((l) => JSON.stringify([l.beloep, [...l.hvis].sort(), [...l.hvisIkke].sort(), l.godtatt])).sort() }])
    .sort(([a], [b]) => String(a).localeCompare(String(b))),
});
const lik = (a: unknown, b: unknown) => {
  try {
    deepStrictEqual(a, b);
    return true;
  } catch {
    return false;
  }
};

const feil: Record<string, number> = { 'ulike utfallsfunksjoner': 0, 'et registrert dokument endret utfallet': 0, 'rekkefølgen i brevet betød noe': 0, 'et standpunkt endret en annen post': 0 };
const vis = new Set<string>();
const meld = (hva: string, dok: readonly Dokument[], sendte: readonly SendtBrev[]) => {
  feil[hva] += 1;
  if (vis.has(hva)) return;
  vis.add(hva);
  console.log(`\nDET FØRSTE: ${hva}`);
  for (const d of dok) console.log(`  ${d.kanal} ${d.part} ${d.dag} ${d.id}: ${JSON.stringify(d.utsagn).replace(/"/g, '')}`);
  const [a, b] = [rens(utfallet(sendte)), rens(utfalletFraTilstanden(sendte, dok))].map((x) =>
    [...Object.entries(x).filter(([k]) => k !== 'poster'), ...x.poster].map((y) => JSON.stringify(y).replace(/"/g, ''))
  );
  for (const [i, x] of a.entries()) if (x !== b[i]) console.log(`  siste ord ${x}\n  tilstand  ${b[i]}`);
};
const LIKE_EMNER = (u: Utsagn) => ('post' in u && typeof u.post === 'object' ? [u.post.id] : null);

let [brevene, avvist, tattOpp] = [0, 0, 0];
for (let n = 0; n < antall; n++) {
  let dok: Dokument[] = [];
  let sendte: SendtBrev[] = [];
  const start = new Sak();
  const p = start.te('1.1', { art: 'paaberoper', varsler: [V322] });
  if (kanskje(0.8)) start.bh('1.1', { art: 'svarer_forholdet', paa: p, svar: 'godkjent' });
  [dok, sendte] = [start.journal, start.sendte];
  let dag = 1;
  for (let s = 0; s < 9; s++) {
    dag += en([0, 1, 1]);
    const part = en(['TE', 'BH'] as const);
    const felles = { id: `d${s}`, part, utsagn: Array.from({ length: en([1, 1, 2, 3]) }, () => utsagnet(part, dok)) };
    if (kanskje(0.3)) {
      if (felles.utsagn.some((x) => felles.utsagn.some((y) => y !== x && motsier(x, y)))) continue;
      const r: Registrert = { ...felles, kanal: 'registrert', dag: `02-${String(Math.max(1, dag - en([0, 0, 1, 3]))).padStart(2, '0')}`, lagtTilAv: part, brevFoer: sendte.length };
      const foer = rens(utfalletFraTilstanden(sendte, dok));
      dok = [...dok, r];
      if (!lik(foer, rens(utfalletFraTilstanden(sendte, dok)))) meld('et registrert dokument endret utfallet', dok, sendte);
      continue;
    }
    const b: Brev = { ...felles, kanal: 'brev', dag: `02-${String(dag).padStart(2, '0')}` };
    let nytt: SendtBrev;
    try {
      nytt = sendBrevet(b, sendte, dok);
    } catch (e) {
      if (!(e instanceof Avvist)) throw e;
      avvist += 1;
      continue;
    }
    const foer = utfallet(sendte);
    const omvendt = sendBrevet({ ...b, utsagn: [...b.utsagn].reverse() }, sendte, dok);
    const alt = [...sendte, omvendt];
    [dok, sendte] = [[...dok, b], [...sendte, nytt]];
    brevene += 1;
    tattOpp += nytt.tarOpp.length;
    const etter = utfallet(sendte);
    if (!lik(rens(etter), rens(utfalletFraTilstanden(sendte, dok)))) meld('ulike utfallsfunksjoner', dok, sendte);
    if (!lik(rens(etter), rens(utfallet(alt))) || !lik(rens(utfalletFraTilstanden(alt, dok)), rens(utfalletFraTilstanden(sendte, dok)))) meld('rekkefølgen i brevet betød noe', dok, sendte);
    const emner = b.utsagn.map(LIKE_EMNER);
    if (emner.every((e) => e !== null)) {
      const nevnt = new Set(emner.flat());
      for (const [id, x] of Object.entries(foer.poster))
        if (!nevnt.has(id) && !lik(x, etter.poster[id])) meld('et standpunkt endret en annen post', dok, sendte);
    }
  }
}
console.log(`${antall} forløp, ${brevene} brev sendt, ${avvist} avvist, ${tattOpp} dokumenter tatt opp`);
for (const [k, v] of Object.entries(feil)) console.log(`${k}: ${v}`);
