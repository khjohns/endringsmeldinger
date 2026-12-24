// Lager alle forløpene med opptil n brev, i hvert sett. Ingen regler, bare hvilke brev som kan komme etter hverandre.
import type { Brev, Forloep, Kravpost, Punkt, Utsagn, Varsel } from './format.ts';

type Mal = { fra: 'TE' | 'BH'; utsagn: Utsagn[]; /** Kan brevet sendes etter brevene `foer`? */ kan?: (foer: string[]) => boolean };
export interface Sett { navn: string; varselbrev: Forloep['varselbrev']; start: Record<string, Mal>; brev: Record<string, Mal> }

const post = (id: string, beloep: number, punkt: Punkt, ...varsler: string[]): Kravpost => ({ id, beloep, punkt, varsler: varsler.map((v) => (v.includes(':') ? v : `${punkt}:${v}`) as Varsel) });
const krav = (versjon: string, ...poster: Kravpost[]): Mal => ({ fra: 'TE', utsagn: [{ hva: 'krever', versjon, poster }] });
const om = (varsel: string, sier: 'for sent' | 'ikke varslet' | 'i tide', ...poster: string[]): Utsagn => ({ hva: 'om varselet', varsel: varsel as Varsel, sier, ...(poster.length ? { poster } : {}) });
const svar = (versjon: string, beloep: Record<string, number>, hvisForSent?: Record<string, number>, forutsetter?: Record<string, string[]>): Utsagn => ({ hva: 'svarer på beløpet', versjon, beloep, ...(hvisForSent ? { hvisForSent, forutsetter: forutsetter as Record<string, Varsel[]> } : {}) });
const BH = (kan: Mal['kan'], ...utsagn: Utsagn[]): Mal => ({ fra: 'BH', utsagn, kan });
const TE = (kan: Mal['kan'], ...utsagn: Utsagn[]): Mal => ({ fra: 'TE', utsagn, kan });
const etter = (...en: string[]) => (f: string[]) => en.some((x) => f.includes(x));
const godtar = (s: string, ...poster: string[]): Utsagn => ({ hva: 'godtar beløpet', svar: s, ...(poster.length ? { poster } : {}) });
/** Kravet som gjelder, lest av brevene i rekkefølge, bare for å unngå forløp uten mening (trekk av et krav som er erstattet). */
const siste = (f: string[], ...versjoner: string[]) => f.filter((x) => versjoner.includes(x) || x.startsWith('T')).at(-1);

const A1 = [post('P1', 60, '34.1.2', 'A'), post('P2', 40, '34.1.2', 'A')];
export const SETT: Sett[] = [
  {
    navn: 'enighet', varselbrev: { A: { dag: 1 } }, start: { K1: krav('K1', ...A1) },
    brev: {
      I: BH(undefined, om('34.1.2:A', 'for sent')), I1: BH(undefined, om('34.1.2:A', 'for sent', 'P1')), I2: BH(undefined, om('34.1.2:A', 'for sent', 'P2')),
      N: BH(undefined, om('34.1.2:A', 'ikke varslet')), O: BH(undefined, om('34.1.2:A', 'i tide')), O2: BH(undefined, om('34.1.2:A', 'i tide', 'P2')),
      G: BH(undefined, svar('K1', { P1: 60, P2: 40 })), D: BH(undefined, svar('K1', { P1: 60, P2: 20 })), G1: BH(undefined, svar('K1', { P1: 60 })),
      GI: BH(undefined, svar('K1', { P1: 60, P2: 40 }), om('34.1.2:A', 'for sent')), D1: BH(undefined, svar('K1', { P1: 50, P2: 40 }), om('34.1.2:A', 'for sent', 'P1')),
      aD: TE(etter('D'), godtar('D')), aD1: TE(etter('D1'), godtar('D1')), aG: TE(etter('G'), godtar('G')),
      aI: TE(etter('I', 'I1', 'I2', 'N', 'GI', 'D1'), { hva: 'godtar innsigelsen', varsel: '34.1.2:A' }),
      sen: TE(etter('I', 'I1', 'I2', 'GI', 'D1'), { hva: 'innsigelsen kom for sent', varsel: '34.1.2:A' }),
    },
  },
  {
    navn: 'versjoner', varselbrev: { A: { dag: 1 } }, start: { K1: krav('K1', ...A1) },
    brev: {
      K2: krav('K2', post('P1', 70, '34.1.2', 'A'), post('P2', 40, '34.1.2', 'A')), K3: krav('K3', ...A1, post('P3', 20, '34.1.2', 'A')), K4: krav('K4', ...A1),
      T: TE((f) => (siste(f, 'K2', 'K3', 'K4') ?? 'K1') === 'K1', { hva: 'trekker kravet', versjon: 'K1' }), T2: TE((f) => siste(f, 'K2', 'K3', 'K4') === 'K2', { hva: 'trekker kravet', versjon: 'K2' }),
      G: BH(undefined, svar('K1', { P1: 60, P2: 40 })), D: BH(undefined, svar('K1', { P1: 60, P2: 20 })), aD: TE(etter('D'), godtar('D')), aD2: TE(etter('D'), godtar('D', 'P2')),
      G2: BH(etter('K2'), svar('K2', { P1: 70, P2: 40 })), G3: BH(etter('K3'), svar('K3', { P1: 60, P2: 40, P3: 20 })), G4: BH(etter('K4'), svar('K4', { P1: 60, P2: 40 })),
      I: BH(undefined, om('34.1.2:A', 'for sent')), I1: BH(undefined, om('34.1.2:A', 'for sent', 'P1')), O: BH(undefined, om('34.1.2:A', 'i tide')),
      aI: TE(etter('I', 'I1'), { hva: 'godtar innsigelsen', varsel: '34.1.2:A' }),
    },
  },
  {
    navn: 'varsler', varselbrev: { A: { dag: 1 }, B: { dag: 5 } }, start: { K1: krav('K1', post('P1', 60, '34.1.2', 'A'), post('P2', 40, '34.1.2', 'B')) },
    brev: {
      Kb: krav('Kb', post('P1', 60, '34.1.2', 'B'), post('P2', 40, '34.1.2', 'B')), Ka: krav('Ka', post('P1', 60, '34.1.2', 'A'), post('P2', 40, '34.1.2', 'A')),
      Kab: krav('Kab', post('P1', 60, '34.1.2', 'A', 'B'), post('P2', 40, '34.1.2', 'B')),
      K0: krav('K0', { id: 'P1', beloep: 60, punkt: '34.1.2', varsler: null }, post('P2', 40, '34.1.2', 'B')),
      R: TE(undefined, { hva: 'retter datoen', brev: 'A', til: 3 }),
      IA: BH(undefined, om('34.1.2:A', 'for sent')), OA: BH(undefined, om('34.1.2:A', 'i tide')), IB: BH(undefined, om('34.1.2:B', 'for sent')), OB: BH(undefined, om('34.1.2:B', 'i tide')),
      IA1: BH(undefined, om('34.1.2:A', 'for sent', 'P1')), OB2: BH(undefined, om('34.1.2:B', 'i tide', 'P2')), OB1: BH(etter('Kb', 'Kab'), om('34.1.2:B', 'i tide', 'P1')), I0: BH(etter('K0'), om('34.1.2:K0', 'for sent')),
      G: BH(undefined, svar('K1', { P1: 60, P2: 40 })), Gb: BH(etter('Kb'), svar('Kb', { P1: 60, P2: 40 })),
      aI: TE(etter('IA', 'IA1'), { hva: 'godtar innsigelsen', varsel: '34.1.2:A' }),
    },
  },
  {
    navn: 'påberopelsen', varselbrev: { A: { dag: 1 } }, start: { K1: krav('K1', post('P1', 60, '34.1.2', 'A')) },
    brev: {
      T: TE((f) => !f.includes('T'), { hva: 'trekker påberopelsen' }), P: TE(etter('T', 'aV'), { hva: 'påberoper på nytt' }), KP: { ...krav('KP', post('P1', 60, '34.1.2', 'A')), kan: (f) => !['T', 'aV'].includes(f.filter((x) => ['T', 'aV', 'P'].includes(x)).at(-1) ?? '') },
      V: BH(undefined, { hva: 'avslår forholdet' }), aV: TE(etter('V'), { hva: 'godtar avslaget på forholdet' }), E: BH(undefined, { hva: 'gir endringsordre' }),
      I: BH(undefined, om('34.1.2:A', 'for sent')), N: BH(undefined, om('34.1.2:A', 'ikke varslet')), O: BH(undefined, om('34.1.2:A', 'i tide')),
      G: BH(undefined, svar('K1', { P1: 60 })), GP: BH(etter('KP'), svar('KP', { P1: 60 })), aI: TE(etter('I', 'N'), { hva: 'godtar innsigelsen', varsel: '34.1.2:A' }),
    },
  },
  {
    navn: 'følgene', varselbrev: { A: { dag: 1 }, B: { dag: 5 } },
    start: { K1: krav('K1', post('P1', 60, '34.3.3', 'A', 'B'), post('P2', 40, '34.1.3', 'A'), post('P3', 30, '34.4', 'A')) },
    brev: {
      I3: BH(undefined, om('34.3.3:A', 'for sent')), I3b: BH(undefined, om('34.3.3:B', 'for sent')), I13: BH(undefined, om('34.1.3:A', 'for sent')), I4: BH(undefined, om('34.4:A', 'for sent')),
      G: BH(undefined, svar('K1', { P1: 60, P2: 40, P3: 30 })), H: BH(undefined, svar('K1', { P1: 50, P2: 40, P3: 30 }, { P1: 25, P2: 10 }, { P1: ['34.3.3:A'], P2: ['34.1.3:A'] })),
      HF: BH(undefined, svar('K1', { P1: 60, P2: 40, P3: 30 }, { P1: 25, P2: 0, P3: 5 }, { P1: ['34.3.3:A'], P2: ['34.1.3:A'], P3: ['34.4:A'] }), om('34.3.3:A', 'for sent')), aH: TE(etter('H'), godtar('H')), aHF: TE(etter('HF'), godtar('HF')),
      a3: TE(etter('I3', 'HF'), { hva: 'godtar innsigelsen', varsel: '34.3.3:A' }), a13: TE(etter('I13'), { hva: 'godtar innsigelsen', varsel: '34.1.3:A' }),
      K2: krav('K2', post('P1', 60, '34.3.3', 'A', 'B'), post('P2', 40, '34.1.2', 'A')),
    },
  },
  {
    navn: 'fristen', varselbrev: { A: { dag: 1 } }, start: { K1: krav('K1', post('F', 10, '33.4', 'A')) },
    brev: {
      K2: krav('K2', post('F', 14, '33.4', 'A')), K3: krav('K3', post('F', 10, '33.4', 'A')),
      I: BH(undefined, om('33.4:A', 'for sent')), O: BH(undefined, om('33.4:A', 'i tide')), D1: BH(undefined, om('33.6.1:K1', 'for sent')), O1: BH(undefined, om('33.6.1:K1', 'i tide')), D2: BH(etter('K2'), om('33.6.1:K2', 'for sent')),
      G: BH(undefined, svar('K1', { F: 10 })), G5: BH(undefined, svar('K1', { F: 10 }, { F: 5 }, { F: ['33.6.1:K1'] }), om('33.6.1:K1', 'for sent')), G2: BH(etter('K2'), svar('K2', { F: 14 })), D: BH(etter('K2'), svar('K2', { F: 8 })),
      aD: TE(etter('D'), godtar('D')), aI: TE(etter('I'), { hva: 'godtar innsigelsen', varsel: '33.4:A' }), aD1: TE(etter('D1', 'G5'), { hva: 'godtar innsigelsen', varsel: '33.6.1:K1' }),
    },
  },
  {
    // Brevene i den første modellen (`proeve/rekkefoelgen.ts`): de samme 16, og de fem i den utvidede prøven.
    navn: 'den første modellen', varselbrev: { A: { dag: 1 }, B: { dag: 5 } }, start: { K1: krav('K1', post('P1', 50, '34.1.2', 'A'), post('P2', 30, '34.1.2', 'B')) },
    brev: {
      K2: krav('K2', post('P1', 70, '34.1.2', 'A'), post('P2', 30, '34.1.2', 'B')), T: TE((f) => f.filter((x) => ['T', 'P'].includes(x)).at(-1) !== 'T', { hva: 'trekker påberopelsen' }), P: TE(etter('T', 'Af'), { hva: 'påberoper på nytt' }),
      Af: TE(etter('V'), { hva: 'godtar avslaget på forholdet' }), Ag: TE(etter('G'), godtar('G')), Ad: TE(etter('D'), godtar('D')),
      Adn: TE((f) => f.includes('D') && (f.includes('Ia') || f.includes('Gn')), godtar('D'), { hva: 'godtar innsigelsen', varsel: '34.1.2:A' }),
      Ia: BH(undefined, om('34.1.2:A', 'for sent')), Ib: BH(undefined, om('34.1.2:B', 'for sent')), Oa: BH(etter('Ia', 'Gn'), om('34.1.2:A', 'i tide')),
      G: BH(undefined, svar('K1', { P1: 50, P2: 30 })), Gn: BH(undefined, svar('K1', { P1: 50, P2: 30 }), om('34.1.2:A', 'for sent')), D: BH(undefined, svar('K1', { P1: 30, P2: 20 })),
      G2: BH(etter('K2'), svar('K2', { P1: 70, P2: 30 })), E: BH(undefined, { hva: 'gir endringsordre' }), V: BH(undefined, { hva: 'avslår forholdet' }),
      K3: krav('K3', post('P1', 50, '34.1.2', 'A'), post('P2', 30, '34.1.2', 'B'), post('P3', 20, '34.1.2', 'A')), K4: krav('K4', post('P1', 50, '34.1.2', 'A')),
      G3: BH(etter('K3'), svar('K3', { P1: 50, P2: 30, P3: 20 })), G4: BH(etter('K4'), svar('K4', { P1: 50 })), R: TE(undefined, { hva: 'retter datoen', brev: 'A', til: 3 }),
    },
  },
];

const STARTDAG = 10;
/** Alle rekkefølgene av opptil `n` brev, der det samme slags brev kan komme `ganger` ganger (en versjon av kravet bare én gang), og for hver alle måtene å la brev som følger hverandre, være fra samme dag. */
export function* forloepene(s: Sett, n: number, ganger = 2): Generator<{ navn: string; f: Forloep; f0: string[]; dager: number[] }> {
  const id = Object.keys(s.brev);
  const start = Object.entries(s.start).map(([k, m]): Brev => ({ id: k, fra: m.fra, dag: STARTDAG, iLoesningen: true, utsagn: m.utsagn }));
  const kan = (x: string, foer: string[]) => foer.filter((y) => y === x).length < (s.brev[x].utsagn.some((u) => u.hva === 'krever') ? 1 : ganger) && (s.brev[x].kan?.(foer) ?? true);
  function* rekke(valgt: string[], dager: number[]): Generator<{ navn: string; f: Forloep; f0: string[]; dager: number[] }> {
    if (valgt.length) yield { navn: valgt.map((x, i) => (i && dager[i] === dager[i - 1] ? '=' : ' ') + x).join('').trim(), f: bygg(s, start, valgt, dager), f0: valgt, dager };
    if (valgt.length === n) return;
    for (const x of id) {
      if (!kan(x, valgt)) continue;
      const forrige = dager.at(-1) ?? STARTDAG, sist = valgt.at(-1), foer = valgt.slice(0, -1);
      yield* rekke([...valgt, x], [...dager, forrige + 1]);
      // Samme dag: bare én av de to rekkefølgene når begge er mulige.
      if (sist && x !== sist && (id.indexOf(x) > id.indexOf(sist) || !kan(x, foer) || !kan(sist, [...foer, x]))) yield* rekke([...valgt, x], [...dager, forrige]);
    }
  }
  yield* rekke([], []);
}
export function bygg(s: Sett, start: Brev[], valgt: string[], dager: number[], lagtTil?: number[]): Forloep {
  return { varselbrev: s.varselbrev, brev: [...start, ...valgt.map((x, i): Brev => ({ id: `${x}${"'".repeat(valgt.slice(0, i).filter((y) => y === x).length)}`, fra: s.brev[x].fra, dag: dager[i], iLoesningen: false, lagtTil: lagtTil?.[i] ?? 100 + i, utsagn: s.brev[x].utsagn }))] };
}
