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
import { kjoerEnJobb, LEASETID_S, startJobbkjoerer } from '../jobber.ts';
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
  const provIgjenNaa = (sakId: string) =>
    somKjoerer(
      `UPDATE koe.jobb SET neste_forsoek = DATETRUNC(millisecond, SYSUTCDATETIME()) WHERE sak_id = @sak`,
      { sak: sakId }
    );
  const loepUtLeasen = (sakId: string) =>
    somKjoerer(
      `UPDATE koe.jobb SET lease_startet = DATEADD(second, -200, SYSUTCDATETIME()),
              lease_utloeper = DATEADD(second, -1, SYSUTCDATETIME()) WHERE sak_id = @sak`,
      { sak: sakId }
    );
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

  it('4 og 8: en jobb Catenda avviste, står parkert til driften starter den på nytt', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => {
      throw new CatendaAvvisning(403);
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
      ['avvist', 'Catenda avviste forespørselen med status 403'],
      ['startet_paa_nytt', 'sid:0x01'],
      ['utfoert', null],
    ]);
  });

  it('8: omstarten lagrer SID-en til innloggingen, ikke innloggingsnavnet (#778)', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => {
      throw new CatendaAvvisning(403);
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

  // Kilde: svaret fra oppdragsgiver 24.12 i #3436: løsningen prøver igjen selv, og jobben parkeres
  // når forsøkene er brukt opp.
  it.each([
    [1, 'venter'],
    [23, 'venter'],
    [24, 'parkert'],
  ])(
    '5: går leasen ut i forsøk %i, er jobben %s, og kvitteringen med leasen avvises (invariant 7)',
    async (forsoek, tilstand) => {
      const sakId = await opprettKjernesak(o);
      await somKjoerer(`UPDATE koe.jobb SET antall_forsoek = @a - 1 WHERE sak_id = @sak`, {
        sak: sakId,
        a: String(forsoek),
      });
      const [{ lease }] = (await hent()).recordset;
      await loepUtLeasen(sakId);
      expect(await avvisning(kvitter(lease, 'for-sent'))).toBe(LEASE_UGYLDIG);
      expect(await avvisning(kvitter(crypto.randomUUID(), 'ukjent'))).toBe(LEASE_UGYLDIG);
      expect((await hent()).recordset).toEqual([]);
      expect((await jobben(sakId))[0].tilstand).toBe(tilstand);
      expect(await avvisning(kvitter(lease, 'etter-utloepet'))).toBe(LEASE_UGYLDIG);
      expect((await forsoekene(sakId)).map((f) => [f.utfall, f.melding])).toEqual([
        ['feilet', 'Leasen utløp uten kvittering.'],
      ]);
      expect(await topicen(sakId)).toMatchObject({ topic_id: null });
    }
  );

  // Et kall det forrige forsøket sendte, kan bli ferdig etter at leasen er ute.
  it('5: etter en utløpt lease venter det nye forsøket 30 s, også når flere leaser er ute', async () => {
    const saker = [await opprettKjernesak(o), await opprettKjernesak(o)];
    await hent();
    await hent();
    for (const sakId of saker) await loepUtLeasen(sakId);
    expect((await hent()).recordset).toEqual([]);
    for (const sakId of saker) {
      const [j] = await jobben(sakId);
      expect(j.tilstand).toBe('venter');
      expect(Math.round(j.neste_sekunder / 5) * 5).toBe(30);
    }
    await provIgjenNaa(saker[1]);
    expect((await hent()).recordset.map((r) => r.sak_id)).toEqual([saker[1]]);
  });

  // Kilde: #3436: topicen har samme grense som leveringen av et brev.
  it('4: topicen venter etter forsøk 23 som feiler forbigående, og parkeres etter forsøk 24', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => {
      throw new UsikkertCatendautfall('Catenda svarte ikke');
    };
    await somKjoerer(`UPDATE koe.jobb SET antall_forsoek = 22 WHERE sak_id = @sak`, { sak: sakId });
    expect(await kjoer()).toBe(true);
    expect((await jobben(sakId))[0].tilstand).toBe('venter');
    await provIgjenNaa(sakId);
    expect(await kjoer()).toBe(true);
    expect((await jobben(sakId))[0].tilstand).toBe('parkert');
    expect((await forsoekene(sakId)).map((f) => [f.utfall, f.melding])).toEqual(
      Array(2).fill(['feilet', 'Catenda svarte ikke'])
    );
  });

  it('5b: feiler kvitteringen etter at Catenda har laget topicen, logges ID-ene fra Catenda (#2244)', async () => {
    const sakId = await opprettKjernesak(o);
    svar = async () => {
      await loepUtLeasen(sakId);
      return 'topic-uten-kvittering';
    };
    const warn = vi.fn();
    expect(await kjoer({ ...logg, warn })).toBe(true);
    const linjer = warn.mock.calls.map(([linje]) => JSON.parse(String(linje)));
    expect(linjer).toContainEqual(
      expect.objectContaining({
        sted: 'Jobben fikk svar fra Catenda, men kvitteringen feilet',
        catenda_svar: expect.objectContaining({ topic_id: 'topic-uten-kvittering' }),
      })
    );
  });

  // Kilde: de forventede resultatene i #3378, #3382 og #3436. Den falske Catenda svarer som den ekte i prøven
  // 23.12: `$search` treffer tittelen og beskrivelsen, og `%24search` overses.
  describe('topicen fra et tidligere forsøk (#3382, #3436)', () => {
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

    const utfallene = async (sakId: string) => (await forsoekene(sakId)).map((f) => f.utfall);
    const medKvittering = (kvitteringen: (send: () => Promise<unknown>) => Promise<unknown>) =>
      medRundt(
        o.datalag.kjoeretid.pool,
        'koe_api.kvitter_topic',
        <T>(send: () => Promise<T>) => kvitteringen(send) as Promise<T>
      );
    const tidsavbrudd = () =>
      new sql.RequestError('Timeout: Request failed to complete', 'ETIMEOUT');
    /** Neste forsøk kvitterer topicen som finnes, og lager ingen til. */
    const finnerTopicen = async (sakId: string) => {
      expect(await topicen(sakId)).toMatchObject({ topic_id: null });
      await provIgjenNaa(sakId);
      expect(await kjoerMot()).toBe(true);
      expect(await topicen(sakId)).toMatchObject({
        topic_id: sakensTopicer(sakId)[0].guid,
        topic_nummer: TOPICNUMMER,
      });
      expect((await jobben(sakId))[0].tilstand).toBe('utfoert');
    };

    it('gikk svaret på opprettelsen tapt, kvitterer neste forsøk topicen som finnes, med nummeret', async () => {
      const sakId = await opprettKjernesak(o);
      tapSvaret = true;
      expect(await kjoerMot()).toBe(true);
      expect(await utfallene(sakId)).toEqual(['feilet']);
      await finnerTopicen(sakId);
      expect(opprettelser).toBe(1);
    });

    it('får basen ikke kvitteringen, kvitterer neste forsøk topicen som finnes', async () => {
      const sakId = await opprettKjernesak(o);
      expect(await kjoerMot(medKvittering(() => Promise.reject(tidsavbrudd())))).toBe(true);
      expect(await utfallene(sakId)).toEqual(['feilet']);
      await finnerTopicen(sakId);
      expect(opprettelser).toBe(1);
    });

    it('stopper serveren etter at topicen er laget, kvitterer neste forsøk den når leasen er ute', async () => {
      const sakId = await opprettKjernesak(o);
      expect((await hent()).recordset).toHaveLength(1);
      topicer.push(topicFra(sakId));
      await loepUtLeasen(sakId);
      expect(await kjoerMot()).toBe(false);
      expect(await utfallene(sakId)).toEqual(['feilet']);
      await finnerTopicen(sakId);
      expect(opprettelser).toBe(0);
    });

    it('lagret basen kvitteringen før tidsavbruddet, er jobben utført, uten et forsøk til', async () => {
      const sakId = await opprettKjernesak(o);
      const lagret = medKvittering(async (send) => {
        await send();
        throw tidsavbrudd();
      });
      expect(await kjoerMot(lagret)).toBe(true);
      expect(await topicen(sakId)).toMatchObject({ topic_id: sakensTopicer(sakId)[0].guid });
      expect((await jobben(sakId))[0].tilstand).toBe('utfoert');
      expect(await utfallene(sakId)).toEqual(['utfoert']);
      expect(await kjoerMot()).toBe(false);
    });

    // Kilde: #783 punkt 2 og #813 punkt 5: en feil som ikke går over, parkeres med en gang.
    it('avviser basen kvitteringen, parkeres jobben som usikker, og en ny start kvitterer topicen som finnes', async () => {
      const sakId = await opprettKjernesak(o);
      const avvist = medKvittering(() =>
        Promise.reject(Object.assign(new sql.RequestError('avvist', 'EREQUEST'), { number: 51422 }))
      );
      expect(await kjoerMot(avvist)).toBe(true);
      expect((await jobben(sakId))[0].tilstand).toBe('parkert');
      expect(await utfallene(sakId)).toEqual(['usikkert']);
      await startPaaNytt(sakId);
      await finnerTopicen(sakId);
      expect(opprettelser).toBe(1);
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

    const adresse = (beskrivelse: string) => beskrivelse.slice(beskrivelse.indexOf('https://'));
    it.each<[string, (sin: string, vaar: string) => string]>([
      ['på en egen linje', (sin, vaar) => `${sin}\nSe også ${vaar}`],
      [
        'som en Markdown-lenke rett etter sin egen',
        (sin, vaar) => `[A](${adresse(sin)})[B](${adresse(vaar)})`,
      ],
    ])(
      'topicen for en annen sak, der noen har lagt inn lenken til saken %s, brukes ikke',
      async (_n, beskrivelse) => {
        const annenSak = await opprettKjernesak(o);
        expect(await kjoerMot()).toBe(true);
        const andres = sakensTopicer(annenSak)[0];
        const sakId = await opprettKjernesak(o);
        andres.description = beskrivelse(andres.description, topicFra(sakId).description);
        expect(await kjoerMot()).toBe(true);
        const vaar = topicer.at(-1)!;
        expect(vaar).not.toBe(andres);
        expect(await topicen(sakId)).toMatchObject({ topic_id: vaar.guid });
      }
    );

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
      expect(await utfallene(sakId)).toEqual(['feilet']);
    });

    // Kilde: #3436 resultat 1. Domenet løsningen har, kan endres mellom to forsøk.
    it('er domenet til løsningen endret siden topicen ble laget, kvitterer neste forsøk topicen som finnes', async () => {
      const sakId = await opprettKjernesak(o);
      tapSvaret = true;
      expect(await kjoerMot()).toBe(true);
      sakensTopicer(sakId)[0].description = sakensTopicer(sakId)[0].description.replace(
        'app.example.no',
        'gammel.example.no'
      );
      await finnerTopicen(sakId);
      expect(opprettelser).toBe(1);
    });

    /** Kjører jobben med `underveis` etter at den har sett etter topicen. */
    const kjoerMedOppslag = async (
      underveis: () => Promise<unknown>,
      opprettTopic = catenda.opprettTopic
    ) => {
      const ekte = catenda;
      catenda = {
        async finnTopic(...a) {
          const funnet = await ekte.finnTopic(...a);
          await underveis();
          return funnet;
        },
        opprettTopic,
      };
      try {
        expect(await kjoerMot()).toBe(true);
      } finally {
        catenda = ekte;
      }
    };

    it('går leasen ut mens jobben ser etter topicen, lages ingen topic, og jobben prøves igjen', async () => {
      const sakId = await opprettKjernesak(o);
      await kjoerMedOppslag(() => loepUtLeasen(sakId));
      expect(opprettelser).toBe(0);
      expect(await kjoerMot()).toBe(false);
      expect((await jobben(sakId))[0].tilstand).toBe('venter');
      expect(await utfallene(sakId)).toEqual(['feilet']);
    });

    // Kilde: #3436 resultat 1: jobben parkeres når Catenda avviser. Tokenet og kallet kan ta 30 s.
    it('er leasen nesten ute etter oppslaget, varer den til Catenda har svart, og en avvisning parkerer jobben', async () => {
      const sakId = await opprettKjernesak(o);
      const igjen = (sekunder: number) =>
        somKjoerer(
          `UPDATE koe.jobb SET lease_startet = DATEADD(second, -200, lease_startet),
                  lease_utloeper = DATEADD(second, @sekunder, lease_utloeper) WHERE sak_id = @sak`,
          { sak: sakId, sekunder }
        );
      await kjoerMedOppslag(
        () => igjen(5 - LEASETID_S),
        async () => {
          await igjen(-30);
          throw new CatendaAvvisning(403);
        }
      );
      expect((await jobben(sakId))[0].tilstand).toBe('parkert');
      expect(await utfallene(sakId)).toEqual(['avvist']);
    });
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
