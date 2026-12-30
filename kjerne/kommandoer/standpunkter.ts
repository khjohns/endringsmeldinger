/**
 * Standpunktene i et svarutkast, slik brevet lagrer dem. Skrivingen og
 * nyttelastkontrollen bruker de samme standpunktene. Standpunktene i hvert spor står i
 * `STANDPUNKTER` (#1783).
 */

import { fristvarseletSvaretGjelder } from '../utledning/varslene.ts';
import type { Svarvurdering } from '../frosset/byggeklosser.ts';
import {
  STANDPUNKTER_I_VEDERLAGET,
  standpunkterPaaVarselet,
  varseletSvaretGjelder,
} from '../spor/vederlag/kommando.ts';
import type { Svarutkast } from './kommando.ts';
import type { Utledning } from '../utledning/typer.ts';
import { STANDPUNKTER_I_FRISTEN, standpunkterPaaFristvarselet } from '../spor/frist/kommando.ts';
import { erFristvarselhjemmel, utenGren } from '../typer.ts';
import type { Krav, Kravspor, SvarbarVarselhjemmel } from '../typer.ts';

type Data = Record<string, unknown>;

/** Standpunktene i svaret i ett spor, i rekkefølgen brevet setter dem. */
export type Sporsstandpunkter = (
  v: Svarvurdering,
  krav: Krav,
  p: Utledning,
  nyId: () => string
) => Data[];

/** Varselet som står alene, et svar gjelder (VS-U79, VS-U87 punkt 30–32). */
export type Svaretsvarsel<H extends SvarbarVarselhjemmel = SvarbarVarselhjemmel> = H extends unknown
  ? { id: string; hjemmel: H }
  : never;

/** Varselet et eget svar gjelder, eller `null` ved svar på et krav (VS-U146 punkt 16). */
export function svaretsVarsel(
  u: Utledning,
  { spor, gjelder, vurderinger }: Svarutkast
): Svaretsvarsel | null {
  switch (spor) {
    case 'forhold':
      return null;
    case 'vederlag':
      return varseletSvaretGjelder(u, gjelder);
    case 'frist':
      return fristvarseletSvaretGjelder(u, gjelder, vurderinger);
    default:
      return utenGren(spor);
  }
}

/**
 * Standpunktene byggherren har tatt, i rekkefølgen brevet setter dem. En vurdering som ikke er
 * gjort, utelates (KA-U4). `maal` er kravversjonen eller varselet svaret gjelder.
 */
export function standpunkter(
  s: { spor: Kravspor; vurderinger: Svarvurdering },
  maal: Krav | Svaretsvarsel,
  p: Utledning,
  nyId: () => string
): Data[] {
  if ('hjemmel' in maal)
    return erFristvarselhjemmel(maal.hjemmel)
      ? standpunkterPaaFristvarselet(s.vurderinger, { id: maal.id, hjemmel: maal.hjemmel }, nyId, p)
      : standpunkterPaaVarselet(s.vurderinger, { id: maal.id, hjemmel: maal.hjemmel }, nyId);
  return STANDPUNKTER[s.spor](s.vurderinger, maal, p, nyId);
}

/** Standpunktene i hvert spor. */
const STANDPUNKTER: Record<Kravspor, Sporsstandpunkter> = {
  vederlag: STANDPUNKTER_I_VEDERLAGET,
  frist: STANDPUNKTER_I_FRISTEN,
};
