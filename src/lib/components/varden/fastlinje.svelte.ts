/**
 * Panelet i et skjema følger rullingen bare når det får plass i vinduet. Linja nederst i vinduet
 * er borte, for knappen til brevkontrollen står nederst i skjemaet (#3020).
 */

import { untrack } from 'svelte';

/**
 * Om elementene får plass i vinduet over hverandre, med 16 px mellom, så de kan følge rullingen.
 * Kalles mens komponenten initialiseres. `elementer` gir elementene som måles, og de bindes på
 * nytt når ett settes inn igjen. `hoeyder` er høyden til hvert, i samme rekkefølge.
 */
export function faarPlass(elementer: () => (HTMLElement | null)[]): {
  readonly faarPlass: boolean;
  readonly hoeyder: readonly number[];
} {
  const tilstand = $state({ faarPlass: true, hoeyder: [] as number[] });
  $effect(() => {
    const els = elementer();
    if (els.some((el) => !el) || typeof ResizeObserver === 'undefined') return;
    const maal = () => {
      // Effekten leser ikke tilstanden den skriver, så målingen ikke utløser seg selv.
      const hoeyder = els.map((el) => el!.offsetHeight);
      const samlet = hoeyder.reduce((sum, h) => sum + h, 0) + 16 * (els.length - 1);
      if (hoeyder.some((h, i) => h !== untrack(() => tilstand.hoeyder[i])))
        tilstand.hoeyder = hoeyder;
      tilstand.faarPlass = samlet + 32 <= window.innerHeight;
    };
    const ro = new ResizeObserver(maal);
    for (const el of els) ro.observe(el!);
    window.addEventListener('resize', maal);
    maal();
    return () => {
      ro.disconnect();
      window.removeEventListener('resize', maal);
    };
  });
  return tilstand;
}
