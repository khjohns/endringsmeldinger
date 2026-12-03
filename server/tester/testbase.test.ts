/**
 * `somJobbkjoerer` (`testbase.ts`) på en pool med én forbindelse, så spørringen
 * etterpå går på den samme forbindelsen som setningen (#922, #813). Samme
 * `connection_id` viser at forbindelsen er satt tilbake og ikke forkastet (#945 punkt 3).
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { feilnummer } from '../datalag.ts';
import {
  koble,
  opprettKjoeretid,
  SQLSERVER_TILKOBLING,
  type Pool,
  type Testbase,
} from './sqlserver.ts';
import { kopierMigrertTestbase } from './sqlserver_migrert.ts';
import { somJobbkjoerer } from './testbase.ts';

describe.skipIf(!SQLSERVER_TILKOBLING)('somJobbkjoerer', () => {
  let base: Testbase;
  // Gir et tidsavbrudd (attention) etter 1 s.
  let kort: Pool;
  beforeAll(async () => {
    base = await kopierMigrertTestbase('jobbkjoerer', { maks: 1 });
    kort = await koble(base.navn, 1, { requestTimeout: 1_000 });
  }, 300_000);
  afterAll(async () => {
    await kort?.close();
    await base?.slett();
  });

  const tilstand = async (pool = base.pool) =>
    (
      await pool.request().query<{
        forbindelse: string;
        bruker: string;
        transaksjoner: number;
        rettigheter: number;
      }>(
        `SELECT (SELECT connection_id FROM sys.dm_exec_connections WHERE session_id = @@SPID) AS forbindelse,
                USER_NAME() AS bruker, @@TRANCOUNT AS transaksjoner,
                (SELECT COUNT(*) FROM sys.database_permissions
                  WHERE grantee_principal_id = USER_ID('koe_jobbkjoerer') AND class = 1
                    AND major_id = OBJECT_ID('koe.jobb')) AS rettigheter`
      )
    ).recordset[0];

  it('en setning som feiler, gir den egentlige feilen, og forbindelsen er eieren uten transaksjon og uten testrettighetene', async () => {
    const foer = await tilstand();
    const feil = await somJobbkjoerer({ datalag: { base } }, 'SELECT 1 / 0').then(
      () => undefined,
      (e: unknown) => e
    );
    expect(feilnummer(feil)).toBe(8134);
    expect(await tilstand()).toEqual({ ...foer, bruker: 'dbo', transaksjoner: 0 });
  });

  it.each([
    ['uten parametre', {}],
    ['med parametre', { n: 1 }],
  ])(
    'en setning som avbrytes av et tidsavbrudd (%s), etterlater forbindelsen som eieren uten transaksjon og uten testrettighetene',
    async (_, parametre) => {
      const foer = await tilstand(kort);
      const feil = await somJobbkjoerer(
        { datalag: { base: { pool: kort } } },
        "WAITFOR DELAY '00:00:05'",
        parametre
      ).then(
        () => undefined,
        (e: { code?: string }) => e
      );
      expect(feil?.code).toBe('ETIMEOUT');
      expect(await tilstand(kort)).toEqual({ ...foer, bruker: 'dbo', transaksjoner: 0 });
    }
  );

  it.each([
    // Satsen går gjennom `sp_executesql`, som melder 266 for den åpne transaksjonen.
    ['RETURN', 'RETURN', /Transaction count after EXECUTE/],
    ['en egen EXECUTE AS', "EXECUTE AS USER = 'koe_jobbkjoerer'", /etterlot en egen EXECUTE AS/],
    [
      'to egne EXECUTE AS',
      "EXECUTE AS USER = 'koe_jobbkjoerer'; EXECUTE AS USER = 'koe_jobbkjoerer'",
      /etterlot en egen EXECUTE AS/,
    ],
  ])(
    'en setning med %s, gir en feil, og forbindelsen er eieren uten transaksjon og uten testrettighetene (#945 punkt 3)',
    async (_, setning, melding) => {
      const foer = await tilstand();
      const feil = await somJobbkjoerer({ datalag: { base } }, setning).then(
        () => undefined,
        (e: unknown) => e
      );
      expect(String(feil)).toMatch(melding);
      expect(await tilstand()).toEqual({ ...foer, bruker: 'dbo', transaksjoner: 0 });
    }
  );

  it('jobbkjørerens prosedyrer venter ikke på rettighetene somJobbkjoerer har gitt i en åpen transaksjon, men direkte lesing som koe_jobbkjoerer gjør det (#813 punkt 2)', async () => {
    const drift = await opprettKjoeretid(base, { maks: 1 });
    const direkte = await koble(base.navn, 1);
    // Setningen venter på en applås testen holder, i høyst 30 s, så transaksjonen med
    // rettighetene er åpen til begge kallene er gjort, og ikke en fast tid (#2625).
    let vakt: Pool | undefined;
    let jobbkjoerer: Promise<unknown> | undefined;
    try {
      vakt = await koble(base.navn, 1);
      await vakt
        .request()
        .query(
          `EXEC sp_getapplock @Resource = N'koe_813', @LockMode = N'Exclusive', @LockOwner = N'Session';`
        );
      jobbkjoerer = somJobbkjoerer(
        { datalag: { base } },
        `DECLARE @svar int;
         EXEC @svar = sp_getapplock @Resource = N'koe_813', @LockMode = N'Shared',
           @LockOwner = N'Transaction', @LockTimeout = 30000;
         IF @svar < 0 THROW 51000, N'Fikk ikke applåsen.', 1`
      );
      await venterMedRettighetslaas();
      const prosedyre = await drift.pool
        .request()
        .query('SET LOCK_TIMEOUT 1000; EXEC koe_api.hent_jobb @leasetid_sekunder = 60;')
        .then(
          () => 0,
          (e: unknown) => feilnummer(e)
        );
      const lesing = await direkte
        .request()
        .query(
          `SET LOCK_TIMEOUT 1000; EXECUTE AS USER = 'koe_jobbkjoerer';
           SELECT COUNT(*) FROM koe.jobb; REVERT;`
        )
        .then(
          () => 0,
          (e: unknown) => feilnummer(e)
        );
      await vakt
        .request()
        .query(`EXEC sp_releaseapplock @Resource = N'koe_813', @LockOwner = N'Session';`);
      await jobbkjoerer;
      expect({ prosedyre, lesing }).toEqual({ prosedyre: 0, lesing: 1222 });
    } finally {
      await vakt?.close();
      await jobbkjoerer?.catch(() => undefined);
      await direkte.close();
      await drift.slett();
    }
  }, 60_000);

  /**
   * Til en sesjon holder låsen `GRANT` tar på rettighetene og venter på applåsen,
   * altså etter den siste `GRANT` i transaksjonen.
   */
  async function venterMedRettighetslaas() {
    const slutt = Date.now() + 10_000;
    while (Date.now() < slutt) {
      const { n } = (
        await kort.request().query<{ n: number }>(
          `SELECT COUNT(*) AS n FROM sys.dm_tran_locks v
            WHERE v.resource_database_id = DB_ID() AND v.resource_type = 'APPLICATION'
              AND v.request_status = 'WAIT'
              AND EXISTS (SELECT 1 FROM sys.dm_tran_locks l
                           WHERE l.request_session_id = v.request_session_id
                             AND l.resource_database_id = DB_ID()
                             AND l.resource_subtype = 'PERMISSIONS'
                             AND l.request_mode = 'Sch-M' AND l.request_status = 'GRANT')`
        )
      ).recordset[0];
      if (n > 0) return;
      await new Promise((ok) => setTimeout(ok, 50));
    }
    throw new Error('Ingen sesjon holder låsen på rettighetene og venter på applåsen.');
  }
});
