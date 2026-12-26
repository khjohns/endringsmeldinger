/**
 * Byggherrens tidligere innsigelse ved hvert varsel et svar tar stilling til, som svarskjemaene viser for alle
 * bestemmelsene (#3454).
 */

import type { Innsigelseshjemmel, MenerOmVarselet, Spor } from '#kjerne/typer.ts';
import type { TidligereInnsigelse as InnsigelsenIKjernen } from '#kjerne/utledning/innsigelser.ts';
import { innsigelseneVedVarslene } from '#kjerne/utledning/visning.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';
import { datoenDetBleSendt } from './kontekst.svelte.ts';
import { betegnelsenPaa, navnetIBrevet } from './vederlagskrav.ts';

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
  /** Det byggherren sist mente om varselet etter punkt 32.2, og brevet det står i (VS-U146 punkt 12 og 14). */
  sist?: { dokument: string; sendt: string; mener: MenerOmVarselet };
}

/** Byggherrens siste innsigelse mot varselet etter punkt 32.2. */
function sisteInnsigelseIForholdet(u: Utledning): TidligereInnsigelse['sist'] {
  return u.journal
    .flatMap((h) => (h.art === 'dokument' ? h.dokument.svar : []))
    .filter((s) => s.spor === 'forhold')
    .flatMap((s) =>
      s.standpunkter.flatMap((p) =>
        p.art === 'rettidighet' && !p.iTide
          ? [{ dokument: s.dokument, sendt: datoenDetBleSendt(u, s), mener: p.mener ?? 'for_sent' }]
          : []
      )
    )
    .at(-1);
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
      ...(hjemmel === '32.2' && utfall !== 'vises' ? { sist: sisteInnsigelseIForholdet(u) } : {}),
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
