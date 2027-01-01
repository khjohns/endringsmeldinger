/**
 * Fristdatoen og fullmakten når en post om fristen er bestridt og erstattet (EO-U77, #3505).
 * Tabellen for CF-30 står i steg 6 i `docs/vedlegg/maalbilde-kjernen-2026-12/byggestegene.md`.
 */

import { describe, expect, it } from 'vitest';
import type { Forlengelse } from '../spor/frist/utledning.ts';
import { datoVedFristkrav, fristUtenSaken } from '../spor/frist/visning.ts';
import { forlengelseneISakene } from '../utledning/forlengelsene.ts';
import { utledJournal } from '../kommandoer/skriving.ts';
import type { Journalrad } from '../typer.ts';
import { KJERNE } from '../versjon.ts';
import { minnebane } from './bane.ts';
import { sakskodeFra } from './brukerforloep.ts';
import { kjoer, type Forloep } from './kjoerer.ts';
import type { Handling } from './klient.ts';

const SAKER = ['KOE-1', 'KOE-2', 'KOE-3', 'EO-1', 'EO-2', 'EO-3'].map((kode) => ({
  kode,
  tittel: `Saken ${kode}`,
}));
type Frister = Record<number, number>;

const frister = (f: Frister) =>
  Object.entries(f).map(([id, dager]) => ({ frist_id: Number(id), dager }));

const post = (navn: string, f: Frister, mer: Record<string, unknown> = {}) => ({
  spor: 'frist',
  navn,
  gjelder: [],
  omtale: 'Arbeid i taket.',
  frister: frister(f),
  ...mer,
});
const endringsordre = (
  sak: string,
  omfatter: string[],
  poster: unknown[],
  mer: Record<string, unknown> = {}
): Handling => ({
  handling: 'utstede_endringsordre',
  sak,
  sakstittel: `Endringsordren ${sak}`,
  omfatter,
  beskrivelse: 'Endringen byggherren pålegger.',
  poster,
  ...mer,
});
const bestridelsen = (sak: string, eo: string, utsagn: string[], f: Frister): Handling[] => [
  {
    handling: 'krav',
    sak,
    spor: 'forhold',
    navn: `${sak}-g`,
    underkategori: 'endringsordre',
    bestrider: { sak: eo, utsagn },
  },
  { handling: 'krav', sak, spor: 'frist', frister: frister(f), navn: `${sak}-f` },
];
/** `null` er svaret om at dagene skal bli 0, som ikke er et avslag (EO-U73 ledd 2). */
const svaret = (sak: string, dager: (number | null)[], forholdet = 'godkjent'): Handling => ({
  handling: 'brev',
  sak,
  navn: `${sak}-D`,
  svar: [
    { spor: 'forhold', navn: `${sak}-Sg`, resultat: forholdet, varslet_i_tide: true },
    {
      spor: 'frist',
      navn: `${sak}-Sf`,
      varsel_i_tide: true,
      spesifisering_i_tide: true,
      hindring: true,
      frister: dager.map((d) => (d === null ? { dager: 0, blir_null: true } : { dager: d })),
    },
  ],
});

/** Et nytt svar i KOE-2 i stedet for det forrige. */
const revisjonen = (dager: number[]): Handling => ({
  handling: 'revisjon',
  sak: 'KOE-2',
  spor: 'frist',
  navn: 'KOE-2-R',
  dokument: 'KOE-2-RD',
  varsel_i_tide: true,
  spesifisering_i_tide: true,
  hindring: true,
  frister: dager.map((d) => ({ dager: d })),
});

/**
 * Dagene i sakene etter stegene, med kodene til sakene. `verdsettes` er saken fullmakten regnes i, og
 * `endre` endrer de lagrede radene før kjernen leser dem.
 */
async function sakeneEtter(steg: Handling[], endre: (rader: string) => string = (x) => x) {
  const forloep: Forloep = {
    id: 'fristdatoen',
    rader: [],
    start: null,
    saker: SAKER,
    steg,
    kontroller: [],
  };
  const saker = SAKER.map(({ kode, tittel }) => {
    const sakskode = sakskodeFra(kode);
    return minnebane({ sakstittel: tittel, sakskode, tom: sakskode.kode === 'eo' });
  });
  const k = await kjoer(forloep, minnebane(), { saker });
  const sakene = [];
  for (const [sakId, bane] of k.saker) {
    const journal = JSON.parse(endre(JSON.stringify(await bane.journal()))) as Journalrad[];
    if (journal.length) sakene.push({ sakId, u: utledJournal(journal, KJERNE) });
  }
  for (const { sakId, u } of sakene) expect(u.forstaatt, sakId).toBe(true);
  return sakene;
}

/** Dagene for fristen, for fullmakten og for seg, som saken, fristen og dagene. */
async function dagene(
  steg: Handling[],
  { verdsettes, endre }: { verdsettes?: string; endre?: (rader: string) => string } = {}
) {
  const sakene = await sakeneEtter(steg, endre);
  const l = forlengelseneISakene(sakene, verdsettes);
  const kort = (x: (Forlengelse & { sakId: string })[]) =>
    x.map((f) => [f.sakId, f.fristId, f.dager]);
  return {
    fristen: kort(l.iEndringsordrene),
    fullmakten: kort(l.forFullmakten),
    forSeg: kort(l.ikkeIEndringsordre),
  };
}

const EO1 = endringsordre('EO-1', [], [post('F1', { 1: 10 })]);
const BESTRIDT = [EO1, ...bestridelsen('KOE-2', 'EO-1', ['F1'], { 1: 14 })];
/** Byggherren svarer 14 på et krav om 20, så det ikke er sammenfall. */
const DELVIS = [EO1, ...bestridelsen('KOE-2', 'EO-1', ['F1'], { 1: 20 })];
const erstatning = (dager: number) =>
  endringsordre('EO-2', ['KOE-2'], [post('F2', { 1: dager }, { gjelder: ['KOE-2-f'] })]);

describe('10 dager i en endringsordre, bestridt og erstattet med 14 (CF-30, EO-U77, EO-U59 regel 1)', () => {
  it('før byggherren har godkjent 14: fristen og fullmakten bygger på 10', async () => {
    const ti = [['EO-1', 1, 10]];
    expect(await dagene(BESTRIDT)).toEqual({ fristen: ti, fullmakten: ti, forSeg: [] });
  });

  it.each([
    ['partene er enige om dem', BESTRIDT],
    ['totalentreprenøren krever 20', DELVIS],
  ])(
    '14 er godkjent, og %s: før den nye endringsordren er sendt, bygger fristen på 10 med de 14 for seg, og fullmakten på 14',
    async (_, steg) => {
      expect(await dagene([...steg, svaret('KOE-2', [14])])).toEqual({
        fristen: [['EO-1', 1, 10]],
        fullmakten: [['KOE-2', 1, 14]],
        forSeg: [['KOE-2', 1, 14]],
      });
    }
  );

  it.each([
    [14, [['EO-2', 1, 14]]],
    [0, []],
  ])('den nye endringsordren er sendt med %i dager: begge bygger på dem', async (dager, ny) => {
    expect(await dagene([...BESTRIDT, svaret('KOE-2', [14]), erstatning(dager)])).toEqual({
      fristen: ny,
      fullmakten: ny,
      forSeg: [],
    });
  });

  it('14 er bare godkjent subsidiært: fullmakten bygger på 10 (GFK-U29 punkt 8)', async () => {
    expect(await dagene([...DELVIS, svaret('KOE-2', [14], 'avslaatt')])).toEqual({
      fristen: [['EO-1', 1, 10]],
      fullmakten: [['EO-1', 1, 10]],
      forSeg: [],
    });
  });

  it('partene er enige om 14, selv om enigheten er betinget: fullmakten bygger på 14 (GR-U39)', async () => {
    const aksept = { handling: 'aksept', sak: 'KOE-2', spor: 'frist', navn: 'A1' };
    expect(await dagene([...DELVIS, svaret('KOE-2', [14], 'avslaatt'), aksept])).toEqual({
      fristen: [['EO-1', 1, 10]],
      fullmakten: [['KOE-2', 1, 14]],
      forSeg: [['KOE-2', 1, 14]],
    });
  });

  it('byggherren avslår hele kravet: de 10 dagene står for begge (EO-U73 ledd 1)', async () => {
    const ti = [['EO-1', 1, 10]];
    const avslaatt = [...BESTRIDT, svaret('KOE-2', [0])];
    expect(await dagene(avslaatt)).toEqual({ fristen: ti, fullmakten: ti, forSeg: [] });
    const avslag = endringsordre('EO-2', ['KOE-2'], [], {
      avslag: [{ navn: 'A2', gjelder: 'KOE-2-f' }],
    });
    expect(await dagene([...BESTRIDT, avslag])).toEqual({
      fristen: ti,
      fullmakten: ti,
      forSeg: [],
    });
  });

  it('avslaget i den nye endringsordren bestrides i en ny sak: 14 godkjente dager der erstatter de 10 bak avslaget (EO-U73 ledd 1)', async () => {
    const avslag = endringsordre('EO-2', ['KOE-2'], [], {
      avslag: [{ navn: 'A2', gjelder: 'KOE-2-f' }],
    });
    const nySak = bestridelsen('KOE-3', 'EO-2', ['A2'], { 1: 14 });
    const godkjent = [...BESTRIDT, avslag, ...nySak, svaret('KOE-3', [14])];
    expect(await dagene(godkjent)).toEqual({
      fristen: [['EO-1', 1, 10]],
      fullmakten: [['KOE-3', 1, 14]],
      forSeg: [['KOE-3', 1, 14]],
    });
    const eo3 = endringsordre('EO-3', ['KOE-3'], [post('F3', { 1: 14 }, { gjelder: ['KOE-3-f'] })]);
    const ny = [['EO-3', 1, 14]];
    expect(await dagene([...godkjent, eo3])).toEqual({ fristen: ny, fullmakten: ny, forSeg: [] });
  });
});

describe('to saker har bestridt den samme posten etter hverandre (EO-U74, EO-U73 ledd 2)', () => {
  const aksept = { handling: 'aksept', sak: 'KOE-2', spor: 'frist', navn: 'A1' };
  /** Avslaget i KOE-2 er godtatt, og byggherren godkjenner likevel 14 der før KOE-3 bestrider posten. */
  const steg = [
    ...DELVIS,
    svaret('KOE-2', [0]),
    aksept,
    revisjonen([14]),
    ...bestridelsen('KOE-3', 'EO-1', ['F1'], { 1: 16 }),
  ];

  it('dagene for posten telles én gang, fra saken der bestridelsen virker', async () => {
    expect((await dagene([...steg, svaret('KOE-3', [12])])).fullmakten).toEqual([['KOE-3', 1, 12]]);
  });

  it('før byggherren svarer i den nye saken, står de 10 dagene, og i den saken er de ikke med', async () => {
    expect((await dagene(steg)).fullmakten).toEqual([['EO-1', 1, 10]]);
    expect((await dagene(steg, { verdsettes: 'KOE-3' })).fullmakten).toEqual([]);
  });
});

it('bestrider den nye saken bare den ene av to poster, gjelder dagene i den første saken fortsatt for den andre', async () => {
  const steg = [
    endringsordre('EO-1', [], [post('F1', { 1: 10 }), post('F2', { 2: 5 })]),
    ...bestridelsen('KOE-2', 'EO-1', ['F1', 'F2'], { 1: 20, 2: 9 }),
    svaret('KOE-2', [0, 7]),
    { handling: 'aksept', sak: 'KOE-2', spor: 'frist', navn: 'A1' },
    revisjonen([14, 8]),
    ...bestridelsen('KOE-3', 'EO-1', ['F1'], { 1: 16 }),
    svaret('KOE-3', [12]),
  ];
  expect((await dagene(steg)).fullmakten).toEqual([
    ['KOE-2', 2, 8],
    ['KOE-3', 1, 12],
  ]);
});

describe('fullmakten i saken som selv bestrider posten (EO-U73 ledd 2, arbeidsvalget i #3505)', () => {
  const annen = endringsordre('EO-2', [], [post('F2', { 1: 3 })]);

  it('dagene posten hadde, er ikke med i fristen de 14 regnes fra, og de andre dagene er det', async () => {
    const steg = [...BESTRIDT, annen];
    expect((await dagene(steg, { verdsettes: 'KOE-2' })).fullmakten).toEqual([['EO-2', 1, 3]]);
    expect((await dagene(steg, { verdsettes: 'KOE-17' })).fullmakten).toEqual([
      ['EO-1', 1, 10],
      ['EO-2', 1, 3],
    ]);
  });
});

describe('fristene i en post kjennes igjen på ID-en (D1-91, EO-U59)', () => {
  const toFrister = endringsordre('EO-1', [], [post('F1', { 1: 10, 2: 5 })]);

  it('CF-12: to frister med samme navn: 14 dager for den ene erstatter bare dagene for den', async () => {
    const steg = [
      toFrister,
      ...bestridelsen('KOE-2', 'EO-1', ['F1'], { 1: 14, 2: 9 }),
      svaret('KOE-2', [14, 0]),
    ];
    const sammeNavn = (rader: string) =>
      rader
        .replaceAll('Mekanisk ferdigstillelse', 'Overtakelse')
        .replaceAll('"nummer":"3"', '"nummer":"2"');
    expect(await dagene(steg, { endre: sammeNavn })).toEqual({
      fristen: [
        ['EO-1', 1, 10],
        ['EO-1', 2, 5],
      ],
      fullmakten: [
        ['KOE-2', 1, 14],
        ['KOE-2', 2, 5],
      ],
      forSeg: [['KOE-2', 1, 14]],
    });
  });

  it.each([
    ['uten enighet', []],
    ['med enighet', [{ handling: 'aksept', sak: 'KOE-2', spor: 'frist', navn: 'A1' }]],
  ])(
    'byggherren svarer at dagene skal bli 0 for den ene fristen, %s: dagene i posten står ikke (EO-U73 ledd 2)',
    async (_, aksept) => {
      const steg = [
        toFrister,
        ...bestridelsen('KOE-2', 'EO-1', ['F1'], { 1: 14, 2: 9 }),
        svaret('KOE-2', [14, null]),
        ...aksept,
      ];
      expect((await dagene(steg)).fullmakten).toEqual([['KOE-2', 1, 14]]);
    }
  );

  it('byggherren svarer at dagene skal bli 0 for den eneste fristen: fullmakten regner med 0', async () => {
    expect((await dagene([...BESTRIDT, svaret('KOE-2', [null])])).fullmakten).toEqual([]);
  });

  it('en frist i posten som kravet ikke nevner, blir 0 dager, slik totalentreprenøren bekrefter i kravet (EO-U73 ledd 2 og 3)', async () => {
    const steg = [
      toFrister,
      ...bestridelsen('KOE-2', 'EO-1', ['F1'], { 1: 14 }).map((h) =>
        h.spor === 'frist' ? { ...h, bekrefter_lavere_krav: true } : h
      ),
      svaret('KOE-2', [14]),
    ];
    expect((await dagene(steg)).fullmakten).toEqual([['KOE-2', 1, 14]]);
  });
});

describe('ny dato for et krav endringsordren har svart på (KA-U77, FT-96, #3687)', () => {
  const iKontrakten = '2027-03-01';
  const koe = (sak: string, krevd: number): Handling[] => [
    {
      handling: 'krav',
      sak,
      spor: 'forhold',
      navn: `${sak}-g`,
      underkategori: 'irregulaer_endring',
    },
    { handling: 'krav', sak, spor: 'frist', frister: frister({ 1: krevd }), navn: `${sak}-f` },
  ];
  /** Fristen som gjelder, og den nye datoen ved kravet på `krevd` dager i saken. */
  async function datoene(steg: Handling[], sak: string, krevd: number) {
    const dagene = forlengelseneISakene(await sakeneEtter(steg)).iEndringsordrene;
    const iEndringsordrene = dagene.filter((f) => f.fristId === 1);
    const frist = {
      sakId: sak,
      dato: iKontrakten,
      ...fristUtenSaken(iKontrakten, 1, iEndringsordrene, [], sak),
    };
    return { gjeldende: frist.gjeldende, ...datoVedFristkrav(frist, krevd) };
  }
  const toKrav = [...koe('KOE-1', 10), ...koe('KOE-2', 5)];
  const toPoster = endringsordre(
    'EO-1',
    ['KOE-1', 'KOE-2'],
    [
      post('F1', { 1: 10 }, { gjelder: ['KOE-1-f'] }),
      post('F2', { 1: 5 }, { gjelder: ['KOE-2-f'] }),
    ]
  );

  it('før endringsordren er sendt, regnes de 10 dagene fra datoen i kontrakten', async () => {
    expect(await datoene(toKrav, 'KOE-1', 10)).toMatchObject({
      gjeldende: '2027-03-01',
      nyDato: '2027-03-11',
    });
  });

  it.each([
    ['KOE-1', 10],
    ['KOE-2', 5],
  ])(
    'endringsordren har en post for hver sak: dagene for %s telles én gang, og dagene for den andre saken står',
    async (sak, krevd) => {
      expect(await datoene([...toKrav, toPoster], sak, krevd)).toMatchObject({
        gjeldende: '2027-03-16',
        gitt: krevd,
        felles: false,
        nyDato: '2027-03-16',
      });
    }
  );

  it('én post svarer på krav i to saker: fristen er flyttet, og kravet har ingen ny dato', async () => {
    const felles = endringsordre(
      'EO-1',
      ['KOE-1', 'KOE-2'],
      [post('F1', { 1: 12 }, { gjelder: ['KOE-1-f', 'KOE-2-f'] })]
    );
    expect(await datoene([...toKrav, felles], 'KOE-1', 10)).toMatchObject({
      gjeldende: '2027-03-13',
      felles: true,
      nyDato: null,
    });
  });

  it('KOE-2 bestrider posten for KOE-1, og EO-2 erstatter den: dagene telles én gang i begge sakene (EO-U59 regel 1)', async () => {
    const steg = [
      ...koe('KOE-1', 10),
      endringsordre('EO-1', ['KOE-1'], [post('F1', { 1: 10 }, { gjelder: ['KOE-1-f'] })]),
      ...bestridelsen('KOE-2', 'EO-1', ['F1'], { 1: 14 }),
      svaret('KOE-2', [14]),
      erstatning(14),
    ];
    expect(await datoene(steg, 'KOE-2', 14)).toMatchObject({
      gjeldende: '2027-03-15',
      nyDato: '2027-03-15',
    });
    expect(await datoene(steg, 'KOE-1', 10)).toMatchObject({
      gjeldende: '2027-03-15',
      nyDato: '2027-03-11',
    });
  });

  it('EO-2 erstatter postene for KOE-1 og KOE-3 med én post: kravet i KOE-1 har ingen ny dato', async () => {
    const steg = [
      ...koe('KOE-1', 10),
      ...koe('KOE-3', 5),
      endringsordre(
        'EO-1',
        ['KOE-1', 'KOE-3'],
        [
          post('F1', { 1: 10 }, { gjelder: ['KOE-1-f'] }),
          post('F3', { 1: 5 }, { gjelder: ['KOE-3-f'] }),
        ]
      ),
      ...bestridelsen('KOE-2', 'EO-1', ['F1', 'F3'], { 1: 20 }),
      svaret('KOE-2', [20]),
      erstatning(20),
    ];
    expect(await datoene(steg, 'KOE-1', 10)).toMatchObject({ felles: true, nyDato: null });
    expect(await datoene(steg, 'KOE-2', 20)).toMatchObject({
      gjeldende: '2027-03-21',
      nyDato: '2027-03-21',
    });
  });

  const avslag = (eo: string, sak: string) =>
    endringsordre(eo, [sak], [], { avslag: [{ navn: `A-${sak}`, gjelder: `${sak}-f` }] });
  const gir = (eo: string, sak: string, dager: number) =>
    endringsordre(eo, [sak], [post(`F-${eo}`, { 1: dager }, { gjelder: [`${sak}-f`] })]);

  it('avslaget av bestridelsen i KOE-2 bestrides i KOE-3, og EO-3 gir dagene: de telles én gang i alle tre (EO-U73 ledd 1)', async () => {
    const steg = [
      ...koe('KOE-1', 10),
      gir('EO-1', 'KOE-1', 10),
      ...bestridelsen('KOE-2', 'EO-1', ['F-EO-1'], { 1: 14 }),
      avslag('EO-2', 'KOE-2'),
      ...bestridelsen('KOE-3', 'EO-2', ['A-KOE-2'], { 1: 14 }),
      svaret('KOE-3', [14]),
    ];
    expect((await datoene(steg, 'KOE-3', 14)).nyDato).toBe('2027-03-15');
    const gitt = [...steg, gir('EO-3', 'KOE-3', 14)];
    expect((await datoene(gitt, 'KOE-1', 10)).nyDato).toBe('2027-03-11');
    expect((await datoene(gitt, 'KOE-2', 14)).nyDato).toBe('2027-03-15');
    expect((await datoene(gitt, 'KOE-3', 14)).nyDato).toBe('2027-03-15');
  });

  it.each([
    ['før EO-2 er sendt', []],
    ['EO-2 gir 14 dager', [svaret('KOE-2', [14]), erstatning(14)]],
    ['EO-2 gir 0 dager', [svaret('KOE-2', [null]), erstatning(0)]],
  ])(
    'KOE-2 bestrider én av to poster med like mange dager, %s: dagene i den andre posten står (EO-U73 ledd 2)',
    async (_, videre) => {
      const poster = endringsordre(
        'EO-1',
        ['KOE-1', 'KOE-3'],
        [
          post('F1', { 1: 10 }, { gjelder: ['KOE-1-f'] }),
          post('F3', { 1: 10 }, { gjelder: ['KOE-3-f'] }),
        ]
      );
      const steg = [
        ...koe('KOE-1', 10),
        ...koe('KOE-3', 10),
        poster,
        ...bestridelsen('KOE-2', 'EO-1', ['F1'], { 1: 14 }),
        ...videre,
      ];
      expect((await datoene(steg, 'KOE-2', 14)).nyDato).toBe('2027-03-25');
    }
  );

  it('posten for KOE-1 slås sammen med en post uten krav: kravet i KOE-1 har ingen ny dato', async () => {
    const steg = [
      ...koe('KOE-1', 10),
      endringsordre(
        'EO-1',
        ['KOE-1'],
        [post('F1', { 1: 10 }, { gjelder: ['KOE-1-f'] }), post('F3', { 1: 5 })]
      ),
      ...bestridelsen('KOE-2', 'EO-1', ['F1', 'F3'], { 1: 20 }),
      svaret('KOE-2', [20]),
      erstatning(20),
    ];
    expect(await datoene(steg, 'KOE-1', 10)).toMatchObject({ felles: true, nyDato: null });
    expect((await datoene(steg, 'KOE-2', 20)).nyDato).toBe('2027-03-21');
  });

  it('én post har dager for to frister, og KOE-2 krever bare den andre fristen: kravet i KOE-1 har ny dato', async () => {
    const steg = [
      ...koe('KOE-1', 10),
      koe('KOE-2', 5)[0]!,
      { ...koe('KOE-2', 5)[1]!, frister: frister({ 2: 5 }) },
      endringsordre(
        'EO-1',
        ['KOE-1', 'KOE-2'],
        [post('F1', { 1: 10, 2: 5 }, { gjelder: ['KOE-1-f', 'KOE-2-f'] })]
      ),
    ];
    expect(await datoene(steg, 'KOE-1', 10)).toMatchObject({ felles: false, nyDato: '2027-03-11' });
  });

  it('to avslag etter hverandre før dagene gis: kravet i KOE-1 telles én gang (EO-U73 ledd 1)', async () => {
    const steg = [
      ...koe('KOE-1', 10),
      avslag('EO-1', 'KOE-1'),
      ...bestridelsen('KOE-2', 'EO-1', ['A-KOE-1'], { 1: 12 }),
      avslag('EO-2', 'KOE-2'),
      ...bestridelsen('KOE-3', 'EO-2', ['A-KOE-2'], { 1: 14 }),
      svaret('KOE-3', [14]),
      gir('EO-3', 'KOE-3', 14),
    ];
    expect((await datoene(steg, 'KOE-1', 10)).nyDato).toBe('2027-03-11');
    expect((await datoene(steg, 'KOE-2', 12)).nyDato).toBe('2027-03-13');
  });

  it('EO-2 svarer på bestridelsen i KOE-2 og et nytt krav i KOE-3 i samme post: kravet i KOE-1 har ingen ny dato', async () => {
    const steg = [
      ...koe('KOE-1', 10),
      gir('EO-1', 'KOE-1', 10),
      ...bestridelsen('KOE-2', 'EO-1', ['F-EO-1'], { 1: 14 }),
      ...koe('KOE-3', 5),
      endringsordre(
        'EO-2',
        ['KOE-2', 'KOE-3'],
        [post('F2', { 1: 19 }, { gjelder: ['KOE-2-f', 'KOE-3-f'] })]
      ),
    ];
    for (const [sak, krevd] of [
      ['KOE-1', 10],
      ['KOE-2', 14],
      ['KOE-3', 5],
    ] as const)
      expect(await datoene(steg, sak, krevd), sak).toMatchObject({ felles: true, nyDato: null });
  });

  it('EO-2 erstatter posten KOE-2 bestrider, og svarer i samme post bare på et nytt krav i KOE-3: ingen av sakene har ny dato (EO-U59 regel 1)', async () => {
    const steg = [
      ...koe('KOE-1', 10),
      gir('EO-1', 'KOE-1', 10),
      bestridelsen('KOE-2', 'EO-1', ['F-EO-1'], {})[0]!,
      ...koe('KOE-3', 5),
      endringsordre(
        'EO-2',
        ['KOE-2', 'KOE-3'],
        [post('F2', { 1: 15 }, { gjelder: ['KOE-3-f'], erstatter: ['F-EO-1'] })]
      ),
    ];
    for (const [sak, krevd] of [
      ['KOE-1', 10],
      ['KOE-2', 15],
      ['KOE-3', 5],
    ] as const)
      expect.soft(await datoene(steg, sak, krevd), sak).toMatchObject({
        gjeldende: '2027-03-16',
        felles: true,
        nyDato: null,
      });
  });

  it('EO-2 deler svaret på KOE-2 i en post for kravet og en som bare erstatter den bestridte: begge holdes utenfor ny dato (EO-U59 regel 1 og 8)', async () => {
    const steg = [
      ...koe('KOE-1', 20),
      gir('EO-1', 'KOE-1', 20),
      ...bestridelsen('KOE-2', 'EO-1', ['F-EO-1'], { 1: 40 }),
      endringsordre(
        'EO-2',
        ['KOE-2'],
        [
          post('F2', { 1: 25 }, { gjelder: ['KOE-2-f'] }),
          post('F3', { 1: 10 }, { erstatter: ['F-EO-1'] }),
        ]
      ),
    ];
    expect(await datoene(steg, 'KOE-2', 40)).toEqual({
      gjeldende: '2027-04-05',
      gitt: 25,
      erstatter: 10,
      felles: false,
      nyDato: '2027-04-10',
    });
  });
});
