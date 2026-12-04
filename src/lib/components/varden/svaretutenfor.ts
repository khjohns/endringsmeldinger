/**
 * Spørsmålet om svaret utenfor løsningen i svaret på vederlag eller frist (OV-U45, GR-U34 punkt 1
 * og 6, U-9 og D-10 i BF-08): når skjemaet stiller det, verdien i kommandoen og det som mangler.
 * Kjernen avgjør når spørsmålet stilles (`forbeholdetGjelder`) og hvilke dokumenter som kan velges
 * (`korrespondansenFraByggherren`).
 */

import { korrespondansenFraByggherren } from '#lib/kjernesak/kontekst.svelte.ts';
import { forbeholdetGjelder } from '#kjerne/regler/forhold.ts';
import type { Dokumentet, Dokumenttype, Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/utled.ts';
import { brevene, type Brevet } from './lesing';
import type { Mangel } from './mangler';
import { SVARET_UTENFOR } from './tekster';

/** Det byggherren har fylt ut. `dokument` er en korrespondanse, eller `''` for et dokument som ikke er lagt til. */
export interface SvaretUtenfor {
  /** Versjonen av påberopelsen svaret gjelder; et svar på en annen versjon står ikke (GR-U34 punkt 7). */
  paaberopelse: string | null;
  svart: boolean | null;
  dokument: string | null;
  dokumenttype: Dokumenttype | null;
  dato: string;
  identifikasjon: string;
}

export const tomtSvar = (paaberopelse: string | null = null): SvaretUtenfor => ({
  paaberopelse,
  svart: null,
  dokument: null,
  dokumenttype: null,
  dato: '',
  identifikasjon: '',
});

/** Svarene i kommandoen, for et brev og for en revisjon. */
function svareneI(kommando: Record<string, unknown>): { spor: Spor }[] {
  const svar = kommando.svar;
  if (Array.isArray(svar)) return svar as { spor: Spor }[];
  return svar && typeof svar === 'object' ? [svar as { spor: Spor }] : [];
}

/** Skjemaet stiller spørsmålet for kommandoen fra løsningen (GR-U34 punkt 1). */
export const stillesFor = (u: Utledning, kommando: Record<string, unknown>): boolean =>
  forbeholdetGjelder(svareneI(kommando), u.spor.forhold.gjeldendeSvar !== null, u.frafalt);

/** Brevene med korrespondansen fra byggherren som kan velges, i brevtrådens rekkefølge. */
export function dokumentene(u: Utledning): Brevet[] {
  const kan = new Set(korrespondansenFraByggherren(u).map((d) => d.id));
  return brevene(u).filter((b) => kan.has(b.id));
}

/**
 * Dokumentet byggherren har valgt: en korrespondanse som fortsatt kan velges, `''` for et dokument
 * som ikke er lagt til, eller `null`. Uten korrespondanse å velge mellom er det `''`.
 */
function valgt(s: SvaretUtenfor, dokumenter: readonly { id: string }[]): string | null {
  if (!dokumenter.length) return '';
  if (s.dokument === '' || dokumenter.some((d) => d.id === s.dokument)) return s.dokument;
  return null;
}

/** Verdien i kommandoen, eller `undefined` når svaret ikke er fylt ut. */
export function verdien(
  s: SvaretUtenfor,
  dokumenter: readonly { id: string }[]
): false | Dokumentet | undefined {
  if (s.svart !== true) return s.svart === false ? false : undefined;
  const dokument = valgt(s, dokumenter);
  if (dokument) return { korrespondanse: dokument };
  if (dokument === null || !s.dokumenttype || !s.dato || !s.identifikasjon.trim()) return undefined;
  return { dokumenttype: s.dokumenttype, dato: s.dato, identifikasjon: s.identifikasjon.trim() };
}

/** ID-ene til feltene, med starten skjemaet gir sine. */
export const feltene = (uid: string) => ({
  svart: `${uid}-svart-utenfor`,
  dokument: `${uid}-svart-dokument`,
  dokumenttype: `${uid}-svart-type`,
  dato: `${uid}-svart-dato`,
  identifikasjon: `${uid}-svart-identifikasjon`,
});

/** Det som mangler, med feltet det står ved (MM-U32). */
export function manglerI(
  s: SvaretUtenfor,
  uid: string,
  dokumenter: readonly { id: string }[]
): Mangel[] {
  const id = feltene(uid);
  const m = (felt: string, tekst: string): Mangel => ({ felt, post: null, tekst });
  if (s.svart === null) return [m(id.svart, SVARET_UTENFOR.manglerSvaret)];
  const dokument = valgt(s, dokumenter);
  if (!s.svart || dokument) return [];
  if (dokument === null) return [m(id.dokument, SVARET_UTENFOR.manglerDokumentet)];
  return [
    ...(s.dokumenttype ? [] : [m(id.dokumenttype, SVARET_UTENFOR.manglerTypen)]),
    ...(s.dato ? [] : [m(id.dato, SVARET_UTENFOR.manglerDatoen)]),
    ...(s.identifikasjon.trim()
      ? []
      : [m(id.identifikasjon, SVARET_UTENFOR.manglerIdentifikasjon)]),
  ];
}
