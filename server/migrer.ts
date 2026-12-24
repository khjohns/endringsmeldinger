/**
 * Kommandolinjeverktøy for migreringsrunneren i `server/migrering.ts` (#2683):
 *
 *   KOE_MIGRERING_TILKOBLING=… npm run migrer
 *   KOE_MIGRERING_TILKOBLING=… node server/migrer.ts [mappe]
 *   npm run migrer:utrulling
 *
 * Med `--utrulling`, som hookene i `infra/` bruker, skrives tjeneren og basen ut før
 * migreringen, og verktøyet stopper når de ikke er `SQL_SERVER_FQDN` og `SQL_DATABASE`
 * fra utdataene til utrullingen (#3335).
 *
 * `KOE_MIGRERING_TILKOBLING` er tilkoblingsstrengen til basen som skal migreres,
 * som databaseeieren `dbo` (#564). Med `Authentication=Active Directory Integrated`
 * logger `mssql` inn med aktiv Entra-identitet (`DefaultAzureCredential`), for
 * eksempel Entra-brukeren lokalt, en brukertilordnet Managed Identity i Azure
 * (`AZURE_CLIENT_ID`) eller den fødererte identiteten i GitHub Actions.
 *
 * Verktøyet skriver ut filene som ble anvendt som strukturert logg (også når
 * kjøringen stopper på en senere fil), og avslutter med kode 1 når oppsettet
 * mangler, en fil avvises, tilkoblingen feiler eller er ukryptert utenfor
 * `APP_ENV=development` (#1807). Tilkoblingsstrengen,
 * passord og token skrives aldri til loggen.
 */

import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { opprettPool, sql, UkryptertForbindelse, type Pool } from './datalag.ts';
import { loggAdvarsel, loggFeil, loggInfo } from './logg.ts';
import { lesMigrasjoner, MIGRASJONSMAPPE, migrer, MigreringAvvist } from './migrering.ts';
import { lesObjekter } from './objekter.ts';

/**
 * Finner den første feilen i årsakskjeden som kommer utenfra runneren (driver,
 * tilkobling, autentisering eller SQL Server), eller `undefined` når hele kjeden
 * er egne avvisninger fra runneren. Meldingen på en ekstern feil logges ikke,
 * men sendes direkte til `loggFeil` slik at `feilnummer` og `feilkode` beholdes.
 */
function eksternAarsak(feil: unknown): unknown {
  const sett = new Set<unknown>();
  let gjeldende: unknown = feil;
  while (gjeldende !== undefined && gjeldende !== null && !sett.has(gjeldende)) {
    sett.add(gjeldende);
    if (!(gjeldende instanceof MigreringAvvist)) return gjeldende;
    gjeldende = gjeldende.cause;
  }
  return undefined;
}

function migreringsfelter(feil: MigreringAvvist, filnavnPerVersjon: Map<string, string>) {
  const anvendt = feil.anvendt?.map((v) => filnavnPerVersjon.get(v) ?? v);
  const uvisstFil =
    feil.uvisst !== undefined ? (filnavnPerVersjon.get(feil.uvisst) ?? feil.uvisst) : undefined;
  return {
    ...(anvendt !== undefined ? { antall: anvendt.length, filer: anvendt } : {}),
    ...(feil.fil !== undefined ? { feilet_fil: feil.fil } : {}),
    ...(uvisstFil !== undefined ? { uvisst_fil: uvisstFil } : {}),
  };
}

const STANDARDPORT = 1433;

/** Tjeneren tilkoblingen går til, med porten og instansen når de ikke er standard. */
function tjeneren({ server, port, options }: sql.config): string {
  const instans = options?.instanceName ? `\\${options.instanceName}` : '';
  const avvikendePort = port !== undefined && port !== STANDARDPORT ? `,${port}` : '';
  return `${server}${instans}${avvikendePort}`;
}

/** Et navn til loggen. En skrivefeil i strengen kan gjøre passordet til en del av navnet. */
const loggnavn = (navn: string): string =>
  /^[\w.\\,-]*$/.test(navn) ? navn : '(ikke et gyldig navn)';

/** Om tilkoblingen går til basen som rulles ut. Skriver tjeneren og basen til loggen. */
function erBasenSomRullesUt(konfig: sql.config, miljoe: NodeJS.ProcessEnv): boolean {
  const ventet = { tjener: miljoe.SQL_SERVER_FQDN?.trim(), base: miljoe.SQL_DATABASE?.trim() };
  if (!ventet.tjener || !ventet.base) {
    loggFeil('SQL_SERVER_FQDN og SQL_DATABASE må være satt ved en utrulling', undefined);
    return false;
  }
  const tjener = tjeneren(konfig);
  const base = konfig.database ?? '';
  if (
    tjener.toLowerCase() !== ventet.tjener.toLowerCase() ||
    base.toLowerCase() !== ventet.base.toLowerCase()
  ) {
    loggAdvarsel('KOE_MIGRERING_TILKOBLING går til en annen base enn den som rulles ut', {
      tjener: loggnavn(tjener),
      base: loggnavn(base),
      ventet_tjener: ventet.tjener,
      ventet_base: ventet.base,
    });
    return false;
  }
  loggInfo('Migrerer basen som rulles ut', { tjener, base });
  return true;
}

/**
 * Leser migrasjonene og objektene i `database/`, kobler til basen i
 * `KOE_MIGRERING_TILKOBLING` og anvender det basen ikke har. Med en mappe i `argv` leses
 * bare migrasjonene i den. Returnerer 0 når basen er oppdatert, ellers 1.
 */
export async function kjoerMigrering(
  miljoe: NodeJS.ProcessEnv = process.env,
  argv: string[] = process.argv.slice(2)
): Promise<number> {
  const utrulling = argv.includes('--utrulling');
  const mapper = argv.filter((a) => a !== '--utrulling');
  if (mapper.length > 1) {
    loggAdvarsel('For mange argumenter til migreringsverktøyet', { antall: mapper.length });
    return 1;
  }

  const tilkobling = miljoe.KOE_MIGRERING_TILKOBLING?.trim();
  if (!tilkobling) {
    loggFeil('KOE_MIGRERING_TILKOBLING er ikke satt', undefined);
    return 1;
  }

  const mappe = mapper[0] ?? MIGRASJONSMAPPE;
  let filer;
  let objekter;
  try {
    filer = lesMigrasjoner(mappe);
    objekter = mapper[0] === undefined ? lesObjekter() : [];
  } catch (feil) {
    if (feil instanceof MigreringAvvist && eksternAarsak(feil) === undefined) {
      loggAdvarsel('Migrasjonsfilene ble avvist', {
        aarsak: feil.message,
        ...(feil.fil !== undefined ? { feilet_fil: feil.fil } : {}),
      });
    } else {
      loggFeil('Migrasjonsfilene kunne ikke leses', eksternAarsak(feil) ?? feil);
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
  if (utrulling && !erBasenSomRullesUt(konfig, miljoe)) return 1;

  const filnavnPerVersjon = new Map(filer.map((f) => [f.versjon, f.filnavn]));
  let pool: Pool | null = null;
  try {
    pool = await opprettPool(konfig, { maks: 1, miljoe });
    pool.on('error', (feil) => loggFeil('Forbindelsen til SQL Server ble brutt', feil));
    const versjoner = await migrer(pool, filer, objekter);
    const anvendt = versjoner.map((v) => filnavnPerVersjon.get(v) ?? v);
    loggInfo('Migreringen er fullført', { antall: anvendt.length, filer: anvendt });
    return 0;
  } catch (feil) {
    if (feil instanceof UkryptertForbindelse) {
      loggAdvarsel('Forbindelsen til SQL Server er ikke sikret', {
        hindringer: feil.innstillinger,
      });
    } else if (feil instanceof MigreringAvvist) {
      const felter = migreringsfelter(feil, filnavnPerVersjon);
      const ekstern = eksternAarsak(feil);
      if (ekstern === undefined) {
        loggAdvarsel('Migreringen ble avvist', { aarsak: feil.message, ...felter });
      } else {
        loggFeil('Migreringen feilet', ekstern, 'error', felter);
      }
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
