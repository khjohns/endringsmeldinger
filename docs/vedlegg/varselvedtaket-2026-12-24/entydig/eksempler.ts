// Radene i eksempler.md som forløp, kjørt mot lesningene.   node eksempler.ts <leser> [<leser> …]
import { type Brev, type Forloep, type Kravpost, type Leser, type Svar, UAVKLART, type Utsagn, type Varsel } from './format.ts';

/** Dager: måneden ganger 100 pluss dagen, så 1102 er 2. november. */
type Rad = { nr: string; varsler?: Record<string, number>; brev: [dag: number, fra: 'TE' | 'BH', ...Utsagn[]][]; venter: (s: Svar) => unknown[]; svaret: unknown[] };
const p = (id: string, beloep: number, ...varsler: string[]): Kravpost => { const v = varsler.map((x) => (x.includes(':') ? x : `34.1.2:${x}`)); return { id, beloep, punkt: v[0].split(':')[0] as Kravpost['punkt'], varsler: v as Kravpost['varsler'] }; };
const krev = (versjon: string, ...poster: Kravpost[]): Utsagn => ({ hva: 'krever', versjon, poster });
const om = (v: string, sier: 'for sent' | 'ikke varslet' | 'i tide', ...poster: string[]) => ({ hva: 'om varselet', varsel: v.includes(':') ? v : `34.1.2:${v}`, sier, ...(poster.length ? { poster } : {}) }) as Utsagn;
const svar = (versjon: string, beloep: Record<string, number>, hvisForSent?: Record<string, number>, ...forutsetter: Varsel[]) => ({ hva: 'svarer på beløpet', versjon, beloep, ...(hvisForSent ? { hvisForSent, forutsetter: { P1: forutsetter } } : {}) }) as Utsagn;
const aI = (v: string) => ({ hva: 'godtar innsigelsen', varsel: v.includes(':') ? v : `34.1.2:${v}` }) as Utsagn;
/** Svaret i forløpet er id-en til brevet: `b` og nummeret i lista. */
const godtar = (nr: number): Utsagn => ({ hva: 'godtar beløpet', svar: `b${nr}` });
const T: Utsagn = { hva: 'trekker påberopelsen' }, P: Utsagn = { hva: 'påberoper på nytt' };
const R: Utsagn = { hva: 'retter datoen', brev: 'A', til: 1020 };

const inns = (s: Svar, id = 'P1') => { const i = s.poster[id]?.innsigelser; return !i || typeof i === 'string' ? i : Object.entries(i).sort().map(([v, x]) => `${v} ${x.status} ${Array.isArray(x.datoer) ? x.datoer.join('+') : x.datoer}`); };
const spm = (s: Svar, id = 'P1') => s.poster[id]?.spoersmaal;
const penger = (s: Svar, id = 'P1') => [s.poster[id]?.enigeHvisITide, s.poster[id]?.avklart];
const A = '34.1.2:A', B = '34.1.2:B';
const K = (n = 80): [number, 'TE', Utsagn] => [1101, 'TE', krev('K1', p('P1', n, 'A'))];
const I: [number, 'BH', Utsagn] = [1102, 'BH', om('A', 'for sent')];
const KP2: [number, 'TE', Utsagn] = [1101, 'TE', krev('K1', p('P1', 60, 'A'), p('P2', 40, 'A'))];
const K3: [number, 'TE', Utsagn] = [1201, 'TE', krev('K3', p('P1', 60, 'A'), p('P2', 40, 'A'), p('P3', 20, 'A'))];

const RADER: Rad[] = [
  { nr: '1', brev: [K(), I, [1110, 'TE', krev('K2', p('P1', 90, 'A'))]], venter: (s) => [inns(s), penger(s), spm(s)], svaret: [[`${A} åpen 1102`], [null, null], []] },
  { nr: '2', brev: [K(), I, [1105, 'TE', { hva: 'trekker kravet', versjon: 'K1' }], [1110, 'TE', krev('K2', p('P1', 80, 'A'))]], venter: (s) => [inns(s), spm(s)], svaret: [[`${A} åpen 1102`], []] },
  { nr: '3', brev: [KP2, I, K3], venter: (s) => [inns(s, 'P3'), spm(s, 'P3')], svaret: [[`${A} åpen 1102`], []] },
  { nr: '4', brev: [KP2, [1102, 'BH', om('A', 'for sent', 'P1')], K3], venter: (s) => [inns(s, 'P1'), inns(s, 'P3'), spm(s, 'P3')], svaret: [[`${A} åpen 1102`], [], [A]] },
  { nr: '5', brev: [KP2, I, [1110, 'BH', om('A', 'i tide', 'P2')], K3], venter: (s) => [inns(s, 'P1'), inns(s, 'P2'), inns(s, 'P3'), spm(s, 'P3')], svaret: [[`${A} åpen 1102`], [], [`${A} åpen 1102`], []] },
  { nr: '6', brev: [KP2, [1102, 'BH', om('A', 'for sent', 'P1')]], venter: (s) => [spm(s, 'P1'), spm(s, 'P2')], svaret: [[], [A]] },
  { nr: '7', brev: [KP2, [1120, 'BH', om('A', 'for sent', 'P1'), om('A', 'i tide', 'P2')], [1126, 'BH', om('A', 'for sent')]], venter: (s) => [inns(s, 'P1'), inns(s, 'P2')], svaret: [[`${A} åpen 1120+1126`], [`${A} åpen 1126`]] },
  { nr: '8', brev: [KP2, [1105, 'BH', om('A', 'for sent', 'P1')], [1112, 'BH', om('A', 'for sent', 'P2')]], venter: (s) => [inns(s, 'P1'), inns(s, 'P2')], svaret: [[`${A} åpen 1105`], [`${A} åpen 1112`]] },
  { nr: '10', brev: [K(), I, [1109, 'TE', krev('K2', p('P1', 80, 'A', '34.1.2:K2'))]], venter: (s) => [inns(s), spm(s)], svaret: [[`${A} åpen 1102`], ['34.1.2:K2']] },
  { nr: '11', brev: [K(), I, [1109, 'TE', krev('K2', p('P1', 80, 'A', '34.1.2:K2'))], [1116, 'BH', om('K2', 'for sent')]], venter: (s) => [inns(s), spm(s)], svaret: [[`${A} åpen 1102`, '34.1.2:K2 åpen 1116'], []] },
  { nr: '12', brev: [K(), I, [1109, 'TE', krev('K2', p('P1', 80, 'A', '34.1.2:K2'))], [1116, 'BH', om('K2', 'i tide')]], venter: (s) => [inns(s), spm(s)], svaret: [[`${A} åpen 1102`], []] },
  { nr: '13', varsler: { A: 1020, B: 1025 }, brev: [[1101, 'TE', krev('K1', p('P1', 100, '34.3.3:A', '34.3.3:B'))], [1110, 'BH', om('34.3.3:B', 'for sent'), om('34.3.3:A', 'i tide'), svar('K1', { P1: 100 }, { P1: 70 }, '34.3.3:B')]], venter: (s) => [inns(s), penger(s)], svaret: [['34.3.3:B åpen 1110'], [100, null]] },
  { nr: '15', varsler: { A: 1020, B: 1025 }, brev: [[1101, 'TE', krev('K1', p('P1', 80, 'A', 'B'))], [1102, 'BH', om('A', 'i tide'), om('B', 'i tide')], [1105, 'TE', R], [1110, 'BH', om('B', 'i tide', 'P1')]], venter: (s) => [spm(s)], svaret: [[A]] },
  { nr: '16', varsler: { A: 1020, B: 1025 }, brev: [[1101, 'TE', krev('K1', p('P1', 160, 'A'), p('P2', 40, 'B'))], [1102, 'BH', om('A', 'for sent'), om('B', 'i tide')], [1110, 'TE', krev('K2', p('P1', 160, 'B'), p('P2', 40, 'B'))]], venter: (s) => [inns(s), spm(s), inns(s, 'P2'), penger(s)], svaret: [[], [B], [], [null, null]] },
  { nr: '16, BH har svart', varsler: { A: 1020, B: 1025 }, brev: [[1101, 'TE', krev('K1', p('P1', 160, 'A'), p('P2', 40, 'B'))], [1102, 'BH', om('A', 'for sent'), om('B', 'i tide')], [1110, 'TE', krev('K2', p('P1', 160, 'B'), p('P2', 40, 'B'))], [1112, 'BH', om('B', 'i tide', 'P1')]], venter: (s) => [inns(s), spm(s)], svaret: [[], []] },
  { nr: '16, to steg', varsler: { A: 1020, B: 1025 }, brev: [[1101, 'TE', krev('K1', p('P1', 160, 'A'), p('P2', 40, 'B'))], [1102, 'BH', om('A', 'for sent'), om('B', 'i tide')], [1110, 'TE', krev('K2', p('P1', 160, 'A', 'B'), p('P2', 40, 'B'))], [1111, 'TE', krev('K3', p('P1', 160, 'B'), p('P2', 40, 'B'))]], venter: (s) => [inns(s), spm(s)], svaret: [[], [B]] },
  { nr: '17', varsler: { A: 1020, B: 1025 }, brev: [[1101, 'TE', krev('K1', p('P1', 160, 'B'), p('P2', 40, 'A'))], [1102, 'BH', om('A', 'for sent'), om('B', 'i tide')], [1110, 'TE', krev('K2', p('P1', 160, 'A'), p('P2', 40, 'A'))]], venter: (s) => [inns(s), spm(s)], svaret: [[`${A} åpen 1102`], [A]] },
  { nr: '18', varsler: { A: 1020 }, brev: [[1101, 'TE', krev('K1', p('P1', 80, '34.3.3:A'))], [1102, 'BH', om('34.3.3:A', 'for sent')], [1105, 'TE', krev('K2', p('P1', 80, '34.4:K2'))], [1110, 'TE', krev('K3', p('P1', 80, '34.3.3:A'))]], venter: (s) => [inns(s)], svaret: [['34.3.3:A åpen 1102']] },
  { nr: '21', brev: [[1101, 'TE', krev('K1', p('P1', 80, '34.1.3:A'))], [1102, 'BH', om('34.1.3:A', 'for sent')], [1110, 'TE', krev('K2', p('P1', 80, '34.1.3:A'), p('P2', 300, 'A'))], [1112, 'BH', om('A', 'for sent')]], venter: (s) => [inns(s), inns(s, 'P2')], svaret: [['34.1.3:A åpen 1102'], [`${A} åpen 1112`]] },
  { nr: '22', brev: [[1101, 'TE', krev('K1', p('P1', 80, '34.4:A'))], [1102, 'BH', om('34.4:A', 'for sent')], [1110, 'TE', krev('K2', p('P1', 80, '34.4:A'), p('P2', 300, 'A'))]], venter: (s) => [inns(s), inns(s, 'P2'), spm(s, 'P2')], svaret: [[], [], [A]] },
  { nr: '23', brev: [K(), I, [1105, 'TE', R]], venter: (s) => [inns(s), spm(s)], svaret: [[`${A} åpen 1102`], [A]] },
  { nr: '24', brev: [K(), [1102, 'BH', om('A', 'i tide')], [1105, 'TE', R], [1201, 'BH', om('A', 'for sent')]], venter: (s) => [inns(s), spm(s)], svaret: [[`${A} åpen 1201`], []] },
  { nr: '25', brev: [K(), I, [1105, 'TE', T], [1110, 'TE', P, krev('K2', p('P1', 80, 'A'))]], venter: (s) => [inns(s), spm(s)], svaret: [[`${A} åpen 1102`], [A]] },
  { nr: '26', brev: [K(), [1105, 'TE', T], [1110, 'TE', P, krev('K2', p('P1', 80, 'A'))], [1112, 'BH', om('A', 'ikke varslet')]], venter: (s) => [inns(s), spm(s)], svaret: [[`${A} åpen 1112`], []] },
  { nr: '28', brev: [K(), I, [1111, 'BH', om('A', 'ikke varslet')], [1115, 'BH', om('A', 'for sent')]], venter: (s) => [inns(s)], svaret: [[`${A} åpen 1102+1111+1115`]] },
  { nr: '29', brev: [K(), I, [1120, 'BH', svar('K1', { P1: 80 })]], venter: (s) => [penger(s), s.sum], svaret: [[80, null], 0] },
  { nr: '31', brev: [K(), [1120, 'BH', svar('K1', { P1: 80 })]], venter: (s) => [penger(s), s.sum, spm(s)], svaret: [[80, 80], 80, [A]] },
  { nr: '32', brev: [K(), [1120, 'BH', svar('K1', { P1: 80 })], [1201, 'BH', om('A', 'for sent')]], venter: (s) => [penger(s), s.sum], svaret: [[80, null], 0] },
  { nr: '33, i løsningen', brev: [K(100), [1110, 'BH', svar('K1', { P1: 80 })], [1112, 'TE', godtar(1)], [1205, 'BH', om('A', 'for sent')]], venter: (s) => [penger(s), s.sum], svaret: [[80, null], 0] },
  { nr: '33, eldre brev', brev: [K(100), I, [1110, 'BH', svar('K1', { P1: 80 })], [1112, 'TE', godtar(2)]], venter: (s) => [penger(s), s.sum], svaret: [[80, null], 0] },
  { nr: '33, uten innsigelsen', brev: [K(100), [1110, 'BH', svar('K1', { P1: 80 })], [1112, 'TE', godtar(1)]], venter: (s) => [penger(s), s.sum], svaret: [[80, 80], 80] },
  { nr: '34', brev: [K(), I, [1120, 'BH', svar('K1', { P1: 80 })], [1121, 'TE', godtar(2)]], venter: (s) => [penger(s), inns(s)], svaret: [[80, null], [`${A} åpen 1102`]] },
  { nr: '35', brev: [K(), I, [1120, 'BH', svar('K1', { P1: 80 })], [1121, 'TE', godtar(2), aI('A')]], venter: (s) => [penger(s), s.sum, inns(s)], svaret: [[80, 0], 0, [`${A} godtatt 1102`]] },
  { nr: '36', brev: [K(), I, [1121, 'TE', aI('A')]], venter: (s) => [penger(s), s.sum], svaret: [[null, 0], 0] },
  { nr: '37', brev: [K(), [1120, 'BH', svar('K1', { P1: 80 })], [1120, 'BH', om('A', 'for sent')]], venter: (s) => [penger(s), inns(s)], svaret: [[80, null], [`${A} åpen 1120`]] },
  { nr: '38', brev: [K(), [1120, 'BH', om('A', 'for sent')], [1120, 'BH', om('A', 'i tide')]], venter: (s) => [typeof s.poster.P1.innsigelser === 'string' ? s.poster.P1.innsigelser : s.poster.P1.innsigelser[A]?.status], svaret: [UAVKLART] },
  { nr: '39', brev: [K(), I, [1120, 'BH', svar('K1', { P1: 80 }), om('A', 'i tide')]], venter: (s) => [penger(s), inns(s)], svaret: [[80, 80], []] },
  { nr: '40', brev: [KP2, [1120, 'BH', svar('K1', { P1: 60, P2: 40 }), om('A', 'for sent', 'P1')]], venter: (s) => [penger(s), penger(s, 'P2'), s.sum], svaret: [[60, null], [40, 40], 40] },
  { nr: '41', brev: [KP2, [1120, 'BH', svar('K1', { P1: 60, P2: 40 }), om('A', 'for sent', 'P1')], [1121, 'TE', aI('A')], [1123, 'BH', om('A', 'for sent', 'P2')]], venter: (s) => [penger(s), penger(s, 'P2'), s.sum], svaret: [[60, 0], [40, null], 0] },
  { nr: '42 og 43', brev: [K(), [1110, 'TE', krev('K2', p('P1', 100, 'A'))], [1120, 'BH', svar('K1', { P1: 80 })]], venter: (s) => [s.krav, penger(s)], svaret: ['K2', [null, null]] },
  { nr: '44', brev: [K(), I, [1103, 'BH', svar('K1', { P1: 80 })], [1105, 'TE', { hva: 'trekker kravet', versjon: 'K1' }], [1110, 'TE', krev('K2', p('P1', 80, 'A'))]], venter: (s) => [penger(s), inns(s)], svaret: [[null, null], [`${A} åpen 1102`]] },
  { nr: '45', brev: [K(100), [1110, 'BH', svar('K1', { P1: 80 })], [1112, 'TE', godtar(1)], [1115, 'BH', svar('K1', { P1: 50 })]], venter: (s) => [penger(s)], svaret: [[null, null]] },
  { nr: '46', brev: [K(400), [1105, 'BH', om('A', 'for sent'), svar('K1', { P1: 300 })], [1108, 'TE', godtar(1)]], venter: (s) => [penger(s), inns(s)], svaret: [[300, null], [`${A} åpen 1105`]] },
  { nr: '47', brev: [K(400), [1105, 'BH', om('A', 'for sent'), svar('K1', { P1: 300 })], [1108, 'TE', godtar(1), aI('A')]], venter: (s) => [penger(s), s.sum], svaret: [[300, 0], 0] },
  { nr: '48', brev: [[1101, 'TE', krev('K1', p('P1', 65, '34.3.3:A'))], [1105, 'BH', om('34.3.3:A', 'for sent'), svar('K1', { P1: 65 }, { P1: 25 }, '34.3.3:A')], [1108, 'TE', aI('34.3.3:A'), godtar(1)]], venter: (s) => [penger(s), s.sum], svaret: [[65, 25], 25] },
  { nr: '48, uten tall', brev: [[1101, 'TE', krev('K1', p('P1', 65, '34.3.3:A'))], [1105, 'BH', om('34.3.3:A', 'for sent'), svar('K1', { P1: 65 })], [1108, 'TE', aI('34.3.3:A')]], venter: (s) => [penger(s), s.sum], svaret: [[65, null], 0] },
  { nr: '49', brev: [K(65), [1103, 'BH', om('A', 'ikke varslet'), svar('K1', { P1: 65 })], [1105, 'TE', godtar(1)]], venter: (s) => [penger(s), inns(s)], svaret: [[65, null], [`${A} åpen 1103`]] },
  { nr: '50', brev: [[1101, 'TE', krev('K1', p('P1', 65, '34.4:A'))], [1103, 'BH', om('34.4:A', 'for sent'), svar('K1', { P1: 65 })]], venter: (s) => [penger(s), inns(s)], svaret: [[65, 65], []] },
  { nr: '51', brev: [[1101, 'TE', krev('K1', p('F', 10, '33.4:A'))], [1103, 'BH', om('33.4:A', 'for sent'), svar('K1', { F: 10 })]], venter: (s) => [penger(s, 'F'), s.sum], svaret: [[10, null], 0] },
  { nr: '52', brev: [[1101, 'TE', krev('K1', p('F', 10, '33.4:A'))], [1102, 'BH', om('33.4:A', 'i tide'), om('33.6.1:K1', 'for sent')], [1105, 'TE', krev('K2', p('F', 14, '33.4:A'))]], venter: (s) => [spm(s, 'F')], svaret: [['33.6.1:K2']] },
  { nr: '57', brev: [KP2, I, [1103, 'TE', aI('A')], K3], venter: (s) => [inns(s, 'P3'), spm(s, 'P3')], svaret: [[`${A} godtatt 1102`], []] },
  { nr: '58', brev: [K(), I, [1103, 'TE', aI('A')], [1104, 'BH', om('A', 'for sent')]], venter: (s) => [inns(s)], svaret: [[`${A} godtatt 1102+1104`]] },
  { nr: '59', brev: [K(), I, [1103, 'TE', aI('A')], [1104, 'BH', om('A', 'i tide')], [1105, 'BH', om('A', 'for sent')]], venter: (s) => [inns(s), penger(s)], svaret: [[`${A} åpen 1102+1105`], [null, null]] },
  { nr: '60', brev: [K(), I, [1103, 'TE', aI('A')], [1104, 'BH', om('A', 'ikke varslet')]], venter: (s) => [inns(s), penger(s)], svaret: [[`${A} godtatt 1102+1104`], [null, 0]] },
  { nr: '61', brev: [K(100), [1110, 'BH', svar('K1', { P1: 80 })], [1112, 'TE', godtar(1)], [1115, 'BH', svar('K1', { P1: 100 })]], venter: (s) => [penger(s)], svaret: [[100, 100]] },
  { nr: '62', brev: [[1101, 'TE', krev('K1', p('P1', 65, '34.3.3:A'))], [1102, 'BH', om('34.3.3:A', 'for sent')], [1103, 'TE', aI('34.3.3:A')], [1105, 'BH', svar('K1', { P1: 65 }, { P1: 25 }, '34.3.3:A')]], venter: (s) => [penger(s), inns(s)], svaret: [[65, null], ['34.3.3:A godtatt 1102']] },
  { nr: '62, godtatt på nytt', brev: [[1101, 'TE', krev('K1', p('P1', 65, '34.3.3:A'))], [1102, 'BH', om('34.3.3:A', 'for sent')], [1103, 'TE', aI('34.3.3:A')], [1105, 'BH', svar('K1', { P1: 65 }, { P1: 25 }, '34.3.3:A')], [1106, 'TE', godtar(3)]], venter: (s) => [penger(s)], svaret: [[65, 25]] },
  { nr: '63', varsler: { A: 1020, B: 1025 }, brev: [[1101, 'TE', krev('K1', p('P1', 80, 'A', 'B'))], [1102, 'BH', om('A', 'for sent'), om('B', 'i tide'), svar('K1', { P1: 80 })], [1103, 'TE', aI('A')]], venter: (s) => [penger(s), s.sum], svaret: [[80, null], 0] },
  { nr: '64', brev: [K(), [1120, 'BH', om('A', 'i tide')], [1120, 'TE', R]], venter: (s) => [spm(s)], svaret: [[]] },
  { nr: '65', brev: [K(), [1120, 'BH', om('A', 'for sent')], [1120, 'TE', aI('A')]], venter: (s) => [inns(s), penger(s)], svaret: [[`${A} godtatt 1120`], [null, 0]] },
  { nr: '66', brev: [K(), I, [1103, 'TE', aI('A')], [1110, 'BH', svar('K1', { P1: 80 })]], venter: (s) => [penger(s)], svaret: [[80, 0]] },
  { nr: '56', brev: [[1005, 'BH', { hva: 'avslår forholdet' }], [1007, 'TE', { hva: 'godtar avslaget på forholdet' }], [1009, 'BH', { hva: 'gir endringsordre' }], [1010, 'TE', P]], venter: (s) => [s.endringsordre], svaret: [true] },
];

const lik = (a: unknown, b: unknown) => JSON.stringify(a) === JSON.stringify(b);
for (const fil of process.argv.slice(2)) {
  const leser = (await import(new URL(fil, `file://${process.cwd()}/`).href)) as Leser;
  let ok = 0;
  const avvik: string[] = [];
  for (const r of RADER) {
    const f: Forloep = { varselbrev: Object.fromEntries(Object.entries(r.varsler ?? { A: 1025 }).map(([k, dag]) => [k, { dag }])), brev: r.brev.map(([dag, fra, ...utsagn], i): Brev => ({ id: `b${i}`, fra, dag, iLoesningen: true, utsagn })) };
    // Et krav er sitt eget brev, med id-en til versjonen.
    for (const b of f.brev) { const k = b.utsagn.find((u) => u.hva === 'krever'); if (k?.hva === 'krever') b.id = k.versjon; }
    const s = r.venter(leser.les(f));
    if (lik(s, r.svaret)) ok++; else avvik.push(`  ${r.nr}: venter ${JSON.stringify(r.svaret)}, fikk ${JSON.stringify(s)}`);
  }
  console.log(`${fil}: ${ok} av ${RADER.length} som i eksemplene`);
  avvik.forEach((x) => console.log(x));
}
