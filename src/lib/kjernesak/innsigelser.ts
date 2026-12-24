/**
 * Byggherrens tidligere innsigelse ved hvert varsel et svar tar stilling til, som svarskjemaene viser for alle
 * bestemmelsene (#3454).
 */

import { erKravpostvarselhjemmel, type Innsigelseshjemmel, type Spor } from '#kjerne/typer.ts';
import { tidligereInnsigelser as innsigelseneVedVarslene } from '#kjerne/utledning/innsigelser.ts';
import type { TidligereInnsigelse as InnsigelsenIKjernen } from '#kjerne/utledning/innsigelser.ts';
import { sakenPaaDagen } from '#kjerne/utledning/rettingen.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { navnetIBrevet } from './vederlagskrav.ts';

/** Det innsigelsen gjaldt: bare varselet, kravposten med et annet varsel, eller en annen kravpost. */
export type InnsigelsenGjaldt = 'varselet' | 'annet_varsel' | 'annen_kravpost';

export interface TidligereInnsigelse {
  hjemmel: Innsigelseshjemmel;
  /** Varselet, eller kravposten når varselet er for en. */
  gjelder: string;
  utfall: InnsigelsenIKjernen['utfall'];
  gjaldt: InnsigelsenGjaldt;
  /** Brevet med varselet kravet eller kravposten viser til nå, når det er et annet enn det innsigelsen gjelder. */
  annetVarsel: string | null;
  dokument: string;
  /** Dagen brevet ble sendt. */
  sendt: string;
  /** Navnet på kravpostene den er gjort gjeldende for. */
  kravposter: string[];
}

/** Innsigelsene for et svar sendt `sendt`, på kravet eller varselet `svaretGjelder`, eller det gjeldende kravet. */
export const tidligereInnsigelser = (
  u: Utledning,
  spor: Spor,
  sendt: string | null = null,
  svaretGjelder?: string
): TidligereInnsigelse[] =>
  innsigelseneVedVarslene(sakenPaaDagen(u, sendt), spor, svaretGjelder).map(
    ({ gjelder, hjemmel, utfall, dokument, dag, gjortGjeldendeFor, annetVarsel }) => ({
      gjelder,
      hjemmel,
      utfall,
      annetVarsel,
      gjaldt: annetVarsel
        ? 'annet_varsel'
        : gjortGjeldendeFor.length && !gjortGjeldendeFor.includes(gjelder)
          ? 'annen_kravpost'
          : 'varselet',
      dokument,
      sendt: dag,
      kravposter: gjortGjeldendeFor.map((id) => navnetIBrevet(u, id, dokument)),
    })
  );

/** Innsigelsen som står, eller som byggherren må ta stilling til. */
export const innsigelsenSomHindrer = <T extends Pick<TidligereInnsigelse, 'utfall'>>(
  innsigelsene: readonly T[]
): T | undefined => innsigelsene.find((x) => x.utfall !== 'vises');

/** Innsigelsen byggherren må ta stilling til for hver kravpost (VS-U137 punkt 5). */
export const uavklarteForPostene = (
  u: Utledning,
  sendt: string | null = null
): Map<string, TidligereInnsigelse> =>
  new Map(
    tidligereInnsigelser(u, 'vederlag', sendt)
      .filter((x) => x.utfall === 'ta_stilling' && erKravpostvarselhjemmel(x.hjemmel))
      .map((x) => [x.gjelder, x])
  );
