/**
 * En post er bestridt når det står et krav mot den, eller når partene er enige om noe som ikke er ført i en
 * endringsordre (EO-U99, #3303). Forløpene er fra
 * https://github.com/khjohns/endringsmeldinger/issues/3303#issuecomment-8304424899.
 */

import { describe, expect, it } from 'vitest';
import { lesJournal } from '../format/leser.ts';
import { innholdIFristen } from '../spor/frist/format.ts';
import { telling } from '../utledning/telling.ts';
import { KJERNE } from '../versjon.ts';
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
  trekket,
  utledningen,
  vederlagspost,
  type Data,
} from './postforloep.ts';

const regelen = async (steg: readonly Handling[], siste: Handling) =>
  (await avvisningen(steg, siste))?.regel ?? null;

const dag = (til: string): Handling => ({
  handling: 'tiden_gaar',
  sak: 'KOE-2',
  til,
});

async function tellingen(steg: readonly Handling[], koder: string[]) {
  const k = await kjoert(steg);
  const saker = await Promise.all(
    koder.map(async (kode) => ({
      sakId: kode,
      lest: lesJournal(await k.sak(kode).journal(), KJERNE.leserformat),
      u: await utledningen(k, kode),
    }))
  );
  const t = telling(saker);
  const { sum, ...uenigheten } = t.uenigheten;
  return {
    sum: Number(t.summenAvEndringsordrene) / 100,
    uenigheten: { ...uenigheten, sum: Number(sum) / 100 },
  };
}

const krav = (kravposter: Data[], { n = 2, navn = `K${n}-v`, ...mer }: Data = {}): Handling => ({
  handling: 'krav',
  sak: `KOE-${n}`,
  spor: 'vederlag',
  navn: navn as string,
  kravposter,
  ...mer,
});
const mot = (bestriderPosten: string, belop: number, mer: Data = {}) => ({
  bestrider: bestriderPosten,
  belop,
  ...mer,
});
const svar = (navn: string, kravposter: Data[], medForholdet = true): Handling => ({
  handling: 'brev',
  sak: 'KOE-2',
  navn,
  svar: [
    ...(medForholdet ? [{ spor: 'forhold', navn: `${navn}-g`, resultat: 'godkjent' }] : []),
    { spor: 'vederlag', navn: `${navn}-v`, kravposter },
  ],
});
const godkjenner = (post: string, belop: number) => ({
  post,
  vurdering: 'delvis',
  godkjent_belop: belop,
});
const godta = (navn: string): Handling => ({
  handling: 'aksept',
  sak: 'KOE-2',
  spor: 'vederlag',
  svar: navn,
});

/** EO-1 gir 180 000 kr for V1 og 50 000 kr for V2, og KOE-2 bestrider begge. */
const V1_OG_V2 = [
  endringsordren(1, [], { poster: [vederlagspost('V1', 180_000), vederlagspost('V2', 50_000)] }),
  bestridelsen(2, 1, ['V1', 'V2']),
];
/** KOE-2 krever bare noe for V1. */
const BARE_V1 = [...V1_OG_V2, krav([mot('V1', 300_000)])];
const EO2_MED_V1 = endringsordren(2, ['KOE-2'], {
  poster: [{ ...vederlagspost('V3', 240_000), gjelder: ['K2-v#P1'] }],
});
/** EO-1 gir 10 dager i F1 og 5 i F2 for den samme fristen, og KOE-2 bestrider begge. */
const F1_OG_F2 = [
  endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 1, 5)] }),
  bestridelsen(2, 1, ['F1', 'F2']),
];

describe('kravet er bestridelsen', () => {
  it('forløp 1: to poster om den samme fristen får 20 dager, og et avslag lar 10 + 5 stå', async () => {
    const krevd = [...F1_OG_F2, fristkravet(2, [25])];
    expect(await bestrider(F1_OG_F2, 'KOE-2')).toEqual([]);
    expect(await bestrider(krevd, 'KOE-2')).toEqual(['F1', 'F2']);
    const enige = [...krevd, svaret(2, [20]), aksepten(2, 'S2-f')];
    expect(await bestrider(enige, 'KOE-2')).toEqual(['F1', 'F2']);
    const eo2 = (dager: number) =>
      endringsordren(2, ['KOE-2'], { poster: [fristpost('F3', 1, dager, ['K2-f'])] });
    const k = await kjoert([...enige, eo2(20)]);
    const brevet = (await k.sak('EO-2').journal()).at(-1)!;
    const post = (brevet.data.utsagn as Data[]).find((x) => x.art === 'post')!;
    expect(k.navn.navngi(post.erstatter as string[])).toEqual(['F1', 'F2']);
    expect(post.frister).toMatchObject([{ dager: 20 }]);
    const avslaatt = [...krevd, svaret(2, [0]), aksepten(2, 'S2-f')];
    expect(await bestrider(avslaatt, 'KOE-2')).toEqual([]);
  });

  it('forløp 4: V2 tas ut av kravet etter svaret, og det gamle svaret kan ikke godtas', async () => {
    const steg = [
      ...V1_OG_V2,
      krav([mot('V1', 300_000), mot('V2', 90_000)]),
      svar('S2', [godkjenner('P1', 240_000), { post: 'P2', vurdering: 'avslaatt' }]),
      krav([mot('V1', 300_000, { post: 'P1' })], { navn: 'K2-v2', trekker: ['P2'] }),
    ];
    expect(await bestrider(steg, 'KOE-2')).toEqual(['V1']);
    expect(await regelen(steg, godta('S2-v'))).not.toBeNull();
  });

  describe('forløp 5: byggherren svarer 14 dager etter at avslaget er godtatt', () => {
    const steg = [
      endringsordren(1, [], { poster: [fristpost('F1', 1, 10)] }),
      bestridelsen(2, 1, ['F1']),
      fristkravet(2, [20]),
      svaret(2, [0]),
      aksepten(2, 'S2-f'),
      nyttSvar(2, [14], 'S3-f', 'S2-f'),
      bestridelsen(3, 1, ['F1']),
    ];

    it('svaret kan godtas til KOE-3 har krevd noe for F1', async () => {
      expect(await bestrider(steg, 'KOE-2')).toEqual([]);
      expect(await regelen(steg, aksepten(2, 'S3-f'))).toBeNull();
      expect(await regelen([...steg, fristkravet(3, [18])], aksepten(2, 'S3-f'))).toBe(
        'UTSAGNET_ER_BESTRIDT'
      );
    });

    it('enigheten om 14 dager sperrer kravet i KOE-3 til den er ført', async () => {
      const enige = [...steg, aksepten(2, 'S3-f')];
      expect(await bestrider(enige, 'KOE-2')).toEqual(['F1']);
      expect(await regelen(enige, fristkravet(3, [18]))).toBe('UTSAGNET_ER_BESTRIDT');
      const eo2 = endringsordren(2, ['KOE-2'], { poster: [fristpost('F2', 1, 14, ['K2-f'])] });
      expect(await regelen([...enige, eo2], fristkravet(3, [18]))).toBe('UTSAGNET_ER_GJORT_OPP');
    });
  });

  it('forløp 6: EO-2 gir 240 000 kr for V1, V2 står, og V2 kan kreves i KOE-3', async () => {
    const steg = [...BARE_V1, EO2_MED_V1];
    expect(await regelen(BARE_V1, EO2_MED_V1)).toBeNull();
    expect(await tellingen(BARE_V1, ['EO-1', 'KOE-2'])).toMatchObject({
      sum: 230_000,
      uenigheten: { sum: 120_000, kanIkkeRegnes: 0 },
    });
    expect(await tellingen(steg, ['EO-1', 'KOE-2', 'EO-2'])).toMatchObject({
      sum: 290_000,
      uenigheten: { bestrider: 0 },
    });
    expect(
      await regelen([...steg, bestridelsen(3, 1, ['V2'])], krav([mot('V2', 80_000)], { n: 3 }))
    ).toBeNull();
    expect(await regelen(steg, bestridelsen(3, 1, ['V1']))).toBe('UTSAGNET_ER_GJORT_OPP');
  });

  it('forløp 7: V2 kan kreves senere, og et trukket krav lar begge stå uten uenighet', async () => {
    const begge = krav([mot('V1', 300_000, { post: 'P1' }), mot('V2', 90_000)], { navn: 'K2-v2' });
    expect(await bestrider([...BARE_V1, begge], 'KOE-2')).toEqual(['V1', 'V2']);
    const trukket = [...BARE_V1, trekket(2, 'vederlag')];
    expect(await bestrider(trukket, 'KOE-2')).toEqual([]);
    expect(await tellingen(trukket, ['EO-1', 'KOE-2'])).toMatchObject({
      sum: 230_000,
      uenigheten: { bestrider: 0, kanIkkeRegnes: 0 },
    });
    expect(await regelen(trukket, endringsordren(2, ['KOE-2'], {}))).toBeNull();
  });
});

it('er fristkravet trukket, gjelder et nytt krav ikke postene som er trukket, uten at det sies (EO-U76 punkt 4, EO-U96)', async () => {
  const steg = [...F1_OG_F2, fristkravet(2, [20]), trekket(2, 'frist')];
  expect(await regelen(steg, fristkravet(2, [16], 'K2-f2'))).toBe('FRISTKRAVET_ER_UKLART');
  expect(await regelen(steg, fristkravet(2, [16], 'K2-f2', { bestrider: ['F1'] }))).toBeNull();
});

it('et nytt fristkrav gjelder også poster det ikke er krevd noe for før, samlet (EO-U99, EO-U73)', async () => {
  const steg = [
    endringsordren(1, [], {
      poster: [fristpost('F1', 1, 8), fristpost('F2', 2, 10), fristpost('F3', 2, 5)],
    }),
    bestridelsen(2, 1, ['F1', 'F2', 'F3']),
    fristkravet(2, [12]),
    fristkravet(2, [12, 20], 'K2-f2'),
  ];
  expect(await bestrider(steg, 'KOE-2')).toEqual(['F1', 'F2', 'F3']);
});

describe('to saker om den samme posten', () => {
  const iKoe3 = [...BARE_V1, bestridelsen(3, 1, ['V2'])];
  const kravetIKoe3 = krav([mot('V2', 80_000)], { n: 3 });

  it('forløp 9: en sak uten krav sperrer ikke, og det første kravet sperrer', async () => {
    expect(await regelen(iKoe3, kravetIKoe3)).toBeNull();
    const senere = krav([mot('V1', 300_000, { post: 'P1' }), mot('V2', 90_000)], { navn: 'K2-v2' });
    expect(await regelen(iKoe3, senere)).toBeNull();
    expect(await regelen([...iKoe3, kravetIKoe3], senere)).toBe('UTSAGNET_ER_BESTRIDT');
    expect(await regelen([...iKoe3, senere], kravetIKoe3)).toBe('UTSAGNET_ER_BESTRIDT');
    expect(await regelen([...iKoe3, senere], bestridelsen(4, 1, ['V2']))).toBe(
      'UTSAGNET_ER_BESTRIDT'
    );
  });

  it('det første kravet sperrer til det er trukket', async () => {
    const senere = krav([mot('V1', 300_000, { post: 'P1' }), mot('V2', 90_000)], { navn: 'K2-v2' });
    const trukket = [...iKoe3, kravetIKoe3, trekket(3, 'vederlag')];
    expect(await regelen(trukket, senere)).toBeNull();
  });

  it('V2 gjøres opp én gang når en endringsordre omfatter begge sakene', async () => {
    const eo2 = endringsordren(2, ['KOE-2', 'KOE-3'], {
      poster: [
        { ...vederlagspost('V3', 240_000), gjelder: ['K2-v#P1'] },
        { ...vederlagspost('V4', 70_000), gjelder: ['K3-v#P1'] },
      ],
    });
    const steg = [...iKoe3, kravetIKoe3, eo2];
    expect(await tellingen(steg, ['EO-1', 'KOE-2', 'KOE-3', 'EO-2'])).toMatchObject({
      sum: 310_000,
    });
    expect(await regelen(steg, bestridelsen(4, 1, ['V2']))).toBe('UTSAGNET_ER_GJORT_OPP');
  });

  it('når KOE-3 er gjort opp, kan KOE-2 ikke kreve noe for V2', async () => {
    const eo2 = endringsordren(2, ['KOE-3'], {
      poster: [{ ...vederlagspost('V4', 70_000), gjelder: ['K3-v#P1'] }],
    });
    const senere = krav([mot('V1', 300_000, { post: 'P1' }), mot('V2', 90_000)], { navn: 'K2-v2' });
    expect(await regelen([...iKoe3, kravetIKoe3, eo2], senere)).toBe('UTSAGNET_ER_GJORT_OPP');
  });
});

describe('endringsordren sier at den ikke endrer det totalentreprenøren er uenig i uten å kreve noe', () => {
  const sakene = async (steg: readonly Handling[], ny: Handling, kode = 'EO-2') => {
    const k = await kjoert([...steg, ny]);
    const brevtekst = (await k.sak(kode).journal()).at(-1)!.data.brevtekst as {
      punkt: string;
      laast: string;
    }[];
    return brevtekst.map((a) => a.laast).join('\n');
  };
  const setningen =
    'I sak KOE-2 («Saken KOE-2») har totalentreprenøren skrevet at de er uenige i post V2 i endringsordre EO-1, uten å kreve noe for det. Denne endringsordren endrer ikke det.';

  it('totalentreprenøren er uenig i V2 uten å kreve noe', async () => {
    expect(await sakene(BARE_V1, EO2_MED_V1)).toContain(setningen);
  });

  it('V2 er krevd i KOE-3, som endringsordren ikke omfatter, også når en annen endringsordre har erstattet V2', async () => {
    const krevdIKoe3 = [
      ...BARE_V1,
      bestridelsen(3, 1, ['V2']),
      krav([mot('V2', 80_000)], { n: 3 }),
    ];
    expect(await sakene(krevdIKoe3, EO2_MED_V1)).toContain(setningen);
    const erstattet = endringsordren(3, ['KOE-3'], {
      poster: [{ ...vederlagspost('V4', 70_000), gjelder: ['K3-v#P1'] }],
    });
    expect(await sakene([...krevdIKoe3, erstattet], EO2_MED_V1)).toContain(setningen);
  });

  it('totalentreprenøren er uenig i avslaget i EO-2, ikke i V1, som avslaget lar stå', async () => {
    const steg = [
      ...BARE_V1,
      endringsordren(2, ['KOE-2'], { avslag: [{ gjelder: 'K2-v#P1', navn: 'A1' }] }),
      bestridelsen(3, 2, ['A1']),
    ];
    const brevtekst = await sakene(steg, endringsordren(3, ['KOE-3'], {}), 'EO-3');
    expect(brevtekst).toContain(
      'I sak KOE-3 («Saken KOE-3») har totalentreprenøren skrevet at de er uenige i et avslag i endringsordre EO-2, uten å kreve noe for det. Denne endringsordren endrer ikke det.'
    );
    expect(brevtekst).not.toContain('V1');
  });

  it('totalentreprenøren er uenig i to poster og et avslag av et krav uten en post', async () => {
    const steg = [
      {
        handling: 'krav',
        sak: 'KOE-4',
        spor: 'forhold',
        underkategori: 'irregulaer_endring',
        navn: 'K4-g',
      } as Handling,
      fristkravet(4, [20]),
      endringsordren(1, ['KOE-4'], {
        poster: [vederlagspost('V1', 180_000), vederlagspost('V2', 50_000), fristpost('F1', 2, 5)],
        avslag: [{ gjelder: 'K4-f', navn: 'A1' }],
      }),
      bestridelsen(2, 1, ['V1', 'V2', 'F1', 'A1']),
      krav([mot('V1', 300_000)]),
    ];
    expect(await sakene(steg, EO2_MED_V1)).toContain(
      'uenige i postene V2 og F1 og et avslag i endringsordre EO-1, uten å kreve noe for det.'
    );
  });

  it('kravet om V2 er trukket, eller V2 er krevd i en annen sak endringsordren omfatter', async () => {
    const begge = krav([mot('V1', 300_000, { post: 'P1' }), mot('V2', 90_000)], { navn: 'K2-v2' });
    const bare = krav([mot('V1', 300_000, { post: 'P1' })], { navn: 'K2-v3', trekker: ['P2'] });
    const eo = (omfatter: string[], mer: Data[] = []) =>
      endringsordren(2, omfatter, {
        poster: [{ ...vederlagspost('V3', 240_000), gjelder: ['K2-v#P1'] }, ...mer],
      });
    expect(await sakene([...BARE_V1, begge, bare], eo(['KOE-2']))).not.toContain('er uenige i');
    const iKoe3 = [...BARE_V1, bestridelsen(3, 1, ['V2']), krav([mot('V2', 80_000)], { n: 3 })];
    const v4 = { ...vederlagspost('V4', 70_000), gjelder: ['K3-v#P1'] };
    expect(await sakene(iKoe3, eo(['KOE-2', 'KOE-3'], [v4]))).not.toContain('er uenige i');
  });
});

describe('varselet i saken endringsordren stenger (VS-U146 punkt 10)', () => {
  const steg = [
    dag('2027-03-01'),
    endringsordren(1, [], { poster: [fristpost('F1', 1, 10), fristpost('F2', 2, 5)] }),
    dag('2027-03-08'),
    bestridelsen(2, 1, ['F1', 'F2']),
    { handling: 'varsel', sak: 'KOE-2', spor: 'frist', navn: 'VF' } as Handling,
    dag('2027-03-10'),
    fristkravet(2, [20]),
    dag('2027-03-12'),
    endringsordren(2, ['KOE-2'], { poster: [fristpost('F3', 1, 15, ['K2-f'])] }),
    dag('2027-03-20'),
    bestridelsen(3, 1, ['F2']),
    {
      handling: 'varsel',
      sak: 'KOE-3',
      spor: 'frist',
      navn: 'D3',
      sendt: '2027-03-08',
    } as Handling,
  ];

  it('KOE-3 krever 12 dager for F2 og viser til varselet fra 8. mars', async () => {
    const k = await kjoert(steg);
    const kravet = fristkravet(3, [null, 12], 'K3-f', {
      viser_til: [{ varsel: 'D3#varsel', dokument: 'D3', dato: '2027-03-08' }],
    });
    expect(await k.prov(kravet)).toMatchObject({ godtatt: true });
    await k.send(kravet);
    const sendt = (await utledningen(k, 'KOE-3')).spor.frist.gjeldendeKrav!;
    expect(innholdIFristen(sendt)).toMatchObject({
      frister: [{ dager: 12 }],
      viser_til: [{ hjemmel: '33.4', henvisning: { dato: '2027-03-08' } }],
    });
    const brevet = (await k.sak('KOE-3').journal()).at(-1)!.data.brevtekst as { laast: string }[];
    expect(brevet.map((a) => a.laast).join('\n')).toContain('8. mars 2027');
  });
});
