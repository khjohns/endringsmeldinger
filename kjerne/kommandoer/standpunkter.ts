/**
 * Standpunktene i et svarutkast, slik brevet lagrer dem. Skrivingen og
 * nyttelastkontrollen bruker de samme standpunktene. Standpunktene i hvert spor står i
 * `STANDPUNKTER` (#1783).
 */

import { iSporet, type Svarvurdering } from '../frosset/byggeklosser.ts';
import {
  kravposteneSomVarsler,
  STANDPUNKTER_I_VEDERLAGET,
  standpunkterBarePaaVarselet,
  standpunkterPaaVarselet,
  varseletSvaretGjelder,
  ubesvartePoster,
  ubesvarteKravvarsler,
  varsleneKravetErSelv,
  type VarsleneIVederlagskravet,
} from '../spor/vederlag/kommando.ts';
import type { Svarutkast } from './kommando.ts';
import type { SakenPaaDagen } from '../utledning/rettingen.ts';
import {
  fristvarseletIKravet,
  fristvarseletSvaretGjelder,
  STANDPUNKTER_I_FRISTEN,
  standpunkterPaaFristvarselet,
} from '../spor/frist/kommando.ts';
import { utenGren } from '../typer.ts';
import type { Krav, Spor, SvarbarVarselhjemmel } from '../typer.ts';
import { STANDPUNKTER_I_FORHOLDET } from '../spor/forhold/kommando.ts';

type Data = Record<string, unknown>;

/** Standpunktene i svaret i ett spor, i rekkefølgen brevet setter dem. */
export type Sporsstandpunkter = (
  v: Svarvurdering,
  krav: Krav,
  p: SakenPaaDagen,
  nyId: () => string
) => Data[];

/** Varselet som står alene, et svar gjelder (VS-U79, VS-U87 punkt 30–32). */
export type Svaretsvarsel<H extends SvarbarVarselhjemmel = SvarbarVarselhjemmel> = H extends unknown
  ? { id: string; hjemmel: H }
  : never;

/**
 * Varslene i vederlagskravet `krav` et svar bare på varselet kan ta stilling til, der kravet selv er
 * varselet: for kravpostene (VS-U96 punkt 38, `kravposteneSomVarsler`), og etter § 34.1.2 og
 * § 34.1.3 (VS-U138, `varsleneKravetErSelv`).
 */
export interface VarsleneIKravet extends VarsleneIVederlagskravet {
  krav: string;
}

/**
 * Varselet et svar med `gjelder` i sporet `spor` gjelder, eller `null` når svaret gjelder et krav:
 * et varsel i vederlaget som står alene (VS-U79), varselet etter § 33.4 i fristen (VS-U96 punkt
 * 32), eller med `bare_varselet` varselet i kravversjonen når kravet selv er varselet (punkt 38).
 * Uten et slikt varsel er et svar med `bare_varselet` ikke et svar på et varsel.
 */
export function svaretsVarsel(
  p: SakenPaaDagen,
  { spor, gjelder, bare_varselet: bare }: { spor: Spor; gjelder: string; bare_varselet?: true }
): Svaretsvarsel | VarsleneIKravet | null {
  const u = p.saken;
  switch (spor) {
    case 'forhold':
      return null;
    case 'vederlag': {
      if (!bare) return varseletSvaretGjelder(u, gjelder);
      const poster = ubesvartePoster(p, kravposteneSomVarsler(u, gjelder));
      const varslene = ubesvarteKravvarsler(p, varsleneKravetErSelv(p, gjelder));
      return poster.length || varslene.length ? { krav: gjelder, poster, varslene } : null;
    }
    case 'frist':
      return bare ? fristvarseletIKravet(p, gjelder) : fristvarseletSvaretGjelder(u, gjelder);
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
  maal: Krav | Svaretsvarsel | VarsleneIKravet,
  p: SakenPaaDagen,
  nyId: () => string
): Data[] {
  if ('poster' in maal) {
    const krav = p.saken.spor.vederlag.krav.find((k) => k.id === maal.krav)!;
    return standpunkterBarePaaVarselet(s.vurderinger, maal, krav, nyId);
  }
  if ('hjemmel' in maal)
    return maal.hjemmel === '33.4'
      ? standpunkterPaaFristvarselet(s.vurderinger, maal, nyId)
      : standpunkterPaaVarselet(s.vurderinger, maal, nyId);
  return iSporet(STANDPUNKTER, s.spor)(s.vurderinger, maal, p, nyId);
}

/** Standpunktene i hvert spor. */
const STANDPUNKTER: Record<Spor, Sporsstandpunkter> = {
  forhold: STANDPUNKTER_I_FORHOLDET,
  vederlag: STANDPUNKTER_I_VEDERLAGET,
  frist: STANDPUNKTER_I_FRISTEN,
};
