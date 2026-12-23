/**
 * Jobbkjøreren og topicen i Catenda mot testbasen i SQL Server (L-1a, #741).
 * Forventningene har kilde i KT-U3, KT-U4, invariant 6 og 7 i hovedplanen (2.3),
 * arbeidsvalgene 18.10 i #741 og svaret «Driften» 18.10 i #371. Akseptkriteriene
 * står i #741 (kommentaren 18.10), med nummeret i testnavnet.
 */

import type { Loggmottaker } from '../logg.ts';
import { randomBytes, randomUUID } from 'node:crypto';
import { createServer, type Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import { opprettelse } from '../../kjerne/kommandoer/opprettelse.ts';
import {
  CatendaAvvisning,
  CatendaOAuth,
  CatendaUtilgjengelig,
  Integrasjonsnokkel,
  merkEndring,
  topicoppretter,
  UsikkertCatendautfall,
  type NyTopic,
} from '../catenda.ts';
import { transaksjon } from '../datalag.ts';
import {
  kjoerEnJobb,
  LEASETID_S,
  PAUSE_FOER_NY_REGISTRERING_MS,
  startJobbkjoerer,
} from '../jobber.ts';
import { lesSakensMaal } from '../lager.ts';
import { kontraktsteamSomJson } from '../kommandoer.ts';
import { medRundt } from './rundt.ts';
import { opprettKjoeretid, sql, SQLSERVER_TILKOBLING } from './sqlserver.ts';
import { avvisning } from './sqlserver_migrert.ts';
import {
  kall,
  kontraktsteamI,
  lagOppsett,
  opprettKjernesak,
  rydd,
  somJobbkjoerer,
  startServer,
  type KjorendeServer,
  type Oppsett,
} from './testbase.ts';

const LEASE_UGYLDIG = 54001;
const IKKE_PARKERT = 54002;
const UNIK = 2627;
const BLOKKERT = 33504;
const INGEN_RETT = 229;
const KAN_IKKE_BLI = 15517;
const TOPICNUMMER = 726;

interface Jobb {
  jobb_id: string;
  sak_id: string;
  tilstand: string;
  catenda_project_id: string;
  catenda_board_id: string;
  tittel: string;
  antall_forsoek: number;
  neste_sekunder: number;
}

interface Forsoek {
  forsoek_id: string;
  utfall: string;
  melding: string | null;
  startet: Date | null;
  avsluttet: Date;
}

describe.skipIf(!SQLSERVER_TILKOBLING)('jobbkjøreren og topicen i Catenda (#741)', () => {
  let o: Oppsett;
  let server: KjorendeServer;
  let board: string;
  let kall_: { boardId: string; topic: NyTopic }[];
  let svar: () => Promise<string>;
  const logg: Loggmottaker = { info() {}, warn() {}, error() {} };
  const ingenLevering = async (): Promise<never> => {
    throw new Error('Ingen levering i testene av topicen');
  };
  const utenDokumenter = {
    finnMappe: ingenLevering,
    opprettMappe: ingenLevering,
    finnDokument: ingenLevering,
    lastOppDokument: ingenLevering,
    dokumentreferanser: ingenLevering,
    opprettDokumentreferanse: ingenLevering,
  };

  const somKjoerer = <T>(setning: string, parametre: Record<string, unknown> = {}) =>
    somJobbkjoerer<T>(o, setning, parametre);
  const jobben = async (sakId: string) =>
    (
      await somKjoerer<Jobb>(
        `SELECT LOWER(CONVERT(nvarchar(36), jobb_id)) AS jobb_id, sak_id, tilstand,
                LOWER(CONVERT(nvarchar(36), catenda_project_id)) AS catenda_project_id,
                LOWER(CONVERT(nvarchar(36), catenda_board_id)) AS catenda_board_id, tittel,
                antall_forsoek, DATEDIFF(second, SYSUTCDATETIME(), neste_forsoek) AS neste_sekunder
           FROM koe.jobb WHERE sak_id = @sak`,
        { sak: sakId }
      )
    ).recordset;
  const forsoekene = async (sakId: string) =>
    (
      await somKjoerer<Forsoek>(
        `SELECT f.forsoek_id, f.utfall, f.melding, f.startet, f.avsluttet
           FROM koe.jobbforsoek f JOIN koe.jobb j ON j.jobb_id = f.jobb_id
          WHERE j.sak_id = @sak ORDER BY f.avsluttet, f.utfall`,
        { sak: sakId }
      )
    ).recordset;
  const topicen = (sakId: string) =>
    lesSakensMaal(
      o.datalag.kjoeretid.pool,
      { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const },
      sakId
    );
  const kjoer = (mottaker = logg, datalag = o.datalag.kjoeretid.pool) =>
    kjoerEnJobb({
      datalag,
      catenda: {
        finnTopic: async () => null,
        async opprettTopic(boardId, topic) {
          kall_.push({ boardId, topic });
          try {
            const id = await svar();
            merkEndring();
            return { guid: id, nummer: TOPICNUMMER };
          } catch (feil) {
            // Som `forespoersel`: en endring Catenda avviser, setter ikke flagget (#921).
            if (!(feil instanceof CatendaAvvisning)) merkEndring();
            throw feil;
          }
        },
      },
      dokumenter: utenDokumenter,
      saksadresse: (p, s) => `https://app.example.no/${p}/${s}/kjerne`,
      logg: mottaker,
    });
  const hent = (leasetid = LEASETID_S) =>
    o.datalag.kjoeretid.pool
      .request()
      .input('leasetid_sekunder', sql.Int, leasetid)
      .execute<{ lease: string; sak_id: string }>('koe_api.hent_jobb');
  const kvitter = (lease: string, topic: string) =>
    o.datalag.kjoeretid.pool
      .request()
      .input('lease', sql.UniqueIdentifier, lease)
      .input('topic_id', sql.NVarChar(100), topic)
      .input('topic_nummer', sql.Int, null)
      .execute('koe_api.kvitter_topic');
  const sakerMedTittel = async (tittel: string) =>
    (
      await transaksjon(
        o.datalag.kjoeretid.pool,
        { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const },
        (foresp) =>
          foresp()
            .input('t', tittel)
            .query<{ n: number }>(
              `SELECT COUNT(*) AS n FROM koe.hendelse
              WHERE event_type = N'sak_opprettet' AND JSON_VALUE(data, '$.sakstittel') = @t`
            )
      )
    ).recordset[0].n;
  const settBoard = (verdi: string | null) =>
    o.datalag.base.pool
      .request()
      .input('p', o.prosjekt.id)
      .input('b', sql.UniqueIdentifier, verdi)
      .query(
        'UPDATE koe.catenda_project_configs SET topic_board_id = @b WHERE internal_project_id = @p'
      );

  beforeAll(async () => {
    o = await lagOppsett();
    server = await startServer(o);
    const rad = await o.datalag.base.pool
      .request()
      .input('p', o.prosjekt.id)
      .query<{ b: string }>(
        `SELECT LOWER(CONVERT(nvarchar(36), topic_board_id)) AS b
           FROM koe.catenda_project_configs WHERE internal_project_id = @p`
      );
    board = rad.recordset[0].b;
  });
  afterAll(async () => {
    await server?.stopp();
    if (o) await rydd(o);
  });
  beforeEach(async () => {
    kall_ = [];
    svar = async () => `topic-${crypto.randomUUID()}`;
    await settBoard(board);
    // Køen er felles for basen; jobbene fra en tidligere test står ikke i veien.
    await somKjoerer(
      `UPDATE koe.jobb SET tilstand = N'parkert', lease = NULL, lease_startet = NULL, lease_utloeper = NULL
        WHERE tilstand = N'venter'`
    );
  });

  it('1: uten topic-board avvises opprettelsen med 409 før saken lagres (KT-U4)', async () => {
    await settBoard(null);
    const foer = (await somKjoerer<{ n: number }>('SELECT COUNT(*) AS n FROM koe.jobb'))
      .recordset[0];
    const svar = await kall(server.url, '/api/kjerne/saker', {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        kommando_id: randomUUID(),
        kommando: { type: 'opprett_sak', sakstittel: 'Uten board' },
      },
    });
    expect(svar.status).toBe(409);
    expect(svar.kropp.error).toBe('INGEN_TOPIC_BOARD');
    const etter = (await somKjoerer<{ n: number }>('SELECT COUNT(*) AS n FROM koe.jobb'))
      .recordset[0];
    expect(etter.n).toBe(foer.n);
    expect(await sakerMedTittel('Uten board')).toBe(0);
  });

  it('1: med board svarer opprettelsen 201 og legger inn jobben', async () => {
    const svar = await kall(server.url, '/api/kjerne/saker', {
      bruker: o.te,
      prosjektId: o.prosjekt.id,
      kropp: {
        kommando_id: randomUUID(),
        kommando: { type: 'opprett_sak', sakstittel: 'Med board' },
      },
    });
    expect(svar.status).toBe(201);
    expect(await jobben(svar.kropp.sak_id as string)).toHaveLength(1);
  });

  it('korrelasjons-ID-en følger HTTP-kommandoen til jobben etter commit (#1805)', async () => {
    const klientensId = randomUUID();
    const svar = await fetch(`${server.url}/api/kjerne/saker`, {
      method: 'POST',
      headers: {
        Cookie: `__Host-koe_session=${o.te.token}`,
        'X-CSRF-Token': o.te.csrf,
        'X-Project-ID': o.prosjekt.id,
        'X-Correlation-ID': klientensId,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        kommando_id: randomUUID(),
        kommando: { type: 'opprett_sak', sakstittel: 'Skal ikke stå i loggen' },
      }),
    });
    expect(svar.status).toBe(201);
    const korrelasjon = svar.headers.get('X-Correlation-ID');
    expect(korrelasjon).toMatch(/^[a-f0-9-]{36}$/);
    expect(korrelasjon).not.toBe(klientensId);
    const { sak_id: sakId } = (await svar.json()) as { sak_id: string };
    const neste = await fetch(`${server.url}/ukjent`);
    expect(neste.status).toBe(404);
    expect(neste.headers.get('X-Correlation-ID')).toMatch(/^[a-f0-9-]{36}$/);
    expect(neste.headers.get('X-Correlation-ID')).not.toBe(korrelasjon);
    await neste.text();

    const info = vi.fn<(linje: string) => void>();
    expect(await kjoer({ ...logg, info })).toBe(true);
    const [jobb] = await jobben(sakId);
    expect(info).toHaveBeenCalledOnce();
    const linje = info.mock.calls[0][0];
    expect(JSON.parse(linje)).toMatchObject({
      sted: 'Jobben laget topicen for saken',
      korrelasjons_id: korrelasjon,
      aktor_id: o.te.id,
      prosjekt_id: o.prosjekt.id,
      jobb_id: jobb.jobb_id,
    });
    expect(linje).not.toContain('Skal ikke stå i loggen');
  });

  it('2: jobben fryser boardet, Catenda-prosjektet og sakstittelen i samme transaksjon (KT-U3, invariant 6)', async () => {
    const sakId = await opprettKjernesak(o);
    expect(await jobben(sakId)).toEqual([
      expect.objectContaining({
        sak_id: sakId,
        tilstand: 'venter',
        catenda_project_id: o.prosjekt.catendaProsjekt,
        catenda_board_id: board,
        tittel: 'Skiva',
        antall_forsoek: 0,
      }),
    ]);
  });

  it('en ny jobb er klar fra tidsstempelet for opprettelsen, kuttet som i hent_jobb', async () => {
    const vurdert = opprettelse({ type: 'opprett_sak', sakstittel: 'Klar straks' }, 'TE');
    if (!vurdert.godtatt) throw new Error(vurdert.avvisning.melding);
    const kontekst = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const };
    const { sak_id, tidsstempel } = await transaksjon(
      o.datalag.kjoeretid.pool,
      kontekst,
      async (foresp) =>
        (
          await foresp()
            .input('format', sql.Int, vurdert.format)
            .input('projeksjonsversjon', sql.Int, 1)
            .input('regelversjon', sql.Int, 1)
            .input('data', sql.NVarChar(sql.MAX), JSON.stringify(vurdert.data))
            .input('kommando_id', sql.NVarChar(4000), randomUUID())
            .input('kommando_sha256', sql.NVarChar(4000), '0'.repeat(64))
            .input('catenda_board_id', sql.NVarChar(100), null)
            .input('catenda_topic_id', sql.NVarChar(100), null)
            .input('catenda_topic_nummer', sql.Int, null)
            .input(
              'kontraktsteam',
              sql.NVarChar(sql.MAX),
              kontraktsteamSomJson(kontraktsteamI(o.prosjekt))
            )
            .output('sak_id', sql.NVarChar(36))
            .output('event_id', sql.NVarChar(36))
            .output('tidsstempel', sql.DateTime2(3))
            .execute('koe_api.opprett_sak')
        ).output as { sak_id: string; tidsstempel: Date }
    );
    const [jobb] = (
      await somKjoerer<{ neste_forsoek: Date }>(
        'SELECT neste_forsoek FROM koe.jobb WHERE sak_id = @sak',
        { sak: sak_id }
      )
    ).recordset;
    expect(jobb.neste_forsoek.getTime()).toBe(tidsstempel.getTime());
  });

  it('2: rulles saken tilbake, finnes heller ingen jobb', async () => {
    const vurdert = opprettelse({ type: 'opprett_sak', sakstittel: 'Rulles tilbake' }, 'TE');
    if (!vurdert.godtatt) throw new Error(vurdert.avvisning.melding);
    const kontekst = { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' as const };
    let sakId = '';
    await transaksjon(o.datalag.kjoeretid.pool, kontekst, async (foresp) => {
      const s = await foresp()
        .input('format', sql.Int, vurdert.format)
        .input('projeksjonsversjon', sql.Int, 1)
        .input('regelversjon', sql.Int, 1)
        .input('data', sql.NVarChar(sql.MAX), JSON.stringify(vurdert.data))
        .input('kommando_id', sql.NVarChar(4000), randomUUID())
        .input('kommando_sha256', sql.NVarChar(4000), '0'.repeat(64))
        .input('catenda_board_id', sql.NVarChar(100), null)
        .input('catenda_topic_id', sql.NVarChar(100), null)
        .input('catenda_topic_nummer', sql.Int, null)
        .input(
          'kontraktsteam',
          sql.NVarChar(sql.MAX),
          kontraktsteamSomJson(kontraktsteamI(o.prosjekt))
        )
        .output('sak_id', sql.NVarChar(36))
        .output('event_id', sql.NVarChar(36))
        .output('tidsstempel', sql.DateTime2(3))
        .execute('koe_api.opprett_sak');
      sakId = s.output.sak_id as string;
      throw new Error('avbrutt');
    }).catch(() => {});
    expect(sakId).not.toBe('');
    expect(await jobben(sakId)).toEqual([]);
  });

  it('3: kjøreren lager topicen og kvitteringen gir saken topicen (punkt 15 og 16)', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => 'topic-skiva';
    expect(await topicen(sakId)).toMatchObject({ topic_id: null, board_id: null });
    expect(await kjoer()).toBe(true);
    expect(kall_).toEqual([
      {
        boardId: board,
        topic: {
          tittel: 'Skiva',
          beskrivelse: `Saken i Termino: https://app.example.no/${o.prosjekt.id}/${sakId}/kjerne`,
        },
      },
    ]);
    // Nummeret fra svaret lagres med topicen; lenken til saken bruker det (U-15 i BF-44).
    expect(await topicen(sakId)).toMatchObject({
      topic_id: 'topic-skiva',
      board_id: board,
      topic_nummer: TOPICNUMMER,
    });
    expect((await jobben(sakId))[0].tilstand).toBe('utfoert');
    expect(await forsoekene(sakId)).toEqual([
      expect.objectContaining({ utfall: 'utfoert', melding: null }),
    ]);
    expect(await kjoer()).toBe(false);
  });

  it('4: en sikker feil prøves igjen etter 30 s · 2^(n−1), med tak på 1 time', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => {
      throw new CatendaUtilgjengelig('Catenda svarte med feil');
    };
    const ventetid: number[] = [];
    for (const antall of [1, 2, 9]) {
      await somKjoerer(
        `UPDATE koe.jobb SET neste_forsoek = DATETRUNC(millisecond, SYSUTCDATETIME()), antall_forsoek = @a - 1 WHERE sak_id = @sak`,
        { sak: sakId, a: String(antall) }
      );
      expect(await kjoer()).toBe(true);
      const [j] = await jobben(sakId);
      expect(j.tilstand).toBe('venter');
      ventetid.push(j.neste_sekunder);
    }
    expect(ventetid.map((s) => Math.round(s / 5) * 5)).toEqual([30, 60, 3600]);
    expect((await forsoekene(sakId)).map((f) => [f.utfall, f.melding])).toEqual(
      Array(3).fill(['feilet', 'Catenda svarte med feil'])
    );
    expect(await kjoer()).toBe(false);
  });

  it('4 og 8: et usikkert utfall parkeres, og driften starter jobben på nytt', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => {
      throw new UsikkertCatendautfall('Catenda svarte ikke');
    };
    expect(await kjoer()).toBe(true);
    expect((await jobben(sakId))[0].tilstand).toBe('parkert');
    expect(await kjoer()).toBe(false);
    // Forsøkene har ingen løpenummer, og to av dem kan få samme `avsluttet` i millisekunder.
    // Rekkefølgen leses derfor av hvilket steg som skrev hvert forsøk.
    const sett = new Set<string>();
    const rekkefoelge: (string | null)[][] = [];
    const nyeForsoek = async () => {
      const nye = (await forsoekene(sakId)).filter((f) => !sett.has(f.forsoek_id));
      expect(nye).toHaveLength(1);
      sett.add(nye[0].forsoek_id);
      rekkefoelge.push([nye[0].utfall, nye[0].melding]);
    };
    await nyeForsoek();

    const { jobb_id } = (await jobben(sakId))[0];
    await o.datalag.base.pool
      .request()
      .input('jobb_id', sql.UniqueIdentifier, jobb_id)
      .execute('koe_api.start_jobb_paa_nytt');
    await nyeForsoek();
    // Backoffen begynner forfra etter en omstart (#778).
    expect((await jobben(sakId))[0].antall_forsoek).toBe(0);
    expect(
      await avvisning(
        o.datalag.base.pool
          .request()
          .input('jobb_id', sql.UniqueIdentifier, jobb_id)
          .execute('koe_api.start_jobb_paa_nytt')
      )
    ).toBe(IKKE_PARKERT);
    svar = async () => 'topic-paa-nytt';
    expect(await kjoer()).toBe(true);
    expect(await topicen(sakId)).toMatchObject({ topic_id: 'topic-paa-nytt' });
    await nyeForsoek();
    expect(rekkefoelge).toEqual([
      ['usikkert', 'Catenda svarte ikke'],
      ['startet_paa_nytt', 'sid:0x01'],
      ['utfoert', null],
    ]);
  });

  it('8: omstarten lagrer SID-en til innloggingen, ikke innloggingsnavnet (#778)', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => {
      throw new UsikkertCatendautfall('Catenda svarte ikke');
    };
    expect(await kjoer()).toBe(true);
    const { jobb_id } = (await jobben(sakId))[0];
    const drift = await opprettKjoeretid(o.datalag.base, { maks: 1, rolle: 'koe_driftsrolle' });
    try {
      // Rettigheten er testens egen: i miljøet kjører driften prosedyren som eier.
      await o.datalag.base.pool
        .request()
        .batch(`GRANT EXECUTE ON koe_api.start_jobb_paa_nytt TO koe_driftsrolle;`);
      const sporring =
        'SELECT ORIGINAL_LOGIN() AS navn, CONVERT(nvarchar(200), SUSER_SID(), 1) AS sid';
      const svaret = await drift.pool.request().query<{ navn: string; sid: string }>(sporring);
      const innlogging = svaret.recordset[0];
      await drift.pool
        .request()
        .input('jobb_id', sql.UniqueIdentifier, jobb_id)
        .execute('koe_api.start_jobb_paa_nytt');
      const omstart = (await forsoekene(sakId)).find((f) => f.utfall === 'startet_paa_nytt');
      expect(omstart?.melding).toBe(`sid:${innlogging.sid}`);
      expect(omstart?.melding).not.toContain(innlogging.navn);
    } finally {
      await o.datalag.base.pool
        .request()
        .batch(`REVOKE EXECUTE ON koe_api.start_jobb_paa_nytt FROM koe_driftsrolle;`);
      await drift.slett();
    }
  });

  it('4: en varig avvisning fra Catenda parkeres som avvist i stedet for å prøves hver time (#778)', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => {
      throw new CatendaAvvisning(403);
    };
    expect(await kjoer()).toBe(true);
    expect((await jobben(sakId))[0].tilstand).toBe('parkert');
    expect((await forsoekene(sakId)).map((f) => [f.utfall, f.melding])).toEqual([
      ['avvist', 'Catenda avviste forespørselen med status 403'],
    ]);
    expect(await kjoer()).toBe(false);
  });

  it('5: en utløpt lease parkeres som usikker, og kvitteringen med den avvises (invariant 7)', async () => {
    const sakId = await opprettKjernesak(o);
    const [{ lease }] = (await hent()).recordset;
    await somKjoerer(
      `UPDATE koe.jobb SET lease_utloeper = DATEADD(second, -1, SYSUTCDATETIME()) WHERE sak_id = @sak`,
      { sak: sakId }
    );
    expect(await avvisning(kvitter(lease, 'for-sent'))).toBe(LEASE_UGYLDIG);
    expect(await avvisning(kvitter(crypto.randomUUID(), 'ukjent'))).toBe(LEASE_UGYLDIG);
    expect((await hent()).recordset).toEqual([]);
    expect((await jobben(sakId))[0].tilstand).toBe('parkert');
    expect(await avvisning(kvitter(lease, 'etter-parkering'))).toBe(LEASE_UGYLDIG);
    expect((await forsoekene(sakId)).map((f) => f.utfall)).toEqual(['usikkert']);
    expect(await topicen(sakId)).toMatchObject({ topic_id: null });
  });

  it('5b: avvises kvitteringen etter at Catenda har laget topicen, logges ID-ene fra Catenda (#2244)', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => {
      await somKjoerer(
        `UPDATE koe.jobb SET lease_utloeper = DATEADD(second, -1, SYSUTCDATETIME()) WHERE sak_id = @sak`,
        { sak: sakId }
      );
      return 'topic-uten-kvittering';
    };
    const error = vi.fn();
    await expect(kjoer({ ...logg, error })).rejects.toThrow();
    const linjer = error.mock.calls.map(([linje]) => JSON.parse(String(linje)));
    expect(linjer).toContainEqual(
      expect.objectContaining({
        sted: 'Jobben fikk svar fra Catenda, men kvitteringen ble avvist',
        catenda_svar: expect.objectContaining({ topic_id: 'topic-uten-kvittering' }),
      })
    );
  });

  describe('kvitteringen av topicen når basen ikke svarer (#3378)', () => {
    const tidsavbrudd = () =>
      new sql.RequestError('Timeout: Request failed to complete', 'ETIMEOUT');
    /** Kjører jobben med `kvitteringen` rundt hvert kall til `koe_api.kvitter_topic`, uten pausene. */
    const kjoerMed = async (
      kvitteringen: (send: () => Promise<unknown>, nummer: number) => Promise<unknown>
    ) => {
      let sendt = 0;
      const datalag = medRundt(
        o.datalag.kjoeretid.pool,
        'koe_api.kvitter_topic',
        <T>(send: () => Promise<T>) => kvitteringen(send, ++sendt) as Promise<T>
      );
      const ekte = globalThis.setTimeout;
      const uten = vi
        .spyOn(globalThis, 'setTimeout')
        .mockImplementation(((gjoer: () => void, ms?: number) =>
          ekte(gjoer, ms === PAUSE_FOER_NY_REGISTRERING_MS ? 0 : ms)) as typeof setTimeout);
      const warn = vi.fn();
      const error = vi.fn();
      let feil: unknown;
      try {
        await kjoer({ ...logg, warn, error }, datalag);
      } catch (kastet) {
        feil = kastet;
      } finally {
        uten.mockRestore();
      }
      return { sendt, feil, warn, error };
    };
    const loepUtLeasen = (sakId: string) =>
      somKjoerer(
        `UPDATE koe.jobb SET lease_startet = DATEADD(second, -200, SYSUTCDATETIME()),
                lease_utloeper = DATEADD(second, -1, SYSUTCDATETIME()) WHERE sak_id = @sak`,
        { sak: sakId }
      );

    it('5c: tidsavbrudd før basen lagret kvitteringen, sender den på nytt med den samme topicen', async () => {
      const sakId = await opprettKjernesak(o);
      svar = async () => 'topic-foer-lagring';
      const { sendt, feil, warn } = await kjoerMed(async (send, nummer) => {
        if (nummer <= 2) throw tidsavbrudd();
        return send();
      });
      expect(feil).toBeUndefined();
      expect(sendt).toBe(3);
      expect(kall_).toHaveLength(1);
      expect(await topicen(sakId)).toMatchObject({
        topic_id: 'topic-foer-lagring',
        topic_nummer: TOPICNUMMER,
      });
      expect((await jobben(sakId))[0].tilstand).toBe('utfoert');
      expect((await forsoekene(sakId)).map((f) => f.utfall)).toEqual(['utfoert']);
      // Stopper prosessen før neste forsøk, finner driften topicen i loggen.
      expect(JSON.parse(String(warn.mock.calls[0][0]))).toMatchObject({
        catenda_svar: { topic_id: 'topic-foer-lagring' },
      });
    });

    it('5d: tidsavbrudd etter at basen lagret kvitteringen, gir ingen feil og ingen topic til', async () => {
      const sakId = await opprettKjernesak(o);
      svar = async () => 'topic-etter-lagring';
      const { sendt, feil, error } = await kjoerMed(async (send, nummer) => {
        await send();
        if (nummer === 1) throw tidsavbrudd();
      });
      expect(feil).toBeUndefined();
      expect(sendt).toBe(2);
      expect(error).not.toHaveBeenCalled();
      expect(kall_).toHaveLength(1);
      expect(await topicen(sakId)).toMatchObject({ topic_id: 'topic-etter-lagring' });
      expect((await jobben(sakId))[0].tilstand).toBe('utfoert');
      expect((await forsoekene(sakId)).map((f) => f.utfall)).toEqual(['utfoert']);
      expect(await kjoer()).toBe(false);
    });

    it('5e: en kvittering basen avviser, sendes ikke på nytt, og jobben parkeres når leasen er ute', async () => {
      const foerst = await opprettKjernesak(o);
      svar = async () => 'topic-i-annen-sak';
      expect(await kjoer()).toBe(true);
      const sakId = await opprettKjernesak(o);
      const { sendt, feil, error } = await kjoerMed((send) => send());
      expect(feil).toMatchObject({ number: UNIK });
      expect(sendt).toBe(1);
      expect(error).toHaveBeenCalledOnce();
      expect(await topicen(foerst)).toMatchObject({ topic_id: 'topic-i-annen-sak' });
      expect(await topicen(sakId)).toMatchObject({ topic_id: null });
      await loepUtLeasen(sakId);
      expect(await kjoer()).toBe(false);
      expect((await jobben(sakId))[0].tilstand).toBe('parkert');
    });

    it('5f: er leasen ute når kvitteringen sendes på nytt, logges topicen som ukvittert, og jobben parkeres', async () => {
      const sakId = await opprettKjernesak(o);
      svar = async () => 'topic-etter-leasen';
      const start = performance.now();
      const klokke = vi.spyOn(performance, 'now');
      try {
        const { sendt, feil, error } = await kjoerMed(async (send, nummer) => {
          if (nummer === 1) throw tidsavbrudd();
          await loepUtLeasen(sakId);
          klokke.mockReturnValue(start + LEASETID_S * 1000 + 60_000);
          return send();
        });
        expect(feil).toMatchObject({ number: LEASE_UGYLDIG });
        expect(sendt).toBe(2);
        expect(JSON.parse(String(error.mock.calls[0][0]))).toMatchObject({
          sted: 'Jobben fikk svar fra Catenda, men kvitteringen ble avvist',
          catenda_svar: { topic_id: 'topic-etter-leasen' },
        });
      } finally {
        klokke.mockRestore();
      }
      expect(await topicen(sakId)).toMatchObject({ topic_id: null });
      expect(await kjoer()).toBe(false);
      expect((await jobben(sakId))[0].tilstand).toBe('parkert');
    });
  });

  // Kilde: de forventede resultatene i #3382. Den falske Catenda svarer som den ekte i prøven
  // 23.12: `$search` treffer tittelen og beskrivelsen, og `%24search` overses.
  describe('topicen fra et tidligere forsøk (#3382)', () => {
    const INTEGRASJONEN = randomUUID();
    interface Topicrad {
      guid: string;
      title: string;
      description: string;
      bimsync_issue_number: number;
      bimsync_creation_author: { user: { ref: string } };
    }
    let catendaServer: Server;
    let catenda: ReturnType<typeof topicoppretter>;
    let topicer: Topicrad[];
    let opprettelser: number;
    let tapSvaret: boolean;
    let oppslagsstatus: number;

    const topicFra = (sakId: string, forfatter = INTEGRASJONEN): Topicrad => ({
      guid: randomUUID(),
      title: 'Skiva',
      description: `Saken i Termino: https://app.example.no/${o.prosjekt.id}/${sakId}/kjerne`,
      bimsync_issue_number: TOPICNUMMER,
      bimsync_creation_author: { user: { ref: forfatter } },
    });

    beforeAll(async () => {
      catendaServer = createServer(async (req, res) => {
        let kropp = '';
        for await (const del of req) kropp += del;
        const send = (status: number, json: unknown) => {
          res.writeHead(status, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify(json));
        };
        const [sti, soek = ''] = req.url!.split('?');
        if (sti === '/v2/user') return send(200, { id: INTEGRASJONEN, email: 'i@example.no' });
        if (sti !== `/opencde/bcf/3.0/projects/${board}/topics`) return send(404, {});
        if (req.method === 'GET') {
          if (oppslagsstatus !== 200) return send(oppslagsstatus, {});
          const ord = /(?:^|&)\$search=([^&]*)/.exec(soek)?.[1] ?? '';
          return send(
            200,
            topicer.filter((t) => `${t.title} ${t.description}`.includes(decodeURIComponent(ord)))
          );
        }
        opprettelser++;
        const ny = { ...topicFra(''), ...JSON.parse(kropp) };
        topicer.push(ny);
        if (tapSvaret) return req.socket.destroy();
        send(201, ny);
      });
      await new Promise<void>((ok) => catendaServer.listen(0, '127.0.0.1', ok));
      const oppsett = {
        klientId: 'klient',
        klienthemmelighet: 'hemmelig',
        tilbakekallsadresse: 'https://app.example.no/api/auth/catenda/callback',
        grunnadresse: `http://127.0.0.1:${(catendaServer.address() as AddressInfo).port}`,
      };
      catenda = topicoppretter({
        oauth: new CatendaOAuth(oppsett),
        integrasjonsnokkel: new Integrasjonsnokkel(oppsett, 'token'),
      });
    });
    afterAll(() => new Promise<void>((ok) => catendaServer.close(() => ok())));
    beforeEach(() => {
      topicer = [topicFra(randomUUID())];
      opprettelser = 0;
      tapSvaret = false;
      oppslagsstatus = 200;
    });

    const kjoerMot = (datalag = o.datalag.kjoeretid.pool) =>
      kjoerEnJobb({
        datalag,
        catenda,
        dokumenter: utenDokumenter,
        saksadresse: (p, s) => `https://app.example.no/${p}/${s}/kjerne`,
        logg,
      });
    const startPaaNytt = async (sakId: string) =>
      o.datalag.base.pool
        .request()
        .input('jobb_id', sql.UniqueIdentifier, (await jobben(sakId))[0].jobb_id)
        .execute('koe_api.start_jobb_paa_nytt');
    const sakensTopicer = (sakId: string) => topicer.filter((t) => t.description.includes(sakId));

    it('gikk svaret på opprettelsen tapt, kvitterer en ny start topicen som finnes, med nummeret', async () => {
      const sakId = await opprettKjernesak(o);
      tapSvaret = true;
      expect(await kjoerMot()).toBe(true);
      expect((await jobben(sakId))[0].tilstand).toBe('parkert');
      expect(await topicen(sakId)).toMatchObject({ topic_id: null });
      await startPaaNytt(sakId);
      expect(await kjoerMot()).toBe(true);
      expect(opprettelser).toBe(1);
      expect(await topicen(sakId)).toMatchObject({
        topic_id: sakensTopicer(sakId)[0].guid,
        topic_nummer: TOPICNUMMER,
      });
      expect((await jobben(sakId))[0].tilstand).toBe('utfoert');
    });

    it('kom kvitteringen aldri fram før leasen var ute, kvitterer en ny start topicen som finnes', async () => {
      const sakId = await opprettKjernesak(o);
      const utenKvittering = medRundt(o.datalag.kjoeretid.pool, 'koe_api.kvitter_topic', () =>
        Promise.reject(Object.assign(new sql.RequestError('avvist', 'EREQUEST'), { number: 51422 }))
      );
      await expect(kjoerMot(utenKvittering)).rejects.toMatchObject({ number: 51422 });
      await somKjoerer(
        `UPDATE koe.jobb SET lease_startet = DATEADD(second, -200, SYSUTCDATETIME()),
                lease_utloeper = DATEADD(second, -1, SYSUTCDATETIME()) WHERE sak_id = @sak`,
        { sak: sakId }
      );
      expect(await kjoerMot()).toBe(false);
      expect((await jobben(sakId))[0].tilstand).toBe('parkert');
      await startPaaNytt(sakId);
      expect(await kjoerMot()).toBe(true);
      expect(opprettelser).toBe(1);
      expect(await topicen(sakId)).toMatchObject({ topic_id: sakensTopicer(sakId)[0].guid });
    });

    it('finnes ingen topic for saken, lages en', async () => {
      const sakId = await opprettKjernesak(o);
      expect(await kjoerMot()).toBe(true);
      expect(opprettelser).toBe(1);
      expect(await topicen(sakId)).toMatchObject({ topic_id: sakensTopicer(sakId)[0].guid });
    });

    it('en topic noen andre har laget med samme lenke, brukes ikke', async () => {
      const sakId = await opprettKjernesak(o);
      const andres = topicFra(sakId, randomUUID());
      topicer.push(andres);
      expect(await kjoerMot()).toBe(true);
      expect(opprettelser).toBe(1);
      const vaar = sakensTopicer(sakId).find((t) => t !== andres)!;
      expect(await topicen(sakId)).toMatchObject({ topic_id: vaar.guid });
    });

    it('topicen for en annen sak, der noen har lagt inn lenken til saken, brukes ikke', async () => {
      const annenSak = await opprettKjernesak(o);
      expect(await kjoerMot()).toBe(true);
      const andres = sakensTopicer(annenSak)[0];
      const sakId = await opprettKjernesak(o);
      andres.description += `\nSe også ${topicFra(sakId).description}`;
      expect(await kjoerMot()).toBe(true);
      const vaar = topicer.at(-1)!;
      expect(vaar).not.toBe(andres);
      expect(await topicen(sakId)).toMatchObject({ topic_id: vaar.guid });
    });

    it('finnes flere topicer for saken, parkeres jobben med ID-ene og uten en ny topic', async () => {
      const sakId = await opprettKjernesak(o);
      const flere = [topicFra(sakId), topicFra(sakId)];
      topicer.push(...flere);
      expect(await kjoerMot()).toBe(true);
      expect(opprettelser).toBe(0);
      expect((await jobben(sakId))[0].tilstand).toBe('parkert');
      expect(await forsoekene(sakId)).toEqual([
        expect.objectContaining({
          utfall: 'avvist',
          melding: `Flere topicer i Catenda har lenken til saken: ${flere.map((t) => t.guid).join(', ')}`,
        }),
      ]);
      topicer.splice(topicer.indexOf(flere[1]), 1);
      await startPaaNytt(sakId);
      expect(await kjoerMot()).toBe(true);
      expect(await topicen(sakId)).toMatchObject({ topic_id: flere[0].guid });
    });

    it('svarer ikke Catenda på oppslaget, lages ingen topic, og jobben prøves igjen', async () => {
      const sakId = await opprettKjernesak(o);
      oppslagsstatus = 503;
      expect(await kjoerMot()).toBe(true);
      expect(opprettelser).toBe(0);
      expect((await jobben(sakId))[0].tilstand).toBe('venter');
      expect((await forsoekene(sakId)).map((f) => f.utfall)).toEqual(['feilet']);
    });

    // Etter oppslaget kan tokenet måtte fornyes før topicen lages, med 15 s på hvert kall.
    it.each([10, 30])(
      'er det %i s igjen av leasen etter oppslaget, lages ingen topic, og jobben prøves igjen',
      async (igjen) => {
        const sakId = await opprettKjernesak(o);
        const klokke = vi.spyOn(performance, 'now');
        const ekte = catenda;
        catenda = {
          ...ekte,
          async finnTopic(...a) {
            const funnet = await ekte.finnTopic(...a);
            klokke.mockReturnValue(performance.now() + (LEASETID_S - igjen) * 1000);
            return funnet;
          },
        };
        try {
          expect(await kjoerMot()).toBe(true);
        } finally {
          klokke.mockRestore();
          catenda = ekte;
        }
        expect(opprettelser).toBe(0);
        expect((await jobben(sakId))[0].tilstand).toBe('venter');
        expect((await forsoekene(sakId)).map((f) => f.utfall)).toEqual(['feilet']);
      }
    );
  });

  it('6: en jobb som en annen kjører har låst, hoppes over uten å vente (READPAST, UPDLOCK)', async () => {
    const sakId = await opprettKjernesak(o);
    const annen = o.datalag.base.pool.transaction();
    await annen.begin();
    try {
      // Den andre kjøreren henter jobben i en transaksjon som holder låsen til rollback.
      expect(
        (
          await annen
            .request()
            .input('leasetid_sekunder', sql.Int, LEASETID_S)
            .execute<{ sak_id: string }>('koe_api.hent_jobb')
        ).recordset
      ).toEqual([expect.objectContaining({ sak_id: sakId })]);
      const start = Date.now();
      expect((await hent()).recordset).toEqual([]);
      expect(Date.now() - start).toBeLessThan(5000);
    } finally {
      await annen.rollback();
    }
    expect((await hent()).recordset).toEqual([expect.objectContaining({ sak_id: sakId })]);
  });

  // Valget går under applåsen i `hent_jobb` (#3027), så test 6 prøver den. READPAST trengs
  // fortsatt for en jobb en annen transaksjon har skrevet i og ikke committet.
  it('6b: en jobb en annen kjører har låst med en endring, hoppes over uten å vente (READPAST)', async () => {
    const sakId = await opprettKjernesak(o);
    const annen = o.datalag.base.pool.transaction();
    await annen.begin();
    try {
      // Den andre kjøreren har gitt jobben lease og sluppet applåsen, men holder raden låst.
      await annen
        .request()
        .input('leasetid_sekunder', sql.Int, LEASETID_S)
        .execute('koe_api.hent_jobb');
      await annen
        .request()
        .query(`EXEC sp_releaseapplock @Resource = N'koe.jobb:valg', @LockOwner = 'Transaction'`);
      const start = Date.now();
      expect((await hent()).recordset).toEqual([]);
      expect(Date.now() - start).toBeLessThan(5000);
    } finally {
      await annen.rollback();
    }
    expect((await hent()).recordset).toEqual([expect.objectContaining({ sak_id: sakId })]);
  });

  it.each([
    [
      'boardet er byttet',
      `UPDATE koe.catenda_project_configs SET topic_board_id = NEWID() WHERE internal_project_id = @p`,
    ],
    [
      'koblingen er slått av',
      `UPDATE koe.catenda_project_configs SET is_active = 0 WHERE internal_project_id = @p`,
    ],
  ])(
    '7: %s etter frysingen: jobben parkeres uten kall til Catenda (invariant 6)',
    async (_n, endring) => {
      const sakId = await opprettKjernesak(o);
      await o.datalag.base.pool.request().input('p', o.prosjekt.id).query(endring);
      try {
        expect(await kjoer()).toBe(false);
        expect(kall_).toEqual([]);
        expect((await jobben(sakId))[0].tilstand).toBe('parkert');
        expect((await forsoekene(sakId)).map((f) => f.utfall)).toEqual(['kobling_endret']);
      } finally {
        await o.datalag.base.pool
          .request()
          .input('p', o.prosjekt.id)
          .input('c', sql.UniqueIdentifier, o.prosjekt.catendaProsjekt)
          .query(
            `UPDATE koe.catenda_project_configs SET is_active = 1 WHERE internal_project_id = @p;
           UPDATE koe.app_project_memberships SET active = 1, deactivated_at = NULL WHERE project_id = @p;
           UPDATE koe.app_membership_sync SET catenda_project_id = @c, synced_at = SYSUTCDATETIME() WHERE project_id = @p;`
          );
      }
    }
  );

  it('8 og 9: kjøretiden kan ikke starte en jobb på nytt eller lese eller skrive jobbene direkte', async () => {
    const sakId = await opprettKjernesak(o);
    const [{ jobb_id }] = await jobben(sakId);
    const r = () => o.datalag.kjoeretid.pool.request();
    expect(
      await avvisning(
        r().input('jobb_id', sql.UniqueIdentifier, jobb_id).execute('koe_api.start_jobb_paa_nytt')
      )
    ).toBe(INGEN_RETT);
    for (const [setning, forventet] of [
      ['SELECT * FROM koe.jobb', INGEN_RETT],
      ['SELECT * FROM koe.jobbforsoek', INGEN_RETT],
      ["UPDATE koe.jobb SET tilstand = N'venter'", INGEN_RETT],
      ['SELECT * FROM koe.sak_catenda_topic', INGEN_RETT],
      ["EXECUTE AS USER = 'koe_jobbkjoerer'", KAN_IKKE_BLI],
    ] as const)
      expect({ setning, feil: await avvisning(r().query(setning)) }).toEqual({
        setning,
        feil: forventet,
      });
  });

  it('9: eieren ser ingen jobb uten kjøreveien, og et medlem kan ikke skrive topicen selv', async () => {
    const sakId = await opprettKjernesak(o);
    const uten = await o.datalag.base.pool
      .request()
      .input('sak', sakId)
      .query<{ n: number }>('SELECT COUNT(*) AS n FROM koe.jobb WHERE sak_id = @sak');
    expect(uten.recordset[0].n).toBe(0);
    const feil = await avvisning(
      transaksjon(
        o.datalag.base.pool,
        { aktor: o.te.id, prosjekt: o.prosjekt.id, side: 'TE' },
        (foresp) =>
          foresp()
            .input('sak', sakId)
            .input('p', o.prosjekt.id)
            .query(
              `INSERT koe.sak_catenda_topic (sak_id, prosjekt_id, catenda_board_id, catenda_topic_id)
               VALUES (@sak, @p, N'b', N't')`
            )
      )
    );
    expect(feil).toBe(BLOKKERT);
  });

  it('11: samme topic kan ikke høre til to saker', async () => {
    const [a, b] = [await opprettKjernesak(o), await opprettKjernesak(o)];
    const [l1, l2] = (await Promise.all([hent(), hent()])).map((s) => s.recordset[0].lease);
    await kvitter(l1, 'samme-topic');
    expect(await avvisning(kvitter(l2, 'samme-topic'))).toBe(UNIK);
    const topics = await Promise.all([topicen(a), topicen(b)]);
    expect(topics.map((t) => t?.topic_id).sort()).toEqual([null, 'samme-topic']);
  });

  it('12: updated_at på koblingen følger en UPDATE (#618)', async () => {
    const les = async () =>
      (
        await o.datalag.base.pool.request().input('p', o.prosjekt.id).query<{
          t: Date;
        }>('SELECT updated_at AS t FROM koe.catenda_project_configs WHERE internal_project_id = @p')
      ).recordset[0].t;
    await o.datalag.base.pool
      .request()
      .input('p', o.prosjekt.id)
      .query(
        `UPDATE koe.catenda_project_configs SET updated_at = '2000-01-01' WHERE internal_project_id = @p`
      );
    expect((await les()).toISOString()).toBe('2000-01-01T00:00:00.000Z');
    await settBoard(board);
    const [{ sekunder }] = (
      await o.datalag.base.pool
        .request()
        .input('p', o.prosjekt.id)
        .query<{ sekunder: number }>(
          `SELECT DATEDIFF(second, updated_at, SYSUTCDATETIME()) AS sekunder
             FROM koe.catenda_project_configs WHERE internal_project_id = @p`
        )
    ).recordset;
    expect(sekunder).toBeGreaterThanOrEqual(-1);
    expect(sekunder).toBeLessThan(60);
  });

  it('løkka sletter utløpte sesjoner og innloggingsforsøk og lar gyldige stå (#1059)', async () => {
    const eier = o.datalag.base.pool;
    const [utloept, gyldig] = [randomBytes(32).toString('hex'), randomBytes(32).toString('hex')];
    for (const [h, sekunder] of [
      [utloept, -1],
      [gyldig, 3600],
    ] as const)
      await eier
        .request()
        .input('h', sql.Char(64), h)
        .input('bruker', sql.UniqueIdentifier, o.te.id)
        .input('sekunder', sql.Int, sekunder)
        .query(
          `INSERT koe.app_sessions (token_hash, user_id, csrf_token, expires_at, sist_brukt)
           VALUES (@h, @bruker, REPLICATE('a', 64), DATEADD(second, @sekunder, SYSUTCDATETIME()), SYSUTCDATETIME())`
        );
    let ferdig!: () => void;
    let feilet!: (feil: Error) => void;
    const ryddet = new Promise<void>((ok, nei) => ((ferdig = ok), (feilet = nei)));
    const loekke = startJobbkjoerer(
      {
        datalag: o.datalag.kjoeretid.pool,
        catenda: {
          finnTopic: async () => null,
          opprettTopic: async () => ({ guid: 'ubrukt', nummer: TOPICNUMMER }),
        },
        dokumenter: utenDokumenter,
        saksadresse: () => 'x',
        logg: {
          ...logg,
          info: (linje) => {
            if (JSON.parse(linje).sted === 'Utløpte sesjoner og innloggingsforsøk er slettet')
              ferdig();
          },
          error: (linje) => {
            logg.error(linje);
            if (JSON.parse(linje).sted === 'Utløpte sesjoner og innloggingsforsøk ble ikke slettet')
              feilet(new Error(linje));
          },
        },
      },
      60_000
    );
    try {
      await ryddet;
    } finally {
      await loekke.stopp();
    }
    try {
      const igjen = await eier
        .request()
        .input('a', sql.Char(64), utloept)
        .input('b', sql.Char(64), gyldig)
        .query<{
          h: string;
        }>('SELECT token_hash AS h FROM koe.app_sessions WHERE token_hash IN (@a, @b)');
      expect(igjen.recordset.map((r) => r.h)).toEqual([gyldig]);
    } finally {
      await eier
        .request()
        .input('b', sql.Char(64), gyldig)
        .query('DELETE koe.app_sessions WHERE token_hash = @b');
    }
  });

  it('løkka gjør en ny jobb når den vekkes, uten å vente på pollingen', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => 'topic-loekka';
    const loekke = startJobbkjoerer(
      {
        datalag: o.datalag.kjoeretid.pool,
        catenda: {
          finnTopic: async () => null,
          opprettTopic: async () => ({ guid: await svar(), nummer: TOPICNUMMER }),
        },
        dokumenter: utenDokumenter,
        saksadresse: () => 'x',
        logg,
      },
      60_000
    );
    try {
      loekke.vekk();
      for (let i = 0; i < 100 && (await jobben(sakId))[0].tilstand === 'venter'; i++)
        await new Promise((r) => setTimeout(r, 50));
      expect(await topicen(sakId)).toMatchObject({ topic_id: 'topic-loekka' });
    } finally {
      await loekke.stopp();
    }
  });

  // #2858, del C (punkt 1 i kartleggingen i #2800): ventetiden mellom forsøk står i tre
  // moduler. Testen fastholder at uttrykket og enheten er like, med tellingen byttet ut; den sier ikke
  // at ventetiden er riktig. En ny modul med ventetiden gjør testen rød.
  it('ventetiden mellom forsøk er samme uttrykk i avslutt_forsoek, neste_innkommende, neste_kommentar og neste_brevkommentar', async () => {
    const svar = await o.datalag.base.pool.request().query<{ navn: string; definisjon: string }>(
      `SELECT OBJECT_SCHEMA_NAME(object_id) + N'.' + OBJECT_NAME(object_id) AS navn,
              definition AS definisjon
         FROM sys.sql_modules WHERE definition LIKE N'%POWER(2,%'`
    );
    const uttrykk = Object.fromEntries(
      svar.recordset.map((r) => [
        r.navn,
        [
          ...r.definisjon.matchAll(
            /DATEADD\((\w+), (-?)IIF\(([\w.@]+) >= (\d+), (\d+), (\d+) \* POWER\(2, \3 - 1\)\)/g
          ),
        ].map(
          (m) =>
            `DATEADD(${m[1]}, ${m[2]}IIF(antall >= ${m[4]}, ${m[5]}, ${m[6]} * POWER(2, antall - 1))`
        ),
      ])
    );
    // Jobben legger ventetiden til nå; innboksen og kommentarene trekker den fra siste forsøk.
    const VENTETIDEN = 'IIF(antall >= 8, 3600, 30 * POWER(2, antall - 1))';
    expect(uttrykk).toEqual({
      'koe_api.avslutt_forsoek': [`DATEADD(second, ${VENTETIDEN}`],
      'koe_api.neste_brevkommentar': [`DATEADD(second, -${VENTETIDEN}`],
      'koe_api.neste_innkommende': [`DATEADD(second, -${VENTETIDEN}`],
      'koe_api.neste_kommentar': [`DATEADD(second, -${VENTETIDEN}`],
    });
  });
});
