/**
 * Det byggherrens svar på fristen leser av saken før svaret (G-4 i BF-20), gjennom lesepunktet.
 */

import { foresporselForFristsvar } from '#kjerne/spor/frist/utledning.ts';

/** Koblingen mellom punktet i brevet og spørsmålet i fristsvaret, som kjernen eier (#2234). */
export { fristpunktForSpoersmaal, fristspoersmaalForPunkt } from '#kjerne/spor/frist/kommando.ts';
import type { Utledning } from '#kjerne/utledning/utled.ts';

/**
 * Forespørselen etter punkt 33.6.2 svaret tar stilling til, eller `null` når svaret ikke har et
 * standpunkt til den (VS-U17, VS-U29), slik kjernen leser det.
 */
export const foresporselenISvaret = (u: Utledning) => foresporselForFristsvar(u);

/** VS-U95, slik kjernen leser det. */
export { begrunnelsenKanAvvisesSomSvar } from '#kjerne/spor/frist/utledning.ts';

/** Samme frist i kontrakten (VS-U88 punkt 12), slik kjernen leser det. */
export { fristnoekkel } from '#kjerne/spor/frist/utledning.ts';

/** VS-U96 punkt 34, slik kjernen leser det. */
export { innsigelsenMotFristvarselet } from '#kjerne/spor/frist/kommando.ts';

/** KA-U76 og KA-U79, med fristen avvisningen gjelder, slik kjernen leser det. */
export { fristeneIKravetStrider } from '#kjerne/spor/frist/kommando.ts';
