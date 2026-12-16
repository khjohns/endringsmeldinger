/**
 * Kommandolinjeverktøy for migreringsrunneren i `server/migrering.ts` (#2683):
 *
 *   KOE_MIGRERING_TILKOBLING=… npm run migrer
 *   KOE_MIGRERING_TILKOBLING=… node server/migrer.ts [mappe]
 *
 * `KOE_MIGRERING_TILKOBLING` er tilkoblingsstrengen til basen som skal migreres,
 * som databaseeieren `dbo` (#564). Med `Authentication=Active Directory Integrated`
 * logger `mssql` inn med aktiv Entra-identitet (`DefaultAzureCredential`), for
 * eksempel Entra-brukeren lokalt, en brukertilordnet Managed Identity i Azure
 * (`AZURE_CLIENT_ID`) eller den fødererte identiteten i GitHub Actions.
 *
 * Verktøyet skriver ut filene som ble anvendt som strukturert logg, og avslutter
 * med kode 1 når oppsettet mangler, en fil avvises eller tilkoblingen feiler.
 * Tilkoblingsstrengen, passord og token skrives aldri til loggen.
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { opprettPool, sql, type Pool } from './datalag.ts';
import { loggAdvarsel, loggFeil, loggInfo } from './logg.ts';
import { lesMigrasjoner, MIGRASJONSMAPPE, migrer, MigreringAvvist } from './migrering.ts';

/**
 * Sann når årsakskjeden til `feil` inneholder en feil utenfra runneren (driver,
 * tilkobling, autentisering eller SQL Server). Meldingen på slike feil logges
 * ikke, så en tilkoblingsstreng, et passord eller et token aldri når loggen.
 */
function harEksternAarsak(feil: unknown): boolean {
  const sett = new Set<unknown>();
  let gjeldende: unknown = feil;
  while (gjeldende !== undefined && gjeldende !== null && !sett.has(gjeldende)) {
    sett.add(gjeldende);
    if (!(gjeldende instanceof MigreringAvvist)) return true;
    gjeldende = gjeldende.cause;
  }
  return false;
}

/**
 * Leser migrasjonene i `argv[0]` (eller `MIGRASJONSMAPPE`), kobler til basen i
 * `KOE_MIGRERING_TILKOBLING` og anvender filene som ikke er anvendt. Returnerer
 * 0 når basen er oppdatert, ellers 1.
 */
export async function kjoerMigrering(
  miljoe: NodeJS.ProcessEnv = process.env,
  argv: string[] = process.argv.slice(2)
): Promise<number> {
  if (argv.length > 1) {
    loggAdvarsel('For mange argumenter til migreringsverktøyet', { antall: argv.length });
    return 1;
  }

  const tilkobling = miljoe.KOE_MIGRERING_TILKOBLING?.trim();
  if (!tilkobling) {
    loggFeil('KOE_MIGRERING_TILKOBLING er ikke satt', undefined);
    return 1;
  }

  const mappe = argv[0] ?? MIGRASJONSMAPPE;
  let filer;
  try {
    filer = lesMigrasjoner(mappe);
  } catch (feil) {
    if (feil instanceof MigreringAvvist && !harEksternAarsak(feil)) {
      loggAdvarsel('Migrasjonsfilene ble avvist', { aarsak: feil.message });
    } else {
      loggFeil('Migrasjonsfilene kunne ikke leses', feil);
    }
    return 1;
  }

  let konfig: sql.config;
  try {
    konfig = sql.ConnectionPool.parseConnectionString(tilkobling);
  } catch (feil) {
    loggFeil('Tilkoblingsstrengen til migreringen er ugyldig', feil);
    return 1;
  }

  let pool: Pool | null = null;
  try {
    pool = await opprettPool(konfig, { maks: 1 });
    pool.on('error', (feil) => loggFeil('Forbindelsen til SQL Server ble brutt', feil));
    const versjoner = await migrer(pool, filer);
    const filnavnPerVersjon = new Map(filer.map((f) => [f.versjon, f.filnavn]));
    const anvendt = versjoner.map((v) => filnavnPerVersjon.get(v) ?? v);
    loggInfo('Migreringen er fullført', { antall: anvendt.length, filer: anvendt });
    return 0;
  } catch (feil) {
    if (feil instanceof MigreringAvvist && !harEksternAarsak(feil)) {
      loggAdvarsel('Migreringen ble avvist', { aarsak: feil.message });
    } else {
      loggFeil('Migreringen feilet', feil);
    }
    return 1;
  } finally {
    await pool?.close().catch((feil: unknown) => {
      loggFeil('SQL Server-poolen kunne ikke lukkes', feil);
    });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  process.exitCode = await kjoerMigrering();
}
