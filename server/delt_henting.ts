import type { Pool } from './datalag.ts';

/** Hentingene som pågår, per base og nøkkel, så samtidige forespørsler deler én (#726 punkt 3). */
export class DeltHenting<T> {
  readonly #paagaar = new WeakMap<Pool, Map<string, Promise<T>>>();

  /** `egen` er sann for kallet som startet hentingen. */
  hent(db: Pool, noekkel: string, start: () => Promise<T>): { henting: Promise<T>; egen: boolean } {
    const iBasen = this.#paagaar.get(db) ?? new Map<string, Promise<T>>();
    this.#paagaar.set(db, iBasen);
    const paagaar = iBasen.get(noekkel);
    if (paagaar) return { henting: paagaar, egen: false };
    const henting = start().finally(() => iBasen.delete(noekkel));
    iBasen.set(noekkel, henting);
    return { henting, egen: true };
  }
}
