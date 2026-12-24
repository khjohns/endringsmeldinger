// Fasiten for forholdet, trekk og lukking, skrevet før modellen for hele saken (#3462). Svarene er lest av vedtakene.
// Beløp i tusen kroner, dager som måned ganger 100 pluss dag (220 er 20. februar).
import type { Sagt, Sak, Utsagn } from './utsagn.ts';

type Kort = [forholdet: Sak['forholdet'], vederlag: null | [string, number | null, number | null], aapen: boolean, frist?: [string, number | null, number | null]];
export interface Rad {
  nr: number; navn: string; kilde: string; brev: Utsagn[];
  /** `null`: ikke vedtatt. To svar: vedtakene gir ulikt svar etter når brevet legges til. */
  vedtak: Kort[] | null;
  /** Det hypotesen i bestillingen gir, når det er noe annet enn vedtaket. */
  hypotesen?: Kort;
  /** Det modellen bør svare når det ikke er vedtatt. Uten: som hypotesen. */
  modellen?: Kort;
  merknad?: string;
}
const X = (versjon: string): Sagt => ({ hva: 'påberoper', versjon });
const K = (versjon: string, beloep: number): Sagt => ({ hva: 'krever', spor: 'vederlag', versjon, poster: [{ id: 'P', krevd: beloep, varsler: [`34.1.2:${versjon}`] }] });
const F = (versjon: string, beloep: number): Sagt => ({ hva: 'krever', spor: 'frist', versjon, poster: [{ id: 'P', krevd: beloep, varsler: [`33.4:${versjon}`] }] });
const trekker = (versjon: string): Sagt => ({ hva: 'trekker', versjon });
const om = (versjon: string, svar: 'ja' | 'nei' | 'frafaller'): Sagt => ({ hva: 'svarer', om: { forholdet: versjon }, svar });
const svar = (versjon: string, beloep: number): Sagt => ({ hva: 'svarer', om: { versjon, post: 'P', forutsetter: [] }, svar: beloep });
const TO_POSTER: Sagt = { hva: 'krever', spor: 'vederlag', versjon: 'K1', poster: [{ id: 'P', krevd: 200, varsler: ['34.1.2:K1'] }, { id: 'Q', krevd: 100, varsler: ['34.1.2:K1'] }] };
const svarQ = (versjon: string, beloep: number): Sagt => ({ hva: 'svarer', om: { versjon, post: 'Q', forutsetter: [] }, svar: beloep });
const godtarNei = (versjon: string, svaret?: string): Sagt => ({ hva: 'godtar', om: { forholdet: versjon }, ...(svaret ? { svaret } : {}) });
const godtar = (versjon: string): Sagt => ({ hva: 'godtar', om: { versjon, post: 'P', forutsetter: [] } });
const avBH = (s: Sagt) => s.hva === 'svarer' || s.hva === 'gir endringsordre';
/** Hvert brev får id-en `b` og nummeret i lista. */
const brev = (...b: [dag: number, ...Sagt[]][]): Utsagn[] => b.flatMap(([dag, ...s], i) => s.map((x) => ({ ...x, fra: avBH(x) ? 'BH' : 'TE', dag, brev: `b${i}` }) as Utsagn));

const AKSEPT: [number, ...Sagt[]][] = [[110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei')], [220, godtarNei('X1')]];
const LUKKET: Kort = ['enige om avslaget', null, false];

export const FASIT: Rad[] = [
  { nr: 1, navn: 'Avslaget godtas', kilde: 'OV-U144 punkt 2, SL-10', brev: brev(...AKSEPT), vedtak: [LUKKET] },
  { nr: 2, navn: 'Byggherren sier ja til forholdet etterpå', kilde: 'OV-U146 punkt 2, SL-13', brev: brev(...AKSEPT, [301, om('X1', 'ja')]), vedtak: [['godkjent', null, true], ['godkjent', ['K1', null, null], true]], hypotesen: ['godkjent', ['K1', null, null], true], merknad: 'Det andre svaret er når aksepten legges til sist: «Gjelder svaret forholdet, faller ingen krav bort» (OV-U146 punkt 1)' },
  { nr: 3, navn: 'Byggherren sier ja til forholdet og 250', kilde: 'OV-U146 punkt 1 og 2, SL-12', brev: brev(...AKSEPT, [301, om('X1', 'ja'), svar('K1', 250)]), vedtak: [['godkjent', ['K1', 250, null], true], ['godkjent', null, true]], hypotesen: ['godkjent', ['K1', 250, null], true], merknad: 'Det første svaret når aksepten legges til sist, det andre når den legges til først' },
  { nr: 4, navn: 'Byggherren svarer bare på vederlaget', kilde: 'OV-U146 punkt 1, SL-25', brev: brev([110, X('X1')], [201, K('K1', 300), F('F1', 20)], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, svar('K1', 250)]), vedtak: [['enige om avslaget', ['K1', 250, null], true], LUKKET], hypotesen: LUKKET, merknad: 'Som rad 3' },
  { nr: 5, navn: 'Kravet er sendt etter aksepten, uten en ny påberopelse', kilde: 'OV-U144 punkt 4, OV-U147, SL-03, SL-11 og SL-27', brev: brev([110, X('X1')], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, K('K1', 300)]), vedtak: [['enige om avslaget', ['K1', null, null], true]], hypotesen: LUKKET },
  { nr: 6, navn: 'Kravet er sendt samme dag som aksepten', kilde: 'SL-08', brev: brev([110, X('X1')], [210, om('X1', 'nei')], [220, godtarNei('X1')], [220, K('K1', 300)]), vedtak: [LUKKET], merknad: 'SL-08 gjelder aksepten lagt til sist. Den motsatte rekkefølgen er ikke uttrykkelig avgjort' },
  { nr: 7, navn: 'På nytt, med et nytt krav', kilde: 'OV-U144 punkt 3, SL-01', brev: brev(...AKSEPT, [301, X('X2'), K('K2', 300)]), vedtak: [['venter på svar', ['K2', null, null], true]] },
  { nr: 8, navn: 'På nytt, uten et nytt krav', kilde: 'OV-U144 punkt 3, SL-05', brev: brev(...AKSEPT, [301, X('X2')]), vedtak: [['venter på svar', null, true]] },
  { nr: 9, navn: 'Påberopelsen trekkes og sendes på nytt', kilde: 'OV-U144 punkt 2 og 3, SL-04', brev: brev([110, X('X1')], [201, K('K1', 300)], [310, trekker('X1')], [312, X('X2')]), vedtak: [['venter på svar', null, true]] },
  { nr: 10, navn: 'Påberopelsen trekkes etter et ja', kilde: 'KA-U51 punkt 4, SL-38', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'ja')], [310, trekker('X1')]), vedtak: [['trukket', null, false]] },
  { nr: 11, navn: 'Bare kravet trekkes, og et nytt sendes', kilde: 'OV-U144 punkt 3, SL-19', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei')], [310, trekker('K1')], [312, K('K2', 250)]), vedtak: [['avslått', ['K2', null, null], true]] },
  { nr: 12, navn: 'Enighet, aksept, på nytt og ja', kilde: 'OV-U144 punkt 3, SL-20', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei'), svar('K1', 200)], [215, godtar('K1')], [220, godtarNei('X1')], [301, X('X2')], [310, om('X2', 'ja')]), vedtak: [['godkjent', null, true]], merknad: 'Usikkert når aksepten legges til sist: OV-U146 punkt 1 sier ikke om den også gjelder et svar på en ny påberopelse' },
  { nr: 13, navn: 'Enighet, aksept og ja', kilde: 'OV-U146 punkt 2', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei'), svar('K1', 200)], [215, godtar('K1')], [220, godtarNei('X1')], [301, om('X1', 'ja')]), vedtak: [['godkjent', null, true], ['godkjent', ['K1', 200, 200], true]], hypotesen: ['godkjent', ['K1', 200, 200], true], merknad: 'Det andre svaret er når aksepten legges til sist: «Gjelder svaret forholdet, faller ingen krav bort» (OV-U146 punkt 1). OV-U143 verner også enigheten' },
  { nr: 14, navn: 'Aksepten gjelder det første avslaget', kilde: 'OV-U146 punkt 1, #3449', brev: brev([1002, X('X1')], [1005, om('X1', 'nei')], [1007, godtarNei('X1')], [1010, X('X2')], [1011, om('X2', 'nei')]), vedtak: [['avslått', null, true]] },
  { nr: 15, navn: 'Et ja mellom aksepten og den nye påberopelsen', kilde: 'GR-U40 punkt 2, #3448 spørsmål 2', brev: brev([1002, X('X1')], [1005, om('X1', 'nei')], [1007, godtarNei('X1')], [1009, om('X1', 'ja')], [1010, X('X2')]), vedtak: [['venter på svar', null, true]] },
  { nr: 16, navn: 'Avslaget godtas etter en utfylt påberopelse', kilde: 'KA-U92', brev: brev([1002, X('X1')], [1003, K('K1', 100)], [1005, om('X1', 'nei')], [1008, X('X2')], [1009, godtarNei('X1')]), vedtak: [LUKKET], hypotesen: ['venter på svar', null, true] },
  { nr: 17, navn: 'Påberopelsen utfylles mens saken er åpen', kilde: 'GR-U40 punkt 5, GR-U34 punkt 14', brev: brev([1002, X('X1')], [1003, K('K1', 100)], [1005, om('X1', 'nei'), svar('K1', 60)], [1008, X('X2')]), vedtak: [['venter på svar', ['K1', 60, null], true]], hypotesen: ['venter på svar', null, true] },
  { nr: 18, navn: 'Kravet og svaret står når forholdet påberopes på nytt', kilde: '#3450, OV-U144 punkt 4', brev: brev([1002, X('X1')], [1005, om('X1', 'nei')], [1007, godtarNei('X1')], [1008, K('K1', 50)], [1009, svar('K1', 20)], [1010, X('X2')]), vedtak: [['venter på svar', ['K1', 20, null], true]], hypotesen: ['venter på svar', null, true] },
  { nr: 19, navn: 'Ja og så nei etter aksepten', kilde: 'SL-36', brev: brev(...AKSEPT, [301, om('X1', 'ja')], [310, om('X1', 'nei')]), vedtak: [['avslått', null, true], ['avslått', ['K1', null, null], true]], hypotesen: ['avslått', ['K1', null, null], true], merknad: 'Det andre svaret er når aksepten legges til sist: «Gjelder svaret forholdet, faller ingen krav bort» (OV-U146 punkt 1)' },
  { nr: 20, navn: 'Nei en gang til etter aksepten', kilde: 'SL-37', brev: brev(...AKSEPT, [301, om('X1', 'nei')]), vedtak: [LUKKET], merknad: 'SL-37 gjelder aksepten lagt til først. Den motsatte rekkefølgen er ikke uttrykkelig avgjort' },
  { nr: 21, navn: 'Byggherren hadde alt sagt ja', kilde: 'OV-U143', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei')], [215, om('X1', 'ja')], [220, godtarNei('X1', 'b2')]), vedtak: [['godkjent', ['K1', null, null], true]] },
  { nr: 22, navn: 'Ja til en påberopelse som er trukket', kilde: 'OV-U146 punkt 2, SL-26', brev: brev([110, X('X1')], [201, K('K1', 300)], [310, trekker('X1')], [312, om('X1', 'ja')]), vedtak: [['trukket', null, false]] },
  { nr: 23, navn: 'Byggherren frafaller pålegget', kilde: 'OV-U147, SL-39', brev: brev(...AKSEPT, [301, om('X1', 'frafaller')]), vedtak: [['frafalt', null, true], ['frafalt', ['K1', null, null], true]], hypotesen: ['frafalt', ['K1', null, null], true], merknad: 'Det andre svaret er når aksepten legges til sist: «Gjelder svaret forholdet, faller ingen krav bort» (OV-U146 punkt 1)' },
  { nr: 24, navn: 'Et svar på en erstattet versjon', kilde: '#3481, tilfelle 1', brev: brev([1001, X('X1')], [1003, K('K1', 125)], [1004, svar('K1', 100)], [1006, svar('K1', 110)], [1009, K('K2', 150)]), vedtak: [['venter på svar', ['K2', null, null], true]] },
  { nr: 25, navn: 'Et svar og en enighet fra før kravet falt bort', kilde: '#3448, tilfelle 1, og #3481, tilfelle 2', brev: brev([1001, X('X1')], [1003, K('K1', 125)], [1004, svar('K1', 100)], [1005, om('X1', 'nei')], [1005, godtar('K1')], [1006, godtarNei('X1')]), vedtak: [LUKKET] },
  { nr: 26, navn: 'Kravet etter aksepten trekkes', kilde: 'OV-U147, SL-28', brev: brev([110, X('X1')], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, K('K1', 300)], [310, trekker('K1')]), vedtak: [LUKKET] },
  { nr: 27, navn: 'Totalentreprenøren angrer samme dag', kilde: 'ikke vedtatt. SL-08 gjelder et krav uten en ny påberopelse', brev: brev(...AKSEPT, [220, X('X2'), K('K2', 300)]), vedtak: null, hypotesen: ['venter på svar', ['K2', null, null], true] },
  { nr: 28, navn: 'Byggherren godtar kravet', kilde: 'KA-U88 punkt 1', brev: brev([110, X('X1')], [201, K('K1', 300)], [205, om('X1', 'ja'), svar('K1', 300)]), vedtak: [['godkjent', ['K1', 300, 300], true]] },
  // Rad 30 til 37 prøver B: hva skjer med det partene sier etter at avslaget er godtatt? Skrevet før modellen ble endret.
  { nr: 30, navn: 'Totalentreprenøren godtar byggherrens beløp etter aksepten', kilde: 'ikke vedtatt', brev: brev(...AKSEPT, [301, om('X1', 'ja'), svar('K1', 250)], [305, godtar('K1')]), vedtak: null, modellen: ['godkjent', ['K1', 250, 250], true], merknad: 'Det siste totalentreprenøren selv har sagt om kravet, er at de godtar 250' },
  { nr: 31, navn: 'Byggherren godtar hele kravet etter aksepten', kilde: 'OV-U146 punkt 1 og 2', brev: brev(...AKSEPT, [301, om('X1', 'ja'), svar('K1', 300)]), vedtak: [['godkjent', ['K1', 300, 300], true], ['godkjent', null, true]], merknad: 'Som rad 3' },
  { nr: 32, navn: 'Et beløp fra før aksepten godtas etter byggherrens ja', kilde: 'ikke vedtatt', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei'), svar('K1', 200)], [220, godtarNei('X1')], [301, om('X1', 'ja')], [302, godtar('K1')]), vedtak: null, modellen: ['godkjent', ['K1', 200, 200], true], merknad: 'Byggherren har ikke sagt noe annet enn 200' },
  { nr: 33, navn: 'Beløpet og avslaget godtas samme dag', kilde: 'OV-U144 punkt 2, som SL-08', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei'), svar('K1', 200)], [220, godtarNei('X1'), godtar('K1')]), vedtak: [LUKKET] },
  { nr: 34, navn: 'Beløpet godtas etter aksepten, uten at byggherren har sagt ja til forholdet', kilde: 'ikke vedtatt', brev: brev(...AKSEPT, [301, svar('K1', 250)], [302, godtar('K1')]), vedtak: null, modellen: ['enige om avslaget', ['K1', 250, 250], true], merknad: 'Som rad 5: Kravet står, men forholdet er fortsatt avslått' },
  { nr: 35, navn: 'Bare den ene kravposten godtas etter aksepten', kilde: 'ikke vedtatt', brev: brev([110, X('X1')], [201, TO_POSTER], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, om('X1', 'ja'), svar('K1', 150), svarQ('K1', 50)], [302, godtar('K1')]), vedtak: null, modellen: ['godkjent', ['K1', 150, 150], true], merknad: 'Den andre kravposten er ikke nevnt av totalentreprenøren og er fortsatt frafalt' },
  { nr: 36, navn: 'Et svar på det gamle kravet godtas etter et nytt krav', kilde: 'KA-U88 punkt 8', brev: brev(...AKSEPT, [301, X('X2'), K('K2', 280)], [302, svar('K1', 250)], [303, godtar('K1')]), vedtak: [['venter på svar', ['K2', null, null], true]] },
  { nr: 37, navn: 'Beløpet godtas, og så trekkes påberopelsen', kilde: 'KA-U51 punkt 3 og 4', brev: brev([110, X('X1')], [201, K('K1', 300)], [205, om('X1', 'ja'), svar('K1', 250)], [206, godtar('K1')], [310, trekker('X1')]), vedtak: [['trukket', null, false]] },
  { nr: 38, navn: 'Et beløp godtas etter at påberopelsen er trukket', kilde: 'OV-U146 punkt 2, SL-26', brev: brev([110, X('X1')], [201, K('K1', 300)], [310, trekker('X1')], [311, svar('K1', 250)], [312, godtar('K1')]), vedtak: [['trukket', null, false]], merknad: 'Lagt til etter at prøven fant det' },
  // Rad 39 til 44 er moteksemplene fra Codex, og det verste vi fant for B.
  { nr: 39, navn: 'Den nye påberopelsen trekkes samme dag', kilde: 'KA-U51 punkt 4', brev: brev(...AKSEPT, [301, X('X2'), K('K2', 200)], [301, trekker('X2')]), vedtak: [['trukket', null, false]] },
  { nr: 40, navn: 'Et trekk i en e-post er dokumentasjon', kilde: 'OV-U123 punkt 3 og 4, SL-21', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'ja')], [310, trekker('X1')]).map((u) => (u.hva === 'trekker' ? { ...u, utenfor: true } : u)), vedtak: [['godkjent', ['K1', null, null], true]] },
  { nr: 41, navn: 'Byggherren svarer 0 på det frafalte kravet', kilde: 'OV-U146 punkt 1, SL-25', brev: brev(...AKSEPT, [301, svar('K1', 0)]), vedtak: [['enige om avslaget', ['K1', 0, null], true], LUKKET], merknad: 'Som rad 4' },
  { nr: 42, navn: 'Byggherren endrer beløpet etter at det er godtatt', kilde: 'ikke vedtatt', brev: brev(...AKSEPT, [301, om('X1', 'ja'), svar('K1', 250)], [302, godtar('K1')], [310, svar('K1', 100)]), vedtak: null, modellen: ['godkjent', ['K1', 100, null], true], merknad: 'Det verste for B: Kravet på 300 står igjen, men totalentreprenøren har bare sagt 250 etter aksepten' },
  { nr: 43, navn: 'Avslaget godtas samme dag som påberopelsen utfylles', kilde: 'ikke vedtatt. KA-U92 gjelder en utfylling før aksepten', brev: brev([1002, X('X1')], [1003, K('K1', 100)], [1005, om('X1', 'nei')], [1009, X('X2')], [1009, godtarNei('X1')]), vedtak: null, modellen: ['venter på svar', null, true], merknad: 'Sier ikke brevet hvilken påberopelse som er gitt opp, er det den som var sendt før den dagen' },
  { nr: 44, navn: '… og godtakelsen sier at den også gjelder utfyllingen', kilde: 'KA-U92', brev: brev([1002, X('X1')], [1003, K('K1', 100)], [1005, om('X1', 'nei')], [1009, X('X2')], [1009, { ...godtarNei('X1'), oppgir: 'X2' } as Sagt]), vedtak: [LUKKET], hypotesen: ['venter på svar', null, true] },
  { nr: 29, navn: 'Totalentreprenøren godtar svaret', kilde: 'KA-U88 punkt 6 og 7', brev: brev([110, X('X1')], [201, K('K1', 300), F('F1', 20)], [205, om('X1', 'nei'), svar('K1', 250)], [206, godtar('K1')]), vedtak: [['avslått', ['K1', 250, 250], true, ['F1', null, null]]] },
];
