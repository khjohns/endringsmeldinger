/**
 * Kravet gjelder ikke lenger, eller har aldri gjeldt, alle postene saken bestrider (EO-U96, EO-U99, #3325).
 * Radene TB er fra `docs/vedtaksregister/vurdering-tabeller-til-vedtakene-2027-01-01.md`, og M6 er
 * fra moteksemplene i https://github.com/khjohns/endringsmeldinger/issues/3325#issuecomment-8295163707.
 */

import { describe, expect, it } from 'vitest';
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
  svaret,
  utledningen,
  type Data,
} from './postforloep.ts';

const regelen = async (steg: readonly Handling[], siste: Handling) =>
  (await avvisningen(steg, siste))?.regel ?? null;

/** Forløpet med `siste`, som er prøvd og godtatt. */
async function medGodtatt(steg: readonly Handling[], siste: Handling): Promise<Handling[]> {
  expect(await regelen(steg, siste)).toBeNull();
  return [...steg, siste];
}

/** Den låste teksten i det siste brevet i saken. */
async function brevet(steg: readonly Handling[], sak = 'KOE-2'): Promise<string> {
  const journal = await (await kjoert(steg)).sak(sak).journal();
  const avsnitt = (journal.at(-1)!.data.brevtekst ?? []) as { laast: string }[];
  return avsnitt
    .map((a) => a.laast)
    .join('\n')
    .replaceAll('\u00a0', ' ');
}

describe('F1 og F2 gjelder den samme fristen', () => {
  /** F1 er `f1` dager og F2 `f2`, og KOE-2 krever `krevd` samlet. */
  const samlet = (f1: number, f2: number, krevd: number): Handling[] => [
    endringsordren(1, [], { poster: [fristpost('F1', 1, f1), fristpost('F2', 1, f2)] }),
    bestridelsen(2, 1, ['F1', 'F2']),
    fristkravet(2, [krevd]),
  ];
  const bareF1 = (dager: number, mer: Data = {}) =>
    fristkravet(2, [dager], 'K2-f2', {
      bestrider: ['F1'],
      ...mer,
    });
  const svaretPaaNytt = (dager: number): Handling => ({
    handling: 'brev',
    sak: 'KOE-2',
    navn: 'S3',
    svar: [{ ...(svaret(2, [dager]).svar as Data[])[1], navn: 'S3-f' }],
  });
  it('TB-18: det samme antallet må besvares på nytt', async () => {
    const steg = await medGodtatt([...samlet(10, 5, 20), svaret(2, [18])], bareF1(18));
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F1']);
    const u = await utledningen(await kjoert(steg), 'KOE-2');
    expect(u.spor.frist.gjeldendeSvar).toBeNull();
    expect(u.spor.frist.sisteSvar).not.toBeNull();
    expect(await regelen(steg, aksepten(2, 'S2-f'))).not.toBeNull();
    const svart = [...steg, svaretPaaNytt(18)];
    expect(await bestrider(svart, 'KOE-2')).toEqual(['F1']);
  });

  it('godtas avslaget på kravet for F1, er ingen av postene bestridt', async () => {
    const trukket = await medGodtatt(samlet(10, 5, 20), bareF1(15));
    const steg = [...trukket, svaret(2, [0]), aksepten(2, 'S2-f')];
    expect(await bestrider(steg, 'KOE-2')).toEqual([]);
  });

  it('endringsordren erstatter bare F1, og F2 kan kreves i KOE-3', async () => {
    const steg = await medGodtatt(samlet(10, 5, 20), bareF1(15));
    const eo2 = endringsordren(2, ['KOE-2'], { poster: [fristpost('F3', 1, 15, ['K2-f2'])] });
    expect(await regelen(steg, eo2)).toBeNull();
    const iKoe3 = [...steg, eo2, bestridelsen(3, 1, ['F2'])];
    expect(await regelen(iKoe3, fristkravet(3, [7]))).toBeNull();
    expect(await regelen([...steg, eo2], bestridelsen(3, 1, ['F1']))).toBe('UTSAGNET_ER_GJORT_OPP');
  });

  it('M6: kravet sier hvilke poster det gjelder når F2 ikke lenger er bestridt', async () => {
    const steg = await medGodtatt(samlet(8, 7, 24), bareF1(15));
    const nytt = (gjelder?: string[]) =>
      fristkravet(2, [16], 'K2-f3', gjelder ? { bestrider: gjelder } : {});
    expect(await regelen(steg, nytt())).toBe('FRISTKRAVET_ER_UKLART');
    expect(await bestrider([...steg, nytt(['F1'])], 'KOE-2')).toEqual(['F1']);
    expect(await bestrider([...steg, nytt(['F1', 'F2'])], 'KOE-2')).toEqual(['F1', 'F2']);
    const iKoe3 = [...steg, bestridelsen(3, 1, ['F2']), fristkravet(3, [9])];
    expect(await regelen(iKoe3, nytt(['F1']))).toBeNull();
    expect(await regelen(iKoe3, nytt(['F1', 'F2']))).toBe('UTSAGNET_ER_BESTRIDT');
  });

  it('dagene F1 alt har, og 0 dager, er ikke et krav (EO-U84, #3303)', async () => {
    const steg = samlet(10, 5, 20);
    expect(await regelen(steg, bareF1(10))).toBe('FRISTEN_ER_IKKE_TRUKKET');
    expect(await regelen(steg, bareF1(0))).toBe('UGYLDIG_FORM');
  });

  it('svaret og varselet om et lavere krav sier at dagene gjelder post F1', async () => {
    const trukket = await medGodtatt(samlet(10, 5, 20), bareF1(15));
    const sagt = JSON.stringify(
      (await (await kjoert([...trukket, svaret(2, [12])])).sak('KOE-2').journal()).at(-1)!.data
    ).replaceAll('\u00a0', ' ');
    expect(sagt).toContain(
      'Med byggherrens svar blir fristforlengelsen 12 dager for frist 2 Overtakelse. Det er 2 dager mer enn før. Det gjelder post F1 i endringsordre EO-1.'
    );
    expect(await avvisningen(samlet(10, 5, 20), bareF1(8))).toEqual({
      regel: 'KRAVET_ER_LAVERE',
      melding:
        'Med kravet blir fristforlengelsen 8 dager for frist 2 Overtakelse. Det er 2 dager mindre enn før. Det gjelder post F1 i endringsordre EO-1. Rett kravet, eller bekreft at det skal være lavere.',
    });
  });

  it('kravet for F2 trekkes når det nye kravet bare gjelder F1, og brevet sier det', async () => {
    const ny = fristkravet(2, [15], 'K2-f2', { bestrider: ['F1'] });
    const steg = await medGodtatt(samlet(10, 5, 20), ny);
    expect(await bestrider(steg, 'KOE-2')).toEqual(['F1']);
    expect(await brevet(steg)).toContain(
      'Kravet gjelder post F1 i endringsordre EO-1. Totalentreprenøren trekker kravet for post F2. Dagene i post F2 kommer i tillegg.'
    );
  });
});

describe('F1 og F2 gjelder hver sin frist', () => {
  const krevd = (dager: (number | null)[]): Handling[] => [
    endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 2, 5)] }),
    bestridelsen(2, 1, ['F1', 'F2']),
    fristkravet(2, dager),
  ];
  it('kravet om F1 trekkes, og kravet om F2 fortsetter', async () => {
    const ny = fristkravet(2, [], 'K2-f2', {
      frister: [{ frist_id: 2, dager: 12 }],
      trekker: ['Overtakelse'],
    });
    expect(await bestrider([...krevd([20, 12]), ny], 'KOE-2')).toEqual(['F2']);
    // Et senere krav om bare F2 tar ikke F1 med igjen.
    const senere = fristkravet(2, [], 'K2-f3', { frister: [{ frist_id: 2, dager: 13 }] });
    expect(await bestrider([...krevd([20, 12]), ny, senere], 'KOE-2')).toEqual(['F2']);
    expect(await brevet([...krevd([20, 12]), ny])).toMatchInlineSnapshot(`
        "1 Forholdet

        Påberopt i Brev 1 av 20. september 2026

        Forholdet Endringsordre (NS 8407 punkt 31.3)
        2 Varsel om fristforlengelse

        Totalentreprenøren varslet krav om fristforlengelse i brev 2 av 20. september 2026 (punkt 33.4).
        3 Fristforlengelse

        Kravet erstatter totalentreprenørens krav i brev 2 av 20. september 2026.

        Totalentreprenøren krever følgende fristforlengelse (punkt 33.6.1).

        Frist	Krevd
        3 Mekanisk ferdigstillelse	12 dager

        Frist 2 Overtakelse: Totalentreprenøren trekker kravet om forlengelse av fristen, fremsatt i brev 2 av 20. september 2026. Trekket endrer ikke fristforlengelsen i endringsordren.

        Kravet gjelder post F2 i endringsordre EO-1.

        Med kravet blir fristforlengelsen i post F2 12 dager for frist 3 Mekanisk ferdigstillelse. Det er 7 dager mer enn før.

        Totalentreprenørens begrunnelse"
      `);
  });

  it('en frist bare en annen post har, regnes ikke med i kravet for F2', async () => {
    const ny = (mer: Data) => fristkravet(2, [10, 12], 'K2-f2', mer);
    const steg = krevd([20, 12]);
    expect(await avvisningen(steg, ny({ bestrider: ['F2'] }))).toEqual({
      regel: 'FRISTKRAVET_UTEN_UTSAGN',
      melding:
        'Kravet gjelder frist 2 Overtakelse. Fristen står i en annen post enn dem kravet gjelder. Oppgi også den posten, eller ta fristen ut av kravet.',
    });
    expect(await regelen(steg, ny({ bestrider: ['F1', 'F2'] }))).not.toBe(
      'FRISTKRAVET_UTEN_UTSAGN'
    );
  });

  it('brevet sier at kravet for et avslag uten en post bak er trukket (EO-U96)', async () => {
    const steg: Handling[] = [
      {
        handling: 'krav',
        sak: 'KOE-4',
        spor: 'forhold',
        navn: 'K4-g',
        underkategori: 'irregulaer_endring',
      },
      fristkravet(4, [9]),
      endringsordren(1, ['KOE-4'], {
        poster: [fristpost('F1', 1, 5)],
        avslag: [{ gjelder: 'K4-f', navn: 'A1' }],
      }),
      bestridelsen(2, 1, ['F1', 'A1']),
      fristkravet(2, [14], 'K2-f', { bestrider: ['F1', 'A1'] }),
    ];
    const ny = await medGodtatt(steg, fristkravet(2, [12], 'K2-f2', { bestrider: ['F1'] }));
    expect(await bestrider(ny, 'KOE-2')).toEqual(['F1']);
    expect(await brevet(ny)).toContain(
      'Kravet gjelder post F1 i endringsordre EO-1. Totalentreprenøren trekker kravet for avslaget på kravet om fristforlengelse i sak KOE-4'
    );
  });

  const fristene = (...dager: [number, number][]) =>
    dager.map(([fristId, antall]) => ({ frist_id: fristId, dager: antall }));
  const endringen = (navn: string, dager: [number, number][], mer: Data = {}) => ({
    ...fristpost(navn, 1, 1, ['K2-f']),
    frister: fristene(...dager),
    ...mer,
  });
  const gjengir = async (steg: readonly Handling[], eo: string) => {
    const journal = await (await kjoert(steg)).sak(eo).journal();
    const postene = journal
      .flatMap((r) => (r.data.utsagn ?? []) as Data[])
      .filter((x) => x.art === 'post');
    return postene.map((p) => p.gjengir !== undefined);
  };

  it('F1 uten krav er ikke med i enigheten neste endringsordre gjengir', async () => {
    const steg = [...krevd([null, 12]), svaret(2, [12])];
    const bareF2 = await medGodtatt(
      steg,
      endringsordren(2, ['KOE-2'], { poster: [endringen('F3', [[2, 12]])] })
    );
    expect(await gjengir(bareF2, 'EO-2')).toEqual([true]);
    const begge = endringsordren(2, ['KOE-2'], {
      poster: [
        endringen('F3', [
          [1, 10],
          [2, 12],
        ]),
      ],
    });
    expect(await gjengir(await medGodtatt(steg, begge), 'EO-2')).toEqual([false]);
  });
});
