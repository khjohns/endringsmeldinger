/**
 * Det byggherrens svar på forholdet leser av saken før svaret, gjennom lesepunktet.
 */

import { innsigelseneISporene } from '#kjerne/utledning/innsigelser.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';

/** Innsigelsene i saken før et svar på forholdet, slik kjernen leser dem. */
export const innsigelseneFoerSvaret = (u: Utledning) => innsigelseneISporene(u, []);
