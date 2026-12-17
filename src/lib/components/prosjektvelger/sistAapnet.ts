/**
 * Sist åpnede prosjekt, lagret bare i nettleseren (#2966, valg 4 i designvalgene 15.12).
 * Bare prosjekt-ID-en lagres, under brukerens ID. Den sendes aldri til serveren, og velgeren
 * bruker den bare når prosjektet står i listen serveren ga (`grupperProsjekter`).
 */

const NOEKKEL = 'termino:sist-aapnet:';

export function lesSistAapnet(brukerId: string | undefined): string | null {
  if (!brukerId) return null;
  try {
    return localStorage.getItem(NOEKKEL + brukerId);
  } catch {
    return null;
  }
}

/** Kalles når prosjektet er hentet fra serveren, så bare et prosjekt brukeren har tilgang til lagres. */
export function lagreSistAapnet(brukerId: string | undefined, prosjektId: string) {
  if (!brukerId) return;
  try {
    localStorage.setItem(NOEKKEL + brukerId, prosjektId);
  } catch {
    // Uten tilgang til lagringen vises listen alfabetisk.
  }
}
