/**
 * Fristgrunnlaget for fullmakten mot testbasen i SQL Server (GFK-U19, GFK-U26): fristtabellen
 * og forlengelsene i de andre sakene i prosjektet, lest i saksbehandlerens transaksjon. Sakene
 * skrives med testskriveren i `bane.ts`. Hvilke dager som er en forlengelse, prøves i
 * `kjerne/tester/forlengelser.test.ts` og `kjerne/tester/fristdatoen.test.ts`. Inngangen for
 * fristtabellen gir datoen etter de sendte endringsordrene, og nevner resten med grunnen (EO-U77). Krever
 * `KOE_SQLSERVER_TILKOBLING`.
 */

import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import { kjoer, type Forloep } from '../../kjerne/tester/kjoerer.ts';
import type { Handling } from '../../kjerne/tester/klient.ts';
import { KJERNE } from '../../kjerne/versjon.ts';
import { catendaId } from '../../server/autorisasjon.ts';
import { transaksjon, type Kontekst } from '../../server/datalag.ts';
import { lesFristgrunnlaget } from '../../server/fullmakt.ts';
import { iTransaksjon, settInn } from '../../server/tester/sqlserver_migrert.ts';
import {
  kall,
  lagOppsett,
  opprettKjernesak,
  rydd,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
} from '../../server/tester/testbase.ts';
import { basebane, GRENSER, journalen, nySak, SQLSERVER_TILKOBLING } from './bane.ts';
import type { Bane } from '../../kjerne/tester/bane.ts';

vi.setConfig(GRENSER);

const PAABEROPELSE: Handling = {
  handling: 'krav',
  spor: 'forhold',
  underkategori: 'irregulaer_endring',
  navn: 'K-g1',
};
const fristsaken = (dager: number, aksept: boolean, forholdet = 'godkjent'): Handling[] => [
  PAABEROPELSE,
  { handling: 'krav', spor: 'frist', frister: [{ frist_id: 1, dager: 10 }], navn: 'K-f1' },
  {
    handling: 'brev',
    navn: 'D3',
    svar: [
      { spor: 'forhold', navn: 'S-g1', resultat: forholdet, varslet_i_tide: true },
      {
        spor: 'frist',
        navn: 'S-f1',
        varsel_i_tide: true,
        spesifisering_i_tide: true,
        hindring: true,
        dager,
      },
    ],
  },
  ...(aksept ? [{ handling: 'aksept', spor: 'frist', navn: 'A1' }] : []),
];

/** 10 dager i en endringsordre, kravet om at de skal bli 14, og svaret som godkjenner det. */
const BESTRIDELSEN: Handling[] = [
  {
    handling: 'utstede_endringsordre',
    sak: 'EO-1',
    sakstittel: 'Endringsordren',
    omfatter: [],
    beskrivelse: 'Endringen byggherren pålegger.',
    poster: [
      {
        spor: 'frist',
        navn: 'F1',
        gjelder: [],
        omtale: 'Arbeid i taket.',
        frister: [{ frist_id: 2, dager: 10 }],
      },
    ],
  },
  {
    ...PAABEROPELSE,
    underkategori: 'endringsordre',
    bestrider: { sak: 'EO-1', utsagn: ['F1'] },
  },
  { handling: 'krav', spor: 'frist', frister: [{ frist_id: 2, dager: 14 }], navn: 'K-f1' },
  {
    handling: 'brev',
    navn: 'D3',
    svar: [
      { spor: 'forhold', navn: 'S-g1', resultat: 'godkjent', varslet_i_tide: true },
      {
        spor: 'frist',
        navn: 'S-f1',
        varsel_i_tide: true,
        spesifisering_i_tide: true,
        hindring: true,
        dager: 14,
      },
    ],
  },
];

describe.skipIf(!SQLSERVER_TILKOBLING)('fristgrunnlaget for fullmakten i SQL Server', () => {
  let o: Oppsett;
  let avtalt: string;
  let godkjent: string;

  const les = (k: Kontekst, sakId: string) =>
    transaksjon(o.datalag.kjoeretid.pool, k, (f) => lesFristgrunnlaget(f, sakId, KJERNE));
  /** Datoen, satsen og sakene i forlengelsene for Overtakelsen. */
  const overtakelsen = async (k: Kontekst, sakId: string) => {
    const g = await les(k, sakId);
    expect(g.ikkeForstaatt).toEqual([]);
    const f = g.frister.get(1)!;
    return { dato: f.dato, sats: f.sats, saker: f.tattMed.map((x) => [x.sakId, x.grunnlag]) };
  };
  const bh = (): Kontekst => ({
    aktor: o.bh.id,
    prosjekt: o.prosjekt.id,
    side: 'BH',
    team: catendaId(o.prosjekt.bhTeam)!,
  });
  const sak = async (steg: Handling[], i: Oppsett = o) => {
    const forloep: Forloep = { id: 'forlengelser', rader: [], start: null, steg, kontroller: [] };
    const bane = await basebane(i);
    await kjoer(forloep, bane);
    return bane.sakId;
  };

  beforeAll(async () => {
    o = await lagOppsett();
    await iTransaksjon(o.datalag.base.pool, null, async (r) => {
      await settInn(r, 'dagmulktsats', {
        prosjekt_id: o.prosjekt.id,
        fristtype: 'overtakelsesfrist',
        beloep_per_dag: 1000,
      });
      // `FRISTTABELLEN` i `kjerne/tester/kjoerer.ts` har fristen 1, som sakene viser til.
      await settInn(r, 'kontraktsfrist', {
        prosjekt_id: o.prosjekt.id,
        frist_id: 1,
        nummer: '2',
        navn: 'Overtakelse',
        dato: '2026-12-16',
        dagmulktbelagt: true,
        fristtype: 'overtakelsesfrist',
      });
    });
    avtalt = await sak(fristsaken(3, true));
    godkjent = await sak(fristsaken(4, false));
  });
  let server: KjorendeServer;
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });
  const fristtabellen = async (bruker: Testbruker, prosjektId = o.prosjekt.id) => {
    server ??= await startServer(o);
    const svar = await kall(server.url, `/api/projects/${prosjektId}/kontraktsfrister`, {
      bruker,
      prosjektId,
    });
    expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
    return svar.kropp as {
      frister: Record<string, unknown>[];
      saker_ikke_forstaatt: { sak_id: string }[];
    };
  };
  // Testskriveren i `bane.ts` tildeler ingen kode; det gjør inngangen for brevet (LV-U46).
  const KODE = null;

  it('GFK-U19, GFK-U26: datoen er fristen etter forlengelsene i de andre sakene, ikke i saken selv', async () => {
    expect(await overtakelsen(bh(), godkjent)).toEqual({
      dato: '2026-12-19',
      sats: 1000,
      saker: [[avtalt, 'avtalt']],
    });
    expect(await overtakelsen(bh(), avtalt)).toEqual({
      dato: '2026-12-20',
      sats: 1000,
      saker: [[godkjent, 'godkjent']],
    });
  });

  it('i en ny sak telles begge forlengelsene', async () => {
    const ny = (await basebane(o)).sakId;
    expect((await overtakelsen(bh(), ny)).dato).toBe('2026-12-23');
  });

  it('uten siden og et av prosjektets team i konteksten er fristtabellen tom, så fristdagene kan ikke verdsettes', async () => {
    const tomt = { frister: new Map(), ikkeForstaatt: [] };
    expect(await les({ aktor: o.bh.id, prosjekt: o.prosjekt.id }, avtalt)).toEqual(tomt);
    expect(await les({ ...bh(), prosjekt: o.annetProsjekt.id }, avtalt)).toEqual(tomt);
  });

  it('EO-U77 punkt 1 og 2: uten en endringsordre flytter verken avtalte eller godkjente dager datoen i fristtabellen, og de nevnes', async () => {
    for (const bruker of [o.te, o.bh, o.leser]) {
      const { frister, saker_ikke_forstaatt } = await fristtabellen(bruker);
      expect(saker_ikke_forstaatt).toEqual([]);
      expect(frister).toEqual([
        {
          frist_id: 1,
          nummer: '2',
          navn: 'Overtakelse',
          dato: '2026-12-16',
          dagmulktbelagt: true,
          dato_etter_forlengelsene: '2026-12-16',
          saker_uten_ny_frist: [],
          forlengelser: [],
          ikke_tatt_med: [expect.anything(), expect.anything()],
        },
      ]);
      expect(frister[0]!.ikke_tatt_med).toEqual(
        expect.arrayContaining([
          { sak_id: avtalt, sakskode: KODE, dager: 3, grunnlag: 'avtalt' },
          { sak_id: godkjent, sakskode: KODE, dager: 4, grunnlag: 'godkjent' },
        ])
      );
    }
  });

  it('GFK-U27, EO-U77 punkt 2: dager byggherren har godkjent subsidiært til avslaget av forholdet, flytter ikke datoen og nevnes som ikke tatt med', async () => {
    const subsidiaert = await sak(fristsaken(2, false, 'avslaatt'));
    const ny = (await basebane(o)).sakId;
    const g = await les(bh(), ny);
    expect(g.ikkeForstaatt).toEqual([]);
    expect(g.frister.get(1)).toMatchObject({
      dato: '2026-12-23',
      ikkeTattMed: [
        { sakId: subsidiaert, fristId: 1, dager: 2, grunnlag: 'subsidiaert_til_forholdet' },
      ],
    });
    const { frister } = await fristtabellen(o.te);
    expect(frister[0]).toMatchObject({
      dato_etter_forlengelsene: '2026-12-16',
      forlengelser: [],
    });
    expect(frister[0]!.ikke_tatt_med).toContainEqual({
      sak_id: subsidiaert,
      sakskode: KODE,
      dager: 2,
      grunnlag: 'subsidiaert_til_forholdet',
    });
  });

  it('prosjektgrensen: dagene i en sak i et annet prosjekt er ikke med i fristtabellen', async () => {
    const annet = { ...o, prosjekt: o.annetProsjekt };
    await iTransaksjon(o.datalag.base.pool, null, (r) =>
      settInn(r, 'kontraktsfrist', {
        prosjekt_id: o.annetProsjekt.id,
        frist_id: 1,
        navn: 'Overtakelse',
        dato: '2026-12-16',
        fristtype: 'overtakelsesfrist',
        dagmulktbelagt: false,
      })
    );
    const utenfor = await sak(fristsaken(5, true), annet);
    // Kontrollsak: i sitt eget prosjekt er dagene med.
    const egen = await fristtabellen(o.utenfor, o.annetProsjekt.id);
    expect(egen.frister[0]).toMatchObject({
      ikke_tatt_med: [{ sak_id: utenfor, sakskode: null, dager: 5, grunnlag: 'avtalt' }],
    });
    for (const bruker of [o.te, o.bh, o.leser]) {
      const { frister, saker_ikke_forstaatt } = await fristtabellen(bruker);
      expect(JSON.stringify({ frister, saker_ikke_forstaatt })).not.toContain(utenfor);
    }
  });

  // EO-U77 og EO-U73 ledd 2. Kjeden prøves i `kjerne/tester/fristdatoen.test.ts`.
  it('CF-30: fristen bygger på de 10 dagene i endringsordren, og fullmakten i andre saker på de 14 som er godkjent', async () => {
    await iTransaksjon(o.datalag.base.pool, null, (r) =>
      settInn(r, 'kontraktsfrist', {
        prosjekt_id: o.prosjekt.id,
        frist_id: 2,
        navn: 'Mekanisk ferdigstillelse',
        dato: '2026-09-01',
        fristtype: 'delfrist',
        dagmulktbelagt: false,
      })
    );
    const eo: Bane = {
      ...(await basebane(o)),
      sakId: await nySak(o, 'endringsordre'),
      sakskode: { kode: 'eo', loepenummer: 1 },
      journal: () => journalen(o, eo.sakId),
    };
    const koe = await basebane(o);
    const forloep: Forloep = {
      id: 'CF-30',
      rader: [],
      start: null,
      saker: [{ kode: 'EO-1', tittel: 'Endringsordren' }],
      steg: BESTRIDELSEN,
      kontroller: [],
    };
    await kjoer(forloep, koe, { saker: [eo] });
    const dato = async (sakId: string) => (await les(bh(), sakId)).frister.get(2)!.dato;
    expect(await dato(avtalt), 'i en annen sak').toBe('2026-09-15');
    expect(await dato(koe.sakId), 'i saken som bestrider de 10 dagene').toBe('2026-09-01');
    const { frister } = await fristtabellen(o.te);
    expect(frister[1]).toMatchObject({
      dato_etter_forlengelsene: '2026-09-11',
      forlengelser: [{ sak_id: eo.sakId, dager: 10 }],
      ikke_tatt_med: [{ sak_id: koe.sakId, dager: 14, grunnlag: 'avtalt' }],
    });
  });

  // Til slutt, fordi saken gjør datoen ukjent for testene over.
  it('MM-U2: en sak kjernen ikke har skrevet, gjør datoen ukjent og nevnes', async () => {
    const ukjent = await opprettKjernesak(o, o.prosjekt, null);
    const g = await les(bh(), avtalt);
    expect(g.ikkeForstaatt).toEqual([ukjent]);
    expect(g.frister.get(1)!.dato).toBeNull();
    const { frister, saker_ikke_forstaatt } = await fristtabellen(o.te);
    expect(saker_ikke_forstaatt).toEqual([{ sak_id: ukjent, sakskode: null }]);
    expect(frister[0]).toMatchObject({ dato: '2026-12-16', dato_etter_forlengelsene: null });
  });
});
