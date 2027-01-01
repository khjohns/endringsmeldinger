/**
 * Datoene ved spørsmålet om varselet: når totalentreprenøren ble klar over forholdet, når varselet
 * og kravet ble sendt, med brevet hver dato står i. Skjemaene leser dem herfra (G-10 i BF-52).
 * Modulen sier ikke om varselet kom i tide.
 */

import { dokumenterI } from '../format/leser.ts';
import { varseloppslag } from '../format/varselendringer.ts';
import { stedet } from '../spor/forhold/format.ts';
import {
  sisteDatoopplysning,
  varseletForForholdssvaret,
  varsleneEtterDato,
} from '../spor/forhold/utledning.ts';
import type { OppgittDatofelt } from '../typer.ts';
import { alleKravene } from './bortfallet.ts';
import { datoenDetBleSendt } from './dagene.ts';
import { varselEtter3412KrevesIkke } from './gjeldende.ts';
import type { Datoopplysning, Enkeltvarselhjemmel, Utledning } from './typer.ts';
import {
  egetVarselEtter3412,
  foersteFristvarsel,
  foerstSendt,
  varsleneForFristkravet,
  varsleneForVederlagskravet,
  varseletFoerBrevet,
} from './varslene.ts';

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
 * Det første varselet kan stå i et dokument (VS-U163, VS-U164). OV-U15: krever
 * ikke § 34.1.2 varsel, er et krav varselet bare når totalentreprenøren har valgt det.
 */
function varselet(u: Utledning, hjemmel: Enkeltvarselhjemmel, krav?: string): DatertUtsagn | null {
  const fristkrav =
    krav === undefined ? u.spor.frist.gjeldendeKrav : u.spor.frist.krav.find((k) => k.id === krav);
  if (hjemmel === '33.4' && fristkrav) {
    const v = foersteFristvarsel(varsleneForFristkravet(u, fristkrav));
    return v
      ? {
          id: v.id,
          dokument: 'dokument' in v.henvisning ? v.henvisning.dokument : v.henvisning.hendelse,
          dato: v.henvisning.dato,
        }
      : null;
  }
  if (hjemmel !== '34.1.2') {
    const id = varseletFoerBrevet(u, hjemmel);
    return id === undefined ? null : utsagnetMedDatoen(u, id);
  }
  const kravene = alleKravene(u, 'vederlag');
  const erBareKrav = (id: string) => {
    const krav = kravene.find((k) => k.id === id);
    return !!krav && !egetVarselEtter3412(krav);
  };
  const versjon = krav === undefined ? undefined : kravene.find((k) => k.id === krav);
  const varslene = varsleneForVederlagskravet(u, versjon).filter(
    (v) => !varselEtter3412KrevesIkke(u) || !erBareKrav(v.id)
  );
  const foerst = foerstSendt(varslene, (v) => v.dato);
  if (!foerst) return null;
  const { id, dokument, dato } = foerst;
  return { id, dokument, dato };
}

/**
 * Varselet etter § 32.2 den gjeldende påberopelsen bygger på (VS-U146 punkt 9 og 10), også når det står i et
 * dokument. Uten et valgt varsel er det ingen varseldato.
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
 * Datoen totalentreprenøren sist oppga for dokumentet (VS-U146 punkt 10 og 11), eller `null` når varslene i
 * det har ulike datoer. Et varsel de ikke bygger på, har datoen dokumentet ble registrert med.
 * Varselet har samme ID når dokumentet rettes (VS-U174).
 */
export function datoenForDokumentet(u: Utledning, dokument: string): string | null {
  const d = u.dokumentene.find((x) => x.id === dokument);
  if (!d) return null;
  const oppgitt = [...varseloppslag([...dokumenterI(u.journal)]).kjente.values()].flatMap(
    ({ varsel: { id, henvisning: h } }) =>
      'dokument' in h ? [{ punkt: h.element ?? id, dato: h.dato }] : []
  );
  const datoene = new Set(
    d.innhold.flatMap((p) => {
      if (p.avsender !== 'TE' || !p.varsel_id) return [];
      const forPunktet = oppgitt.flatMap((o) => (o.punkt === p.varsel_id ? [o.dato] : []));
      return forPunktet.length ? forPunktet : [d.sendt];
    })
  );
  const [datoen] = datoene;
  return datoene.size === 1 ? datoen! : null;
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
  return {
    klarOver: felt && sisteDatoopplysning(u, felt),
    varselet: hjemmel === '32.2' ? varseletEtter322(u) : varselet(u, hjemmel, krav),
    kravet: krav === undefined ? null : utsagnetMedDatoen(u, krav),
  };
}
