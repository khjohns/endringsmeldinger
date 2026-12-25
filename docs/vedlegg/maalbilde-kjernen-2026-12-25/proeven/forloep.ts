/**
 * Forløpene i fasit.md for utkast 14, kjørt i begge utfallsfunksjonene. Forventningene er skrevet av
 * fasiten og ikke av prøven. ID-ene er fasitens. `UTENFOR` er spørsmålene en utfallsfunksjon ikke
 * svarer på, med grunnen.
 */

import { F, kr, P, Sak } from './sak.ts';
import { ubesvarteVarsler } from './siste-ord.ts';
import { dagene, type Gjelder, type Hjemmel, type Innsigelse, type Linje, type Post, type Utsagn, type Varsel, varselet } from './typer.ts';

type Svar = [id: string, faktisk: unknown, fasit: unknown];
const V = (id: string, hjemmel: Hjemmel, gjelder: string | null = id): Varsel => ({ id, hjemmel, gjelder });
const krever = (post: Post, beloep: number | null, ...varsler: Varsel[]): Utsagn => ({ art: 'krever', post, beloep, varsler });
const svarer = (post: Post, krav: string, ...linjer: Linje[]): Utsagn => ({ art: 'svarer', post, krav, linjer });
const godtar = (post: Post, svar: string, ...hvis: Innsigelse[][]): Utsagn => ({ art: 'godtar', post, svar, ...(hvis.length ? { hvis } : {}) });
const om = (i: Innsigelse, staar: boolean, f: Gjelder = 'alle'): Utsagn => ({ art: 'om_innsigelsen', innsigelse: i, for: f, staar });
const forSent = (v: Varsel | string, f: Gjelder = 'alle') => om(varselet(v), true, f);
const iTide = (v: Varsel | string, f: Gjelder = 'alle') => om(varselet(v), false, f);
const godtarInnsigelsen = (i: Innsigelse, f: Gjelder = 'alle', iDok?: string): Utsagn => ({ art: 'godtar_innsigelsen', innsigelse: i, for: f, ...(iDok ? { i: iDok } : {}) });
const hvis = (beloep: number | null, ...i: Innsigelse[]) => ({ hvis: i, beloep });
const forholdet = (paa: string, svar: 'godkjent' | 'avslaatt' | 'frafalt', f?: 'vederlag' | 'frist'): Utsagn => ({ art: 'svarer_forholdet', paa, svar, ...(f ? { for: f } : {}) });
const P1 = P('P1');
const P2 = P('P2');
const O = F('overtakelsen');
const D = F('delfristen');
const v = V('V', '34.1.2');
const iV = varselet(v);

export const FORLOEP: Record<string, () => Svar[]> = {
  F1: () => {
    const s = new Sak();
    const te1 = s.teReg('3.10', { art: 'paaberoper' }, krever(P1, 500));
    const bh1 = s.bhReg('12.10', forholdet(te1, 'godkjent'), svarer(P1, te1, ...kr(400)));
    s.teReg('14.10', godtar(P1, bh1));
    const a = [s.les('P1'), s.utfall.sum];
    const merker = s.merker;
    const te = s.te('1.11', { art: 'paaberoper' }, krever(P1, 400));
    s.bh('3.11', forholdet(te, 'godkjent'), svarer(P1, te, ...kr(400)));
    return [
      ['F1 a', a, ['ikke krevd', 0]],
      ['F1 b', merker, 'forholdet, post:P1, forholdet, post:P1, post:P1'],
      ['F1 c', [s.les('P1'), s.utfall.sum, s.merker], ['400: 400; sammenfall; i summen', 400, '']],
    ];
  },
  F2: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    s.bhReg('12.10', svarer(P1, k, ...kr(400)));
    const a = [s.les('P1'), s.merker];
    s.bh('20.10', svarer(P1, k, ...kr(400)));
    return [
      ['F2 a', a, ['500: ubesvart', 'post:P1']],
      ['F2 d', [s.les('P1'), s.merker], ['500: 400', '']],
    ];
  },
  F3: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500, v));
    s.bh('12.10', svarer(P1, k, ...kr(400)));
    const b = s.kopi();
    s.bhReg('5.10', svarer(P1, k, ...kr(300)));
    b.bhReg('5.10', svarer(P1, k, ...kr(300)), forSent(v));
    return [
      ['F3 a', s.merker, ''],
      ['F3 b', b.merker, 'innsigelse:varsel:V'],
    ];
  },
  F4: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500, v));
    s.bh('12.10', svarer(P1, k, ...kr(500)));
    s.bhReg('6.10', forSent(v));
    const [b, c, d] = [s.kopi(), s.kopi(), s.kopi()];
    b.bh('20.10', svarer(P1, k, ...kr(500)));
    c.bh('20.10', forSent(v), svarer(P1, k, hvis(500)));
    d.bh('20.10', iTide(v));
    return [
      ['F4 a', [s.les('P1'), s.merker], ['500: 500; sammenfall; i summen', 'innsigelse:varsel:V']],
      ['F4 b', b.merker, 'innsigelse:varsel:V'],
      ['F4 c', [c.les('P1'), c.utfall.sum, c.merker], ['500: 500 (−V) | 0 (+V)', 0, '']],
      ['F4 d', [d.les('P1'), d.merker], ['500: 500; sammenfall; i summen', '']],
    ];
  },
  F5: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    s.bh('12.10', svarer(P1, k, ...kr(500)));
    const d = s.kopi();
    const t = s.teReg('1.11', { art: 'trekker', post: P1 });
    const [c1, c2] = [s.kopi(), s.kopi()];
    c1.te('3.11', { art: 'trekker', post: P1 });
    c2.bh('3.11', { art: 'godtar_trekket', dokument: t, post: P1 });
    d.registrer('TE', '1.11', [{ art: 'trekker', post: P1 }], { lagtTilAv: 'BH' });
    return [
      ['F5 a', [s.les('P1'), s.merker], ['500: 500; sammenfall; i summen', 'post:P1']],
      ['F5 c', [c1.les('P1'), c2.les('P1'), c1.merker, c2.merker], ['trukket', 'trukket', '', '']],
      ['F5 d', [d.les('P1'), d.merker], ['500: 500; sammenfall; i summen', '']],
    ];
  },
  F6: () => {
    const s = new Sak();
    const p = s.te('1.10', { art: 'paaberoper' }, krever(P1, 100));
    s.bh('4.10', forholdet(p, 'godkjent'));
    s.bh('12.10', svarer(P1, p, ...kr(100)));
    s.bhReg('8.10', forholdet(p, 'avslaatt'));
    const a = [s.les('P1'), s.merker];
    s.bh('20.10', forholdet(p, 'avslaatt'));
    return [
      ['F6 a', a, ['100: 100; sammenfall; i summen', 'forholdet']],
      ['F6 b', [s.les('P1'), s.utfall.sum], ['100: 100; sammenfall; hvis forholdet gir rett', 0]],
    ];
  },
  F7: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    s.te('10.10', krever(P1, 600));
    s.bhReg('12.10', svarer(P1, k, ...kr(500)));
    const a = [s.les('P1'), s.merker];
    s.bh('14.10', svarer(P1, k, ...kr(500)));
    return [
      ['F7 a', a, ['600: ubesvart', 'post:P1']],
      ['F7 b', s.les('P1'), '600: ubesvart'],
    ];
  },
  F8: () => {
    const s = Sak.godkjent();
    const k = s.te('1.3', krever(P1, 100));
    s.bh('6.3', svarer(P1, k, ...kr(80)));
    const r = s.teReg('8.3', krever(P1, 120));
    const a = [s.les('P1'), s.merker];
    s.bh('12.3', svarer(P1, r, ...kr(90)));
    return [
      ['F8 a', a, ['100: 80', 'post:P1']],
      ['F8 b', [s.les('P1'), s.merker], ['120: 90', '']],
    ];
  },
  F9: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    const r = s.bhReg('12.10', svarer(P1, k, ...kr(400)));
    const b = s.kopi();
    s.te('14.10', godtar(P1, r));
    b.te('14.10');
    return [
      ['F9 a', [s.les('P1'), s.merker], ['500: 400 godtatt; sammenfall; i summen', '']],
      ['F9 b', [b.les('P1'), b.merker], ['500: ubesvart', 'post:P1']],
    ];
  },
  F10: () => {
    const s = Sak.godkjent();
    const k = s.teReg('3.10', krever(P1, 100));
    const a = s.kopi();
    a.registrer('BH', '3.10', [svarer(P1, k, ...kr(80))], { lagtTilAv: 'TE' });
    s.bhReg('3.10', svarer(P1, k, ...kr(80)));
    return [
      ['F10 a', a.merker, 'post:P1'],
      ['F10 b', [s.les('P1'), s.merker], ['ikke krevd', 'post:P1, post:P1']],
    ];
  },
  F11: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    s.bh('12.10', svarer(P1, k, ...kr(400)));
    s.bhReg('12.10', svarer(P1, k, ...kr(350)));
    const a = [s.les('P1'), s.merker];
    s.bh('12.10', svarer(P1, k, ...kr(350)));
    return [
      ['F11 a', a, ['500: 400', 'post:P1']],
      ['F11 b', [s.les('P1'), s.merker], ['500: 350', '']],
    ];
  },
  F12: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    s.bh('8.10', svarer(P1, k, ...kr(100)));
    const r = s.bhReg('12.10', svarer(P1, k, ...kr(300)));
    const foer = s.merker;
    s.rett(r, '5.10');
    return [['F12', [foer, s.les('P1'), s.merker], ['post:P1', '500: 100', '']]];
  },
  F14: () => {
    const s = Sak.godkjent();
    const V4 = V('V4', '34.4');
    const P3 = P('P3');
    const k = s.te('3.10', krever(P1, 500), { ...krever(P2, null, V4), form: 'regningsarbeid' } as Utsagn, krever(P3, 40));
    s.bh('5.10', { ...svarer(P1, k, ...kr(null)), form: 'enhetspriser' } as Utsagn, { ...svarer(P2, k, ...kr(null)), form: 'regningsarbeid' } as Utsagn, forSent(V4));
    return [
      ['F14 a', s.les('P1'), '500: uten beløp'],
      ['F14 b', s.les('P2'), 'form: uten beløp; enige om formen'],
      ['F14 c', s.les('P3'), '40: ubesvart'],
      ['F14 d', s.utfall.sum, 0],
    ];
  },
  F15: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 80), krever(P2, 40));
    s.bh('5.10', svarer(P1, k, ...kr(80)), svarer(P2, k, ...kr(40)));
    s.te('8.10', krever(P1, 80), krever(P2, 50));
    return [
      ['F15 a', s.les('P1'), '80: ubesvart'],
      ['F15 b', s.utfall.sum, 0],
    ];
  },
  F16: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    const b = s.bh('5.10', svarer(P1, k, ...kr(400)));
    s.te('7.10', godtar(P1, b));
    s.bh('9.10', svarer(P1, k, ...kr(400)));
    return [['F16', s.les('P1'), '500: 400']];
  },
  F17: () => {
    const s = Sak.godkjent();
    const k = s.te('3.3', krever(P1, 1200));
    const b = s.bh('20.3', svarer(P1, k, ...kr(400)));
    const k2 = s.te('25.3', krever(P1, 1900));
    s.te('2.4', godtar(P1, b));
    const a = s.les('P1');
    s.bh('5.4', svarer(P1, k2, ...kr(1900)));
    return [
      ['F17 a og b', a, '1200: 400 godtatt; sammenfall; i summen; nyere krav'],
      ['F17 c', [s.les('P1'), s.utfall.sum], ['1900: 1900; sammenfall; i summen', 1900]],
    ];
  },
  F18: () => {
    const s = new Sak();
    const p = s.te('1.3', { art: 'paaberoper' }, krever(P1, 300));
    const b = s.bh('3.3', forholdet(p, 'avslaatt'), svarer(P1, p, ...kr(250)));
    const a = s.kopi();
    a.te('5.3', godtar(P1, b));
    s.te('5.3', { art: 'godtar_avslaget', svar: b }, { art: 'trekker', post: P1 });
    const c = s.kopi();
    c.teReg('4.3', krever(P1, 40));
    const d = s.kopi();
    d.bh('9.3', forholdet(p, 'godkjent'), svarer(P1, p, ...kr(250)));
    return [
      ['F18 a', [a.les('P1'), a.utfall.sum], ['300: 250 godtatt; sammenfall; hvis forholdet gir rett', 0]],
      ['F18 b', [s.les('P1'), s.utfall.avsluttet], ['trukket', true]],
      ['F18 c', [c.merker, c.utfall.avsluttet], ['', true]],
      ['F18 d', [d.les('P1'), d.utfall.avsluttet], ['trukket', false]],
    ];
  },
  F19: () => {
    const s = new Sak();
    const v322 = V('V32', '32.2');
    s.te('1.3', { art: 'paaberoper', varsler: [v322] }, krever(P1, 100), krever(O, 10));
    s.te('1.4', { art: 'trekker_paaberopelsen' });
    const a = [s.les('P1'), s.les('overtakelsen'), s.utfall.avsluttet];
    s.te('10.4', { art: 'paaberoper', varsler: [v322] });
    return [
      ['F19 a', a, ['trukket', 'trukket', true]],
      ['F19 b og c', [s.les('P1'), s.utfall.avsluttet], ['trukket', false]],
    ];
  },
  F20: () => {
    const s = Sak.godkjent();
    const k = s.te('1.3', krever(P1, 100), krever(P2, 50));
    s.bh('3.3', svarer(P1, k, ...kr(100)), svarer(P2, k, ...kr(50)));
    const [a, b, c] = [s.kopi(), s.kopi(), s.kopi()];
    a.te('5.3', krever(P1, 120));
    b.te('5.3', krever(P1, 120), { art: 'trekker', post: P2 });
    c.te('5.3', { art: 'trekker_alt', slag: 'vederlag' });
    c.bh('7.3', svarer(P1, k, ...kr(80)));
    return [
      ['F20 a', a.les('P2'), '50: 50; sammenfall; i summen'],
      ['F20 b', [b.les('P2'), b.kan('TE', '9.3', krever(P2, 50))], ['trukket', 'ja']],
      ['F20 c', [c.les('P1'), c.les('P2'), c.utfall.sum], ['trukket', 'trukket', 0]],
    ];
  },
  F21: () => {
    const s = new Sak();
    const p = s.te('1.3', { art: 'paaberoper' });
    s.bh('3.3', forholdet(p, 'frafalt'));
    s.te('5.3', { art: 'paaberoper' });
    return [['F21', s.utfall.forholdet.vederlag, 'frafalt']];
  },
  F22: () => {
    const s = Sak.godkjent();
    const k = s.te('1.3', krever(O, 6), krever(D, 5));
    s.bh('3.3', svarer(O, k, ...kr(6)), svarer(D, k, ...kr(5)));
    const a = [s.les('overtakelsen'), s.les('delfristen'), s.utfall.fristene];
    s.bh('9.3', { art: 'endringsordre', dager: [{ post: O, dager: 6 }, { post: D, dager: 5 }] });
    return [
      ['F22 a', a, ['6: 6; sammenfall', '5: 5; sammenfall', {}]],
      ['F22 b', s.utfall.fristene, { overtakelsen: 6, delfristen: 5 }],
    ];
  },
  F23: () => {
    const s = Sak.godkjent();
    s.te('1.3', krever(P1, 100));
    s.teReg('5.3', krever(P1, 120));
    const foer = s.merker;
    s.bh('9.3', { art: 'endringsordre', dager: [] });
    const a = s.merker;
    s.teReg('7.3', krever(P1, 150));
    return [['F23 a og b', [foer, a, s.merker, s.utfall.sum], ['post:P1', '', '', 0]]];
  },
  F24: () => {
    const [stein, vinter] = [V('stein', '34.3.3'), V('vinter', '34.3.3')];
    const s = Sak.godkjent();
    const k = s.te('20.11', krever(P1, 60, stein), krever(P2, 40, vinter));
    s.bh('22.11', forSent(stein), svarer(P1, k, hvis(20, varselet(stein)), hvis(60)), svarer(P2, k, ...kr(40)));
    const a = [s.les('P1'), s.les('P2'), s.utfall.sum];
    const k2 = s.te('25.11', krever(P('P3'), 30, stein));
    s.bh('27.11', svarer(P('P3'), k2, hvis(30), hvis(10, varselet(stein))));
    return [
      ['F24 a–c', a, ['60: 20 (+stein) | 60 (−stein)', '40: 40; sammenfall; i summen', 40]],
      ['F24 d', s.les('P3'), '30: 30 (−stein) | 10 (+stein)'],
    ];
  },
  F25: () => {
    const [rigg, prod] = [V('rigg', '34.1.3'), V('prod', '34.1.3')];
    const s = Sak.godkjent();
    const k = s.te('5.3', krever(P1, 60, rigg), krever(P2, 40, prod));
    s.bh('7.3', forSent(rigg), svarer(P1, k, hvis(10, varselet(rigg)), hvis(60)), svarer(P2, k, ...kr(40)));
    return [['F25 a og b', [s.les('P1'), s.les('P2'), s.utfall.sum], ['60: 10 (+rigg) | 60 (−rigg)', '40: 40; sammenfall; i summen', 40]]];
  },
  F26: () => {
    const f = V('V33', '33.4');
    const s = Sak.godkjent();
    const k = s.te('1.3', krever(O, 14, f), krever(D, 5, f));
    const d = varselet(dagene(k));
    s.bh('3.3', forSent(f, [O.id]), om(d, true, [O.id]), svarer(O, k, hvis(0, varselet(f)), hvis(6, d), hvis(14)), svarer(D, k, ...kr(5)));
    const a = [s.les(O.id), s.les(D.id)];
    s.bh('5.3', iTide(f));
    const b = s.les(O.id);
    const svaret = s.sendte.find((x) => x.dag === '03-03')!.id;
    s.te('7.3', godtarInnsigelsen(d, [O.id]), godtar(O, svaret, [d]));
    return [
      ['F26 a', a, ['14: 0 (+V33, −dagene) | 6 (+dagene, −V33) | 14 (−V33, −dagene)', '5: 5; sammenfall']],
      ['F26 b', b, '14: 6 (+dagene) | 14 (−dagene)'],
      ['F26 c', [s.les(O.id), s.les(D.id)], ['14: 6 godtatt; sammenfall', '5: 5; sammenfall']],
    ];
  },
  F27: () => {
    const [k0, eldre] = [V('kravet', '34.3.3', 'stein'), V('e-posten', '34.3.3', 'stein')];
    const s = Sak.godkjent();
    const k = s.te('26.10', krever(P1, 60, k0));
    s.bh('2.11', forSent(k0), svarer(P1, k, hvis(20, varselet(k0)), hvis(60)));
    const e = s.kan('TE', '10.11', { art: 'bygger_paa', ting: 'P1', varsler: [{ ...eldre, gjelder: null }] });
    s.teReg('9.10', { art: 'varsler', varsel: eldre });
    const a = [s.les('P1'), s.merker];
    s.te('10.11', { art: 'bygger_paa', ting: 'P1', varsler: [eldre] });
    const c = s.les('P1');
    s.bh('12.11', iTide(eldre), svarer(P1, k, ...kr(60)));
    const uendret = '60: 20 (+kravet) | 60 (−kravet)';
    return [
      ['F27 a', a, [uendret, '']],
      ['F27 c', c, uendret],
      ['F27 d', s.les('P1'), '60: 60; sammenfall; i summen'],
      ['F27 e', e, 'nei: varselet sier ikke hva det gjelder'],
    ];
  },
  F28: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 100, v), krever(P2, 40, v));
    s.bh('10.10', forSent(v, ['P1']), svarer(P1, k, hvis(100)), svarer(P2, k, ...kr(40)));
    const a = [s.les('P1'), s.les('P2'), s.utfall.sum];
    const [b, c] = [s.kopi(), s.kopi()];
    const P3 = P('P3');
    const k2 = b.te('12.10', krever(P3, 30, v));
    const alene = c.kan('BH', '20.10', forSent(v, ['P2']));
    c.bh('20.10', forSent(v, ['P2']), svarer(P2, k, hvis(40)));
    return [
      ['F28 a', a, ['100: 100 (−V) | 0 (+V)', '40: 40; sammenfall; i summen', 40]],
      ['F28 b', [b.les('P3'), b.kan('BH', '14.10', svarer(P3, k2, ...kr(30))), b.kan('BH', '14.10', iTide(v, ['P3']), svarer(P3, k2, ...kr(30)))], ['30: ubesvart', 'nei: byggherren må si om innsigelsen gjelder kravposten', 'ja']],
      ['F28 c', [c.les('P1'), c.les('P2'), alene], ['100: 100 (−V) | 0 (+V)', '40: 40 (−V) | 0 (+V)', 'nei: en ny innsigelse mot en besvart kravpost står i et nytt svar']],
    ];
  },
  F29: () => {
    const start = (x: Varsel, ...linjer: Linje[]) => {
      const s = Sak.godkjent();
      const k = s.te('3.10', krever(P1, 100, x));
      const b = s.bh('5.10', forSent(x), svarer(P1, k, hvis(100), ...linjer));
      return { s, k, b };
    };
    const a = start(v).s;
    a.te('7.10', godtarInnsigelsen(iV));
    const u = V('U', '34.1.3');
    const b = start(u).s;
    b.te('7.10', godtarInnsigelsen(varselet(u)));
    const c = start(u, hvis(30, varselet(u)));
    c.s.te('7.10', godtarInnsigelsen(varselet(u)), godtar(P1, c.b, [varselet(u)]));
    const cc = [c.s.les('P1'), c.s.utfall.sum];
    const [d, e] = [c.s.kopi(), c.s.kopi()];
    d.te('9.10', krever(P('P3'), 50, u));
    e.bh('9.10', forSent(u));
    return [
      ['F29 a', a.les('P1'), '100: 0 godtatt; sammenfall; i summen'],
      ['F29 b', b.les('P1'), '100: uten beløp'],
      ['F29 c', cc, ['100: 30 godtatt; sammenfall; i summen', 30]],
      ['F29 d', d.les('P3'), '50: ubesvart'],
      ['F29 e', [e.les('P1'), e.utfall.sum], ['100: 100 (−U) | 30 (+U) godtatt', 0]],
    ];
  },
  F30: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 100, v));
    const b = s.bh('5.10', forSent(v), svarer(P1, k, hvis(100)));
    s.te('7.10', godtar(P1, b));
    return [['F30', [s.les('P1'), s.utfall.sum], ['100: 100 (−V) godtatt | 0 (+V)', 0]]];
  },
  F31: () => {
    const v322 = V('V32', '32.2');
    const s = new Sak();
    const p = s.te('1.3', { art: 'paaberoper', varsler: [v322] }, krever(P1, 100), krever(O, 10));
    s.bh('3.3', forholdet(p, 'godkjent'), forSent(v322), svarer(P1, p, ...kr(100)), svarer(O, p, ...kr(10)));
    const [b, c] = [s.kopi(), s.kopi()];
    b.te('5.3', godtarInnsigelsen(varselet(v322)));
    c.bh('5.3', iTide(v322));
    return [
      ['F31 a', s.utfall.sum, 0],
      ['F31 b', [b.les('P1'), b.les(O.id), b.utfall.avsluttet], ['100: 0 godtatt; sammenfall; i summen', '10: 0 godtatt; sammenfall', false]],
      ['F31 c', [c.les('P1'), c.les(O.id), c.utfall.sum], ['100: 100; sammenfall; i summen', '10: 10; sammenfall', 100]],
    ];
  },
  F32: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 100, v));
    const [a, b] = [s.kopi(), s.kopi()];
    a.bh('5.10', forSent(v));
    b.bh('5.10', svarer(P1, k, ...kr(100)));
    return [
      ['F32 a', a.les('P1'), '100: ubesvart'],
      ['F32 b', [b.kan('BH', '7.10', forSent(v)), b.kan('BH', '7.10', forSent(v), svarer(P1, k, hvis(100)))], ['nei: en ny innsigelse mot en besvart kravpost står i et nytt svar', 'ja']],
      ['F32 c', ubesvarteVarsler(b.sendte, 'P1'), ['V']],
    ];
  },
  F34: () => {
    const s = Sak.godkjent();
    const k = s.te('1.3', krever(O, 10));
    const d = varselet(dagene(k));
    s.bh('3.3', om(d, true), svarer(O, k, hvis(6, d), hvis(10)));
    s.te('5.3', krever(O, 10));
    return [['F34', s.les(O.id), '10: ubesvart']];
  },
  F35: () => {
    const f = V('V336', '33.6.2');
    const s = Sak.godkjent();
    const k = s.te('1.3', { ...krever(O, 10, f), svarerPaaForespoerselen: true } as Utsagn);
    const b = s.kan('BH', '3.3', om(varselet(dagene(k)), true), svarer(O, k, hvis(10)));
    s.bh('3.3', forSent(f), svarer(O, k, hvis(10)));
    const k2 = s.te('5.3', krever(O, 14, f));
    s.bh('7.3', svarer(O, k2, ...kr(14)));
    return [
      ['F35 a', s.les(O.id), '14: 14 (−V336) | 0 (+V336)'],
      ['F35 b', b, 'nei: dagene svarte på forespørselen'],
    ];
  },
  F38: () => {
    const s = Sak.godkjent();
    s.te('1.3', krever(P1, 100));
    s.te('8.3', { art: 'trekker_alt', slag: 'vederlag' });
    const c = s.kopi();
    const r = s.teReg('10.3', krever(P1, 40));
    const a = s.merker;
    s.bh('12.3', svarer(P1, r, ...kr(30)));
    c.teReg('8.3', krever(P1, 40));
    return [
      ['F38 a', a, 'post:P1'],
      ['F38 b', [s.les('P1'), s.merker], ['40: 30', '']],
      ['F38 c', c.merker, 'post:P1'],
    ];
  },
  F39: () => {
    const s = new Sak();
    const p = s.te('1.3', { art: 'paaberoper' }, krever(P1, 100));
    s.te('3.3', { art: 'trekker_paaberopelsen' });
    s.bh('5.3', forholdet(p, 'godkjent'));
    return [
      ['F39 a', [s.utfall.avsluttet, s.les('P1')], [true, 'trukket']],
      ['F39 b', s.kan('TE', '7.3', krever(P1, 100)), 'nei: forholdet er ikke påberopt'],
    ];
  },
  F40: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 100, v));
    s.bh('5.10', svarer(P1, k, ...kr(100)));
    const r = s.bhReg('6.10', forSent(v));
    s.te('8.10', godtarInnsigelsen(iV, 'alle', r));
    return [['F40', [s.les('P1'), s.utfall.sum, s.merker], ['100: 0 godtatt; sammenfall; i summen', 0, '']]];
  },
  F41: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 100, v), krever(P2, 40, v));
    s.bh('5.10', forSent(v), svarer(P1, k, hvis(100)), svarer(P2, k, hvis(40)));
    s.bh('7.10', iTide(v, ['P1']));
    return [['F41', [s.les('P1'), s.les('P2')], ['100: 100; sammenfall; i summen', '40: 40 (−V) | 0 (+V)']]];
  },
  F42: () => {
    const s = Sak.godkjent();
    const u = V('U', '34.1.3');
    const k = s.te('3.10', krever(P1, 500, u));
    const b = s.bh('5.10', forSent(u), svarer(P1, k, hvis(200, varselet(u)), hvis(400)));
    const e = s.kopi();
    s.te('7.10', godtar(P1, b));
    const a = [s.les('P1'), s.utfall.sum];
    const [bb, c, d] = [s.kopi(), s.kopi(), s.kopi()];
    bb.bh('9.10', iTide(u));
    c.bh('9.10', iTide(u), svarer(P1, k, ...kr(350)));
    d.bh('9.10', svarer(P1, k, ...kr(350)), iTide(u));
    e.bh('9.10', iTide(u));
    return [
      ['F42 a', a, ['500: 200 (+U) | 400 (−U) godtatt', 0]],
      ['F42 b', [bb.les('P1'), bb.utfall.sum], ['500: 400 godtatt; sammenfall; i summen', 400]],
      ['F42 c', [c.les('P1'), c.utfall.sum], ['500: 350', 0]],
      ['F42 d', [d.les('P1'), d.utfall.sum], ['500: 350', 0]],
      ['F42 e', [e.les('P1'), e.utfall.sum], ['500: 400', 0]],
    ];
  },
  F43: () => {
    const [A, B] = [P('A'), P('B')];
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(A, 300, v), krever(B, 200, v));
    s.bh('5.10', svarer(B, k, ...kr(200)));
    s.bh('8.10', forSent(v, ['A']));
    return [['F43', [s.les('A'), s.les('B'), s.utfall.sum], ['300: ubesvart', '200: 200; sammenfall; i summen', 200]]];
  },
  F44: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500, v));
    s.bh('5.10', forSent(v));
    const r = s.bhReg('16.10', svarer(P1, k, ...kr(400)));
    s.te('18.10', godtar(P1, r));
    return [['F44', [s.les('P1'), s.utfall.sum], ['500: 400 (−V) godtatt | 0 (+V)', 0]]];
  },
  F45: () => {
    const u = V('U', '34.1.3');
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 100, u));
    const r = s.bhReg('12.10', forSent(u), svarer(P1, k, hvis(80), hvis(30, varselet(u))));
    s.te('14.10', godtar(P1, r));
    const a = [s.les('P1'), s.utfall.sum, s.merker];
    s.bh('16.10', iTide(u));
    return [
      ['F45 a og b', a, ['100: 80 (−U) godtatt | 30 (+U)', 0, 'innsigelse:varsel:U']],
      ['F45 c', [s.les('P1'), s.utfall.sum, s.merker], ['100: 80 godtatt; sammenfall; i summen', 80, '']],
    ];
  },
  F46: () => {
    const s = Sak.godkjent();
    s.te('3.10', krever(P1, 200, v));
    s.bh('5.10', forSent(v));
    const k = s.te('8.10', krever(P1, 300, v));
    s.bh('10.10', svarer(P1, k, ...kr(250)));
    return [['F46', [s.les('P1'), s.utfall.sum], ['300: 250 (−V) | 0 (+V)', 0]]];
  },
  F47: () => {
    const i: Innsigelse = 'ikke hindret';
    const s = Sak.godkjent();
    const k = s.te('1.3', krever(O, 10));
    const b = s.bh('3.3', svarer(O, k, hvis(0, i), hvis(10)));
    const a = s.les(O.id);
    const [d, e] = [s.kopi(), s.kopi()];
    s.te('5.3', godtar(O, b));
    const bb = s.les(O.id);
    s.bh('7.3', om(i, false));
    d.te('5.3', godtarInnsigelsen(i));
    e.te('5.3', krever(O, 10));
    return [
      ['F47 a', a, '10: 0 (+ikke hindret) | 10 (−ikke hindret)'],
      ['F47 b', bb, '10: 0 (+ikke hindret) | 10 (−ikke hindret) godtatt'],
      ['F47 c', s.les(O.id), '10: 10 godtatt; sammenfall'],
      ['F47 d', d.les(O.id), '10: 0 godtatt; sammenfall'],
      ['F47 e', e.les(O.id), '10: ubesvart'],
    ];
  },
  F48: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 100, v));
    s.bh('5.10', forSent(v), svarer(P1, k, hvis(100)));
    const [b, c] = [s.kopi(), s.kopi()];
    b.bh('5.10', iTide(v));
    c.bhReg('5.10', iTide(v));
    const uendret = '100: 100 (−V) | 0 (+V)';
    return [
      ['F48 a', s.les('P1'), uendret],
      ['F48 b', b.les('P1'), '100: 100; sammenfall; i summen'],
      ['F48 c', [c.les('P1'), c.merker, c.kan('TE', '7.10', godtarInnsigelsen(iV, 'alle', c.journal.at(-1)!.id))], [uendret, 'innsigelse:varsel:V', 'nei: innsigelsen i dokumentet kan ikke tas opp']],
    ];
  },
  F49: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 100, v));
    s.bh('5.10', forSent(v), svarer(P1, k, hvis(100)));
    s.te('7.10', godtarInnsigelsen(iV));
    s.te('9.10', krever(P2, 60, v));
    return [['F49', [s.les('P1'), s.les('P2')], ['100: 0 godtatt; sammenfall; i summen', '60: ubesvart']]];
  },
  F50: () => {
    const [A, B] = [P('A'), P('B')];
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(A, 500), krever(B, 500));
    const r1 = s.bhReg('12.10', svarer(A, k, ...kr(400)), svarer(B, k, ...kr(100)));
    const r2 = s.bhReg('16.10', svarer(A, k, ...kr(100)), svarer(B, k, ...kr(400)));
    const c = s.kopi();
    s.te('18.10', godtar(A, r1), godtar(B, r2));
    c.bh('17.10', svarer(A, k, ...kr(300)));
    return [
      ['F50 a', [s.utfall.sum, s.utfall.poster.A.svar === r1, s.utfall.poster.B.svar === r2], [800, true, true]],
      ['F50 c', c.kan('TE', '18.10', godtar(A, r1)), 'nei: svaret i dokumentet kan ikke tas opp'],
    ];
  },
  F51: () => {
    const s = Sak.godkjent();
    s.te('3.10', krever(P1, 100, v));
    s.bh('5.10', forSent(v));
    const b = s.kopi();
    s.bhReg('7.10', forSent(v));
    b.bh('8.10', iTide(v));
    b.bhReg('7.10', forSent(v));
    return [['F51', [s.merker, b.merker], ['', '']]];
  },
  F52: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    const r = s.registrer('BH', '12.10', [svarer(P1, k, ...kr(null))], { ikkeKlart: true });
    return [['F52', s.kan('TE', '14.10', godtar(P1, r)), 'nei: svaret i dokumentet kan ikke tas opp']];
  },
  F53: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    const b1 = s.bh('5.10', svarer(P1, k, ...kr(400)));
    const b2 = s.bh('9.10', svarer(P1, k, ...kr(250)));
    s.te('12.10', { art: 'trekker', post: P1 });
    const a = s.kan('TE', '14.10', godtar(P1, b1));
    s.te('14.10', godtar(P1, b2));
    return [
      ['F53 a', a, 'nei: det er kommet et nyere svar'],
      ['F53 b', s.les('P1'), '500: 250 godtatt; sammenfall; i summen'],
    ];
  },
  F54: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    const b = s.bh('5.10', svarer(P1, k, ...kr(400)));
    s.teReg('14.10', godtar(P1, b));
    return [['F54 a', [s.les('P1'), s.merker], ['500: 400', 'post:P1']]];
  },
  F56: () => {
    const s = Sak.godkjent();
    const k = s.te('10.10', krever(P1, 600));
    const r = s.bhReg('6.10', svarer(P1, k, ...kr(500)));
    return [['F56', s.kan('TE', '12.10', godtar(P1, r)), 'nei: svaret er datert før kravet']];
  },
  F57: () => {
    const u = V('U', '34.1.3');
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 100, u));
    s.bh('5.10', forSent(u), svarer(P1, k, hvis(40, varselet(u)), hvis(100)));
    const [b, c] = [s.kopi(), s.kopi()];
    b.te('7.10', godtarInnsigelsen(varselet(u)));
    c.bh('7.10', iTide(u));
    return [
      ['F57 a', s.les('P1'), '100: 40 (+U) | 100 (−U)'],
      ['F57 b', b.les('P1'), '100: 40'],
      ['F57 c', c.les('P1'), '100: 100; sammenfall; i summen'],
    ];
  },
  F58: () => {
    const s = new Sak();
    const p = s.te('1.3', { art: 'paaberoper', endringsordre: true }, krever(P1, 80));
    s.bh('3.3', svarer(P1, p, ...kr(80)));
    return [['F58', s.les('P1'), '80: 80; sammenfall; i summen']];
  },
  F59: () => {
    const s = Sak.godkjent();
    s.te('1.3', krever(P1, 100));
    s.te('8.3', { art: 'trekker_alt', slag: 'vederlag' });
    s.teReg('6.3', krever(P('P9'), 70));
    return [['F59', s.merker, '']];
  },
  F60: () => {
    const s = new Sak();
    const p = s.te('1.3', { art: 'paaberoper' }, krever(O, 14), krever(P1, 300));
    const b = s.bh('3.3', forholdet(p, 'godkjent', 'frist'), forholdet(p, 'avslaatt', 'vederlag'), svarer(O, p, ...kr(14)), svarer(P1, p, ...kr(300)));
    s.te('5.3', godtar(P1, b));
    return [
      ['F60 a', s.les(O.id), '14: 14; sammenfall'],
      ['F60 b', [s.les('P1'), s.utfall.sum], ['300: 300 godtatt; sammenfall; hvis forholdet gir rett', 0]],
    ];
  },
  F61: () => {
    const s = new Sak();
    const p = s.te('1.3', { art: 'paaberoper' }, krever(P1, 600));
    const b = s.bh('3.3', forholdet(p, 'avslaatt'), svarer(P1, p, ...kr(600)));
    s.te('5.3', godtar(P1, b));
    const b2 = s.bh('9.3', forholdet(p, 'frafalt'), svarer(P1, p, ...kr(120)));
    const a = [s.les('P1'), s.utfall.sum];
    s.te('11.3', godtar(P1, b2));
    return [
      ['F61 a', a, ['600: 120', 0]],
      ['F61 b', s.utfall.sum, 120],
    ];
  },
  F64: () => {
    const s = new Sak();
    const p = s.te('1.3', { art: 'paaberoper' }, krever(P1, 500));
    s.bh('3.3', svarer(P1, p, ...kr(400)));
    s.bh('9.3', { art: 'endringsordre', dager: [] }, forholdet(p, 'godkjent'), svarer(P1, p, ...kr(400)));
    return [['F64', [s.utfall.forholdet.vederlag, s.utfall.sum], ['godkjent', 0]]];
  },
  F65: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    const b = s.bh('5.10', svarer(P1, k, ...kr(400)));
    s.bh('6.10', svarer(P1, k, ...kr(350)));
    return [['F65', [s.kan('TE', '7.10', godtar(P1, b)), s.les('P1')], ['nei: det er kommet et nyere svar', '500: 350']]];
  },
  F66: () => {
    const s = Sak.godkjent();
    const k = s.te('3.10', krever(P1, 500));
    const r = s.registrer('BH', '12.10', [svarer(P1, k, ...kr(400))], { ikkeKlart: true });
    return [['F66', [s.merker, s.kan('TE', '14.10', godtar(P1, r))], ['', 'nei: svaret i dokumentet kan ikke tas opp']]];
  },
  F67: () => {
    const s = new Sak();
    const p = s.te('1.10', { art: 'paaberoper' });
    const b = s.bh('5.10', forholdet(p, 'avslaatt'));
    s.te('8.10', { art: 'paaberoper' });
    s.te('10.10', { art: 'godtar_avslaget', svar: b });
    return [['F67', [s.utfall.avslagetGodtatt, s.utfall.avsluttet], [true, true]]];
  },
  F71: () => {
    const [ny, eldre] = [V('påberopelsen', '32.2'), V('e-posten', '32.2')];
    const s = new Sak();
    const p = s.te('20.10', { art: 'paaberoper', varsler: [ny] }, krever(P1, 100));
    s.bh('25.10', forholdet(p, 'godkjent'), forSent(ny), svarer(P1, p, hvis(100)));
    s.te('27.10', { art: 'bygger_paa', ting: 'forholdet', varsler: [eldre] });
    const a = s.les('P1');
    s.bh('29.10', iTide(eldre), svarer(P1, p, ...kr(100)));
    return [['F71', [a, s.les('P1')], ['100: 100 (−påberopelsen) | 0 (+påberopelsen)', '100: 100; sammenfall; i summen']]];
  },
  F72: () => [
    ['F72', Sak.godkjent().kan('TE', '3.3', { art: 'trekker_paaberopelsen' }), 'nei: byggherren har godkjent forholdet'],
  ],
  F74: () => {
    const selv = V('kravet', '34.1.3');
    const s = new Sak();
    const p = s.te('20.11', { art: 'paaberoper', endringsordre: true }, krever(P1, 500), krever(P2, 60, selv));
    const a = ubesvarteVarsler(s.sendte, 'P1');
    const c = ubesvarteVarsler(s.sendte, 'P2');
    s.bh('22.11', svarer(P1, p, ...kr(500)));
    return [
      ['F74 a', a, []],
      ['F74 b', s.les('P1'), '500: 500; sammenfall; i summen'],
      ['F74 c', c, ['kravet']],
    ];
  },
  F76: () => {
    const s = Sak.godkjent();
    const i: Innsigelse = 'ikke oppfylt:oppgavene er levert';
    const k = s.te('3.10', krever(P1, 300));
    const b = s.bh('5.10', svarer(P1, k, hvis(200), hvis(0, i)));
    s.te('7.10', godtar(P1, b));
    const a = s.utfall.sum;
    s.bh('9.10', om(i, false));
    return [['F76', [a, s.utfall.sum], [0, 200]]];
  },
};

/** Egne forløp, for reglene feilinnføringene viste at forløpene i fasiten ikke fanger. */
export const EGNE: Record<string, () => Svar[]> = {
  // Punkt 5: et registrert svar med ett beløp, og innsigelsen ved siden av i det samme dokumentet.
  M1: () => {
    const s = Sak.godkjent();
    const u = V('U', '34.1.3');
    const k = s.te('3.10', krever(P1, 500, u), krever(P2, 500, v));
    const r = s.bhReg('12.10', forSent(u), forSent(v), svarer(P1, k, ...kr(400)), svarer(P2, k, ...kr(400)));
    s.te('14.10', godtar(P1, r), godtar(P2, r));
    return [['M1', [s.les('P1'), s.les('P2'), s.utfall.sum], ['500: 400 (−U) godtatt | uten beløp (+U)', '500: 400 (−V) godtatt | 0 (+V)', 0]]];
  },
  // Punkt 14: avslaget er godtatt, men kravet er ikke trukket.
  M2: () => {
    const s = new Sak();
    const p = s.te('1.3', { art: 'paaberoper' }, krever(P1, 300));
    const b = s.bh('3.3', forholdet(p, 'avslaatt'));
    s.te('5.3', { art: 'godtar_avslaget', svar: b });
    return [['M2', [s.utfall.avslagetGodtatt, s.utfall.avsluttet], [true, false]]];
  },
  // Punkt 15: beløpet det er sammenfall om, er ikke i sakens sum etter endringsordren.
  M3: () => {
    const s = Sak.godkjent();
    const k = s.te('1.3', krever(P1, 500));
    s.bh('3.3', svarer(P1, k, ...kr(500)));
    const foer = s.utfall.sum;
    s.bh('9.3', { art: 'endringsordre', dager: [] });
    return [['M3', [foer, s.utfall.sum], [500, 0]]];
  },
  // Raden V3: innsigelsen mot dagene i den forrige versjonen gjelder ikke den nye.
  M4: () => {
    const s = Sak.godkjent();
    const k = s.te('1.3', krever(O, 10));
    const d = varselet(dagene(k));
    s.bh('3.3', om(d, true), svarer(O, k, hvis(6, d), hvis(10)));
    const k2 = s.te('5.3', krever(O, 10));
    s.bh('7.3', svarer(O, k2, ...kr(8)));
    return [['M4', s.les(O.id), '10: 8']];
  },
};

export const UTENFOR: Record<string, string> = {
  F13: 'Hvem som registrerer og fordeler (registreringen)',
  F33: 'Innlegget, som ingen regel leser',
  F36: 'Hvilken bestemmelse et varsel kan brukes etter (kontrollen av kravet)',
  F37: 'Kontrollen av datoene i skjemaet (punkt 25)',
  F55: 'Hvilke dager innsigelsen gjelder (byggherrens tekst). Formen er den samme som F26',
  F62: 'To saker. Prøven har én. Varselet i en annen sak har sin egen ID, så innsigelsen følger ikke med',
  F63: 'Innleggene, som ingen regel leser',
  F68: 'Radene kontrakten endrer (tabellen over varslene)',
  F69: 'Datoen i påberopelsen',
  F70: 'En merknad, som ikke er et utsagn i utfallet',
  F73: 'Teksten i innsigelsen',
  F75: 'Om det er et eget pålegg (kontrollen av svaret)',
  F77: 'Hvem som kan registrere (registreringen)',
  F78: 'Datoen i påberopelsen',
};

const lik = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
if (process.argv[1]?.endsWith('forloep.ts')) {
  let [rette, gale] = [0, 0];
  const uenigePer: string[] = [];
  const alle = { ...FORLOEP, ...EGNE };
  for (const [navn, kjor] of Object.entries(alle)) {
    Sak.uenige = [];
    let svar: Svar[];
    try {
      svar = kjor();
    } catch (e) {
      console.log(`${navn}: ${(e as Error).message}`);
      gale += 1;
      continue;
    }
    for (const [id, faktisk, fasit] of svar) {
      if (lik(faktisk, fasit)) rette += 1;
      else {
        gale += 1;
        console.log(`${id}\n  fasit: ${JSON.stringify(fasit)}\n  prøve: ${JSON.stringify(faktisk)}`);
      }
    }
    if (Sak.uenige.length) uenigePer.push(`${navn}: ${Sak.uenige[0].slice(0, 900)}`);
  }
  console.log(`${Object.keys(FORLOEP).length} forløp fra fasiten og ${Object.keys(EGNE).length} egne: ${rette} svar som ventet, ${gale} ulike`);
  console.log(`De to utfallsfunksjonene er ulike i ${uenigePer.length} forløp`);
  for (const u of uenigePer) console.log(u);
}
