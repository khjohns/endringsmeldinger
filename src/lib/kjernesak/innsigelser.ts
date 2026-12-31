/**
 * Byggherrens tidligere innsigelse ved hvert varsel et svar tar stilling til, som svarskjemaene viser for alle
 * bestemmelsene (#3454).
 */

import type { Innsigelseshjemmel, Spor } from '#kjerne/typer.ts';
import type { TidligereInnsigelse as InnsigelsenIKjernen } from '#kjerne/utledning/innsigelser.ts';
import { innsigelseneVedVarslene } from '#kjerne/utledning/visning.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { betegnelsenPaa, navnetIBrevet } from './vederlagskrav.ts';

export {
  endredeVarselstandpunkter,
  harInnsigelseEtter322,
  utenforInnsigelsen,
} from '#kjerne/utledning/visning.ts';

export interface TidligereInnsigelse {
  varsel: string;
  hjemmel: Innsigelseshjemmel;
  /** Varselet, eller kravposten når varselet er for en. */
  gjelder: string;
  /** Betegnelsen når den gjelder for en kravpost. */
  kravpost: string | null;
  utfall: InnsigelsenIKjernen['utfall'];
  /** Brevet med varselet kravet eller kravposten viser til nå, når det er et annet enn det innsigelsen gjelder. */
  annetVarsel: string | null;
  dokument: string;
  /** Brevet med varselet innsigelsen ble gjort gjeldende mot. */
  motBrevet: string | null;
  /** Dagen brevet ble sendt. */
  sendt: string;
  /** Den er gjort gjeldende bare for andre kravposter enn den i `gjelder`. */
  annenKravpost: boolean;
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
      varsel,
      hjemmel,
      omtale,
      utfall,
      dokument,
      dag,
      gjortGjeldendeFor,
      annetVarsel,
      annenKravpost,
      motBrevet,
    }) => ({
      gjelder,
      varsel,
      kravpost: betegnelsenPaa(u, gjelder),
      hjemmel,
      omtale,
      utfall,
      annetVarsel,
      annenKravpost,
      dokument,
      motBrevet,
      sendt: dag,
      kravposter: gjortGjeldendeFor.map((id) => navnetIBrevet(u, id, dokument)),
    })
  );

/** Innsigelsen spørsmålet om varselet vises med: den som står, ellers den første som gjaldt noe annet. */
export const innsigelsenVedSpoersmaalet = <T extends TidligereInnsigelse>(
  innsigelsene: readonly T[]
): T | undefined => innsigelsene.find((x) => x.utfall === 'staar') ?? innsigelsene[0];
