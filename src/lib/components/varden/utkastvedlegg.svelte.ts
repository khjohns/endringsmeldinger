/**
 * Vedleggene i et utkast i en sak som finnes (#1653): grensen og statusen for filvalget, og
 * `forkast`, som sletter vedleggene fra mellomlageret. Den hører til utkastet, ikke til skjemaet,
 * for en opplasting går videre når parten forlater skjemaet.
 */

import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Kjernevedlegg, Opplastingsstatus, VedleggForNySak } from './nysak';
import { MOTTATT } from './tekster';

export interface Utkastvedlegg {
  status: Opplastingsstatus;
  grense: VedleggForNySak;
  forkast(vedlegg: readonly Kjernevedlegg[]): void;
}

export function utkastvedlegg(
  kjernesak: Pick<Kjernesakkontekst, 'lastOppVedlegg' | 'slettVedlegg'>
): Utkastvedlegg {
  const status = $state<Opplastingsstatus>({ venter: [], feil: [] });
  let forkastet = false;
  // Feilen hindrer at filvalget legger vedlegget i et utkast som er borte.
  const kontroller = () => {
    if (forkastet) throw new Error(MOTTATT.forkastet);
  };
  const slett = (vedleggId: string) => kjernesak.slettVedlegg(vedleggId);
  // Et vedlegg som ikke lar seg slette, ligger ubundet i mellomlageret og ved ikke noe brev.
  const slettStille = (v: Kjernevedlegg) => void slett(v.vedlegg_id).catch(() => {});
  return {
    status,
    grense: {
      async lastOpp(fil) {
        kontroller();
        const lastet = await kjernesak.lastOppVedlegg(fil);
        if (forkastet) slettStille(lastet);
        kontroller();
        return lastet;
      },
      slett,
    },
    forkast(vedlegg) {
      forkastet = true;
      vedlegg.forEach(slettStille);
    },
  };
}
