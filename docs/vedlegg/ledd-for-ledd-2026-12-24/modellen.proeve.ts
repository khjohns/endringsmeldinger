/**
 * Forløpene i `forloep.ts` kjørt i modellen i utkast 10 (#3462).
 *   MODELL=<mappa entydig> DOMENET=<mappa modellen-mot-domenet-2026-12-24> node modellen.proeve.ts [ut.jsonl]
 * MODELL er `docs/vedlegg/varselvedtaket-2026-12-24/entydig` på `claude/varselvedtaket-3462`, og
 * DOMENET ligger på `claude/modellen-mot-domenet-3462`.
 */
import { writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { forloepene, type Verdi } from './forloep.ts';

type D = Record<string, any>;
const fil = (mappe: string, navn: string) => import(pathToFileURL(resolve(mappe, navn)).href) as Promise<D>;
const { TE, BH, dag, les, utsagnene, paaberoper, paaberoperEndring, post, krever, trekker, omForholdet, omVarselet, omBeloepet, godtar } = await fil(process.env.DOMENET!, 'modellen.ts');
const modellen = await fil(process.env.MODELL!, 'saken.ts');

/** Leddene modellen ikke har plass til, med det som mangler. */
const IKKE_PLASS: Record<string, string> = {
  E06: 'force majeure: modellen har ingen forholdstyper, og godtar et krav om penger på samme måte',
  E14: 'forespørselen etter 33.6.2 er ikke et utsagn i modellen',
  E19: 'totalentreprenøren kan ikke si at byggherrens svar kom for sent',
  F1x4: 'hindringen (33.1)', F2x4: 'hindringen (33.1)', F3x4: 'hindringen (33.1)', F4x5: 'hindringen (33.1)', F4x6: 'hindringen (33.1)',
  X04: 'ny sak som måles mot en post i endringsordren', X05: 'forsering', X06: 'rigg og drift av dagene',
};
const S = '34.1.2:F1', P = '34.1.3:K1', M = '33.4:F1', FO = '33.6.2:T1', D1 = '33.6.1:T1', E = '32.2:F1', J = '34.3.3:K1', R = '34.4:K1';
const T = (d: string, ...x: D[]) => TE(d, ...x), B = (d: string, ...x: D[]) => BH(d, ...x);
const JA = () => omForholdet('ja'), NEI = () => omForholdet('nei');
const sent = (v: string) => omVarselet(v, 'nei'), iTide = (v: string) => omVarselet(v, 'ja');
/** Totalentreprenøren godtar svaret: hvert spørsmål byggherren svarte på i det kravet. */
const godtarVarsel = (...v: string[]) => v.map((varsel) => godtar({ varsel }));
const godtarPost = (versjon: string, p: string, ...forutsetter: string[]) => godtar({ versjon, post: p, forutsetter });
/** Et svar om regnemåten gjelder uansett hvilke varsler som kom for sent, og godtakelsen av det også. */
const godtarMaaten = (versjon: string, p: string) => godtar({ versjon, post: p });
const V1 = (sum: Verdi, ...v: string[]) => krever('vederlag', 'K1', post('A', sum, ...v));
const T1 = (d: number, ...v: string[]) => krever('frist', 'T1', post('F', d, ...v));
const v = (sum: Verdi, ...f: string[]) => omBeloepet('K1', 'A', sum, ...f), f = (d: number, ...x: string[]) => omBeloepet('T1', 'F', d, ...x);
const G = '2027-04-20';
type Brev = D[];
const valg = (foer: Brev, ...videre: Brev[]): Brev[] => [foer, ...videre.map((x) => [...foer, ...x])];

const spurt = [T('2027-02-01', paaberoper()), T('2027-05-01', T1(20, M, FO, D1))];
const paal = (...k: D[]) => T('2027-04-01', paaberoperEndring(), ...k), svikt = (...k: D[]) => T('2027-04-01', paaberoper(), ...k);
const B4 = (...x: D[]) => B('2027-04-10', ...x), B5 = (...x: D[]) => B('2027-05-10', ...x);
const K2 = '2027-05-20';

const MODELL: Record<string, Brev[]> = {
  E01: Array(2).fill([T('2027-02-10', paaberoperEndring(), V1(500000), T1(10, M, D1)), B('2027-02-20', JA(), v(500000), f(10))]),
  E02: valg([paal(V1(500000)), B4(NEI(), sent(E), v(300000))], [B(G, iTide(E), NEI())], [B(G, iTide(E), NEI()), B('2027-05-01', JA())]),
  E04: Array(2).fill([svikt(V1(500000, S), T1(10, M, D1)), B4(JA(), sent(S), v(500000), f(10))]),
  E05: [[T('2027-02-05', paaberoper(), V1(100000, S)), B('2027-02-10', JA(), v(60000))]],
  E07: valg([T('2027-02-10', paaberoperEndring(), V1(80000)), B('2027-02-15', NEI(), v(80000))], [B('2027-02-20', omForholdet('frafaller'))]),
  E09: [[T('2027-02-10', paaberoperEndring(), V1('regningsarbeid', R)), B('2027-02-20', JA(), sent(R), v('regningsarbeid'))]],
  E10: [[T('2027-02-10', paaberoperEndring(), V1('enhetspriser')), B('2027-02-20', JA(), v('enhetspriser'))]],
  E11: [[T('2027-05-01', paaberoperEndring(), V1('justerte enhetspriser', J)), B5(JA(), sent(J), v('justerte enhetspriser'))]],
  E12: valg([T('2027-05-01', paaberoperEndring(), krever('vederlag', 'K1', post('arbeidet', 400000), post('produktivitet', 200000, P))), B5(JA(), sent(P), omBeloepet('K1', 'arbeidet', 400000), omBeloepet('K1', 'produktivitet', 50000, P), omBeloepet('K1', 'produktivitet', 200000))], [B('2027-05-15', sent(S))]),
  E13: [[...spurt, B5(JA(), sent(D1), f(5, D1), f(20))]],
  E15: valg([T('2027-02-10', paaberoperEndring(), krever('vederlag', 'K1', post('A', 100000), post('B', 200000), post('C', 'enhetspriser'))), B('2027-02-20', JA(), omBeloepet('K1', 'A', 100000), omBeloepet('K1', 'B', 150000), omBeloepet('K1', 'C', 'enhetspriser'))], [T('2027-03-01', godtarPost('K1', 'A'), godtarPost('K1', 'B'), godtarMaaten('K1', 'C'))]),
  E16: valg([T('2027-02-03', paaberoper(), krever('frist', 'T1', post('ferdig', 10, M), post('delfrist', 5, M))), B('2027-02-20', JA(), omBeloepet('T1', 'ferdig', 10), omBeloepet('T1', 'delfrist', 0))], [T('2027-03-01', godtarPost('T1', 'ferdig'), godtarPost('T1', 'delfrist'))]),
  E17: [0, 0, 1].map((x) => [T('2027-02-10', paaberoperEndring(), V1(250000), T1(10, M)), B('2027-02-20', v(250000), f(10)), ...(x ? [B('2027-03-01', NEI())] : [])]),
  E18: Array(3).fill([T('2027-02-03', paaberoperEndring(), V1('justerte enhetspriser', J), T1(10, M))]),
  V1x2: valg([svikt(V1(500000, S)), B4(NEI(), sent(S), v(300000))], [B(G, JA())], [T(G, ...godtarVarsel(S), godtarPost('K1', 'A'))]),
  V1x3: valg([paal(krever('vederlag', 'K1', post('A', 200000, P))), B4(NEI(), sent(P), v(50000, P), v(200000))], [B(G, JA())], [T(G, ...godtarVarsel(P), godtarPost('K1', 'A', P), godtarPost('K1', 'A'))]),
  V1x4: valg([paal(V1('enhetspriser')), B4(NEI(), v('regningsarbeid'))], [B(G, JA())], [T(G, godtarMaaten('K1', 'A'))]),
  V1x5: valg([paal(V1(500000)), B4(NEI(), v(300000))], [B(G, JA())], [T(G, godtarPost('K1', 'A'))], [T(G, godtar({ forholdet: 'F1' }))]),
  V2x3: valg([svikt(krever('vederlag', 'K1', post('arbeidet', 400000, S), post('produktivitet', 200000, S, P))), B4(JA(), sent(S), sent(P), omBeloepet('K1', 'arbeidet', 300000), omBeloepet('K1', 'produktivitet', 50000, P), omBeloepet('K1', 'produktivitet', 200000))], [B(G, iTide(S))], [T(G, ...godtarVarsel(S, P), godtarPost('K1', 'arbeidet'), godtarPost('K1', 'produktivitet', P))]),
  V2x4: valg([svikt(V1('enhetspriser', S)), B4(JA(), sent(S), v('regningsarbeid'))], [B(G, iTide(S))], [T(G, ...godtarVarsel(S), godtarMaaten('K1', 'A'))]),
  V2x5: valg([svikt(V1(500000, S)), B4(JA(), sent(S), v(300000))], [B(G, iTide(S))], [T(G, ...godtarVarsel(S), godtarPost('K1', 'A'))]),
  V3x4: valg([paal(V1('enhetspriser', P)), B4(JA(), sent(P), v('regningsarbeid'))], [B(G, iTide(P))], [T(G, ...godtarVarsel(P), godtarMaaten('K1', 'A'))]),
  V3x5: valg([paal(V1(200000, P)), B4(JA(), sent(P), v(50000, P), v(120000))], [B(G, iTide(P))], [T(G, ...godtarVarsel(P), godtarPost('K1', 'A', P))]),
  V4x5: valg([paal(V1(500000)), B4(JA(), v('enhetspriser'))], [B(G, v(300000))], [T(G, godtarMaaten('K1', 'A'))]),
  F1x2: valg([svikt(T1(20, M, D1)), B4(NEI(), sent(M), f(10))], [B(G, JA())], [T(G, ...godtarVarsel(M), godtarPost('T1', 'F'))]),
  F1x3: valg([...spurt, B5(NEI(), sent(FO), f(10))], [B(K2, JA())], [T(K2, ...godtarVarsel(FO), godtarPost('T1', 'F'))]),
  F1x5: valg([svikt(T1(20, M, D1)), B4(NEI(), sent(D1), f(5, D1), f(20))], [B(G, JA())], [T(G, ...godtarVarsel(D1), godtarPost('T1', 'F', D1))]),
  F1x6: valg([svikt(T1(20, M, D1)), B4(NEI(), f(10))], [B(G, JA())], [T(G, godtarPost('T1', 'F'))], [T(G, godtar({ forholdet: 'F1' }))]),
  F2x3: valg([...spurt, B5(JA(), sent(M), sent(FO), f(10))], [B(K2, iTide(M))], [T(K2, ...godtarVarsel(M, FO), godtarPost('T1', 'F'))]),
  F2x5: valg([svikt(T1(20, M, D1)), B4(JA(), sent(M), sent(D1), f(5, D1), f(20))], [B(G, iTide(M))], [T(G, ...godtarVarsel(M, D1), godtarPost('T1', 'F', D1))]),
  F2x6: valg([svikt(T1(20, M, D1)), B4(JA(), sent(M), f(10))], [B(G, iTide(M))], [T(G, ...godtarVarsel(M), godtarPost('T1', 'F'))]),
  F3x5: valg([...spurt, B5(JA(), sent(FO), sent(D1), f(5, D1), f(20))], [B(K2, iTide(FO))], [T(K2, ...godtarVarsel(FO, D1), godtarPost('T1', 'F', D1))]),
  F3x6: valg([...spurt, B5(JA(), sent(FO), f(10))], [B(K2, iTide(FO))], [T(K2, ...godtarVarsel(FO), godtarPost('T1', 'F'))]),
  F5x6: valg([svikt(T1(20, M, D1)), B4(JA(), sent(D1), f(5, D1), f(10))], [B(G, iTide(D1))], [T(G, ...godtarVarsel(D1), godtarPost('T1', 'F', D1))]),
  N01: [[T('2027-02-03', paaberoperEndring(), V1(300000)), B('2027-02-10', JA(), v(300000)), T('2027-03-01', krever('vederlag', 'K2', post('A', 450000)))]],
  N02: [[T('2027-02-03', paaberoperEndring(), V1(500000)), B('2027-02-10', JA(), v(300000)), T('2027-02-20', godtarPost('K1', 'A')), B('2027-03-01', v(200000))]],
  N03: [[T('2027-02-03', paaberoper(), T1(10, M)), B('2027-02-10', JA(), f(10)), B('2027-03-01', sent(M), f(10))]],
  N04: valg([svikt(T1(20, M)), B4(JA(), sent(M), f(10)), T('2027-05-01', krever('frist', 'T2', post('F', 30, M))), B5(omBeloepet('T2', 'F', 15))], [B(K2, iTide(M))]),
  N05: [[T('2027-04-01', paaberoper(), { hva: 'varsler', varsel: M }), B('2027-04-05', sent(M)), T('2027-05-01', T1(20, M)), B5(JA(), f(20))]],
  N06: [[T('2027-02-03', paaberoperEndring(), V1(500000)), B('2027-02-20', JA(), v(300000)), { ...B('2027-02-10', v(100000)), utenfor: true }]],
  N07: [[T('2027-02-03', paaberoperEndring()), T('2027-02-20', V1(500000)), B('2027-02-25', JA(), v(500000)), { ...T('2027-02-10', krever('vederlag', 'K0', post('A', 400000))), utenfor: true }]],
  N08: [[svikt(T1(20, M)), B(G, JA(), f(10)), { ...B('2027-04-05', sent(M), f(0)), utenfor: true }]],
  N09: Array(2).fill([T('2027-02-03', paaberoperEndring(), V1(500000), T1(10, M)), B('2027-02-10', JA(), v(300000), f(10)), T('2027-02-20', trekker('K1'))]),
  N10: Array(2).fill([T('2027-02-10', paaberoperEndring(), krever('vederlag', 'K1', post('A', 100000), post('B', 200000)), krever('frist', 'T1', post('ferdig', 10, M), post('delfrist', 5, M))), T('2027-02-20', krever('vederlag', 'K2', post('A', 100000)), krever('frist', 'T2', post('ferdig', 10, M))), B('2027-03-01', JA(), omBeloepet('K2', 'A', 100000), omBeloepet('T2', 'ferdig', 10))]),
  N11: [0, 0, 1].map((x) => [T('2027-02-03', paaberoperEndring(), V1(500000), T1(10, M)), B('2027-02-10', NEI(), v(500000), f(10)), T('2027-02-20', godtar({ forholdet: 'F1' })), ...(x ? [T('2027-03-01', paaberoperEndring('F2'))] : [])]),
  N12: [0, 1].map((x) => [T('2027-02-03', paaberoper(), V1(250000, S)), B('2027-02-10', JA(), v(250000)), ...(x ? [B('2027-03-01', NEI())] : [])]),
  N13: Array(2).fill([T('2027-02-03', paaberoper(), V1(250000, S)), B('2027-02-10', JA(), v(0)), T('2027-02-20', godtarPost('K1', 'A'))]),
  X01: [0, 1, 2].map((x) => [T('2027-02-03', paaberoper(), T1(10, M)), B('2027-02-10', JA(), f(10)), ...(x ? [B('2027-03-01', { hva: 'gir endringsordre', frist: 10 })] : []), ...(x > 1 ? [T('2027-03-05', krever('frist', 'T2', post('F', 15, M))), B('2027-03-05', f(12))] : [])]),
  T01: valg([paal(V1(500000)), B4(JA(), sent(E), v(500000))], [B(G, iTide(E))]),
  T02: Array(2).fill([paal(V1(500000), T1(10, M)), B4(v(300000), f(5))]),
  X02: [[T('2027-02-03', paaberoper(), T1(10, M)), B('2027-02-10', NEI(), f(10))]],
};

const REKKEFOELGE = ['33.4', '33.6.2', '33.6.1', '34.1.2', '34.1.3', '34.3.3', '34.4'];
export interface Lest { naa: Verdi | null; hvis: Verdi[]; ledd: string[]; vises: string[]; raa: unknown }
const lest = (brev: Brev, spor: 'vederlag' | 'frist'): Lest => {
  const u = utsagnene(brev), sak = les(...brev), k = sak[spor];
  const kravet = modellen.kravet(modellen.stryk(modellen.gyldige(u)), spor);
  const raa = { forholdet: sak.forholdet, girRett: sak.girRett, ...(k && typeof k === 'object' ? { svar: k.svar, avklart: k.avklart, enige: k.enige, sum: k.sum, utenBeloep: k.utenBeloep, ...('iFristen' in k ? { iFristen: k.iFristen } : {}) } : { krav: k }) };
  if (!kravet || typeof kravet === 'string') return { naa: 0, hvis: [], ledd: [], vises: [], raa };
  const s = modellen.stryk(modellen.gyldige(u));
  const poster = kravet.poster.map((p: D) => [p.id, modellen.posten(s, kravet.versjon, p), p.krevd] as const);
  const ledd = new Set<string>(poster.flatMap(([, y]: D[]) => Object.keys(y.innsigelser).map((x) => x.split(':')[0])));
  if (sak.forholdet === 'avslått') ledd.add('forholdet');
  if (sak.girRett !== 'ja' && u.some((x: D) => x.hva === 'svarer' && x.om.varsel === E && x.svar === 'nei') && s.filter((x: D) => x.hva === 'svarer' && x.om.varsel === E).at(-1)?.svar === 'nei') ledd.add('32.2');
  const flat = (g: (y: D) => Verdi | null) => { const r = Object.fromEntries(poster.map(([id, y]: any) => [id, g(y)])); return (poster.length === 1 ? Object.values(r)[0] : r) as Verdi; };
  const oppgitt = flat((y) => (y.oppgitt.length === 1 ? y.oppgitt[0] : y.oppgitt.length ? 'UAVKLART' : null));
  /**
   * Modellen svarer bare for tilfellet som gjelder nå. Det subsidiære er lagret med `forutsetter`, og leses her ved å spørre
   * modellen på nytt uten innsigelsene, en etter en ovenfra. Er innsigelsene godtatt, er det ikke noe subsidiært igjen.
   */
  const lag: Verdi[] = [];
  let uten = s as D[];
  for (const punkt of REKKEFOELGE.filter((x) => ledd.has(x))) {
    if (poster.every(([, y]: D[]) => Object.values(y.innsigelser as D).every((q: any) => q.status === 'godtatt'))) break;
    uten = uten.filter((x) => !(x.hva === 'svarer' && 'varsel' in x.om && x.om.varsel.startsWith(`${punkt}:`)));
    const svarene = kravet.poster.map((q: D) => [q.id, modellen.posten(uten, kravet.versjon, q).oppgitt]);
    const o = Object.fromEntries(svarene.map(([id, w]: any) => [id, w.length === 1 ? w[0] : null]));
    lag.push(poster.length === 1 ? (Object.values(o)[0] as Verdi) : (o as Verdi));
  }
  const vises: string[] = [];
  const svart = poster.some(([, y]: D[]) => y.oppgitt.length);
  if (!svart) vises.push('venter på svar');
  const avklart = poster.every(([, y]: D[]) => y.avklart !== null);
  const likt = poster.every(([, y, krevd]: D[]) => y.oppgitt[0] === krevd && !Object.keys(y.innsigelser).length);
  if (avklart) vises.push(likt ? 'sammenfall' : 'godtatt');
  else if (svart) vises.push(ledd.size ? 'subsidiært' : 'godkjent');
  if (avklart && sak.girRett !== 'ja') vises.push('under forutsetning');
  const null0 = sak.forholdet === 'avslått' || ['nei', 'tapt'].includes(sak.girRett);
  return { naa: null0 ? 0 : sak.girRett === 'ja' ? oppgitt : null, hvis: [...(sak.girRett === 'ja' ? [] : [oppgitt]), ...lag].filter((x) => x !== null && !(sak.girRett !== 'ja' && x === 0)), ledd: [...ledd], vises, raa: { ...raa, poster: poster.map(([id, y]: D[]) => ({ id, avklart: y.avklart, tapt: y.tapt, hvisITide: y.enigeHvisITide, oppgitt: y.oppgitt })) } };
};

const ut: string[] = [];
for (const x of forloepene) for (const [i, sjekk] of x.sjekk.entries()) {
  let fikk: unknown;
  if (IKKE_PLASS[x.id]) fikk = `IKKE PLASS: ${IKKE_PLASS[x.id]}`;
  else if (!MODELL[x.id]?.[i]) fikk = 'IKKE LAGT INN';
  else try { const b = MODELL[x.id][i]; fikk = sjekk.spor === 'saken' || sjekk.spor === 'forholdet' ? { sak: les(...b) } : lest(b, sjekk.spor); } catch (e) { fikk = `FEIL ${(e as Error).message}`; }
  ut.push(JSON.stringify({ id: x.id, ...sjekk, fikk }));
}
if (process.argv[2]) writeFileSync(process.argv[2], `${ut.join('\n')}\n`);
else console.log(ut.join('\n'));
