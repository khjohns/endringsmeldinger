/**
 * Det brevet setter foran BHs svar på vederlaget, lest av saken før svaret (#1047 C2 del 2).
 */

import { svaretPaaForholdet } from '#kjerne/utledning/gjeldende.ts';
import { grunnerFraForholdet } from '#kjerne/spor/forhold/frysing.ts';
import type { Subsidiaergrunn } from '#kjerne/regler/forhold.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';

/**
 * Grunnene i gjeldende svar på forholdet gir ett felles vilkår (GR-U34,
 * OV-U155). Forbeholdet gjelder når grunnlaget er ubesvart og ikke avklart ved frafall (GR-U26,
 * GR-U23). Et frafall gir ingen grunn (GR-U7). Brevteksten leser de samme feltene.
 */
export function grunnlagetForSvaret(u: Utledning): {
  grunner: Subsidiaergrunn[];
  forbehold: boolean;
} {
  const g = svaretPaaForholdet(u);
  return {
    grunner: g ? grunnerFraForholdet(g) : [],
    forbehold: !g && !u.frafalt,
  };
}
