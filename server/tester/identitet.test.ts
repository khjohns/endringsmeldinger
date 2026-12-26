/**
 * Identiteten og tabellene i den første migrasjonen (#53, del 1), i en base
 * bygget fra `database/migrasjoner/`. Kildene er sikkerhetsinvariantene i
 * CLAUDE.md (én brukerrad per person, samme issuer og normaliserte subjekt,
 * ingen default for prosjekt, fail-closed), SQ-20 og SQ-21 i
 * `docs/prove-azuresql-2026-10-11.md`, og DL-U3 for tidspunktene. Krever
 * `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { CATENDA } from '../catenda.ts';
import { opprettMigrertTestbase } from './sqlserver_migrert.ts';
import { feilnummer, sql, SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';

const IKKE_NORMALISERT = 52022;
const CHECK_BRUDD = 547;
const INGEN_RETT = 229;

const subjekt = () => randomBytes(16).toString('hex');

describe.skipIf(!SQLSERVER_TILKOBLING)('identiteten i SQL Server', () => {
  let base: Testbase;

  beforeAll(async () => {
    base = await opprettMigrertTestbase('identitet', { maks: 24 });
    await base.pool.request().batch(`
      CREATE USER koe_runtime_prove WITHOUT LOGIN;
      ALTER ROLE koe_runtime ADD MEMBER koe_runtime_prove;`);
  }, 240_000);
  afterAll(async () => {
    await base?.slett();
  }, 60_000);

  function catendaIdentitet(s: string | null, navn = '', bruker?: string) {
    const r = base.pool
      .request()
      .input('subjekt', sql.NVarChar(400), s)
      .input('navn', sql.NVarChar(400), navn)
      .output('bruker', sql.UniqueIdentifier);
    if (!bruker) return r.execute('koe_api.catenda_identitet');
    return r.query(
      `EXECUTE AS USER = '${bruker}';
       BEGIN TRY EXEC koe_api.catenda_identitet @subjekt, @navn, @bruker OUTPUT; END TRY
       BEGIN CATCH REVERT; THROW; END CATCH;
       REVERT;`
    );
  }

  async function antall(s: string) {
    const svar = await base.pool
      .request()
      .input('s', sql.NVarChar(400), s)
      .query<{
        identiteter: number;
        brukere: number;
      }>(
        `SELECT COUNT(*) AS identiteter, COUNT(DISTINCT user_id) AS brukere
         FROM koe.app_identities WHERE subject = @s`
      );
    return svar.recordset[0];
  }

  it('tjue samtidige oppslag av et nytt subjekt gir én bruker og én identitet (SQ-20)', async () => {
    const s = subjekt();
    const svar = await Promise.all(Array.from({ length: 20 }, () => catendaIdentitet(s)));
    expect(new Set(svar.map((r) => String(r.output.bruker).toLowerCase())).size).toBe(1);
    expect(await antall(s)).toEqual({ identiteter: 1, brukere: 1 });
  });

  it('et oppslag mens et annet med samme subjekt er åpent, venter og gir samme bruker (SQ-20)', async () => {
    const s = subjekt();
    const tx = new sql.Transaction(base.pool);
    await tx.begin();
    const foerste = await new sql.Request(tx)
      .input('subjekt', sql.NVarChar(400), s)
      .input('navn', sql.NVarChar(400), '')
      .output('bruker', sql.UniqueIdentifier)
      .execute('koe_api.catenda_identitet');
    const andre = catendaIdentitet(s);
    await new Promise((ok) => setTimeout(ok, 500));
    await tx.commit();
    const svar = await andre;
    expect(String(svar.output.bruker).toLowerCase()).toBe(
      String(foerste.output.bruker).toLowerCase()
    );
    expect(await antall(s)).toEqual({ identiteter: 1, brukere: 1 });
  });

  it('en Catenda-identitet får issueren https://api.catenda.com', async () => {
    const s = subjekt();
    await catendaIdentitet(s);
    const svar = await base.pool
      .request()
      .input('s', sql.NVarChar(400), s)
      .query('SELECT provider, issuer FROM koe.app_identities WHERE subject = @s');
    expect(svar.recordset).toEqual([{ provider: 'catenda', issuer: 'https://api.catenda.com' }]);
  });

  // Kilde: sikkerhetsinvariantene i CLAUDE.md: hver vei inn løser identiteten gjennom
  // `koe.resolve_identity`, så samme person har én brukerrad (#3197).
  it('bare koe.resolve_identity skriver brukerne og identitetene', async () => {
    const svar = await base.pool.request().query<{ navn: string; definisjon: string }>(
      `SELECT OBJECT_SCHEMA_NAME(object_id) + N'.' + OBJECT_NAME(object_id) AS navn,
              definition AS definisjon FROM sys.sql_modules`
    );
    const SKRIVER =
      /\b(INSERT(\s+INTO)?|UPDATE|MERGE(\s+INTO)?|DELETE(\s+FROM)?)\s+koe\.app_(users|identities)\b/i;
    expect(svar.recordset.filter((m) => SKRIVER.test(m.definisjon)).map((m) => m.navn)).toEqual([
      'koe.resolve_identity',
    ]);
  });

  it('basen godtar bare Catenda som leverandør, og ingen Entra- eller HR-tabell finnes (#3197)', async () => {
    const issuer = 'https://login.microsoftonline.com/00000000-0000-4000-8000-000000000001/v2.0';
    const feil = await base.pool
      .request()
      .input('issuer', issuer)
      .input('subjekt', randomUUID())
      .query(
        "DECLARE @u uniqueidentifier; EXEC koe.resolve_identity N'entra', @issuer, @subjekt, N'', @u OUTPUT;"
      )
      .then(
        () => undefined,
        (e: unknown) => e
      );
    expect(String((feil as Error)?.message)).toContain('app_identities_provider');
    const tabeller = await base.pool
      .request()
      .query(
        "SELECT name FROM sys.tables WHERE name IN (N'hr_kopi', N'rolle', N'stillingstittel', N'entra_tenant')"
      );
    expect(tabeller.recordset).toEqual([]);
  });

  // Kilde: sikkerhetsinvariantene i CLAUDE.md: samme issuer og samme normaliserte subjekt for
  // en Catenda-identitet. Modulene som nevner provideren, er en lukket liste, så en ny vei inn
  // må tas med her, og hver bruker issueren `CATENDA` i serveren og formen på subjektet (#2765).
  it('hver modul som nevner Catenda-provideren, bruker samme issuer og samme form på subjektet', async () => {
    const svar = await base.pool.request().query<{ navn: string; definisjon: string }>(
      `SELECT OBJECT_SCHEMA_NAME(object_id) + N'.' + OBJECT_NAME(object_id) AS navn,
              definition AS definisjon
         FROM sys.sql_modules WHERE definition LIKE N'%N''catenda''%' ORDER BY navn`
    );
    expect(svar.recordset.map((m) => m.navn)).toEqual([
      'koe.kan_godkjenne',
      'koe_api.catenda_identitet',
      'koe_api.deaktiver_ved_innlogging',
      'koe_api.synkroniser_medlemskap',
      'koe_api.teamtilhoerighet',
    ]);
    const FORM =
      /(@?\w+) IS NULL OR DATALENGTH\(\1\) <> 64\s+OR \1 COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%\[\^0-9a-f\]%'/;
    for (const { navn, definisjon } of svar.recordset) {
      const issuere = [
        ...definisjon.matchAll(/N'catenda'(?:,\s*|\s+AND\s+(?:\w+\.)?issuer\s*=\s*)N'([^']*)'/g),
      ].map((t) => t[1]);
      expect(issuere.length, navn).toBeGreaterThan(0);
      expect(new Set(issuere), navn).toEqual(new Set([CATENDA]));
      // De leser det lagrede subjektet og tar ikke imot noe subjekt (DL-U21, GFK-U34).
      if (!['koe_api.teamtilhoerighet', 'koe.kan_godkjenne'].includes(navn))
        expect(definisjon, navn).toMatch(FORM);
    }
  });

  it('basen har ingen kolonne og ingen parameter for e-posten til en bruker (#3372)', async () => {
    const svar = await base.pool.request().query<{ navn: string }>(
      `SELECT CONCAT(OBJECT_SCHEMA_NAME(o.object_id), N'.', o.name, N'.', x.name) AS navn
         FROM sys.objects o
         JOIN (SELECT object_id, name FROM sys.columns
               UNION ALL SELECT object_id, name FROM sys.parameters) x ON x.object_id = o.object_id
        WHERE o.is_ms_shipped = 0 AND (x.name LIKE N'%mail%' OR x.name LIKE N'%epost%')`
    );
    // Kontaktopplysningen for parten, ikke for en bruker.
    expect(svar.recordset.map((r) => r.navn)).toEqual(['koe.partsopplysninger.epost']);
  });

  it('et tomt navn skriver ikke over det som står', async () => {
    const s = subjekt();
    const { output } = await catendaIdentitet(s, 'Navn');
    await catendaIdentitet(s, '');
    const svar = await base.pool
      .request()
      .input('id', sql.UniqueIdentifier, output.bruker)
      .query('SELECT name FROM koe.app_users WHERE id = @id');
    expect(svar.recordset).toEqual([{ name: 'Navn' }]);
  });

  it.each([
    ['store bokstaver', subjekt().toUpperCase()],
    ['UUID med bindestreker', '0123abcd-0123-abcd-0123-0123456789ab'],
    ['31 tegn', subjekt().slice(1)],
    ['33 tegn', subjekt() + 'a'],
    ['mellomrom til slutt', subjekt().slice(1) + ' '],
    ['et annet tegn', subjekt().slice(1) + 'g'],
    ['tomt', ''],
    ['NULL', null],
  ])('den smale inngangen avviser subjektet med %s, og skriver ingenting (SQ-21)', async (_, s) => {
    const foer = await base.pool
      .request()
      .query<{ n: number }>('SELECT COUNT(*) AS n FROM koe.app_users');
    const feil = await catendaIdentitet(s).catch((f: unknown) => f);
    expect(feilnummer(feil)).toBe(IKKE_NORMALISERT);
    const etter = await base.pool
      .request()
      .query<{ n: number }>('SELECT COUNT(*) AS n FROM koe.app_users');
    expect(etter.recordset[0].n).toBe(foer.recordset[0].n);
  });

  it('kontrollsaken: den smale inngangen godtar catenda_id()-formen', async () => {
    await expect(catendaIdentitet(subjekt())).resolves.toBeDefined();
  });

  // Mellomrom til slutt avvises av prosedyren før oppslaget (#566); kontrollen i
  // tabellen prøves med INSERT i `mellomrom.test.ts`.
  it.each([
    [
      'et subjekt med store bokstaver',
      'https://api.catenda.com',
      subjekt().toUpperCase(),
      CHECK_BRUDD,
    ],
    ['en annen issuer', 'https://api.catenda.com/', subjekt(), CHECK_BRUDD],
    ['issueren i store bokstaver', 'HTTPS://API.CATENDA.COM', subjekt(), CHECK_BRUDD],
    ['et mellomrom etter issueren', 'https://api.catenda.com ', subjekt(), IKKE_NORMALISERT],
  ])('basen avviser en Catenda-identitet med %s, også fra eieren', async (_, issuer, s, nummer) => {
    const feil = await base.pool
      .request()
      .input('provider', sql.NVarChar(16), 'catenda')
      .input('issuer', sql.NVarChar(400), issuer)
      .input('subject', sql.NVarChar(400), s)
      .input('name', sql.NVarChar(400), '')
      .output('user_id', sql.UniqueIdentifier)
      .execute('koe.resolve_identity')
      .catch((f: unknown) => f);
    expect(feilnummer(feil)).toBe(nummer);
  });

  it('kjøretiden kan kalle den smale inngangen', async () => {
    const s = subjekt();
    await catendaIdentitet(s, '', 'koe_runtime_prove');
    expect(await antall(s)).toEqual({ identiteter: 1, brukere: 1 });
  });

  it.each([
    [
      'den generelle prosedyren',
      "DECLARE @u uniqueidentifier; EXEC koe.resolve_identity N'catenda', N'x', N'y', N'', @u OUTPUT;",
    ],
    ['brukerne', 'SELECT * FROM koe.app_users;'],
    ['identitetene', 'SELECT * FROM koe.app_identities;'],
    ['medlemskapet', 'SELECT * FROM koe.app_project_memberships;'],
    ['kontraktsteamene', 'SELECT * FROM koe.catenda_contract_teams;'],
    ['historikken', 'SELECT * FROM koe_migrering.historikk;'],
    ['å skrive en bruker', "INSERT koe.app_users (id, name) VALUES (NEWID(), N'');"],
  ])('kjøretiden avvises ved %s (229)', async (_, setning) => {
    const feil = await base.pool
      .request()
      .batch(
        `EXECUTE AS USER = 'koe_runtime_prove';
         BEGIN TRY ${setning} END TRY BEGIN CATCH REVERT; THROW; END CATCH;
         REVERT;`
      )
      .catch((f: unknown) => f);
    expect(feilnummer(feil)).toBe(INGEN_RETT);
  });

  describe('katalogen', () => {
    it('ingen kolonne for prosjekt har en standardverdi', async () => {
      const svar = await base.pool.request().query<{ kolonne: string; har_default: boolean }>(
        `SELECT CONCAT(OBJECT_SCHEMA_NAME(c.object_id), N'.', OBJECT_NAME(c.object_id), N'.', c.name) AS kolonne,
                CAST(IIF(c.default_object_id <> 0, 1, 0) AS bit) AS har_default
           FROM sys.columns c JOIN sys.tables t ON t.object_id = c.object_id
          WHERE c.name IN (N'project_id', N'prosjekt_id', N'internal_project_id')`
      );
      expect(svar.recordset.map((r) => r.kolonne).sort()).toEqual([
        'koe.app_membership_absences.project_id',
        'koe.app_membership_sync.project_id',
        'koe.app_project_memberships.project_id',
        'koe.brevdokument.prosjekt_id',
        'koe.brevlesing.prosjekt_id',
        'koe.catenda_contract_teams.internal_project_id',
        'koe.catenda_project_configs.internal_project_id',
        'koe.dagmulktsats.prosjekt_id',
        'koe.godkjenningshandling.prosjekt_id',
        'koe.godkjenningspakke.prosjekt_id',
        'koe.godkjenningssteg.prosjekt_id',
        'koe.hendelse.prosjekt_id',
        'koe.innkommende_behandling.prosjekt_id',
        'koe.jobb.prosjekt_id',
        'koe.kjernebuffer.prosjekt_id',
        'koe.kontraktsfrist.prosjekt_id',
        'koe.kontraktsparter.prosjekt_id',
        'koe.kontraktssum.prosjekt_id',
        'koe.kopimottaker.prosjekt_id',
        'koe.kvittering.prosjekt_id',
        'koe.leveringskvittering.prosjekt_id',
        'koe.leveringsoppdrag.prosjekt_id',
        'koe.notat.prosjekt_id',
        'koe.partsopplysninger.prosjekt_id',
        'koe.prosjekt_med_brev.prosjekt_id',
        'koe.prosjekt_med_saker.prosjekt_id',
        'koe.sak_aapen.prosjekt_id',
        'koe.sak_catenda_topic.prosjekt_id',
        'koe.sak_kode.prosjekt_id',
        'koe.sak_metadata.prosjekt_id',
        'koe.sakrelasjon.prosjekt_id',
        'koe.saksantall.prosjekt_id',
        'koe.teamhenting.prosjekt_id',
        'koe.teamliste.prosjekt_id',
        'koe.teammedlem.prosjekt_id',
        'koe.tilgangslogg.prosjekt_id',
        'koe.vedlegg.prosjekt_id',
        'koe.vedlegg_uten_sak.prosjekt_id',
        'koe.vedleggskvittering.prosjekt_id',
        'koe.webhookstatus.prosjekt_id',
      ]);
      expect(svar.recordset.filter((r) => r.har_default)).toEqual([]);
      const pk = await base.pool.request().query<{ har_default: boolean }>(
        `SELECT CAST(IIF(default_object_id <> 0, 1, 0) AS bit) AS har_default
           FROM sys.columns WHERE object_id = OBJECT_ID(N'koe.projects') AND name = N'id'`
      );
      expect(pk.recordset).toEqual([{ har_default: false }]);
    });

    // Uten standard: tidspunktet kjernen regnet brevet med, som serveren setter,
    // endringstidspunktet til et notat, som er tomt til notatet endres, og
    // tidspunktet og innloggingen til økta som `koe_api.skrivetidspunkt` fører,
    // når medlemslisten ble hentet, som kalleren oppgir (DL-U7), når et
    // medlemskap ble gjort inaktivt, som er tomt for et aktivt medlemskap (DL-U8),
    // når innloggingens liste ble hentet, som kalleren oppgir (DL-U9), og når en
    // sesjon eller et innloggingsforsøk utløper, som prosedyren regner ut (#656),
    // når prosjektet ble hentet fra økonomisystemet, som er tomt uten kobling (#3244),
    // og når sesjonen sist ble brukt, som prosedyrene setter (#2499).
    // En kalenderdato fra kontrakten er ikke et tidspunkt (DL-U3 gjelder tidspunktene).
    const DATOER = ['koe.kontraktsfrist.dato'];
    const UTEN_STANDARD = [
      'koe.app_membership_absences.observed_at',
      'koe.app_membership_sync.synced_at',
      'koe.app_oauth_attempts.expires_at',
      'koe.app_project_memberships.deactivated_at',
      'koe.app_sessions.expires_at',
      'koe.app_sessions.sist_brukt',
      'koe.arbeidslease.utloeper',
      'koe.hendelse.tidsstempel',
      'koe.jobb.lease_startet',
      'koe.jobb.lease_utloeper',
      'koe.jobbforsoek.avsluttet',
      'koe.jobbforsoek.startet',
      'koe.notat.endret',
      'koe.samleprosjekt.oekonomi_hentet',
      'koe.skrivetidspunkt.innlogget',
      'koe.skrivetidspunkt.tidspunkt',
      'koe.teamhenting.forsoekt',
      'koe.teamliste.hentet',
    ];

    it('hvert tidspunkt er datetime2(3), og en standard er SYSUTCDATETIME() kuttet til millisekunder (DL-U3, #778 punkt 7)', async () => {
      const svar = await base.pool.request().query<{
        kolonne: string;
        type: string;
        scale: number;
        standard: string | null;
      }>(
        `SELECT CONCAT(OBJECT_SCHEMA_NAME(c.object_id), N'.', OBJECT_NAME(c.object_id), N'.', c.name) AS kolonne,
                TYPE_NAME(c.user_type_id) AS type, c.scale, d.definition AS standard
           FROM sys.columns c JOIN sys.tables t ON t.object_id = c.object_id
           LEFT JOIN sys.default_constraints d ON d.object_id = c.default_object_id
          WHERE TYPE_NAME(c.user_type_id) IN (N'datetime2', N'datetimeoffset', N'datetime', N'smalldatetime', N'date', N'time')`
      );
      expect(svar.recordset.length).toBeGreaterThan(0);
      const datoer = svar.recordset.filter((r) => DATOER.includes(r.kolonne));
      expect(datoer.map((r) => [r.kolonne, r.type, r.standard])).toEqual(
        DATOER.map((k) => [k, 'date', null])
      );
      const tidspunkter = svar.recordset.filter((r) => !DATOER.includes(r.kolonne));
      expect(tidspunkter.filter((r) => r.type !== 'datetime2' || r.scale !== 3)).toEqual([]);
      expect(
        tidspunkter
          .filter((r) => r.standard === null)
          .map((r) => r.kolonne)
          .sort()
      ).toEqual(UTEN_STANDARD);
      expect(
        tidspunkter.filter(
          (r) => r.standard !== null && r.standard !== '(datetrunc(millisecond,sysutcdatetime()))'
        )
      ).toEqual([]);
    });

    it('identiteten er unik på provider, issuer og subjekt', async () => {
      const svar = await base.pool.request().query<{ kolonner: string }>(
        `SELECT STRING_AGG(COL_NAME(ic.object_id, ic.column_id), N',') WITHIN GROUP (ORDER BY ic.key_ordinal) AS kolonner
           FROM sys.indexes i JOIN sys.index_columns ic ON ic.object_id = i.object_id AND ic.index_id = i.index_id
          WHERE i.object_id = OBJECT_ID(N'koe.app_identities') AND i.is_unique = 1 AND i.is_primary_key = 0
          GROUP BY i.index_id`
      );
      expect(svar.recordset).toEqual([{ kolonner: 'provider,issuer,subject' }]);
    });
  });
});
