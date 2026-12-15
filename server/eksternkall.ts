/**
 * Grunnlaget for kallene til Catenda, Graph og Entra. Hver klient har sin egen
 * feilhåndtering; her står bare det de deler.
 */

/** `fetch` uten å følge omdirigeringer, og avbrutt etter `tidsavbruddMs` (15 s uten). */
export function hentEksternt(
  adresse: string | URL,
  init: RequestInit,
  tidsavbruddMs: number | undefined
): Promise<Response> {
  return fetch(adresse, {
    ...init,
    redirect: 'manual',
    signal: AbortSignal.timeout(tidsavbruddMs ?? 15_000),
  });
}

/** Kroppen i et svar som avvises, leses ikke, og forbindelsen frigjøres. */
export async function forkastKropp(svar: Response): Promise<void> {
  await svar.body?.cancel().catch(() => {});
}

/** Verdien når den er en streng, ellers den tomme strengen. */
export const tekst = (verdi: unknown): string => (typeof verdi === 'string' ? verdi : '');
