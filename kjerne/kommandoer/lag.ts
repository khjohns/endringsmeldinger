/**
 * Lagene i svarutkastet gir forutsetningene for spørsmålene i skjemaet (#1400, #1778).
 * For forholdet står bestillingen i M-2 i BF-08, og for fristen i M-8 i BF-20.
 */

import { iSporet } from '../frosset/byggeklosser.ts';
import { kontrollerSvaretPaaFristvarselet } from '../regler/frist.ts';
import {
  kontrollerInnsigelsenSomStaar,
  kontrollerSvaretPaaVarselet,
} from '../regler/vederlag.ts';
import type { Regelsett } from '../regler/regelsett.ts';
import { lagIForholdet, type LagIForholdet } from '../spor/forhold/kommando.ts';
import {
  standpunkterPaaFristvarselet,
  type LagIFristen,
  lagIFristen,
} from '../spor/frist/kommando.ts';
import {
  standpunkterPaaVarselet,
  type LagIVederlaget,
  lagIVederlaget,
} from '../spor/vederlag/kommando.ts';
import type { Utkastlag } from '../spor/poster/kommando.ts';
import { innsigelseneFoer, varseletGjelderOgsaa3412 } from '../utledning/innsigelser.ts';
import { standpunkterISvaret } from '../format/leser.ts';
import { sierNoeOmVarselet } from './nyttelast.ts';
import { avvisteFelt } from './utkastlag.ts';
import type { Spor, SvarbarVarselhjemmel } from '../typer.ts';
import type { SakenPaaDagen } from '../utledning/rettingen.ts';
import type { Svarutkast } from './kommando.ts';
import type { Svaretsvarsel } from './standpunkter.ts';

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

/** Spørsmålene i svaret på et varsel som står alene. */
export type Varselspoersmaal = 'varslet_i_tide' | 'godtar_justering' | 'hovedkrav_varslet_i_tide';

/** Lagene i svaret på et varsel som står alene: ingen forutsetninger og ingen standpunkter. */
export type LagPaaVarselet = Utkastlag<never, Varselspoersmaal>;

/**
 * De stilte spørsmålene i svaret på `varselet`, i rekkefølgen brevet setter dem: rettidigheten
 * for alle hjemlene, justeringen bare etter § 34.3.3, og hovedvarselet etter § 34.1.2 når
 * svaret også gjelder det.
 */
function stiltePaaVarselet(varselet: Svaretsvarsel, p: SakenPaaDagen): Varselspoersmaal[] {
  const ut: Varselspoersmaal[] = ['varslet_i_tide'];
  if (varselet.hjemmel === '34.3.3') ut.push('godtar_justering');
  if (varselet.hjemmel !== '33.4' && varseletGjelderOgsaa3412(p, varselet.id, varselet.hjemmel))
    ut.push('hovedkrav_varslet_i_tide');
  return ut;
}

/**
 * Spørsmålene i svaret på varselet `varselet` som står alene (`Utkastlag`-formen, #2821): det
 * regelen stiller, det den krever besvart, og det kontrollen ved sending avviser, lest av de
 * samme kontrollene som sendingen gjennom `avvisteFelt`. `INGEN_INNSIGELSE` (VS-U110) står ved
 * `varslet_i_tide`, med samme predikat som sendingen (`sierNoeOmVarselet`). Et spørsmål som er
 * ubesvart, står i `ubesvart`, ikke i `ugyldig`; en ukjent feltavvisning og svar på spørsmål som
 * ikke stilles, står i `ugyldig` under sitt eget feltnavn, som sendingen.
 */
export function lagForVarselsvaret(
  utkast: Svarutkast,
  varselet: Svaretsvarsel<SvarbarVarselhjemmel>,
  p: SakenPaaDagen
): LagPaaVarselet {
  const v = utkast.vurderinger as Record<string, unknown>;
  const hjemmel = varselet.hjemmel;
  const stilt: Varselspoersmaal[] = stiltePaaVarselet(varselet, p);
  const feil: Record<string, string> = {};

  if (hjemmel === '33.4') {
    Object.assign(
      feil,
      avvisteFelt(() => kontrollerSvaretPaaFristvarselet(v))
    );
  } else {
    const tidligere = innsigelseneFoer(p, 'vederlag');
    const staar = tidligere.some((x) => x.gjelder === varselet.id && x.hjemmel === hjemmel);
    const gjelderOgsaa3412 = varseletGjelderOgsaa3412(p, varselet.id, hjemmel);
    Object.assign(
      feil,
      avvisteFelt(() =>
        kontrollerSvaretPaaVarselet(
          hjemmel as never,
          v,
          staar,
          'varselet',
          gjelderOgsaa3412
        )
      )
    );
    if (p.dag === null) {
      Object.assign(
        feil,
        avvisteFelt(() => kontrollerInnsigelsenSomStaar('varselet', v, staar))
      );
      if (gjelderOgsaa3412) {
        Object.assign(
          feil,
          avvisteFelt(() =>
            kontrollerInnsigelsenSomStaar(
              'varselet',
              v,
              tidligere.some((x) => x.gjelder === varselet.id && x.hjemmel === '34.1.2'),
              'hovedkrav_varslet_i_tide'
            )
          )
        );
      }
    }
  }

  // VS-U110: et svar som bare sier «i tide» uten stående innsigelse, avvises ved sendingen.
  // Predikatet er sendingens (`sierNoeOmVarselet`); her på standpunktene utkastet gir, lest
  // gjennom `standpunkterISvaret` så `i_tide` blir `iTide` som i et lagret svar.
  let n = 0;
  const nyId = () => `utkast-${n++}`;
  const raa =
    hjemmel === '33.4'
      ? standpunkterPaaFristvarselet(utkast.vurderinger, varselet as never, nyId)
      : standpunkterPaaVarselet(
          utkast.vurderinger,
          varselet as never,
          nyId
        );
  const lagrede = raa.length
    ? standpunkterISvaret(utkast.spor, { standpunkter: raa, utregning: {} })
    : [];
  if (
    lagrede.length > 0 &&
    !Object.keys(feil).length &&
    !lagrede.some((st) => sierNoeOmVarselet(st, utkast.spor, p))
  ) {
    feil['varselet.varslet_i_tide'] ??=
      'Svaret på varselet sier ikke noe ut over at varselet kom i tide.';
  }

  const erUbesvart = (spoersmaal: Varselspoersmaal): boolean => {
    const felt = `varselet.${spoersmaal}`;
    const grunn = feil[felt];
    return grunn !== undefined && grunn.startsWith('mangler');
  };

  const ubesvart: LagPaaVarselet['ubesvart'] = stilt
    .filter(erUbesvart)
    .map((spoersmaal) => ({ spoersmaal }));

  const ugyldig: LagPaaVarselet['ugyldig'] = [];
  for (const [felt, grunn] of Object.entries(feil)) {
    const spoersmaal = felt.replace(/^varselet\./, '') as Varselspoersmaal;
    const kjent = (['varslet_i_tide', 'godtar_justering', 'hovedkrav_varslet_i_tide'] as const).includes(
      spoersmaal
    );
    const ubesvartFelt = kjent && grunn.startsWith('mangler');
    if (!ubesvartFelt) ugyldig.push({ spoersmaal });
  }

  return { stilt: stilt.map((spoersmaal) => ({ spoersmaal })), ubesvart, ugyldig, standpunkter: [] };
}
