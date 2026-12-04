/**
 * TEs påbegynte påberopelse, lagret i nettleseren på maskinen der den skrives (svaret 2A i
 * #1450, #1508). Etter KT-U11 finnes ingen sak før påberopelsen er sendt, så utkastet er
 * ingen sak og sendes aldri til serveren.
 *
 * Lagringen er per bruker og prosjekt, så sakslisten viser utkastet bare for den som skrev
 * det, og en annen bruker på samme maskin ser det ikke. Den står når fanen lukkes og når TE
 * logger ut, og fjernes når påberopelsen er sendt eller TE forkaster utkastet. Uten en
 * innlogget bruker lagres og leses ingenting, og skjemaet virker uten lagringen.
 *
 * Saks-ID-en og kommando-ID-en står med utkastet, så et nytt forsøk etter et usikkert utfall
 * sender de samme ID-ene også fra en ny fane, og det blir ikke to saker (#418, #1526).
 */

import { FORHOLDENE, type Utfylling } from './nysak';

export interface LagretUtkast {
  sakId: string;
  kommandoId: string;
  utfylling: Utfylling;
}

const UTKAST = 'nysak:utkast:';

const noekkel = (brukerId: string, prosjektId: string) => `${UTKAST}${brukerId}:${prosjektId}`;

// Et utkast fra en eldre form eller med et forhold skjemaet ikke kjenner lenger, åpnes ikke.
const lesbart = ({ sakId, kommandoId, utfylling: u }: LagretUtkast) =>
  typeof sakId === 'string' &&
  typeof kommandoId === 'string' &&
  FORHOLDENE.some((g) => g.forhold.some((f) => f.kode === u?.forhold?.kode)) &&
  [u.tittel, u.beskrivelse, u.dato, u.endringsordre].every((t) => typeof t === 'string') &&
  Array.isArray(u.vedlegg);

export function lesUtkast(brukerId: string | undefined, prosjektId: string): LagretUtkast | null {
  if (!brukerId) return null;
  try {
    const lagret = localStorage.getItem(noekkel(brukerId, prosjektId));
    if (!lagret) return null;
    const utkast = JSON.parse(lagret) as LagretUtkast;
    return lesbart(utkast) ? utkast : null;
  } catch {
    return null;
  }
}

export function lagreUtkast(
  brukerId: string | undefined,
  prosjektId: string,
  utkast: LagretUtkast
) {
  if (!brukerId) return;
  try {
    localStorage.setItem(noekkel(brukerId, prosjektId), JSON.stringify(utkast));
  } catch {
    // Uten lagringen står utkastet bare i skjemaet.
  }
}

export function fjernUtkast(brukerId: string | undefined, prosjektId: string) {
  if (!brukerId) return;
  try {
    localStorage.removeItem(noekkel(brukerId, prosjektId));
  } catch {
    // Som over.
  }
}

type Idene = { sakId: string; kommandoId: string };

/**
 * ID-ene skjemaet sender med: den ventende opprettelsen i fanen først, så utkastet, og ellers
 * nye. Fra en ny fane etter et usikkert utfall er det utkastets, så det ikke blir to saker.
 */
export const handlingensIder = (
  ventende: Idene | null,
  lagret: Idene | null,
  nye: () => Idene
): Idene => {
  const { sakId, kommandoId } = ventende ?? lagret ?? nye();
  return { sakId, kommandoId };
};
