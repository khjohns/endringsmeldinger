/**
 * PRØVE (#3425). Lager brevsettene med innholdet, datoene og rekkefølgene, uten kjernen. Alle utgavene
 * får de samme filene. `node brevsett.ts` skriver `brevsett-1.json`.
 *   A: alle brevene er sendt utenfor løsningen, og legges til i ulik rekkefølge.
 *   B: brevene går gjennom løsningen, men ett eller to er sendt utenfor og legges til senere.
 *   C: som A, men flere brev kan ha samme dag.
 */
import { writeFileSync } from 'node:fs';
import { type Brev, START } from './fasit.ts';

export interface Forloep {
  id: string;
  sett: 'A' | 'B' | 'C';
  brev: Brev[];
  /** Den første er rekkefølgen brevene ble sendt i. */
  rekker: string[][];
}

/** Et annet frø gir nye brevsett: `node brevsett.ts 99 nye.json`. */
let froe = Number(process.argv[2] ?? 34250);
const tilf = () => {
  froe = (froe + 0x6d2b79f5) | 0;
  let t = Math.imul(froe ^ (froe >>> 15), 1 | froe);
  t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
};
const velg = <T>(xs: readonly T[]): T => xs[Math.floor(tilf() * xs.length)]!;

function neste(sendt: readonly Brev[], dag: number, sett: Forloep['sett']): Brev {
  const alle = [START, ...sendt];
  const siste = (f: (b: Brev) => boolean) => alle.filter(f).at(-1);
  const ut: [number, Omit<Brev, 'navn' | 'dag' | 'utenfor' | 'part'>][] = [];
  const paa = siste((b) => b.art === 'påberopelse')!;
  const fsvar = siste((b) => b.gjelder === paa.navn && b.art === 'svar');
  const fgodtatt = !!fsvar && alle.some((b) => b.art === 'aksept' && b.gjelder === fsvar.navn);
  if (fsvar?.resultat !== 'avslått') ut.push([3, { art: 'svar', spor: 'forhold', gjelder: paa.navn, resultat: 'avslått' }]);
  if (fsvar?.resultat !== 'godkjent') ut.push([2, { art: 'svar', spor: 'forhold', gjelder: paa.navn, resultat: 'godkjent' }]);
  if (fsvar?.resultat === 'avslått' && !fgodtatt) ut.push([3, { art: 'aksept', spor: 'forhold', gjelder: fsvar.navn }]);
  if (fsvar?.resultat === 'avslått') ut.push([2, { art: 'påberopelse', spor: 'forhold', gjelder: null }]);
  for (const spor of ['vederlag', 'frist'] as const) {
    const enhet = spor === 'vederlag' ? 1000 : 1;
    const krav = siste((b) => b.art === 'krav' && b.spor === spor);
    ut.push([krav ? 2 : 4, { art: 'krav', spor, gjelder: null, tall: (100 + dag) * enhet }]);
    if (!krav || alle.some((b) => b.art === 'trekk' && b.gjelder === krav.navn)) continue;
    const svar = siste((b) => b.art === 'svar' && b.gjelder === krav.navn);
    const varselet = spor === 'frist' ? { varselet: velg(['i tide', 'i tide', 'taust', 'for sent'] as const) } : {};
    if (svar?.tall !== krav.tall) {
      ut.push([3, { art: 'svar', spor, gjelder: krav.navn, tall: (20 + dag) * enhet, ...varselet }]);
      ut.push([1, { art: 'svar', spor, gjelder: krav.navn, tall: krav.tall!, ...varselet }]);
    }
    const falt = alle.some((b) => b.art === 'aksept' && b.spor === 'forhold' && b.dag >= krav.dag);
    if (svar && !falt && svar.tall !== krav.tall && !alle.some((b) => b.gjelder === svar.navn))
      ut.push([3, { art: 'aksept', spor, gjelder: svar.navn }]);
    if (sett === 'B' && !falt) ut.push([0.7, { art: 'trekk', spor, gjelder: krav.navn }]);
  }
  let r = tilf() * ut.reduce((n, [v]) => n + v, 0);
  const [, valgt] = ut.find(([v]) => (r -= v) < 0) ?? ut.at(-1)!;
  const part = valgt.art === 'svar' ? 'BH' : 'TE';
  return { navn: `${valgt.spor}: ${valgt.resultat ?? valgt.art} ${dag}${sett === 'C' ? `/${sendt.length}` : ''}`, dag, part, utenfor: sett !== 'B', ...valgt };
}

const plass = (rekke: readonly string[], b: Brev) => rekke.indexOf(b.gjelder ?? '') + 1;
/** Et brev kan ikke legges til før det brevet det svarer på, godtar eller trekker. */
const gaarAn = (rekke: string[], brev: readonly Brev[]) =>
  brev.every((b) => !b.gjelder || b.gjelder === 'start' || rekke.indexOf(b.gjelder) < rekke.indexOf(b.navn));

function rekkene(brev: Brev[], sett: Forloep['sett'], antall: number): string[][] {
  const sendt = brev.map((b) => b.navn);
  const ut = new Map([[sendt.join(), sendt]]);
  for (let i = 0; i < 60 && ut.size <= antall; i++) {
    let r: string[];
    if (sett === 'B') {
      r = brev.filter((b) => !b.utenfor).map((b) => b.navn);
      for (const b of brev.filter((x) => x.utenfor)) {
        const foerst = Math.max(plass(r, b), r.filter((n) => brev.find((x) => x.navn === n)!.dag < b.dag).length);
        r.splice(foerst + Math.floor(tilf() * (r.length - foerst + 1)), 0, b.navn);
      }
    } else {
      r = [];
      const igjen = [...brev];
      while (igjen.length) {
        const klare = igjen.filter((b) => !b.gjelder || b.gjelder === 'start' || r.includes(b.gjelder));
        const b = velg(klare);
        igjen.splice(igjen.indexOf(b), 1);
        r.push(b.navn);
      }
    }
    if (gaarAn(r, brev)) ut.set(r.join(), r);
  }
  return [...ut.values()];
}

export function brevsettene(antall: Record<Forloep['sett'], number>): Forloep[] {
  const ut: Forloep[] = [];
  const sett = new Set<string>();
  for (const s of ['A', 'B', 'C'] as const)
    for (let n = 0; n < antall[s]; ) {
      const brev: Brev[] = [];
      const lengde = velg([4, 5, 5, 6]);
      for (let i = 0, dag = 3; i < lengde; i++, dag += velg(s === 'C' ? [0, 0, 1, 2] : [1, 1, 2, 3]))
        brev.push(neste(brev, dag, s));
      if (s === 'B') {
        const kan = brev.slice(0, -1).filter((b) => b.art !== 'trekk');
        for (let i = velg([1, 1, 2]); i > 0 && kan.length; i--) {
          const b = velg(kan);
          kan.splice(kan.indexOf(b), 1);
          b.utenfor = true;
        }
        // Fra løsningen må byggherren svare om varselet, og gjentar da det de har sagt.
        let sagt: Brev['varselet'] = 'i tide';
        for (const b of brev) {
          if (b.varselet === 'taust' && !b.utenfor) b.varselet = sagt;
          if (b.varselet && b.varselet !== 'taust') sagt = b.varselet;
        }
      }
      const nokkel = s + JSON.stringify(brev);
      const rekker = rekkene(brev, s, s === 'B' ? 3 : 5);
      // Et forløp med bare én mulig rekkefølge prøver ingenting.
      if (rekker.length < 2 || sett.has(nokkel)) continue;
      sett.add(nokkel);
      ut.push({ id: `${s}${++n}`, sett: s, brev, rekker });
    }
  return ut;
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const { fasiten } = await import('./fasit.ts');
  const alle = brevsettene({ A: 500, B: 500, C: 200 }).map((f) => ({ ...f, fasit: fasiten(f.brev) }));
  writeFileSync(process.argv[3] ?? new URL('brevsett-1.json', import.meta.url), `[\n${alle.map((f) => JSON.stringify(f)).join(',\n')}\n]\n`);
  for (const s of ['A', 'B', 'C']) {
    const i = alle.filter((f) => f.sett === s);
    const grunner: Record<string, number> = {};
    for (const f of i) for (const g of fasiten(f.brev).aapent) grunner[g] = (grunner[g] ?? 0) + 1;
    console.log(s, i.length, 'forløp', i.reduce((n, f) => n + f.rekker.length - 1, 0), 'rekkefølger. Åpne:', i.filter((f) => fasiten(f.brev).aapent.length).length, grunner);
  }
}
