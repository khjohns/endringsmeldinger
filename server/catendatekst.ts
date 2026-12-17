/**
 * Teksten løsningen skriver i Catenda, i kommentarene og topicbeskrivelsen (#1444): navnet på
 * løsningen og markdown. Kommentarene i Catenda støtter markdown (svaret K3 17.12 i #1444).
 */

/** Navnet på løsningen der en tekst i Catenda må nevne den (`docs/sprak.md`, svaret 17.12 i #1444). */
export const PRODUKTNAVN = 'Termino';

/** Tegnene som ellers gir formatering eller en lenke i markdown, står som de er. */
export const somTekst = (t: string): string => t.replace(/[\\`*_[\]<>]/g, '\\$&');

/** En lenke i markdown. Parentesene og mellomrommene i adressen kodes, så lenken ikke brytes. */
export const lenke = (tekst: string, adresse: string): string =>
  `[${somTekst(tekst)}](${adresse.replace(/[()\s]/g, (t) => `%${t.charCodeAt(0).toString(16).toUpperCase().padStart(2, '0')}`)})`;
