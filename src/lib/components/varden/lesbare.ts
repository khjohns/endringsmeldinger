import type { Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { brevITraaden, brevene, type Brevet } from './lesing';

/**
 * Brevene pilene ved siden av et skjema blar i: brevene med tekst i tråden på siden for sporene,
 * som på sporsiden, og brevet lenken under tittelen åpner, også når det hører til et annet spor
 * eller ikke har tekst (#3066). Rekkefølgen er journalens.
 */
export function lesbareVedSkjemaet(
  u: Utledning,
  spor: readonly Spor[],
  aapnes: Pick<Brevet, 'id'> | null
): Brevet[] {
  const alle = brevene(u);
  const iTraaden = new Set(spor.flatMap((s) => brevITraaden(alle, s)).map((b) => b.id));
  return alle
    .filter((b) => b.id === aapnes?.id || (b.avsnitt !== null && iTraaden.has(b.id)))
    .map((b) => (b.avsnitt ? b : { ...b, avsnitt: [] }));
}
