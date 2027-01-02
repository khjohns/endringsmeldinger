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
  medSaken,
  postkommandoene,
  tattUt,
  utenDageneForFristerUte,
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
    expect(fristeneI(p.valg.poster[0]!, [p.sak]).map((f) => [f.noekkel, f.dager])).toEqual([
      ['registrert 2', ''],
      ['registrert 1', '5'],
    ]);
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
      screen.getByText('Etter byggherrens svar er fristforlengelsen 5 dager.')
    ).toBeInTheDocument();
    expect(screen.getByText(/Du har oppgitt et annet antall dager\./)).toBeInTheDocument();
  });

  describe('når posten svarer på flere krav', () => {
    type Krevd = [navn: string, krevd: number | null, staar?: number];
    const saken = (
      noekkel: string,
      frister: Krevd[],
      enighet: Record<string, number> | null = null
    ): KoeISkjemaet => ({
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
          frister: frister.map(([navn, krevd, staar]) => ({
            noekkel: navn,
            navn,
            betegnelse: navn,
            krevd,
            ...(staar !== undefined ? { staar } : {}),
          })),
          enighet,
        },
      ],
    });
    const sakene = [
      saken('fem dager står', [['f', null, 5]]),
      saken('krever 10', [['f', 10]]),
      saken('tre dager står', [['f', null, 3]]),
      saken('null dager står', [['f', null, 0]]),
      saken('enige om 10', [['f', 20]], { f: 10 }),
      saken('en annen frist', [['g', 4]]),
    ];
    const medBare = (navn: string) =>
      medSaken({ poster: [], avslag: [] }, sakene.find((s) => s.sakId === navn)!, () => 'p1');
    const inn = (v: Postvalg, krav: string) =>
      utenDageneForFristerUte(inngaarI(v, 'p1', krav), sakene);
    const ut = (v: Postvalg, krav: string) =>
      utenDageneForFristerUte(tattUt(v, 'p1', krav), sakene);
    const skriv = (v: Postvalg, tekst: string): Postvalg => ({
      ...v,
      poster: v.poster.map((p) => (p.spor === 'frist' ? { ...p, dager: { f: tekst } } : p)),
    });
    const fristen = (v: Postvalg) => fristeneI(v.poster[0]!, sakene).find((f) => f.noekkel === 'f');

    it('er dagene som står, summen for kravene', () => {
      const v = inn(medBare('fem dager står'), 'tre dager står');
      expect(fristen(v)).toMatchObject({ dager: '8', staar: 8, staarIFlere: true });
    });

    it('teller en post med 0 dager med når flere poster gir dagene', () => {
      const v = inn(medBare('null dager står'), 'fem dager står');
      expect(fristen(v)).toMatchObject({ dager: '5', staar: 5, staarIFlere: true });
    });

    it('må byggherren skrive det samlede antallet når et av kravene krever noe for fristen', () => {
      const v = inn(medBare('fem dager står'), 'krever 10');
      expect(fristen(v)).toMatchObject({ dager: '', krevd: 10, staar: 5 });
      expect(fristen(ut(v, 'krever 10'))?.dager).toBe('5');
    });

    it('følger dagene i enigheten ikke med til et annet krav om den samme fristen', () => {
      const samlet = inn(medBare('enige om 10'), 'en annen frist');
      expect(fristen(samlet)?.dager).toBe('10');
      const v = inn(ut(samlet, 'enige om 10'), 'fem dager står');
      const [post] = postkommandoene(v, sakene).poster;
      expect(post).toMatchObject({
        frister: [
          { navn: 'f', dager: 5 },
          { navn: 'g', dager: 0 },
        ],
      });
    });

    it('står dagene byggherren har skrevet, til fristen går ut av posten', () => {
      const v = inn(skriv(medBare('fem dager står'), '12'), 'krever 10');
      expect(fristen(v)?.dager).toBe('12');
      const medG = ut(ut(inn(v, 'en annen frist'), 'krever 10'), 'fem dager står');
      expect(fristen(inn(medG, 'krever 10'))?.dager).toBe('');
    });

    it('er et felt byggherren har tømt, fortsatt tomt', () => {
      const v = skriv(medBare('fem dager står'), '');
      expect(fristen(v)?.dager).toBe('');
      expect(fristen(inn(v, 'tre dager står'))?.dager).toBe('');
    });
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
  });
  const trukket = [...steg, utenF1];
  expect(await fristeneIKortet(trukket)).toEqual([[2, 12]]);
});

it('forhåndsvisningen leser KOE-4, som endringsordren omfatter, når kravet bare gjelder avslaget', async () => {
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
    {
      type: 'krav',
      spor: 'frist',
      innhold: { frister: [{ frist_id: 2, dager: 12, bestrider: [a1] }] },
    },
    u,
    lest,
    KJERNE
  );
  expect(omtalt).toMatchObject({
    navn: new Map([[a1, expect.stringContaining('avslaget på kravet om fristforlengelse')]]),
  });
});
