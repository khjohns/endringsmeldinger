/**
 * Byggherrens tidligere innsigelse ved hvert varsel et svar tar stilling til, som svarskjemaene viser for alle
 * bestemmelsene (#3454).
 */

import type { Innsigelseshjemmel, Spor } from '#kjerne/typer.ts';
import type { TidligereInnsigelse as InnsigelsenIKjernen } from '#kjerne/utledning/innsigelser.ts';
import { innsigelseneVedVarslene } from '#kjerne/utledning/visning.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { betegnelsenPaa, navnetIBrevet } from './vederlagskrav.ts';

export { endredeVarselstandpunkter } from '#kjerne/utledning/visning.ts';

/** Det innsigelsen gjaldt: bare varselet, kravposten med et annet varsel, eller en annen kravpost. */
export type InnsigelsenGjaldt = 'varselet' | 'annet_varsel' | 'annen_kravpost';

export interface TidligereInnsigelse {
  hjemmel: Innsigelseshjemmel;
  /** Varselet, eller kravposten når varselet er for en. */
  gjelder: string;
  /** Betegnelsen når den gjelder for en kravpost. */
  kravpost: string | null;
  utfall: InnsigelsenIKjernen['utfall'];
  iTideBetyr: InnsigelsenIKjernen['iTideBetyr'];
  gjaldt: InnsigelsenGjaldt;
  /** Brevet med varselet kravet eller kravposten viser til nå, når det er et annet enn det innsigelsen gjelder. */
  annetVarsel: string | null;
  dokument: string;
  /** Brevet med varselet innsigelsen ble gjort gjeldende mot. */
  motBrevet: string | null;
  /** Dagen brevet ble sendt. */
  sendt: string;
  /** Navnet på kravpostene den er gjort gjeldende for. */
  kravposter: string[];
  omtale?: InnsigelsenIKjernen['omtale'];
}

/** Innsigelsene for et svar på kravet eller varselet `svaretGjelder`, eller det gjeldende kravet. */
export const tidligereInnsigelser = (
  u: Utledning,
  spor: Spor,
  svaretGjelder?: string
): TidligereInnsigelse[] =>
  innsigelseneVedVarslene(u, spor, svaretGjelder).map(
    ({
      gjelder,
      hjemmel,
      omtale,
      utfall,
      iTideBetyr,
      dokument,
      dag,
      gjortGjeldendeFor,
      annetVarsel,
      motBrevet,
    }) => ({
      gjelder,
      kravpost: betegnelsenPaa(u, gjelder),
      hjemmel,
      omtale,
      utfall,
      iTideBetyr,
      annetVarsel,
      gjaldt: annetVarsel
        ? 'annet_varsel'
        : gjortGjeldendeFor.length && !gjortGjeldendeFor.includes(gjelder)
          ? 'annen_kravpost'
          : 'varselet',
      dokument,
      motBrevet,
      sendt: dag,
      kravposter: gjortGjeldendeFor.map((id) => navnetIBrevet(u, id, dokument)),
    })
  );

/** Innsigelsen som står, eller som byggherren må ta stilling til. */
export const innsigelsenSomHindrer = <T extends TidligereInnsigelse>(
  innsigelsene: readonly T[]
): T | undefined => innsigelsene.find((x) => x.utfall !== 'vises');

/** Innsigelsen byggherren må ta stilling til for hver kravpost (VS-U137 punkt 5). */
export const uavklarteForPostene = <T extends TidligereInnsigelse>(
  innsigelsene: readonly T[]
): Map<string, T> =>
  new Map(innsigelsene.filter((x) => x.iTideBetyr === 'gjelder_ikke').map((x) => [x.gjelder, x]));
