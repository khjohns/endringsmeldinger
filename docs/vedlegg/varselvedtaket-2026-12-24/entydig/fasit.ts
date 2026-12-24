// Fasiten for forholdet, trekk og lukking, skrevet før modellen for hele saken (#3462). Svarene er lest av vedtakene.
// Beløp i tusen kroner, dager som måned ganger 100 pluss dag (220 er 20. februar).
import type { Sagt, Sak, Utsagn } from './utsagn.ts';

/** Beløpet til slutt er det partene er enige om, hvis forholdet gir rett. */
type Kort = [forholdet: Sak['forholdet'], vederlag: null | [string, number | null, number | null], aapen: boolean, frist?: [string, number | null, number | null]];
export interface Rad {
  nr: number; navn: string; kilde: string; brev: Utsagn[];
  /** Det vedtakene og svarene fra oppdragsgiver 24.12 gir. */
  venter: Kort;
  /** Beløpet som er avklart, summen, og dagene som regnes med i fristen, når raden prøver det. */
  virkning?: [avklart: number | null, sum: number | null, iFristen: number | null];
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
const ORDRE: Sagt = { hva: 'gir endringsordre', vederlag: 250 }, VARSEL: Sagt = { hva: 'varsler', varsel: '34.1.2:V1' };
const XV: Sagt = { hva: 'påberoper', versjon: 'X1', varsler: ['32.2:V'] }, sen = (svar: 'ja' | 'nei'): Sagt => ({ hva: 'svarer', om: { varsel: '32.2:V' }, svar });
const AVGJORT: Kort = ['avgjort i endringsordren', null, false];
const LUKKET: Kort = ['enige om avslaget', null, false];

export const FASIT: Rad[] = [
  { nr: 1, navn: 'Avslaget godtas', kilde: 'OV-U144 punkt 2, SL-10', brev: brev(...AKSEPT), venter: LUKKET },
  { nr: 2, navn: 'Byggherren sier ja til forholdet etterpå', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev(...AKSEPT, [301, om('X1', 'ja')]), venter: ['godkjent', null, true] },
  { nr: 3, navn: 'Byggherren sier ja til forholdet og 250', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev(...AKSEPT, [301, om('X1', 'ja'), svar('K1', 250)]), venter: ['godkjent', null, true] },
  { nr: 4, navn: 'Byggherren svarer bare på vederlaget', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev([110, X('X1')], [201, K('K1', 300), F('F1', 20)], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, svar('K1', 250)]), venter: LUKKET },
  { nr: 5, navn: 'Kravet er sendt etter aksepten, uten en ny påberopelse', kilde: 'OV-U144 punkt 4, OV-U147, SL-03, SL-11 og SL-27', brev: brev([110, X('X1')], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, K('K1', 300)]), venter: ['enige om avslaget', ['K1', null, null], true] },
  { nr: 6, navn: 'Kravet er sendt samme dag som aksepten', kilde: 'SL-08', brev: brev([110, X('X1')], [210, om('X1', 'nei')], [220, godtarNei('X1')], [220, K('K1', 300)]), venter: LUKKET, merknad: 'SL-08 gjelder aksepten lagt til sist. Den motsatte rekkefølgen er ikke uttrykkelig avgjort' },
  { nr: 7, navn: 'På nytt, med et nytt krav', kilde: 'OV-U144 punkt 3, SL-01', brev: brev(...AKSEPT, [301, X('X2'), K('K2', 300)]), venter: ['venter på svar', ['K2', null, null], true] },
  { nr: 8, navn: 'På nytt, uten et nytt krav', kilde: 'OV-U144 punkt 3, SL-05', brev: brev(...AKSEPT, [301, X('X2')]), venter: ['venter på svar', null, true] },
  { nr: 9, navn: 'Påberopelsen trekkes og sendes på nytt', kilde: 'OV-U144 punkt 2 og 3, SL-04', brev: brev([110, X('X1')], [201, K('K1', 300)], [310, trekker('X1')], [312, X('X2')]), venter: ['venter på svar', null, true] },
  { nr: 10, navn: 'Påberopelsen trekkes etter et ja', kilde: 'KA-U51 punkt 4, SL-38', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'ja')], [310, trekker('X1')]), venter: ['trukket', null, false] },
  { nr: 11, navn: 'Bare kravet trekkes, og et nytt sendes', kilde: 'OV-U144 punkt 3, SL-19', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei')], [310, trekker('K1')], [312, K('K2', 250)]), venter: ['avslått', ['K2', null, null], true] },
  { nr: 12, navn: 'Enighet, aksept, på nytt og ja', kilde: 'OV-U144 punkt 3, SL-20', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei'), svar('K1', 200)], [215, godtar('K1')], [220, godtarNei('X1')], [301, X('X2')], [310, om('X2', 'ja')]), venter: ['godkjent', null, true], merknad: 'Usikkert når aksepten legges til sist: OV-U146 punkt 1 sier ikke om den også gjelder et svar på en ny påberopelse' },
  { nr: 13, navn: 'Enighet, aksept og ja', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei'), svar('K1', 200)], [215, godtar('K1')], [220, godtarNei('X1')], [301, om('X1', 'ja')]), venter: ['godkjent', null, true] },
  { nr: 14, navn: 'Aksepten gjelder det første avslaget', kilde: 'OV-U146 punkt 1, #3449', brev: brev([1002, X('X1')], [1005, om('X1', 'nei')], [1007, godtarNei('X1')], [1010, X('X2')], [1011, om('X2', 'nei')]), venter: ['avslått', null, true] },
  { nr: 15, navn: 'Et ja mellom aksepten og den nye påberopelsen', kilde: 'GR-U40 punkt 2, #3448 spørsmål 2', brev: brev([1002, X('X1')], [1005, om('X1', 'nei')], [1007, godtarNei('X1')], [1009, om('X1', 'ja')], [1010, X('X2')]), venter: ['venter på svar', null, true] },
  { nr: 16, navn: 'Avslaget godtas etter en utfylt påberopelse', kilde: 'KA-U92', brev: brev([1002, X('X1')], [1003, K('K1', 100)], [1005, om('X1', 'nei')], [1008, X('X2')], [1009, godtarNei('X1')]), venter: LUKKET },
  { nr: 17, navn: 'Påberopelsen utfylles mens saken er åpen', kilde: 'GR-U40 punkt 5, GR-U34 punkt 14', brev: brev([1002, X('X1')], [1003, K('K1', 100)], [1005, om('X1', 'nei'), svar('K1', 60)], [1008, X('X2')]), venter: ['venter på svar', ['K1', 60, null], true] },
  { nr: 18, navn: 'Kravet og svaret står når forholdet påberopes på nytt', kilde: '#3450, OV-U144 punkt 4', brev: brev([1002, X('X1')], [1005, om('X1', 'nei')], [1007, godtarNei('X1')], [1008, K('K1', 50)], [1009, svar('K1', 20)], [1010, X('X2')]), venter: ['venter på svar', ['K1', 20, null], true] },
  { nr: 19, navn: 'Ja og så nei etter aksepten', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev(...AKSEPT, [301, om('X1', 'ja')], [310, om('X1', 'nei')]), venter: ['avslått', null, true] },
  { nr: 20, navn: 'Nei en gang til etter aksepten', kilde: 'SL-37', brev: brev(...AKSEPT, [301, om('X1', 'nei')]), venter: LUKKET, merknad: 'SL-37 gjelder aksepten lagt til først. Den motsatte rekkefølgen er ikke uttrykkelig avgjort' },
  { nr: 21, navn: 'Byggherren hadde alt sagt ja', kilde: 'OV-U143', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei')], [215, om('X1', 'ja')], [220, godtarNei('X1', 'b2')]), venter: ['godkjent', ['K1', null, null], true] },
  { nr: 22, navn: 'Ja til en påberopelse som er trukket', kilde: 'OV-U146 punkt 2, SL-26', brev: brev([110, X('X1')], [201, K('K1', 300)], [310, trekker('X1')], [312, om('X1', 'ja')]), venter: ['trukket', null, false] },
  { nr: 23, navn: 'Byggherren frafaller pålegget', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev(...AKSEPT, [301, om('X1', 'frafaller')]), venter: ['frafalt', null, true] },
  { nr: 24, navn: 'Et svar på en erstattet versjon', kilde: '#3481, tilfelle 1', brev: brev([1001, X('X1')], [1003, K('K1', 125)], [1004, svar('K1', 100)], [1006, svar('K1', 110)], [1009, K('K2', 150)]), venter: ['venter på svar', ['K2', null, null], true] },
  { nr: 25, navn: 'Et svar og en enighet fra før kravet falt bort', kilde: '#3448, tilfelle 1, og #3481, tilfelle 2', brev: brev([1001, X('X1')], [1003, K('K1', 125)], [1004, svar('K1', 100)], [1005, om('X1', 'nei')], [1005, godtar('K1')], [1006, godtarNei('X1')]), venter: LUKKET },
  { nr: 26, navn: 'Kravet etter aksepten trekkes', kilde: 'OV-U147, SL-28', brev: brev([110, X('X1')], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, K('K1', 300)], [310, trekker('K1')]), venter: LUKKET },
  { nr: 27, navn: 'Totalentreprenøren angrer samme dag', kilde: 'ikke vedtatt. SL-08 gjelder et krav uten en ny påberopelse', brev: brev(...AKSEPT, [220, X('X2'), K('K2', 300)]), venter: ['venter på svar', ['K2', null, null], true] },
  { nr: 28, navn: 'Byggherren godtar kravet', kilde: 'KA-U88 punkt 1', brev: brev([110, X('X1')], [201, K('K1', 300)], [205, om('X1', 'ja'), svar('K1', 300)]), venter: ['godkjent', ['K1', 300, 300], true] },
  // Rad 30 til 37 er det partene sier etter at avslaget er godtatt.
  { nr: 30, navn: 'Totalentreprenøren godtar byggherrens beløp etter aksepten', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev(...AKSEPT, [301, om('X1', 'ja'), svar('K1', 250)], [305, godtar('K1')]), venter: ['godkjent', ['K1', 250, 250], true] },
  { nr: 31, navn: 'Byggherren godtar hele kravet etter aksepten', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev(...AKSEPT, [301, om('X1', 'ja'), svar('K1', 300)]), venter: ['godkjent', null, true] },
  { nr: 32, navn: 'Et beløp fra før aksepten godtas etter byggherrens ja', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1, og OV-U146 punkt 2', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei'), svar('K1', 200)], [220, godtarNei('X1')], [301, om('X1', 'ja')], [302, godtar('K1')]), venter: ['godkjent', null, true], merknad: 'Beløpet er fra før avkallet og er strøket med kravet' },
  { nr: 33, navn: 'Beløpet og avslaget godtas samme dag', kilde: 'OV-U144 punkt 2, som SL-08', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei'), svar('K1', 200)], [220, godtarNei('X1'), godtar('K1')]), venter: LUKKET },
  { nr: 34, navn: 'Beløpet godtas etter aksepten, uten at byggherren har sagt ja til forholdet', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev(...AKSEPT, [301, svar('K1', 250)], [302, godtar('K1')]), venter: ['enige om avslaget', ['K1', 250, 250], false], merknad: 'Totalentreprenøren har ikke krevd noe, og partene er enige om avslaget. De 250 gjelder bare hvis forholdet gir rett' },
  { nr: 35, navn: 'Bare den ene kravposten godtas etter aksepten', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev([110, X('X1')], [201, TO_POSTER], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, om('X1', 'ja'), svar('K1', 150), svarQ('K1', 50)], [302, godtar('K1')]), venter: ['godkjent', ['K1', 150, 150], true], merknad: 'Den andre kravposten er ikke nevnt av totalentreprenøren og er fortsatt strøket' },
  { nr: 36, navn: 'Et svar på det gamle kravet godtas etter et nytt krav', kilde: 'KA-U88 punkt 8', brev: brev(...AKSEPT, [301, X('X2'), K('K2', 280)], [302, svar('K1', 250)], [303, godtar('K1')]), venter: ['venter på svar', ['K2', null, null], true] },
  { nr: 37, navn: 'Beløpet godtas, og så trekkes påberopelsen', kilde: 'KA-U51 punkt 3 og 4', brev: brev([110, X('X1')], [201, K('K1', 300)], [205, om('X1', 'ja'), svar('K1', 250)], [206, godtar('K1')], [310, trekker('X1')]), venter: ['trukket', null, false] },
  { nr: 38, navn: 'Et beløp godtas etter at påberopelsen er trukket', kilde: 'OV-U146 punkt 2, SL-26', brev: brev([110, X('X1')], [201, K('K1', 300)], [310, trekker('X1')], [311, svar('K1', 250)], [312, godtar('K1')]), venter: ['trukket', null, false], merknad: 'Lagt til etter at prøven fant det' },
  // Rad 39 til 44 er moteksemplene fra Codex.
  { nr: 39, navn: 'Den nye påberopelsen trekkes samme dag', kilde: 'KA-U51 punkt 4', brev: brev(...AKSEPT, [301, X('X2'), K('K2', 200)], [301, trekker('X2')]), venter: ['trukket', null, false] },
  { nr: 40, navn: 'Et trekk i en e-post er dokumentasjon', kilde: 'OV-U123 punkt 3 og 4, SL-21', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'ja')], [310, trekker('X1')]).map((u) => (u.hva === 'trekker' ? { ...u, utenfor: true } : u)), venter: ['godkjent', ['K1', null, null], true] },
  { nr: 41, navn: 'Byggherren svarer 0 på det frafalte kravet', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev(...AKSEPT, [301, svar('K1', 0)]), venter: LUKKET },
  { nr: 42, navn: 'Byggherren endrer beløpet etter at det er godtatt', kilde: 'oppdragsgiver 24.12 om det frafalte kravet. Endrer OV-U146 punkt 1', brev: brev(...AKSEPT, [301, om('X1', 'ja'), svar('K1', 250)], [302, godtar('K1')], [310, svar('K1', 100)]), venter: ['godkjent', ['K1', 100, null], true], merknad: 'Ingenting er krevd, se moteksemplene' },
  // Rad 45 til 51 er endringsordren og varslene uten et krav.
  { nr: 45, navn: 'Endringsordren omfatter saken. Godtakelsen av avslaget er fra før den', kilde: 'OV-U144 punkt 1, SL-15', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'nei'), svar('K1', 250)], [215, godtar('K1')], [301, ORDRE], [220, godtarNei('X1')]), venter: AVGJORT },
  { nr: 46, navn: 'Et krav og et svar med en senere dato enn endringsordren', kilde: 'OV-U144 punkt 1, EO-U49 punkt 12', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'ja'), svar('K1', 250)], [301, ORDRE], [305, K('K2', 400)], [306, svar('K2', 0)]), venter: AVGJORT },
  { nr: 47, navn: 'Påberopelsen trekkes etter endringsordren', kilde: 'OV-U144 punkt 1, EO-U49 punkt 12', brev: brev([110, X('X1')], [201, K('K1', 300)], [210, om('X1', 'ja')], [301, ORDRE], [305, trekker('X1')]), venter: AVGJORT },
  { nr: 48, navn: 'Et varsel uten et krav, sendt etter godtakelsen', kilde: 'OV-U147, SL-31 og SL-34', brev: brev([110, X('X1')], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, VARSEL]), venter: ['enige om avslaget', null, true] },
  { nr: 49, navn: 'Varselet er sendt før godtakelsen', kilde: 'OV-U147, SL-32', brev: brev([110, X('X1')], [120, VARSEL], [210, om('X1', 'nei')], [220, godtarNei('X1')]), venter: LUKKET },
  { nr: 50, navn: 'Kravet trekkes, og varselet etter godtakelsen står', kilde: 'OV-U147, SL-53', brev: brev([110, X('X1')], [210, om('X1', 'nei')], [220, godtarNei('X1')], [225, VARSEL], [301, K('K1', 300)], [310, trekker('K1')]), venter: ['enige om avslaget', null, true] },
  { nr: 51, navn: 'Påberopelsen trekkes etter varselet', kilde: 'OV-U144 punkt 2, SL-29', brev: brev([110, X('X1')], [120, VARSEL], [310, trekker('X1')]), venter: ['trukket', null, false] },
  // Rad 52 til 60 er forholdet som forutsetning for det partene er enige om i kravene.
  { nr: 52, navn: 'Fortsatt nei, og 250 hvis det var en endring. Det godtas', kilde: 'oppdragsgiver 24.12 (merknaden), GR-U34 punkt 12 og OV-U147', brev: brev(...AKSEPT, [301, om('X1', 'nei'), svar('K1', 250)], [302, godtar('K1')]), venter: ['enige om avslaget', ['K1', 250, 250], false], virkning: [null, 0, null] },
  { nr: 53, navn: '… og byggherren godkjenner så forholdet', kilde: 'GR-U34 punkt 12: Enigheten får virkning når byggherren godkjenner forholdet', brev: brev(...AKSEPT, [301, om('X1', 'nei'), svar('K1', 250)], [302, godtar('K1')], [310, om('X1', 'ja')]), venter: ['godkjent', ['K1', 250, 250], true], virkning: [250, 250, null] },
  { nr: 54, navn: 'Forholdet er avslått, og partene er enige om beløpet og dagene', kilde: 'KA-U88 punkt 6 og 12, og GR-U39', brev: brev([110, X('X1')], [201, K('K1', 300), F('F1', 20)], [205, om('X1', 'nei'), svar('K1', 300), svar('F1', 20)]), venter: ['avslått', ['K1', 300, 300], true, ['F1', 20, 20]], virkning: [null, 0, 20] },
  { nr: 55, navn: 'Byggherren har ikke svart på forholdet, og godtar beløpet', kilde: 'GR-U34 punkt 12', brev: brev([110, X('X1')], [201, K('K1', 300)], [205, svar('K1', 300)]), venter: ['venter på svar', ['K1', 300, 300], true], virkning: [null, 0, null] },
  { nr: 56, navn: 'Dagene godtas etter at avslaget er godtatt', kilde: 'GR-U34 punkt 12. GR-U39 gjelder mens forholdet er omstridt', brev: brev([110, X('X1')], [201, F('F1', 20)], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, svar('F1', 10)], [302, godtar('F1')]), venter: ['enige om avslaget', null, false, ['F1', 10, 10]], virkning: [null, null, 0] },
  { nr: 57, navn: 'Et nytt krav etter at avslaget er godtatt, og beløpet godtas', kilde: 'SL-03, SL-27 og GR-U34 punkt 12', brev: brev([110, X('X1')], [210, om('X1', 'nei')], [220, godtarNei('X1')], [301, K('K1', 300)], [302, svar('K1', 300)]), venter: ['enige om avslaget', ['K1', 300, 300], true], virkning: [null, 0, null], merknad: 'Saken er åpen, for kravet er sendt etter avkallet' },
  { nr: 58, navn: 'Forholdet er godkjent, men varselet etter 32.2 kom for sent', kilde: 'GR-U34 punkt 12: godkjent uten påberopt preklusjon', brev: brev([110, XV], [201, K('K1', 300)], [205, sen('nei'), om('X1', 'ja'), svar('K1', 300)]), venter: ['godkjent', ['K1', 300, 300], true], virkning: [null, 0, null] },
  { nr: 59, navn: '… og byggherren gir opp innsigelsen', kilde: 'GR-U34 punkt 12', brev: brev([110, XV], [201, K('K1', 300)], [205, sen('nei'), om('X1', 'ja'), svar('K1', 300)], [210, sen('ja')]), venter: ['godkjent', ['K1', 300, 300], true], virkning: [300, 300, null] },
  { nr: 60, navn: '… eller totalentreprenøren godtar den', kilde: 'HF-U35, svaret på spørsmål 6: Enigheten får ingen virkning, og saken lukkes ikke', brev: brev([110, XV], [201, K('K1', 300), F('F1', 20)], [205, sen('nei'), om('X1', 'ja'), svar('K1', 300), svar('F1', 20)], [210, { hva: 'godtar', om: { varsel: '32.2:V' } }]), venter: ['godkjent', ['K1', 300, 300], true, ['F1', 20, 20]], virkning: [null, 0, 0] },
  { nr: 61, navn: 'Et krav etter trekket, uten en ny påberopelse', kilde: 'OV-U144 punkt 4: Det som er sendt en senere dag, faller ikke bort', brev: brev([110, X('X1')], [201, K('K1', 300)], [310, trekker('X1')], [312, K('K2', 200)]), venter: ['trukket', ['K2', null, null], true] },
  { nr: 62, navn: 'To påberopelser samme dag', kilde: 'utkast 10 punkt 4', brev: brev([110, X('X1')], [110, X('X2')], [201, om('X1', 'ja')]), venter: ['ikke avklart hva som gjelder', null, true] },
  { nr: 43, navn: 'Avslaget godtas samme dag som påberopelsen utfylles', kilde: 'ikke vedtatt. KA-U92 gjelder en utfylling før aksepten', brev: brev([1002, X('X1')], [1003, K('K1', 100)], [1005, om('X1', 'nei')], [1009, X('X2')], [1009, godtarNei('X1')]), venter: ['venter på svar', null, true], merknad: 'Sier ikke brevet hvilken påberopelse som er gitt opp, er det den som var sendt før den dagen' },
  { nr: 44, navn: '… og godtakelsen sier at den også gjelder utfyllingen', kilde: 'KA-U92', brev: brev([1002, X('X1')], [1003, K('K1', 100)], [1005, om('X1', 'nei')], [1009, X('X2')], [1009, { ...godtarNei('X1'), oppgir: 'X2' } as Sagt]), venter: LUKKET },
  { nr: 29, navn: 'Totalentreprenøren godtar svaret', kilde: 'KA-U88 punkt 6 og 7', brev: brev([110, X('X1')], [201, K('K1', 300), F('F1', 20)], [205, om('X1', 'nei'), svar('K1', 250)], [206, godtar('K1')]), venter: ['avslått', ['K1', 250, 250], true, ['F1', null, null]] },
];
