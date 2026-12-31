/** Dagens dato i skjemaene, som følger med når dagen skifter mens skjemaet står åpent (#3672). */

import { createSubscriber } from 'svelte/reactivity';
import { dagensDato } from './tekster/format';

const hvertMinutt = createSubscriber((oppdater) => {
  const klokka = setInterval(oppdater, 60_000);
  return () => clearInterval(klokka);
});

/** Dagens dato i Oslo. Leses den i en `$derived`, regnes den på nytt når dagen har skiftet. */
export function iDagIOslo(): string {
  hvertMinutt();
  return dagensDato();
}
