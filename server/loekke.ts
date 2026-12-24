/** Løkka bak jobbkjøreren (`jobber.ts`) og hentingen av teamene (`teamliste.ts`). */

import { medLoggkontekst, type Loggmottaker } from './logg.ts';

export interface Loekke {
  /** Kjører neste runde straks. */
  vekk(): void;
  /** Stopper etter runden som pågår. */
  stopp(): Promise<void>;
}

/**
 * Kjører `runde`, så en pause på `intervallMs` eller til `vekk()`. Runden logger sine egne feil,
 * og `stoppet` sier om den skal avslutte. Linjene fra løkka selv får sin egen korrelasjons-ID.
 */
export function startLoekke(
  runde: (stoppet: () => boolean) => Promise<void>,
  intervallMs: number,
  logg?: Loggmottaker
): Loekke {
  let stoppet = false;
  let vekker: (() => void) | null = null;
  let vekket = false;
  const vent = () =>
    new Promise<void>((ok) => {
      if (vekket || stoppet) return ok();
      const tidtaker = setTimeout(ok, intervallMs);
      vekker = () => {
        clearTimeout(tidtaker);
        ok();
      };
    }).finally(() => {
      vekker = null;
      vekket = false;
    });
  const loekke = medLoggkontekst(
    async () => {
      while (!stoppet) {
        await runde(() => stoppet);
        await vent();
      }
    },
    {},
    logg
  );
  return {
    vekk() {
      vekket = true;
      vekker?.();
    },
    async stopp() {
      stoppet = true;
      vekker?.();
      await loekke;
    },
  };
}
