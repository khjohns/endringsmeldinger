import { ApiError } from '#lib/api/client.ts';
import { erUsikkertUtfall } from '#lib/api/kjerne.ts';

/** Meldingen etter et usikkert utfall, med hva som kan være lagret og hvorfor et nytt forsøk er trygt. */
export const usikkertUtfall = (hva: string, trygt: string) =>
  `Det er usikkert om ${hva}. Prøv igjen: ${trygt}.`;

export type Forsoeksutfall<F, T> =
  | { lagret: true; svar: T }
  | { lagret: false; feil: unknown; ventende: F | null };

/**
 * Om forsøket kan være lagret etter feilen. En serverfeil på et gjentak sier bare at dette
 * forsøket ikke lagret noe; det første kan være lagret (#3380).
 */
export const kanVaereLagret = (feil: unknown, gjentak: boolean): boolean =>
  erUsikkertUtfall(feil) || (gjentak && feil instanceof ApiError && feil.status >= 500);

/**
 * Sender forsøket. Ved et usikkert utfall er forsøket ventende, og et nytt forsøk sender
 * det uendret, med samme kommando-ID (#418). Ved en annen feil er ingenting ventende.
 * `gjentak` er at det samme forsøket alt er sendt med et usikkert utfall.
 */
export async function sendForsoek<F, T>(
  forsoek: F,
  send: (forsoek: F) => Promise<T>,
  gjentak: boolean
): Promise<Forsoeksutfall<F, T>> {
  try {
    return { lagret: true, svar: await send(forsoek) };
  } catch (feil) {
    return { lagret: false, feil, ventende: kanVaereLagret(feil, gjentak) ? forsoek : null };
  }
}
