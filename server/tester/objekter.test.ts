/**
 * Prosedyrene, funksjonene, triggerne og visningene i `database/objekter/` (DL-U22):
 * formen på filene, rekkefølgen, og at basen får teksten og rettighetene i dem.
 */

import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lesMigrasjoner, migrer } from '../migrering.ts';
import { lesObjekter, type Objekt } from '../objekter.ts';
import { modultekst } from '../sqlleser.ts';
import { slettAlle, SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';
import { kopierMigrertTestbase } from './sqlserver_migrert.ts';

/** `lesObjekter` over en mappe med `filer`. */
function les(filer: Record<string, string>): Objekt[] {
  const mappe = mkdtempSync(join(tmpdir(), 'koe-objekter-'));
  try {
    for (const [navn, tekst] of Object.entries(filer)) writeFileSync(join(mappe, navn), tekst);
    return lesObjekter(mappe);
  } finally {
    rmSync(mappe, { recursive: true, force: true });
  }
}

const PROSEDYRE = 'CREATE OR ALTER PROCEDURE koe_api.a AS SELECT 1 AS n;\n';
const RETT = 'GO\nGRANT EXECUTE ON koe_api.a TO koe_runtime;\n';

describe('filene i database/objekter/', () => {
  it('kontrollsak: prosedyren og rollen leses', () => {
    expect(les({ 'koe_api.a.sql': `-- CREATE i en kommentar.\n${PROSEDYRE}${RETT}` })).toEqual([
      {
        navn: 'koe_api.a',
        filnavn: 'koe_api.a.sql',
        modul: `-- CREATE i en kommentar.\n${PROSEDYRE.trimEnd()}`,
        mottakere: ['koe_runtime'],
      },
    ]);
  });

  it.each([
    ['et annet navn enn filnavnet', { 'koe_api.b.sql': PROSEDYRE }],
    ['et filnavn uten skjema', { 'a.sql': PROSEDYRE }],
    ['CREATE uten OR ALTER', { 'koe_api.a.sql': PROSEDYRE.replace(' OR ALTER', '') }],
    ['en tabell', { 'koe_api.a.sql': 'CREATE TABLE koe_api.a (n int);' }],
    ['en tom fil', { 'koe_api.a.sql': '' }],
    ['en annen sats etter objektet', { 'koe_api.a.sql': `${PROSEDYRE}GO\nDROP TABLE koe.sak;\n` }],
    [
      'to setninger i satsen med rettigheten',
      { 'koe_api.a.sql': `${PROSEDYRE}${RETT}DROP TABLE koe.sak;\n` },
    ],
    [
      'en rettighet på et annet objekt',
      { 'koe_api.a.sql': `${PROSEDYRE}${RETT.replace('koe_api.a', 'koe_api.b')}` },
    ],
  ])('avviser %s', (_, filer) => {
    expect(() => les(filer as Record<string, string>)).toThrow(/^(koe_api\.[ab]|a)\.sql/);
  });

  it('en funksjon kommer etter den den leser, også når kommentaren i den andre nevner den', () => {
    const f = (navn: string, resten: string) =>
      `CREATE OR ALTER FUNCTION koe.${navn}() RETURNS TABLE AS RETURN ${resten};\n`;
    const ordnet = les({
      'koe.a.sql': f('a', 'SELECT n FROM koe.b()'),
      'koe.b.sql': `-- Leses av koe.a.\n${f('b', 'SELECT 1 AS n')}`,
    });
    expect(ordnet.map((o) => o.navn)).toEqual(['koe.b', 'koe.a']);
  });
});

/** Det katalogen sier om objektene utenom ID-er og tidspunkter. */
const KATALOG = {
  moduler: `SELECT CONCAT(SCHEMA_NAME(o.schema_id), N'.', o.name) AS navn, o.type, m.definition,
      m.uses_ansi_nulls, m.uses_quoted_identifier, m.is_schema_bound, m.is_recompiled,
      m.null_on_null_input, m.is_inlineable, m.inline_type,
      USER_NAME(NULLIF(m.execute_as_principal_id, -2)) AS utfoeres_som,
      USER_NAME(o.principal_id) AS eier, OBJECT_NAME(o.parent_object_id) AS tabell
    FROM sys.sql_modules m JOIN sys.objects o ON o.object_id = m.object_id ORDER BY navn`,
  triggere: `SELECT t.name, t.is_disabled, t.is_instead_of_trigger, e.type_desc, e.is_first, e.is_last
    FROM sys.triggers t JOIN sys.trigger_events e ON e.object_id = t.object_id ORDER BY 1, 4`,
  parametre: `SELECT CONCAT(OBJECT_SCHEMA_NAME(p.object_id), N'.', OBJECT_NAME(p.object_id)) AS navn,
      p.parameter_id, p.name, TYPE_NAME(p.user_type_id) AS type, p.max_length, p.precision, p.scale,
      p.is_output, p.is_nullable
    FROM sys.parameters p ORDER BY 1, 2`,
  kolonner: `SELECT CONCAT(OBJECT_SCHEMA_NAME(c.object_id), N'.', OBJECT_NAME(c.object_id)) AS navn,
      c.column_id, c.name, TYPE_NAME(c.user_type_id) AS type, c.max_length, c.is_nullable, c.collation_name
    FROM sys.columns c JOIN sys.sql_modules m ON m.object_id = c.object_id ORDER BY 1, 2`,
  rettigheter: `SELECT CONCAT(OBJECT_SCHEMA_NAME(major_id), N'.', OBJECT_NAME(major_id)) AS navn, minor_id,
      permission_name, state_desc, USER_NAME(grantee_principal_id) AS mottaker, USER_NAME(grantor_principal_id) AS giver
    FROM sys.database_permissions WHERE class = 1 AND major_id > 0 ORDER BY 1, 2, 3, 5`,
};

describe.skipIf(!SQLSERVER_TILKOBLING)('objektene i basen', () => {
  const objekter = lesObjekter();
  const migrasjoner = lesMigrasjoner();
  let base: Testbase;
  const spoer = async <T>(sporring: string) =>
    (await base.pool.request().query<T>(sporring)).recordset;
  const katalogen = async () =>
    Object.fromEntries(
      await Promise.all(
        Object.entries(KATALOG).map(async ([del, sporring]) => [del, await spoer(sporring)])
      )
    ) as Record<keyof typeof KATALOG, Record<string, unknown>[]>;
  const finn = (navn: string) => objekter.find((o) => o.navn === navn)!;
  const LEST = finn('koe_api.migrasjonshistorikk');
  /** `objekter` med `endret` i stedet for objektet med samme navn. */
  const med = (endret: Objekt) => objekter.map((o) => (o.navn === endret.navn ? endret : o));

  beforeAll(async () => {
    base = await kopierMigrertTestbase('objekter', { maks: 4 });
  }, 480_000);
  afterAll(async () => {
    if (base) await slettAlle(base);
  }, 120_000);

  it('hvert objekt har én fil, utenom funksjonene noe er bundet til', async () => {
    const uten_fil = await spoer<{ navn: string }>(
      `SELECT CONCAT(OBJECT_SCHEMA_NAME(m.object_id), N'.', OBJECT_NAME(m.object_id)) AS navn
         FROM sys.sql_modules AS m
        WHERE NOT EXISTS (SELECT 1 FROM sys.sql_expression_dependencies AS d
                           WHERE d.referenced_id = m.object_id AND d.is_schema_bound_reference = 1)
        ORDER BY navn`
    );
    expect(objekter.map((o) => o.navn).sort()).toEqual(uten_fil.map((r) => r.navn).sort());
  });

  it('filene alene gir den samme katalogen når objektene er slettet', async () => {
    const foer = await katalogen();
    expect(foer.moduler.length).toBeGreaterThan(objekter.length);
    for (const o of objekter) {
      const art = /CREATE\s+OR\s+ALTER\s+(\w+)/.exec(o.modul)![1];
      await base.pool.request().batch(`DROP ${art} ${o.navn};`);
    }
    expect((await katalogen()).moduler.length).toBe(foer.moduler.length - objekter.length);

    const anvendt = await migrer(base.pool, migrasjoner, objekter);

    expect(anvendt.sort()).toEqual(objekter.map((o) => o.filnavn).sort());
    const medLiktHode = (k: typeof foer) => ({
      ...k,
      moduler: k.moduler.map((m) => ({ ...m, definition: modultekst(String(m.definition)) })),
    });
    expect(medLiktHode(await katalogen())).toEqual(medLiktHode(foer));
  }, 240_000);

  it('en base som har teksten i filene, røres ikke', async () => {
    expect(await migrer(base.pool, migrasjoner, objekter)).toEqual([]);
  });

  it('bare den endrede prosedyren anvendes, og rettigheten på den består', async () => {
    const endret = {
      ...LEST,
      modul: LEST.modul.replace('ORDER BY versjon', 'ORDER BY versjon DESC'),
    };
    const rett = (await katalogen()).rettigheter;

    expect(await migrer(base.pool, migrasjoner, med(endret))).toEqual([LEST.filnavn]);

    const [nyeste] = await spoer<{ versjon: string }>(`EXEC ${LEST.navn}`);
    expect(nyeste.versjon).toBe(migrasjoner.at(-1)!.versjon);
    expect((await katalogen()).rettigheter).toEqual(rett);
    expect(await migrer(base.pool, migrasjoner, objekter)).toEqual([LEST.filnavn]);
  });

  it('en rettighet som mangler, blir gitt', async () => {
    const foer = (await katalogen()).rettigheter;
    await base.pool.request().batch(`REVOKE EXECUTE ON ${LEST.navn} FROM koe_runtime;`);
    expect(await migrer(base.pool, migrasjoner, objekter)).toEqual([LEST.filnavn]);
    expect((await katalogen()).rettigheter).toEqual(foer);
  });

  it('en rettighet som ikke står i fila, blir tatt bort', async () => {
    const foer = (await katalogen()).rettigheter;
    await base.pool.request().batch(`GRANT EXECUTE ON ${LEST.navn} TO koe_driftsrolle;`);
    expect(await migrer(base.pool, migrasjoner, objekter)).toEqual([LEST.filnavn]);
    expect((await katalogen()).rettigheter).toEqual(foer);
  });

  it('et objekt uten fil blir slettet, også det som blir fritt når et annet er slettet', async () => {
    const foer = await katalogen();
    for (const sats of [
      'CREATE FUNCTION koe.prove_b() RETURNS TABLE WITH SCHEMABINDING AS RETURN SELECT 1 AS n;',
      'CREATE FUNCTION koe.prove_a() RETURNS TABLE WITH SCHEMABINDING AS RETURN SELECT n FROM koe.prove_b();',
    ])
      await base.pool.request().batch(sats);
    expect(await migrer(base.pool, migrasjoner, objekter)).toEqual([
      'koe.prove_a.sql',
      'koe.prove_b.sql',
    ]);
    expect(await katalogen()).toEqual(foer);
  });

  it('en trigger som får et nytt navn, erstatter den gamle', async () => {
    const gammel = finn('koe.hendelse_uforanderlig');
    const navn = 'koe.hendelse_ny';
    const ny = {
      ...gammel,
      navn,
      filnavn: `${navn}.sql`,
      modul: gammel.modul.replace(gammel.navn, navn),
    };
    const nye = objekter.map((o) => (o === gammel ? ny : o));
    expect(await migrer(base.pool, migrasjoner, nye)).toEqual([gammel.filnavn, ny.filnavn]);
    expect(await migrer(base.pool, migrasjoner, objekter)).toEqual([ny.filnavn, gammel.filnavn]);
  });

  it('feiler én fil, er ingen av dem anvendt, heller ikke migrasjonen, og filen er nevnt', async () => {
    const foer = await katalogen();
    const lest = { ...LEST, modul: LEST.modul.replace('ORDER BY versjon', '') };
    const feil = { ...finn('koe_drift.kontraktsoversikt'), modul: 'CREATE OR ALTER PROCEDURE' };
    const ny = {
      versjon: '20980101000000',
      filnavn: '20980101000000_ny.sql',
      sha256: '0'.repeat(64),
      satser: ['CREATE TABLE koe.prove (n int);'],
    };
    await expect(migrer(base.pool, [...migrasjoner, ny], [lest, feil])).rejects.toThrow(
      new RegExp(`^${feil.filnavn}, sats 1: .* Ingenting er lagret\\.$`)
    );
    expect(await katalogen()).toEqual(foer);
    expect(await spoer(`SELECT OBJECT_ID(N'koe.prove') AS id`)).toEqual([{ id: null }]);
    expect((await spoer<{ versjon: string }>(`EXEC ${LEST.navn}`)).at(-1)!.versjon).toBe(
      migrasjoner.at(-1)!.versjon
    );
  });

  it('en eldre versjon legger ikke sin tekst i en base med en nyere migrasjon (DL-U22)', async () => {
    await base.pool.request().query(
      `INSERT koe_migrering.historikk (versjon, filnavn, sha256)
       VALUES ('20990101000000', N'20990101000000_senere_tillegg.sql', REPLICATE('0', 64))`
    );
    const eldre = { ...LEST, modul: LEST.modul.replace('ORDER BY versjon', '') };
    expect(await migrer(base.pool, migrasjoner, med(eldre))).toEqual([]);
  });
});
