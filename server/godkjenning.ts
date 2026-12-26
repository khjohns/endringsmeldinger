/**
 * Datalaget for godkjenningen av byggherrens svar (GFK-U34, #818): saksbehandleren legger fram et
 * svar for én godkjenner, som godkjenner eller returnerer det, og teamet kan trekke det. Funksjonene
 * kalles inne i en transaksjon. Teamet som laget pakken, ser den, og godkjenneren mens den er åpen.
 */
import {
  BLOKKERT,
  feilnummer,
  KONFLIKT,
  KONTRAKT_INAKTIV,
  NEKTET,
  sql,
  UGYLDIG,
  UNIK_INDEKS,
  UNIK_NOEKKEL,
  utenKontekst,
  type Foresp,
  type Pool,
} from './datalag.ts';
import type { ForhaandsvistBrev } from '../kjerne/kommandoer/kommando.ts';
import type { Fullmaktsverdi } from './fullmakt.ts';

const IKKE_LENGER_GODKJENNER = 52072;
const TEAM_UTEN_SVAR = 52113;

/** Pakken finnes ikke for aktøren, eller aktøren kan ikke gjøre handlingen. */
export class PakkeNektet extends Error {}
/**
 * Pakken er godkjent, returnert eller trukket, teamet har en åpen pakke i saken, eller lagringen brøt
 * en unik indeks eller nøkkel, som når en samtidig pakke eller handling kom først.
 */
export class PakkeAvsluttet extends Error {}
export class UgyldigPakke extends Error {}
/** Godkjenneren er ikke lenger med i et team hos byggherren; teamet trekker pakken (GFK-U34 punkt 3). */
export class IkkeLengerGodkjenner extends Error {}
/** Catenda har aldri svart for et av totalentreprenørens team, så ingen vet hvem som kan godkjenne (DL-U21). */
export class GodkjennereUkjent extends Error {}

async function kall<T>(arbeid: Promise<T>): Promise<T> {
  try {
    return await arbeid;
  } catch (feil) {
    const nr = feilnummer(feil);
    const melding = feil instanceof Error ? feil.message : String(feil);
    if (nr === NEKTET || nr === BLOKKERT || nr === KONTRAKT_INAKTIV)
      throw new PakkeNektet(melding, { cause: feil });
    if (nr === KONFLIKT) throw new PakkeAvsluttet(melding, { cause: feil });
    if (nr === UNIK_INDEKS || nr === UNIK_NOEKKEL)
      throw new PakkeAvsluttet('En pakke eller handling med samme nøkkel er alt lagret', {
        cause: feil,
      });
    if (nr === UGYLDIG) throw new UgyldigPakke(melding, { cause: feil });
    if (nr === TEAM_UTEN_SVAR) throw new GodkjennereUkjent(melding, { cause: feil });
    if (nr === IKKE_LENGER_GODKJENNER) throw new IkkeLengerGodkjenner(melding, { cause: feil });
    throw feil;
  }
}

/** Svaret slik saksbehandleren la det fram: kommandoen uten brevet, og brevet hen så (LV-U2). */
export interface FramlagtBrev {
  kommando: Record<string, unknown>;
  vist: Partial<ForhaandsvistBrev>;
}

export interface NyPakke {
  pakkeId: string;
  sakId: string;
  /** Versjonen av saken svaret ble lagt fram på. Er saken endret siden, sendes svaret ikke (GFK-U7). */
  saksversjon: number;
  brev: FramlagtBrev;
  /** Vedleggene svaret viser til, som godkjenneren får se. */
  vedlegg: readonly string[];
  verdi: Fullmaktsverdi;
  godkjennerId: string;
  kommentar: string | null;
  /** Stillingen saksbehandleren har oppgitt, til underskriften (GFK-U34 punkt 6). */
  stilling: string | null;
}

export async function lagPakke(foresp: Foresp, p: NyPakke): Promise<void> {
  await kall(
    foresp()
      .input('pakke_id', sql.UniqueIdentifier, p.pakkeId)
      .input('sak_id', sql.NVarChar(36), p.sakId)
      .input('saksversjon', sql.Int, p.saksversjon)
      .input('forrige_pakke_id', sql.UniqueIdentifier, null)
      .input('brev', sql.NVarChar(sql.MAX), JSON.stringify(p.brev))
      .input('vedlegg', sql.NVarChar(sql.MAX), JSON.stringify(p.vedlegg))
      .input('fullmaktsgrunnlag', sql.NVarChar(sql.MAX), JSON.stringify(p.verdi))
      .input('beloep', sql.Decimal(15, 2), p.verdi.beloep)
      .input('gulv', sql.Decimal(15, 2), p.verdi.gulv)
      .input('godkjenner_id', sql.UniqueIdentifier, p.godkjennerId)
      .input('kommentar', sql.NVarChar(4000), p.kommentar)
      .input('stilling', sql.NVarChar(100), p.stilling)
      .execute('koe_api.lag_godkjenningspakke')
  );
}

/** Fullmakten godkjenneren bekrefter: til et beløp, eller ubegrenset når verdien er ukjent. */
export type Fullmakt = { art: 'beloep'; beloep: number } | { art: 'ubegrenset' };

export type Returgrunn = 'endres' | 'fullmakt';

export type NyHandling =
  | { handling: 'godkjent'; fullmakt: Fullmakt; stilling: string | null; eventId: string }
  | { handling: 'returnert'; grunn: Returgrunn; kommentar: string | null }
  | { handling: 'trukket' };

export async function registrerHandling(
  foresp: Foresp,
  pakkeId: string,
  h: NyHandling
): Promise<void> {
  const godkjent = h.handling === 'godkjent' ? h : null;
  const returnert = h.handling === 'returnert' ? h : null;
  await kall(
    foresp()
      .input('pakke_id', sql.UniqueIdentifier, pakkeId)
      .input('handling', sql.NVarChar(20), h.handling)
      .input('begrunnelse', sql.NVarChar(4000), returnert?.kommentar ?? null)
      .input('grunn', sql.NVarChar(20), returnert?.grunn ?? null)
      .input('fullmakt', sql.NVarChar(20), godkjent?.fullmakt.art ?? null)
      .input(
        'fullmakt_beloep',
        sql.Decimal(15, 2),
        godkjent?.fullmakt.art === 'beloep' ? godkjent.fullmakt.beloep : null
      )
      .input('stilling', sql.NVarChar(100), godkjent?.stilling ?? null)
      .input('event_id', sql.NVarChar(36), godkjent?.eventId ?? null)
      .execute('koe_api.registrer_godkjenningshandling')
  );
}

export interface LagretHandling {
  handling: NyHandling['handling'];
  aktorId: string;
  tidspunkt: Date;
  grunn: Returgrunn | null;
  kommentar: string | null;
  fullmakt: Fullmakt | null;
  eventId: string | null;
}

export interface LagretPakke {
  pakkeId: string;
  sakId: string;
  saksversjon: number;
  /** Saksbehandleren som utarbeidet svaret (GFK-U34 punkt 6). */
  aktorId: string;
  teamId: string;
  godkjennerId: string;
  brev: FramlagtBrev;
  verdi: Fullmaktsverdi;
  vedlegg: string[];
  kommentar: string | null;
  stilling: string | null;
  opprettet: Date;
  /** `null` mens svaret venter på godkjenneren. */
  handling: LagretHandling | null;
}

interface Handlingsrad {
  handling: NyHandling['handling'];
  handling_av: string;
  tidspunkt: Date;
  grunn: Returgrunn | null;
  begrunnelse: string | null;
  fullmakt: Fullmakt['art'] | null;
  fullmakt_beloep: number | null;
  event_id: string | null;
}

interface Pakkerad extends Omit<Handlingsrad, 'handling'> {
  pakke_id: string;
  sak_id: string;
  saksversjon: number;
  aktor_id: string;
  aktor_team_id: string;
  godkjenner_id: string;
  brev: string;
  fullmaktsgrunnlag: string;
  vedlegg: string;
  kommentar: string | null;
  stilling: string | null;
  opprettet: Date;
  handling: NyHandling['handling'] | null;
}

const HANDLINGSFELT = `h.handling, LOWER(CONVERT(nvarchar(36), h.aktor_id)) AS handling_av, h.tidspunkt, h.grunn,
         h.begrunnelse, h.fullmakt, h.fullmakt_beloep, h.event_id`;

const PAKKER = `
  SELECT LOWER(CONVERT(nvarchar(36), p.pakke_id)) AS pakke_id, p.sak_id, p.saksversjon,
         LOWER(CONVERT(nvarchar(36), p.aktor_id)) AS aktor_id, p.aktor_team_id,
         LOWER(CONVERT(nvarchar(36), s.godkjenner_id)) AS godkjenner_id,
         p.brev, p.fullmaktsgrunnlag, p.vedlegg, p.kommentar, p.stilling, p.opprettet, ${HANDLINGSFELT}
    FROM koe.godkjenningspakke p
    JOIN koe.godkjenningssteg s ON s.pakke_id = p.pakke_id
    LEFT JOIN koe.godkjenningshandling h ON h.pakke_id = p.pakke_id`;

const somHandling = (h: Handlingsrad): LagretHandling => ({
  handling: h.handling,
  aktorId: h.handling_av,
  tidspunkt: h.tidspunkt,
  grunn: h.grunn,
  kommentar: h.begrunnelse,
  fullmakt:
    h.fullmakt === 'beloep'
      ? { art: 'beloep', beloep: h.fullmakt_beloep! }
      : h.fullmakt && { art: h.fullmakt },
  eventId: h.event_id,
});

const somPakke = (p: Pakkerad): LagretPakke => ({
  pakkeId: p.pakke_id,
  sakId: p.sak_id,
  saksversjon: p.saksversjon,
  aktorId: p.aktor_id,
  teamId: p.aktor_team_id,
  godkjennerId: p.godkjenner_id,
  brev: JSON.parse(p.brev) as FramlagtBrev,
  verdi: JSON.parse(p.fullmaktsgrunnlag) as Fullmaktsverdi,
  vedlegg: JSON.parse(p.vedlegg) as string[],
  kommentar: p.kommentar,
  stilling: p.stilling,
  opprettet: p.opprettet,
  handling: p.handling && somHandling({ ...p, handling: p.handling }),
});

/** Pakken i saken, eller `null` når den ikke finnes eller er skjult for aktøren i konteksten. */
export async function lesPakke(
  foresp: Foresp,
  sakId: string,
  pakkeId: string
): Promise<LagretPakke | null> {
  const r = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .input('pakke_id', sql.UniqueIdentifier, pakkeId)
    .query<Pakkerad>(`${PAKKER} WHERE p.pakke_id = @pakke_id AND p.sak_id = @sak_id;`);
  const rad = r.recordset[0];
  return rad ? somPakke(rad) : null;
}

/** Pakkene i saken aktøren i konteksten ser, den nyeste først. */
export async function lesPakkene(foresp: Foresp, sakId: string): Promise<LagretPakke[]> {
  const r = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .query<Pakkerad>(`${PAKKER} WHERE p.sak_id = @sak_id ORDER BY p.opprettet DESC, p.pakke_id;`);
  return r.recordset.map(somPakke);
}

/** Aktørens egen handling i en pakke som er lukket og ellers skjult for en godkjenner i et annet team. */
export async function lesEgenHandling(
  foresp: Foresp,
  pakkeId: string
): Promise<LagretHandling | null> {
  const r = await foresp()
    .input('pakke_id', sql.UniqueIdentifier, pakkeId)
    .query<Handlingsrad>(
      `SELECT ${HANDLINGSFELT} FROM koe.godkjenningshandling h
        WHERE h.pakke_id = @pakke_id
          AND h.aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier);`
    );
  const rad = r.recordset[0];
  return rad ? somHandling(rad) : null;
}

/** Om aktøren i konteksten er godkjenneren i pakken, også når den er lukket og skjult. */
export async function godkjennerIPakken(foresp: Foresp, pakkeId: string): Promise<boolean> {
  const r = await foresp()
    .input('pakke_id', sql.UniqueIdentifier, pakkeId)
    .execute('koe_api.godkjenner_i_pakken');
  return r.recordset.length > 0;
}

/** Navnene i pakkene i saken, etter `app_users.id`. En aktør uten navn mangler. */
export async function lesNavnene(foresp: Foresp, sakId: string): Promise<Map<string, string>> {
  const r = await foresp()
    .input('sak_id', sql.NVarChar(36), sakId)
    .execute<{ aktor_id: string; navn: string | null }>('koe_api.navn_i_godkjenningen');
  return new Map(r.recordset.flatMap(({ aktor_id, navn }) => (navn ? [[aktor_id, navn]] : [])));
}

/** Medlemmene saksbehandleren i konteksten kan velge som godkjenner (GFK-U34 punkt 1 og 3). */
export async function lesMuligeGodkjennere(
  foresp: Foresp
): Promise<{ id: string; navn: string | null }[]> {
  const r = await kall(
    foresp().execute<{ id: string; navn: string | null }>('koe_api.mulige_godkjennere')
  );
  return r.recordset.map(({ id, navn }) => ({ id, navn }));
}

/** Stillingen aktøren i konteksten oppga sist i prosjektet, som forslag til neste underskrift. */
export async function lesSisteStilling(foresp: Foresp): Promise<string | null> {
  const r = await foresp().query<{ stilling: string | null }>(
    `SELECT TOP (1) stilling FROM (
       SELECT stilling, opprettet AS tidspunkt FROM koe.godkjenningspakke
        WHERE aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
       UNION ALL
       SELECT stilling, tidspunkt FROM koe.godkjenningshandling
        WHERE aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
          AND handling = N'godkjent') u
      ORDER BY tidspunkt DESC;`
  );
  return r.recordset[0]?.stilling ?? null;
}

export interface VentendePakke {
  pakkeId: string;
  prosjektId: string;
  prosjektnavn: string;
  sakId: string;
}

/**
 * De åpne pakkene der aktøren er godkjenneren, på tvers av prosjektene, den eldste først (G2 i #831).
 * Aktøren kommer fra sesjonen. Innholdet leses i prosjektet med `lesKoen`.
 */
export async function lesVentendePakker(pool: Pool, aktor: string): Promise<VentendePakke[]> {
  const r = await utenKontekst(pool).input('aktor', sql.UniqueIdentifier, aktor).execute<{
    pakke_id: string;
    prosjekt_id: string;
    prosjektnavn: string;
    sak_id: string;
  }>('koe_api.ventende_pakker');
  return r.recordset.map((p) => ({
    pakkeId: p.pakke_id,
    prosjektId: p.prosjekt_id,
    prosjektnavn: p.prosjektnavn,
    sakId: p.sak_id,
  }));
}

export interface Koerad extends LagretPakke {
  sakstittel: string;
  sakskode: { kode: 'koe' | 'eo'; loepenummer: number } | null;
  saksbehandler: string | null;
}

/** De åpne pakkene i prosjektet i konteksten der aktøren er godkjenneren, med saken og navnet. */
export async function lesKoen(foresp: Foresp): Promise<Koerad[]> {
  const r = await foresp().query<Pakkerad & { sakstittel: string }>(
    `WITH pakker AS (${PAKKER})
     SELECT p.*, JSON_VALUE(o.data, '$.sakstittel') AS sakstittel
       FROM pakker p
       JOIN koe.hendelse o ON o.sak_id = p.sak_id AND o.versjon = 1
      WHERE p.handling IS NULL
        AND p.godkjenner_id = LOWER(CONVERT(nvarchar(36), TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)))
      ORDER BY p.opprettet, p.pakke_id;`
  );
  const saker = new Map<
    string,
    { navn: Map<string, string>; sakskode: NonNullable<Koerad['sakskode']> | null }
  >();
  for (const sakId of new Set(r.recordset.map((p) => p.sak_id))) {
    const kode = await foresp()
      .input('sak_id', sql.NVarChar(36), sakId)
      .execute<NonNullable<Koerad['sakskode']>>('koe_api.les_tildelt_sakskode');
    const [rad] = kode.recordset;
    saker.set(sakId, {
      navn: await lesNavnene(foresp, sakId),
      sakskode: rad ? { kode: rad.kode, loepenummer: rad.loepenummer } : null,
    });
  }
  return r.recordset.map((p) => {
    const { navn, sakskode } = saker.get(p.sak_id)!;
    return {
      ...somPakke(p),
      sakstittel: p.sakstittel,
      sakskode,
      saksbehandler: navn.get(p.aktor_id) ?? null,
    };
  });
}
