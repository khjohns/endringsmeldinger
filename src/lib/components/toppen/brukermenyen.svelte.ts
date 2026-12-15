/**
 * Om siden har en topplinje med brukermenyen. Rotlayouten viser den faste «Logg ut» bare på
 * sidene uten, som feilsiden (#2987).
 */
import { untrack } from 'svelte';

let antall = $state(0);

export const brukermenyen = {
  get vises() {
    return antall > 0;
  },
};

/**
 * Melder brukermenyen inn mens topplinja står, og gir funksjonen som melder den ut. Kalles fra en
 * effekt, som ikke skal lese telleren den endrer.
 */
export function meldInnBrukermenyen(): () => void {
  untrack(() => antall++);
  return () => untrack(() => antall--);
}
