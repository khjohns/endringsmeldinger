/** Godkjenningen av byggherrens svar mot `server/godkjenner.ts` (#3533, GFK-U34). */

import { ApiError, apiFetch, prosjekthode } from './client';
import type { ForhaandsvistBrev } from '#kjerne/kommandoer/kommando.ts';
import type { Kravspor, Sakskode, Underskriver } from '#kjerne/typer.ts';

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
  lag: 'prinsipalt' | 'subsidiaert';
  frister: {
    fristId: number | null;
    dager: number;
    hverdager: number | null;
    sats: number | null;
    verdi: number | null;
  }[];
  deler: {
    spor: Kravspor;
    kilde: 'svaret' | 'kravet';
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

export interface Godkjenningen {
  pakke_id: string;
  sak_id: string;
  brevtittel: string | null;
  saksbehandler: string;
  godkjenner: string;
  lagt_fram: string;
  kommentar: string | null;
  verdi: Verdi;
  handling: Handling | null;
  venter_paa_deg: boolean;
  kan_trekkes: boolean;
  saken_er_endret: boolean;
  kommando: Record<string, unknown>;
  utarbeidet_av: Underskriver;
  /** Stillingen godkjenneren oppga sist. */
  stilling: string | null;
}

export type Pakkesvar =
  | { status: 'aapen' | 'lukket'; godkjenning: Godkjenningen }
  | { status: 'lukket' | 'kontrakt_inaktiv'; egen_handling: Handling | null };

const sti = (sakId: string, pakkeId: string) =>
  `/api/kjerne/saker/${encodeURIComponent(sakId)}/godkjenninger/${encodeURIComponent(pakkeId)}`;

export const hentKoen = () => apiFetch<Koen>('/api/godkjenninger');

export const hentPakken = (prosjektId: string, sakId: string, pakkeId: string) =>
  apiFetch<Pakkesvar>(sti(sakId, pakkeId), { headers: prosjekthode(prosjektId) });

export const godkjennBrevet = (
  prosjektId: string,
  sakId: string,
  pakkeId: string,
  kropp: {
    kommando_id: string;
    brev: ForhaandsvistBrev;
    fullmakt: Fullmakt;
    stilling: string | null;
  }
) =>
  apiFetch<{ event_id: string }>(`${sti(sakId, pakkeId)}/godkjenn`, {
    method: 'POST',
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

/** Koden på feilen fra serveren, som `PAKKE_LUKKET`, eller regelen kjernen avviste med. */
export function feilkoden(e: unknown): string | null {
  if (!(e instanceof ApiError)) return null;
  const { error, rule } = (e.data ?? {}) as { error?: unknown; rule?: unknown };
  return typeof rule === 'string' ? rule : typeof error === 'string' ? error : null;
}
