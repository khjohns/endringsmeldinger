// Kravposter uten et fast beløp: fasiten fra OV-U115 og svaret fra oppdragsgiver 24.12 om punkt 34.4 (#3462). Skrevet før modellen ble endret.
//   node oppgjoeret.ts
import type { Varsel } from './format.ts';
import { gyldige, kravet, posten, sak, stryk } from './saken.ts';
import type { Oppgjoer, Post, Sagt, Utsagn } from './utsagn.ts';

const P = (krevd: Oppgjoer, ...varsler: Varsel[]): Post => ({ id: 'P', krevd, varsler: varsler.length ? varsler : ['34.1.2:A'] });
const krever = (...poster: Post[]): Sagt => ({ hva: 'krever', spor: 'vederlag', versjon: 'K1', poster });
const svar = (verdi: Oppgjoer | 'krever tilbud', post = 'P', ...forutsetter: Varsel[]): Sagt => ({ hva: 'svarer', om: { versjon: 'K1', post, ...(typeof verdi === 'number' ? { forutsetter } : {}) }, svar: verdi });
const godtar = (post = 'P'): Sagt => ({ hva: 'godtar', om: { versjon: 'K1', post } });
const nei = (varsel: Varsel): Sagt => ({ hva: 'svarer', om: { varsel }, svar: 'nei' });
const godtarNei = (varsel: Varsel): Sagt => ({ hva: 'godtar', om: { varsel } });
const A = '34.1.2:A', S = '34.1.3:A', J = '34.3.3:A', R = '34.4:A';
/** `P`: hvordan kravposten er avklart, eller `null`. `sum` og `uten`: summen av det som er avklart, og kravpostene uten beløp. `uavklart`: kravpostene som ikke er avklart. */
const RADER: { nr: string; navn: string; kilde: string; brev: Sagt[][]; P: Oppgjoer | null; sum?: number; uten?: string[]; uavklart?: string[] }[] = [
  { nr: 'O1', navn: 'Begge sier regningsarbeid', kilde: 'OV-U115 punkt 13 og 25', brev: [[krever(P('regningsarbeid'))], [svar('regningsarbeid')]], P: 'regningsarbeid', sum: 0, uten: ['P'] },
  { nr: 'O2', navn: 'Fast sum er krevd, og byggherren mener enhetspriser', kilde: 'punkt 24', brev: [[krever(P(100))], [svar('enhetspriser')]], P: null, sum: 0, uavklart: ['P'] },
  { nr: 'O3', navn: '… og det godtas', kilde: 'punkt 15', brev: [[krever(P(100))], [svar('enhetspriser')], [godtar()]], P: 'enhetspriser', sum: 0, uten: ['P'] },
  { nr: 'O4', navn: 'Regningsarbeid er krevd, og byggherren tilbyr 80', kilde: 'ikke vedtatt. Følger av definisjonene. Punkt 5a gjelder et krav om tilbud', brev: [[krever(P('regningsarbeid'))], [svar(80)]], P: null },
  { nr: 'O5', navn: '… og det godtas', kilde: 'ikke vedtatt. Følger av definisjonene, som punkt 16 om uttrykkelig enighet. Om det kan sendes, er noe annet', brev: [[krever(P('regningsarbeid'))], [svar(80)], [godtar()]], P: 80, sum: 80, uten: [] },
  { nr: 'O6', navn: 'Byggherren krever et tilbud, og svaret godtas', kilde: 'punkt 5a og 25', brev: [[krever(P('regningsarbeid'))], [svar('krever tilbud')], [godtar()]], P: null },
  { nr: 'O7', navn: 'Byggherren var enig, og krever så et tilbud', kilde: 'punkt 5a', brev: [[krever(P('regningsarbeid'))], [svar('regningsarbeid')], [svar('krever tilbud')]], P: null },
  { nr: 'O8', navn: 'En fast sum og et regningsarbeid', kilde: 'punkt 13', brev: [[krever(P(100), { ...P('regningsarbeid'), id: 'Q', anslag: 500 })], [svar(100), svar('regningsarbeid', 'Q')]], P: 100, sum: 100, uten: ['Q'] },
  { nr: 'O9', navn: 'Anslaget er en opplysning', kilde: 'punkt 2 og 19', brev: [[krever({ ...P('regningsarbeid'), anslag: 500 })], [svar('regningsarbeid')]], P: 'regningsarbeid', sum: 0, uten: ['P'] },
  { nr: 'O10', navn: 'Varselet etter 34.1.3 kom for sent, og det er ikke godtatt', kilde: 'punkt 23', brev: [[krever(P('regningsarbeid', S))], [nei(S), svar('regningsarbeid')]], P: null },
  { nr: 'O11', navn: '… og det er godtatt', kilde: 'punkt 23: Standpunktet til oppgjørsformen står, og løsningen regner ikke ut begrensningen', brev: [[krever(P('regningsarbeid', S))], [nei(S), svar('regningsarbeid')], [godtarNei(S)]], P: 'regningsarbeid', sum: 0, uten: ['P'] },
  { nr: 'O12', navn: 'En fast sum må derimot oppgis for det tilfellet', kilde: 'OV-U115 punkt 23 om beløpet, og oppdragsgiver 24.12', brev: [[krever(P(100, S))], [nei(S), svar(100)], [godtarNei(S)]], P: null },
  { nr: 'O13', navn: 'Varselet etter 34.3.3 er godtatt som for sent', kilde: 'punkt 23, som O11', brev: [[krever(P('justerte enhetspriser', J))], [nei(J), svar('justerte enhetspriser')], [godtarNei(J)]], P: 'justerte enhetspriser' },
  { nr: 'O14', navn: 'Varselet etter 34.1.2 er godtatt som for sent', kilde: 'punkt 34.1.2', brev: [[krever(P('regningsarbeid', A))], [nei(A), svar('regningsarbeid')], [godtarNei(A)]], P: 0, sum: 0, uten: [] },
  { nr: 'O15', navn: '«For sent» etter 34.4 er en merknad', kilde: 'oppdragsgiver 24.12. Endrer punkt 25', brev: [[krever(P('regningsarbeid', R))], [nei(R), svar('regningsarbeid')]], P: 'regningsarbeid' },
  { nr: 'O16', navn: 'Byggherren sier to ulike oppgjørsformer samme dag', kilde: 'utkast 9 punkt 4', brev: [[krever(P('regningsarbeid'))], [svar('regningsarbeid'), svar('enhetspriser')]], P: null },
  { nr: 'O17', navn: 'Vanlige og justerte enhetspriser er ikke det samme', kilde: 'punkt 19 og 23', brev: [[krever(P('justerte enhetspriser', J))], [svar('enhetspriser')]], P: null },
  { nr: 'O18', navn: 'Fast sum, enhetspriser og regningsarbeid, og alt er godtatt', kilde: 'OV-U115 punkt 13, 19 og 25', brev: [[krever(P(100), { ...P('enhetspriser'), id: 'Q', anslag: 200 }, { ...P('regningsarbeid'), id: 'R', anslag: 300 })], [svar(100), svar('enhetspriser', 'Q'), svar('regningsarbeid', 'R')]], P: 100, sum: 100, uten: ['Q', 'R'] },
  { nr: 'O19', navn: '… og byggherren har ikke svart på den ene', kilde: 'oppdragsgiver 24.12: Hver kravpost avklares for seg. Endrer punkt 25', brev: [[krever(P(100), { ...P('enhetspriser'), id: 'Q', anslag: 200 }, { ...P('regningsarbeid'), id: 'R', anslag: 300 })], [svar(100), svar('regningsarbeid', 'R')]], P: 100, sum: 100, uten: ['R'], uavklart: ['Q'] },
  { nr: 'O20', navn: 'Byggherren mener enhetspriser, og det godtas mens innsigelsen er åpen. Så godtas også innsigelsen', kilde: 'punkt 23, som O11', brev: [[krever(P('regningsarbeid', S))], [nei(S), svar('enhetspriser')], [godtar()], [godtarNei(S)]], P: 'enhetspriser', sum: 0, uten: ['P'] },
];
/** Forholdet er godkjent, så det partene er enige om, er avklart. */
const GODKJENT: Utsagn[] = [{ hva: 'påberoper', versjon: 'X', fra: 'TE', dag: 0, brev: 'X' }, { hva: 'svarer', om: { forholdet: 'X' }, svar: 'ja', fra: 'BH', dag: 0, brev: 'Y' }];
let feil = 0;
for (const r of RADER) {
  const s = stryk(gyldige([...GODKJENT, ...r.brev.flatMap((b, i) => b.map((x) => ({ ...x, fra: x.hva === 'svarer' ? 'BH' : 'TE', dag: i + 1, brev: `b${i}` }) as Utsagn))]));
  const k = kravet(s, 'vederlag'), v = sak(s).vederlag;
  const felt = v && typeof v === 'object' ? v : null;
  const fikk = [k && typeof k === 'object' ? posten(s, 'K1', k.poster[0]).avklart : 'ikke noe krav', r.sum === undefined ? null : felt?.sum, r.uten && felt?.utenBeloep, r.uavklart && felt?.uenige];
  const venter = [r.P, r.sum ?? null, r.uten, r.uavklart];
  if (JSON.stringify(fikk) !== JSON.stringify(venter)) { feil++; console.log(`  ${r.nr} ${r.navn}: venter ${JSON.stringify(venter)}, fikk ${JSON.stringify(fikk)}`); }
}
console.log(`oppgjøret: ${RADER.length - feil} av ${RADER.length} som i fasiten`);
if (feil) process.exitCode = 1;
