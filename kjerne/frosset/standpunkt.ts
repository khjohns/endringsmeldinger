import type { Svarsfrysing } from './byggeklosser.ts';
import { FRYSING_I_FORHOLDET, standpunkteneGodkjennerForholdet } from '../spor/forhold/frysing.ts';
import {
  FRYSING_I_VEDERLAGET,
  standpunkteneGodkjennerVederlaget,
} from '../spor/vederlag/frysing.ts';
import { FRYSING_I_FRISTEN, standpunkteneGodkjennerFristen } from '../spor/frist/frysing.ts';
import type {
  Enighetsgrunnlag,
  FoerstGitt,
  MenerOmVarselet,
  Innsigelseshjemmel,
  Spor,
  Svar,
} from '../typer.ts';

export interface StandpunktTilVarselet {
  gjelder: string;
  hjemmel: Innsigelseshjemmel;
  iTide: boolean;
  /** Brevet standpunktet står i. */
  dokument: string;
}

/**
 * Byggherrens innsigelse mot varselet eller kravposten `gjelder` etter `hjemmel` som står før brevet,
 * med brevet den først ble gjort gjeldende i (`innsigelseneFoer` i utledningen, #2750).
 */
export interface InnsigelseFoer {
  /** Grunnen til innsigelsen etter 33.4 er endret siden første brev. */
  endretGrunn?: true;
  gjelder: string;
  hjemmel: Innsigelseshjemmel;
  dokument: string;
}

/** En innsigelse byggherren må ta stilling til om gjelder varselet eller kravposten `gjelder`. */
export interface UavklartFoer extends InnsigelseFoer {
  /** Brevet med varselet kravet eller kravposten viser til nå, når det er et annet enn det innsigelsen gjelder. */
  annetVarsel: string | null;
}

/** VS-U146 punkt 12–14. Første kilde og det som er gjort gjeldende siden siste frafall. */
export interface Innsigelseskilde {
  hjemmel: Innsigelseshjemmel;
  gitt: FoerstGitt;
  foerst: MenerOmVarselet;
  ment: MenerOmVarselet;
  svar: string;
}

/**
 * Innsigelsene som står før brevet i hvert spor (`innsigelseneFoer`), og `uavklart`: innsigelsene byggherren
 * tar stilling til om også gjelder en annen kravpost eller et annet varsel (`innsigelserBrevetKanSvarePaa`).
 */
export interface InnsigelseneISporene extends Readonly<Record<Spor, readonly InnsigelseFoer[]>> {
  readonly kilder: readonly Innsigelseskilde[];
  readonly uavklart: readonly UavklartFoer[];
}

/** Innsigelsene for et dokument uten svar. */
export const INGEN_INNSIGELSER: InnsigelseneISporene = {
  forhold: [],
  vederlag: [],
  frist: [],
  kilder: [],
  uavklart: [],
};

export const FRYSING: Record<Spor, Svarsfrysing> = {
  forhold: FRYSING_I_FORHOLDET,
  frist: FRYSING_I_FRISTEN,
  vederlag: FRYSING_I_VEDERLAGET,
};

/** MM-U79. Godkjenningen kontrolleres mot standpunktene i brevet. */
export function sammenfallStemmer(svar: Svar): boolean {
  const b = svar.beslutningsgrunnlag;
  // Les standpunktene som ble lagret, uten å kalle dagens regel for nye svar.
  const godkjent =
    svar.spor === 'frist'
      ? standpunkteneGodkjennerFristen(svar)
      : svar.spor === 'vederlag'
        ? standpunkteneGodkjennerVederlaget(svar)
        : standpunkteneGodkjennerForholdet(svar);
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
