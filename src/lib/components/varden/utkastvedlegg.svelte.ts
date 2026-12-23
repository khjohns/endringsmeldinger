/**
 * Vedleggene i et utkast i en sak som finnes (#1653): grensen for filvalget, om noe lastes opp, og
 * `forkast`, som sletter vedleggene fra mellomlageret. Den hører til utkastet, ikke til skjemaet,
 * for en opplasting går videre når parten forlater skjemaet.
 */

import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Kjernevedlegg, VedleggForNySak } from './nysak';
import { MOTTATT } from './tekster';

export interface Utkastvedlegg {
  readonly laster: boolean;
  grense: VedleggForNySak;
  forkast(vedlegg: readonly Kjernevedlegg[]): void;
}

export function utkastvedlegg(
  kjernesak: Pick<Kjernesakkontekst, 'lastOppVedlegg' | 'slettVedlegg'>
): Utkastvedlegg {
  let paagaar = $state(0);
  let forkastet = false;
  // Feilen hindrer at filvalget legger vedlegget i et utkast som er borte.
  const kontroller = () => {
    if (forkastet) throw new Error(MOTTATT.forkastet);
  };
  const slett = (vedleggId: string) => kjernesak.slettVedlegg(vedleggId);
  // Et vedlegg som ikke lar seg slette, ligger ubundet i mellomlageret og ved ikke noe brev.
  const slettStille = (v: Kjernevedlegg) => void slett(v.vedlegg_id).catch(() => {});
  return {
    get laster() {
      return paagaar > 0;
    },
    grense: {
      async lastOpp(fil) {
        kontroller();
        paagaar += 1;
        try {
          const lastet = await kjernesak.lastOppVedlegg(fil);
          if (forkastet) slettStille(lastet);
          kontroller();
          return lastet;
        } finally {
          paagaar -= 1;
        }
      },
      slett,
    },
    forkast(vedlegg) {
      forkastet = true;
      vedlegg.forEach(slettStille);
    },
  };
}
