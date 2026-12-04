/** Byggherrens svar på forholdet, NS 8407 § 32.2 og § 32.3. Port av `regler/forhold.py`. */

import type { Forholdsresultat, Hovedkategori, Underkategori } from './typer.ts';
import type { Spor } from '../typer.ts';

/**
 * GR-U34 punkt 1: brevet svarer på vederlag eller frist, men ikke på forholdet, og gjeldende
 * versjon av påberopelsen er verken besvart eller avklart ved frafall (GR-U23). Da har brevet
 * forbeholdet eller henvisningen, og skjemaet spør om svaret utenfor løsningen (OV-U45).
 */
export function forbeholdetGjelder(
  svarene: readonly { spor: Spor }[],
  forholdetBesvart: boolean,
  avklartVedFrafall: boolean
): boolean {
  return (
    svarene.some((x) => x.spor !== 'forhold') &&
    !svarene.some((x) => x.spor === 'forhold') &&
    !forholdetBesvart &&
    !avklartVedFrafall
  );
}

export function foersteUnderkategori(
  underkategori: string | string[] | null | undefined
): string | null {
  if (Array.isArray(underkategori)) return underkategori[0] ?? null;
  return underkategori ?? null;
}

const ENDRING: Hovedkategori = 'endring';
const ENDRINGSORDRE: Underkategori = 'endringsordre';

export function erEndringMedVarslingsplikt(
  hovedkategori: string | null,
  underkategori: string | null
): boolean {
  return hovedkategori === ENDRING && underkategori !== ENDRINGSORDRE;
}

const BYGGHERRENS_PAALEGG: readonly Underkategori[] = [
  'irregulaer_endring',
  'valg_av_loesning',
  'samordning',
  'svar_paa_varsel',
];

/**
 * GR-U18: frafall etter § 32.3 c gjelder et pålegg som er byggherrens eget,
 * ikke offentlig myndighet eller gebyr.
 */
export function erByggherrensPaalegg(
  hovedkategori: string | null,
  underkategori: string | null
): boolean {
  return hovedkategori === ENDRING && BYGGHERRENS_PAALEGG.some((u) => u === underkategori);
}

export function erPrekludert(
  hovedkategori: string | null,
  underkategori: string | null,
  varsletITide: boolean | null
): boolean {
  return erEndringMedVarslingsplikt(hovedkategori, underkategori) && varsletITide === false;
}

export function gyldigeResultater(
  hovedkategori: string | null,
  underkategori: string | null
): Forholdsresultat[] {
  const resultater: Forholdsresultat[] = ['godkjent', 'avslaatt'];
  return erByggherrensPaalegg(hovedkategori, underkategori)
    ? [...resultater, 'paalegg_frafalt']
    : resultater;
}

/**
 * Vedtaket 05.10 for #235 og GR-U18: om byggherren kan frafalle pålegget, med `forSent` når
 * varselet etter § 32.2 er påberopt for sent.
 */
export const kanFrafalle = (
  f: { varslingsplikt: boolean; resultater: readonly string[] },
  forSent: boolean
): boolean => f.resultater.includes('paalegg_frafalt') && !(f.varslingsplikt && forSent);

export type Subsidiaergrunn = 'avslaatt' | 'prekludert';

/** M1: standpunktet i et svar på vederlag eller frist, utledet av forholdet. */
export interface Standpunkt {
  subsidiaert: boolean;
  hovedgrunn: Subsidiaergrunn | null;
  aarsaker: Subsidiaergrunn[];
}

export interface ForholdForStandpunkt {
  resultat: Forholdsresultat | null;
  hovedkategori: string | null;
  underkategori: string | string[] | null;
  varsletITide: boolean | null;
}

/**
 * Preklusjonen er hovedgrunnen når begge gjelder (vedtaket 05.10 om avslag
 * sammen med § 32.2). Et svar som var subsidiært da svaret på påberopelsen falt,
 * forblir det til sporet eller forholdet besvares igjen (`tilNyttSvar`).
 * Frafall er ikke avslag, men en § 32.2-preklusjon gjelder også ved frafall (#235).
 */
export function standpunkt(
  forhold: ForholdForStandpunkt,
  tilNyttSvar: Subsidiaergrunn | null
): Standpunkt {
  if (tilNyttSvar !== null)
    return { subsidiaert: true, hovedgrunn: tilNyttSvar, aarsaker: [tilNyttSvar] };
  const aarsaker: Subsidiaergrunn[] = [];
  if (
    erPrekludert(
      forhold.hovedkategori,
      foersteUnderkategori(forhold.underkategori),
      forhold.varsletITide
    )
  ) {
    aarsaker.push('prekludert');
  }
  if (forhold.resultat === 'avslaatt') aarsaker.push('avslaatt');
  return { subsidiaert: aarsaker.length > 0, hovedgrunn: aarsaker[0] ?? null, aarsaker };
}

/** Hvorfor svaret på forholdet må ha en begrunnelse (D-7). */
export type Begrunnelseskrav = 'for_sent' | 'avslag';

/**
 * D-7: svaret på forholdet må ha en begrunnelse når byggherren påberoper at varselet etter § 32.2
 * kom for sent, og ved avslag der § 32.2 gjelder kategorien. `null` når den er valgfri.
 * Kommandoen og svarskjemaet i Varden leser det herfra (#2035).
 */
export function begrunnelseskravet(
  v: { grunnlag_varslet_i_tide?: unknown; resultat?: unknown },
  varslingsplikt: boolean
): Begrunnelseskrav | null {
  if (v.grunnlag_varslet_i_tide === false) return 'for_sent';
  if (v.resultat === 'avslaatt' && varslingsplikt) return 'avslag';
  return null;
}

/** D-7: punktene der minst ett må ha begrunnelsen. */
export const BEGRUNNELSESPUNKTENE: Record<Begrunnelseskrav, readonly string[]> = {
  for_sent: ['forhold', '32.2'],
  avslag: ['forhold'],
};
