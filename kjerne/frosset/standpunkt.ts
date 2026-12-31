import { FRYSING_I_FORHOLDET } from '../spor/forhold/frysing.ts';
import {
  FRYSING_I_VEDERLAGET,
  standpunkteneGodkjennerVederlaget,
} from '../spor/vederlag/frysing.ts';
import { FRYSING_I_FRISTEN, standpunkteneGodkjennerFristen } from '../spor/frist/frysing.ts';
import type { Enighetsgrunnlag, Svar } from '../typer.ts';

export const FRYSING = {
  forhold: FRYSING_I_FORHOLDET,
  frist: FRYSING_I_FRISTEN,
  vederlag: FRYSING_I_VEDERLAGET,
};

/** MM-U79. Godkjenningen kontrolleres mot standpunktene i brevet. */
export function sammenfallStemmer(svar: Svar): boolean {
  // Forholdet lagrer ikke et eget sammenfall som må kontrolleres.
  if (svar.spor === 'forhold') return true;
  const b = svar.beslutningsgrunnlag;
  // Kontroller brevet uten å kalle dagens regel for nye svar.
  const godkjent =
    svar.spor === 'frist'
      ? standpunkteneGodkjennerFristen(svar)
      : standpunkteneGodkjennerVederlaget(svar);
  return (
    (b.godkjenner_hele_kravet === undefined || b.godkjenner_hele_kravet === godkjent) &&
    b.sammenfall === (godkjent && !b.maa_godtas_paa_nytt)
  );
}

export function enighetsgrunnlag(svar: Svar, kilde: Enighetsgrunnlag['kilde']): Enighetsgrunnlag {
  const { regelversjon } = svar.beslutningsgrunnlag;
  const frysing = FRYSING[svar.spor];
  return {
    spor: svar.spor,
    svar: svar.id,
    kilde,
    regelversjon,
    utfall: frysing.utfall(svar),
    vilkaar: frysing.vilkaar,
  };
}
