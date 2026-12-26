/**
 * Datoene ved spørsmålet om varselet: når totalentreprenøren ble klar over forholdet, når varselet
 * og kravet ble sendt, med brevet hver dato står i. Skjemaene leser dem herfra (G-10 i BF-52).
 * Modulen sier ikke om varselet kom i tide.
 */

import { stedet } from '../spor/forhold/format.ts';
import {
  sisteDatoopplysning,
  varseletForForholdssvaret,
  varsleneEtterDato,
} from '../spor/forhold/utledning.ts';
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
  /**
   * Det første varselet etter hjemmelen (`varseletFoerBrevet`), som kan være kravet. Etter § 32.2 er det
   * varselet påberopelsen bygger på.
   */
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
 * Varselet etter § 32.2 den gjeldende påberopelsen bygger på (VS-U146 punkt 9 og 10), også når det står i et
 * dokument. Uten en påberopelse som sier det, er det det første i saken.
 */
function varseletEtter322(u: Utledning): DatertUtsagn | null {
  const krav = u.spor.forhold.gjeldendeKrav;
  const [foerst] = varsleneEtterDato(u, krav);
  if (foerst && 'dokument' in foerst.henvisning)
    return { id: foerst.id, dokument: stedet(foerst), dato: foerst.henvisning.dato };
  const id = varseletForForholdssvaret(u, krav);
  return id === undefined ? null : utsagnetMedDatoen(u, id);
}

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
  const varsel = hjemmel === '32.2' ? undefined : varselet(u, hjemmel);
  return {
    klarOver: felt && sisteDatoopplysning(u, felt),
    varselet:
      hjemmel === '32.2'
        ? varseletEtter322(u)
        : varsel === undefined
          ? null
          : utsagnetMedDatoen(u, varsel),
    kravet: krav === undefined ? null : utsagnetMedDatoen(u, krav),
  };
}
