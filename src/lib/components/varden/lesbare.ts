import type { Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { brevITraaden, brevene, type Brevet } from './lesing';

/**
 * Brevene pilene ved siden av et skjema blar i: brevene med tekst i tråden på siden for sporene,
 * som på sporsiden, og brevene skjemaet åpner, også når de hører til et annet spor eller ikke har
 * tekst (#3066). Rekkefølgen er journalens.
 */
export function lesbareVedSkjemaet(
  u: Utledning,
  spor: readonly Spor[],
  aapnes: readonly (Pick<Brevet, 'id'> | null)[]
): Brevet[] {
  const alle = brevene(u);
  const iTraaden = new Set(spor.flatMap((s) => brevITraaden(alle, s)).map((b) => b.id));
  const med = new Set(aapnes.map((b) => b?.id));
  return alle.filter((b) => med.has(b.id) || (b.avsnitt !== null && iTraaden.has(b.id)));
}
