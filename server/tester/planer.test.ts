/**
 * Hvor tunge planene er å lage (#3373). Basen er flaskehalsen når planene ikke finnes, etter en
 * utrulling eller når SQL Server har kastet dem, og tiden vokser med antall operatorer. Testen
 * teller operatorene i de estimerte planene, som ikke varierer med maskinen, og kjører ingen
 * av prosedyrene.
 */

import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';
import { lagRader } from './predikatrader.ts';
import { kopierMigrertTestbase } from './sqlserver_migrert.ts';

/**
 * Grensene. Med reglene bygget inn i planene hadde den tyngste setningen 241 operatorer,
 * `skriv_hendelse` 609 og `hent_jobb` 678. Nå er de høyeste tallene 28, 157 og 138, og den tyngste
 * regelen har 93. Stopper testen
 * en ny regel, legges den i en skalar funksjon som de andre, og grensen heves ikke.
 */
const PER_SETNING = 40;
const PER_PROSEDYRE = 200;
const PER_TABELL = 5;
const PER_REGEL = 120;

const operatorer = (xml: string) => xml.match(/<RelOp /g)?.length ?? 0;
/** Planene for de skalare funksjonene ligger i `UDF`. De lages én gang og deles av spørringene. */
const FUNKSJON = /<UDF ProcName="([^"]*)"[\s\S]*?<\/UDF>/g;
const utenFunksjonene = (xml: string) => xml.replace(FUNKSJON, '');

describe.skipIf(!SQLSERVER_TILKOBLING)('planene i SQL Server (#3373)', () => {
  let base: Testbase;
  beforeAll(async () => {
    // Én forbindelse, for SHOWPLAN gjelder sesjonen.
    base = await kopierMigrertTestbase('planer', { maks: 1 });
    // En prosedyre med EXECUTE AS viser planen bare når brukeren den kjører som, har retten.
    for (const { navn } of await rader<{ navn: string }>(
      `SELECT name AS navn FROM sys.database_principals WHERE type = 'S' AND name LIKE N'koe[_]%'`
    ))
      await base.pool.request().batch(`GRANT SHOWPLAN TO ${navn}`);
    // SQL Server kan bare estimere planen når planen for regelen finnes fra før: regelen for
    // godkjenneren leser tabeller som har den samme regelen i filteret (4429). Derfor kjøres hvert
    // predikat én gang mot en rad først.
    const { utenVern, medRadsikkerhet, rad, tabeller } = await lagRader(base);
    for (const sats of [
      ...utenVern,
      ...tabeller.map((t) => rad(t)),
      medRadsikkerhet,
      ...tabeller.map(
        (t) => `SELECT COUNT(*) FROM koe.${t}; BEGIN TRY ${rad(t)}; END TRY BEGIN CATCH END CATCH`
      ),
    ])
      await base.pool.request().batch(sats);
  }, 240_000);
  afterAll(() => base?.slett(), 60_000);

  const rader = async <T>(tekst: string) => (await base.pool.request().query<T>(tekst)).recordset;

  async function plan(setning: string): Promise<string> {
    await base.pool.request().batch('SET SHOWPLAN_XML ON');
    try {
      const svar = await base.pool.request().batch<Record<string, string>>(setning);
      const xml = (svar.recordsets as Record<string, string>[][])
        .flat()
        .flatMap((r) => Object.values(r))
        .join('');
      expect(xml, setning).toContain('<ShowPlanXML');
      return xml;
    } finally {
      await base.pool.request().batch('SET SHOWPLAN_XML OFF');
    }
  }

  it('ingen setning og ingen prosedyre i koe_api og koe_drift har flere operatorer enn grensen', async () => {
    const prosedyrer = await rader<{ navn: string; parametre: string | null }>(
      `SELECT CONCAT(SCHEMA_NAME(p.schema_id), N'.', p.name) AS navn,
              (SELECT STRING_AGG(CONCAT(a.name, N' = NULL'), N', ') FROM sys.parameters a
                WHERE a.object_id = p.object_id) AS parametre
         FROM sys.procedures p WHERE SCHEMA_NAME(p.schema_id) IN (N'koe_api', N'koe_drift')`
    );
    expect(prosedyrer.map((p) => p.navn)).toEqual(
      expect.arrayContaining(['koe_api.skriv_hendelse', 'koe_api.hent_jobb', 'koe_api.saksliste'])
    );
    const forTunge: string[] = [];
    for (const { navn, parametre } of prosedyrer) {
      const xml = utenFunksjonene(await plan(`EXEC ${navn} ${parametre ?? ''}`));
      for (const setning of xml.split(/(?=<Stmt(?:Simple|Cond|Cursor|UseDb)[ >])/)) {
        const antall = operatorer(setning);
        if (antall > PER_SETNING)
          forTunge.push(
            `${navn}: ${antall} i «${/StatementText="([^"]{0,80})/.exec(setning)?.[1]}»`
          );
      }
      // Drift kjører sine prosedyrer sjelden og for hånd, og de leser få tabeller med saksdata.
      if (navn.startsWith('koe_api.') && operatorer(xml) > PER_PROSEDYRE)
        forTunge.push(`${navn}: ${operatorer(xml)} til sammen`);
    }
    expect(forTunge).toEqual([]);
  }, 60_000);

  // Spørringene fra serveren, som lesingen av en sak, går rett mot tabellene.
  it('radsikkerheten legger ikke oppslag inn i planen for en spørring mot en tabell, og ingen regel er tyngre enn grensen', async () => {
    const tabeller = await rader<{ navn: string }>(
      `SELECT DISTINCT OBJECT_NAME(target_object_id) AS navn FROM sys.security_predicates
        WHERE predicate_type = 0`
    );
    expect(tabeller.length).toBeGreaterThanOrEqual(19);
    const forTunge: string[] = [];
    const regler = new Map<string, number>();
    for (const { navn } of tabeller) {
      const xml = await plan(`SELECT COUNT(*) FROM koe.${navn}`);
      const antall = operatorer(utenFunksjonene(xml));
      if (antall > PER_TABELL) forTunge.push(`${navn}: ${antall}`);
      for (const [funksjon, regel] of xml.matchAll(FUNKSJON))
        regler.set(regel, operatorer(funksjon));
    }
    expect(regler.size).toBeGreaterThan(5);
    for (const [regel, antall] of regler)
      if (antall > PER_REGEL) forTunge.push(`${regel}: ${antall}`);
    expect(forTunge).toEqual([]);
  }, 60_000);
});
