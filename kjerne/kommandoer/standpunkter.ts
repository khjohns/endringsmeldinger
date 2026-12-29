/**
 * Standpunktene i et svarutkast, slik brevet lagrer dem. Skrivingen og
 * nyttelastkontrollen bruker de samme standpunktene. Standpunktene i hvert spor står i
 * `STANDPUNKTER` (#1783).
 */

import { fristvarseletSvaretGjelder } from '../utledning/varslene.ts';
import { iSporet, type Svarvurdering } from '../frosset/byggeklosser.ts';
import {
  STANDPUNKTER_I_VEDERLAGET,
  standpunkterPaaVarselet,
  varseletSvaretGjelder,
} from '../spor/vederlag/kommando.ts';
import type { Svarutkast } from './kommando.ts';
import type { Utledning } from '../utledning/typer.ts';
import {
  fristvarseletIKravet,
  STANDPUNKTER_I_FRISTEN,
  standpunkterPaaFristvarselet,
} from '../spor/frist/kommando.ts';
import { erFristvarselhjemmel, utenGren } from '../typer.ts';
import type { Krav, Spor, SvarbarVarselhjemmel } from '../typer.ts';
import { STANDPUNKTER_I_FORHOLDET } from '../spor/forhold/kommando.ts';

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

/**
 * Varselet et svar med `gjelder` i sporet `spor` gjelder, eller `null` når svaret gjelder et krav:
 * et varsel i vederlaget eller fristen som står alene (VS-U146 punkt 16), eller med
 * `bare_varselet` varselet i kravversjonen når kravet selv er varselet.
 * Uten et slikt varsel er et svar med `bare_varselet` ikke et svar på et varsel.
 */
export function svaretsVarsel(
  p: Utledning,
  { spor, gjelder, bare_varselet: bare, vurderinger }: Svarutkast
): Svaretsvarsel | null {
  const u = p;
  switch (spor) {
    case 'forhold':
      return null;
    case 'vederlag':
      return bare ? null : varseletSvaretGjelder(u, gjelder);
    case 'frist':
      return bare
        ? fristvarseletIKravet(p, gjelder)
        : fristvarseletSvaretGjelder(u, gjelder, vurderinger);
    default:
      return utenGren(spor);
  }
}

/**
 * Standpunktene byggherren har tatt, i rekkefølgen brevet setter dem. En vurdering som ikke er
 * gjort, utelates (KA-U4). `maal` er kravversjonen eller varselet svaret gjelder.
 */
export function standpunkter(
  s: Svarutkast,
  maal: Krav | Svaretsvarsel,
  p: Utledning,
  nyId: () => string
): Data[] {
  if ('hjemmel' in maal)
    return erFristvarselhjemmel(maal.hjemmel)
      ? standpunkterPaaFristvarselet(s.vurderinger, { id: maal.id, hjemmel: maal.hjemmel }, nyId, p)
      : standpunkterPaaVarselet(s.vurderinger, { id: maal.id, hjemmel: maal.hjemmel }, nyId);
  return iSporet(STANDPUNKTER, s.spor)(s.vurderinger, maal, p, nyId);
}

/** Standpunktene i hvert spor. */
const STANDPUNKTER: Record<Spor, Sporsstandpunkter> = {
  forhold: STANDPUNKTER_I_FORHOLDET,
  vederlag: STANDPUNKTER_I_VEDERLAGET,
  frist: STANDPUNKTER_I_FRISTEN,
};
