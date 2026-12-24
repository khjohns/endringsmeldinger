/**
 * Den tredje fasiten: Codex sin lesning av 22 forløp (#3462, kommentar 8036621837), som ikke har sett modellen eller målingen.
 * a: godtakelsen eller trekket er lagt til på sin plass. b: det er lagt til sist, som en e-post.
 *   KILDER=<mappa> node tredje.ts skriv <ut.json til kjernen>   |   node tredje.ts <mappa med resultatene fra kjernen>
 */
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { type Brev, modellen } from './oversett.ts';
type Kort = [forholdet: string | null, krav: string | null, svart?: number, enige?: number];
const n = (dag: number, art: Brev['art'], spor: Brev['spor'], gjelder: string | null, navn: string, rest: Partial<Brev> = {}): Brev => ({ navn, dag, part: art === 'svar' ? 'BH' : 'TE', art, spor, gjelder, utenfor: true, ...rest });
const K = (dag: number, navn = 'K', tall = 300) => n(dag, 'krav', 'vederlag', null, navn, { tall }), F = (dag: number) => n(dag, 'krav', 'frist', null, 'F', { tall: 20 });
const om = (dag: number, resultat: Brev['resultat'], til = 'start', navn = `om${dag}`) => n(dag, 'svar', 'forhold', til, navn, { resultat });
const S = (dag: number, tall: number, navn = `S${dag}`) => n(dag, 'svar', 'vederlag', 'K', navn, { tall }), E = (dag: number, til: string) => n(dag, 'aksept', 'vederlag', til, `E${dag}`);
const G = (dag: number, til = 'om5') => n(dag, 'aksept', 'forhold', til, 'G'), P = (dag: number) => n(dag, 'påberopelse', 'forhold', null, 'P'), T = (dag: number) => n(dag, 'trekk', 'forhold', 'start', 'T');
const start = [K(4), om(5, 'avslått'), G(7)];
const LUKKET: Kort = ['avslått, godtatt', null];
/** `null`: Codex finner ikke svaret i vedtakene. */
const rader: [nr: number, brev: Brev[], a: Kort | null, b: Kort | null][] = [
  [1, start, LUKKET, LUKKET],
  [2, [...start, om(9, 'godkjent')], ['godkjent', null], ['godkjent', 'K']],
  [3, [...start, om(9, 'godkjent'), S(9, 250)], ['godkjent', null], ['godkjent', 'K', 250]],
  [4, [K(4), F(4), om(5, 'avslått'), G(7), S(9, 250)], LUKKET, ['avslått, godtatt', 'K', 250]],
  [5, [om(5, 'avslått'), G(7), K(9)], ['avslått, godtatt', 'K'], ['avslått, godtatt', 'K']],
  [6, [om(5, 'avslått'), G(7), K(7)], null, LUKKET],
  [7, [...start, P(9), K(9, 'K2')], [null, 'K2'], [null, 'K2']],
  [8, [...start, P(9)], [null, null], [null, null]],
  [9, [K(4), om(5, 'godkjent'), T(9)], ['trukket', null], ['godkjent', 'K']],
  [10, [K(4), om(5, 'avslått'), S(5, 200), E(6, 'S5'), G(7), om(9, 'godkjent')], ['godkjent', null], ['godkjent', 'K', 200, 200]],
  [11, [K(4), om(5, 'avslått'), S(5, 200), E(6, 'S5'), G(7), P(9), om(10, 'godkjent', 'P')], ['godkjent', null], null],
  [12, [om(5, 'avslått'), G(7), P(10), om(11, 'avslått', 'P')], ['avslått', null], ['avslått', null]],
  [13, [om(5, 'avslått'), G(7), om(9, 'godkjent'), P(10)], [null, null], [null, null]],
  [14, [K(3, 'K', 100), om(5, 'avslått'), P(8), G(9)], LUKKET, LUKKET],
  [15, [K(3, 'K', 100), om(5, 'avslått'), S(5, 60), P(8)], [null, 'K', 60], [null, 'K', 60]],
  [16, [om(5, 'avslått'), G(7), K(8, 'K', 50), S(9, 20), P(10)], [null, 'K', 20], [null, 'K', 20]],
  [17, [...start, om(9, 'godkjent'), om(10, 'avslått')], ['avslått', null], ['avslått', 'K']],
  [18, [K(4), om(5, 'avslått'), om(6, 'godkjent'), G(7)], ['godkjent', 'K'], ['godkjent', 'K']],
  [19, [K(4), T(9), om(10, 'godkjent')], ['trukket', null], ['godkjent', 'K']],
  [20, [...start, om(9, 'frafalt')], ['frafalt', null], ['frafalt', 'K']],
  [21, [...start, P(7), K(7, 'K2')], [null, 'K2'], LUKKET],
  [22, [K(4), F(4), om(5, 'avslått'), S(5, 250), E(6, 'S5')], ['avslått', 'K', 250, 250], ['avslått', 'K', 250, 250]],
];
const avkallet = (b: Brev) => b.navn === 'G' || b.navn === 'T';
/** I a er et trekk sendt fra løsningen, og i b er det en e-post. */
const iVariant = (brev: Brev[], v: 'a' | 'b') => brev.map((b) => (b.art === 'trekk' ? { ...b, utenfor: v === 'b' } : b));
const rekken = (brev: Brev[], v: 'a' | 'b') => (v === 'a' ? brev : [...brev.filter((b) => !avkallet(b)), ...brev.filter(avkallet)]).map((b) => b.navn);
const kort = (l: any): Kort => [l.forhold.avslagetGodtatt ? 'avslått, godtatt' : l.forhold.krav === '-' ? 'trukket' : l.forhold.svar, l.vederlag.krav, l.vederlag.svart ?? undefined, l.vederlag.enige ?? undefined];
const tekst = (k: Kort | null) => (k ? `${k[0] ?? 'venter'}, ${k[1] ? `${k[1]}${k[2] === undefined ? '' : ` ${k[2]}`}${k[3] === undefined ? '' : ', enige'}` : 'ikke noe krav'}` : 'ikke avgjort');
if (process.argv[2] === 'skriv') {
  // Leseren til kjernen kan ikke sende at byggherren frafaller pålegget (nr. 20).
  writeFileSync(process.argv[3]!, JSON.stringify(rader.filter(([nr]) => nr !== 20).flatMap(([nr, brev]) => (['a', 'b'] as const).map((v) => ({ id: `${nr}${v}`, sett: 'A', brev: iVariant(brev, v), rekker: [rekken(brev, v)] })))));
} else {
  const utgavene = ['av', 'pr3482', 'e2'], kjernen = Object.fromEntries(utgavene.map((u) => { const fil = `${process.argv[2]}/${u}-A-tredje-0.json`; return [u, existsSync(fil) ? new Map(JSON.parse(readFileSync(fil, 'utf8')).ut.map((x: any) => [x.id, x.rekker[0]])) : new Map()]; }));
  const lik: Record<string, number> = {}, av: Record<string, number> = {};
  for (const [nr, brev, a, b] of rader)
    for (const [v, codex] of [['a', a], ['b', b]] as const) {
      const svar: Record<string, Kort> = { modellen: kort(modellen(iVariant(brev, v))) }, avvist: string[] = [];
      for (const u of utgavene) { const r: any = kjernen[u]!.get(`${nr}${v}`); if (r?.lest) svar[u] = kort(r.lest); if (r?.avvist) avvist.push(`${u}: ${r.avvist}`); }
      const avviker = Object.entries(svar).filter(([navn, x]) => { if (!codex) return false; av[navn] = (av[navn] ?? 0) + 1; const l = tekst(x) === tekst(codex); lik[navn] = (lik[navn] ?? 0) + +l; return !l; });
      if (avviker.length || !codex) console.log(`${nr}${v}  Codex: ${tekst(codex)}. ${(codex ? avviker : Object.entries(svar)).map(([navn, x]) => `${navn}: ${tekst(x)}`).join('. ')}${avvist.length ? `. Avvist: ${avvist.join('; ')}` : ''}`);
    }
  console.log('Like med Codex:', Object.keys(av).map((x) => `${x} ${lik[x]} av ${av[x]}`).join(', '));
}
