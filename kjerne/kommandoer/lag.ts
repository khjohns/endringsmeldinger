/**
 * Lagene i svarutkastet gir forutsetningene for spørsmålene i skjemaet (#1400, #1778).
 * For forholdet står bestillingen i M-2 i BF-08, og for fristen i M-8 i BF-20.
 */

import { iSporet } from '../frosset/byggeklosser.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { lagIForholdet, type LagIForholdet } from '../spor/forhold/kommando.ts';
import { lagIFristen, type LagIFristen } from '../spor/frist/kommando.ts';
import { lagIVederlaget, type LagIVederlaget } from '../spor/vederlag/kommando.ts';
import type { Spor } from '../typer.ts';
import type { SakenPaaDagen } from '../utledning/rettingen.ts';
import type { Svarutkast } from './kommando.ts';

/**
 * Lagene i et svarutkast i ett spor, med sporets egen type for lagene (`Utkastlag`). Lagene fra
 * forholdet leses på dagen (`lageneIUtkastet`), og kravversjonen er den utkastet gjelder
 * (`kravetUtkastetGjelder`, D-7 i BF-49).
 */
export type Sporslag<L> = (utkast: Svarutkast, p: SakenPaaDagen, regler: Regelsett) => L;

const LAG: Record<Spor, Sporslag<LagIForholdet | LagIVederlaget | LagIFristen>> = {
  forhold: lagIForholdet,
  vederlag: lagIVederlaget,
  frist: lagIFristen,
};

/** Lagene i svarutkastet, med sporets type. */
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'vederlag' },
  p: SakenPaaDagen,
  regler: Regelsett
): LagIVederlaget;
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'frist' },
  p: SakenPaaDagen,
  regler: Regelsett
): LagIFristen;
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'forhold' },
  p: SakenPaaDagen,
  regler: Regelsett
): LagIForholdet;
export function lagForUtkastet(
  utkast: Svarutkast,
  p: SakenPaaDagen,
  regler: Regelsett
): LagIForholdet | LagIVederlaget | LagIFristen;
export function lagForUtkastet(
  utkast: Svarutkast,
  p: SakenPaaDagen,
  regler: Regelsett
): LagIForholdet | LagIVederlaget | LagIFristen {
  const lag = iSporet(LAG, utkast.spor);
  return lag(utkast, p, regler);
}
