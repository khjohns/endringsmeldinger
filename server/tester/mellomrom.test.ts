/**
 * Mellomrom til slutt i nøkler og ID-er (#566, #581), i en base bygget fra
 * `database/migrasjoner/`. `=`, `IN`, `UNIQUE` og fremmednøkler i SQL Server ser
 * bort fra mellomrom til slutt, så `p1 ` ville truffet `p1` og blitt lagret som
 * en andre verdiform. Kilden er sikkerhetsinvariantene i CLAUDE.md (én verdiform
 * i journalen, ingen andre form for prosjektet) og DL-U6 (saksnummeret er en
 * tilfeldig ID appen lager). Predikatene prøves i `tilgang.test.ts`. Krever
 * `KOE_SQLSERVER_TILKOBLING`.
 */

import { randomBytes, randomUUID } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import {
  avvisningMedMelding,
  catendaBruker,
  type Foresp,
  iTransaksjon,
  opprettMigrertTestbase,
  type Rad,
  settInn,
} from './sqlserver_migrert.ts';
import { KRAV_OM_ENDRINGSORDRE } from '../../kjerne/typer.ts';
import { sql, SQLSERVER_TILKOBLING, type Testbase } from './sqlserver.ts';

const CHECK_BRUDD = 547;
const IKKE_NORMALISERT = 52022;
/** Issueren basen krever for Catenda. */
const CATENDA_ISSUER = 'https://api.catenda.com';
const catendasubjekt = () => randomBytes(16).toString('hex');

const P1 = 'mellomrom-p1';
const team = () => randomBytes(16).toString('hex');
const TE1 = team();

/**
 * Policyen, funksjonene og visningene i `koe_sikkerhet`, og funksjonene og
 * visningene de leser, i hvilket som helst skjema (#673). `sti` er objektene på
 * veien hit, så en funksjon som kaller seg selv eller en ring av funksjoner,
 * ikke gir feil 530 (#871).
 */
const SIKKERHET = `
WITH sikkerhet AS (
  SELECT object_id, CAST(CONCAT(N'/', object_id, N'/') AS nvarchar(max)) AS sti FROM sys.objects
   WHERE OBJECT_SCHEMA_NAME(object_id) = N'koe_sikkerhet' AND type IN ('FN', 'IF', 'TF', 'V')
  UNION SELECT object_id, CAST(CONCAT(N'/', object_id, N'/') AS nvarchar(max)) FROM sys.security_policies
  UNION ALL
  SELECT d.referenced_id, CAST(CONCAT(s.sti, d.referenced_id, N'/') AS nvarchar(max))
    FROM sys.sql_expression_dependencies d JOIN sikkerhet s ON s.object_id = d.referencing_id
    JOIN sys.objects o ON o.object_id = d.referenced_id
   WHERE o.type IN ('FN', 'IF', 'TF', 'V') AND d.referenced_minor_id = 0
     AND CHARINDEX(CONCAT(N'/', d.referenced_id, N'/'), s.sti) = 0
)`;

/**
 * Katalogvakten (#608, #643). En tekstkolonne trenger kontrollen mot mellomrom
 * til slutt når den sammenliknes med `=`: i en indeksnøkkel, i en fremmednøkkel
 * (begge sider), i en kontroll som godtar en lukket mengde verdier, eller når
 * policyen, en funksjon i `koe_sikkerhet` eller en funksjon eller visning de
 * leser, leser den (`sys.sql_expression_dependencies`). Resten står i `OGSAA_KONTROLL`. Vakten
 * leser kolonnene og definisjonene i katalogen, ikke navnene på kontrollene.
 * Kontrollen må være på og betrodd, og definisjonen må være lik en av `MALER`,
 * slik basen normaliserer den.
 */
const TEKSTKOLONNER = `
${SIKKERHET}
SELECT OBJECT_SCHEMA_NAME(c.object_id) + N'.' + OBJECT_NAME(c.object_id) + N'.' + c.name AS kolonne,
       TYPE_NAME(c.system_type_id) AS type, c.max_length AS bytes, c.collation_name AS sortering,
       CAST(IIF(EXISTS (SELECT 1 FROM sys.index_columns ic
                         WHERE ic.object_id = c.object_id AND ic.column_id = c.column_id AND ic.key_ordinal > 0)
             OR EXISTS (SELECT 1 FROM sys.foreign_key_columns f
                         WHERE (f.parent_object_id = c.object_id AND f.parent_column_id = c.column_id)
                            OR (f.referenced_object_id = c.object_id AND f.referenced_column_id = c.column_id)),
                1, 0) AS bit) AS i_noekkel,
       CAST(IIF(EXISTS (SELECT 1 FROM sys.sql_expression_dependencies d
                         WHERE d.referenced_id = c.object_id AND d.referenced_minor_id = c.column_id
                           AND d.referencing_id IN (SELECT object_id FROM sikkerhet)),
                1, 0) AS bit) AS i_sikkerhet
  FROM sys.columns c JOIN sys.tables t ON t.object_id = c.object_id
 WHERE t.is_ms_shipped = 0 AND TYPE_NAME(c.system_type_id) IN (N'nvarchar', N'nchar', N'varchar', N'char')`;
/**
 * `sys.sql_expression_dependencies` har kolonnen bare for en referanse med
 * `SCHEMABINDING`; ellers er `referenced_minor_id` 0, og kravet ville ikke blitt
 * utledet. Policyen binder predikatfunksjonene (`tilgang.test.ts`), så dette
 * gjelder de andre funksjonene i `koe_sikkerhet` og funksjonene og visningene de
 * leser, i hvilket som helst skjema (#673).
 */
const UBUNDNE_SIKKERHETSFUNKSJONER = `
${SIKKERHET}
SELECT DISTINCT OBJECT_SCHEMA_NAME(m.object_id) + N'.' + OBJECT_NAME(m.object_id) AS funksjon
  FROM sys.sql_modules m
 WHERE m.object_id IN (SELECT object_id FROM sikkerhet) AND m.is_schema_bound = 0`;
const KONTROLLER = `
SELECT OBJECT_SCHEMA_NAME(parent_object_id) + N'.' + OBJECT_NAME(parent_object_id) AS tabell,
       COL_NAME(parent_object_id, parent_column_id) AS kolonne, name AS navn, definition AS definisjon,
       CAST(IIF(is_disabled = 0 AND is_not_trusted = 0, 1, 0) AS bit) AS ok
  FROM sys.check_constraints`;
const FREMMEDNOEKLER = `
SELECT OBJECT_SCHEMA_NAME(f.parent_object_id) + N'.' + OBJECT_NAME(f.parent_object_id) + N'.'
         + COL_NAME(fc.parent_object_id, fc.parent_column_id) AS fra,
       OBJECT_SCHEMA_NAME(f.referenced_object_id) + N'.' + OBJECT_NAME(f.referenced_object_id) + N'.'
         + COL_NAME(fc.referenced_object_id, fc.referenced_column_id) AS til,
       CAST(IIF(f.is_disabled = 0 AND f.is_not_trusted = 0, 1, 0) AS bit) AS ok
  FROM sys.foreign_keys f JOIN sys.foreign_key_columns fc ON fc.constraint_object_id = f.object_id`;

interface Katalog {
  kolonner: {
    kolonne: string;
    type: string;
    bytes: number;
    sortering: string;
    i_noekkel: boolean;
    i_sikkerhet: boolean;
  }[];
  kontroller: {
    tabell: string;
    kolonne: string | null;
    navn: string;
    definisjon: string;
    ok: boolean;
  }[];
  fremmednoekler: { fra: string; til: string; ok: boolean }[];
}

async function lesKatalog(base: Testbase): Promise<Katalog> {
  const les = async (s: string) => (await base.pool.request().query(s)).recordset;
  return {
    kolonner: await les(TEKSTKOLONNER),
    kontroller: await les(KONTROLLER),
    fremmednoekler: await les(FREMMEDNOEKLER),
  };
}

/**
 * Kolonnene utenfor det vakten utleder som #566 og #581 krever kontrollen for,
 * med grunnen. Listen er lukket: en linje for en kolonne vakten alt utleder,
 * gjør testen rød.
 */
const OGSAA_KONTROLL: Record<string, string> = {
  'koe.hendelse.refererer_til_event_id': 'Viser til en event_id og sammenliknes med den (#566).',
  'koe.notat.refererer_til_event_id': 'Viser til en event_id og sammenliknes med den (#566).',
  'koe.projects.organisasjon_id': 'Organisasjonen er en ID og sammenliknes med = (#581).',
  'koe.sak_metadata.sakstype':
    'Sakstypen velger regelsettet og sammenliknes med = (20261016230000_skranker.sql).',
};

/**
 * Hvorfor en kolonne med krav kan stå uten kontrollen. Hver grunn kontrolleres
 * mot katalogen:
 * - `verdiene_fyller_kolonnen`: kontrollen godtar bare verdier som fyller hele
 *   kolonnen, så det er ikke plass til mellomrom etter;
 * - `fremmednoekkel`: kolonnen peker på en kolonne med fast lengde og er ikke
 *   lengre enn den, så en verdi med mellomrom etter svarer ikke til noen rad;
 * - `json`: kolonnen er et JSON-objekt som predikatet leser med `JSON_VALUE`, og sammenliknes
 *   ikke selv.
 */
type Grunn =
  | { grunn: 'verdiene_fyller_kolonnen'; kontroll: string }
  | { grunn: 'fremmednoekkel'; til: string }
  | { grunn: 'json'; kontroll: string };

/**
 * Tekstkolonnene med krav uten kontrollen. Listen er lukket: en ny kolonne får
 * kontrollen eller en linje her, og en linje for en kolonne som har fått
 * kontrollen, gjør testen rød.
 */
const UTEN_KONTROLL: Record<string, Grunn> = {
  'koe.hendelse.aktor_rolle': { grunn: 'verdiene_fyller_kolonnen', kontroll: 'hendelse_rolle' },
  'koe.notat.aktor_rolle': { grunn: 'verdiene_fyller_kolonnen', kontroll: 'notat_rolle' },
  'koe.godkjenningspakke.aktor_rolle': {
    grunn: 'verdiene_fyller_kolonnen',
    kontroll: 'godkjenningspakke_rolle',
  },
  'koe.godkjenningshandling.aktor_rolle': {
    grunn: 'verdiene_fyller_kolonnen',
    kontroll: 'godkjenningshandling_rolle',
  },
  'koe.catenda_contract_teams.contract_role': {
    grunn: 'verdiene_fyller_kolonnen',
    kontroll: 'contract_teams_role',
  },
  'koe.hendelse.data': { grunn: 'json', kontroll: 'hendelse_data_er_objekt' },
  'koe.sak_aapen.sak_id': { grunn: 'fremmednoekkel', til: 'koe.sak_metadata.sak_id' },
  'koe.hendelse.sak_id': { grunn: 'fremmednoekkel', til: 'koe.sak_metadata.sak_id' },
  'koe.notat.sak_id': { grunn: 'fremmednoekkel', til: 'koe.sak_metadata.sak_id' },
  'koe.kjernebuffer.sak_id': { grunn: 'fremmednoekkel', til: 'koe.sak_metadata.sak_id' },
  'koe.sak_catenda_topic.sak_id': { grunn: 'fremmednoekkel', til: 'koe.sak_metadata.sak_id' },
  'koe.jobb.sak_id': { grunn: 'fremmednoekkel', til: 'koe.sak_metadata.sak_id' },
  'koe.sak_kode.sak_id': { grunn: 'fremmednoekkel', til: 'koe.sak_metadata.sak_id' },
  'koe.leveringsoppdrag.sak_id': { grunn: 'fremmednoekkel', til: 'koe.hendelse.sak_id' },
  'koe.leveringsoppdrag.event_id': { grunn: 'fremmednoekkel', til: 'koe.hendelse.event_id' },
  'koe.kvittering.sak_id': { grunn: 'fremmednoekkel', til: 'koe.hendelse.sak_id' },
  'koe.kvittering.event_id': { grunn: 'fremmednoekkel', til: 'koe.hendelse.event_id' },
  'koe.vedlegg.lastet_opp_side': {
    grunn: 'verdiene_fyller_kolonnen',
    kontroll: 'vedlegg_lastet_opp_side',
  },
  'koe.vedlegg.sak_id': { grunn: 'fremmednoekkel', til: 'koe.sak_metadata.sak_id' },
  'koe.vedlegg_uten_sak.lastet_opp_side': {
    grunn: 'verdiene_fyller_kolonnen',
    kontroll: 'vedlegg_uten_sak_lastet_opp_side',
  },
  'koe.vedlegg.bundet_av_event_id': { grunn: 'fremmednoekkel', til: 'koe.hendelse.event_id' },
  'koe.sakrelasjon.sak_id': { grunn: 'fremmednoekkel', til: 'koe.hendelse.sak_id' },
  'koe.sakrelasjon.event_id': { grunn: 'fremmednoekkel', til: 'koe.hendelse.event_id' },
  'koe.sakrelasjon.fra_sak_id': { grunn: 'fremmednoekkel', til: 'koe.sak_metadata.sak_id' },
};

/**
 * De normaliserte formene basen lager for kontrollen, med `{k}` for kolonnen og
 * `{n}` for en fast lengde i byte. Mengden er lukket: en annen form godtas ikke,
 * også når den er like streng.
 */
const MALER = [
  // Synlige ASCII-tegn, for ID- og nøkkelkolonnene uten en strengere form (#609).
  "(NOT ([{k}]) collate Latin1_General_100_BIN2_UTF8 like N'%[^!-~]%')",
  "(datalength([{k}])=({n}) AND NOT ([{k}]) collate Latin1_General_100_BIN2_UTF8 like N'%[^0-9a-f]%')",
  '(TRY_CAST([{k}] AS [uniqueidentifier]) IS NOT NULL AND datalength([{k}])=({n}) AND ([{k}]) collate Latin1_General_100_BIN2_UTF8=lower([{k}]))',
  '([{k}] IS NULL OR TRY_CAST([{k}] AS [uniqueidentifier]) IS NOT NULL AND datalength([{k}])=({n}) AND ([{k}]) collate Latin1_General_100_BIN2_UTF8=lower([{k}]))',
  // Den lukkede tegnklassen for hendelsestypen og sakstypen, og for dokumentnøkkelen (#609).
  "(NOT ([{k}]) collate Latin1_General_100_BIN2_UTF8 like N'%[^a-z_]%')",
  "(NOT ([{k}]) collate Latin1_General_100_BIN2_UTF8 like N'%[^-a-z0-9_]%')",
  // Et navn på én linje, uten mellomrom av noe slag i endene (#1408, #721).
  '([koe].[navn_paa_en_linje]([{k}])=(1))',
  '([{k}] IS NULL OR [koe].[navn_paa_en_linje]([{k}])=(1))',
];

/**
 * Sorteringen hver tekstkolonne må ha. Kontrollene, `=`, `IN` og nøklene skiller
 * da hvert tegn og store og små bokstaver (#609, #704).
 */
const BIN2 = 'Latin1_General_100_BIN2_UTF8';

/** Tekstkolonnene med en annen sortering enn `BIN2`. */
const utenBinaerSortering = (k: Katalog) =>
  k.kolonner.filter((c) => c.sortering !== BIN2).map((c) => c.kolonne);

const iRegExp = (t: string) => t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
const tegnklassekontroll = (k: string) => MALER[0].replaceAll('{k}', k);

/** Malen definisjonen er lik for kolonnen `k`, med den faste lengden når malen har en. */
function form(k: string, definisjon: string): { lengde?: number } | undefined {
  for (const mal of MALER) {
    const moenster = mal
      .split(/(\{k\}|\{n\})/)
      .map((d) => (d === '{k}' ? iRegExp(k) : d === '{n}' ? '(\\d+)' : iRegExp(d)))
      .join('');
    const treff = new RegExp(`^${moenster}$`).exec(definisjon);
    if (treff) return treff[1] === undefined ? {} : { lengde: Number(treff[1]) };
  }
  return undefined;
}

/** Verdiene i en kontroll på formen `([k]=N'a' OR [k]='b' …)`, ellers `undefined`. */
function verdimengde(k: string, definisjon: string): string[] | undefined {
  const literal = "N?'((?:[^']|'')*)'";
  const ledd = `\\[${iRegExp(k)}\\]=${literal}`;
  if (!new RegExp(`^\\(${ledd}(?: OR ${ledd})*\\)$`).test(definisjon)) return undefined;
  return [...definisjon.matchAll(new RegExp(`=${literal}`, 'g'))].map((t) =>
    t[1].replaceAll("''", "'")
  );
}

function del(kolonne: string): [string, string] {
  const punkt = kolonne.lastIndexOf('.');
  return [kolonne.slice(0, punkt), kolonne.slice(punkt + 1)];
}

const kontrollerPaa = (k: Katalog, kolonne: string) =>
  k.kontroller.filter((c) => c.tabell === del(kolonne)[0]);

/** Kolonnene vakten selv utleder krav for, som `skjema.tabell.kolonne`. */
function utledet(k: Katalog): Set<string> {
  return new Set(
    k.kolonner
      .filter(
        (c) =>
          c.i_noekkel ||
          c.i_sikkerhet ||
          kontrollerPaa(k, c.kolonne).some((kt) => verdimengde(del(c.kolonne)[1], kt.definisjon))
      )
      .map((c) => c.kolonne)
  );
}

/** Kolonnene vakten krever kontrollen for, sortert. */
function kolonnerMedKrav(k: Katalog): string[] {
  return [...new Set([...utledet(k), ...Object.keys(OGSAA_KONTROLL)])].sort();
}

/** Malene som kolonnen har en kontroll for, på og betrodd. */
const former = (k: Katalog, kolonne: string) =>
  kontrollerPaa(k, kolonne)
    .filter((c) => c.ok)
    .map((c) => form(del(kolonne)[1], c.definisjon))
    .filter((f) => f !== undefined);

/** Kolonnene med krav som mangler en kontroll etter en av malene, på og betrodd. */
function utenKontroll(k: Katalog): string[] {
  return kolonnerMedKrav(k).filter((kolonne) => former(k, kolonne).length === 0);
}

/** Den faste lengden i byte på kolonnen: fra kontrollen, eller fra fremmednøkkelen den peker med. */
function fastLengde(k: Katalog, kolonne: string): number | undefined {
  const fra = former(k, kolonne).find((f) => f.lengde !== undefined)?.lengde;
  if (fra !== undefined) return fra;
  const bytes = k.kolonner.find((c) => c.kolonne === kolonne)?.bytes ?? -1;
  for (const f of k.fremmednoekler.filter((f) => f.fra === kolonne && f.ok)) {
    const lengde = fastLengde(k, f.til);
    if (lengde !== undefined && bytes > 0 && bytes <= lengde) return lengde;
  }
  return undefined;
}

/** Lengden i byte av `v` i kolonnens koding: UTF-16 for `nchar` og `nvarchar`, ellers sorteringens tegnsett. */
function bytesI(c: Katalog['kolonner'][number], v: string): number {
  if (c.type.startsWith('n')) return Buffer.byteLength(v, 'utf16le');
  return c.sortering.endsWith('_UTF8')
    ? Buffer.byteLength(v, 'utf8')
    : Buffer.byteLength(v, 'latin1');
}

/** Linjene i `grunner` der grunnen ikke holder i katalogen. */
function uholdbareGrunner(k: Katalog, grunner: Record<string, Grunn> = UTEN_KONTROLL): string[] {
  return Object.entries(grunner)
    .filter(([kolonne, g]) => {
      const c = k.kolonner.find((c) => c.kolonne === kolonne);
      if (!c) return true;
      if (g.grunn === 'fremmednoekkel') {
        const lengde = fastLengde(k, g.til);
        return (
          !k.fremmednoekler.some((f) => f.fra === kolonne && f.til === g.til && f.ok) ||
          lengde === undefined ||
          c.bytes > lengde
        );
      }
      const kontroll = kontrollerPaa(k, kolonne).find((kt) => kt.navn === g.kontroll && kt.ok);
      if (g.grunn === 'json') return !kontroll?.definisjon.toLowerCase().includes('isjson');
      const verdier = kontroll && verdimengde(del(kolonne)[1], kontroll.definisjon);
      return !verdier || verdier.some((v) => bytesI(c, v) !== c.bytes);
    })
    .map(([kolonne]) => kolonne)
    .sort();
}

/**
 * Fritekstkolonnene der «tom» prøves med `LEN`: en tekst av bare mellomrom er tom
 * (`20261020070000_tom_og_tegnklasse.sql`). Listen er lukket: en linje for en
 * kolonne uten en `LEN`-kontroll gjør testen rød.
 */
const FRITEKST_MED_LEN: Record<string, string> = {
  'koe.notat.tekst': 'Notatet er fritekst.',
  'koe.jobb.tittel': 'Tittelen på topicen er fritekst.',
  'koe.vedlegg.filnavn': 'Filnavnet er fritekst fra brukeren.',
  'koe.kontraktsparter.byggherre_navn': 'Navnet på byggherren er fritekst fra driften (#1398).',
  'koe.kontraktsparter.totalentreprenor_navn':
    'Navnet på totalentreprenøren er fritekst fra driften (#1398).',
};

/** Kontrollene på tekstkolonnen som prøver den med `LEN`. */
function lenKontroller(k: Katalog, kolonne: string) {
  const len = new RegExp(`\\blen\\(\\[${iRegExp(del(kolonne)[1])}\\]\\)`);
  return kontrollerPaa(k, kolonne).filter((kt) => len.test(kt.definisjon));
}

/**
 * Kontrollene som prøver en tekstkolonne utenfor `fritekst` med `LEN`. «Tom» er da
 * ingen byte, som i prosedyrene (`DATALENGTH`): `LEN` ser bort fra mellomrom til
 * slutt, og en verdi av bare mellomrom får navnet på feil kontroll i 547 (#704).
 * Kolonnen trenger ingen mal: også en ID uten form fanges (#889 punkt 4).
 */
function tomMedLen(k: Katalog, fritekst: Record<string, string> = FRITEKST_MED_LEN): string[] {
  return k.kolonner
    .filter((c) => !(c.kolonne in fritekst))
    .flatMap((c) => lenKontroller(k, c.kolonne))
    .map((kt) => kt.navn)
    .sort();
}

/** Linjene i `fritekst` for en kolonne som ikke finnes eller ikke har en `LEN`-kontroll. */
const fritekstUtenLen = (k: Katalog, fritekst: Record<string, string> = FRITEKST_MED_LEN) =>
  Object.keys(fritekst)
    .filter(
      (kolonne) =>
        !k.kolonner.some((c) => c.kolonne === kolonne) || lenKontroller(k, kolonne).length === 0
    )
    .sort();

/**
 * Kontrollene som heter `…_tegnklasse`, men ikke er den kontrollen på sin
 * kolonne, på og betrodd, og de som fortsatt heter `…_uten_mellomrom` (#609).
 */
function uthulteKontroller(k: Katalog): string[] {
  return k.kontroller
    .filter((c) => c.navn.endsWith('_tegnklasse') || c.navn.endsWith('_uten_mellomrom'))
    .filter((c) => !c.ok || !c.kolonne || c.definisjon !== tegnklassekontroll(c.kolonne))
    .map((c) => c.navn)
    .sort();
}

describe('katalogvakten for mellomrom (#608, #643), på en katalog i minnet', () => {
  const kontroll = (
    tabell: string,
    kolonne: string,
    definisjon: string,
    navn = `${kolonne}_k`
  ) => ({
    tabell,
    kolonne,
    navn,
    definisjon,
    ok: true,
  });
  const kolonne = (
    kolonne: string,
    bytes: number,
    valg: { noekkel?: boolean; sikkerhet?: boolean; type?: string } = {}
  ) => ({
    kolonne,
    type: valg.type ?? 'nvarchar',
    bytes,
    sortering: BIN2,
    i_noekkel: valg.noekkel ?? false,
    i_sikkerhet: valg.sikkerhet ?? false,
  });
  const katalog = (): Katalog => ({
    kolonner: [
      kolonne('koe.projects.id', 200, { noekkel: true }),
      kolonne('koe.projects.name', 400),
      kolonne('koe.notat.aktor_team_id', 64, { sikkerhet: true }),
      kolonne('koe.notat.refererer_til_event_id', 72),
      kolonne('koe.notat.aktor_rolle', 4, { sikkerhet: true }),
      kolonne('koe.sak_metadata.sak_id', 72, { noekkel: true }),
      kolonne('koe.notat.sak_id', 72, { noekkel: true }),
    ],
    kontroller: [
      kontroll('koe.projects', 'id', tegnklassekontroll('id'), 'projects_id_tegnklasse'),
      kontroll(
        'koe.notat',
        'aktor_team_id',
        "(datalength([aktor_team_id])=(64) AND NOT ([aktor_team_id]) collate Latin1_General_100_BIN2_UTF8 like N'%[^0-9a-f]%')"
      ),
      kontroll(
        'koe.notat',
        'refererer_til_event_id',
        '([refererer_til_event_id] IS NULL OR TRY_CAST([refererer_til_event_id] AS [uniqueidentifier]) IS NOT NULL AND datalength([refererer_til_event_id])=(72) AND ([refererer_til_event_id]) collate Latin1_General_100_BIN2_UTF8=lower([refererer_til_event_id]))'
      ),
      kontroll(
        'koe.notat',
        'aktor_rolle',
        "([aktor_rolle]=N'BH' OR [aktor_rolle]=N'TE')",
        'notat_rolle'
      ),
      kontroll(
        'koe.sak_metadata',
        'sak_id',
        '(TRY_CAST([sak_id] AS [uniqueidentifier]) IS NOT NULL AND datalength([sak_id])=(72) AND ([sak_id]) collate Latin1_General_100_BIN2_UTF8=lower([sak_id]))'
      ),
    ],
    fremmednoekler: [{ fra: 'koe.notat.sak_id', til: 'koe.sak_metadata.sak_id', ok: true }],
  });
  const grunner: Record<string, Grunn> = {
    'koe.notat.aktor_rolle': { grunn: 'verdiene_fyller_kolonnen', kontroll: 'notat_rolle' },
    'koe.notat.sak_id': { grunn: 'fremmednoekkel', til: 'koe.sak_metadata.sak_id' },
  };
  /** Avvikene blant kolonnene i katalogen i minnet; `OGSAA_KONTROLL` finnes bare i basen. */
  const krav = (k: Katalog) =>
    utenKontroll(k).filter((n) => k.kolonner.some((c) => c.kolonne === n) && !(n in grunner));

  it('kontrollsak: kolonnene med kontrollen etter en mal eller en grunn som holder, gir ingen avvik', () => {
    expect(krav(katalog())).toEqual([]);
    expect(uholdbareGrunner(katalog(), grunner)).toEqual([]);
    expect(uthulteKontroller(katalog())).toEqual([]);
  });

  it('en ny tabell med prosjekt_id i en nøkkel uten kontrollen gir avvik', () => {
    const k = katalog();
    k.kolonner.push(kolonne('koe.ny.prosjekt_id', 200, { noekkel: true }));
    expect(krav(k)).toEqual(['koe.ny.prosjekt_id']);
  });

  it('en kolonne koe_sikkerhet leser, uten kontrollen, gir avvik også når den ikke er i en nøkkel', () => {
    const k = katalog();
    k.kontroller = k.kontroller.filter((c) => c.kolonne !== 'aktor_team_id');
    expect(krav(k)).toEqual(['koe.notat.aktor_team_id']);
  });

  it.each([
    ['N foran verdiene', "([spor]=N'frist' OR [spor]=N'vederlag')"],
    ['verdiene uten N foran', "([spor]='frist' OR [spor]='vederlag')"],
    ['et escapet anførselstegn', "([spor]=N'frist' OR [spor]=N'a''b')"],
  ])('en kolonne med en lukket verdimengde (%s) uten kontrollen gir avvik', (_, definisjon) => {
    const k = katalog();
    k.kolonner.push(kolonne('koe.notat.spor', 40));
    k.kontroller.push(kontroll('koe.notat', 'spor', definisjon));
    expect(krav(k)).toEqual(['koe.notat.spor']);
  });

  it('en kontroll med riktig navn og innholdet byttet til 1=1 gir avvik', () => {
    const k = katalog();
    k.kontroller[0].definisjon = '((1)=(1))';
    expect(krav(k)).toEqual(['koe.projects.id']);
    expect(uthulteKontroller(k)).toEqual(['projects_id_tegnklasse']);
  });

  it('en kontroll som er slått av eller ikke betrodd, gir avvik', () => {
    const k = katalog();
    k.kontroller[0].ok = false;
    expect(krav(k)).toEqual(['koe.projects.id']);
    expect(uthulteKontroller(k)).toEqual(['projects_id_tegnklasse']);
  });

  it.each([
    [
      'med OR',
      "(datalength([aktor_team_id])=(64) AND NOT ([aktor_team_id]) collate Latin1_General_100_BIN2_UTF8 like N'%[^0-9a-f]%' OR (1)=(1))",
    ],
    ['uten fast lengde', '(len([aktor_team_id])>(0))'],
    ['inne i NOT (…)', '(NOT (NOT (1)=(1) AND datalength([aktor_team_id])=(64) AND (1)=(1)))'],
    [
      'inne i NOT (…) med en parentes i en streng',
      "(NOT ([aktor_team_id] like N')' AND datalength([aktor_team_id])=(64) AND [aktor_team_id] like N'('))",
    ],
    [
      'i et CASE WHEN',
      '(case when (1)=(0) AND datalength([aktor_team_id])=(64) AND (1)=(0) then (0) else (1) end=(1))',
    ],
    [
      'for en annen kolonne',
      "(datalength([x])=(64) AND NOT ([x]) collate Latin1_General_100_BIN2_UTF8 like N'%[^0-9a-f]%')",
    ],
  ])('en definisjon utenfor malene, %s, godtas ikke', (_, definisjon) => {
    const k = katalog();
    k.kontroller[1].definisjon = definisjon;
    expect(krav(k)).toEqual(['koe.notat.aktor_team_id']);
  });

  it('verdiene_fyller_kolonnen holder ikke når kolonnen blir bredere enn verdiene', () => {
    const k = katalog();
    k.kolonner.find((c) => c.kolonne === 'koe.notat.aktor_rolle')!.bytes = 20;
    expect(uholdbareGrunner(k, grunner)).toEqual(['koe.notat.aktor_rolle']);
  });

  it('fremmednoekkel holder ikke når kolonnen blir lengre enn målet, eller nøkkelen slås av', () => {
    const bredere = katalog();
    bredere.kolonner.find((c) => c.kolonne === 'koe.notat.sak_id')!.bytes = 74;
    expect(uholdbareGrunner(bredere, grunner)).toEqual(['koe.notat.sak_id']);
    const avslaatt = katalog();
    avslaatt.fremmednoekler[0].ok = false;
    expect(uholdbareGrunner(avslaatt, grunner)).toEqual(['koe.notat.sak_id']);
  });

  it('fremmednoekkel holder ikke når den faste lengden kommer fra en annen nøkkel enn målet (#673)', () => {
    const k = katalog();
    k.kontroller = k.kontroller.filter((c) => c.tabell !== 'koe.sak_metadata');
    k.kolonner.push(kolonne('koe.hendelse.event_id', 72, { noekkel: true }));
    k.kontroller.push(
      kontroll(
        'koe.hendelse',
        'event_id',
        '(TRY_CAST([event_id] AS [uniqueidentifier]) IS NOT NULL AND datalength([event_id])=(72) AND ([event_id]) collate Latin1_General_100_BIN2_UTF8=lower([event_id]))'
      )
    );
    k.fremmednoekler.push({ fra: 'koe.notat.sak_id', til: 'koe.hendelse.event_id', ok: true });
    expect(uholdbareGrunner(k, grunner)).toEqual(['koe.notat.sak_id']);
  });

  it('fremmednoekkel holder ikke når kolonnens egen kontroll gir lengden, men målet ikke har fast lengde (#673)', () => {
    const k = katalog();
    k.kontroller = k.kontroller.filter((c) => c.tabell !== 'koe.sak_metadata');
    k.kontroller.push(
      kontroll(
        'koe.notat',
        'sak_id',
        '(TRY_CAST([sak_id] AS [uniqueidentifier]) IS NOT NULL AND datalength([sak_id])=(72) AND ([sak_id]) collate Latin1_General_100_BIN2_UTF8=lower([sak_id]))'
      )
    );
    expect(uholdbareGrunner(k, grunner)).toEqual(['koe.notat.sak_id']);
  });

  it.each<[string, string, number, string, string[]]>([
    ['varchar med UTF-8 og en verdi utenfor ASCII', 'varchar', 2, BIN2, []],
    ['varchar med UTF-8 og en for bred kolonne', 'varchar', 3, BIN2, ['koe.notat.spor']],
    ['varchar med Latin1', 'varchar', 1, 'Latin1_General_100_BIN2', []],
    ['nvarchar', 'nvarchar', 2, BIN2, []],
  ])(
    'verdiene_fyller_kolonnen regner lengden i byte i kolonnens koding: %s (#673)',
    (_, type, bytes, sortering, uholdbare) => {
      const k = katalog();
      k.kolonner.push({ ...kolonne('koe.notat.spor', bytes, { type }), sortering });
      k.kontroller.push(kontroll('koe.notat', 'spor', "([spor]='æ')", 'notat_spor'));
      const g: Record<string, Grunn> = {
        'koe.notat.spor': { grunn: 'verdiene_fyller_kolonnen', kontroll: 'notat_spor' },
      };
      expect(uholdbareGrunner(k, g)).toEqual(uholdbare);
    }
  );

  it('en kontroll som fortsatt heter …_uten_mellomrom, med RTRIM, gir avvik (#609)', () => {
    const k = katalog();
    k.kontroller[0] = kontroll(
      'koe.projects',
      'id',
      '(datalength([id])=datalength(rtrim([id])))',
      'projects_id_uten_mellomrom'
    );
    expect(krav(k)).toEqual(['koe.projects.id']);
    expect(uthulteKontroller(k)).toEqual(['projects_id_uten_mellomrom']);
  });

  it('«ikke tom» med LEN på en kolonne med tegnklassen gir avvik, med DATALENGTH ikke (#704)', () => {
    const k = katalog();
    k.kontroller.push(kontroll('koe.projects', 'id', '(len([id])>(0))', 'projects_id'));
    k.kontroller.push(kontroll('koe.projects', 'name', '(len([name])>(0))', 'projects_name'));
    const fritekst = { 'koe.projects.name': 'Navnet er fritekst.' };
    expect(tomMedLen(k, fritekst)).toEqual(['projects_id']);
    k.kontroller.at(-2)!.definisjon = '(datalength([id])>(0))';
    expect(tomMedLen(k, fritekst)).toEqual([]);
    expect(fritekstUtenLen(k, fritekst)).toEqual([]);
  });

  it('«ikke tom» med LEN på en ID-kolonne uten en mal gir avvik, og en fritekstkolonne utenfor listen også (#889 punkt 4)', () => {
    const k = katalog();
    k.kolonner.push(kolonne('koe.jobb.catenda_id', 200));
    k.kontroller.push(
      kontroll('koe.jobb', 'catenda_id', '(len([catenda_id])>(0))', 'jobb_catenda_id')
    );
    k.kontroller.push(kontroll('koe.projects', 'name', '(len([name])>(0))', 'projects_name'));
    expect(tomMedLen(k, {})).toEqual(['jobb_catenda_id', 'projects_name']);
  });

  it('en linje i fritekstlisten for en kolonne uten en LEN-kontroll gir avvik', () => {
    const k = katalog();
    expect(fritekstUtenLen(k, { 'koe.projects.name': 'x', 'koe.finnes.ikke': 'x' })).toEqual([
      'koe.finnes.ikke',
      'koe.projects.name',
    ]);
  });

  it('en kolonne med en annen sortering enn den binære gir avvik (#609)', () => {
    const k = katalog();
    k.kolonner[0].sortering = 'SQL_Latin1_General_CP1_CI_AS';
    expect(utenBinaerSortering(k)).toEqual(['koe.projects.id']);
  });
});

/** Fila fra repoets rot. */
const lesFil = (sti: string) => readFileSync(new URL(`../../${sti}`, import.meta.url), 'utf8');

/** `navn` i hver `[[hendelse]]` i et register i `docs/datamodell/`. */
function hendelsesnavn(sti: string): string[] {
  return lesFil(sti)
    .split(/^\[\[/m)
    .filter((blokk) => blokk.startsWith('hendelse]]'))
    .map((blokk) => /^navn = "([^"]*)"$/m.exec(blokk)?.[1] ?? `${sti}: blokk uten navn`);
}

/**
 * De kjente verdiene for kolonnene med den lukkede tegnklassen (#609): kjernens
 * typer (`kjernehendelser.toml`, som `register.test.ts` holder lik kjernen) og
 * sakstypen i kjernen.
 */
const KJENTE_VERDIER: Record<string, string[]> = {
  'koe.hendelse.event_type': hendelsesnavn('docs/datamodell/kjernehendelser.toml'),
  'koe.sak_metadata.sakstype': [KRAV_OM_ENDRINGSORDRE],
};

describe.skipIf(!SQLSERVER_TILKOBLING)('mellomrom til slutt i SQL Server', () => {
  let base: Testbase;
  let bruker: string;

  beforeAll(async () => {
    base = await opprettMigrertTestbase('mellomrom', { maks: 8 });
    bruker = await catendaBruker(base.pool);
    await base.pool
      .request()
      .input('p', sql.NVarChar(100), P1)
      .input('u', sql.UniqueIdentifier, bruker)
      .input('s', sql.NVarChar(32), team())
      .input('t', sql.NVarChar(32), TE1).batch(`
        INSERT koe.projects (id, name, organisasjon_id, is_active) VALUES (@p, N'P1', N'org', 1);
        INSERT koe.app_project_memberships
          (project_id, user_id, catenda_subject, display_name, role, viewer_override, active)
        VALUES (@p, @u, @s, N'', N'member', 0, 1);
        INSERT koe.catenda_contract_teams (internal_project_id, team_id, contract_role) VALUES (@p, @t, N'TE');
        INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, topic_board_id, is_active) VALUES (@p, NEWID(), NEWID(), NEWID(), 1);`);
  }, 240_000);
  afterAll(async () => {
    await base?.slett();
  }, 60_000);

  /** Én transaksjon som eieren, med konteksten til TE1 i P1 satt først. */
  function iKontekst<T>(arbeid: (r: Foresp) => Promise<T>) {
    return iTransaksjon(base.pool, { aktor: bruker, prosjekt: P1, side: 'TE', team: TE1 }, arbeid);
  }

  type Overstyring = { tabell: string; rad: Rad };

  /**
   * Saken, det første brevet, oppdraget, bufferen og et notat i én transaksjon,
   * med én kolonne i én tabell overstyrt.
   */
  function lagreSak(o?: Overstyring) {
    const med = (tabell: string, rad: Rad) => (o?.tabell === tabell ? { ...rad, ...o.rad } : rad);
    const sakId = randomUUID();
    const eventId = randomUUID();
    const oppdragId = randomUUID();
    return iKontekst(async (r) => {
      const s = med('sak_metadata', {
        sak_id: sakId,
        prosjekt_id: P1,
        sakstype: 'endringsforespoersel',
        created_by: bruker,
      });
      await settInn(r, 'sak_metadata', s);
      await settInn(
        r,
        'hendelse',
        med('hendelse', {
          event_id: eventId,
          sak_id: s.sak_id,
          prosjekt_id: P1,
          event_type: 'sak_opprettet',
          versjon: 1,
          tidsstempel: new Date(),
          aktor_id: bruker,
          aktor_rolle: 'TE',
          aktor_team_id: TE1,
          refererer_til_event_id: null,
          format: 1,
          data: '{}',
          transaksjon: { sql: 'CURRENT_TRANSACTION_ID()' },
          skriving: { sql: "TRY_CAST(SESSION_CONTEXT(N'koe_skriving') AS uniqueidentifier)" },
        })
      );
      await settInn(
        r,
        'leveringsoppdrag',
        med('leveringsoppdrag', {
          id: oppdragId,
          prosjekt_id: P1,
          sak_id: s.sak_id,
          event_id: eventId,
          dokumentnoekkel: eventId,
          // Triggeren legger inn jobben for kommentaren, som krever Catenda-prosjektet i målet.
          innhold: JSON.stringify({ maal: { catenda_project_id: randomUUID() } }),
          innhold_sha256: 'a'.repeat(64),
        })
      );
      await settInn(
        r,
        'kjernebuffer',
        med('kjernebuffer', {
          sak_id: s.sak_id,
          prosjekt_id: P1,
          visning: '{}',
          projeksjonsversjon: 1,
          regelversjon: 1,
          leserformat: 1,
          saksversjon: 1,
        })
      );
      await settInn(
        r,
        'notat',
        med('notat', {
          notat_id: randomUUID(),
          sak_id: s.sak_id,
          prosjekt_id: P1,
          aktor_id: bruker,
          aktor_rolle: 'TE',
          aktor_team_id: TE1,
          tekst: 'Internt notat',
          spor: 'frist',
          refererer_til_event_id: eventId,
        })
      );
      return oppdragId;
    });
  }

  /**
   * Dokumentkvitteringen for et nytt oppdrag, satt inn som `koe_jobbkjoerer`, som
   * blokkpredikatet krever, i en egen transaksjon med retten gitt og trukket tilbake
   * der. Ved en feil rulles transaksjonen tilbake før `REVERT`: en avbrutt transaksjon
   * gir 3930 på `REVERT`, og forbindelsen gikk tilbake til poolen som kjøreveien.
   */
  async function lagreKvittering(catendaId: string) {
    const oppdragId = await lagreSak();
    return base.pool
      .request()
      .input('oppdrag', sql.UniqueIdentifier, oppdragId)
      .input('prosjekt', sql.NVarChar(100), P1)
      .input('catenda_id', sql.NVarChar(100), catendaId)
      .input('forsoek', sql.UniqueIdentifier, randomUUID()).query(`
        BEGIN TRANSACTION;
        GRANT INSERT ON koe.leveringskvittering TO koe_jobbkjoerer;
        EXECUTE AS USER = 'koe_jobbkjoerer';
        BEGIN TRY
          INSERT koe.leveringskvittering (leveringsoppdrag_id, operasjon, prosjekt_id, catenda_id, forsoek_id)
          VALUES (@oppdrag, N'dokument', @prosjekt, @catenda_id, @forsoek);
        END TRY
        BEGIN CATCH IF XACT_STATE() <> 0 ROLLBACK; REVERT; THROW; END CATCH;
        REVERT;
        REVOKE INSERT ON koe.leveringskvittering FROM koe_jobbkjoerer;
        COMMIT;`);
  }

  describe('sakstabellene', () => {
    it('kontrollsak: saken, brevet, oppdraget, bufferen og notatet lagres i den eksakte formen', async () => {
      await lagreSak();
    });

    it('kontrollsak: en dokumentkvittering med en UUID som Catenda-ID lagres', async () => {
      await lagreKvittering(randomUUID());
    });

    it.each<[string, string, string]>([
      ['bare mellomrom', '   ', 'leveringskvittering_catenda_id_tegnklasse'],
      ['en tab', `${randomUUID()}\t`, 'leveringskvittering_catenda_id_tegnklasse'],
      ['en NBSP', `${randomUUID()}\u00a0`, 'leveringskvittering_catenda_id_tegnklasse'],
      ['ingen tegn', '', 'leveringskvittering_catenda_id_ikke_tom'],
    ])(
      'leveringskvittering.catenda_id avviser en ID med %s (547, #889 punkt 5)',
      async (_, catendaId, begrensning) => {
        const feil = await avvisningMedMelding(lagreKvittering(catendaId));
        expect(feil?.nummer).toBe(CHECK_BRUDD);
        expect(feil?.melding).toContain(begrensning);
      }
    );

    it.each<[string, string, Rad, string]>([
      [
        'sak_metadata',
        'prosjekt_id',
        { prosjekt_id: `${P1} ` },
        'sak_metadata_prosjekt_id_tegnklasse',
      ],
      [
        'sak_metadata',
        'sakstype',
        { sakstype: 'endringsforespoersel ' },
        'sak_metadata_sakstype_form',
      ],
      ['hendelse', 'prosjekt_id', { prosjekt_id: `${P1} ` }, 'hendelse_prosjekt_id_tegnklasse'],
      ['hendelse', 'event_type', { event_type: 'sak_opprettet ' }, 'hendelse_event_type_form'],
      ['notat', 'prosjekt_id', { prosjekt_id: `${P1} ` }, 'notat_prosjekt_id_tegnklasse'],
      ['notat', 'spor', { spor: 'frist ' }, 'notat_spor_tegnklasse'],
      [
        'leveringsoppdrag',
        'prosjekt_id',
        { prosjekt_id: `${P1} ` },
        'leveringsoppdrag_prosjekt_id_tegnklasse',
      ],
      [
        'leveringsoppdrag',
        'dokumentnoekkel',
        { dokumentnoekkel: 'nokkel ' },
        'leveringsoppdrag_dokumentnoekkel_form',
      ],
      [
        'kjernebuffer',
        'prosjekt_id',
        { prosjekt_id: `${P1} ` },
        'kjernebuffer_prosjekt_id_tegnklasse',
      ],
    ])('%s.%s avviser mellomrom til slutt (547)', async (tabell, _, rad, begrensning) => {
      const feil = await avvisningMedMelding(lagreSak({ tabell, rad }));
      expect(feil?.nummer).toBe(CHECK_BRUDD);
      expect(feil?.melding).toContain(begrensning);
    });

    it.each(
      ['\t', '\u00a0', '\u3000', '\u200b', 'A'].flatMap(
        (tegn) =>
          [
            [
              'sak_metadata',
              { sakstype: `endringsforespoersel${tegn}` },
              'sak_metadata_sakstype_form',
            ],
            ['hendelse', { event_type: `sak_opprettet${tegn}` }, 'hendelse_event_type_form'],
            [
              'leveringsoppdrag',
              { dokumentnoekkel: `nokkel${tegn}` },
              'leveringsoppdrag_dokumentnoekkel_form',
            ],
          ] as [string, Rad, string][]
      )
    )(
      '%s avviser et tegn utenfor tegnklassen (547, #609): %o',
      async (tabell, rad, begrensning) => {
        const feil = await avvisningMedMelding(lagreSak({ tabell, rad }));
        expect(feil?.nummer).toBe(CHECK_BRUDD);
        expect(feil?.melding).toContain(begrensning);
      }
    );

    it.each(
      ['\t', '\u00a0', '\u3000', '\u200b', '\ufeff', '\u0000', 'æ', ' x'].flatMap(
        (tegn) =>
          [
            [
              'sak_metadata',
              { prosjekt_id: `${P1}${tegn}` },
              'sak_metadata_prosjekt_id_tegnklasse',
            ],
            ['hendelse', { prosjekt_id: `${P1}${tegn}` }, 'hendelse_prosjekt_id_tegnklasse'],
            ['notat', { prosjekt_id: `${P1}${tegn}` }, 'notat_prosjekt_id_tegnklasse'],
            [
              'leveringsoppdrag',
              { prosjekt_id: `${P1}${tegn}` },
              'leveringsoppdrag_prosjekt_id_tegnklasse',
            ],
            [
              'kjernebuffer',
              { prosjekt_id: `${P1}${tegn}` },
              'kjernebuffer_prosjekt_id_tegnklasse',
            ],
          ] as [string, Rad, string][]
      )
    )(
      '%s.prosjekt_id avviser et tegn utenfor synlig ASCII (547, #609): %o',
      async (tabell, rad, begrensning) => {
        const feil = await avvisningMedMelding(lagreSak({ tabell, rad }));
        expect(feil?.nummer).toBe(CHECK_BRUDD);
        expect(feil?.melding).toContain(begrensning);
      }
    );

    it.each(['FRIST', 'Frist'])(
      'notat.spor skiller store og små bokstaver og avviser %s (547, #704)',
      async (spor) => {
        const feil = await avvisningMedMelding(lagreSak({ tabell: 'notat', rad: { spor } }));
        expect(feil?.nummer).toBe(CHECK_BRUDD);
        expect(feil?.melding).toContain('notat_spor');
      }
    );

    it.each<[string, () => string]>([
      ['med store bokstaver', () => randomUUID().toUpperCase()],
      ['med mellomrom til slutt', () => `${randomUUID().slice(0, 35)} `],
      ['uten bindestreker', () => randomUUID().replaceAll('-', '')],
      ['som ikke er en UUID', () => 'sak-1'],
    ])('sak_metadata.sak_id avviser en ID %s (DL-U6)', async (_, sakId) => {
      const feil = await avvisningMedMelding(
        lagreSak({ tabell: 'sak_metadata', rad: { sak_id: sakId() } })
      );
      expect(feil?.nummer).toBe(CHECK_BRUDD);
      expect(feil?.melding).toContain('sak_metadata_sak_id_form');
    });

    it.each<[string, string, string]>([
      ['hendelse', 'med store bokstaver', randomUUID().toUpperCase()],
      ['hendelse', 'med mellomrom til slutt', `${randomUUID().slice(0, 35)} `],
      ['notat', 'med store bokstaver', randomUUID().toUpperCase()],
      ['notat', 'med mellomrom til slutt', `${randomUUID().slice(0, 35)} `],
    ])('%s.refererer_til_event_id avviser en ID %s', async (tabell, _, verdi) => {
      const feil = await avvisningMedMelding(
        lagreSak({ tabell, rad: { refererer_til_event_id: verdi } })
      );
      expect(feil?.nummer).toBe(CHECK_BRUDD);
      expect(feil?.melding).toContain(`${tabell}_refererer_til_event_id_form`);
    });
  });

  describe('identiteten og prosjektene', () => {
    async function nyttProsjekt(id: string, organisasjon = 'org') {
      return base.pool
        .request()
        .input('id', sql.NVarChar(100), id)
        .input('org', sql.NVarChar(100), organisasjon)
        .query(
          `INSERT koe.projects (id, name, organisasjon_id, is_active) VALUES (@id, N'P', @org, 1)`
        );
    }

    it('kontrollsak: et prosjekt, et medlemskap og et kontraktsteam lagres i den eksakte formen', async () => {
      const p = `mp-${randomUUID()}`;
      await nyttProsjekt(p);
      await base.pool
        .request()
        .input('p', sql.NVarChar(100), p)
        .input('u', sql.UniqueIdentifier, await catendaBruker(base.pool))
        .input('s', sql.NVarChar(32), team())
        .input('t', sql.NVarChar(32), team()).query(`
          INSERT koe.app_project_memberships
            (project_id, user_id, catenda_subject, display_name, role, viewer_override, active)
          VALUES (@p, @u, @s, N'', N'member', 0, 1);
          INSERT koe.catenda_contract_teams (internal_project_id, team_id, contract_role) VALUES (@p, @t, N'TE');
        INSERT koe.catenda_project_configs (internal_project_id, catenda_project_id, library_id, topic_board_id, is_active) VALUES (@p, NEWID(), NEWID(), NEWID(), 1);`);
    });

    it('projects.id avviser mellomrom til slutt (547)', async () => {
      const feil = await avvisningMedMelding(nyttProsjekt(`mp-${randomUUID()} `));
      expect(feil?.nummer).toBe(CHECK_BRUDD);
      expect(feil?.melding).toContain('projects_id_tegnklasse');
    });

    it('projects.organisasjon_id avviser mellomrom til slutt (547)', async () => {
      const feil = await avvisningMedMelding(nyttProsjekt(`mp-${randomUUID()}`, 'org '));
      expect(feil?.nummer).toBe(CHECK_BRUDD);
      expect(feil?.melding).toContain('projects_organisasjon_id_tegnklasse');
    });

    it.each<[string, string, string, string]>([
      ['project_id', `${P1} `, 'member', 'memberships_project_id_tegnklasse'],
      ['project_id', `${P1}\u00a0`, 'member', 'memberships_project_id_tegnklasse'],
      ['role', P1, 'member ', 'memberships_role_tegnklasse'],
      ['role', P1, 'member\t', 'memberships_role_tegnklasse'],
      ['role', P1, 'Admin', 'memberships_role'],
    ])(
      'app_project_memberships.%s avviser prosjektet %o med rollen %o (547, #609, #704)',
      async (_, p, rolle, begrensning) => {
        const feil = await avvisningMedMelding(
          base.pool
            .request()
            .input('p', sql.NVarChar(100), p)
            .input('u', sql.UniqueIdentifier, await catendaBruker(base.pool))
            .input('s', sql.NVarChar(32), team())
            .input('r', sql.NVarChar(10), rolle).query(`
            INSERT koe.app_project_memberships
              (project_id, user_id, catenda_subject, display_name, role, viewer_override, active)
            VALUES (@p, @u, @s, N'', @r, 0, 1);`)
        );
        expect(feil?.nummer).toBe(CHECK_BRUDD);
        expect(feil?.melding).toContain(begrensning);
      }
    );

    it.each<[string, string, string]>([
      [`${P1} `, 'TE', 'contract_teams_internal_project_id_tegnklasse'],
      [`${P1}\u3000`, 'TE', 'contract_teams_internal_project_id_tegnklasse'],
      [P1, 'te', 'contract_teams_role'],
    ])(
      'catenda_contract_teams avviser prosjektet %o med rollen %o (547, #609, #704)',
      async (p, rolle, begrensning) => {
        const feil = await avvisningMedMelding(
          base.pool
            .request()
            .input('p', sql.NVarChar(100), p)
            .input('t', sql.NVarChar(32), team())
            .input('r', sql.NVarChar(2), rolle)
            .query(
              `INSERT koe.catenda_contract_teams (internal_project_id, team_id, contract_role) VALUES (@p, @t, @r)`
            )
        );
        expect(feil?.nummer).toBe(CHECK_BRUDD);
        expect(feil?.melding).toContain(begrensning);
      }
    );

    function identitet(provider: string, issuer: string, subject: string) {
      return base.pool
        .request()
        .input('u', sql.UniqueIdentifier, bruker)
        .input('provider', sql.NVarChar(16), provider)
        .input('issuer', sql.NVarChar(400), issuer)
        .input('subject', sql.NVarChar(400), subject)
        .query(
          `INSERT koe.app_identities (id, user_id, provider, issuer, subject)
           VALUES (NEWID(), @u, @provider, @issuer, @subject)`
        );
    }

    it('kontrollsak: tabellen godtar en Catenda-identitet i den eksakte formen', async () => {
      await identitet('catenda', CATENDA_ISSUER, catendasubjekt());
    });

    it.each<[string, string, string, string]>([
      ['provider', 'catenda ', CATENDA_ISSUER, catendasubjekt()],
      ['issuer', 'catenda', CATENDA_ISSUER + ' ', catendasubjekt()],
      ['subject', 'catenda', CATENDA_ISSUER, `${catendasubjekt()} `],
      ['provider', 'catenda\t', CATENDA_ISSUER, catendasubjekt()],
      ['issuer', 'catenda', CATENDA_ISSUER + '\u00a0', catendasubjekt()],
      ['subject', 'catenda', CATENDA_ISSUER, `${catendasubjekt()}\u200b`],
    ])(
      'app_identities.%s avviser mellomrom og usynlige tegn, også fra eieren (547, #609): %o %o %o',
      async (_kolonne, p, i, s) => {
        const feil = await avvisningMedMelding(identitet(p, i, s));
        expect(feil?.nummer).toBe(CHECK_BRUDD);
        expect(feil?.melding).toContain('app_identities_');
      }
    );

    function resolve(provider: string, issuer: string, subject: string) {
      return base.pool
        .request()
        .input('provider', sql.NVarChar(16), provider)
        .input('issuer', sql.NVarChar(400), issuer)
        .input('subject', sql.NVarChar(400), subject)
        .input('name', sql.NVarChar(400), '')
        .output('user_id', sql.UniqueIdentifier)
        .execute('koe.resolve_identity');
    }

    it.each<[string, (s: string) => [string, string, string]]>([
      ['provideren', (s) => ['catenda ', CATENDA_ISSUER, s]],
      ['issueren', (s) => ['catenda', CATENDA_ISSUER + ' ', s]],
      ['subjektet', (s) => ['catenda', CATENDA_ISSUER, `${s} `]],
    ])(
      'koe.resolve_identity avviser mellomrom etter %s og gir ikke brukeren til den eksakte formen',
      async (_, med) => {
        const s = catendasubjekt();
        const eksakt = await resolve('catenda', CATENDA_ISSUER, s);
        expect(eksakt.output.user_id).toBeTruthy();
        const feil = await avvisningMedMelding(resolve(...med(s)));
        expect(feil?.nummer).toBe(IKKE_NORMALISERT);
      }
    );

    it.each<[string, (s: string) => [string, string, string]]>([
      ['provideren', (s) => ['catenda\t', CATENDA_ISSUER, s]],
      ['issueren', (s) => ['catenda', CATENDA_ISSUER + '\u00a0', s]],
      ['subjektet', (s) => ['catenda', CATENDA_ISSUER, `${s}\u3000`]],
    ])(
      'koe.resolve_identity gir ingen bruker for et usynlig tegn etter %s, fordi tabellen avviser identiteten (547, #609)',
      async (_, med) => {
        const s = catendasubjekt();
        await resolve('catenda', CATENDA_ISSUER, s);
        const feil = await avvisningMedMelding(resolve(...med(s)));
        expect(feil?.nummer).toBe(CHECK_BRUDD);
        expect(feil?.melding).toContain('app_identities_');
      }
    );
  });

  it('katalogvakten: hver tekstkolonne i en nøkkel, en fremmednøkkel eller et predikat har kontrollen', async () => {
    const k = await lesKatalog(base);
    expect(k.kolonner.length).toBeGreaterThan(0);
    expect(utenKontroll(k), 'kolonnen mangler kontrollen eller en linje i UTEN_KONTROLL').toEqual(
      Object.keys(UTEN_KONTROLL).sort()
    );
    expect(uholdbareGrunner(k), 'grunnen i UTEN_KONTROLL holder ikke i katalogen').toEqual([]);
    expect(
      Object.keys(OGSAA_KONTROLL).filter((kolonne) => utledet(k).has(kolonne)),
      'vakten utleder kravet selv; linjen i OGSAA_KONTROLL skal ut'
    ).toEqual([]);
    expect(uthulteKontroller(k)).toEqual([]);
    expect(utenBinaerSortering(k), 'kolonnen har en annen sortering enn BIN2').toEqual([]);
    expect(tomMedLen(k), 'kontrollen prøver «tom» med LEN, ikke DATALENGTH').toEqual([]);
    expect(fritekstUtenLen(k), 'linjen i FRITEKST_MED_LEN har ingen LEN-kontroll').toEqual([]);
  });

  it('kontrollsak: hver kjent hendelsestype og sakstype passer kontrollene på kolonnen i katalogen (#609)', async () => {
    expect(KJENTE_VERDIER['koe.hendelse.event_type']).toEqual([
      'sak_opprettet',
      'dokument_registrert',
      'henvisning_fra_sak',
    ]);
    expect(KJENTE_VERDIER['koe.sak_metadata.sakstype']).toEqual(['krav_om_endringsordre']);
    const kontroller = (await base.pool.request().query(KONTROLLER)).recordset;
    for (const [kolonne, verdier] of Object.entries(KJENTE_VERDIER)) {
      const [tabell, navn] = del(kolonne);
      const egne = kontroller.filter((r) => r.tabell === tabell && r.kolonne === navn);
      expect(egne.length, `${kolonne} har ingen kontroll`).toBeGreaterThan(0);
      const vilkaar = egne
        .map((r) => (r.definisjon as string).replaceAll(`[${navn}]`, '[v]'))
        .join(' AND ');
      const avvist = await base.pool
        .request()
        .input('verdier', sql.NVarChar(sql.MAX), JSON.stringify(verdier))
        .query(
          `SELECT v FROM OPENJSON(@verdier) WITH (v nvarchar(4000) '$') WHERE NOT (${vilkaar})`
        );
      expect(
        avvist.recordset.map((r) => r.v),
        `${kolonne}: verdien avvises av ${vilkaar}`
      ).toEqual([]);
    }
  });

  it('katalogvakten følger funksjonene koe_sikkerhet leser, også i et annet skjema (#673)', async () => {
    const tx = new sql.Transaction(base.pool);
    await tx.begin();
    try {
      const kjoer = (s: string) => new sql.Request(tx).batch(s);
      await kjoer('CREATE SCHEMA koe_proeve');
      await kjoer(
        'CREATE TABLE koe_proeve.t (bundet nvarchar(10) NULL, ubundet nvarchar(10) NULL)'
      );
      await kjoer(`CREATE FUNCTION koe_proeve.bundet(@x nvarchar(10)) RETURNS TABLE WITH SCHEMABINDING AS
                   RETURN SELECT 1 AS a FROM koe_proeve.t WHERE bundet = @x`);
      await kjoer(`CREATE FUNCTION koe_proeve.ubundet(@x nvarchar(10)) RETURNS TABLE AS
                   RETURN SELECT 1 AS a FROM koe_proeve.t WHERE ubundet = @x`);
      await kjoer(`CREATE FUNCTION koe_sikkerhet.proeve(@x nvarchar(10)) RETURNS TABLE WITH SCHEMABINDING AS
                   RETURN SELECT a FROM koe_proeve.bundet(@x)`);
      await kjoer(`CREATE FUNCTION koe_sikkerhet.proeve_ubundet(@x nvarchar(10)) RETURNS TABLE AS
                   RETURN SELECT a FROM koe_proeve.ubundet(@x)`);
      const kolonner = (await new sql.Request(tx).query(TEKSTKOLONNER)).recordset;
      expect(
        kolonner
          .filter((c) => c.kolonne.startsWith('koe_proeve.'))
          .map((c) => [c.kolonne, c.i_sikkerhet])
      ).toEqual([
        ['koe_proeve.t.bundet', true],
        ['koe_proeve.t.ubundet', false],
      ]);
      const ubundne = (await new sql.Request(tx).query(UBUNDNE_SIKKERHETSFUNKSJONER)).recordset;
      expect(ubundne.map((r) => r.funksjon).sort()).toEqual([
        'koe_proeve.ubundet',
        'koe_sikkerhet.proeve_ubundet',
      ]);
    } finally {
      await tx.rollback();
    }
  });

  it('katalogvakten følger en visning i koe_sikkerhet og stanser i en ring av funksjoner (#871)', async () => {
    const tx = new sql.Transaction(base.pool);
    await tx.begin();
    try {
      const kjoer = (s: string) => new sql.Request(tx).batch(s);
      await kjoer('CREATE SCHEMA koe_proeve');
      await kjoer('CREATE TABLE koe_proeve.t (sett nvarchar(10) NULL, usett nvarchar(10) NULL)');
      await kjoer(`CREATE VIEW koe_sikkerhet.proeve WITH SCHEMABINDING AS
                   SELECT sett FROM koe_proeve.t`);
      await kjoer(`CREATE FUNCTION koe_sikkerhet.ring(@n int) RETURNS int AS
                   BEGIN RETURN 0 END`);
      await kjoer(`CREATE FUNCTION koe_proeve.ring(@n int) RETURNS int AS
                   BEGIN RETURN koe_sikkerhet.ring(@n - 1) END`);
      await kjoer(`ALTER FUNCTION koe_sikkerhet.ring(@n int) RETURNS int AS
                   BEGIN RETURN IIF(@n > 0, koe_proeve.ring(@n), 0) END`);
      const kolonner = (await new sql.Request(tx).query(TEKSTKOLONNER)).recordset;
      expect(
        kolonner
          .filter((c) => c.kolonne.startsWith('koe_proeve.'))
          .map((c) => [c.kolonne, c.i_sikkerhet])
      ).toEqual([
        ['koe_proeve.t.sett', true],
        ['koe_proeve.t.usett', false],
      ]);
      const ubundne = (await new sql.Request(tx).query(UBUNDNE_SIKKERHETSFUNKSJONER)).recordset;
      expect(ubundne.map((r) => r.funksjon).sort()).toEqual([
        'koe_proeve.ring',
        'koe_sikkerhet.ring',
      ]);
    } finally {
      await tx.rollback();
    }
  });

  it('katalogvakten: hver funksjon i koe_sikkerhet har SCHEMABINDING, så kolonnene den leser, utledes', async () => {
    const ubundne = (await base.pool.request().query(UBUNDNE_SIKKERHETSFUNKSJONER)).recordset;
    expect(
      ubundne.map((r) => r.funksjon),
      'funksjonen i koe_sikkerhet er uten SCHEMABINDING, så kolonnene den leser, står ikke i sys.sql_expression_dependencies'
    ).toEqual([]);
  });
});
