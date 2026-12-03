import { VEDERLAGSVARSLENES_NAVN } from '#kjerne/frosset/brevtittel.ts';
import type { VarseletErGitt, VarseletIVederlaget } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Brevref } from '../lesing';
import { brevref } from './felles';
import { haerdet, hjemmelsmerke } from './format';
import { liten } from './fristkrav';

/**
 * Tidslinja «Varsler og datoer» og blokken «Varsler du kan sende» på siden for vederlaget
 * (U-1–U-4 i BF-52). Navnene er kjernens (`VEDERLAGSVARSLENES_NAVN`, U-2).
 */
export const VARSLENE = haerdet({
  tittel: 'Varsler og datoer',
  blokk: 'Varsler du kan sende',
  navn: (hjemmel: VarseletIVederlaget['hjemmel']) => VEDERLAGSVARSLENES_NAVN[hjemmel],
  punkt: (hjemmel: string) => hjemmelsmerke(hjemmel),
  send: 'Send varsel',
  /** U-4: navnet for skjermleseren sier hvilket varsel. */
  sendNavn: (navn: string) => `Send ${liten(navn)}`,
  /** U-3: brevet varselet er gitt i, med lenke til brevet i tråden. */
  gitt: {
    kravet: 'Gitt med kravet i',
    sendt: 'Sendt i',
    lagt_til: 'Lagt til som',
  } satisfies Record<VarseletErGitt, string>,
  /** Lenken til brevet i tråden. */
  brev: (b: Brevref) => brevref(b),
  akseptfrist: 'Akseptfrist for byggherrens svar',
  akseptfristKilde: (b: Brevref) => `Svaret i ${brevref(b)}`,
});
