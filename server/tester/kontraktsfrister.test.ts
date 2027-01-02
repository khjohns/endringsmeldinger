/**
 * Fristtabellen og satsen for dagmulkten (#721). Forventningene har kilde i:
 * - GFK-U16: satsen er promillen av kontraktssummen, men ikke mindre enn minstebeløpet,
 *   eller et avtalt fast beløp per dag; mangler opplysningene, gjelder GFK-U3;
 * - GFK-U18: hver frist har sin sats, og en delfrist regnes av verdien av delen
 *   (§ 40.3 b); en frist som ikke er dagmulktbelagt, har ingen dagmulkt (GFK-U20);
 * - U-12 og D-8 i BF-54 (#3248): satsen registreres én gang for hver type frist;
 * - GFK-U23: begge parter leser fristtabellen, og leserollen leser det saken viser
 *   (DL-U15); prosjektgrensen i CLAUDE.md;
 * - GFK-U25: inngangen gir fristtabellen til begge parter og leserollen, så kravskjemaet
 *   kan velge frist (BF-20 G-3). Feltene i svaret er arbeidsvalget 14.11 i #1745, med
 *   datoen for U-4 og U-5 i BF-20;
 * - KA-U77, GR-U38 og GR-U39: datoen i kravskjemaet regnes med dagene partene er enige om i
 *   andre saker, og det som ikke er tatt med, nevnes med grunnen; MM-U2: en sak kjernen ikke
 *   forstår, gjør datoen ukjent. Grupperingen prøves i `kjerne/tester/fristtabell.test.ts`, og
 *   lesingen av ekte saker mot SQL Server i `sprakprove/kjernelagring/forlengelser.test.ts`.
 * Avrundingen til nærmeste øre er det tekniske valget i PR-en, ikke et vedtak.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { catendaId } from '../autorisasjon.ts';
import { transaksjon, type Kontekst } from '../datalag.ts';
import { betegnelsen as betegnelse } from '../../kjerne/spor/frist/format.ts';
import {
  fristtabell,
  lesKontraktsfrister,
  regnSats,
  STANDARDSATSER,
  type Fristtabell,
} from '../kontraktsfrister.ts';
import { iTransaksjon, settInn } from './sqlserver_migrert.ts';
import {
  kall,
  lagOppsett,
  opprettKjernesak,
  rydd,
  startServer,
  type KjorendeServer,
  type Oppsett,
  type Testbruker,
} from './testbase.ts';
import { SQLSERVER_TILKOBLING } from './sqlserver.ts';

describe('regnSats', () => {
  const a = (promille: number, minstebeloep: number) => ({ promille, minstebeloep });

  // #3248 resultat 1 og 2, og D-8 i BF-54.
  it.each([
    ['overtakelsesfrist', 186_500_000, 186_500],
    ['overtakelsesfrist', 2_000_000, 3000],
    ['delfrist', 42_000_000, 42_000],
    ['delfrist', 1_000_000, 1500],
  ] as const)(
    'GFK-U29 punkt 4: standardsatsen for en %s er med grunnlaget %i kr %i kr per dag',
    (type, grunnlag, dagmulkten) => {
      expect(regnSats(STANDARDSATSER[type], grunnlag)).toBe(dagmulkten);
    }
  );

  it('GFK-U16: satsen er minstebeløpet når promillen av kontraktssummen er lavere eller lik', () => {
    expect(regnSats(a(1, 3000), 2_000_000)).toBe(3000);
    expect(regnSats(a(1, 3000), 3_000_000)).toBe(3000);
  });

  it('GFK-U3: en promille kan ikke regnes uten kontraktssummen eller verdien av delen', () => {
    expect(regnSats(a(1, 3000), null)).toBeNull();
  });

  it('GFK-U29 punkt 4: et avtalt fast beløp per dag gjelder i stedet for promillen', () => {
    expect(regnSats({ beloepPerDag: 7500 }, 120_000_000)).toBe(7500);
    expect(regnSats({ beloepPerDag: 7500 }, null)).toBe(7500);
  });

  it('GFK-U20: en frist som ikke er dagmulktbelagt, har ingen sats, også når typen har en', () => {
    const fristen = (dagmulktbelagt: boolean) => ({
      frist_id: 1,
      nummer: null,
      navn: 'Tett bygg',
      dato: '2026-12-15',
      fristtype: 'delfrist' as const,
      dagmulktbelagt,
      delens_verdi: null,
    });
    const sats = {
      fristtype: 'delfrist' as const,
      promille: null,
      minstebeloep: null,
      beloep_per_dag: 5000,
    };
    const satsen = (dagmulktbelagt: boolean) =>
      fristtabell([[], [sats], [fristen(dagmulktbelagt)]]).frister[0]!.sats;
    expect(satsen(true)).toBe(5000);
    expect(satsen(false)).toBeNull();
  });

  it('satsen avrundes til nærmeste øre, halve øre opp, uten flyttallsfeil', () => {
    // 0,5 ‰ av 12 345 678,91 kr er 6 172,839455 kr.
    expect(regnSats(a(0.5, 0), 12_345_678.91)).toBe(6172.84);
    // 1,5 ‰ av 0,01 kr er 0,000015 kr; 1 ‰ av 5 kr er nøyaktig et halvt øre.
    expect(regnSats(a(1.5, 0), 0.01)).toBe(0);
    expect(regnSats(a(1, 0), 5)).toBe(0.01);
    // Det største beløpet tabellen tar, 9 999 999 999 999,99 kr, gir 9 999 999 999,99999 kr.
    expect(regnSats(a(1, 0), 9_999_999_999_999.99)).toBe(10_000_000_000);
  });
});

describe('betegnelse', () => {
  it('KA-U79: brevet viser fristen med kontraktens nummer og navnet, ikke ID-en', () => {
    expect(betegnelse({ nummer: 'E.1.2', navn: 'Tett bygg' })).toBe('E.1.2 Tett bygg');
    expect(betegnelse({ nummer: null, navn: 'Tett bygg' })).toBe('Tett bygg');
  });
});

describe.skipIf(!SQLSERVER_TILKOBLING)('fristtabellen i SQL Server', () => {
  let o: Oppsett;

  const les = (k: Kontekst): Promise<Fristtabell> =>
    transaksjon(o.datalag.kjoeretid.pool, k, lesKontraktsfrister);
  const bh = (): Kontekst => ({
    aktor: o.bh.id,
    prosjekt: o.prosjekt.id,
    side: 'BH',
    team: catendaId(o.prosjekt.bhTeam)!,
  });
  const te = (): Kontekst => ({
    aktor: o.te.id,
    prosjekt: o.prosjekt.id,
    side: 'TE',
    team: catendaId(o.prosjekt.teTeam)!,
  });

  beforeAll(async () => {
    o = await lagOppsett();
    await iTransaksjon(o.datalag.base.pool, null, async (r) => {
      await settInn(r, 'kontraktssum', { prosjekt_id: o.prosjekt.id, kontraktssum: 120_000_000 });
      await settInn(r, 'kontraktsfrist', {
        prosjekt_id: o.prosjekt.id,
        frist_id: 1,
        nummer: 'E.1',
        navn: 'Sluttfrist',
        dato: '2027-06-30',
        fristtype: 'overtakelsesfrist',
        dagmulktbelagt: true,
      });
      await settInn(r, 'dagmulktsats', {
        prosjekt_id: o.prosjekt.id,
        fristtype: 'overtakelsesfrist',
        promille: 1,
        minstebeloep: 3000,
      });
      await settInn(r, 'kontraktsfrist', {
        prosjekt_id: o.prosjekt.id,
        frist_id: 2,
        navn: 'Tett bygg',
        dato: '2026-12-15',
        fristtype: 'delfrist',
        dagmulktbelagt: false,
      });
      await settInn(r, 'kontraktsfrist', {
        prosjekt_id: o.prosjekt.id,
        frist_id: 3,
        navn: 'Delfrist A',
        dato: '2027-09-01',
        fristtype: 'delfrist',
        dagmulktbelagt: true,
        delens_verdi: 400_000,
      });
      await settInn(r, 'kontraktsfrist', {
        prosjekt_id: o.annetProsjekt.id,
        frist_id: 1,
        navn: 'Sluttfrist i det andre prosjektet',
        dato: '2028-01-31',
        fristtype: 'overtakelsesfrist',
        dagmulktbelagt: true,
      });
    });
  }, 240_000);
  afterAll(async () => {
    if (o) await rydd(o);
  }, 60_000);

  const tabellen: Fristtabell = {
    kontraktssum: 120_000_000,
    satser: { overtakelsesfrist: { promille: 1, minstebeloep: 3000 }, delfrist: null },
    frister: [
      {
        fristId: 1,
        nummer: 'E.1',
        navn: 'Sluttfrist',
        dato: '2027-06-30',
        dagmulktbelagt: true,
        fristtype: 'overtakelsesfrist',
        delensVerdi: null,
        sats: 120_000,
      },
      {
        fristId: 2,
        nummer: null,
        navn: 'Tett bygg',
        dato: '2026-12-15',
        fristtype: 'delfrist',
        dagmulktbelagt: false,
        delensVerdi: null,
        sats: null,
      },
      // Dagmulktbelagt, men satsen er ikke registrert (GFK-U3).
      {
        fristId: 3,
        nummer: null,
        navn: 'Delfrist A',
        dato: '2027-09-01',
        fristtype: 'delfrist',
        dagmulktbelagt: true,
        delensVerdi: 400_000,
        sats: null,
      },
    ],
  };

  it('GFK-U23: byggherren og totalentreprenøren leser den samme fristtabellen med satsen', async () => {
    expect(await les(bh())).toEqual(tabellen);
    expect(await les(te())).toEqual(tabellen);
  });

  it('DL-U15: leserollen leser fristtabellen, som saken', async () => {
    expect(await les({ aktor: o.leser.id, prosjekt: o.prosjekt.id })).toEqual(tabellen);
  });

  const tom: Fristtabell = {
    kontraktssum: null,
    satser: { overtakelsesfrist: null, delfrist: null },
    frister: [],
  };

  it('et medlem uten kontraktsteam, et team som ikke er prosjektets, og et medlem av et annet prosjekt leser ingenting', async () => {
    expect(await les({ aktor: o.utenTeam.id, prosjekt: o.prosjekt.id })).toEqual(tom);
    // Om aktøren er i teamet, avgjør serveren mot Catenda; basen krever et av prosjektets team.
    expect(await les({ ...te(), team: catendaId(randomUUID())! })).toEqual(tom);
    expect(await les({ aktor: o.utenfor.id, prosjekt: o.prosjekt.id })).toEqual(tom);
    expect(await les({ ...bh(), aktor: randomUUID() })).toEqual(tom);
  });

  it('fristene leses bare i en transaksjon med konteksten satt', async () => {
    await expect(
      o.datalag.kjoeretid.pool.request().execute('koe_api.kontraktsfrister')
    ).rejects.toThrow(/transaksjon med konteksten/);
  });

  it('kjøretiden kan ikke lese eller endre tabellene direkte', async () => {
    for (const sql of [
      'SELECT * FROM koe.kontraktsfrist',
      'SELECT * FROM koe.kontraktssum',
      'SELECT * FROM koe.dagmulktsats',
      'UPDATE koe.dagmulktsats SET promille = 1',
      "UPDATE koe.kontraktsfrist SET navn = N'x'",
    ])
      await expect(o.datalag.kjoeretid.pool.request().query(sql)).rejects.toThrow(
        /permission was denied/
      );
  });

  describe('inngangen for fristtabellen', () => {
    let server: KjorendeServer;
    beforeAll(async () => {
      server = await startServer(o);
    });
    afterAll(async () => {
      await server?.stopp();
    });
    const svaret = (bruker: Testbruker) =>
      kall(server.url, `/api/projects/${o.prosjekt.id}/kontraktsfrister`, {
        bruker,
        prosjektId: o.prosjekt.id,
      });

    // Prosjektet har ingen saker, så ingen frist er forlenget (KA-U77).
    const utenForlengelser = (dato: string) => ({
      dato_etter_forlengelsene: dato,
      saker_uten_ny_frist: [],
      forlengelser: [],
      ikke_tatt_med: [],
    });

    it('GFK-U25: begge parter og leserollen får fristene, med feltene i arbeidsvalget 14.11 i #1745: ID, nummer, navn, dato og dagmulkt', async () => {
      for (const bruker of [o.bh, o.te, o.leser]) {
        const svar = await svaret(bruker);
        expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
        expect(svar.kropp).toEqual({
          success: true,
          frister: [
            {
              frist_id: 1,
              nummer: 'E.1',
              navn: 'Sluttfrist',
              dato: '2027-06-30',
              dagmulktbelagt: true,
              ...utenForlengelser('2027-06-30'),
            },
            {
              frist_id: 2,
              nummer: null,
              navn: 'Tett bygg',
              dato: '2026-12-15',
              dagmulktbelagt: false,
              ...utenForlengelser('2026-12-15'),
            },
            {
              frist_id: 3,
              nummer: null,
              navn: 'Delfrist A',
              dato: '2027-09-01',
              dagmulktbelagt: true,
              ...utenForlengelser('2027-09-01'),
            },
          ],
          saker_ikke_forstaatt: [],
        });
      }
    });

    it('DL-U15: et medlem uten kontraktsteam og uten leserolle får ingen fristtabell', async () => {
      const svar = await svaret(o.utenTeam);
      expect(svar.status).toBe(403);
      expect(svar.kropp.error).toBe('CONTRACT_ROLE_REQUIRED');
    });

    // Til slutt, fordi saken gjør datoen ukjent for testene over.
    it('MM-U2: en sak kjernen ikke har skrevet, gjør datoen ukjent og nevnes', async () => {
      const ukjent = await opprettKjernesak(o, o.prosjekt, null);
      const svar = await svaret(o.te);
      expect(svar.status, JSON.stringify(svar.kropp)).toBe(200);
      expect(svar.kropp.saker_ikke_forstaatt).toEqual([{ sak_id: ukjent, sakskode: null }]);
      const frister = svar.kropp.frister as Record<string, unknown>[];
      expect(frister).toHaveLength(tabellen.frister.length);
      expect(frister.every((f) => f.dato_etter_forlengelsene === null)).toBe(true);
    });
  });
});
