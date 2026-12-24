/**
 * Datoene ved spørsmålet om varselet, med brevene de står i (G-10 i BF-52). Kjernen velger varselet
 * og datoene (`datoeneVedVarselet`), og modulen finner brevene og radene skjemaene viser.
 */

import type { OppgittDatofelt } from '#kjerne/typer.ts';
import type { Enkeltvarselhjemmel } from '#kjerne/utledning/typer.ts';
import {
  datoeneVedVarselet,
  utsagnetMedDatoen,
  type DatertUtsagn,
  type SakenPaaDagen,
} from '#lib/kjernesak/kontekst.svelte.ts';
import type { Datorad } from './Datorader.svelte';
import { brevet, type Brevet } from './lesing';
import { SKJEMA, brevref, dato } from './tekster';

/** Et varsel eller et krav med datoen som gjaldt på dagen, og brevene. */
export interface DatertMedBrev {
  id: string;
  /** `null` når parten ikke har oppgitt en dato som kan leses. */
  dato: string | null;
  /** Totalentreprenøren har oppgitt datoen for det som ble sendt utenfor løsningen. */
  oppgitt: boolean;
  brev: Brevet;
  /** Brevet med rettingen datoen kommer fra, eller `null`. */
  rettetI: Brevet | null;
}

export interface VarselsdatoeneMedBrev {
  /** Når totalentreprenøren ble klar over forholdet eller mottok pålegget. */
  klarOver: { dato: string; brev: Brevet } | null;
  /** Det første varselet, som kan være kravet. */
  varselet: DatertMedBrev | null;
  /** Varselet når det ikke er kravet. */
  egetVarsel: DatertMedBrev | null;
  kravet: DatertMedBrev | null;
}

const medBrev = ({ saken }: SakenPaaDagen, x: DatertUtsagn | null): DatertMedBrev | null =>
  x && {
    id: x.id,
    dato: x.dato,
    oppgitt: x.oppgitt,
    brev: brevet(saken, x.dokument)!,
    rettetI: x.rettetI === null ? null : brevet(saken, x.rettetI),
  };

/** Varselet eller kravet `id` med datoen og brevene. */
export const datertMedBrev = (p: SakenPaaDagen, id: string): DatertMedBrev | null =>
  medBrev(p, utsagnetMedDatoen(p, id));

/** Datoene for kravet `krav`, eller for et nytt krav når det er utelatt. */
export function varselsdatoene(
  p: SakenPaaDagen,
  hjemmel: Enkeltvarselhjemmel,
  krav?: string,
  felt?: OppgittDatofelt
): VarselsdatoeneMedBrev {
  const { klarOver, varselet, kravet } = datoeneVedVarselet(p, hjemmel, krav, felt);
  const varsel = medBrev(p, varselet);
  return {
    klarOver: klarOver && { dato: klarOver.dato, brev: brevet(p.saken, klarOver.dokument)! },
    varselet: varsel,
    egetVarsel: varsel?.id === krav ? null : varsel,
    kravet: medBrev(p, kravet),
  };
}

/** Raden for varselet eller kravet, med brevet datoen kommer fra. Uten en dato står ingen rad. */
export const datoraden = (navn: string, x: DatertMedBrev | null): Datorad[] =>
  x?.dato
    ? [
        {
          navn,
          verdi: dato(x.dato),
          kilde: x.rettetI ? SKJEMA.datorader.rettetI(x.rettetI) : brevref(x.brev),
        },
      ]
    : [];
