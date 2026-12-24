/**
 * Datoene ved spørsmålet om varselet: når totalentreprenøren ble klar over forholdet, når varselet
 * og kravet ble sendt, med brevet hver dato står i. Skjemaene leser dem herfra (G-10 i BF-52).
 * Modulen sier ikke om varselet kom i tide.
 */

import { dagenSendt, datoFor, dokumenterI, foerDagen } from '../format/leser.ts';
import { sisteDatoopplysning } from '../spor/forhold/utledning.ts';
import type { OppgittDatofelt } from '../typer.ts';
import { datoenDetBleSendt } from './dagene.ts';
import { varselEtter3412KrevesIkke } from './gjeldende.ts';
import { sisteRettingFor, type SakenPaaDagen } from './rettingen.ts';
import type { Datoopplysning, Enkeltvarselhjemmel } from './typer.ts';
import { varseletFoerBrevet } from './varslene.ts';

/** Et varsel eller et krav med datoen som gjaldt på dagen. */
export interface DatertUtsagn {
  id: string;
  /** Brevet varselet eller kravet står i. */
  dokument: string;
  /** `null` når den oppgitte datoen ikke kan leses. */
  dato: string | null;
  /** Totalentreprenøren har oppgitt datoen, for det som ble sendt utenfor løsningen (OV-U80). */
  oppgitt: boolean;
  /** Brevet med rettingen datoen kommer fra (MM-U59 punkt 8 og 18), eller `null`. */
  rettetI: string | null;
}

export interface DatoeneVedVarselet {
  /** Totalentreprenørens siste opplysning om datoen etter VS-U86 punkt 1. */
  klarOver: Datoopplysning | null;
  /** Det første varselet etter hjemmelen (`varseletFoerBrevet`), som kan være kravet. */
  varselet: DatertUtsagn | null;
  kravet: DatertUtsagn | null;
}

/** Varselet eller kravet `id` med datoen som gjaldt på dagen, eller `null` når det ikke er i saken. */
export function utsagnetMedDatoen(p: SakenPaaDagen, id: string): DatertUtsagn | null {
  const dokument = p.saken.elementer[id]?.hendelse;
  if (dokument === undefined) return null;
  const brevet = [...dokumenterI(p.saken.journal)].find((d) => d.id === dokument)!;
  const rettingen = sisteRettingFor(p.rettinger, id);
  return {
    id,
    dokument,
    dato: rettingen?.dato ?? dagenSendt({ id, dokument }, brevet),
    oppgitt: datoFor({ id, dokument }, 'sendt', brevet.opplysninger) !== undefined,
    rettetI: rettingen?.dokument ?? null,
  };
}

/** Opplysningen som var totalentreprenørens siste på dagen (MM-U59 punkt 10, OV-U98). */
const datoopplysningenPaaDagen = (p: SakenPaaDagen, felt: OppgittDatofelt): Datoopplysning | null =>
  sisteDatoopplysning(
    {
      datoopplysninger: p.saken.datoopplysninger.filter(
        (o) => !foerDagen(p.dag, datoenDetBleSendt(p.saken, o))
      ),
    },
    felt
  );

/**
 * Det første varselet etter hjemmelen. OV-U15: krever ikke § 34.1.2 varsel, er et krav ikke varselet,
 * bare et eget varsel.
 */
const varselet = (p: SakenPaaDagen, hjemmel: Enkeltvarselhjemmel): string | undefined =>
  hjemmel === '34.1.2' && varselEtter3412KrevesIkke(p)
    ? p.saken.spor.vederlag.varsler['34.1.2']?.id
    : varseletFoerBrevet(p, hjemmel);

/**
 * Datoene for kravet `krav`, eller for et nytt krav når det er utelatt. `felt` er datoen kategorien
 * har, og `null` når den ikke har noen.
 */
export function datoeneVedVarselet(
  p: SakenPaaDagen,
  hjemmel: Enkeltvarselhjemmel,
  krav?: string,
  felt: OppgittDatofelt | null = 'klar_over_forholdet'
): DatoeneVedVarselet {
  const varsel = varselet(p, hjemmel);
  return {
    klarOver: felt && datoopplysningenPaaDagen(p, felt),
    varselet: varsel === undefined ? null : utsagnetMedDatoen(p, varsel),
    kravet: krav === undefined ? null : utsagnetMedDatoen(p, krav),
  };
}
