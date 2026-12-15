/**
 * Det klientene for Catenda, Graph og Entra deler. Kallet med `fetch` står i hver klient,
 * så dataflytvakta (`docs/verktoy/dataflyt.py`) ser det.
 */

/** Kroppen i et svar som avvises, leses ikke, og forbindelsen frigjøres. */
export async function forkastKropp(svar: Response): Promise<void> {
  await svar.body?.cancel().catch(() => {});
}

/** Verdien når den er en streng, ellers den tomme strengen. */
export const tekst = (verdi: unknown): string => (typeof verdi === 'string' ? verdi : '');
