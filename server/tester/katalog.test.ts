/**
 * `docs/datamodell/katalog.json` mot en base i SQL Server bygget fra
 * `database/migrasjoner/` (#558).
 *
 * Registrene i `docs/datamodell/` kontrolleres mot øyeblikksbildet. Denne testen
 * holder det lik katalogen, så en ny migrasjon som endrer
 * en tabell, en kolonne eller en nøkkel, gjør testen rød til bildet er tatt på
 * nytt med `docs/verktoy/katalog.py`. Her står også hvilke moduler som leser topicboardet.
 */

import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { lesSqlServer } from './katalog.ts';
import { SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';
import { opprettMigrertTestbase } from './sqlserver_migrert.ts';

const KATALOG = new URL('../../docs/datamodell/katalog.json', import.meta.url);

describe.skipIf(!SQLSERVER_TILKOBLING)('katalogen i SQL Server', () => {
  let base: Testbase;

  beforeAll(async () => {
    base = await opprettMigrertTestbase('katalog');
  }, 240_000);
  afterAll(async () => {
    await base?.slett();
  }, 60_000);

  it('SQL Server-delen er lik katalogen i en base bygget fra migrasjonene', async () => {
    const lagret = JSON.parse(readFileSync(KATALOG, 'utf-8')).sqlserver;
    expect(
      await lesSqlServer(base.pool),
      'katalog.json er utdatert. Kjør docs/verktoy/katalog.py med KOE_SQLSERVER_TILKOBLING, og så datamodell.py og saerregler.py.'
    ).toEqual(lagret);
  });

  // Antallet forekomster per modul, så en ny kopi i en modul som alt står her, også gjør
  // testen rød (Codex-reviewet av #2861). Kommentarene i definisjonen telles med.
  it('bare koe_sikkerhet.prosjekt_med_topicboard avgjør om boardet er prosjektets, og modulene som leser topicboardet, står med antallet og en grunn', async () => {
    const LESER_TOPICBOARDET: Record<string, [number, string]> = {
      'koe_sikkerhet.prosjekt_med_topicboard': [1, 'hjemmet'],
      'koe_api.hent_jobb': [1, 'bare som navnet på en kolonne i svaret'],
      'koe_api.opprett_sak': [
        1,
        'avviser et prosjekt uten board og fryser boardet i jobben (KT-U4)',
      ],
      'koe_api.registrer_behandling': [
        1,
        'boardet for kommentaren, som også kan være boardet i topickoblingen (#972 punkt 8)',
      ],
      'koe_drift.registrer_prosjekt': [1, 'gir driften boardet som ble lagret'],
      'koe_drift.rett_kobling': [2, 'sammenligner boardet med det driften leste'],
      'koe_drift.skriv_kobling': [3, 'skriver koblingen'],
      'koe_drift.kontraktsoversikt': [1, 'viser driften boardet på koblingen'],
    };
    const svar = await base.pool.request().query<{ navn: string; definisjon: string }>(
      `SELECT OBJECT_SCHEMA_NAME(object_id) + N'.' + OBJECT_NAME(object_id) AS navn,
              definition AS definisjon
         FROM sys.sql_modules WHERE definition LIKE N'%topic[_]board[_]id%'`
    );
    expect(
      Object.fromEntries(
        svar.recordset.map((r) => [r.navn, r.definisjon.split('topic_board_id').length - 1])
      )
    ).toEqual(Object.fromEntries(Object.entries(LESER_TOPICBOARDET).map(([n, [a]]) => [n, a])));
  });
});
