/**
 * `20261222150000_inaktiv_kontrakt.sql` legger til predikatene i radsikkerheten i hver sin sats
 * (#3357). Fila var merget med alle i én setning, og oppdragsgiver godkjente delingen 23.12 med
 * vilkåret at basen blir nøyaktig lik. Testen setter setningen sammen igjen, krever at fila da er
 * den som var merget, byte for byte, og sammenligner katalogen etter de to.
 */

import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { delPaaGo, lesMigrasjoner, migrer, MIGRASJONSMAPPE } from '../migrering.ts';
import { katalog } from './sqlserver_migrert.ts';
import { opprettPool, type Pool } from '../datalag.ts';
import { opprettTestbase, SQLSERVER_TILKOBLING, type Testbase, UTVIKLING } from './sqlserver.ts';

const FIL = '20261222150000_inaktiv_kontrakt.sql';
/** Summen av fila slik den var merget i #3272, med predikatene i én setning. */
const SUM_FOER = '4554bb2f21179013ab156762e5911e81549938a9b63ff8b8ca90f3a756927f73';

const delt = readFileSync(join(MIGRASJONSMAPPE, FIL), 'utf8');
const samlet = delt
  .replace(/^-- Ett predikat per sats: .*\n/m, '')
  .replace(
    /(?<=^CREATE SECURITY POLICY koe_sikkerhet\.tilgang\n)( {2}ADD .*)\n( {2}WITH .*;)((?:\nGO\nALTER SECURITY POLICY koe_sikkerhet\.tilgang\n {2}ADD .*;)+)/m,
    (_, foerste: string, med: string, resten: string) =>
      [foerste, ...[...resten.matchAll(/^( {2}ADD .*);$/gm)].map((m) => m[1])].join(',\n') +
      `\n${med}`
  );

describe('radsikkerheten i 20261222150000_inaktiv_kontrakt.sql', () => {
  it('fila er den som var merget når predikatene settes sammen til én setning', () => {
    expect(createHash('sha256').update(samlet).digest('hex')).toBe(SUM_FOER);
  });

  describe.skipIf(!SQLSERVER_TILKOBLING)('mot SQL Server', () => {
    let base: Testbase;
    /** Uten grensen på 60 s i testbasen: den samlede setningen tar om lag 13 s alene. */
    let pool: Pool;
    beforeAll(async () => {
      base = await opprettTestbase('policyen', { maks: 2 });
      await migrer(
        base.pool,
        lesMigrasjoner().filter((m) => m.filnavn < FIL)
      );
      const { config } = base.pool as unknown as { config: Parameters<typeof opprettPool>[0] };
      pool = await opprettPool(
        {
          ...config,
          requestTimeout: 600_000,
          options: { ...config.options, requestTimeout: 600_000 },
        },
        { maks: 1, miljoe: UTVIKLING }
      );
    }, 120_000);
    afterAll(async () => {
      await pool?.close();
      await base?.slett();
    });

    /** Katalogen etter fila, som rulles tilbake. */
    async function katalogenEtter(tekst: string): Promise<string[]> {
      const tx = pool.transaction();
      await tx.begin();
      try {
        for (const sats of delPaaGo(tekst)) await tx.request().batch(sats);
        return await katalog({ pool: tx } as unknown as Testbase);
      } finally {
        await tx.rollback();
      }
    }

    it('basen blir nøyaktig lik med predikatene i én setning og i hver sin sats', async () => {
      const etterDelingen = await katalogenEtter(delt);
      expect(etterDelingen.filter((l) => l.includes('koe_sikkerhet')).length).toBeGreaterThan(45);
      expect(etterDelingen).toEqual(await katalogenEtter(samlet));
    }, 300_000);
  });
});
