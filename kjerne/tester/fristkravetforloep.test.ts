/**
 * Forløpene for fristkravet i en KOE som bestrider en endringsordre (#3325). Kravet har bare fristene det er
 * krevd noe for, og hver av dem sier hvilke poster og avslag den gjelder. K1 til K13 er fra
 * https://github.com/khjohns/endringsmeldinger/issues/3325#issuecomment-8300324164, og K14 til K23 fra
 * https://github.com/khjohns/endringsmeldinger/issues/3325#issuecomment-8300490638. EO-1 gir F1 10 dager for
 * frist 1 og F2 5 dager for frist 2, når ikke annet står.
 */

import { describe, expect, it } from 'vitest';
import { betegnelsen, innholdIFristen } from '../spor/frist/format.ts';
import { fristvurderinger } from '../spor/frist/frysing.ts';
import { enighetenOmDagene, forserbareDager } from '../spor/frist/utledning.ts';
import { gjengi } from '../frosset/brevtekst.ts';
import { utledJournal } from '../sakstyper/register.ts';
import type { Handling } from './klient.ts';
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
} from './postforloep.ts';
import type { BestridtUtsagn } from '../typer.ts';
import { forlengelseneISakene } from '../utledning/forlengelsene.ts';
import { dageneEtterSvaret, dageneFristenHar } from '../utledning/oppgjoeret.ts';
import { senkningen } from '../utledning/visning.ts';
import { KJERNE } from '../versjon.ts';

/** En frist med dagene, og det den gjelder når kravet oppgir det. */
type Frist = [frist: number, dager: number, bestrider?: string[]];

const fristene = (frister: Frist[]) =>
  frister.map(([fristId, dager, mot]) => ({
    frist_id: fristId,
    dager,
    ...(mot && { bestrider: mot }),
  }));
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
/** S2-f godtas, og bestridelsen av `poster` trekkes i samme brev. */
const godtarOgTrekker = (...poster: string[]) => ({
  ...aksepten(2, 'S2-f'),
  trekker_bestridelsen: poster,
});
const beggeAvslaatt = [
  ...toPoster,
  kravet([
    [1, 20],
    [2, 12],
  ]),
  svaret(2, [0, 0]),
];
const avslagetGodtatt = [...beggeAvslaatt, aksepten(2, 'S2-f')];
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

  it('K5: F1, som er krevd, kan ikke trekkes når avslaget godtas, og er ikke lenger bestridt uten trekket', async () => {
    expect(await avvisningen(beggeAvslaatt, godtarOgTrekker('F1'))).toEqual({
      regel: 'KRAVET_GJELDER_POSTEN',
      melding:
        'Totalentreprenøren har krevd fristforlengelse for post F1 i endringsordre EO-1. Bestridelsen av posten kan derfor ikke trekkes i samme brev som svaret godtas. Avslås hele kravet for posten, er den ikke lenger bestridt når svaret er godtatt.',
    });
    expect(await bestrider(await medGodtatt(avslagetGodtatt), 'KOE-2')).toEqual([]);
    expect(await dagene(avslagetGodtatt)).toEqual({ 1: 10, 2: 5 });
  });

  it('K5: byggherren svarer på nytt for begge fristene, og svaret kan godtas (EO-U92)', async () => {
    expect(await krevd(avslagetGodtatt)).toEqual([
      [1, 20],
      [2, 12],
    ]);
    expect(await forMangeDager(avslagetGodtatt, [11])).toThrow(FOR_MANGE);
    const steg = await medGodtatt(
      avslagetGodtatt,
      nyttSvar(2, [0, 11], 'S3-f', 'S2-f'),
      aksepten(2, 'S3-f')
    );
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F2']);
    expect(await dagene(steg)).toEqual({ 1: 10, 2: 11 });
  });

  it('K5: kravet om F1 trekkes i en ny versjon av kravet, og F2 er fortsatt krevd', async () => {
    const ny = kravet([[2, 12]], 'K3', { ...OVERTAKELSEN, trekker_bestridelsen: ['F1'] });
    const steg = await medGodtatt(beggeAvslaatt, ny);
    expect(await krevd(steg)).toEqual([[2, 12]]);
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F2']);
  });

  it('K6: svaret på begge fristene kan ikke godtas når KOE-3 bestrider F1 (EO-U92)', async () => {
    const steg = await medGodtatt(
      avslagetGodtatt,
      bestridelsen(3, 1, ['F1']),
      fristkravet(3, [18]),
      nyttSvar(2, [0, 11], 'S3-f', 'S2-f')
    );
    expect(await regelen(steg, aksepten(2, 'S3-f'))).toBe('UTSAGNET_ER_BESTRIDT');
    const trukket = await medGodtatt(steg, {
      handling: 'trekk',
      sak: 'KOE-3',
      spor: 'frist',
    } as Handling);
    expect(await regelen(trukket, aksepten(2, 'S3-f'))).toBeNull();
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

  it('K9: fullmakten i saken regner med de 5 dagene som står, og ikke med dem kravet gjelder (FR-09)', async () => {
    const saker = await sakene([...enPost(20, 5), kravet([[1, 40]])]);
    const { forFullmakten } = forlengelseneISakene(saker, 'KOE-2');
    expect(forFullmakten.map((f) => [f.fristId, f.dager])).toEqual([[2, 5]]);
  });

  it('dagene F2 gir for den samme fristen, er med når fullmakten regnes i saken som bare krever noe for F1', async () => {
    const saker = await sakene([...sammeFrist, kravet([[1, 20, ['F1']]])]);
    const { forFullmakten } = forlengelseneISakene(saker, 'KOE-2');
    expect(forFullmakten.map((f) => [f.fristId, f.dager])).toEqual([[1, 5]]);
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

  it('K11: F1 alene er krevd, og bestridelsen kan ikke trekkes når avslaget godtas', async () => {
    const steg = [
      eo1(posten('F1', [[1, 10]])),
      bestridelsen(2, 1, ['F1']),
      kravet([[1, 20]]),
      svaret(2, [0]),
    ];
    expect(await regelen(steg, godtarOgTrekker('F1'))).toBe('KRAVET_GJELDER_POSTEN');
  });

  describe('bestridelsen trekkes i brevet som godtar svaret', () => {
    it('er bare noe avslått, kan verken posten som er avslått eller den som er godkjent, trekkes', async () => {
      const steg = [...beggeAvslaatt.slice(0, 3), svaret(2, [0, 11])];
      expect(await regelen(steg, godtarOgTrekker('F1'))).toBe('KRAVET_GJELDER_POSTEN');
      expect(await regelen(steg, godtarOgTrekker('F2'))).toBe('KRAVET_GJELDER_POSTEN');
      expect(await bestrider(await medGodtatt(steg, aksepten(2, 'S2-f')), 'KOE-2')).toEqual(['F2']);
    });

    it('er én av fristene mot posten avslått, er posten fortsatt med i kravet', async () => {
      const steg = [
        ...enPost(10, 5),
        kravet([
          [1, 20],
          [2, 12],
        ]),
        svaret(2, [0, 11]),
      ];
      expect(await regelen(steg, godtarOgTrekker('F1'))).toBe('KRAVET_GJELDER_POSTEN');
      const godtatt = await medGodtatt(steg, aksepten(2, 'S2-f'));
      expect(await bestrider(godtatt, 'KOE-2')).toEqual(['F1']);
      expect(await dagene(godtatt)).toEqual({ 1: 10, 2: 11 });
    });

    it('er F2 krevd samlet med F1, kan den ikke trekkes, og F3 uten krav kan', async () => {
      const steg = [
        eo1(posten('F1', [[1, 10]]), posten('F2', [[1, 5]]), posten('F3', [[2, 5]])),
        bestridelsen(2, 1, ['F1', 'F2', 'F3']),
        kravet([[1, 20]]),
      ];
      for (const svart of [0, 18]) {
        const medSvaret = [...steg, svaret(2, [svart])];
        expect(await regelen(medSvaret, godtarOgTrekker('F2'))).toBe('KRAVET_GJELDER_POSTEN');
        expect(await regelen(medSvaret, godtarOgTrekker('F1', 'F2'))).toBe('KRAVET_GJELDER_POSTEN');
        const godtatt = await medGodtatt(medSvaret, godtarOgTrekker('F3'));
        expect(await bestrider(godtatt, 'KOE-2')).toEqual(svart ? ['F1', 'F2'] : []);
        expect(await dagene(godtatt)).toEqual({ 1: svart || 15, 2: 5 });
      }
    });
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
    const avslaatt = [...foer, krav, svaret(2, [0, 0])];
    expect((await avvisningen(avslaatt, godtarOgTrekker('A1')))?.melding).toBe(
      'Totalentreprenøren har krevd fristforlengelsen som er avslått i endringsordren. Bestridelsen av avslaget kan derfor ikke trekkes i samme brev som svaret godtas. Avslås hele kravet, er avslaget ikke lenger bestridt når svaret er godtatt.'
    );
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
    expect(await regelen([...steg, svaret(2, [0])], godtarOgTrekker('F2'))).toBe(
      'KRAVET_GJELDER_POSTEN'
    );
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

  it('B6: 14 dager for F1 alene er 4 dager mer enn F1 har, også når F2 gir 5 dager for den samme fristen', async () => {
    const u = await koe2([...sammeFrist, kravet([[1, 14, ['F1']]]), svaret(2, [0])]);
    expect(forserbareDager(u).map((f) => f.dager)).toEqual([4]);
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

describe('F1 og et avslag uten en post bak (A1) er bestridt', () => {
  const foer = [
    {
      handling: 'krav',
      sak: 'KOE-4',
      spor: 'forhold',
      navn: 'K4-g',
      underkategori: 'irregulaer_endring',
    } as Handling,
    fristkravet(4, [9]),
    endringsordren(1, ['KOE-4'], {
      poster: [posten('F1', [[1, 10]])],
      avslag: [{ gjelder: 'K4-f', navn: 'A1' }],
    }),
    bestridelsen(2, 1, ['A1', 'F1']),
  ];
  const samlet = (dager: number, mer: Data = {}) => kravet([[1, dager, ['F1', 'A1']]], 'K2-f', mer);

  it('B2: 10 dager samlet er det som står, og er ikke et krav (EO-U73, EO-U84)', async () => {
    expect(await regelen(foer, samlet(10))).toBe('FRISTEN_STAAR_UENDRET');
  });

  it('B2: svaret på 12 dager kan ikke godtas når bestridelsen av A1 trekkes etterpå (EO-U96)', async () => {
    const steg = [...foer, samlet(14), svaret(2, [12])];
    expect(await regelen(steg, trekketAvBestridelsen(2, ['A1']))).toBe('KRAVET_GJELDER_POSTEN');
    const ny = kravet([[1, 14, ['F1']]], 'K3', { trekker_bestridelsen: ['A1'] });
    const trukket = await medGodtatt(steg, ny);
    expect(await bestrider(trukket, 'KOE-2')).toEqual(['F1']);
    expect((await koe2(trukket)).spor.frist.gjeldendeSvar).toBeNull();
    expect(await regelen(trukket, aksepten(2, 'S2-f'))).not.toBeNull();
  });
});

describe('dagene etter svaret, med dem som står (EO-U73, EO-U84)', () => {
  /** Dagene per frist i enigheten en post i en ny endringsordre kan gjengi. */
  const enig = async (steg: readonly Handling[]) => [
    ...((await enighet(steg))?.dager.values() ?? []),
  ];
  const enighet = async (steg: readonly Handling[]) => enighetenOmDagene(await koe2(steg));
  /** EO-2, som omfatter KOE-2, med posten F3 som svarer på kravet. */
  const eo2 = (frister: Frist[], krav = 'K2-f') =>
    endringsordren(2, ['KOE-2'], { poster: [{ ...posten('F3', frister), gjelder: [krav] }] });
  /** Hendelsen med enigheten som posten F3 i EO-2 gjengir. */
  async function gjengir(steg: readonly Handling[]) {
    const k = await kjoert(steg);
    const brevet = (await utledningen(k, 'EO-2')).journal.find((h) => h.art === 'dokument');
    const post = brevet?.art === 'dokument' && brevet.dokument.utsagn.find((x) => x.art === 'post');
    return (post && post.art === 'post' && post.spor === 'frist' && post.gjengir) || null;
  }
  /** Setningene om fristen i EO-2. */
  async function omFristen(steg: readonly Handling[]) {
    const k = await kjoert(steg);
    const brevet = (await utledningen(k, 'EO-2')).journal.find((h) => h.art === 'dokument');
    const tekst = brevet?.art === 'dokument' ? gjengi(brevet.dokument.brevtekst!) : '';
    return tekst.slice(tekst.indexOf('F1: '));
  }
  const alleSakene = ['EO-1', 'EO-2', 'KOE-2'];
  const delvisFelles = [
    eo1(
      posten('F1', [[1, 10]]),
      posten('F2', [
        [1, 5],
        [2, 7],
      ])
    ),
    bestridelsen(2, 1, ['F1', 'F2']),
  ];

  it('K2: enigheten er bare om F2 når kravet for F1 er trukket', async () => {
    const steg = await medGodtatt(
      [
        ...toPoster,
        kravet([
          [1, 20],
          [2, 12],
        ]),
      ],
      kravet([[2, 12]], 'K2', OVERTAKELSEN),
      kravet([[2, 14]], 'K3'),
      svaret(2, [14])
    );
    expect(await enig(steg)).toEqual([14]);
    const neste = await medGodtatt(steg, eo2([[2, 14]], 'K3'));
    expect(await gjengir(neste)).not.toBeNull();
    expect(await dagene(neste, alleSakene)).toEqual({ 1: 10, 2: 14 });
  });

  it('K3: er kravet om én frist i posten avslått, er enigheten om 5 dager for den, ikke 0', async () => {
    const steg = await medGodtatt(
      [
        ...enPost(10, 5),
        kravet([
          [1, 14],
          [2, 9],
        ]),
      ],
      svaret(2, [14, 0]),
      aksepten(2, 'S2-f')
    );
    expect(await dagene(steg)).toEqual({ 1: 14, 2: 5 });
    expect(await enig(steg)).toEqual([14, 5]);
    const neste = (dager: number) =>
      eo2([
        [1, 14],
        [2, dager],
      ]);
    expect(await gjengir(await medGodtatt(steg, neste(5)))).not.toBeNull();
    expect(await gjengir(await medGodtatt(steg, neste(0)))).toBeNull();
  });

  it('K4: 15 dager samlet står når frist 1 ikke er krevd og bestridelsen av F1 trekkes', async () => {
    const steg = await medGodtatt(
      delvisFelles,
      kravet([[2, 12]]),
      svaret(2, [11]),
      godtarOgTrekker('F1')
    );
    expect(await dagene(steg)).toEqual({ 1: 15, 2: 11 });
    expect(await enighet(steg).then((e) => [...e!.dager.values()].sort())).toEqual([11, 5]);
    const neste = await medGodtatt(
      steg,
      eo2([
        [1, 5],
        [2, 11],
      ])
    );
    expect(await gjengir(neste)).not.toBeNull();
    expect(await dagene(neste, alleSakene)).toEqual({ 1: 15, 2: 11 });
  });

  it('K17: F1 står på 10 dager, og endringsordren som erstatter F2, har 5 og 11 dager', async () => {
    const steg = await medGodtatt(
      [
        ...delvisFelles,
        kravet([
          [1, 20],
          [2, 12],
        ]),
      ],
      svaret(2, [0, 11]),
      aksepten(2, 'S2-f')
    );
    expect(await dagene(steg)).toEqual({ 1: 15, 2: 11 });
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F2']);
    expect(await enig(steg)).toEqual([5, 11]);
    const neste = await medGodtatt(
      steg,
      eo2([
        [1, 5],
        [2, 11],
      ])
    );
    expect(await gjengir(neste)).not.toBeNull();
    expect(await dagene(neste, alleSakene)).toEqual({ 1: 15, 2: 11 });
  });

  it('K23: endringsordren som gjengir 30 dager for frist 1, har også de 5 som står for frist 2', async () => {
    const steg = await medGodtatt(
      [...enPost(20, 5), kravet([[1, 40]])],
      svaret(2, [30]),
      aksepten(2, 'S2-f')
    );
    expect(await dagene(steg)).toEqual({ 1: 30, 2: 5 });
    expect(await enig(steg)).toEqual([30, 5]);
    expect(await avvisningen(steg, eo2([[1, 30]]))).toEqual({
      regel: 'FRISTEN_MANGLER_I_POSTEN',
      melding:
        'Post F1 i endringsordre EO-1 gir 5 dager for frist 3 Mekanisk ferdigstillelse. Posten som erstatter den, må også ha denne fristen. Oppgi 5 dager hvis antallet skal stå.',
    });
    const neste = await medGodtatt(
      steg,
      eo2([
        [1, 30],
        [2, 5],
      ])
    );
    expect(await gjengir(neste)).not.toBeNull();
    expect(await dagene(neste, alleSakene)).toEqual({ 1: 30, 2: 5 });
  });

  describe('setningen om dagene som ble avklart i et tidligere brev (EO-U49 punkt 21 og 25, #3670)', () => {
    /** Teksten om fristen i EO-2, etter at svaret på kravet om `krevd` er godtatt. */
    async function etterGodtatt(krevd: Frist[], svart: number[], iEo2: Frist[]) {
      const steg = await medGodtatt(
        [...enPost(20, 5), kravet(krevd)],
        svaret(2, svart),
        aksepten(2, 'S2-f')
      );
      return omFristen(await medGodtatt(steg, eo2(iEo2)));
    }

    const avklartIBrevet = 'ble avklart i brev K201-KOE-002-04 av 20. september 2026.';

    it('svaret gjelder bare frist 2 av de to i posten, og setningen nevner den', async () => {
      const tekst = await etterGodtatt(
        [[1, 40]],
        [30],
        [
          [1, 30],
          [2, 5],
        ]
      );
      expect(tekst).toContain(`Dagene for frist 2 Overtakelse ${avklartIBrevet}`);
      expect(tekst).not.toContain('Dagene i posten');
      // Spørsmål 25 i #3670: dagene for frist 3 er ikke avklart før, også når posten er den eneste.
      expect(tekst).toContain(
        'Postene er byggherrens tilbud, unntatt dagene som ble avklart i et tidligere brev.'
      );
    });

    it('kontrollsak: svaret gjelder begge fristene, og setningen gjelder posten', async () => {
      const tekst = await etterGodtatt(
        [
          [1, 40],
          [2, 9],
        ],
        [30, 9],
        [
          [1, 30],
          [2, 9],
        ]
      );
      expect(tekst).toContain(`Dagene i posten ${avklartIBrevet}`);
      expect(tekst).not.toContain('Dagene for frist');
      expect(tekst).not.toContain('tilbud');
    });

    it('står noen av dagene for frist 2 fra en annen post, er bare frist 3 avklart i brevet', async () => {
      const steg = await medGodtatt(
        [
          ...delvisFelles,
          kravet([
            [1, 12, ['F1']],
            [2, 9],
          ]),
        ],
        svaret(2, [12, 9])
      );
      const tekst = await omFristen(
        await medGodtatt(
          steg,
          eo2([
            [1, 17],
            [2, 9],
          ])
        )
      );
      expect(tekst).toContain('Dagene for frist 3 Mekanisk ferdigstillelse ble avklart i brev');
      expect(tekst).toContain('unntatt dagene som ble avklart i et tidligere brev.');
    });

    /** Teksten i EO-2 når F1 og F2 har begge fristene, og kravet gjelder frist 2 i F1 og frist 3 i F2. */
    async function hverSinPost(f1: Frist[], f2: Frist[], iEo2: Frist[]) {
      const steg = await medGodtatt(
        [
          eo1(posten('F1', f1), posten('F2', f2)),
          bestridelsen(2, 1, ['F1', 'F2']),
          kravet([
            [1, 12, ['F1']],
            [2, 9, ['F2']],
          ]),
        ],
        svaret(2, [12, 9])
      );
      return omFristen(await medGodtatt(steg, eo2(iEo2)));
    }

    it('har begge fristene også dager som står, er ingen avklart i sin helhet, og tilbudet unntar de avklarte dagene', async () => {
      const tekst = await hverSinPost(
        [
          [1, 10],
          [2, 3],
        ],
        [
          [1, 5],
          [2, 7],
        ],
        [
          [1, 17],
          [2, 12],
        ]
      );
      expect(tekst).not.toContain('ble avklart i brev');
      expect(tekst).toContain('unntatt dagene som ble avklart i et tidligere brev.');
    });

    it('står 0 dager i en annen post, er fristen avklart i brevet', async () => {
      const tekst = await hverSinPost(
        [[1, 10]],
        [
          [1, 0],
          [2, 7],
        ],
        [
          [1, 12],
          [2, 9],
        ]
      );
      expect(tekst).toContain('Dagene i posten ble avklart i brev');
      expect(tekst).not.toContain('tilbud');
    });
  });

  it('er F1 trukket, er svaret på 12 dager for F2 nok til enighet, og F1 er ikke med i den', async () => {
    const sammenfall = await medGodtatt([...toPoster, kravet([[2, 12]])], utenF1, svaret(2, [12]));
    expect(await enig(sammenfall)).toEqual([12]);
  });

  it('kravet om frist 1 gjelder bare F1, og enigheten har også dagene F2 gir for den samme fristen', async () => {
    const steg = await medGodtatt(
      [
        ...delvisFelles,
        kravet([
          [1, 12, ['F1']],
          [2, 9],
        ]),
      ],
      svaret(2, [12, 9])
    );
    expect(await enig(steg)).toEqual([17, 9]);
    expect(await dagene(steg)).toEqual({ 1: 17, 2: 9 });
  });

  it('godtas avslaget på hele kravet, er det ingen enighet å gjengi, og postene står (EO-U73 ledd 1)', async () => {
    const steg = await medGodtatt(
      [...enPost(10, 5), kravet([[1, 14]])],
      svaret(2, [0]),
      aksepten(2, 'S2-f')
    );
    expect(await enighet(steg)).toBeNull();
    expect(await dagene(steg)).toEqual({ 1: 10, 2: 5 });
  });

  // EO-U59 regel 6 og EO-U95, lesning e.
  it('en endringsordre som avslår kravet om F2, må også erstatte F1, som er bestridt uten krav', async () => {
    const steg = [...toPoster, kravet([[2, 12]])];
    const avslaar = (poster: Data[]) =>
      endringsordren(2, ['KOE-2'], { poster, avslag: [{ gjelder: 'K2-f', navn: 'A2' }] });
    expect(await avvisningen(steg, avslaar([]))).toEqual({
      regel: 'BESTRIDT_UTEN_ERSTATNING',
      melding:
        'Totalentreprenøren bestrider F1 i endringsordre EO-1 i sak KOE-2, og har ikke sendt et krav mot det. Endringsordren har en post som erstatter det.',
    });
    const medF1 = avslaar([{ ...posten('F3', [[1, 11]]), erstatter: ['F1'] }]);
    const neste = await medGodtatt(steg, medF1);
    expect(await dagene(neste, alleSakene)).toEqual({ 1: 11, 2: 5 });
  });
});

describe('brevet med fristkravet viser alle fristene i de bestridte postene (EO-U84)', () => {
  /** Avsnittene om dagene som står, i det siste brevet i KOE-2. */
  async function staar(steg: readonly Handling[]): Promise<string[]> {
    const journal = await (await kjoert(steg)).sak('KOE-2').journal();
    const { brevtekst } = journal.at(-1)!.data as { brevtekst: { laast?: string }[] };
    return brevtekst
      .flatMap((a) => a.laast?.split('\n') ?? [])
      .filter((l) => l.includes('krever ingen endring'));
  }
  const ingenEndring = 'Totalentreprenøren krever ingen endring av disse dagene.';

  it('K9: 5 dager for den andre fristen i posten', async () => {
    expect(await staar([...enPost(20, 5), kravet([[1, 40]])])).toEqual([
      `Post F1 i endringsordre EO-1 gir 5 dager for frist 3 Mekanisk ferdigstillelse. ${ingenEndring}`,
    ]);
  });

  it('dagene to poster gir for den samme fristen, står samlet', async () => {
    const steg = [
      eo1(
        posten('F1', [[1, 10]]),
        posten('F2', [
          [1, 5],
          [2, 7],
        ])
      ),
      bestridelsen(2, 1, ['F1', 'F2']),
      kravet([[2, 12]]),
    ];
    expect(await staar(steg)).toEqual([
      `Postene F1 og F2 i endringsordre EO-1 gir til sammen 15 dager for frist 2 Overtakelse. ${ingenEndring}`,
    ]);
  });

  it('en post uten krav er med til bestridelsen av den er trukket (EO-U97, EO-U95)', async () => {
    const krevd = [...toPoster, kravet([[2, 12]])];
    const f1 = `Post F1 i endringsordre EO-1 gir 10 dager for frist 2 Overtakelse. ${ingenEndring}`;
    expect(await staar(krevd)).toEqual([f1]);
    expect(await staar([...krevd, kravet([[2, 14]], 'K3')])).toEqual([f1]);
    expect(await staar(await medGodtatt(krevd, utenF1, kravet([[2, 14]], 'K3')))).toEqual([]);
    const iSammeBrev = kravet([[2, 14]], 'K3', { trekker_bestridelsen: ['F1'] });
    expect(await staar(await medGodtatt(krevd, iSammeBrev))).toEqual([]);
  });

  it('TB-15: dagene i F2 kommer i tillegg når bestridelsen trekkes, og nevnes ikke som uendret', async () => {
    const steg = await medGodtatt(
      [...sammeFrist, kravet([[1, 20]])],
      kravet([[1, 15, ['F1']]], 'K3', { trekker_bestridelsen: ['F2'] })
    );
    expect(await staar(steg)).toEqual([]);
  });

  it('står posten bak avslaget i en annen endringsordre enn den som er bestridt, sier setningen hvilken', async () => {
    const steg = await medGodtatt(
      [eo1(posten('F1', [[1, 10]])), bestridelsen(2, 1, ['F1']), kravet([[1, 20]])],
      endringsordren(2, ['KOE-2'], {
        poster: [posten('F5', [[2, 5]])],
        avslag: [{ gjelder: 'K2-f', navn: 'A2' }],
      }),
      bestridelsen(3, 2, ['A2', 'F5']),
      fristkravet(3, [], 'K3-f', { frister: fristene([[1, 18, ['A2']]]) })
    );
    const { brevtekst } = (await (await kjoert(steg)).sak('KOE-3').journal()).at(-1)!.data as {
      brevtekst: { laast?: string }[];
    };
    const linjene = brevtekst.flatMap((a) => a.laast?.split('\n') ?? []);
    expect(linjene).toContain(
      'Med kravet blir fristforlengelsen 18 dager for frist 2 Overtakelse. Det er 8 dager mer enn før. Det gjelder post F1 i endringsordre EO-1.'
    );
  });
});

describe('brevene etter at avslaget er godtatt (reviewet av #3754)', () => {
  /** Linjene i det siste brevet i KOE-2. */
  async function linjene(steg: readonly Handling[]): Promise<string[]> {
    const journal = await (await kjoert(steg)).sak('KOE-2').journal();
    const { brevtekst } = journal.at(-1)!.data as { brevtekst: { laast?: string }[] };
    return brevtekst.flatMap((a) => a.laast?.replaceAll('\u00a0', ' ').split('\n') ?? []);
  }
  /** Byggherren bestrider hindringen og svarer `dager` subsidiært. */
  const utenHindring = (...dager: number[]): Handling => {
    const [forhold, frist] = svaret(2, dager).svar as [Data, Data];
    return { ...svaret(2, dager), svar: [forhold, { ...frist, hindring: false }] };
  };

  it('funn 1: byggherren kan senke det subsidiære svaret for begge fristene, og kortet viser det', async () => {
    const steg = [...beggeAvslaatt.slice(0, 3), utenHindring(14, 11), aksepten(2, 'S2-f')];
    const senket = { ...nyttSvar(2, [0, 11], 'S3-f', 'S2-f'), hindring: false };
    const u = await koe2(await medGodtatt(steg, senket));
    expect(senkningen(u, 'frist')?.senket).toMatchObject([{ foer: 14, naa: 0 }]);
  });

  it('funn 4: brevet som godtar avslaget, sier at kravet er avslått og hvilke dager som står', async () => {
    const steg = [...enPost(10, 5), kravet([[1, 20]]), utenHindring(14), aksepten(2, 'S2-f')];
    expect(await linjene(steg)).toContain(
      '2 Overtakelse. Totalentreprenøren godtar at byggherren har avslått kravet om fristforlengelse. Post F1 i endringsordre EO-1 gir fortsatt 10 dager. Totalentreprenøren godtar at forholdet ikke har hindret fremdriften.'
    );
    const samlet = [...sammeFrist, kravet([[1, 20]]), utenHindring(14), aksepten(2, 'S2-f')];
    expect((await linjene(samlet)).join()).toContain(
      'Postene F1 og F2 i endringsordre EO-1 gir fortsatt til sammen 15 dager.'
    );
  });

  it('funn 5: den neste versjonen av kravet kan trekke kravet om et avslag uten en post bak', async () => {
    const steg = [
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
      kravet([
        [1, 8, ['F1']],
        [2, 12, ['A1']],
      ]),
      svaret(2, [0, 0]),
      aksepten(2, 'S2-f'),
    ];
    const ny = kravet([[1, 9, ['F1']]], 'K3', { trekker: ['Mekanisk ferdigstillelse'] });
    const neste = await medGodtatt(steg, ny);
    expect((await linjene(neste)).join()).toContain(
      'Kravet gjelder post F1 i endringsordre EO-1. Totalentreprenøren trekker kravet for avslaget på kravet om fristforlengelse i sak KOE-4'
    );
  });

  it('funn 6: trekket av kravet gjengir fristene i kravet som står', async () => {
    const trekk = { handling: 'trekk', sak: 'KOE-2', spor: 'frist' } as Handling;
    const ny = kravet([[2, 12]], 'K3', { ...OVERTAKELSEN, trekker_bestridelsen: ['F1'] });
    const [begge] = await linjene([...avslagetGodtatt, trekk]);
    expect(begge).toContain('20 dager for frist 2 Overtakelse');
    const [bareF2] = await linjene([...beggeAvslaatt, ny, trekk]);
    expect(bareF2).toContain('12 dager for frist 3 Mekanisk ferdigstillelse');
    expect(bareF2).not.toContain('Overtakelse');
  });

  it('en lagret frist som ikke sier hva den gjelder, gjør saken ikke forstått (MM-U2)', async () => {
    const journal = await (await kjoert([...toPoster, kravet([[2, 12]])])).sak('KOE-2').journal();
    expect(utledJournal(journal, KJERNE).forstaatt).toBe(true);
    const uten = structuredClone(journal);
    for (const rad of uten)
      for (const k of (rad.data.krav ?? []) as { frister?: { bestrider?: string[] }[] }[])
        for (const f of k.frister ?? []) delete f.bestrider;
    const u = utledJournal(uten, KJERNE);
    expect(u.forstaatt).toBe(false);
    expect(u.begrensninger.map((b) => b.grunn)).toEqual([
      'en frist i kravet gjelder ikke et utsagn saken bestrider',
    ]);
  });

  it('B4: dagene i F1 er de samme i KOE-2 etter at EO-2 har erstattet F1 med 18 dager (MM-U50)', async () => {
    const steg = [...toPoster, kravet([[2, 12]])];
    const eo2 = endringsordren(2, ['KOE-2'], {
      poster: [{ ...posten('F3', [[1, 18]]), erstatter: ['F1'] }, fristpost('F4', 2, 12, ['K2-f'])],
    });
    const erstattet = await medGodtatt(steg, eo2);
    const dageneIF1 = 'Post F1 i endringsordre EO-1 gir 10 dager for frist 2 Overtakelse.';
    const journal = await (await kjoert(erstattet)).sak('KOE-2').journal();
    expect(JSON.stringify(journal.map((r) => r.data)).replaceAll('\u00a0', ' ')).toContain(
      dageneIF1
    );
    const f1 = (await koe2(erstattet)).bestridelsen!.utsagn[0]!;
    expect(f1.staar).toMatchObject([{ navn: 'F1', frister: [{ dager: 10 }] }]);
  });

  describe('funn 8: brevet sier hva en frist gjelder når postene ikke viser det', () => {
    const fristB = { nummer: '8', navn: 'Råbygg', dager: 6 };
    const medNye = (b: string, c: string) =>
      fristkravet(2, [], 'K2-f', {
        frister: [
          { ...fristB, bestrider: [b] },
          { ...TETT_BYGG, bestrider: [c] },
        ],
      });
    const gjelder = async (steg: readonly Handling[]) =>
      (await linjene(steg)).filter((l) => /gjelder post|blir fristforlengelsen/.test(l));

    it('to nye frister gjelder hver sin post, og det synes når de bytter', async () => {
      expect(await gjelder([...toPoster, medNye('F1', 'F2')])).toEqual([
        'Kravet om forlengelse av frist 8 Råbygg gjelder post F1 i endringsordre EO-1. Kravet om forlengelse av frist 9 Tett bygg gjelder post F2 i endringsordre EO-1.',
        'Med kravet blir fristforlengelsen i post F1 6 dager for frist 8 Råbygg. Det er 6 dager mer enn før.',
        'Med kravet blir fristforlengelsen i post F2 7 dager for frist 9 Tett bygg. Det er 7 dager mer enn før.',
      ]);
      expect((await gjelder([...toPoster, medNye('F2', 'F1')]))[0]).toBe(
        'Kravet om forlengelse av frist 8 Råbygg gjelder post F2 i endringsordre EO-1. Kravet om forlengelse av frist 9 Tett bygg gjelder post F1 i endringsordre EO-1.'
      );
    });

    it('hver post har sin frist, så brevet sier ikke hva fristene gjelder', async () => {
      const krav = kravet([
        [1, 20],
        [2, 12],
      ]);
      expect(await gjelder([...toPoster, krav])).toEqual([
        'Med kravet blir fristforlengelsen 20 dager for frist 2 Overtakelse. Det er 10 dager mer enn før.',
        'Med kravet blir fristforlengelsen 12 dager for frist 3 Mekanisk ferdigstillelse. Det er 7 dager mer enn før.',
      ]);
    });

    it('F2 gir også dager for fristen kravet gjelder F1 for, og svaret sier at dagene gjelder F1', async () => {
      const steg = [
        eo1(
          posten('F1', [[1, 10]]),
          posten('F2', [
            [1, 5],
            [2, 7],
          ])
        ),
        bestridelsen(2, 1, ['F1', 'F2']),
        kravet([
          [1, 12, ['F1']],
          [2, 9],
        ]),
      ];
      expect(await gjelder(steg)).toEqual([
        'Kravet om forlengelse av frist 2 Overtakelse gjelder post F1 i endringsordre EO-1.',
        'Med kravet blir fristforlengelsen i post F1 12 dager for frist 2 Overtakelse. Det er 2 dager mer enn før.',
        'Med kravet blir fristforlengelsen 9 dager for frist 3 Mekanisk ferdigstillelse. Det er 2 dager mer enn før.',
      ]);
      expect((await linjene([...steg, svaret(2, [12, 9])])).join()).toContain(
        'Med byggherrens svar blir fristforlengelsen 12 dager for frist 2 Overtakelse. Det er 2 dager mer enn før. Det gjelder post F1 i endringsordre EO-1.'
      );
    });

    it('fristen gjelder like mange poster som har den, men ikke de samme', async () => {
      const fire = [
        eo1(
          posten('F1', [[1, 10]]),
          posten('F2', [
            [1, 5],
            [2, 3],
          ]),
          posten('F3', [[2, 4]]),
          posten('F4', [[2, 5]])
        ),
        bestridelsen(2, 1, ['F1', 'F2', 'F3', 'F4']),
      ];
      const krav = (annen: string) =>
        kravet([
          [1, 20, ['F1', annen]],
          [2, 18, ['F2', 'F3', 'F4']],
        ]);
      for (const annen of ['F3', 'F4'])
        expect((await gjelder([...fire, krav(annen)]))[0]).toBe(
          `Kravet om forlengelse av frist 2 Overtakelse gjelder post F1 og post ${annen} i endringsordre EO-1.`
        );
    });

    it('en ny frist gjelder begge postene samlet', async () => {
      const krav = fristkravet(2, [], 'K2-f', {
        frister: [{ ...TETT_BYGG, bestrider: ['F1', 'F2'] }],
      });
      expect(await gjelder([...toPoster, krav])).toEqual([
        'Kravet gjelder post F1 og post F2 i endringsordre EO-1.',
        'Med kravet blir fristforlengelsen 7 dager for frist 9 Tett bygg. Det er 7 dager mer enn før.',
      ]);
    });
  });
});
