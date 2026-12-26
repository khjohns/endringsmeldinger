/**
 * Datoene ved spørsmålet om varselet, med brevene de står i (G-10 i BF-52). Kjernen velger varselet
 * og datoene (`datoeneVedVarselet`), og modulen finner brevene og radene skjemaene viser.
 */

import type { OppgittDatofelt } from '#kjerne/typer.ts';
import type { Enkeltvarselhjemmel, Utledning } from '#kjerne/utledning/typer.ts';
import {
  datoeneVedVarselet,
  utsagnetMedDatoen,
  type DatertUtsagn,
} from '#lib/kjernesak/kontekst.svelte.ts';
import type { Datorad } from './Datorader.svelte';
import { brevet, type Brevet } from './lesing';
import { SKJEMA, brevref, dato, kalenderdager } from './tekster';

/** Et varsel eller et krav med datoen, og brevet eller dokumentet det står i. */
export interface DatertMedBrev extends Omit<DatertUtsagn, 'dokument'> {
  brev: Brevet;
}

export interface VarselsdatoeneMedBrev {
  /** Når totalentreprenøren ble klar over forholdet eller mottok pålegget. */
  klarOver: { dato: string; brev: Brevet } | null;
  /** Det første varselet, eller `null` når det er `kravet` selv. */
  varselet: DatertMedBrev | null;
  kravet: DatertMedBrev | null;
}

const medBrev = (u: Utledning, x: DatertUtsagn | null): DatertMedBrev | null =>
  x && { id: x.id, dato: x.dato, brev: brevet(u, x.dokument)! };

/** Varselet eller kravet `id` med datoen og brevene. */
export const datertMedBrev = (u: Utledning, id: string): DatertMedBrev | null =>
  medBrev(u, utsagnetMedDatoen(u, id));

/** Datoene for kravet `krav`, eller for et nytt krav når det er utelatt. */
export function varselsdatoene(
  u: Utledning,
  hjemmel: Enkeltvarselhjemmel,
  krav?: string,
  felt?: OppgittDatofelt | null
): VarselsdatoeneMedBrev {
  const { klarOver, varselet, kravet } = datoeneVedVarselet(u, hjemmel, krav, felt);
  return {
    klarOver: klarOver && { dato: klarOver.dato, brev: brevet(u, klarOver.dokument)! },
    varselet: varselet?.id === krav ? null : medBrev(u, varselet),
    kravet: medBrev(u, kravet),
  };
}

/** Raden for varselet eller kravet, med brevet datoen kommer fra. */
export const datoraden = (navn: string, x: DatertMedBrev | null): Datorad[] =>
  x ? [{ navn, verdi: dato(x.dato), kilde: brevref(x.brev) }] : [];

/** Navnene på radene som skiller skjemaene. */
export interface Datonavnene {
  klarOver: string;
  /** Kravet når saken har et eget varsel, og når kravet er varselet. */
  kravet: string;
  kravetSomVarsel: string;
  /** Tiden når kravet er varselet. */
  tidTilKravet: string;
}

/** Radene i et svar: når parten ble klar over forholdet, varselet, kravet og tiden til varselet. */
export function datoradene(
  { klarOver, varselet, kravet }: VarselsdatoeneMedBrev,
  navn: Datonavnene
): Datorad[] {
  const R = SKJEMA.datorader;
  const maaltTil = (varselet ?? kravet)?.dato;
  return [
    ...(klarOver
      ? [{ navn: navn.klarOver, verdi: dato(klarOver.dato), kilde: R.oppgittI(klarOver.brev) }]
      : []),
    ...datoraden(R.varslet, varselet),
    ...datoraden(varselet ? navn.kravet : navn.kravetSomVarsel, kravet),
    ...(klarOver && maaltTil
      ? [
          {
            navn: varselet ? R.tidTilVarselet : navn.tidTilKravet,
            verdi: R.kalenderdager(kalenderdager(klarOver.dato, maaltTil)),
            sum: true,
          },
        ]
      : []),
  ];
}
