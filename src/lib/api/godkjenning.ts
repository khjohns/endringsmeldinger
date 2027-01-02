/** Godkjenningen av byggherrens svar mot `server/godkjenner.ts` (#3533, GFK-U34). */

import { ApiError, apiFetch, prosjekthode } from './client';
import type { ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import type { Forholdsvilkaar } from '#kjerne/kommandoer/nyttelast.ts';
import type { InnsigelseIFristen } from '#kjerne/spor/frist/format.ts';
import type { Kravspor, Sakskode, Underskriver } from '#kjerne/typer.ts';
import type { Kravendring } from '#kjerne/utledning/kravendring.ts';
export type { Kravendring };

/** Raden i køen, på tvers av prosjektene (U-4 i BF-56). `beloep` er `null` når verdien er ukjent. */
export interface VentendeBrev {
  pakke_id: string;
  prosjekt_id: string;
  prosjektnavn: string;
  sak_id: string;
  sakskode: Sakskode | null;
  sakstittel: string;
  brevtittel: string | null;
  saksbehandler: string;
  lagt_fram: string;
  beloep: number | null;
  beloep_lagt_fram: number | null;
}

export interface Koen {
  godkjenninger: VentendeBrev[];
  /** Et prosjekt kunne ikke leses, så brev kan mangle (DL-U21). */
  ufullstendig: boolean;
}

/** Fullmakten godkjenneren bekrefter (GFK-U34 punkt 1 og 4). */
export type Fullmakt = { art: 'ubegrenset' } | { art: 'beloep'; beloep: number };

/** Verdien fra `fullmaktsverdi` på serveren. `beloep` er `null` når den er ukjent. */
export interface Verdi {
  beloep: number | null;
  forhold?: Forholdsvilkaar;
  frister: {
    fristId: number | null;
    dager: number;
    innsigelser?: InnsigelseIFristen['innsigelse'][];
    hverdager: number | null;
    sats: number | null;
    verdi: number | null;
  }[];
  deler: {
    spor: Kravspor;
    kilde: 'svaret' | 'kravet';
    subsidiaert?: true;
    beloep: number | null;
    ukjent: 'krav_ikke_sendt' | 'uten_fast_beloep' | 'dager_ikke_verdsatt' | 'bare_varselet' | null;
  }[];
}

export type Returgrunn = 'endres' | 'fullmakt';

export interface Handling {
  handling: 'godkjent' | 'returnert' | 'trukket';
  av: string;
  tidspunkt: string;
  grunn: Returgrunn | null;
  kommentar: string | null;
  fullmakt: Fullmakt | null;
  event_id: string | null;
}

/** Pakken i saken, slik teamet og godkjenneren ser den på siden for saken. */
export interface Sakspakke {
  pakke_id: string;
  sak_id: string;
  brevtittel: string | null;
  saksbehandler: string;
  godkjenner: string;
  lagt_fram: string;
  kommentar: string | null;
  /** Verdien nå mens pakken venter, og ellers den fra da brevet ble lagt fram. */
  verdi: Verdi;
  /** `null` når verdien var ukjent da brevet ble lagt fram. */
  beloep_lagt_fram: number | null;
  handling: Handling | null;
  venter_paa_deg: boolean;
  kan_trekkes: boolean;
  /** Det svaret gjelder, er endret i saken, så svaret kan ikke sendes (GFK-U7). */
  kravendring: Kravendring | null;
  /** Brevet som ble lagt fram, mens det venter. */
  brev: ForhaandsvistBrev | null;
  /** Kommandoen uten brevet. */
  kommando: Record<string, unknown>;
}

/** Pakken på siden for godkjenningen. */
export interface Godkjenningen extends Sakspakke {
  utarbeidet_av: Underskriver;
  /** Stillingen godkjenneren oppga sist. */
  stilling: string | null;
}

export interface Pakkesvar {
  status: 'aapen' | 'lukket';
  godkjenning: Godkjenningen;
}

export interface Framleggingsgrunnlag {
  verdi: Verdi;
  godkjennere: { id: string; navn: string }[];
  /** Stillingen saksbehandleren oppga sist. */
  stilling: string | null;
}

export interface Framlegging {
  expected_version: number;
  /** Blir ID-en til pakken, så et nytt forsøk med samme ID ikke lager to. */
  kommando_id: string;
  /** Med brevet saksbehandleren har sett (LV-U2). */
  kommando: Record<string, unknown>;
  godkjenner_id: string;
  kommentar: string | null;
  stilling: string | null;
}

const saken = (sakId: string) => `/api/kjerne/saker/${encodeURIComponent(sakId)}/godkjenninger`;
const sti = (sakId: string, pakkeId: string) => `${saken(sakId)}/${encodeURIComponent(pakkeId)}`;

export const hentKoen = () => apiFetch<Koen>('/api/godkjenninger');

export const hentPakken = (prosjektId: string, sakId: string, pakkeId: string) =>
  apiFetch<Pakkesvar>(sti(sakId, pakkeId), { headers: prosjekthode(prosjektId) });

/** Pakkene i saken den innloggede kan se, den nyeste først. */
export const hentSakspakkene = (prosjektId: string, sakId: string) =>
  apiFetch<{ godkjenninger: Sakspakke[] }>(saken(sakId), { headers: prosjekthode(prosjektId) });

export const hentFramleggingsgrunnlaget = (
  prosjektId: string,
  sakId: string,
  kropp: Pick<Framlegging, 'expected_version' | 'kommando'>
) =>
  apiFetch<Framleggingsgrunnlag>(`${saken(sakId)}/grunnlag`, {
    method: 'POST',
    headers: prosjekthode(prosjektId),
    body: JSON.stringify(kropp),
  });

export const leggFramBrevet = (prosjektId: string, sakId: string, kropp: Framlegging) =>
  apiFetch<{ pakke_id: string }>(saken(sakId), {
    method: 'POST',
    headers: prosjekthode(prosjektId),
    body: JSON.stringify(kropp),
  });

export const trekkBrevet = (prosjektId: string, sakId: string, pakkeId: string) =>
  apiFetch<{ handling: 'trukket' }>(`${sti(sakId, pakkeId)}/trekk`, {
    method: 'POST',
    headers: prosjekthode(prosjektId),
    body: '{}',
  });

export const godkjennBrevet = (
  prosjektId: string,
  sakId: string,
  pakkeId: string,
  kropp: {
    kommando_id: string;
    brev: ForhaandsvistBrev;
    fullmakt: Fullmakt;
    stilling: string | null;
  },
  signal?: AbortSignal
) =>
  apiFetch<{ event_id: string; fullmakt: Fullmakt }>(`${sti(sakId, pakkeId)}/godkjenn`, {
    method: 'POST',
    signal,
    headers: prosjekthode(prosjektId),
    body: JSON.stringify(kropp),
  });

export const returnerBrevet = (
  prosjektId: string,
  sakId: string,
  pakkeId: string,
  kropp: { grunn: Returgrunn; kommentar: string | null }
) =>
  apiFetch<{ handling: 'returnert' }>(`${sti(sakId, pakkeId)}/returner`, {
    method: 'POST',
    headers: prosjekthode(prosjektId),
    body: JSON.stringify(kropp),
  });

/** Kjernen avviste brevet. */
export const erRegelavvisning = (e: unknown): boolean =>
  e instanceof ApiError && typeof (e.data as { rule?: unknown } | undefined)?.rule === 'string';

/** Koden på feilen fra serveren, som `PAKKE_LUKKET`, eller regelen kjernen avviste med. */
export function feilkoden(e: unknown): string | null {
  if (!(e instanceof ApiError)) return null;
  const { error, rule } = (e.data ?? {}) as { error?: unknown; rule?: unknown };
  return typeof rule === 'string' ? rule : typeof error === 'string' ? error : null;
}
