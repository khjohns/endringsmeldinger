import { tick } from 'svelte';

/** Fokus til elementet når det er tegnet, som oppsummeringen av det som mangler. */
export async function fokuser(element: () => HTMLElement | null | undefined) {
  await tick();
  element()?.focus();
}

/** Det som hadde fokus, er borte fra siden (WCAG 2.4.3). */
export const fokusErTapt = () =>
  !document.activeElement || document.activeElement === document.body;

/** Det valgte i en gruppe, ellers det første feltet, ellers elementet selv. */
export const iGruppen = (el: HTMLElement | null) =>
  el?.querySelector<HTMLElement>('input:checked') ?? el?.querySelector<HTMLElement>('input') ?? el;

/**
 * Merker en gruppe som får fokus fra oppsummeringen, så ringen vises, men ikke ved et klikk i
 * gruppen (review av #2205). Merket forsvinner når fokus går videre.
 */
export function fraLista(gruppe: HTMLFieldSetElement) {
  gruppe.dataset.fraLista = '';
  gruppe.addEventListener('blur', () => delete gruppe.dataset.fraLista, { once: true });
}

/** Det som mangler før brevet kan lages, i et krav- eller svarskjema (MM-U32). */
export interface Mangel {
  /** ID-en til feltet, med starten skjemaet gir ID-ene sine. */
  felt: string;
  /** Posten eller raden feltet står i, som åpnes når brukeren går til feltet, eller `null`. */
  post: string | null;
  /** Teksten i oppsummeringen øverst i skjemaet. */
  tekst: string;
  /** Teksten ved feltet, når den er en annen enn i oppsummeringen. */
  ved?: string;
}

/** Teksten ved feltet: `ved`, og ellers teksten i oppsummeringen. `null` når feltet ikke mangler noe. */
export const feltfeil = (m: Mangel | undefined): string | null => (m ? (m.ved ?? m.tekst) : null);
