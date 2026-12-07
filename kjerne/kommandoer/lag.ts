/**
 * Lagene i svarutkastet gir forutsetningene for spørsmålene i skjemaet (#1400, #1778).
 * For forholdet står bestillingen i M-2 i BF-08, og for fristen i M-8 i BF-20.
 */

import { rettidighetenStaarIBrevet } from '../frosset/brevtekst.ts';
import { iSporet } from '../frosset/byggeklosser.ts';
import { standpunkterISvaret } from '../format/leser.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { lagIForholdet, type LagIForholdet } from '../spor/forhold/kommando.ts';
import { lagIFristen, type LagIFristen } from '../spor/frist/kommando.ts';
import { lagIVederlaget, type LagIVederlaget } from '../spor/vederlag/kommando.ts';
import type { Hjemmel, Spor } from '../typer.ts';
import { innsigelseneISporene } from '../utledning/innsigelser.ts';
import { medRettingeneTil } from '../utledning/rettingen.ts';
import type { Utledning } from '../utledning/utled.ts';
import type { Svarutkast } from './kommando.ts';
import { standpunkter, svaretsVarsel } from './standpunkter.ts';
import { kravetUtkastetGjelder } from './utkastlag.ts';

/**
 * Lagene i et svarutkast i ett spor, med sporets egen type for lagene (`Utkastlag`). `sendt` er
 * dagen et svar lagt til ble sendt, og `null` for et svar fra løsningen. Lagene fra forholdet leses
 * på dagen (`lageneIUtkastet`), og kravversjonen er den utkastet gjelder (`kravetUtkastetGjelder`,
 * D-7 i BF-49).
 */
export type Sporslag<L> = (
  utkast: Svarutkast,
  u: Utledning,
  regler: Regelsett,
  sendt: string | null
) => L;

const LAG: Record<Spor, Sporslag<LagIForholdet | LagIVederlaget | LagIFristen>> = {
  forhold: lagIForholdet,
  vederlag: lagIVederlaget,
  frist: lagIFristen,
};

/** Lagene i svarutkastet, med sporets type. */
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'vederlag' },
  u: Utledning,
  regler: Regelsett,
  sendt?: string | null
): LagIVederlaget;
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'frist' },
  u: Utledning,
  regler: Regelsett,
  sendt?: string | null
): LagIFristen;
export function lagForUtkastet(
  utkast: Svarutkast & { spor: 'forhold' },
  u: Utledning,
  regler: Regelsett,
  sendt?: string | null
): LagIForholdet;
export function lagForUtkastet(
  utkast: Svarutkast,
  u: Utledning,
  regler: Regelsett,
  sendt?: string | null
): LagIForholdet | LagIVederlaget | LagIFristen;
export function lagForUtkastet(
  utkast: Svarutkast,
  u: Utledning,
  regler: Regelsett,
  sendt: string | null = null
): LagIForholdet | LagIVederlaget | LagIFristen {
  const lag = iSporet(LAG, utkast.spor);
  return lag(utkast, u, regler, sendt);
}

/**
 * Standpunktene om rettidighet i svarutkastet som ikke står i brevet når det sendes (VS-U108), med
 * hjemmelen og det de gjelder. Standpunktene og innsigelsene fra svarene før leses som når svaret
 * skrives, så skjemaet kan vite det før brevet kan lages (#2736). `sendt` er som i
 * `lagForUtkastet`.
 */
export function rettidighetenUtenforBrevet(
  utkast: Svarutkast,
  u: Utledning,
  sendt: string | null = null
): { hjemmel: Hjemmel; gjelder: string }[] {
  const maal = svaretsVarsel(u, utkast, sendt) ?? kravetUtkastetGjelder(u, utkast, sendt);
  // Forholdet uten resultat kan ikke leses; resultatet endrer ikke rettidigheten (som `lagIForholdet`).
  const v = utkast.vurderinger;
  const lesbart =
    utkast.spor === 'forhold' && v.resultat == null
      ? { ...utkast, vurderinger: { ...v, resultat: 'avslaatt' } }
      : utkast;
  let n = 0;
  const lagret = standpunkter(
    lesbart,
    maal,
    medRettingeneTil(u, sendt),
    () => `utkast-${n++}`,
    sendt
  );
  const rettidighet = lagret.filter((d) => d.art === 'rettidighet');
  if (!rettidighet.length) return [];
  const les = (liste: typeof lagret) =>
    standpunkterISvaret(utkast.spor, { standpunkter: liste, utregning: {} });
  // Vederlaget og fristen kontrollerer utregningen, som utkastet ikke har før dagene og beløpene er
  // besvart. Forholdet har ingen utregning, men krever standpunktet til forholdet.
  const lest = utkast.spor === 'forhold' ? les(lagret) : rettidighet.flatMap((d) => les([d]));
  const innsigelser = innsigelseneISporene(u, { sendt, medSammeDag: true });
  return lest.flatMap((p) =>
    p.art === 'rettidighet' && !rettidighetenStaarIBrevet(p, utkast.spor, innsigelser)
      ? [{ hjemmel: p.hjemmel, gjelder: p.gjelder }]
      : []
  );
}
