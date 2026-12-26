/**
 * Datoene ved spørsmålet om varselet: når totalentreprenøren ble klar over forholdet, når varselet
 * og kravet ble sendt, med brevet hver dato står i. Skjemaene leser dem herfra (G-10 i BF-52).
 * Modulen sier ikke om varselet kom i tide.
 */

import { sisteDatoopplysning } from '../spor/forhold/utledning.ts';
import type { OppgittDatofelt } from '../typer.ts';
import { datoenDetBleSendt } from './dagene.ts';
import { varselEtter3412KrevesIkke } from './gjeldende.ts';
import type { Datoopplysning, Enkeltvarselhjemmel, Utledning } from './typer.ts';
import { varseletFoerBrevet } from './varslene.ts';

/** Et varsel eller et krav med datoen det ble sendt. */
export interface DatertUtsagn {
  id: string;
  /** Brevet varselet eller kravet står i. */
  dokument: string;
  dato: string;
}

export interface DatoeneVedVarselet {
  /** Totalentreprenørens siste opplysning om datoen etter VS-U86 punkt 1. */
  klarOver: Datoopplysning | null;
  /** Det første varselet etter hjemmelen (`varseletFoerBrevet`), som kan være kravet. */
  varselet: DatertUtsagn | null;
  kravet: DatertUtsagn | null;
}

/** Varselet eller kravet `id` med datoen det ble sendt, eller `null` når det ikke er i saken. */
export function utsagnetMedDatoen(u: Utledning, id: string): DatertUtsagn | null {
  const dokument = u.elementer[id]?.hendelse;
  if (dokument === undefined) return null;
  return { id, dokument, dato: datoenDetBleSendt(u, { id, dokument }) };
}

/**
 * Det første varselet etter hjemmelen. OV-U15: krever ikke § 34.1.2 varsel, er et krav ikke varselet,
 * bare et eget varsel.
 */
const varselet = (u: Utledning, hjemmel: Enkeltvarselhjemmel): string | undefined =>
  hjemmel === '34.1.2' && varselEtter3412KrevesIkke(u)
    ? u.spor.vederlag.varsler['34.1.2']?.id
    : varseletFoerBrevet(u, hjemmel);

/**
 * Datoene for kravet `krav`, eller for et nytt krav når det er utelatt. `felt` er datoen kategorien
 * har, og `null` når den ikke har noen.
 */
export function datoeneVedVarselet(
  u: Utledning,
  hjemmel: Enkeltvarselhjemmel,
  krav?: string,
  felt: OppgittDatofelt | null = 'klar_over_forholdet'
): DatoeneVedVarselet {
  const varsel = varselet(u, hjemmel);
  return {
    klarOver: felt && sisteDatoopplysning(u, felt),
    varselet: varsel === undefined ? null : utsagnetMedDatoen(u, varsel),
    kravet: krav === undefined ? null : utsagnetMedDatoen(u, krav),
  };
}
