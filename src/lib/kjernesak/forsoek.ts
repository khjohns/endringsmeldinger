import { ApiError, NETTFEIL } from '#lib/api/client.ts';
import { erUsikkertUtfall } from '#lib/api/kjerne.ts';

/** Meldingen etter et usikkert utfall, med hva som kan være lagret og hvorfor et nytt forsøk er trygt. */
export const usikkertUtfall = (hva: string, trygt: string) =>
  `Det er usikkert om ${hva}. Prøv igjen: ${trygt}.`;

export type Forsoeksutfall<F, T> =
  | { lagret: true; svar: T }
  | { lagret: false; feil: unknown; ventende: F | null };

/** Så lenge venter serveren på transaksjonen (`TRANSAKSJONSFRIST_MS` i `server/datalag.ts`). */
const FRIST_MS = 30_000;

/**
 * Fristen for svaret på en sending, fra den lages. Svarer ikke serveren innen den, er utfallet usikkert,
 * som når forbindelsen brytes. `avbrudd` stopper en forespørsel som ikke er sendt ennå.
 */
export function sendefrist(avbrudd?: AbortController) {
  const slutt = Date.now() + FRIST_MS;
  return async <T>(svaret: Promise<T>): Promise<T> => {
    let klokka: ReturnType<typeof setTimeout> | undefined;
    const ute = new Promise<never>((_, avvis) => {
      klokka = setTimeout(() => {
        avvis(new ApiError(0, NETTFEIL));
        avbrudd?.abort();
      }, slutt - Date.now());
    });
    try {
      return await Promise.race([svaret, ute]);
    } finally {
      clearTimeout(klokka);
    }
  };
}

/**
 * Avslaget kommer etter at serveren har lest kvitteringen, så kommandoen er ikke lagret: 409, eller
 * en regel i kjernen. Tilgangen (401, 403 og 404), forespørselen og hastighetsgrenser prøves før.
 */
const avslaattEtterKvitteringen = (feil: ApiError): boolean =>
  feil.status === 409 ||
  typeof (feil.data as { rule?: unknown } | null | undefined)?.rule === 'string';

/**
 * Om kommandoen kan være lagret etter feilen. På et gjentak kan det første forsøket være lagret,
 * til serveren har sett etter kvitteringen (#3380).
 */
export const kanVaereLagret = (feil: unknown, gjentak: boolean): boolean =>
  erUsikkertUtfall(feil) ||
  (gjentak && feil instanceof ApiError && !avslaattEtterKvitteringen(feil));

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
