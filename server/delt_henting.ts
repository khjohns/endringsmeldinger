import type { Pool } from './datalag.ts';

type IBasene<T> = WeakMap<Pool, Map<string, Promise<T>>>;

function kart<T>(basene: IBasene<T>, db: Pool): Map<string, Promise<T>> {
  const iBasen = basene.get(db) ?? new Map<string, Promise<T>>();
  basene.set(db, iBasen);
  return iBasen;
}

/** Hentingene per base og nøkkel, så samtidige forespørsler deler én (#726 punkt 3). */
export class DeltHenting<T> {
  readonly #paagaar: IBasene<T> = new WeakMap();
  readonly #neste: IBasene<T> = new WeakMap();

  /** Hentingen som pågår, eller en ny. `egen` er sann for kallet som startet den. */
  hent(db: Pool, noekkel: string, start: () => Promise<T>): { henting: Promise<T>; egen: boolean } {
    const iBasen = kart(this.#paagaar, db);
    const paagaar = iBasen.get(noekkel);
    if (paagaar) return { henting: paagaar, egen: false };
    const henting = start().finally(() => iBasen.delete(noekkel));
    iBasen.set(noekkel, henting);
    return { henting, egen: true };
  }

  /**
   * En henting som begynner etter kallet, så svaret har med det som var endret da. Pågår en alt,
   * deler kallene som kommer imens, den neste.
   */
  hentPaaNytt(db: Pool, noekkel: string, start: () => Promise<T>): Promise<T> {
    const paagaar = kart(this.#paagaar, db).get(noekkel);
    if (!paagaar) return this.hent(db, noekkel, start).henting;
    const iKoe = kart(this.#neste, db);
    let neste = iKoe.get(noekkel);
    if (!neste) {
      const naar = () => {
        iKoe.delete(noekkel);
        return this.hent(db, noekkel, start).henting;
      };
      neste = paagaar.then(naar, naar);
      iKoe.set(noekkel, neste);
    }
    return neste;
  }
}
