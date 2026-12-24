// Moteksemplene fra bestillingen og fra Codex (#3462), kjørt mot en lesning.   node moteksempler.ts <leser> [<leser> …]
// `venter` er svaret modellen skal gi. Den gamle modellen (`461fe13`) gir et annet svar der `gammel` står.
import { type Brev, type Forloep, type Kravpost, type Leser, type Svar, UAVKLART, type Utsagn, type Varsel } from './format.ts';
import { sak } from './saken.ts';
import type { Sagt, Sak, Spoersmaal, Utsagn as Setning } from './utsagn.ts';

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
  { navn: 'Dagene er tapt etter 33.4, og innsigelsen etter 33.6.1 er åpen. Kravet er null uansett', hvor: 'definisjonen', brev: [[1, 'TE', krev('K1', p('P1', 10, '33.4:A'))], [2, 'BH', om('33.4:A', 'for sent'), om('33.6.1:K1', 'for sent'), svar('K1', { P1: 10 })], [3, 'TE', godtarForSent('33.4:A')]], se: avklart, venter: { P1: 0 } },
  { navn: 'Kravet trekkes, og et nytt sendes samme dag', hvor: 'beviset', brev: [K80, [2, 'TE', { hva: 'trekker kravet', versjon: 'K1' }], [2, 'TE', krev('K2', p('P1', 70, A))], [3, 'BH', svar('K2', { P1: 70 })]], se: (s) => [s.krav, s.sum], venter: ['K2', 70] },
  { navn: 'Innsigelse, godtakelse, i tide, innsigelse og godtakelse', hvor: 'beviset', brev: [K80, [2, 'BH', om(A, 'for sent')], [3, 'TE', godtarForSent(A)], [4, 'BH', om(A, 'i tide')], [5, 'BH', om(A, 'for sent')], [6, 'TE', godtarForSent(A)]], se: (s) => [status(s), avklart(s)], venter: [{ [A]: 'godtatt' }, { P1: 0 }] },
];

// Moteksemplene for hele saken, kjørt mot `saken.ts`. Beløp i tusen kroner, dager som måned ganger 100 pluss dag.
const til = (dag: number, fra: 'TE' | 'BH', ...s: Sagt[]) => ({ dag, fra, s });
const oppgjoer = (post: string, forutsetter: Varsel[], versjon = 'K1') => ({ versjon, post, forutsetter });
const sier = (om: Spoersmaal, svar: Extract<Sagt, { hva: 'svarer' }>['svar']): Sagt => ({ hva: 'svarer', om, svar }), godta = (om: Spoersmaal, svaret?: string): Sagt => ({ hva: 'godtar', om, ...(svaret ? { svaret } : {}) });
const X1: Spoersmaal = { forholdet: 'X1' }, paaberoper = til(110, 'TE', { hva: 'påberoper', versjon: 'X1' });
const SAER = '34.1.3:A' as const, DAGER = '33.6.1:F1' as const, sen = (varsel: Varsel): Spoersmaal => ({ varsel });
const TRE = til(201, 'TE', { hva: 'krever', spor: 'vederlag', versjon: 'K1', poster: [{ id: 'P', krevd: 1000, varsler: [SAER] }, { id: 'Q', krevd: 100, varsler: [A] }] }, { hva: 'krever', spor: 'frist', versjon: 'F1', poster: [{ id: 'P', krevd: 100, varsler: [DAGER] }] });
const EN = til(201, 'TE', { hva: 'krever', spor: 'vederlag', versjon: 'K1', poster: [{ id: 'P', krevd: 300, varsler: [A] }] }), AVKALL = [til(210, 'BH', sier(X1, 'nei')), til(220, 'TE', godta(X1))];
const GODTATT = [paaberoper, EN, ...AVKALL, til(301, 'BH', sier(X1, 'ja'), sier(oppgjoer('P', []), 250)), til(302, 'TE', godta(oppgjoer('P', [])))];
/** Codex sitt forløp på `bd75c36`, til byggherren gir opp innsigelsen. */
const CODEX = [paaberoper, TRE, til(210, 'BH', sier(X1, 'nei'), sier(sen(SAER), 'nei'), sier(oppgjoer('P', [SAER]), 10), sier(oppgjoer('P', []), 900), sier(oppgjoer('Q', []), 100)), til(215, 'TE', godta(oppgjoer('P', []))), til(220, 'TE', godta(X1)), til(301, 'BH', sier(X1, 'ja')), til(302, 'TE', godta(sen(SAER)), godta(oppgjoer('P', [SAER]), 'b2'))];
/** Som over, men byggherren gjentar beløpene etter avkallet. */
const GJENTATT = CODEX.map((x) => (x.dag === 301 ? til(301, 'BH', ...x.s, sier(oppgjoer('P', [SAER]), 10), sier(oppgjoer('P', []), 900)) : x.dag === 302 ? til(302, 'TE', godta(sen(SAER)), godta(oppgjoer('P', [SAER]))) : x));
const DAGENE = [sier(oppgjoer('P', [DAGER], 'F1'), 1), sier(oppgjoer('P', [], 'F1'), 90)];
const kravet = (s: Sak, spor: 'vederlag' | 'frist' = 'vederlag') => { const k = s[spor]; return k && typeof k === 'object' ? [k.krevd, k.svar, k.enige] : k; };
/** Om forholdet gir rett, det partene er enige om, det som er avklart, summen, og om saken er åpen. */
const virkning = (s: Sak) => { const k = s.vederlag; return k && typeof k === 'object' ? [s.girRett, k.enige, k.avklart, k.sum, s.aapen] : k; };
export const SAKER: { navn: string; brev: ReturnType<typeof til>[]; se: (s: Sak) => unknown; venter: unknown }[] = [
  { navn: 'Beløpene er sagt før avkallet, så det er ikke noe å godta etterpå', brev: [...CODEX, til(303, 'BH', sier(sen(SAER), 'ja'))], se: (s) => [s.vederlag, s.frist], venter: [null, null] },
  { navn: 'Byggherren gjentar beløpene etter avkallet, og de 10 godtas', brev: GJENTATT, se: (s) => [kravet(s), s.frist], venter: [[{ P: null }, 10, 10], null] },
  { navn: '… og gir så opp innsigelsen. Enigheten om 900 fra før avkallet våkner ikke', brev: [...GJENTATT, til(303, 'BH', sier(sen(SAER), 'ja'))], se: kravet, venter: [{ P: null }, 900, null] },
  { navn: '… og totalentreprenøren kan godta de 900', brev: [...GJENTATT, til(303, 'BH', sier(sen(SAER), 'ja')), til(304, 'TE', godta(oppgjoer('P', [])))], se: kravet, venter: [{ P: null }, 900, 900] },
  { navn: 'Én dag blir ikke til 90 når innsigelsen etter 33.6.1 gis opp', brev: [paaberoper, TRE, til(210, 'BH', sier(X1, 'nei'), sier(sen(DAGER), 'nei'), ...DAGENE), til(215, 'TE', godta(oppgjoer('P', [], 'F1'))), til(220, 'TE', godta(X1)), til(301, 'BH', ...DAGENE), til(302, 'TE', godta(sen(DAGER)), godta(oppgjoer('P', [DAGER], 'F1'))), til(303, 'BH', sier(sen(DAGER), 'ja'))], se: (s) => kravet(s, 'frist'), venter: [{ P: null }, 90, null] },
  { navn: 'Avslaget godtas, og dagen etter beløpet byggherren hadde sagt sammen med avslaget (kryssprøven)', brev: [paaberoper, EN, til(210, 'BH', sier(X1, 'nei'), sier(oppgjoer('P', []), 200)), til(220, 'TE', godta(X1)), til(221, 'TE', godta(oppgjoer('P', [])))], se: (s) => [s.forholdet, s.vederlag, s.aapen], venter: ['enige om avslaget', null, false] },
  { navn: 'Byggherren har gjentatt avslaget, og det første godtas', brev: [paaberoper, EN, til(210, 'BH', sier(X1, 'nei')), til(215, 'BH', sier(X1, 'nei')), til(220, 'TE', godta(X1, 'b2'))], se: (s) => [s.forholdet, s.vederlag], venter: ['enige om avslaget', null] },
  { navn: 'Byggherren endrer 250 til 100. Kravet på 300 kommer ikke tilbake', brev: [...GODTATT, til(310, 'BH', sier(oppgjoer('P', []), 100))], se: kravet, venter: [{ P: null }, 100, null] },
  { navn: '… og er ikke avklart når byggherren så sier 300, som var krevd før avkallet', brev: [...GODTATT, til(310, 'BH', sier(oppgjoer('P', []), 100)), til(311, 'BH', sier(oppgjoer('P', []), 300))], se: kravet, venter: [{ P: null }, 300, null] },
  { navn: 'Et nytt avkall stryker også det som ble godtatt etter det første', brev: [...GODTATT, til(310, 'BH', sier(X1, 'nei')), til(312, 'TE', godta(X1)), til(320, 'BH', sier(X1, 'ja'))], se: (s) => [s.forholdet, s.vederlag], venter: ['godkjent', null] },
  { navn: 'Et eldre krav, sendt før avkallet, legges til etter at 250 er godtatt', brev: [...GODTATT, til(212, 'TE', { hva: 'krever', spor: 'vederlag', versjon: 'K0', poster: [{ id: 'P', krevd: 400, varsler: [A] }] })], se: (s) => [s.vederlag && typeof s.vederlag === 'object' && s.vederlag.versjon, kravet(s)], venter: ['K1', [{ P: null }, 250, 250]] },
  { navn: '… men er det siste kravet trukket, kommer ikke det forrige tilbake', brev: [paaberoper, EN, til(212, 'TE', { hva: 'krever', spor: 'vederlag', versjon: 'K2', poster: [{ id: 'P', krevd: 400, varsler: [A] }] }), til(215, 'TE', { hva: 'trekker', versjon: 'K2' })], se: kravet, venter: null },
  { navn: 'En godtatt innsigelse gjelder varselet, og avkallet stryker den ikke', brev: [paaberoper, EN, til(210, 'BH', sier(X1, 'nei'), sier(sen(A), 'nei')), til(215, 'TE', godta(sen(A))), til(220, 'TE', godta(X1)), til(301, 'TE', { hva: 'påberoper', versjon: 'X2' }, { hva: 'krever', spor: 'vederlag', versjon: 'K2', poster: [{ id: 'P', krevd: 300, varsler: [A] }] })], se: kravet, venter: [{ P: 300 }, null, 0] },
  { navn: 'Kravet trekkes. Et svar på det kan ikke godtas etterpå', brev: [paaberoper, EN, til(210, 'TE', { hva: 'trekker', versjon: 'K1' }), til(211, 'BH', sier(oppgjoer('P', []), 250)), til(212, 'TE', godta(oppgjoer('P', [])))], se: kravet, venter: null },
  { navn: 'Beløpet er sagt samme dag som avkallet. Det er strøket og må sies igjen', brev: [paaberoper, EN, til(210, 'BH', sier(X1, 'nei')), til(220, 'TE', godta(X1)), til(220, 'BH', sier(oppgjoer('P', []), 250)), til(221, 'TE', godta(oppgjoer('P', [])))], se: (s) => [s.forholdet, s.vederlag], venter: ['enige om avslaget', null] },
  { navn: 'Byggherren godkjenner forholdet samme dag som avslaget godtas. De sto ikke lenger ved avslaget, så kravet står', brev: [paaberoper, EN, til(210, 'BH', sier(X1, 'nei')), til(220, 'TE', godta(X1)), til(220, 'BH', sier(X1, 'ja'), sier(oppgjoer('P', []), 250))], se: (s) => [s.forholdet, kravet(s)], venter: ['godkjent', [{ P: 300 }, 250, null]] },
  { navn: '… og når byggherren sier det dagen etter, kan det godtas', brev: [paaberoper, EN, til(210, 'BH', sier(X1, 'nei')), til(220, 'TE', godta(X1)), til(221, 'BH', sier(X1, 'ja'), sier(oppgjoer('P', []), 250)), til(222, 'TE', godta(oppgjoer('P', [])))], se: (s) => [s.forholdet, kravet(s)], venter: ['godkjent', [{ P: null }, 250, 250]] },
  { navn: 'To kravposter og en frist. Bare Q godtas etter avkallet, så P og fristen er fortsatt strøket', brev: [paaberoper, TRE, ...AVKALL, til(301, 'BH', sier(X1, 'ja'), sier(oppgjoer('P', []), 500), sier(oppgjoer('Q', []), 60), sier(oppgjoer('P', [], 'F1'), 30)), til(302, 'TE', godta(oppgjoer('Q', [])))], se: (s) => [kravet(s), s.frist], venter: [[{ Q: null }, 60, 60], null] },
  { navn: 'Bare fristen godtas etter avkallet, så hele vederlagskravet er fortsatt strøket', brev: [paaberoper, TRE, ...AVKALL, til(301, 'BH', sier(X1, 'ja'), sier(oppgjoer('P', []), 500), sier(oppgjoer('P', [], 'F1'), 30)), til(302, 'TE', godta(oppgjoer('P', [], 'F1')))], se: (s) => [s.vederlag, kravet(s, 'frist')], venter: [null, [{ P: null }, 30, 30]] },
  { navn: 'Endringsordren omfatter saken. Avslaget var godtatt i en eldre e-post', brev: [paaberoper, EN, til(210, 'BH', sier(X1, 'nei'), sier(oppgjoer('P', []), 250)), til(215, 'TE', godta(oppgjoer('P', []))), til(301, 'BH', { hva: 'gir endringsordre', vederlag: 250 }), til(220, 'TE', godta(X1))], se: (s) => [s.forholdet, s.endringsordre, s.aapen], venter: ['avgjort i endringsordren', { vederlag: 250, frist: null }, false] },
  { navn: 'Bare 250 etter avkallet, uten ja til forholdet. Det godtas, men er ikke avklart, og saken er avsluttet', brev: [paaberoper, EN, ...AVKALL, til(301, 'BH', sier(oppgjoer('P', []), 250)), til(302, 'TE', godta(oppgjoer('P', [])))], se: virkning, venter: ['nei', 250, null, 0, false] },
  { navn: 'Fortsatt nei, men 250 subsidiært, og det godtas', brev: [paaberoper, EN, ...AVKALL, til(301, 'BH', sier(X1, 'nei'), sier(oppgjoer('P', []), 250)), til(302, 'TE', godta(oppgjoer('P', [])))], se: virkning, venter: ['nei', 250, null, 0, false] },
  { navn: '… og byggherren godkjenner så forholdet. De 250 er avklart uten et nytt brev om beløpet', brev: [paaberoper, EN, ...AVKALL, til(301, 'BH', sier(X1, 'nei'), sier(oppgjoer('P', []), 250)), til(302, 'TE', godta(oppgjoer('P', []))), til(310, 'BH', sier(X1, 'ja'))], se: virkning, venter: ['ja', 250, 250, 250, true] },
  { navn: 'Ja til forholdet og 250, og det godtas', brev: GODTATT, se: virkning, venter: ['ja', 250, 250, 250, true] },
  { navn: 'To like svar samme dag er ett svar', brev: [paaberoper, EN, til(202, 'BH', sier(oppgjoer('P', []), 60)), til(202, 'BH', sier(oppgjoer('P', []), 60)), til(203, 'TE', godta(oppgjoer('P', []), 'b2'))], se: kravet, venter: [{ P: 300 }, 60, 60] },
];
const ord = (x: unknown) => JSON.stringify(x);
if (process.argv[1] === import.meta.filename) {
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
  let ok = 0;
  for (const r of SAKER) {
    const s = r.brev.flatMap(({ dag, fra, s }, i) => s.map((x) => ({ ...x, dag, fra, brev: `b${i}` }) as Setning));
    const fikk = [s, [...s].reverse()].map((x) => ord(r.se(sak(x))));
    if (fikk.every((x) => x === ord(r.venter))) ok++; else console.log(`  (hele saken) ${r.navn}: venter ${ord(r.venter)}, fikk ${[...new Set(fikk)].join(' og ')}`);
  }
  console.log(`modellen.ts: ${ok} av ${SAKER.length} moteksempler for hele saken som ventet`);
  if (ok !== SAKER.length) process.exitCode = 1;
}
