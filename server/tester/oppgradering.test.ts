/**
 * Oppgradering med data (#1057 del 2). De andre testbasene bygges fra tom, så
 * en migrasjon som endrer eller strammer inn rader som alt finnes, er ellers
 * bare prøvd mot tomme tabeller.
 *
 * Basen migreres til før `GRENSE`, får rader, og migreres så til siste fil med
 * den samme runneren, slik en utrulling gjør. Forventningene:
 *
 * - Runneren anvender bare filene fra og med `GRENSE`, og basen får samme
 *   katalog som en base bygget fra tom. Kilde: «Katalogen i testbasen er kilden
 *   for skjemaet» og runnerens historikk (`.claude/rules/database.md`).
 * - `20261020000000_synkroniseringsgrense.sql` gjør den tomme Catenda-ID-en, som
 *   var markøren for «ingen liste» før DL-U10 ble bygget, om til `NULL`, og lar en
 *   ekte ID stå. Deretter avvises den tomme ID-en. Kilde: DL-U10 og #726 punkt 6,
 *   som fila viser til.
 * - Radene i `koe.projects` og `koe.app_membership_sync` overlever alle senere
 *   filer, også innstrammingene av tegnklassen og tomme ID-er (#609).
 *
 * - `20261221120000_hentemerke_innlogging.sql` gir medlemskap som er inaktive, og fravær som er
 *   ført, et hentemerke, og lar et aktivt medlemskap stå uten (#3124).
 *
 * - `20261223170000_fjern_hr_og_entra.sql` sletter Entra-identitetene med sesjonene, og en bruker
 *   som bare har en Entra-identitet. Den stopper uten å endre noe når noe viser til en slik bruker,
 *   så samme person ikke får to brukerrader. Kilde: invarianten i CLAUDE.md og #3197.
 *
 * - `20261223180000_fjern_epost.sql` fjerner e-posten til brukerne, også fra datasidene, og
 *   beholder navnet, medlemskapet og ID-en. Kilde: #3372.
 *
 * Krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { hentemerke } from '../medlemskap.ts';
import { lesMigrasjoner, migrer } from '../migrering.ts';
import { lesObjekter } from '../objekter.ts';
import { avvisning, katalog, opprettMigrertTestbase } from './sqlserver_migrert.ts';
import { opprettTestbase, slettAlle, SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';

const GRENSE = '20261020000000';
const BREVHODE = '20261129100000';
const UTEN_ENTRA = '20261223170000';
const TOM_ID = '00000000-0000-0000-0000-000000000000';
const EKTE_ID = '6f1c2a8e-3b4d-4e5f-8a9b-0c1d2e3f4a5b';

describe.skipIf(!SQLSERVER_TILKOBLING)('oppgradering av en base med data', () => {
  let oppgradert: Testbase;
  let fraTom: Testbase;
  let anvendt: string[];
  let stoppet: unknown;
  let etterStopp: unknown;

  beforeAll(async () => {
    const filer = lesMigrasjoner();
    [oppgradert, fraTom] = await Promise.all([
      opprettTestbase('oppgradering'),
      opprettMigrertTestbase('oppgradering_fra_tom'),
    ]);
    await migrer(
      oppgradert.pool,
      filer.filter((f) => f.versjon < GRENSE)
    );
    await oppgradert.pool.request().input('tom', TOM_ID).input('ekte', EKTE_ID).batch(`
      INSERT koe.projects (id, name, organisasjon_id, is_active)
      VALUES (N'p_markoer', N'Markør', N'org', 1), (N'p_koblet', N'Koblet', N'org', 1);
      INSERT koe.app_membership_sync (project_id, catenda_project_id, synced_at)
      VALUES (N'p_markoer', @tom, '2026-10-19T12:00:00.000'),
             (N'p_koblet', @ekte, '2026-10-19T13:00:00.000');
      DECLARE @aktiv uniqueidentifier = NEWID(), @inaktiv uniqueidentifier = NEWID();
      INSERT koe.app_users (id, email, name) VALUES (@aktiv, N'aktiv@test.example', N'Aktiv'), (@inaktiv, N'', N'');
      INSERT koe.app_project_memberships
        (project_id, user_id, catenda_subject, user_email, display_name, role, viewer_override, active, deactivated_at)
      VALUES (N'p_koblet', @aktiv, REPLICATE(N'a', 32), N'aktiv@test.example', N'Aktiv', N'member', 0, 1, NULL),
             (N'p_koblet', @inaktiv, REPLICATE(N'b', 32), N'', N'', N'member', 0, 0, '2026-10-19T13:00:00.000');
      INSERT koe.app_membership_absences (project_id, user_id, observed_at)
      VALUES (N'p_markoer', @aktiv, '2026-10-19T12:00:00.000'),
             (N'p_markoer', @inaktiv, '2026-10-19T12:00:00.000');`);
    anvendt = await migrer(
      oppgradert.pool,
      filer.filter((f) => f.versjon < BREVHODE)
    );
    await oppgradert.pool
      .request()
      .input('prosjekt', 'p_markoer')
      .input('byggherre', 'Byggherre AS')
      .input('totalentreprenor', 'Bygg AS')
      .input('kontraktsforkortelse', 'K201')
      .execute('koe_drift.sett_kontraktsparter');
    anvendt.push(
      ...(await migrer(
        oppgradert.pool,
        filer.filter((f) => f.versjon < UTEN_ENTRA)
      ))
    );
    await oppgradert.pool.request().batch(`
      DECLARE @tenant uniqueidentifier = '00000000-0000-4000-8000-000000000001',
              @oid uniqueidentifier = NEWID(), @fra_entra uniqueidentifier, @fra_catenda uniqueidentifier;
      INSERT koe.entra_tenant (tenant_id) VALUES (@tenant);
      EXEC koe_drift.registrer_entra_identitet @tenant, @oid, N'', N'Fra Entra', @fra_entra OUTPUT;
      EXEC koe_drift.sett_rolle N'direktoer', NULL;
      EXEC koe_drift.sett_stillingstittel N'Direktør', N'direktoer';
      INSERT koe.hr_kopi (bruker_id, tenant_id, oid, rolle, leder_oid, hentet)
      VALUES (@fra_entra, @tenant, @oid, N'direktoer', NULL, SYSUTCDATETIME());
      EXEC koe.resolve_identity N'catenda', N'https://api.catenda.com', N'cccccccccccccccccccccccccccccccc',
        N'', N'Fra Catenda', @fra_catenda OUTPUT;
      DECLARE @begge uniqueidentifier, @i_bruk uniqueidentifier, @oid2 uniqueidentifier = NEWID(),
              @oid3 uniqueidentifier = NEWID();
      EXEC koe_drift.registrer_entra_identitet @tenant, @oid2, N'', N'Fra begge', @begge OUTPUT;
      EXEC koe_drift.koble_catenda_identitet N'dddddddddddddddddddddddddddddddd', @begge;
      EXEC koe_drift.registrer_entra_identitet @tenant, @oid3, N'', N'Fra Entra i bruk', @i_bruk OUTPUT;
      INSERT koe.app_membership_absences (project_id, user_id, observed_at)
      VALUES (N'p_koblet', @i_bruk, '2026-10-19T12:00:00.000');
      INSERT koe.app_sessions (token_hash, user_id, csrf_token, expires_at, sist_brukt)
      VALUES (REPLICATE(N'1', 64), @fra_entra, REPLICATE(N'a', 43), DATEADD(hour, 1, SYSUTCDATETIME()), SYSUTCDATETIME()),
             (REPLICATE(N'2', 64), @fra_catenda, REPLICATE(N'a', 43), DATEADD(hour, 1, SYSUTCDATETIME()), SYSUTCDATETIME());`);
    stoppet = await migrer(oppgradert.pool, filer).catch((feil: unknown) => feil);
    etterStopp = (
      await oppgradert.pool.request()
        .query(`SELECT (SELECT COUNT(*) FROM koe.app_identities WHERE provider = N'entra') AS entra,
                       (SELECT COUNT(*) FROM koe.hr_kopi) AS hr_kopi,
                       (SELECT COUNT(*) FROM koe.app_sessions) AS sesjoner`)
    ).recordset[0];
    // Avklart: raden som viste til brukeren, er borte før neste forsøk.
    await oppgradert.pool.request().query(
      `DELETE a FROM koe.app_membership_absences a JOIN koe.app_users u ON u.id = a.user_id
        WHERE u.name = N'Fra Entra i bruk'`
    );
    anvendt.push(...(await migrer(oppgradert.pool, filer, lesObjekter())));
  }, 480_000);
  afterAll(async () => {
    await slettAlle(oppgradert, fraTom);
  }, 120_000);

  it('anvender bare filene fra og med grensen', () => {
    const forventet = lesMigrasjoner()
      .filter((f) => f.versjon >= GRENSE)
      .map((f) => f.versjon);
    expect(forventet[0]).toBe(GRENSE);
    // Basen får også de objektene som er endret siden migrasjonene.
    expect(anvendt.filter((a) => !a.endsWith('.sql'))).toEqual(forventet);
  });

  it('gir samme katalog som en base bygget fra tom', async () => {
    expect(await katalog(oppgradert)).toEqual(await katalog(fraTom));
  });

  it('gjør den tomme Catenda-ID-en om til NULL og lar den ekte stå (DL-U10)', async () => {
    const svar = await oppgradert.pool.request().query<{
      project_id: string;
      catenda_project_id: string | null;
      synced_at: Date;
    }>(`SELECT project_id, catenda_project_id, synced_at
          FROM koe.app_membership_sync ORDER BY project_id`);
    expect(
      svar.recordset.map((r) => ({
        ...r,
        catenda_project_id: r.catenda_project_id?.toLowerCase() ?? null,
        synced_at: r.synced_at.toISOString(),
      }))
    ).toEqual([
      {
        project_id: 'p_koblet',
        catenda_project_id: EKTE_ID,
        synced_at: '2026-10-19T13:00:00.000Z',
      },
      { project_id: 'p_markoer', catenda_project_id: null, synced_at: '2026-10-19T12:00:00.000Z' },
    ]);
  });

  it('beholder kontraktspartene ved oppgradering og lar de nye opplysningene stå tomme (LV-U88)', async () => {
    const { recordset } = await oppgradert.pool
      .request()
      .input('prosjekt', 'p_markoer')
      .execute('koe_drift.kontraktsparter');
    expect(recordset[0]).toMatchObject({
      byggherre_navn: 'Byggherre AS',
      totalentreprenor_navn: 'Bygg AS',
      kontraktsforkortelse: 'K201',
      kontraktsnavn: null,
      websak_saksnummer: null,
      byggherre_representant_navn: null,
      byggherre_representant_stilling: null,
      totalentreprenor_representant_navn: null,
      totalentreprenor_representant_stilling: null,
    });
    expect(
      (await oppgradert.pool.request().query('SELECT * FROM koe.kopimottaker')).recordset
    ).toEqual([]);
  });

  it('gir inaktive medlemskap og fravær et hentemerke som er brukt opp før neste henting (#3124)', async () => {
    const { recordset: medlemskap } = await oppgradert.pool.request().query<{
      active: boolean;
      merke: string | null;
    }>(`SELECT active, deaktivert_hentemerke AS merke
          FROM koe.app_project_memberships ORDER BY catenda_subject`);
    expect(medlemskap).toEqual([
      { active: true, merke: null },
      { active: false, merke: expect.any(String) },
    ]);
    const { recordset: fravaer } = await oppgradert.pool.request().query<{
      merke: string;
    }>('SELECT hentemerke_etter AS merke FROM koe.app_membership_absences');
    expect(fravaer).toHaveLength(2);
    const neste = (await hentemerke(oppgradert.pool)).merke;
    for (const { merke } of [medlemskap[1], ...fravaer]) expect(Number(merke)).toBeLessThan(neste);
  });

  it('stopper uten å endre noe når noe viser til en bruker med bare en Entra-identitet (#3197)', () => {
    expect(String((stoppet as Error)?.message)).toMatch(/bare en Entra-identitet er vist til/);
    expect(etterStopp).toEqual({ entra: 3, hr_kopi: 1, sesjoner: 2 });
  });

  it('sletter Entra-identitetene, sesjonene og brukerne uten Catenda-identitet, og beholder resten og tilgangsloggen (#3197)', async () => {
    const svar = await oppgradert.pool.request().query(`
      SELECT u.name, i.provider, (SELECT COUNT(*) FROM koe.app_sessions s WHERE s.user_id = u.id) AS sesjoner
        FROM koe.app_users u LEFT JOIN koe.app_identities i ON i.user_id = u.id
       WHERE u.name LIKE N'Fra %' ORDER BY u.name;
      SELECT COUNT(*) AS n FROM koe.tilgangslogg WHERE hendelse = 'entra_identitet_koblet';`);
    expect(svar.recordsets).toEqual([
      [
        { name: 'Fra Catenda', provider: 'catenda', sesjoner: 1 },
        { name: 'Fra begge', provider: 'catenda', sesjoner: 0 },
      ],
      [{ n: 3 }],
    ]);
  });

  it('fjerner e-posten til brukerne og beholder navnet og medlemskapet (#3372)', async () => {
    const svar = await oppgradert.pool.request().query(`
      SELECT u.*, m.catenda_subject, m.display_name, m.active
        FROM koe.app_users u JOIN koe.app_project_memberships m ON m.user_id = u.id
       WHERE m.catenda_subject = REPLICATE(N'a', 32);
      SELECT COUNT(*) AS n
        FROM sys.system_internals_partition_columns c
        JOIN sys.partitions p ON p.partition_id = c.partition_id
       WHERE c.is_dropped = 1
         AND p.object_id IN (OBJECT_ID(N'koe.app_users'), OBJECT_ID(N'koe.app_project_memberships'));`);
    expect(svar.recordsets).toEqual([
      [
        {
          id: expect.any(String),
          name: 'Aktiv',
          created_at: expect.any(Date),
          catenda_subject: 'a'.repeat(32),
          display_name: 'Aktiv',
          active: true,
        },
      ],
      // En kolonne som er fjernet uten at tabellen er bygget på nytt, står med verdiene på datasidene.
      [{ n: 0 }],
    ]);
  });

  it('beholder prosjektene', async () => {
    const svar = await oppgradert.pool
      .request()
      .query<{ id: string; name: string }>(`SELECT id, name FROM koe.projects ORDER BY id`);
    expect(svar.recordset).toEqual([
      { id: 'p_koblet', name: 'Koblet' },
      { id: 'p_markoer', name: 'Markør' },
    ]);
  });

  it('lar kontraktene fra før stå uten prosjekt (#3244)', async () => {
    const svar = await oppgradert.pool.request().query(
      `SELECT id, organisasjon_id, is_active, samleprosjekt_id, oekonomi_status_ved_registrering
         FROM koe.projects ORDER BY id`
    );
    const fraFoer = {
      organisasjon_id: 'org',
      is_active: true,
      samleprosjekt_id: null,
      oekonomi_status_ved_registrering: null,
    };
    expect(svar.recordset).toEqual([
      { id: 'p_koblet', ...fraFoer },
      { id: 'p_markoer', ...fraFoer },
    ]);
  });

  it('avviser den tomme Catenda-ID-en etter oppgraderingen', async () => {
    const svar = avvisning(
      oppgradert.pool
        .request()
        .input('tom', TOM_ID)
        .query(
          `UPDATE koe.app_membership_sync SET catenda_project_id = @tom WHERE project_id = N'p_koblet'`
        )
    );
    expect(await svar).toBe(547);
  });
});
