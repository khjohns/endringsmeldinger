/**
 * Valget av varslene etter punkt 32.2 påberopelsen bygger på (VS-U146 punkt 9 og 10), og kontrollen av datoene
 * (punkt 17). Kjernen sier hvilke varsler som kan velges (`varsleneSomKanVelges`).
 */

import type { Varselvalg } from '#kjerne/kommandoer/kommando.ts';
import type { OppgittDatofelt } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { varsleneEtterDato, varsleneSomKanVelges } from '#lib/kjernesak/kontekst.svelte.ts';
import { brevet } from './lesing';
import { VARSELVALGET } from './tekster';

/** Påberopelsen selv er varselet. */
export const DETTE_BREVET = 'paaberopelsen';

/** Datoen påberopelsen oppgir, med hva den gjelder. */
export interface OppgittIPaaberopelsen {
  felt: OppgittDatofelt;
  dato: string;
}

/** Påberopelsen i saken bygger på et varsel, så en ny versjon må velge (VS-U146 punkt 9, VS-U167). */
export const byggerPaaVarsler = (u: Utledning) =>
  varsleneEtterDato(u, u.spor.forhold.gjeldendeKrav).length > 0;

/** Valgene i skjemaet. Påberopelsen selv står sist, for den sendes sist. */
export const varselvalgene = (u: Utledning) => [
  ...varsleneSomKanVelges(u).map((v) => ({
    verdi: v.valg.varsel,
    tekst: VARSELVALGET.navn(v),
    forklaring: VARSELVALGET.sted(
      brevet(u, 'dokument' in v.sted ? v.sted.dokument : v.sted.hendelse)!,
      v
    ),
  })),
  {
    verdi: DETTE_BREVET,
    tekst: VARSELVALGET.detteBrevet,
    forklaring: VARSELVALGET.detteBrevetHjelp,
  },
];

/**
 * Varslene som er krysset av. Før totalentreprenøren har valgt, er det de påberopelsen bygger på, eller
 * brevet selv når det er den første.
 */
export function valgteVarsler(u: Utledning, valgt: readonly string[] | undefined): string[] {
  const alle = varsleneSomKanVelges(u);
  if (valgt)
    return valgt.filter((x) => x === DETTE_BREVET || alle.some((v) => v.valg.varsel === x));
  const brukt = alle.filter((v) => v.brukt).map((v) => v.valg.varsel);
  return brukt.length || u.spor.forhold.gjeldendeKrav ? brukt : [DETTE_BREVET];
}

/** Varslene som er krysset av, slik kommandoen tar dem. */
export function varslerIKommandoen(
  u: Utledning,
  valgt: readonly string[] | undefined
): Varselvalg[] {
  const valgte = valgteVarsler(u, valgt);
  return [
    ...varsleneSomKanVelges(u).flatMap((v) => (valgte.includes(v.valg.varsel) ? [v.valg] : [])),
    ...(valgte.includes(DETTE_BREVET) ? [DETTE_BREVET as Varselvalg] : []),
  ];
}

/** Datoene for de avkryssede varslene. Påberopelsen selv sendes i dag og er ikke med. */
export const datoeneForVarslene = (
  u: Utledning,
  valgt: readonly string[] | undefined
): string[] => {
  const valgte = valgteVarsler(u, valgt);
  return varsleneSomKanVelges(u).flatMap((v) => (valgte.includes(v.valg.varsel) ? [v.dato] : []));
};

/** Påminnelsen når et varsel er sendt før pålegget ble mottatt eller forholdet kjent (VS-U146 punkt 17). */
export function datokontrollen(
  varslene: readonly string[],
  oppgitt: OppgittIPaaberopelsen | null
): string | null {
  const foerst = [...varslene].filter(Boolean).sort()[0];
  return oppgitt?.dato && foerst && foerst < oppgitt.dato
    ? VARSELVALGET.kontrollerDatoene(foerst, oppgitt)
    : null;
}
