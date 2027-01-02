/**
 * Fristkravet i en KOE som bestrider en endringsordre, i skjemaet for en ny endringsordre, i saksvisningen
 * og i forhåndsvisningen (#3325). Forløpene er de samme som i `kjerne/tester/fristkravetforloep.test.ts`.
 */
import '@testing-library/jest-dom/vitest';
import { afterEach, describe, expect, it } from 'vitest';
import { cleanup, render, screen } from '@testing-library/svelte';
import {
  aksepten,
  bestridelsen,
  endringsordren,
  fristkravet,
  fristpost,
  kjoert,
  svaret,
  utledningen,
} from '#kjerne/tester/postforloep.ts';
import type { Handling } from '#kjerne/tester/klient.ts';
import { utsagneneBrevetOmtaler } from '#kjerne/kommandoer/bestridelse.ts';
import { KJERNE } from '#kjerne/versjon.ts';
import {
  kraveneIKoeSaken,
  lesEndringsordrenSakenBestrider,
  type KravISkjemaet,
} from '#lib/kjernesak/endringsordre.ts';
import Endringsordreposter from '../Endringsordreposter.svelte';
import {
  fristeneI,
  inngaarI,
  kravverdi,
  medDageneSomStaar,
  medSaken,
  postkommandoene,
  tattUt,
  type KoeISkjemaet,
  type Postvalg,
} from '../endringsordre';
import { kravetOgSvaretIFristen } from '../fristoversikt';
import { brevene } from '../lesing';

afterEach(cleanup);

type Frist = [frist: number, dager: number, bestrider?: string[]];
const fristene = (frister: Frist[]) =>
  frister.map(([frist_id, dager, mot]) => ({ frist_id, dager, ...(mot && { bestrider: mot }) }));
const posten = (navn: string, frister: Frist[]) => ({
  ...fristpost(navn, 1, 1),
  frister: fristene(frister),
});
const kravet = (frister: Frist[]) => fristkravet(2, [], 'K2-f', { frister: fristene(frister) });
const toFristerIF2 = [
  endringsordren(1, [], {
    poster: [
      posten('F1', [[1, 10]]),
      posten('F2', [
        [1, 5],
        [2, 7],
      ]),
    ],
  }),
  bestridelsen(2, 1, ['F1', 'F2']),
];

/** KOE-2 med fristkravet slik skjemaet for endringsordren leser den. */
async function koe2(steg: readonly Handling[]): Promise<KoeISkjemaet> {
  const bane = (await kjoert(steg)).sak('KOE-2');
  const journal = await bane.journal();
  const kravene = kraveneIKoeSaken(bane.sakId, journal, 'sak KOE-2');
  if (!Array.isArray(kravene)) throw new Error(kravene.melding);
  return {
    sakId: bane.sakId,
    tittel: 'Saken KOE-2',
    sakskode: { kode: 'koe', loepenummer: 2 },
    versjon: journal.at(-1)!.versjon,
    journal,
    kravene,
  };
}

/** Dagene i posten skjemaet fyller ut for kravet, og dagene i kolonnen «Krevd». */
async function postenISkjemaet(steg: readonly Handling[]) {
  const sak = await koe2(steg);
  const valg = medSaken({ poster: [], avslag: [] }, sak, () => 'p1');
  const [post] = postkommandoene(valg, [sak]).poster;
  const krav = sak.kravene[0] as Extract<KravISkjemaet, { spor: 'frist' }>;
  return {
    sak,
    valg,
    dager: post?.spor === 'frist' && post.frister.map((f) => [f.frist_id, f.dager]),
    krevd: kravverdi(krav).map(([verdi]) => verdi),
  };
}

const visPosten = ({ sak, valg }: Awaited<ReturnType<typeof postenISkjemaet>>) =>
  render(Endringsordreposter, {
    spor: 'frist',
    prefiks: 'eo',
    sakene: [sak],
    valg,
    aapen: 'post:p1',
  });

describe('posten i skjemaet for endringsordren har alle fristene, også dem som står (EO-U73, EO-U84)', () => {
  it('K23: 30 dager partene er enige om, og 5 dager som står', async () => {
    const steg = [
      endringsordren(1, [], {
        poster: [
          posten('F1', [
            [1, 20],
            [2, 5],
          ]),
        ],
      }),
      bestridelsen(2, 1, ['F1']),
      kravet([[1, 40]]),
      svaret(2, [30]),
      aksepten(2, 'S2-f'),
    ];
    const p = await postenISkjemaet(steg);
    expect(p.dager).toEqual([
      [1, 30],
      [2, 5],
    ]);
    expect(p.krevd).toEqual(['40 dager']);
  });

  it('K17: 5 dager fra F2 og 11 dager, etter at F1 ikke lenger er bestridt', async () => {
    const p = await postenISkjemaet([
      ...toFristerIF2,
      kravet([
        [1, 20],
        [2, 12],
      ]),
      svaret(2, [0, 11]),
      aksepten(2, 'S2-f'),
    ]);
    expect(p.dager).toEqual([
      [1, 5],
      [2, 11],
    ]);
  });

  it('før svaret er bare dagene som står, fylt ut', async () => {
    const p = await postenISkjemaet([...toFristerIF2, kravet([[2, 12]])]);
    expect(p.valg.poster[0]).toMatchObject({ dager: { 'registrert 1': '5', 'registrert 2': '' } });
    expect(p.krevd).toEqual(['12 dager']);
  });

  it('skjemaet sier at det ikke er krevd noen endring av dagene som står', async () => {
    visPosten(await postenISkjemaet([...toFristerIF2, kravet([[2, 12]])]));
    expect(
      screen.getByText(
        'Posten som er bestridt, gir 5 dager. Totalentreprenøren krever ingen endring av dem.'
      )
    ).toBeInTheDocument();
  });

  it('gir flere poster dagene som står, sier skjemaet at det er summen', async () => {
    const steg = [
      endringsordren(1, [], {
        poster: [
          posten('F1', [
            [1, 10],
            [2, 3],
          ]),
          posten('F2', [
            [1, 5],
            [2, 7],
          ]),
        ],
      }),
      bestridelsen(2, 1, ['F1', 'F2']),
      kravet([[2, 12]]),
    ];
    visPosten(await postenISkjemaet(steg));
    expect(
      screen.getByText(
        'De bestridte postene gir til sammen 15 dager. Totalentreprenøren krever ingen endring av dem.'
      )
    ).toBeInTheDocument();
  });

  it('gjelder kravet om fristen bare F1, sier skjemaet at dagene i F2 skal med i antallet', async () => {
    const steg = [
      ...toFristerIF2,
      kravet([
        [1, 12, ['F1']],
        [2, 9],
      ]),
    ];
    visPosten(await postenISkjemaet(steg));
    expect(
      screen.getByText(
        'De bestridte postene gir også 5 dager som totalentreprenøren ikke krever endret. Ta dem med i antallet.'
      )
    ).toBeInTheDocument();
    expect((await postenISkjemaet([...steg, svaret(2, [12, 9])])).dager).toEqual([
      [1, 17],
      [2, 9],
    ]);
  });

  it('avslo byggherren dagene for en frist, sier skjemaet hva det er etter svaret, ikke at svaret ga dem', async () => {
    const p = await postenISkjemaet([
      ...toFristerIF2,
      kravet([
        [1, 20],
        [2, 12],
      ]),
      svaret(2, [0, 11]),
      aksepten(2, 'S2-f'),
    ]);
    (p.valg.poster[0] as { dager: Record<string, string> }).dager['registrert 2'] = '8';
    visPosten(p);
    expect(
      screen.getByText('Etter byggherrens svar er det 5 dager for 2 Overtakelse.')
    ).toBeInTheDocument();
    expect(
      screen.getByText(/Posten avviker fra dagene etter byggherrens svar\./)
    ).toBeInTheDocument();
  });

  it('svarer posten på et krav til om den samme fristen, må byggherren skrive det samlede antallet', async () => {
    const fristen = { noekkel: 'f', navn: 'Overtakelse', betegnelse: 'Overtakelse' };
    const saken = (noekkel: string, krevd: number | null, staar?: number): KoeISkjemaet => ({
      sakId: noekkel,
      tittel: noekkel,
      sakskode: null,
      versjon: 1,
      journal: [],
      kravene: [
        {
          noekkel,
          sakId: noekkel,
          gjelder: noekkel,
          spor: 'frist',
          frister: [{ ...fristen, krevd, ...(staar ? { staar } : {}) }],
          enighet: null,
        },
      ],
    });
    const sakene = [saken('a', null, 5), saken('b', 10), saken('c', null, 3)];
    const start = medSaken({ poster: [], avslag: [] }, sakene[0]!, () => 'p1');
    const dagene = (v: Postvalg) => (v.poster[0] as { dager: Record<string, string> }).dager.f;
    const med = (v: Postvalg, k: string) => medDageneSomStaar(v, inngaarI(v, 'p1', k), sakene);

    expect(dagene(start)).toBe('5');
    expect(dagene(med(start, 'c'))).toBe('8');
    const samlet = med(start, 'b');
    expect(dagene(samlet)).toBe('');
    expect(fristeneI(samlet.poster[0]!, sakene)).toEqual([{ ...fristen, krevd: 10, staar: 5 }]);
    expect(dagene(medDageneSomStaar(samlet, tattUt(samlet, 'p1', 'b'), sakene))).toBe('5');
    // En annen frist holder posten åpen mens kravet med de 5 dagene tas ut.
    const annen = saken('d', 4);
    (annen.kravene[0] as { frister: { noekkel: string }[] }).frister[0]!.noekkel = 'g';
    const alle = [...sakene, annen];
    const bytt = (v: Postvalg, ny: Postvalg) => medDageneSomStaar(v, ny, alle);
    const medG = bytt(start, inngaarI(start, 'p1', 'd'));
    const utenF = bytt(medG, tattUt(medG, 'p1', 'a'));
    expect(dagene(bytt(utenF, inngaarI(utenF, 'p1', 'b')))).toBe('');
    const skrevet = { ...start, poster: [{ ...start.poster[0]!, dager: { f: '12' } }] } as Postvalg;
    expect(dagene(med(skrevet, 'b'))).toBe('12');
  });
});

it('K10: kortet med kravet og svaret viser ikke frist 1 når bestridelsen av F1 er trukket', async () => {
  const steg = [
    endringsordren(1, [], { poster: [posten('F1', [[1, 10]]), posten('F2', [[2, 5]])] }),
    bestridelsen(2, 1, ['F1', 'F2']),
    kravet([
      [1, 20],
      [2, 12],
    ]),
    svaret(2, [0, 0]),
  ];
  const fristeneIKortet = async (x: readonly Handling[]) => {
    const u = await utledningen(await kjoert(x), 'KOE-2');
    return kravetOgSvaretIFristen(u, brevene(u))!.frister.map((f) => [f.fristId, f.krevd]);
  };
  expect(await fristeneIKortet(steg)).toEqual([
    [1, 20],
    [2, 12],
  ]);
  const utenF1 = fristkravet(2, [null, 12], 'K3', {
    trekker: ['Overtakelse'],
    trekker_bestridelsen: ['F1'],
  });
  const trukket = [...steg, utenF1];
  expect(await fristeneIKortet(trukket)).toEqual([[2, 12]]);
});

// EO-U95, lesning i.
it('forhåndsvisningen leser KOE-4, som endringsordren omfatter, når bestridelsen av avslaget trekkes', async () => {
  const k = await kjoert([
    {
      handling: 'krav',
      sak: 'KOE-4',
      spor: 'forhold',
      navn: 'K4-g',
      underkategori: 'irregulaer_endring',
    } as Handling,
    fristkravet(4, [9]),
    endringsordren(1, ['KOE-4'], {
      poster: [posten('F1', [[1, 5]])],
      avslag: [{ gjelder: 'K4-f', navn: 'A1' }],
    }),
    bestridelsen(2, 1, ['F1', 'A1']),
  ]);
  const baner = ['EO-1', 'KOE-2', 'KOE-4'].map((kode) => k.sak(kode));
  const sak2 = k.sak('KOE-2');
  const lest = await lesEndringsordrenSakenBestrider(
    sak2.sakId,
    await sak2.journal(),
    async (sakId) => {
      const bane = baner.find((b) => b.sakId === sakId)!;
      return {
        sakId,
        tittel: null,
        sakskode: bane.sakskode!,
        versjon: 1,
        journal: await bane.journal(),
      };
    }
  );
  const u = await utledningen(k, 'KOE-2');
  const a1 = u.bestridelsen!.utsagn.find((b) => !b.staar)!.id;
  const omtalt = utsagneneBrevetOmtaler(
    { type: 'trekk_av_bestridelse', utsagn: [a1] },
    u,
    lest,
    KJERNE
  );
  expect(omtalt).toMatchObject({ navn: new Map([[a1, { art: 'avslag' }]]) });
});
