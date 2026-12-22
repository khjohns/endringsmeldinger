/**
 * Det byggherrens svar på fristen leser av saken før svaret (G-4 i BF-20), gjennom lesepunktet.
 */

import { foresporselForFristsvar } from '#kjerne/spor/frist/utledning.ts';
import { innsigelseneFoer } from '#kjerne/utledning/innsigelser.ts';
import { sakenPaaDagen } from '#kjerne/utledning/rettingen.ts';

/** Koblingen mellom punktet i brevet og spørsmålet i fristsvaret, som kjernen eier (#2234). */
export { fristpunktForSpoersmaal, fristspoersmaalForPunkt } from '#kjerne/spor/frist/kommando.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';

/**
 * Forespørselen etter punkt 33.6.2 svaret tar stilling til, eller `null` når svaret ikke har et
 * standpunkt til den (VS-U17, VS-U29), slik kjernen leser det.
 */
export const foresporselenISvaret = (u: Utledning) => foresporselForFristsvar(u);

/** VS-U95, slik kjernen leser det. */
export { begrunnelsenKanAvvisesSomSvar } from '#kjerne/spor/frist/utledning.ts';

/** Samme frist i kontrakten (VS-U88 punkt 12), slik kjernen leser det. */
export { fristnoekkel } from '#kjerne/spor/frist/utledning.ts';

/**
 * Byggherrens innsigelser i fristen før et svar sendt `sendt`, som utregningen av et svar lagt til
 * leses med (VS-U119), slik kjernen leser dem.
 */
export const innsigelseneIFristen = (u: Utledning, sendt: string | null) =>
  innsigelseneFoer(sakenPaaDagen(u, sendt), 'frist');

/** VS-U96 punkt 34, slik kjernen leser det. */
export { innsigelsenMotDagene, innsigelsenMotFristvarselet } from '#kjerne/spor/frist/kommando.ts';

/** KA-U76 og KA-U79, med fristen avvisningen gjelder, slik kjernen leser det. */
export { fristeneIKravetStrider } from '#kjerne/spor/frist/kommando.ts';
