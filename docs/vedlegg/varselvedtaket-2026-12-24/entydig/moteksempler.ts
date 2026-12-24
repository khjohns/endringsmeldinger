// Moteksemplene fra bestillingen og fra Codex (#3462), kjørt mot en lesning.   node moteksempler.ts <leser> [<leser> …]
// `venter` er svaret modellen skal gi. Den gamle modellen (`461fe13`) gir et annet svar der `gammel` står.
import { type Brev, type Forloep, type Kravpost, type Leser, type Svar, UAVKLART, type Utsagn, type Varsel } from './format.ts';

const A = '34.1.2:A' as const;
const p = (id: string, beloep: number, ...varsler: Varsel[]): Kravpost => ({ id, beloep, punkt: (varsler[0] ?? A).split(':')[0] as Kravpost['punkt'], varsler });
const krev = (versjon: string, ...poster: Kravpost[]): Utsagn => ({ hva: 'krever', versjon, poster });
const om = (varsel: Varsel, sier: 'for sent' | 'i tide', ...poster: string[]): Utsagn => ({ hva: 'om varselet', varsel, sier, ...(poster.length ? { poster } : {}) });
const svar = (versjon: string, beloep: Record<string, number>, hvisForSent?: Record<string, number>, ...forutsetter: Varsel[]): Utsagn => ({ hva: 'svarer på beløpet', versjon, beloep, ...(hvisForSent ? { hvisForSent, forutsetter: Object.fromEntries(Object.keys(hvisForSent).map((x) => [x, forutsetter])) } : {}) });
const godtar = (brev: string, ...poster: string[]): Utsagn => ({ hva: 'godtar beløpet', svar: brev, ...(poster.length ? { poster } : {}) });
const godtarForSent = (varsel: Varsel, ...poster: string[]): Utsagn => ({ hva: 'godtar innsigelsen', varsel, ...(poster.length ? { poster } : {}) });

type Rad = { navn: string; hvor: 'definisjonen' | 'koden' | 'formatet' | 'beviset' | 'avvist'; brev: [dag: number, fra: 'TE' | 'BH', ...Utsagn[]][]; se: (s: Svar) => unknown; venter: unknown };
const avklart = (s: Svar) => Object.fromEntries(Object.entries(s.poster).map(([k, v]) => [k, v.avklart]));
const status = (s: Svar, post = 'P1') => { const i = s.poster[post].innsigelser; return typeof i === 'string' ? i : Object.fromEntries(Object.entries(i).map(([k, v]) => [k, v.status])); };
const A3 = '34.3.3:A' as const, B3 = '34.3.3:B' as const;
const K80: [number, 'TE', Utsagn] = [1, 'TE', krev('K1', p('P1', 80, A))];
const TO: [number, 'TE', Utsagn] = [1, 'TE', krev('K1', p('P1', 60, A), p('P2', 60, A))];

export const RADER: Rad[] = [
  { navn: 'Beløpet 70 gjaldt at A kom for sent. Så kom A i tide og B for sent', hvor: 'definisjonen', brev: [[1, 'TE', krev('K1', p('P1', 100, A3, B3))], [2, 'BH', om(A3, 'for sent'), svar('K1', { P1: 100 }, { P1: 70 }, A3)], [3, 'TE', godtarForSent(A3), godtar('b1')], [4, 'BH', om(A3, 'i tide'), om(B3, 'for sent')], [5, 'TE', godtarForSent(B3)]], se: avklart, venter: { P1: null } },
  { navn: '… og det samme beløpet står når A er det som kom for sent', hvor: 'definisjonen', brev: [[1, 'TE', krev('K1', p('P1', 100, A3, B3))], [2, 'BH', om(A3, 'for sent'), svar('K1', { P1: 100 }, { P1: 70 }, A3)], [3, 'TE', godtarForSent(A3), godtar('b1')]], se: avklart, venter: { P1: 70 } },
  { navn: 'Totalentreprenøren godtar et svar som er datert dagen etter', hvor: 'koden', brev: [[1, 'TE', krev('K1', p('P1', 100, A))], [2, 'TE', godtar('b2')], [3, 'BH', svar('K1', { P1: 70 })]], se: avklart, venter: { P1: null } },
  { navn: 'Totalentreprenøren svarer på sitt eget krav', hvor: 'koden', brev: [K80, [2, 'TE', svar('K1', { P1: 80 })]], se: avklart, venter: { P1: null } },
  { navn: 'Byggherren godtar sin egen innsigelse', hvor: 'koden', brev: [K80, [2, 'BH', om(A, 'for sent')], [3, 'BH', godtarForSent(A)]], se: avklart, venter: { P1: null } },
  { navn: '«For sent» for alle og «i tide» for P2 i samme brev', hvor: 'definisjonen', brev: [[1, 'TE', krev('K1', p('P1', 60, A), p('P2', 40, A))], [2, 'BH', om(A, 'for sent'), om(A, 'i tide', 'P2'), svar('K1', { P1: 60, P2: 40 })]], se: (s) => [avklart(s), status(s, 'P2')], venter: [{ P1: null, P2: null }, { [A]: UAVKLART }] },
  { navn: '… og med de to utsagnene i motsatt rekkefølge', hvor: 'definisjonen', brev: [[1, 'TE', krev('K1', p('P1', 60, A), p('P2', 40, A))], [2, 'BH', om(A, 'i tide', 'P2'), om(A, 'for sent'), svar('K1', { P1: 60, P2: 40 })]], se: (s) => [avklart(s), status(s, 'P2')], venter: [{ P1: null, P2: null }, { [A]: UAVKLART }] },
  { navn: 'To svar samme dag, (60, 40) og (40, 60)', hvor: 'definisjonen', brev: [TO, [2, 'BH', svar('K1', { P1: 60, P2: 40 })], [2, 'BH', svar('K1', { P1: 40, P2: 60 })]], se: (s) => [avklart(s), s.sum, s.poster.P1.oppgitt, s.poster.P2.oppgitt], venter: [{ P1: null, P2: null }, 0, [40, 60], [40, 60]] },
  { navn: 'To ulike beløp samme dag, og ingen av dem er det som er krevd', hvor: 'definisjonen', brev: [[1, 'TE', krev('K1', p('P1', 100, A))], [2, 'BH', svar('K1', { P1: 70 })], [2, 'BH', svar('K1', { P1: 80 })]], se: (s) => [s.poster.P1.enigeHvisITide, s.poster.P1.oppgitt], venter: [UAVKLART, [70, 80]] },
  { navn: 'Bare P1 endres i den nye versjonen. P2 må også besvares på nytt', hvor: 'beviset', brev: [[1, 'TE', krev('K1', p('P1', 60, A), p('P2', 40, A))], [2, 'BH', svar('K1', { P1: 60, P2: 40 })], [3, 'TE', krev('K2', p('P1', 70, A), p('P2', 40, A))]], se: avklart, venter: { P1: null, P2: null } },
  { navn: 'To svar i hvert sitt brev, og bare det første godtas', hvor: 'beviset', brev: [TO, [2, 'BH', svar('K1', { P1: 50 })], [2, 'BH', svar('K1', { P2: 30 })], [3, 'TE', godtar('b1')]], se: avklart, venter: { P1: 50, P2: null } },
  { navn: '… og det samme i ett brev, når godtakelsen sier hvilken kravpost', hvor: 'beviset', brev: [TO, [2, 'BH', svar('K1', { P1: 50, P2: 30 })], [3, 'TE', godtar('b1', 'P1')]], se: avklart, venter: { P1: 50, P2: null } },
  { navn: 'Byggherren gjentar «i tide» etter at datoen er rettet', hvor: 'beviset', brev: [K80, [2, 'BH', om(A, 'i tide')], [3, 'TE', { hva: 'retter datoen', brev: 'A', til: 1 }], [4, 'BH', om(A, 'i tide')]], se: (s) => s.poster.P1.spoersmaal, venter: [] },
  { navn: 'Totalentreprenøren godtar innsigelsen bare for P1', hvor: 'formatet', brev: [[1, 'TE', krev('K1', p('P1', 60, A), p('P2', 40, A))], [2, 'BH', om(A, 'for sent')], [3, 'TE', godtarForSent(A, 'P1')]], se: (s) => [status(s), status(s, 'P2'), avklart(s)], venter: [{ [A]: 'godtatt' }, { [A]: 'åpen' }, { P1: 0, P2: null }] },
  { navn: 'Et krav som godtas, blir avklart', hvor: 'beviset', brev: [K80, [2, 'BH', svar('K1', { P1: 80 })]], se: (s) => s.sum, venter: 80 },
  { navn: 'Kravet viser ikke til et varsel (`[]`), og innsigelsen gjelder kravet selv', hvor: 'koden', brev: [[1, 'TE', krev('K1', { id: 'P1', beloep: 80, punkt: '34.1.2', varsler: [] })], [2, 'BH', om('34.1.2:K1', 'for sent')]], se: status, venter: { '34.1.2:K1': 'åpen' } },
  { navn: '«For sent» etter 34.4 er en merknad', hvor: 'definisjonen', brev: [[1, 'TE', krev('K1', p('P1', 80, '34.4:A'))], [2, 'BH', om('34.4:A', 'for sent'), svar('K1', { P1: 80 })]], se: (s) => [status(s), avklart(s)], venter: [{}, { P1: 80 }] },
  { navn: 'Varselet etter 33.4 er godtatt som for sent, og dagene etter 33.6.1 kom i tide', hvor: 'definisjonen', brev: [[1, 'TE', krev('K1', p('P1', 10, '33.4:A'))], [2, 'BH', om('33.4:A', 'for sent'), om('33.6.1:K1', 'i tide')], [3, 'TE', godtarForSent('33.4:A')]], se: avklart, venter: { P1: 0 } },
  { navn: 'Kravet trekkes, og et nytt sendes samme dag', hvor: 'beviset', brev: [K80, [2, 'TE', { hva: 'trekker kravet', versjon: 'K1' }], [2, 'TE', krev('K2', p('P1', 70, A))], [3, 'BH', svar('K2', { P1: 70 })]], se: (s) => [s.krav, s.sum], venter: ['K2', 70] },
  { navn: 'Innsigelse, godtakelse, i tide, innsigelse og godtakelse', hvor: 'beviset', brev: [K80, [2, 'BH', om(A, 'for sent')], [3, 'TE', godtarForSent(A)], [4, 'BH', om(A, 'i tide')], [5, 'BH', om(A, 'for sent')], [6, 'TE', godtarForSent(A)]], se: (s) => [status(s), avklart(s)], venter: [{ [A]: 'godtatt' }, { P1: 0 }] },
];
const ord = (x: unknown) => JSON.stringify(x);
for (const fil of process.argv.slice(2)) {
  const leser = (await import(new URL(fil, `file://${process.cwd()}/`).href)) as Leser;
  let ok = 0;
  for (const r of RADER) {
    const f: Forloep = { varselbrev: { A: { dag: 0 }, B: { dag: 0 } }, brev: r.brev.map(([dag, fra, ...utsagn], i): Brev => ({ id: `b${i}`, fra, dag, iLoesningen: true, utsagn })) };
    const fikk = r.se(leser.les(f));
    if (ord(fikk) === ord(r.venter)) ok++; else console.log(`  (${r.hvor}) ${r.navn}: venter ${ord(r.venter)}, fikk ${ord(fikk)}`);
  }
  console.log(`${fil}: ${ok} av ${RADER.length} moteksempler som ventet`);
}
