/**
 * TEs påbegynte påberopelse, lagret i nettleseren på maskinen der den skrives (svaret 2A i
 * #1450, #1508). Etter KT-U11 finnes ingen sak før påberopelsen er sendt, så utkastet er
 * ingen sak og sendes aldri til serveren.
 *
 * Skjermingen og formen på det lagrede står i `lagredeutkast.ts`. Sakslisten viser utkastet bare
 * for den som skrev det.
 *
 * Saks-ID-en og kommando-ID-en står med utkastet, så et nytt forsøk etter et usikkert utfall
 * sender de samme ID-ene også fra en ny fane, og det blir ikke to saker (#418, #1526).
 */

import { utkastlager } from './lagredeutkast';
import { FORHOLDENE, type Utfylling } from './nysak';

export interface LagretUtkast {
  sakId: string;
  kommandoId: string;
  utfylling: Utfylling;
}

/** Lageret for utkastene i en sak (#3465), der saken er den som ikke finnes ennå. */
const lageret = (brukerId: string | undefined, prosjektId: string) =>
  utkastlager<{ id: string; utkast: LagretUtkast }>(brukerId, prosjektId, NY_SAK, 'TE');
const NY_SAK = 'ny';

// Et utkast med et forhold skjemaet ikke kjenner lenger, åpnes ikke.
const kjenner = ({ utfylling }: LagretUtkast) =>
  FORHOLDENE.some((g) => g.forhold.some((f) => f.kode === utfylling.forhold.kode));

export function lesUtkast(brukerId: string | undefined, prosjektId: string): LagretUtkast | null {
  const lest = lageret(brukerId, prosjektId)?.les()[0];
  return lest?.forstaatt && kjenner(lest.utkast.utkast) ? lest.utkast.utkast : null;
}

export const lagreUtkast = (
  brukerId: string | undefined,
  prosjektId: string,
  utkast: LagretUtkast
) => lageret(brukerId, prosjektId)?.lagre([{ id: NY_SAK, utkast }]);

export const fjernUtkast = (brukerId: string | undefined, prosjektId: string) =>
  lageret(brukerId, prosjektId)?.fjern(NY_SAK);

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
