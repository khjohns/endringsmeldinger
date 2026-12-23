/**
 * Kommandolinjeverktøyet for migreringsrunneren (`server/migrer.ts`, #2683),
 * kjørt som egen prosess. Kildene er kravene i #2683: tilkoblingen tas fra
 * miljøet, anvendte filer skrives ut, en avvisning eller feil gir en kode som
 * ikke er null, og tilkoblingsstrengen eller et token når aldri loggen.
 * Testene mot basen krever `KOE_SQLSERVER_TILKOBLING`.
 */

import { spawn, type ChildProcess } from 'node:child_process';
import { once } from 'node:events';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { createServer } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { afterAll, afterEach, describe, expect, it } from 'vitest';
import {
  opprettKjoeretid,
  opprettTestbase,
  slettAlle,
  SQLSERVER_TILKOBLING,
  type Testbase,
} from './sqlserver.ts';

const ROT = fileURLToPath(new URL('../../', import.meta.url));
const SKRIPT = join(ROT, 'server', 'migrer.ts');

const mapper: string[] = [];

function lagMappe(filer: Record<string, string>): string {
  const m = mkdtempSync(join(tmpdir(), 'koe-migrer-cli-'));
  mapper.push(m);
  for (const [navn, tekst] of Object.entries(filer)) writeFileSync(join(m, navn), tekst);
  return m;
}

afterAll(() => {
  for (const m of mapper) rmSync(m, { recursive: true, force: true });
});

/** Miljøet uten egne database- og oppsettvariabler, så bare det testen setter, gjelder. */
const rentMiljoe = (tillegg: Record<string, string> = {}): NodeJS.ProcessEnv => ({
  ...Object.fromEntries(
    Object.entries(process.env).filter(([k]) => !/^(CATENDA_|KOE_|AUTH_|AZURE_)/.test(k))
  ),
  ...tillegg,
});

interface Prosess {
  barn: ChildProcess;
  stdout: () => string;
  stderr: () => string;
  utdata: () => string;
  avsluttet: Promise<{ kode: number | null; signal: NodeJS.Signals | null }>;
}

const startet = new Set<Prosess>();

afterEach(async () => {
  for (const { barn } of startet)
    if (barn.exitCode === null && barn.signalCode === null) barn.kill('SIGKILL');
  await Promise.all([...startet].map((p) => p.avsluttet));
  startet.clear();
});

function kjoer(argumenter: string[], miljoe: NodeJS.ProcessEnv): Prosess {
  const barn = spawn(process.execPath, [SKRIPT, ...argumenter], { env: miljoe, stdio: 'pipe' });
  let stdout = '';
  let stderr = '';
  barn.stdout!.on('data', (d) => (stdout += d));
  barn.stderr!.on('data', (d) => (stderr += d));
  const avsluttet = once(barn, 'close').then(([kode, signal]) => ({ kode, signal }));
  const p = {
    barn,
    stdout: () => stdout,
    stderr: () => stderr,
    utdata: () => stdout + stderr,
    avsluttet,
  };
  startet.add(p);
  return p;
}

function logglinjer(tekst: string): Record<string, unknown>[] {
  return tekst
    .split('\n')
    .map((l) => l.trim())
    .filter(Boolean)
    .map((l) => JSON.parse(l) as Record<string, unknown>);
}

/** En lokal TCP-port uten lytter, så tilkoblingsforsøket avvises raskt med ECONNREFUSED. */
async function stengtPort(): Promise<number> {
  const server = createServer();
  await new Promise<void>((ok) => server.listen(0, '127.0.0.1', ok));
  const { port } = server.address() as { port: number };
  await new Promise<void>((ok) => server.close(() => ok()));
  return port;
}

describe('kommandolinjeverktøyet uten SQL Server (#2683)', () => {
  it('avslutter med kode 1 når KOE_MIGRERING_TILKOBLING mangler', async () => {
    const p = kjoer([], rentMiljoe());
    expect((await p.avsluttet).kode).toBe(1);
    expect(p.utdata()).toContain('KOE_MIGRERING_TILKOBLING er ikke satt');
  }, 30_000);

  it('avslutter med kode 1 når flere enn ett argument oppgis', async () => {
    const p = kjoer(['a', 'b'], rentMiljoe({ KOE_MIGRERING_TILKOBLING: 'Server=127.0.0.1,1' }));
    expect((await p.avsluttet).kode).toBe(1);
    expect(p.utdata()).toContain('For mange argumenter til migreringsverktøyet');
  }, 30_000);

  it('avviser en ugyldig migrasjonsfil før tilkoblingen åpnes', async () => {
    const m = lagMappe({ 'ugyldig.txt': 'SELECT 1' });
    const hemmelighet = 'HemmeligPassordSomIkkeSkalLogges99';
    const p = kjoer(
      [m],
      rentMiljoe({
        KOE_MIGRERING_TILKOBLING: `Server=127.0.0.1,1;Database=koe;User Id=sa;Password=${hemmelighet}`,
      })
    );
    expect((await p.avsluttet).kode).toBe(1);
    const linje = logglinjer(p.utdata()).find((l) => l.sted === 'Migrasjonsfilene ble avvist');
    expect(linje).toMatchObject({
      nivaa: 'warn',
      aarsak: expect.stringContaining('ugyldig.txt har ikke endelsen .sql.'),
    });
    expect(p.utdata()).not.toContain(hemmelighet);
  }, 30_000);

  it('lekker verken tilkoblingsstrengen eller passordet når tilkoblingen feiler', async () => {
    const m = lagMappe({ '20260101000000_a.sql': 'SELECT 1' });
    const port = await stengtPort();
    const hemmelighet = 'HemmeligTokenEllerPassord42';
    const tilkobling = `Server=127.0.0.1,${port};Database=koe;User Id=migrering;Password=${hemmelighet};Encrypt=false;Connection Timeout=2`;
    const p = kjoer(
      [m],
      rentMiljoe({ APP_ENV: 'development', KOE_MIGRERING_TILKOBLING: tilkobling })
    );
    expect((await p.avsluttet).kode).toBe(1);
    const linje = logglinjer(p.utdata()).find((l) => l.sted === 'Migreringen feilet');
    expect(linje).toMatchObject({ nivaa: 'error', feilklasse: expect.any(String) });
    expect(p.utdata()).not.toContain(hemmelighet);
    expect(p.utdata()).not.toContain(tilkobling);
  }, 30_000);

  it('avviser en ukryptert forbindelse utenfor development uten å logge strengen (#1807)', async () => {
    const m = lagMappe({ '20260101000000_a.sql': 'SELECT 1' });
    const hemmelighet = 'HemmeligUkryptert55';
    const tilkobling = `Server=127.0.0.1,1;Database=koe;User Id=migrering;Password=${hemmelighet};Encrypt=false`;
    const p = kjoer(
      [m],
      rentMiljoe({ APP_ENV: 'production', KOE_MIGRERING_TILKOBLING: tilkobling })
    );
    expect((await p.avsluttet).kode).toBe(1);
    const linje = logglinjer(p.utdata()).find((l) => l.nivaa === 'warn');
    expect(linje).toMatchObject({ hindringer: ['Encrypt'] });
    expect(p.utdata()).not.toContain(hemmelighet);
  }, 30_000);

  describe('ved en utrulling (#3335)', () => {
    const TJENER = 'sql-koe-test.database.windows.net';
    const hemmelighet = 'HemmeligUtrulling31';
    const kjoerUtrulling = (tilkobling: string, tillegg: Record<string, string> = {}) =>
      kjoer(
        ['--utrulling', lagMappe({ '20260101000000_a.sql': 'SELECT 1' })],
        rentMiljoe({
          SQL_SERVER_FQDN: TJENER,
          SQL_DATABASE: 'koe',
          KOE_MIGRERING_TILKOBLING: `${tilkobling};User Id=migrering;Password=${hemmelighet};Encrypt=false`,
          ...tillegg,
        })
      );

    it.each([
      ['en annen base', `Server=tcp:${TJENER},1433;Database=koe-prod`, TJENER, 'koe-prod'],
      [
        'en annen tjener',
        'Data Source=sql-prod.database.windows.net;Initial Catalog=koe',
        'sql-prod.database.windows.net',
        'koe',
      ],
      ['en annen port', `Server=${TJENER},1434;Database=koe`, `${TJENER},1434`, 'koe'],
      ['ingen base', `Server=${TJENER}`, TJENER, ''],
    ])(
      'stopper før tilkoblingen når strengen går til %s',
      async (_, tilkobling, tjener, base) => {
        const p = kjoerUtrulling(tilkobling);
        expect((await p.avsluttet).kode).toBe(1);
        const linjer = logglinjer(p.utdata());
        expect(linjer).toHaveLength(1);
        expect(linjer[0]).toMatchObject({
          nivaa: 'warn',
          sted: 'KOE_MIGRERING_TILKOBLING går til en annen base enn den som rulles ut',
          tjener,
          base,
          ventet_tjener: TJENER,
          ventet_base: 'koe',
        });
        expect(p.utdata()).not.toContain(hemmelighet);
      },
      30_000
    );

    it.each([
      ['basen', `Server=${TJENER};Database=koe Password=${hemmelighet}`],
      ['tjeneren', `Server=;Password=${hemmelighet};Database=koe`],
    ])(
      'skriver ikke passordet når en skrivefeil gjør det til en del av %s',
      async (_, tilkobling) => {
        const p = kjoerUtrulling(tilkobling);
        expect((await p.avsluttet).kode).toBe(1);
        expect(p.utdata()).toContain('går til en annen base enn den som rulles ut');
        expect(p.utdata()).not.toContain(hemmelighet);
      },
      30_000
    );

    it('stopper når tjeneren og basen som rulles ut, ikke er kjent', async () => {
      const p = kjoerUtrulling(`Server=${TJENER};Database=koe`, { SQL_SERVER_FQDN: '' });
      expect((await p.avsluttet).kode).toBe(1);
      expect(logglinjer(p.utdata()).map((l) => l.sted)).toEqual([
        'SQL_SERVER_FQDN og SQL_DATABASE må være satt ved en utrulling',
      ]);
    }, 30_000);

    // Den ukrypterte forbindelsen avvises etter kontrollen, så testen kobler ikke til noe.
    it('skriver tjeneren og basen og går videre når strengen går til basen som rulles ut', async () => {
      const p = kjoerUtrulling(`Server=tcp:${TJENER.toUpperCase()},1433;Database=KOE`);
      expect((await p.avsluttet).kode).toBe(1);
      const linjer = logglinjer(p.utdata());
      expect(linjer[0]).toMatchObject({
        nivaa: 'info',
        sted: 'Migrerer basen som rulles ut',
        tjener: TJENER.toUpperCase(),
        base: 'KOE',
      });
      expect(linjer[1]).toMatchObject({ sted: 'Forbindelsen til SQL Server er ikke sikret' });
      expect(p.utdata()).not.toContain(hemmelighet);
    }, 30_000);
  });

  it('lekker ikke en ugyldig tilkoblingsstreng når den avvises av parseren', async () => {
    const m = lagMappe({ '20260101000000_a.sql': 'SELECT 1' });
    const hemmelighet = 'UgyldigStrengHemmelighet77';
    const tilkobling = `Server=127.0.0.1,abc;Password=${hemmelighet}`;
    const p = kjoer([m], rentMiljoe({ KOE_MIGRERING_TILKOBLING: tilkobling }));
    expect((await p.avsluttet).kode).toBe(1);
    expect(p.utdata()).not.toContain(hemmelighet);
    expect(p.utdata()).not.toContain(tilkobling);
  }, 30_000);
});

describe.skipIf(!SQLSERVER_TILKOBLING)('kommandolinjeverktøyet mot SQL Server (#2683)', () => {
  const A = '20260101000000_a.sql';
  const B = '20260102000000_b.sql';

  let base: Testbase | undefined;
  let kjoeretid: Awaited<ReturnType<typeof opprettKjoeretid>> | undefined;

  afterEach(async () => {
    await slettAlle(kjoeretid, base);
    kjoeretid = undefined;
    base = undefined;
  });

  const adminTilkobling = (basenavn: string) => `${SQLSERVER_TILKOBLING};Database=${basenavn}`;

  it('anvender nye filer, skriver dem ut og kjører idempotent når ingen nye filer finnes', async () => {
    base = await opprettTestbase('migrer_cli_ny');
    const m = lagMappe({
      [A]: 'CREATE TABLE dbo.cli_a (id int NOT NULL PRIMARY KEY);',
    });

    const foerste = kjoer(
      [m],
      rentMiljoe({ APP_ENV: 'development', KOE_MIGRERING_TILKOBLING: adminTilkobling(base.navn) })
    );
    expect((await foerste.avsluttet).kode).toBe(0);
    expect(logglinjer(foerste.stdout())).toContainEqual(
      expect.objectContaining({
        nivaa: 'info',
        sted: 'Migreringen er fullført',
        antall: 1,
        filer: [A],
      })
    );

    const andre = kjoer(
      [m],
      rentMiljoe({ APP_ENV: 'development', KOE_MIGRERING_TILKOBLING: adminTilkobling(base.navn) })
    );
    expect((await andre.avsluttet).kode).toBe(0);
    expect(logglinjer(andre.stdout())).toContainEqual(
      expect.objectContaining({
        nivaa: 'info',
        sted: 'Migreringen er fullført',
        antall: 0,
        filer: [],
      })
    );

    writeFileSync(join(m, B), 'CREATE TABLE dbo.cli_b (id int NOT NULL PRIMARY KEY);');
    const tredje = kjoer(
      [m],
      rentMiljoe({ APP_ENV: 'development', KOE_MIGRERING_TILKOBLING: adminTilkobling(base.navn) })
    );
    expect((await tredje.avsluttet).kode).toBe(0);
    expect(logglinjer(tredje.stdout())).toContainEqual(
      expect.objectContaining({
        nivaa: 'info',
        sted: 'Migreringen er fullført',
        antall: 1,
        filer: [B],
      })
    );
  }, 60_000);

  it('avslutter med kode 1 når en anvendt fil er endret, uten å lekke tilkoblingsstrengen', async () => {
    base = await opprettTestbase('migrer_cli_endret');
    const m = lagMappe({
      [A]: 'CREATE TABLE dbo.cli_endret (id int NOT NULL PRIMARY KEY);',
    });
    const tilkobling = adminTilkobling(base.navn);

    const foerste = kjoer(
      [m],
      rentMiljoe({ APP_ENV: 'development', KOE_MIGRERING_TILKOBLING: tilkobling })
    );
    expect((await foerste.avsluttet).kode).toBe(0);

    writeFileSync(
      join(m, A),
      'CREATE TABLE dbo.cli_endret (id int NOT NULL PRIMARY KEY); -- endret'
    );
    const andre = kjoer(
      [m],
      rentMiljoe({ APP_ENV: 'development', KOE_MIGRERING_TILKOBLING: tilkobling })
    );
    expect((await andre.avsluttet).kode).toBe(1);
    const linje = logglinjer(andre.utdata()).find((l) => l.sted === 'Migreringen ble avvist');
    expect(linje).toMatchObject({
      nivaa: 'warn',
      aarsak: expect.stringContaining(`${A} er endret etter at den ble anvendt.`),
    });
    expect(andre.utdata()).not.toContain(SQLSERVER_TILKOBLING);
    const passord = SQLSERVER_TILKOBLING.match(/Password=([^;]+)/i)?.[1];
    if (passord) expect(andre.utdata()).not.toContain(passord);
  }, 60_000);

  it('avslutter med kode 1 når identiteten ikke er dbo (#564, #2683)', async () => {
    base = await opprettTestbase('migrer_cli_ikke_dbo');
    kjoeretid = await opprettKjoeretid(base, { maks: 1, rolle: 'db_owner' });
    const m = lagMappe({
      [A]: 'CREATE TABLE dbo.cli_ikke_dbo (id int NOT NULL PRIMARY KEY);',
    });

    const p = kjoer(
      [m],
      rentMiljoe({ APP_ENV: 'development', KOE_MIGRERING_TILKOBLING: kjoeretid.tilkobling })
    );
    expect((await p.avsluttet).kode).toBe(1);
    const linje = logglinjer(p.utdata()).find((l) => l.sted === 'Migreringen ble avvist');
    expect(linje).toMatchObject({
      nivaa: 'warn',
      aarsak: expect.stringContaining('ikke som databaseeieren dbo'),
    });
    expect(p.utdata()).not.toContain(kjoeretid.tilkobling);
    const passord = kjoeretid.tilkobling.match(/Password=([^;]+)/i)?.[1];
    expect(passord).toBeTruthy();
    expect(p.utdata()).not.toContain(passord!);
  }, 60_000);

  it('logger anvendte filer, filen som feilet og SQL-feilnummeret når en fil feiler i SQL, uten å lekke tilkoblingsstrengen', async () => {
    base = await opprettTestbase('migrer_cli_sqlfeil');
    const m = lagMappe({
      [A]: 'CREATE TABLE dbo.cli_delvis_a (id int NOT NULL PRIMARY KEY);',
      [B]: 'SELECT * FROM dbo.tabell_som_ikke_finnes;',
    });
    const tilkobling = adminTilkobling(base.navn);

    const p = kjoer(
      [m],
      rentMiljoe({ APP_ENV: 'development', KOE_MIGRERING_TILKOBLING: tilkobling })
    );
    expect((await p.avsluttet).kode).toBe(1);
    const linje = logglinjer(p.utdata()).find((l) => l.sted === 'Migreringen feilet');
    expect(linje).toMatchObject({
      nivaa: 'error',
      antall: 1,
      filer: [A],
      feilet_fil: B,
      feilnummer: 208,
    });
    expect(p.utdata()).not.toContain(SQLSERVER_TILKOBLING);
    const passord = SQLSERVER_TILKOBLING.match(/Password=([^;]+)/i)?.[1];
    if (passord) expect(p.utdata()).not.toContain(passord);
  }, 60_000);
});
