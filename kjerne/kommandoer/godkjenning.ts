/** Hvilke brev som går gjennom byggherrens godkjenning (GFK-U34 punkt 1 og 2). */

import type { Journalrad } from '../typer.ts';

/**
 * Et brev fra løsningen der byggherren svarer på totalentreprenøren. Forespørselen, svaret på
 * forseringsvarselet, innlegget og endringsordren har ingen svar, og et svar sendt utenfor løsningen
 * har ingen brevtekst.
 */
export const maaGodkjennes = (rad: Pick<Journalrad, 'aktor_rolle' | 'data'>): boolean =>
  rad.aktor_rolle === 'BH' && rad.data.brevtekst !== undefined && rad.data.svar !== undefined;
