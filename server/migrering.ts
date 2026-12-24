/**
 * Veien fra migrasjonsfil til base i SQL Server (#53, oppdragsgiver 16.10).
 *
 * Filene i `database/migrasjoner/` heter `ÅÅÅÅMMDDTTMMSS_navn.sql`. Prefikset er
 * versjonen, og filnavnrekkefølgen er rekkefølgen de anvendes i. Hver fil deles
 * på linjer med bare `GO` utenfor tekster og kommentarer. `koe_migrering.historikk`
 * lagrer versjonen og sha256 av hele fila.
 *
 * Etter migrasjonene får basen prosedyrene, funksjonene, triggerne og visningene i
 * `database/objekter/` (`anvendObjekter`, DL-U22). Alt anvendes i én transaksjon, så en
 * migrering som stopper, lar basen stå som før (#3435). En fil som avslutter
 * transaksjonen selv, avvises.
 *
 * Runneren nekter å anvende noe når en anvendt fil er endret (også bare i en
 * kommentar), mangler, eller når en ny fil har lavere versjon enn en anvendt. Den
 * forrige utgivelsen kan likevel brukes mot basen (DL-U16, DL-U22, `vurder`).
 * Én applås i basen, eid av runnerens sesjon, gjør at to runnere ikke anvender
 * samme fil.
 *
 * Runneren kjøres som `dbo`, databaseeieren, og avviser andre identiteter (#564).
 * Da eies skjemaene filene lager, av `dbo`, og eierskapskjeden fra `koe_api` og
 * `koe_drift` til tabellene og predikatene holder (#567). Å gi skjemaene eieren
 * `dbo` i ettertid ville fjernet rettighetene på objektene i dem. Hvem som er
 * databaseeier, hører til utrullingen (A8 og A9 i #78).
 *
 * Historikktabellen er runnerens bokføring og lages av runneren selv; alt annet
 * i skjemaet kommer fra filene (`.claude/rules/database.md`).
 */

import { loggFeil, loggInfo } from './logg.ts';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sql from 'mssql';
import { reservasjon, type Forbindelse } from './datalag.ts';
import type { Objekt } from './objekter.ts';
import { modultekst, skann, uavsluttet, type Tilstand } from './sqlleser.ts';
import { sha256 } from './sjekksum.ts';

export const MIGRASJONSMAPPE = fileURLToPath(new URL('../database/migrasjoner/', import.meta.url));

const FILNAVN = /^(\d{14})_[a-z0-9_]+\.sql$/;
// `\r` er med for en `GO`-linje som slutter på en enslig CR (#577).
const GO = /^[ \t\r]*GO[ \t\r]*(?:--[^\n]*)?$/i;
/** `GO` fulgt av noe annet enn et navn, som `GO 5`, `GO;` og `GO` med en blokkommentar. */
const ANNEN_GO = /^[ \t\r]*GO(?![\p{L}\p{N}_@#$])/iu;
const BOM = Buffer.from([0xef, 0xbb, 0xbf]);
const APPLAAS = 'koe_migrering';
const LAASVENT = 60_000;
/**
 * Den laveste tidsgrensen for runnerens forespørsler. Den er over låseventen, så
 * en runner som venter på applåsen, avvises med `MigreringAvvist` og ikke med
 * `ETIMEOUT` fra poolen, som har 15 s som standard (#564).
 */
const TIDSGRENSE = LAASVENT + 30_000;

export interface Migrasjon {
  versjon: string;
  filnavn: string;
  sha256: string;
  satser: string[];
}

export interface Anvendt {
  versjon: string;
  filnavn: string;
  sha256: string;
  /** Den høyeste versjonen i basen før migreringen som anvendte fila. */
  forrige?: string | null;
}

export class MigreringAvvist extends Error {
  override name = 'MigreringAvvist';
  /** Filnavnet som ble behandlet da avvisningen skjedde (#2683). */
  readonly fil?: string;

  constructor(melding: string, valg?: ErrorOptions & { fil?: string }) {
    super(melding, valg);
    if (valg?.fil !== undefined) this.fil = valg.fil;
  }
}

/**
 * Teksten delt på linjer med bare `GO`, uten tomme satser. `GO` i en tekst, et
 * navn eller en kommentar er en del av satsen. `GO` med noe annet etter enn en
 * `--`-kommentar, og en tekst eller kommentar som ikke er avsluttet, avvises med
 * linjenummeret.
 */
export function delPaaGo(tekst: string): string[] {
  const satser: string[] = [];
  let linjer: string[] = [];
  let t: Tilstand = { i: 'kode' };
  for (const [i, linje] of tekst.split(/\r?\n/).entries()) {
    if (t.i === 'kode' && GO.test(linje)) {
      satser.push(linjer.join('\n'));
      linjer = [];
      continue;
    }
    if (t.i === 'kode' && ANNEN_GO.test(linje))
      throw new MigreringAvvist(
        `Linje ${i + 1} begynner med GO, men har mer enn GO og en --kommentar. Runneren deler bare på GO alene.`
      );
    linjer.push(linje);
    t = skann(linje, i + 1, t);
  }
  if (t.i !== 'kode') throw new MigreringAvvist(uavsluttet(t));
  satser.push(linjer.join('\n'));
  return satser.filter((s) => s.trim() !== '');
}

/** `filer` sortert på versjon. To filer med samme versjon avvises. */
function ordne(filer: Migrasjon[]): Migrasjon[] {
  const ordnet = [...filer].sort((a, b) =>
    a.versjon < b.versjon ? -1 : a.versjon > b.versjon ? 1 : 0
  );
  for (const [i, f] of ordnet.entries())
    if (i > 0 && ordnet[i - 1].versjon === f.versjon)
      throw new MigreringAvvist(`To filer har versjonen ${f.versjon}.`);
  return ordnet;
}

/**
 * Innholdet og satsene i en SQL-fil. En fil med UTF-8-BOM eller en `GO`-linje `delPaaGo`
 * ikke deler på, avvises med filnavnet.
 */
export function lesSqlfil(mappe: string, filnavn: string): { innhold: Buffer; satser: string[] } {
  const innhold = readFileSync(join(mappe, filnavn));
  if (innhold.subarray(0, 3).equals(BOM))
    throw new MigreringAvvist(`${filnavn} begynner med UTF-8-BOM. Lagre fila uten.`);
  try {
    return { innhold, satser: delPaaGo(innhold.toString('utf8')) };
  } catch (feil) {
    if (feil instanceof MigreringAvvist)
      throw new MigreringAvvist(`${filnavn}: ${somSetning(feil)}`, { cause: feil, fil: filnavn });
    throw feil;
  }
}

/**
 * Migrasjonene i `mappe`, sortert på versjon. En fil med en annen endelse eller
 * et annet navn enn formen, eller med UTF-8-BOM, avvises.
 */
export function lesMigrasjoner(mappe = MIGRASJONSMAPPE): Migrasjon[] {
  return ordne(
    readdirSync(mappe).map((filnavn) => {
      if (!filnavn.endsWith('.sql'))
        throw new MigreringAvvist(
          `${filnavn} har ikke endelsen .sql. Mappa skal bare ha migrasjonsfiler.`
        );
      const treff = FILNAVN.exec(filnavn);
      if (!treff) throw new MigreringAvvist(`${filnavn} har ikke formen ÅÅÅÅMMDDTTMMSS_navn.sql.`);
      const { innhold, satser } = lesSqlfil(mappe, filnavn);
      return {
        versjon: treff[1],
        filnavn,
        sha256: sha256(innhold),
        satser,
      };
    })
  );
}

/**
 * Det som hindrer at `filer` anvendes på en base med `anvendt`, og filene som
 * ikke er anvendt og kommer etter den høyeste anvendte versjonen, i rekkefølge.
 * Tom `funn` betyr at de anvendte filene er uendret og at de nye kommer etter dem.
 * En fil som ikke er anvendt, står enten i `funn` eller i `nye`.
 *
 * En anvendt migrasjon som ikke finnes i mappa, er ikke et funn når basen er én
 * utgivelse nyere enn filene: da kommer den etter hver fil i mappa, og basen sto på en av
 * filene da den ble anvendt. CI prøver at den forrige utgivelsen virker mot basen (DL-U22).
 */
export function vurder(
  anvendt: Anvendt[],
  filer: Migrasjon[]
): { funn: string[]; nye: Migrasjon[] } {
  const perVersjon = new Map(filer.map((f) => [f.versjon, f]));
  const funn: string[] = [];
  const sisteFil = filer.reduce((m, f) => (f.versjon > m ? f.versjon : m), '');
  for (const a of anvendt) {
    const fil = perVersjon.get(a.versjon);
    if (!fil) {
      if (a.versjon < sisteFil || !a.forrige)
        funn.push(`${a.filnavn} er anvendt, men finnes ikke i mappa.`);
      else if (a.forrige > sisteFil)
        funn.push(`${a.filnavn} er anvendt mer enn én utgivelse etter filene i mappa.`);
    } else if (fil.sha256 !== a.sha256 || fil.filnavn !== a.filnavn)
      funn.push(`${a.filnavn} er endret etter at den ble anvendt.`);
  }
  const hoeyeste = anvendt.reduce((m, a) => (a.versjon > m ? a.versjon : m), '');
  const kjent = new Set(anvendt.map((a) => a.versjon));
  const nye: Migrasjon[] = [];
  for (const f of filer) {
    if (kjent.has(f.versjon)) continue;
    if (f.versjon < hoeyeste)
      funn.push(`${f.filnavn} er ikke anvendt og kommer foran ${hoeyeste}, som er anvendt.`);
    else nye.push(f);
  }
  return { funn, nye };
}

const HISTORIKK = `
IF SCHEMA_ID(N'koe_migrering') IS NULL EXEC (N'CREATE SCHEMA koe_migrering');
IF OBJECT_ID(N'koe_migrering.historikk', N'U') IS NULL
  CREATE TABLE koe_migrering.historikk (
    versjon char(14) NOT NULL CONSTRAINT historikk_pk PRIMARY KEY
      CONSTRAINT historikk_versjon_tegnklasse
        CHECK (NOT versjon COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%'),
    filnavn nvarchar(260) NOT NULL,
    sha256 char(64) NOT NULL,
    anvendt datetime2(3) NOT NULL
      CONSTRAINT historikk_anvendt DEFAULT DATETRUNC(millisecond, SYSUTCDATETIME())
  );
IF COL_LENGTH(N'koe_migrering.historikk', N'forrige') IS NULL
  ALTER TABLE koe_migrering.historikk ADD forrige char(14) NULL
    CONSTRAINT historikk_forrige_tegnklasse
      CHECK (NOT forrige COLLATE Latin1_General_100_BIN2_UTF8 LIKE N'%[^!-~]%');`;

/**
 * Tidsgrensen `mssql` gir forespørslene med `config`, i ms, der 0 er uten grense:
 * `options.requestTimeout`, så `requestTimeout`, så `timeout`, ellers 15 s, og en
 * negativ eller uendelig grense er uten grense (`tedious/connection-pool.js`).
 */
function poolensGrense(config: sql.config & { timeout?: number }): number {
  const grense =
    config.options?.requestTimeout ?? config.requestTimeout ?? config.timeout ?? 15_000;
  if (Number.isNaN(grense)) return 15_000;
  return grense < 0 || grense === Infinity ? 0 : grense;
}

/**
 * Konfigurasjonen for runnerens egen forbindelse: poolens, med én forbindelse og
 * tidsgrensen `TIDSGRENSE` når poolens er lavere. En pool uten grense beholdes
 * uten, så en lang sats får poolens grense (#564, #641). Grensen settes både på
 * toppnivå og i `options`, der `mssql` leser den først.
 */
export function egenKonfig(pool: sql.ConnectionPool): sql.config {
  const { config } = pool as unknown as { config: sql.config };
  const grense = poolensGrense(config);
  const requestTimeout = grense === 0 ? 0 : Math.max(grense, TIDSGRENSE);
  return {
    ...config,
    requestTimeout,
    options: { ...config.options, requestTimeout },
    pool: { ...config.pool, min: 1, max: 1 },
  };
}

/** Identiteten runneren krever, så skjemaene filene lager, eies av databaseeieren. */
const EIER = 'dbo';

/** Avviser en annen identitet enn `EIER` før runneren tar applåsen. */
async function kontrollerIdentitet(egen: sql.ConnectionPool): Promise<void> {
  const { bruker } = await tilstand(egen);
  if (bruker !== EIER)
    throw new MigreringAvvist(`Runneren kjøres som ${bruker}, ikke som databaseeieren ${EIER}.`);
}

/**
 * Applåsen eies av sesjonen, så en `COMMIT` i en fil ikke slipper den, og av
 * `db_owner`, så en bruker utenfor rollen, som kjøretiden, ikke kan ta den
 * (#576, #564). Den slippes når forbindelsen lukkes.
 */
async function laas(egen: sql.ConnectionPool): Promise<void> {
  const svar = await egen
    .request()
    .input('ressurs', sql.NVarChar(255), APPLAAS)
    .query<{
      r: number;
    }>(
      `DECLARE @r int;
     EXEC @r = sp_getapplock @Resource = @ressurs, @LockMode = 'Exclusive', @LockOwner = 'Session',
       @LockTimeout = ${LAASVENT}, @DbPrincipal = N'db_owner';
     SELECT @r AS r;`
    );
  if (svar.recordset[0].r < 0)
    throw new MigreringAvvist(`Fikk ikke applåsen for migreringen på ${LAASVENT / 1000} s.`);
}

interface Forbindelsestilstand {
  /** Transaksjonen forbindelsen er i, og hvor mange nivåer den har. */
  id: string;
  nivaa: number;
  laas: string | null;
  /** `#koe_migrering` finnes. Runneren lager den i sin transaksjon. */
  merket: boolean;
  /** `USER_NAME()`: en sats med `EXECUTE AS` uten `REVERT` bytter den for resten av sesjonen. */
  bruker: string;
  /** `DB_NAME()`: en sats med `USE` bytter den for resten av sesjonen. */
  base: string;
  /** Valgene i `SESJONSVALG` som er på; en sats med `SET` endrer dem for resten av sesjonen. */
  valg: number;
}

/**
 * Valgene i `@@OPTIONS` som avgjør om runnerens COMMIT og tilbakerulling gjelder alt:
 * med `IMPLICIT_TRANSACTIONS` åpner neste setning en transaksjon COMMIT ikke avslutter,
 * og uten `XACT_ABORT` kan en feil etterlate en sats halvt gjort og committet.
 */
const SESJONSVALG = { IMPLICIT_TRANSACTIONS: 2, XACT_ABORT: 16384 };

async function tilstand(egen: sql.ConnectionPool): Promise<Forbindelsestilstand> {
  const svar = await egen
    .request()
    .input('ressurs', sql.NVarChar(255), APPLAAS)
    .input('eier', sql.NVarChar(128), EIER)
    .query<{
      id: string | null;
      nivaa: number;
      laas: string | null;
      merket: boolean;
      bruker: string;
      base: string;
      valg: number;
    }>(
      // APPLOCK_MODE feiler for en bruker utenfor db_owner, så etter et
      // identitetsbytte leses den ikke, og avvisningen sier hvem satsen byttet til.
      `SELECT CONVERT(varchar(20), CURRENT_TRANSACTION_ID()) AS id, @@TRANCOUNT AS nivaa,
            CASE WHEN USER_NAME() = @eier THEN APPLOCK_MODE(N'db_owner', @ressurs, N'Session') END AS laas,
            CAST(CASE WHEN OBJECT_ID(N'tempdb..#koe_migrering') IS NULL THEN 0 ELSE 1 END AS bit) AS merket,
            USER_NAME() AS bruker, DB_NAME() AS base,
            @@OPTIONS & ${SESJONSVALG.IMPLICIT_TRANSACTIONS | SESJONSVALG.XACT_ABORT} AS valg`
    );
  const t = svar.recordset?.[0];
  // Uten rad, for eksempel etter `SET NOEXEC ON` i en sats, er tilstanden ukjent.
  if (!t)
    throw new MigreringAvvist('Forbindelsen svarte uten tilstanden, så den kunne ikke leses.');
  return { ...t, id: t.id ?? '' };
}

/**
 * Feilmeldingen som én setning, så teksten etter den ikke henger rett på. Et
 * punktum foran et avsluttende sitattegn eller en parentes avslutter også. En
 * `code` fra Node, `tedious` eller `mssql` står foran meldingen når meldingen
 * ikke har den, men ikke for en feil fra SQL Server (med `number`), der meldingen
 * er serverens.
 */
export function somSetning(feil: unknown): string {
  const { code, number } = (feil ?? {}) as { code?: unknown; number?: unknown };
  let tekst = (feil instanceof Error ? feil.message : String(feil)).trim() || String(feil);
  if (typeof code === 'string' && code && typeof number !== 'number' && !tekst.includes(code))
    tekst = `${code}: ${tekst}`;
  return /[.!?…]['"’”)\]]*$/.test(tekst) ? tekst : `${tekst}.`;
}

/**
 * Om runnerens transaksjon er committet når den ikke lenger er åpen, eller `undefined` når
 * tilstanden ikke kan leses. Finnes merket da, er den committet, ikke rullet tilbake.
 */
async function committet(
  egen: sql.ConnectionPool,
  runnerens: Forbindelsestilstand
): Promise<boolean | undefined> {
  try {
    const etter = await tilstand(egen);
    return etter.id !== runnerens.id && etter.merket;
  } catch {
    return undefined;
  }
}

/** Hva som er lagret når en fil feiler. */
async function lagret(egen: sql.ConnectionPool, runnerens: Forbindelsestilstand): Promise<string> {
  const svar = await committet(egen, runnerens);
  if (svar === undefined)
    return ' Tilstanden etter feilen kunne ikke leses, så det som er gjort før en COMMIT i fila, kan være lagret.';
  return svar
    ? ' Fila committet runnerens transaksjon, så det som er gjort før COMMIT, er lagret uten historikkraden for fila.'
    : ' Ingenting er lagret.';
}

/** `kall`, med en feil fra det gjort om til en avvisning med `sted` og det som er lagret. */
async function iFila<T>(
  egen: sql.ConnectionPool,
  runnerens: Forbindelsestilstand,
  sted: string,
  fil: string,
  kall: () => Promise<T>
): Promise<T> {
  try {
    return await kall();
  } catch (feil) {
    throw new MigreringAvvist(`${sted}: ${somSetning(feil)}${await lagret(egen, runnerens)}`, {
      cause: feil,
      fil,
    });
  }
}

async function lesHistorikk(egen: sql.ConnectionPool): Promise<Anvendt[]> {
  await egen.request().batch(HISTORIKK);
  return (
    await egen
      .request()
      .query<Anvendt>(
        'SELECT versjon, filnavn, sha256, forrige FROM koe_migrering.historikk ORDER BY versjon'
      )
  ).recordset;
}

/**
 * Kjører satsene i `fil` i runnerens transaksjon. En sats som avslutter transaksjonen
 * eller endrer sesjonen for det som kommer etter, avvises.
 */
async function kjoerSatser(
  egen: sql.ConnectionPool,
  runnerens: Forbindelsestilstand,
  fil: string,
  satser: string[]
): Promise<void> {
  for (const [i, sats] of satser.entries()) {
    const sted = `${fil}, sats ${i + 1}`;
    await iFila(egen, runnerens, sted, fil, () => egen.request().batch(sats));
    const etter = await iFila(egen, runnerens, sted, fil, () => tilstand(egen));
    if (etter.id !== runnerens.id || etter.nivaa !== runnerens.nivaa)
      throw new MigreringAvvist(
        `${sted}: satsen avsluttet eller åpnet en transaksjon (@@TRANCOUNT ${etter.nivaa}). ` +
          'Runneren anvender alt i én transaksjon.' +
          (await lagret(egen, runnerens)),
        { fil }
      );
    if (!etter.merket)
      throw new MigreringAvvist(
        `${sted}: satsen slettet #koe_migrering, som runneren ser om fila committet med.` +
          (await lagret(egen, runnerens)),
        { fil }
      );
    const endret = Object.entries(SESJONSVALG)
      .filter(([, bit]) => (etter.valg & bit) !== (runnerens.valg & bit))
      .map(([navn]) => navn);
    if (endret.length)
      throw new MigreringAvvist(
        `${sted}: satsen endret ${endret.join(' og ')}, som gjelder resten av sesjonen.` +
          (await lagret(egen, runnerens)),
        { fil }
      );
    // Etter `USE` ville resten av fila og historikkraden kjørt i en annen base (#928 p1).
    if (etter.base !== runnerens.base)
      throw new MigreringAvvist(
        `${sted}: satsen byttet basen fra ${runnerens.base} til ${etter.base}.` +
          (await lagret(egen, runnerens)),
        { fil }
      );
    // Per sats, så verken resten av fila, historikkraden eller de neste filene
    // kjøres som en annen enn `EIER` (#866 punkt 2).
    if (etter.bruker !== EIER)
      throw new MigreringAvvist(
        `${sted}: satsen byttet identiteten fra ${EIER} til ${etter.bruker}.` +
          (await lagret(egen, runnerens)),
        { fil }
      );
  }
}

/** Objektene som ikke er bundet, så `CREATE OR ALTER` og `DROP` virker på dem. */
const UBUNDNE = `
  SELECT CONCAT(SCHEMA_NAME(o.schema_id), N'.', o.name) AS navn, m.definition AS tekst,
         CASE o.type WHEN 'P' THEN 'PROCEDURE' WHEN 'TR' THEN 'TRIGGER' WHEN 'V' THEN 'VIEW'
                     ELSE 'FUNCTION' END AS art
    FROM sys.sql_modules AS m
    JOIN sys.objects AS o ON o.object_id = m.object_id
   WHERE SCHEMA_NAME(o.schema_id) LIKE N'koe%'
     AND NOT EXISTS (SELECT 1 FROM sys.sql_expression_dependencies AS d
                      WHERE d.referenced_id = o.object_id AND d.is_schema_bound_reference = 1)`;

const RETTIGHETER = `
  SELECT CONCAT(OBJECT_SCHEMA_NAME(major_id), N'.', OBJECT_NAME(major_id)) AS navn,
         QUOTENAME(USER_NAME(grantee_principal_id)) AS mottaker
    FROM sys.database_permissions
   WHERE class = 1 AND major_id > 0 AND state IN ('G', 'W') AND permission_name = N'EXECUTE'`;

/**
 * Gir basen objektene i `database/objekter/`, i runnerens transaksjon, og returnerer
 * filnavnene til dem som ble endret eller slettet. Teksten og mottakerne av `EXECUTE` blir
 * de i fila, og et objekt uten fil slettes når ingenting er bundet til det. Det som alt er
 * likt i katalogen, røres ikke, så planene i basen beholdes.
 */
async function anvendObjekter(
  egen: sql.ConnectionPool,
  runnerens: Forbindelsestilstand,
  objekter: Objekt[]
): Promise<string[]> {
  type Rad = { navn: string; tekst: string; art: string };
  const ubundne = async () => (await egen.request().query<Rad>(UBUNDNE)).recordset;
  const tekster = new Map((await ubundne()).map((r) => [r.navn, r.tekst]));
  const mottakere = new Map<string, string[]>();
  for (const { navn, mottaker } of (
    await egen.request().query<{ navn: string; mottaker: string }>(RETTIGHETER)
  ).recordset)
    mottakere.set(navn, [...(mottakere.get(navn) ?? []), mottaker]);
  const endret: string[] = [];
  const medFil = new Set(objekter.map((o) => o.navn));
  // Et objekt kan først slettes når det som er bundet til det, er slettet.
  const slettUtenFil = async (): Promise<void> => {
    for (;;) {
      const uten = (await ubundne()).filter((r) => !medFil.has(r.navn));
      if (!uten.length) return;
      for (const { navn, art } of uten) {
        await kjoerSatser(egen, runnerens, `${navn}.sql`, [`DROP ${art} ${navn};`]);
        endret.push(`${navn}.sql`);
      }
    }
  };
  // Først, fordi en tabell bare kan ha én INSTEAD OF-trigger for hver handling, og til slutt,
  // fordi den nye teksten kan ha løst en binding.
  await slettUtenFil();
  for (const o of objekter) {
    const har = mottakere.get(o.navn) ?? [];
    const skal = o.mottakere.map((m) => `[${m}]`);
    const satser = [
      ...(modultekst(tekster.get(o.navn) ?? '') === modultekst(o.modul) ? [] : [o.modul]),
      ...skal.filter((m) => !har.includes(m)).map((m) => `GRANT EXECUTE ON ${o.navn} TO ${m};`),
      ...har
        .filter((m) => !skal.includes(m))
        .map((m) => `REVOKE EXECUTE ON ${o.navn} FROM ${m} CASCADE;`),
    ];
    if (!satser.length) continue;
    await kjoerSatser(egen, runnerens, o.filnavn, satser);
    endret.push(o.filnavn);
  }
  await slettUtenFil();
  return endret;
}

/**
 * Anvender det basen ikke har, i én transaksjon, og returnerer versjonene til
 * migrasjonene og filnavnene til objektene.
 *
 * Har basen en migrasjon som ikke er i mappa, er basen nyere enn filene. Da røres ikke
 * objektene: Forrige versjon skal virke mot dem i den nye (DL-U22), og den gamle teksten er
 * ikke prøvd mot de nye tabellene. Er bare objektene endret siden den forrige versjonen, går
 * de tilbake til teksten i den når den rulles ut igjen.
 */
async function anvend(
  egen: sql.ConnectionPool,
  filer: Migrasjon[],
  objekter: Objekt[]
): Promise<string[]> {
  await egen.request().batch('BEGIN TRANSACTION; CREATE TABLE #koe_migrering (i int);');
  const runnerens = await tilstand(egen);
  if (runnerens.laas !== 'Exclusive')
    throw new MigreringAvvist('Forbindelsen har ikke lenger applåsen for migreringen.');
  const anvendt = await lesHistorikk(egen);
  const { funn, nye } = vurder(anvendt, filer);
  if (funn.length) throw new MigreringAvvist(funn.join(' '));
  const forrige = anvendt.at(-1)?.versjon ?? null;
  for (const { versjon, filnavn, sha256: sum, satser } of nye) {
    await kjoerSatser(egen, runnerens, filnavn, satser);
    await iFila(egen, runnerens, `${filnavn}, historikkraden`, filnavn, () =>
      egen
        .request()
        .input('versjon', sql.Char(14), versjon)
        .input('filnavn', sql.NVarChar(260), filnavn)
        .input('sha256', sql.Char(64), sum)
        .input('forrige', sql.Char(14), forrige)
        .batch(
          'INSERT koe_migrering.historikk (versjon, filnavn, sha256, forrige) VALUES (@versjon, @filnavn, @sha256, @forrige);'
        )
    );
  }
  const kjoert = nye.map((f) => f.versjon);
  const iMappa = new Set(filer.map((f) => f.versjon));
  if (!anvendt.every((a) => iMappa.has(a.versjon)))
    loggInfo('Basen har nyere migrasjoner enn filene, så prosedyrene i basen er ikke endret');
  else if (objekter.length) kjoert.push(...(await anvendObjekter(egen, runnerens, objekter)));
  try {
    await egen.request().batch('COMMIT;');
  } catch (feil) {
    // COMMIT kan ha nådd basen selv om svaret gikk tapt (#928 p2).
    const svar = await committet(egen, runnerens);
    // Uten `cause`, så `migrer.ts` logger meldingen.
    if (svar === undefined)
      throw new MigreringAvvist(
        'Svaret på COMMIT gikk tapt. Om migreringen er lagret, kunne ikke leses. Kjør den på nytt. Det som er lagret, hoppes over.'
      );
    if (!svar)
      throw new MigreringAvvist(`COMMIT: ${somSetning(feil)} Ingenting er lagret.`, {
        cause: feil,
      });
  }
  return kjoert;
}

interface Utlaan {
  acquire(requester: unknown): Promise<Forbindelse>;
  release(forbindelse: Forbindelse): void;
}

/**
 * Anvender migrasjonene som ikke er anvendt, og så `objekter`, i én transaksjon. Returnerer
 * det som ble anvendt: versjonene til migrasjonene og filnavnene til objektene. Uten
 * `objekter` røres bare migrasjonene. Hver feil etter at filene er ordnet, også fra
 * tilkoblingen, kommer som `MigreringAvvist`.
 *
 * Runneren holder én egen forbindelse med poolens konfigurasjon, ikke en
 * `mssql`-transaksjon: en `ROLLBACK` i en fil får da ikke `mssql` til å gi
 * forbindelsen tilbake til poolen med en åpen transaksjon (#576). Til slutt, også
 * etter en feil, ruller runneren tilbake det som er åpent, slipper applåsen og
 * lukker forbindelsen. Har en sats byttet identiteten, eller faller forbindelsen
 * ut, gjør serveren det samme når forbindelsen lukkes.
 */
export async function migrer(
  pool: sql.ConnectionPool,
  filer: Migrasjon[],
  objekter: Objekt[] = []
): Promise<string[]> {
  filer = ordne(filer);
  const egenPool = new sql.ConnectionPool(egenKonfig(pool));
  let forbindelse: Forbindelse | undefined;
  // Runneren rydder bare en forbindelse som har tatt applåsen og fortsatt er `EIER`.
  let laast = false;
  try {
    await egenPool.connect();
    forbindelse = await (egenPool as unknown as Utlaan).acquire(egenPool);
    const egen = reservasjon(egenPool, forbindelse);
    try {
      await egen.request().batch('SET XACT_ABORT ON;');
      await kontrollerIdentitet(egen);
      await laas(egen);
      laast = true;
      return await anvend(egen, filer, objekter);
    } finally {
      // Identiteten leses her, ikke av feilen: en sats kan bytte den og feile, eller
      // feile en annen kontroll først. Uten `EIER` ruller serveren tilbake og
      // slipper låsen når forbindelsen lukkes (#885 punkt 6).
      if (laast)
        await egen
          .request()
          .input('ressurs', sql.NVarChar(255), APPLAAS)
          .input('eier', sql.NVarChar(128), EIER)
          .batch(
            `IF USER_NAME() = @eier
           BEGIN
             IF @@TRANCOUNT > 0 ROLLBACK;
             IF APPLOCK_MODE(N'db_owner', @ressurs, N'Session') = 'Exclusive'
               EXEC sp_releaseapplock @Resource = @ressurs, @LockOwner = 'Session', @DbPrincipal = N'db_owner';
           END`
          )
          .catch((feil: unknown) => {
            loggFeil('Migreringen: transaksjonen og applåsen kunne ikke ryddes', feil);
          });
    }
  } catch (feil) {
    if (feil instanceof MigreringAvvist) throw feil;
    // En feil utenfor en fil, som at forbindelsen ikke kommer i gang eller er
    // brutt mellom to filer (#641, #866 punkt 3).
    throw new MigreringAvvist(`Migreringen stoppet utenfor en fil: ${somSetning(feil)}`, {
      cause: feil,
    });
  } finally {
    // Poolen lukker forbindelsen når den selv lukkes.
    if (forbindelse) (egenPool as unknown as Utlaan).release(forbindelse);
    await egenPool.close().catch((feil: unknown) => {
      loggFeil('Migreringen: poolen kunne ikke lukkes', feil);
    });
  }
}
