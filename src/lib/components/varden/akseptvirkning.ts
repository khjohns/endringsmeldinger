/** Det totalentreprenøren blir enig i om vederlaget, lest av enigheten kjernen gir før aksepten sendes. */

import { kroner } from '#kjerne/innganger/endringsordre.ts';
import type { Krav } from '#kjerne/typer.ts';
import type { Enighet, Utledning } from '#kjerne/utledning/typer.ts';
import { vederlagsavslaget } from '#kjerne/utledning/visning.ts';
import { staarSomFoer } from '#lib/kontroll/rapport.ts';
import { kravposterUtenFastBeloep, type Brevet } from './lesing';
import { STILLING } from './tekster';

/**
 * Beløpet i enigheten, og postene i endringsordren som står når kravet mot dem er avslått (EO-U73
 * ledd 1). Er hele kravet avslått, står det i stedet for 0 kr. Tomt når enigheten er om et annet
 * spor.
 */
export function vederlagetIAksepten(
  u: Utledning,
  enighet: Enighet | null,
  krav: readonly Krav[],
  svarbrevet: Brevet
): string[] {
  if (enighet?.grunnlag.utfall.beloep === undefined) return [];
  const { utfall } = enighet.grunnlag;
  const avslaget = vederlagsavslaget(u, enighet);
  const staar = (avslaget?.staar ?? []).map(
    (p) => `${staarSomFoer(p, p.beloep === null ? null : kroner(p.beloep))}.`
  );
  return [
    ...(avslaget?.heleKravet
      ? [STILLING.avslaget(svarbrevet)]
      : STILLING.beloepet(utfall.beloep!, kravposterUtenFastBeloep(utfall, krav), svarbrevet)),
    ...staar,
  ];
}
