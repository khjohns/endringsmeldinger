/**
 * Det byggherrens svar på forholdet leser av saken før svaret, gjennom lesepunktet.
 */

import { innsigelseneISporene } from '#kjerne/utledning/innsigelser.ts';
import { sakenPaaDagen } from '#kjerne/utledning/rettingen.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';

/** Innsigelsene i saken før et svar på forholdet sendt `sendt`, slik kjernen leser dem. */
export const innsigelseneFoerSvaret = (u: Utledning, sendt: string | null) =>
  innsigelseneISporene(sakenPaaDagen(u, sendt), []);
