/**
 * Forløpene for fristkravet i en KOE som bestrider en endringsordre (#3325). Kravet har bare fristene det er
 * krevd noe for, og hver av dem sier hvilke poster og avslag den gjelder. K1 til K13 er fra
 * https://github.com/khjohns/endringsmeldinger/issues/3325#issuecomment-8300324164, og K14 til K22 fra
 * https://github.com/khjohns/endringsmeldinger/issues/3325#issuecomment-8300490638. EO-1 gir F1 10 dager for
 * frist 1 og F2 5 dager for frist 2, når ikke annet står.
 */

import { describe, expect, it } from 'vitest';
import { betegnelsen, innholdIFristen } from '../../kjerne/spor/frist/format.ts';
import { fristvurderinger } from '../../kjerne/spor/frist/frysing.ts';
import { forserbareDager } from '../../kjerne/spor/frist/utledning.ts';
import type { Handling } from '../../kjerne/tester/klient.ts';
import {
  aksepten,
  avvisningen,
  bestrider,
  bestridelsen,
  endringsordren,
  fristkravet,
  fristpost,
  kjoert,
  nyttSvar,
  svaret,
  trekketAvBestridelsen,
  utledningen,
  type Data,
} from '../../kjerne/tester/postforloep.ts';
import type { BestridtUtsagn } from '../../kjerne/typer.ts';
import { forlengelseneISakene } from '../../kjerne/utledning/forlengelsene.ts';
import { dageneEtterSvaret, dageneFristenHar } from '../../kjerne/utledning/oppgjoeret.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { fullmaktsverdi } from '../fullmakt.ts';

/** En frist med dagene, og det den gjelder når kravet oppgir det. */
type Frist = [frist: number, dager: number, bestrider?: string[]];

const fristene = (frister: Frist[]) =>
  frister.map(([frist_id, dager, mot]) => ({ frist_id, dager, ...(mot && { bestrider: mot }) }));
const posten = (navn: string, frister: Frist[]) => ({
  ...fristpost(navn, 1, 1),
  frister: fristene(frister),
});
const kravet = (frister: Frist[], navn = 'K2-f', mer: Data = {}) =>
  fristkravet(2, [], navn, { frister: fristene(frister), ...mer });

/** Kravet om frist 1 trekkes. */
const OVERTAKELSEN = { trekker: ['Overtakelse'] };

const regelen = async (steg: readonly Handling[], siste: Handling) =>
  (await avvisningen(steg, siste))?.regel ?? null;
async function medGodtatt(steg: readonly Handling[], ...neste: Handling[]): Promise<Handling[]> {
  const ut = [...steg];
  for (const x of neste) {
    expect(await avvisningen(ut, x)).toBeNull();
    ut.push(x);
  }
  return ut;
}
async function sakene(steg: readonly Handling[], koder = ['EO-1', 'KOE-2']) {
  const k = await kjoert(steg);
  return Promise.all(koder.map(async (sakId) => ({ sakId, u: await utledningen(k, sakId) })));
}
const koe2 = async (steg: readonly Handling[]) => (await sakene(steg, ['KOE-2']))[0]!.u;
/** Dagene fullmakten i en annen sak regner med, per frist. */
async function dagene(steg: readonly Handling[], koder?: string[]) {
  const sum: Record<number, number> = {};
  for (const f of forlengelseneISakene(await sakene(steg, koder)).forFullmakten)
    sum[f.fristId] = (sum[f.fristId] ?? 0) + f.dager;
  return sum;
}
/** Fristene i det gjeldende kravet, med dagene. */
async function krevd(steg: readonly Handling[]) {
  const { gjeldendeKrav } = (await koe2(steg)).spor.frist;
  return gjeldendeKrav && innholdIFristen(gjeldendeKrav).frister.map((f) => [f.frist_id, f.dager]);
}

/** Lesingen av et svar med `dager` på det gjeldende kravet. Testklienten sender aldri flere enn kravet har. */
async function forMangeDager(steg: readonly Handling[], dager: number[]) {
  const krav = (await koe2(steg)).spor.frist.gjeldendeKrav!;
  return () => fristvurderinger({ frister: dager.map((d) => ({ dager: d })) }, krav);
}
const FOR_MANGE = 'svaret må ha én vurdering for hver frist i kravet';

const eo1 = (...poster: Data[]) => endringsordren(1, [], { poster });
const toPoster = [
  eo1(posten('F1', [[1, 10]]), posten('F2', [[2, 5]])),
  bestridelsen(2, 1, ['F1', 'F2']),
];
const sammeFrist = [
  eo1(posten('F1', [[1, 10]]), posten('F2', [[1, 5]])),
  bestridelsen(2, 1, ['F1', 'F2']),
];
const enPost = (frist1: number, frist2: number) => [
  eo1(
    posten('F1', [
      [1, frist1],
      [2, frist2],
    ])
  ),
  bestridelsen(2, 1, ['F1']),
];
const utenF1 = trekketAvBestridelsen(2, ['F1']);
const avslagetGodtattOgF1Trukket = [
  ...toPoster,
  kravet([
    [1, 20],
    [2, 12],
  ]),
  svaret(2, [0, 0]),
  { ...aksepten(2, 'S2-f'), trekker_bestridelsen: ['F1'] },
];
const TETT_BYGG = { nummer: '9', navn: 'Tett bygg', dager: 7 };

describe('kravet når det sendes', () => {
  it('en frist som står uendret, er ikke et krav og avvises (EO-U84)', async () => {
    const medUendret = kravet([
      [1, 10],
      [2, 12],
    ]);
    expect(await avvisningen(toPoster, medUendret)).toEqual({
      regel: 'FRISTEN_STAAR_UENDRET',
      melding:
        'Endringsordren gir allerede 10 dager for fristen 2 Overtakelse. Ta fristen ut av kravet hvis antallet skal stå.',
    });
    expect(await regelen(toPoster, kravet([[2, 12]]))).toBeNull();
  });

  it('kravet lagrer hva hver frist gjelder når det er entydig, og en felles frist gjelder begge postene (EO-U73)', async () => {
    const gjelder = async (steg: readonly Handling[]) => {
      const k = await kjoert(steg);
      const { gjeldendeKrav } = (await utledningen(k, 'KOE-2')).spor.frist;
      return Promise.all(
        innholdIFristen(gjeldendeKrav!).frister.map((f) => k.navn.navngi(f.bestrider))
      );
    };
    const begge = kravet([
      [1, 20],
      [2, 12],
    ]);
    expect(await gjelder([...toPoster, begge])).toEqual([['F1'], ['F2']]);
    expect(await gjelder([...sammeFrist, kravet([[1, 20]])])).toEqual([['F1', 'F2']]);
  });

  it('en frist kan ikke gjelde en annen post enn den som har den, eller noe saken ikke bestrider', async () => {
    expect(await regelen(toPoster, kravet([[1, 20, ['F2']]]))).toBe('FRISTKRAVET_UTEN_UTSAGN');
    const bareF1 = [toPoster[0]!, bestridelsen(2, 1, ['F1'])];
    expect(await regelen(bareF1, kravet([[1, 20, ['F2']]]))).toBe('FRISTKRAVET_UTEN_UTSAGN');
  });
});

describe('forløpene for fristkravet', () => {
  it('K1: byggherren svarer ikke på frist 1, som ikke er krevd, og den står på 10 dager når F1 er trukket', async () => {
    const steg = await medGodtatt([...toPoster, kravet([[2, 12]])], utenF1);
    expect(await krevd(steg)).toEqual([[2, 12]]);
    expect(await forMangeDager(steg, [3, 12])).toThrow(FOR_MANGE);
    expect(await dagene(await medGodtatt(steg, svaret(2, [12])))).toEqual({ 1: 10, 2: 12 });
  });

  it('K5: F1 er fortsatt trukket når svaret på 11 dager for F2 godtas', async () => {
    expect(await krevd(avslagetGodtattOgF1Trukket)).toEqual([[2, 12]]);
    expect(await forMangeDager(avslagetGodtattOgF1Trukket, [10, 11])).toThrow(FOR_MANGE);
    const steg = await medGodtatt(
      avslagetGodtattOgF1Trukket,
      nyttSvar(2, [11], 'S3-f', 'S2-f'),
      aksepten(2, 'S3-f')
    );
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F2']);
    expect(await dagene(steg)).toEqual({ 1: 10, 2: 11 });
    expect(await forMangeDager(steg, [14, 11])).toThrow(FOR_MANGE);
  });

  it('K5: det neste kravet sammenlignes med det gjeldende, der F1 er ute', async () => {
    expect(await regelen(avslagetGodtattOgF1Trukket, kravet([[2, 14]], 'K3'))).toBeNull();
    const medF1 = kravet(
      [
        [1, 18, ['F1']],
        [2, 14],
      ],
      'K3'
    );
    expect(await bestrider([...avslagetGodtattOgF1Trukket, medF1], 'KOE-2')).toEqual(['F1', 'F2']);
  });

  it('K6: 11 dager for F2 kan godtas når KOE-3 bestrider F1', async () => {
    const steg = await medGodtatt(
      avslagetGodtattOgF1Trukket,
      bestridelsen(3, 1, ['F1']),
      fristkravet(3, [18]),
      nyttSvar(2, [11], 'S3-f', 'S2-f'),
      aksepten(2, 'S3-f')
    );
    expect(await bestrider(steg, 'KOE-3')).toEqual(['F1']);
  });

  it('K7: bestridelsen av F1 og F2 trekkes i to brev etter hverandre, som i ett brev', async () => {
    const steg = [
      eo1(posten('F1', [[1, 10]]), posten('F2', [[2, 5]]), {
        ...fristpost('F3', 1, 1),
        frister: [TETT_BYGG],
      }),
      bestridelsen(2, 1, ['F1', 'F2', 'F3']),
      fristkravet(2, [], 'K2-f', { frister: [{ ...TETT_BYGG, dager: 12 }] }),
    ];
    const ettBrev = await medGodtatt(steg, trekketAvBestridelsen(2, ['F1', 'F2']));
    const toBrev = await medGodtatt(steg, utenF1, trekketAvBestridelsen(2, ['F2']));
    expect(await bestrider(ettBrev, 'KOE-2')).toEqual(['F3']);
    expect(await bestrider(toBrev, 'KOE-2')).toEqual(['F3']);
  });

  it('K8: et krav som tar med F2 igjen, sammenlignes med 15 dager', async () => {
    const steg = await medGodtatt(
      [...sammeFrist, kravet([[1, 20]])],
      kravet([[1, 12, ['F1']]], 'K2', { trekker_bestridelsen: ['F2'] })
    );
    const begge = (dager: number) => kravet([[1, dager, ['F1', 'F2']]], 'K3');
    expect((await avvisningen(steg, begge(10)))?.melding).toContain('Det er 5 dager mindre');
    expect(await regelen(steg, { ...begge(10), bekrefter_lavere_krav: true })).toBeNull();
    expect(await regelen(steg, begge(15))).toBe('FRISTEN_ER_IKKE_TRUKKET');
    expect(await regelen(steg, kravet([[1, 14]], 'K3'))).toBe('FRISTKRAVET_ER_UKLART');
  });

  it('K9: fullmakten regnes av de 30 dagene, ikke av de 5 som står (FR-09)', async () => {
    const saker = await sakene([...enPost(20, 5), kravet([[1, 40]])]);
    const { u } = saker[1]!;
    const svar = {
      spor: 'frist',
      gjelder: u.spor.frist.gjeldendeKrav!.id,
      vurderinger: {
        frist_varsel_ok: true,
        spesifisert_krav_ok: true,
        vilkar_oppfylt: true,
        frister: [{ dager: 30 }],
      },
      resultat: {},
    } as unknown as Parameters<typeof fullmaktsverdi>[0][number];
    const { frister } = fullmaktsverdi([svar], u, new Map(), KJERNE.regler);
    expect(frister.map((f) => [f.fristId, f.dager])).toEqual([[1, 30]]);
    // Frist 2 teller fra endringsordren.
    const { forFullmakten } = forlengelseneISakene(saker, 'KOE-2');
    expect(forFullmakten.map((f) => [f.fristId, f.dager])).toEqual([[2, 5]]);
  });

  it('K10: F1 er 18 dager i EO-2, og KOE-2 har ikke noe krav for frist 1', async () => {
    const steg = await medGodtatt(
      [...toPoster, kravet([[2, 12]])],
      utenF1,
      bestridelsen(3, 1, ['F1']),
      fristkravet(3, [18]),
      endringsordren(2, ['KOE-3'], { poster: [fristpost('F3', 1, 18, ['K3-f'])] })
    );
    expect(await dagene(steg, ['EO-1', 'EO-2', 'KOE-2', 'KOE-3'])).toEqual({ 1: 18, 2: 5 });
    expect(await krevd(steg)).toEqual([[2, 12]]);
  });

  it('K11: 14 dager kan godtas etter et godtatt avslag (EO-U92)', async () => {
    const steg = await medGodtatt(
      [eo1(posten('F1', [[1, 10]])), bestridelsen(2, 1, ['F1']), kravet([[1, 20]])],
      svaret(2, [0]),
      aksepten(2, 'S2-f'),
      nyttSvar(2, [14], 'S3-f', 'S2-f'),
      aksepten(2, 'S3-f')
    );
    expect(await dagene(steg)).toEqual({ 1: 14 });
  });

  it('K11: trekkes også bestridelsen av F1 når avslaget godtas, er hele fristkravet trukket (EO-U96)', async () => {
    const steg = await medGodtatt(
      [eo1(posten('F1', [[1, 10]])), bestridelsen(2, 1, ['F1']), kravet([[1, 20]])],
      svaret(2, [0]),
      { ...aksepten(2, 'S2-f'), trekker_bestridelsen: ['F1'] }
    );
    expect(await krevd(steg)).toBeNull();
    expect(await dagene(steg)).toEqual({ 1: 10 });
    expect(await regelen(steg, nyttSvar(2, [14], 'S3-f', 'S2-f'))).not.toBeNull();
    expect(await bestrider([...steg, kravet([[1, 18]], 'K3')], 'KOE-2')).toEqual(['F1']);
  });

  const medFrist3 = (mot?: string[]) => ({ ...TETT_BYGG, ...(mot && { bestrider: mot }) });

  it('K12: kravet for en frist ingen post har, sier at det gjelder F2, og står når F1 trekkes', async () => {
    const krav = (mot?: string[]) =>
      fristkravet(2, [], 'K2-f', { frister: [...fristene([[2, 12]]), medFrist3(mot)] });
    expect(await regelen(toPoster, krav())).toBe('FRISTKRAVET_ER_UKLART');
    const steg = await medGodtatt(toPoster, krav(['F2']), utenF1, svaret(2, [12, 6]));
    const { frister } = (await koe2(steg)).spor.frist.enighet?.grunnlag.utfall ?? {};
    expect(frister).toBeUndefined();
    expect(await dagene(steg)).toEqual({ 1: 10, 2: 12 });
  });

  it('K14: kravet for frist 3 gjelder F2 og står når kravet for og bestridelsen av F1 trekkes', async () => {
    const krav = fristkravet(2, [], 'K2-f', {
      frister: [
        ...fristene([
          [1, 20],
          [2, 12],
        ]),
        medFrist3(['F2']),
      ],
    });
    const neste = fristkravet(2, [], 'K3', {
      frister: [...fristene([[2, 12]]), medFrist3(['F2'])],
      ...OVERTAKELSEN,
      trekker_bestridelsen: ['F1'],
    });
    const steg = await medGodtatt(toPoster, krav, neste);
    const u = await koe2(steg);
    expect(innholdIFristen(u.spor.frist.gjeldendeKrav!).frister.map(betegnelsen)).toEqual([
      expect.any(String),
      '9 Tett bygg',
    ]);
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F2']);
    expect(await regelen(steg, svaret(2, [12, 7]))).toBeNull();
  });

  it('K15: et avslag uten en post bak har sitt eget krav, som står når F1 trekkes', async () => {
    const foer = [
      {
        handling: 'krav',
        sak: 'KOE-4',
        spor: 'forhold',
        navn: 'K4-g',
        underkategori: 'irregulaer_endring',
      } as Handling,
      fristkravet(4, [], 'K4-f', { frister: fristene([[2, 9]]) }),
      endringsordren(1, ['KOE-4'], {
        poster: [posten('F1', [[1, 5]])],
        avslag: [{ gjelder: 'K4-f', navn: 'A1' }],
      }),
      bestridelsen(2, 1, ['A1', 'F1']),
    ];
    expect(
      await regelen(
        foer,
        kravet([
          [1, 8, ['F1']],
          [2, 12],
        ])
      )
    ).toBe('FRISTKRAVET_ER_UKLART');
    const krav = kravet([
      [1, 8, ['F1']],
      [2, 12, ['A1']],
    ]);
    const steg = await medGodtatt(
      foer,
      krav,
      kravet([[2, 12, ['A1']]], 'K3', { ...OVERTAKELSEN, trekker_bestridelsen: ['F1'] })
    );
    expect(await bestrider(steg, 'KOE-2')).toEqual(['A1']);
    const koder = ['EO-1', 'KOE-2', 'KOE-4'];
    expect(await dagene([...steg, svaret(2, [12])], koder)).toEqual({ 1: 5, 2: 12 });
    expect(await dagene([...steg, svaret(2, [0])], koder)).toEqual({ 1: 5 });
  });

  it('K16: 18 dager for F1 alene er et nytt krav, også når svaret ga 18 dager samlet (TB-18)', async () => {
    const steg = await medGodtatt(
      [...sammeFrist, kravet([[1, 20]])],
      svaret(2, [18]),
      kravet([[1, 18, ['F1']]], 'K3', { trekker_bestridelsen: ['F2'] })
    );
    expect(await regelen(steg, aksepten(2, 'S2-f'))).not.toBeNull();
    expect(await dagene(steg)).toEqual({ 1: 15 });
    const s3: Handling = {
      ...svaret(2, [18]),
      navn: 'S3',
      svar: (svaret(2, [18]).svar as Data[]).slice(1).map((s) => ({ ...s, navn: 'S3-f' })),
    };
    expect(await dagene(await medGodtatt(steg, s3))).toEqual({ 1: 23 });
  });

  it('K16: bestridelsen av F2 kan ikke trekkes alene når kravet gjelder F1 og F2 samlet (EO-U96)', async () => {
    const steg = [...sammeFrist, kravet([[1, 20]])];
    expect(await regelen(steg, trekketAvBestridelsen(2, ['F2']))).toBe('KRAVET_GJELDER_POSTEN');
    const godtar = { ...aksepten(2, 'S2-f'), trekker_bestridelsen: ['F2'] };
    expect(await regelen([...steg, svaret(2, [0])], godtar)).toBe('FRISTKRAVET_ER_UKLART');
  });

  it('K18: et dokument med en eldre godtakelse endrer ikke kravet på 24 dager (EO-U76 punkt 2, OV-U150)', async () => {
    const steg = await medGodtatt(
      [eo1(posten('F1', [[1, 10]])), bestridelsen(2, 1, ['F1']), kravet([[1, 20]])],
      svaret(2, [0]),
      kravet([[1, 24]], 'K3'),
      { ...aksepten(2, 'S2-f'), sendt: '2026-09-20' } as Handling
    );
    expect(await krevd(steg)).toEqual([[1, 24]]);
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F1']);
  });

  it('K19: et nytt krav om frist 2 må besvares for begge fristene', async () => {
    const foer = [
      ...toPoster,
      kravet([
        [1, 20],
        [2, 12],
      ]),
      svaret(2, [14, 0]),
    ];
    const neste = kravet(
      [
        [1, 20],
        [2, 13],
      ],
      'K3'
    );
    const steg = await medGodtatt(foer, neste);
    expect((await koe2(steg)).spor.frist.gjeldendeSvar).toBeNull();
    expect(await regelen(steg, aksepten(2, 'S2-f'))).not.toBeNull();
    expect(await regelen(foer, aksepten(2, 'S2-f')), 'kontrollsak').toBeNull();
  });

  it.each([
    [14, 6],
    [0, 10],
  ])('K20: svarer byggherren %i dager, kan %i dager forseres (FO-U10)', async (svart, dager) => {
    const u = await koe2([...enPost(10, 5), kravet([[1, 20]]), svaret(2, [svart])]);
    expect(forserbareDager(u).map((f) => f.dager)).toEqual([dager]);
  });

  it('K22: to avslag med den samme posten bak seg teller dagene i den én gang', () => {
    const f1 = {
      id: 'F1',
      spor: 'frist',
      navn: 'F1',
      frister: [{ frist_id: 1, navn: 'A', dager: 10 }],
    };
    const bestridt = ['A1', 'A2'].map((id) => ({
      id,
      spor: 'frist',
      staar: [f1],
    })) as unknown as BestridtUtsagn[];
    const frist = { id: 'r1', frist_id: 1, navn: 'A', bestrider: ['A1', 'A2'] };
    expect(dageneFristenHar(frist, bestridt)).toBe(10);
    const svaret = { ...frist, krevd: 20, dager: 14, avslaatt: false };
    expect(dageneEtterSvaret([svaret], bestridt).endringer).toMatchObject([
      { blir: 14, forskjellen: 4, staar: [{ id: 'F1' }] },
    ]);
  });
});
