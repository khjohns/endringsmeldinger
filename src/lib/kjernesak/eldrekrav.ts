/**
 * Et krav lagt til, sendt før totalentreprenørens siste krav i sporet (OV-U118, OV-U119). Kjernen
 * avgjør hvilke kravversjoner det prøves mot (`kravversjoneneKravetProevesMot`), og skjemaet tar
 * utgangspunkt i den siste av dem, så det bare trekker det den versjonen hadde.
 */

import type { Krav, Kravspor } from '#kjerne/typer.ts';
import { kravversjoneneKravetProevesMot, sendtFoerSisteKrav } from '#kjerne/utledning/gjeldende.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { alleKravene, alleKraveneMedEldre, falletVedEgetTrekk } from '#kjerne/utledning/visning.ts';

/** Kravversjonene kravet prøves mot (`tidligere`), de andre i sporet (`andre`), og den siste av dem
 * kravet prøves mot (`utgangspunkt`). */
export type Eldrekrav = ReturnType<typeof kravversjoneneKravetProevesMot> & {
  utgangspunkt: Krav | null;
};

/**
 * Kravversjonene kravet lagt til, sendt på dagen `dag`, prøves mot, når det er sendt før det siste kravet i
 * sporet. Ellers `null`.
 */
export function eldreKrav(
  u: Utledning,
  spor: Kravspor,
  dag: string | null | undefined
): Eldrekrav | null {
  if (!dag || !sendtFoerSisteKrav(u, spor, dag)) return null;
  const k = kravversjoneneKravetProevesMot(u, spor, dag);
  return { ...k, utgangspunkt: k.tidligere.at(-1) ?? null };
}

/** Kravversjonen skjemaet tar utgangspunkt i: den siste kravet prøves mot, eller gjeldende krav. */
export const utgangspunktet = (
  u: Utledning,
  spor: Kravspor,
  eldre: Eldrekrav | null
): Krav | null => (eldre ? eldre.utgangspunkt : u.spor[spor].gjeldendeKrav);

/** Kravet et utkast bygger på, også når det er falt bort siden (OV-U144). */
export const kravetMedId = (u: Utledning, spor: Kravspor, id: string | null): Krav | null =>
  alleKraveneMedEldre(u, spor).find((k) => k.id === id) ?? null;

/** Vederlagskravene som står, og dem totalentreprenøren har trukket for seg (VS-U137 punkt 22). */
export const kraveneMedTrukne = (u: Utledning): Krav[] =>
  alleKravene(u, 'vederlag').filter(
    ({ id }) => !u.bortfall[id] || falletVedEgetTrekk(u, 'vederlag', id)
  );
