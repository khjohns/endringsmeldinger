/**
 * Topicjobbene som finnes før `20261226070000_sakstype_paa_topicjobben.sql`, får sakstypen til
 * saken, så topicen får riktig type også når jobben venter under oppgraderingen (KT-U12, #3512).
 *
 * Krever `KOE_SQLSERVER_TILKOBLING`.
 */
import { randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lesMigrasjoner, migrer } from '../migrering.ts';
import { lesObjekter } from '../objekter.ts';
import { opprettTestbase, slettAlle, SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';

const SAKSTYPE_PAA_JOBBEN = '20261226070000';

describe.skipIf(!SQLSERVER_TILKOBLING)('topicjobbene fra før sakstypen sto på jobben', () => {
  const [koe, eo, bruker] = [randomUUID(), randomUUID(), randomUUID()];
  let base: Testbase;

  /** Leser og skriver radene som databaseeieren, med policyen av. */
  const utenPolicy = async (sats: string) => {
    const policy = (s: string) =>
      base.pool.request().batch(`ALTER SECURITY POLICY koe_sikkerhet.tilgang WITH (STATE = ${s})`);
    await policy('OFF');
    try {
      return (await base.pool.request().query(sats)).recordset;
    } finally {
      await policy('ON');
    }
  };

  beforeAll(async () => {
    base = await opprettTestbase('topicjobb');
    await migrer(
      base.pool,
      lesMigrasjoner().filter((f) => f.versjon < SAKSTYPE_PAA_JOBBEN)
    );
    await utenPolicy(`
      INSERT koe.projects (id, name, organisasjon_id, is_active) VALUES (N'p', N'P', N'org', 1);
      INSERT koe.app_users (id, name) VALUES ('${bruker}', N'B');
      INSERT koe.sak_metadata (sak_id, prosjekt_id, sakstype, created_by)
      VALUES (N'${koe}', N'p', N'krav_om_endringsordre', '${bruker}'),
             (N'${eo}', N'p', N'endringsordre', '${bruker}');
      INSERT koe.jobb (jobbtype, sak_id, prosjekt_id, catenda_project_id, catenda_board_id, tittel)
      VALUES (N'catenda_topic', N'${koe}', N'p', NEWID(), NEWID(), N'Kravet'),
             (N'catenda_topic', N'${eo}', N'p', NEWID(), NEWID(), N'Ordren');`);
  }, 480_000);
  afterAll(async () => {
    if (base) await slettAlle(base);
  }, 120_000);

  it('hver topicjobb får sakstypen til saken sin, og policyen er på etterpå', async () => {
    await migrer(base.pool, lesMigrasjoner(), lesObjekter());
    const { recordset } = await base.pool
      .request()
      .query("SELECT is_enabled FROM sys.security_policies WHERE name = N'tilgang'");
    expect(recordset).toEqual([{ is_enabled: true }]);
    const jobbene = await utenPolicy('SELECT sak_id, sakstype FROM koe.jobb');
    expect(new Map(jobbene.map((j) => [j.sak_id, j.sakstype]))).toEqual(
      new Map([
        [koe, 'krav_om_endringsordre'],
        [eo, 'endringsordre'],
      ])
    );
  }, 120_000);
});
