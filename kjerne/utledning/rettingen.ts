/**
 * Rettingen av datoen for et varsel eller et krav lagt til som korrespondanse (punkt 8 og 18 i
 * samlevedtaket for retting av sendt brev, MM-U59, og MM-U63): rettingen gjelder
 * straks som TEs siste opplysning, også når datoen er tidligere. Datoen som gjelder, er premiss for
 * nye svar og for hvilket varsel eller krav som er det første varselet løsningen kjenner (VS-U86).
 * Hvilket krav eller svar som var gjeldende, avgjøres av datoen som gjaldt den dagen det ble sendt,
 * og en senere retting endrer det ikke (punkt 18, OV-U123 punkt 17, A1 i #2509).
 */

import { foerDagen } from '../format/leser.ts';
import type { Utledning } from './typer.ts';

/** En retting av datoen, slik den står i journalen. */
export interface Retting {
  id: string;
  /** Dokumentet rettingen står i. */
  dokument: string;
  /** Varselet eller kravet datoen gjelder. */
  gjelder: string;
  /** Den nye datoen. */
  dato: string;
  /** Dagen brevet med rettingen ble sendt (OV-U98). */
  sendt: string | null;
}

export const sisteRettingFor = (
  rettinger: readonly Retting[],
  gjelder: string,
  foer: (retting: Retting) => boolean = () => true
): Retting | undefined => rettinger.filter((r) => r.gjelder === gjelder && foer(r)).at(-1);

/**
 * Datoen som gjelder for varselet eller kravet `gjelder`: datoen i den siste rettingen, ellers
 * `oppgitt`, datoen TE først oppga. `foer` avgrenser til rettingene før et svar, så et svar står
 * med datoen som gjaldt da det ble sendt (punkt 8).
 */
export function datoEtterRettingene(
  rettinger: readonly Retting[],
  gjelder: string,
  oppgitt: string | null,
  foer?: (retting: Retting) => boolean
): string | null {
  return sisteRettingFor(rettinger, gjelder, foer)?.dato ?? oppgitt;
}

declare const PAA_DAGEN: unique symbol;

/**
 * Saken slik den var dagen et brev ble sendt (punkt 8 i samlevedtaket for retting av sendt brev,
 * MM-U59, og OV-U98). Oppslagene som avhenger av dagen, krever verdien, så en kaller ikke kan lese
 * dem med hele saken. `sakenPaaDagen` lager den, én gang per kommando eller utkast.
 */
export interface SakenPaaDagen<U extends { rettinger: readonly Retting[] } = Utledning> {
  readonly [PAA_DAGEN]: true;
  /** Dagen et brev lagt til ble sendt, og `null` for et brev fra løsningen, som sendes nå. */
  readonly dag: string | null;
  /** Rettingene sendt til og med dagen. Uten dag er det alle. */
  readonly rettinger: readonly Retting[];
  /**
   * Hele saken, for det som følger journalen og ikke dagen: sperrene etter rekkefølgen brevene ble
   * lagt til i (OV-U123), og totalentreprenørens egne opplysninger.
   */
  readonly saken: U;
}

export const sakenPaaDagen = <U extends { rettinger: readonly Retting[] }>(
  saken: U,
  dag: string | null
): SakenPaaDagen<U> =>
  ({
    dag,
    rettinger:
      dag === null ? saken.rettinger : saken.rettinger.filter((r) => !foerDagen(dag, r.sendt)),
    saken,
  }) as SakenPaaDagen<U>;

/** Saken nå, med alle rettingene: for et brev fra løsningen, og for det som med vilje leser saken nå. */
export const sakenNaa = <U extends { rettinger: readonly Retting[] }>(saken: U): SakenPaaDagen<U> =>
  sakenPaaDagen(saken, null);
