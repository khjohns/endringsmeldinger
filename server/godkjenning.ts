/**
 * Datalaget for godkjenningspakkene (S-1a, #818): saksbehandleren velger godkjenneren
 * (GFK-U34). Funksjonene kalles inne i `transaksjon`. Saksbehandleren og teamet har
 * byggherresiden og teamet i konteksten; uten team finnes ingen pakke for dem
 * (invarianten om utkast). Godkjenneren har aktøren og prosjektet, og når saken og pakken
 * mens pakken er åpen, uten team (GFK-U9).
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
import type { Brevverdi } from './fullmakt.ts';

const IKKE_LENGER_MEDLEM = 52072;

export type Godkjenningshandling = 'godkjent' | 'returnert' | 'trukket';

/** Pakken finnes ikke for aktøren, eller aktøren kan ikke gjøre handlingen. */
export class PakkeNektet extends Error {}
/**
 * Pakken er returnert, trukket eller godkjent, den forrige pakken er alt
 * erstattet, teamet har en åpen pakke i saken, eller lagringen brøt en unik indeks eller nøkkel,
 * som når en samtidig pakke eller handling kom først. Meldingen sier hvilket.
 */
export class PakkeAvsluttet extends Error {}
export class UgyldigPakke extends Error {}
/** Godkjenneren er ikke lenger medlem av prosjektet; teamet trekker pakken (GFK-U34 punkt 3). */
export class IkkeLengerMedlem extends Error {}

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
    if (nr === IKKE_LENGER_MEDLEM) throw new IkkeLengerMedlem(melding, { cause: feil });
    throw feil;
  }
}

export interface NyPakke {
  pakkeId: string;
  sakId: string;
  forrigePakkeId: string | null;
  /** Svarene og teksten avsenderen godkjenner (LV-U2). */
  brev: unknown;
  /** Det fullmakten ble regnet av: kravversjonene, verdien og satsen. */
  fullmaktsgrunnlag: unknown;
  /** Verdien godkjenneren må ha fullmakt til (GFK-U34 punkt 1). */
  verdi: Brevverdi;
  /** Godkjenneren saksbehandleren har valgt (GFK-U34 punkt 3), som `app_users.id`. */
  godkjennerId: string;
}

export async function lagPakke(foresp: Foresp, p: NyPakke): Promise<void> {
  await kall(
    foresp()
      .input('pakke_id', sql.UniqueIdentifier, p.pakkeId)
      .input('sak_id', sql.NVarChar(36), p.sakId)
      .input('forrige_pakke_id', sql.UniqueIdentifier, p.forrigePakkeId)
      .input('brev', sql.NVarChar(sql.MAX), JSON.stringify(p.brev))
      .input('fullmaktsgrunnlag', sql.NVarChar(sql.MAX), JSON.stringify(p.fullmaktsgrunnlag))
      .input('beloep', sql.Decimal(15, 2), p.verdi.beloep)
      .input('gulv', sql.Decimal(15, 2), p.verdi.gulv)
      .input('godkjenner_id', sql.UniqueIdentifier, p.godkjennerId)
      .execute('koe_api.lag_godkjenningspakke')
  );
}

export async function registrerHandling(
  foresp: Foresp,
  pakkeId: string,
  handling: Godkjenningshandling,
  begrunnelse: string | null = null
): Promise<void> {
  await kall(
    foresp()
      .input('pakke_id', sql.UniqueIdentifier, pakkeId)
      .input('handling', sql.NVarChar(20), handling)
      .input('begrunnelse', sql.NVarChar(4000), begrunnelse)
      .execute('koe_api.registrer_godkjenningshandling')
  );
}

export interface LagretHandling {
  handling: Godkjenningshandling;
  steg: number | null;
  aktorId: string;
  begrunnelse: string | null;
  tidspunkt: Date;
}

export interface LagretPakke {
  pakkeId: string;
  sakId: string;
  forrigePakkeId: string | null;
  /** Saksbehandleren som utarbeidet svaret og står i brevet som saksbehandler (LV-U15). */
  aktorId: string;
  brev: unknown;
  fullmaktsgrunnlag: unknown;
  opprettet: Date;
  /** Stegene med nummeret fra `koe.godkjenningssteg`, i rekkefølge. */
  kjede: { steg: number; godkjennerId: string }[];
  handlinger: LagretHandling[];
}

const HANDLINGSFELT = `handling, steg, LOWER(CONVERT(nvarchar(36), aktor_id)) AS aktor_id, begrunnelse, tidspunkt`;

interface Handlingsrad {
  handling: Godkjenningshandling;
  steg: number | null;
  aktor_id: string;
  begrunnelse: string | null;
  tidspunkt: Date;
}

const somHandling = (h: Handlingsrad): LagretHandling => ({
  handling: h.handling,
  steg: h.steg,
  aktorId: h.aktor_id,
  begrunnelse: h.begrunnelse,
  tidspunkt: h.tidspunkt,
});

/**
 * Pakken, eller `null` når den ikke finnes eller er skjult for aktøren: teamet som laget
 * den ser den, og godkjenneren mens den er åpen (GFK-U9).
 */
export async function lesPakke(foresp: Foresp, pakkeId: string): Promise<LagretPakke | null> {
  const r = await foresp()
    .input('pakke_id', sql.UniqueIdentifier, pakkeId)
    .query(
      `SELECT LOWER(CONVERT(nvarchar(36), pakke_id)) AS pakke_id, sak_id,
              LOWER(CONVERT(nvarchar(36), forrige_pakke_id)) AS forrige_pakke_id,
              LOWER(CONVERT(nvarchar(36), aktor_id)) AS aktor_id, brev, fullmaktsgrunnlag, opprettet
         FROM koe.godkjenningspakke WHERE pakke_id = @pakke_id;
       SELECT steg, LOWER(CONVERT(nvarchar(36), godkjenner_id)) AS godkjenner_id
         FROM koe.godkjenningssteg WHERE pakke_id = @pakke_id ORDER BY steg;
       SELECT ${HANDLINGSFELT} FROM koe.godkjenningshandling WHERE pakke_id = @pakke_id ORDER BY loepenr;`
    );
  const [pakker, steg, handlinger] = r.recordsets as unknown as [
    {
      pakke_id: string;
      sak_id: string;
      forrige_pakke_id: string | null;
      aktor_id: string;
      brev: string;
      fullmaktsgrunnlag: string;
      opprettet: Date;
    }[],
    { steg: number; godkjenner_id: string }[],
    Handlingsrad[],
  ];
  const p = pakker[0];
  if (!p) return null;
  return {
    pakkeId: p.pakke_id,
    sakId: p.sak_id,
    forrigePakkeId: p.forrige_pakke_id,
    aktorId: p.aktor_id,
    brev: JSON.parse(p.brev),
    fullmaktsgrunnlag: JSON.parse(p.fullmaktsgrunnlag),
    opprettet: p.opprettet,
    kjede: steg.map((s) => ({ steg: s.steg, godkjennerId: s.godkjenner_id })),
    handlinger: handlinger.map(somHandling),
  };
}

/**
 * Aktørens egne handlinger i pakken. Godkjenneren ser dem også etter at pakken er lukket,
 * når pakken selv er skjult (GFK-U9).
 */
export async function lesEgneHandlinger(
  foresp: Foresp,
  pakkeId: string
): Promise<LagretHandling[]> {
  const r = await foresp()
    .input('pakke_id', sql.UniqueIdentifier, pakkeId)
    .query<Handlingsrad>(
      `SELECT ${HANDLINGSFELT} FROM koe.godkjenningshandling
        WHERE pakke_id = @pakke_id
          AND aktor_id = TRY_CAST(SESSION_CONTEXT(N'koe_aktor') AS uniqueidentifier)
        ORDER BY loepenr;`
    );
  return r.recordset.map(somHandling);
}

/**
 * Godkjenneren i det første steget uten godkjenning, eller `null`. Steget er nummeret i
 * `koe.godkjenningssteg`, som i `koe_api.registrer_godkjenningshandling` og
 * `koe_api.ventende_pakker` (#2765).
 */
export function ventendeGodkjenner(p: LagretPakke): string | null {
  const godkjent = new Set(
    p.handlinger.filter((h) => h.handling === 'godkjent').map((h) => h.steg)
  );
  return p.kjede.find((s) => !godkjent.has(s.steg))?.godkjennerId ?? null;
}

/** Godkjent i hvert steg, og verken returnert eller trukket. */
export const erGodkjent = (p: LagretPakke): boolean =>
  p.handlinger.every((h) => h.handling === 'godkjent') && ventendeGodkjenner(p) === null;

/**
 * Om aktøren i konteksten står i et steg i pakken, også når pakken er lukket og skjult for
 * godkjenneren (`koe_api.godkjenner_i_pakken`).
 */
export async function godkjennerIPakken(foresp: Foresp, pakkeId: string): Promise<boolean> {
  const r = await foresp()
    .input('pakke_id', sql.UniqueIdentifier, pakkeId)
    .execute('koe_api.godkjenner_i_pakken');
  return r.recordset.length > 0;
}

/** Saken pakken gjelder, når aktøren i konteksten når pakken, ellers `null`. */
export async function pakkensSak(foresp: Foresp, pakkeId: string): Promise<string | null> {
  const r = await foresp().input('pakke_id', sql.UniqueIdentifier, pakkeId).query<{
    sak_id: string;
  }>('SELECT sak_id FROM koe.godkjenningspakke WHERE pakke_id = @pakke_id;');
  return r.recordset[0]?.sak_id ?? null;
}

export interface VentendePakke {
  pakkeId: string;
  prosjektId: string;
  prosjektnavn: string;
  sakId: string;
  opprettet: Date;
  /** Aktørens steg, telt fra 1. */
  steg: number;
  venterPaaDeg: boolean;
}

/**
 * De åpne pakkene der aktøren er godkjenneren, på tvers av prosjektene (G2 i #831), fra
 * `koe_api.ventende_pakker`. Aktøren kommer fra sesjonen.
 */
export async function lesVentendePakker(pool: Pool, aktor: string): Promise<VentendePakke[]> {
  const r = await utenKontekst(pool).input('aktor', sql.UniqueIdentifier, aktor).execute<{
    pakke_id: string;
    prosjekt_id: string;
    prosjektnavn: string;
    sak_id: string;
    opprettet: Date;
    steg: number;
    venter_paa_deg: boolean;
  }>('koe_api.ventende_pakker');
  return r.recordset.map((p) => ({
    pakkeId: p.pakke_id,
    prosjektId: p.prosjekt_id,
    prosjektnavn: p.prosjektnavn,
    sakId: p.sak_id,
    opprettet: p.opprettet,
    steg: p.steg,
    venterPaaDeg: p.venter_paa_deg,
  }));
}
