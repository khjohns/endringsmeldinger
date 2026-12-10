/**
 * Det byggherrens svar på forholdet leser av saken før svaret, gjennom lesepunktet.
 */

import { innsigelseneFoer } from '#kjerne/utledning/innsigelser.ts';
import { sakenPaaDagen } from '#kjerne/utledning/rettingen.ts';
import type { Utledning } from '#kjerne/utledning/utled.ts';

/**
 * Byggherrens innsigelser etter § 32.2 før et svar sendt `sendt`, som et svar lagt til leses med
 * (VS-U119, VS-U96 punkt 9), slik kjernen leser dem.
 */
export const innsigelseneIForholdet = (u: Utledning, sendt: string | null) =>
  innsigelseneFoer(sakenPaaDagen(u, sendt), 'forhold');
