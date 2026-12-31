/**
 * Svarskjemaet for vederlaget og kommandoen (#3560): det `vederlagsutkastet` spør om og godtar, er det kommandoen
 * tar imot, for mange utkast. Utkastene er trukket med et fast frø.
 */

import { describe, expect, it } from 'vitest';
import type { Svarutkast } from '../kommandoer/kommando.ts';
import { kravposterI } from '../spor/vederlag/format.ts';
import { type Vederlagsutkast, vederlagsutkastet } from '../spor/vederlag/kommando.ts';
import { KJERNE } from '../versjon.ts';
import {
  type Data,
  fastSum,
  justert,
  KLAR_OVER,
  PAABEROPELSE,
  sak,
  vederlagskrav,
  vederlagssvar,
} from './brevsak.ts';

type Sak = ReturnType<typeof sak>;
type Utkast = { hele: Data; poster: Record<string, Data> };

const POSTENE = {
  P1: fastSum('Betong', 100000),
  P2: { ...fastSum('Forstyrrelser', 100000), saerskilt: 'produktivitet' },
  P3: { beskrivelse: 'Graving', oppgjoersform: 'enhetspriser' },
  P4: { ...justert('Sprengning'), enhetspris: '100 kr per kubikkmeter' },
  P5: { beskrivelse: 'Pumping', oppgjoersform: 'regningsarbeid' },
  P6: { beskrivelse: 'Rigg', saerskilt: 'rigg_og_drift', beloep: 100000 },
};

/** Verdiene utkastene trekkes av. `undefined` er ubesvart. */
const HELE = {
  hovedkrav_varslet_i_tide: [undefined, true, false, false],
  mener_om_varselet: [undefined, 'mangler', 'for_sent'],
};
const IPOSTEN: Record<string, readonly unknown[]> = {
  vurdering: [undefined, 'godkjent', 'delvis', 'avslaatt'],
  godkjent_beloep: [undefined, 0, 40000, 100000],
  aksepterer: [undefined, true, false],
  oensket_oppgjoersform: [undefined, 'enhetspriser', 'regningsarbeid'],
  oensket_justert: [undefined, true],
  krever_tilbud: [undefined, true, false],
  hvis_kravets_form: [undefined, true],
  varslet_i_tide: [undefined, true, false],
  mener_om_varselet: [undefined, 'mangler', 'for_sent'],
  godtar_justering: [undefined, true, false],
  saerskilt_varslet_i_tide: [undefined, true, false],
  saerskilt_mener_om_varselet: [undefined, 'mangler', 'for_sent'],
  begrenset_beloep: [undefined, 0, 30000, 90000],
  hvis_for_sent: [undefined, 0, 20000, 'gjelder_ikke'],
  staar_igjen: [undefined, 'Riggen'],
  // Varslene kravposten bygger på, eller et annet varsel.
  mot_varslene: [undefined, 'varslene', 'et_annet'],
  saerskilt_mot_varslene: [undefined, 'varslene', 'et_annet'],
};

/** Mulberry32, så det samme frøet gir de samme utkastene. */
function terning(froe: number) {
  let a = froe;
  return (n: number) => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) % n;
  };
}

function medKravet(svikt: boolean, poster: readonly (keyof typeof POSTENE)[]): Sak {
  const s = sak();
  s.send(
    'TE',
    svikt
      ? {
          ...PAABEROPELSE,
          innhold: { hovedkategori: 'svikt', underkategori: 'medvirkning', ...KLAR_OVER },
        }
      : PAABEROPELSE
  );
  s.send('TE', vederlagskrav(poster.map((p) => POSTENE[p])));
  return s;
}

const postenI = (s: Sak, betegnelse: string) =>
  kravposterI(s.u().spor.vederlag.gjeldendeKrav!).find((p) => p.betegnelse === betegnelse)!;
const varsleneI = (s: Sak, post: string, felt: string): string[] =>
  (postenI(s, post).varsler ?? []).flatMap((v) =>
    (v.hjemmel === '34.1.3') === (felt === 'saerskilt_mot_varslene') ? [v.id] : []
  );
const utenTomme = (x: Data): Data =>
  Object.fromEntries(Object.entries(x).filter(([, v]) => v !== undefined));
const somSvar = (s: Sak, { hele, poster }: Utkast) =>
  vederlagssvar(
    s,
    Object.fromEntries(
      Object.entries(poster).map(([p, v]) => [
        p,
        Object.fromEntries(
          Object.entries(utenTomme(v)).map(([felt, verdi]) => [
            felt,
            !felt.endsWith('mot_varslene')
              ? verdi
              : verdi === 'varslene'
                ? varsleneI(s, p, felt)
                : ['et-annet-varsel'],
          ])
        ),
      ])
    ),
    utenTomme(hele)
  );
const lagene = (s: Sak, x: Utkast): Vederlagsutkast =>
  vederlagsutkastet(somSvar(s, x) as unknown as Svarutkast, s.u(), KJERNE.regler);
const godtas = (s: Sak, x: Utkast): boolean => {
  const regel = s.avvist('BH', { type: 'brev', svar: [somSvar(s, x)] });
  expect([null, 'UGYLDIG_VURDERING']).toContain(regel);
  return regel === null;
};

/** Spørsmålene som `P1.felt`, og bare `felt` for hele kravet. */
function navnene(s: Sak, liste: Vederlagsutkast['stilt'] | undefined): string[] {
  const poster = kravposterI(s.u().spor.vederlag.gjeldendeKrav!);
  return (liste ?? []).map(({ spoersmaal, gjelder }) =>
    gjelder ? `${poster.find((p) => p.id === gjelder)!.betegnelse}.${spoersmaal}` : spoersmaal
  );
}
const med = (x: Utkast, navn: string, verdi: unknown): Utkast => {
  const [post, felt] = navn.split('.') as [string, string | undefined];
  return felt
    ? { ...x, poster: { ...x.poster, [post]: { ...x.poster[post], [felt]: verdi } } }
    : { ...x, hele: { ...x.hele, [post]: verdi } };
};
const svaretPaa = (x: Utkast, navn: string): unknown => {
  const [post, felt] = navn.split('.') as [string, string | undefined];
  return felt ? x.poster[post]?.[felt] : x.hele[post];
};
/**
 * Kommandoen tar også imot et svar som ikke sier noe: at byggherren ikke krever tilbud, en tom liste over varsler,
 * og beløpet som følger av at hele kravposten er godkjent eller avslått.
 */
const sierNoe = (s: Sak, navn: string, verdi: unknown): boolean =>
  verdi !== undefined &&
  !(
    navn.endsWith('mot_varslene') && !varsleneI(s, ...(navn.split('.') as [string, string])).length
  ) &&
  !(navn.endsWith('.krever_tilbud') && verdi === false) &&
  !navn.endsWith('.godkjent_beloep');
const verdiene = (navn: string): readonly unknown[] => {
  const felt = navn.split('.')[1];
  return felt ? (IPOSTEN[felt] ?? []) : HELE[navn as keyof typeof HELE];
};
const alleFelt = (betegnelser: readonly string[]) => [
  ...Object.keys(HELE),
  ...betegnelser.flatMap((p) => Object.keys(IPOSTEN).map((f) => `${p}.${f}`)),
];

/** Utkastet som i skjemaet: byggherren svarer på de spørsmålene som stilles, til ikke noe påkrevd mangler. */
function utfylt(s: Sak, kast: (n: number) => number, betegnelser: string[]): Utkast {
  let x: Utkast = { hele: {}, poster: Object.fromEntries(betegnelser.map((p) => [p, {}])) };
  const spurt = new Set<string>();
  for (let runde = 0; runde < 60; runde++) {
    const l = lagene(s, x);
    const neste = navnene(s, l.stilt).find((n) => !spurt.has(n));
    if (!neste) break;
    spurt.add(neste);
    const valgene = verdiene(neste).filter((v) => {
      const etter = lagene(s, med(x, neste, v));
      return !etter.ugyldig.length && !navnene(s, etter.ubesvart).includes(neste);
    });
    if (valgene.length) x = med(x, neste, valgene[kast(valgene.length)]);
  }
  return x;
}

/** Utkastet med tilfeldige svar, også på det som ikke stilles. */
const tilfeldig = (kast: (n: number) => number, betegnelser: string[]): Utkast => {
  let x: Utkast = { hele: {}, poster: Object.fromEntries(betegnelser.map((p) => [p, {}])) };
  for (const n of alleFelt(betegnelser))
    if (kast(3) === 0) x = med(x, n, verdiene(n)[kast(verdiene(n).length)]);
  return x;
};

const KRAVENE = [
  ...(Object.keys(POSTENE) as (keyof typeof POSTENE)[]).map((p) => [p] as const),
  ['P1', 'P4'],
  ['P2', 'P5'],
] as const;
const TILFELLENE = [true, false].flatMap((svikt) =>
  KRAVENE.map(
    (poster) => [svikt ? 'svikt' : 'endring', poster.join(' og '), svikt, poster] as const
  )
);

describe.each(TILFELLENE)('svaret på kravet i kategorien %s med %s', (...tilfellet) => {
  const [, , svikt, poster] = tilfellet;
  const s = medKravet(svikt, poster);
  const betegnelser = poster.map((_, i) => `P${i + 1}`);
  const kast = terning(3560 + poster.length + Number(svikt));
  const utkastene = [
    ...Array.from({ length: 12 }, () => utfylt(s, kast, betegnelser)),
    ...Array.from({ length: 40 }, () => tilfeldig(kast, betegnelser)),
  ];

  it('mangler og avviser det samme som kommandoen', () => {
    const antall = { godtatt: 0, avvist: 0 };
    for (const x of utkastene) {
      const l = lagene(s, x);
      const kan = !l.ubesvart.length && !l.ugyldig.length;
      expect([x, kan]).toEqual([x, godtas(s, x)]);
      antall[kan ? 'godtatt' : 'avvist']++;
    }
    expect(antall.godtatt).toBeGreaterThan(2);
    expect(antall.avvist).toBeGreaterThan(2);
  });

  it('stiller hvert spørsmål kommandoen tar imot et svar på, og ingen andre', () => {
    for (const x of utkastene.filter((x) => godtas(s, x)).slice(0, 3)) {
      const stilt = navnene(s, lagene(s, x).stilt);
      for (const n of alleFelt(betegnelser)) {
        if (stilt.includes(n)) continue;
        const tarImot = verdiene(n).filter((v) => sierNoe(s, n, v) && godtas(s, med(x, n, v)));
        expect([x, n, tarImot]).toEqual([x, n, []]);
      }
      // Feilen står et annet sted når innsigelsen ikke gjelder noen kravpost (VS-U165), og når det som står igjen,
      // alt er beskrevet for en kravpost innsigelsen ikke gjelder (VS-U164).
      const kanBesvares = (n: string) =>
        verdiene(n).some(
          (v) =>
            v !== undefined &&
            navnene(s, lagene(s, med(x, n, v)).ugyldig).every(
              (u) =>
                u === 'hovedkrav_varslet_i_tide' ||
                (n.endsWith('.hvis_for_sent') && u.endsWith('.staar_igjen'))
            )
        );
      expect([x, stilt.filter((n) => !kanBesvares(n))]).toEqual([x, []]);
      const besvart = alleFelt(betegnelser).filter((n) => sierNoe(s, n, svaretPaa(x, n)));
      expect([x, stilt]).toEqual([x, expect.arrayContaining(besvart)]);
    }
  });

  it('sier om svaret kan sendes uten hvert av de stilte spørsmålene', () => {
    for (const x of utkastene.filter((x) => godtas(s, x)).slice(0, 3)) {
      const l = lagene(s, x);
      const valgfri = navnene(s, l.valgfri);
      for (const n of navnene(s, l.stilt)) {
        const uten = med(x, n, undefined);
        const mangler = navnene(s, lagene(s, uten).ubesvart).includes(n);
        expect([x, n, valgfri.includes(n)]).toEqual([x, n, !mangler]);
        if (mangler) expect(godtas(s, uten)).toBe(false);
      }
    }
  });
});
