/**
 * Vedleggene lastet opp til utkastene i en sak som finnes (#1653, #3329). Et vedlegg slettes fra
 * mellomlageret når ingen av utkastene har det lenger. Det samme dokumentet kan stå i flere, som i
 * korrespondansen og i kravet som legges til fra den.
 */

import { tick } from 'svelte';
import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
import type { VedleggForNySak } from './nysak';
import { MOTTATT } from './tekster';

/** ID-ene til vedleggene i `verdi`, uansett hvor de står. */
export function vedleggeneI(verdi: unknown, funnet = new Set<string>()): Set<string> {
  if (typeof verdi !== 'object' || verdi === null) return funnet;
  if ('vedlegg_id' in verdi && typeof verdi.vedlegg_id === 'string') funnet.add(verdi.vedlegg_id);
  for (const x of Object.values(verdi)) vedleggeneI(x, funnet);
  return funnet;
}

export interface Utkastvedlegg {
  /** Grensen for filvalget i utkastet `noekkel`. */
  grense(noekkel: string): VedleggForNySak;
  /**
   * Utkastet `noekkel` er sendt eller forkastet: en opplasting som er i gang, avvises, og vedleggene ingen av
   * utkastene har lenger, slettes.
   */
  forkast(noekkel: string): void;
  /** Vedleggene i et utkast som er lagret i nettleseren (#3465), slettes med det som de andre. */
  gjenoppta(utkast: unknown): void;
}

/** `iBruk` gir utkastene og journalen. Et vedlegg som står der, slettes ikke. */
export function utkastvedlegg(
  kjernesak: Pick<Kjernesakkontekst, 'lastOppVedlegg' | 'slettVedlegg'>,
  iBruk: () => unknown
): Utkastvedlegg {
  // Bare det som er lastet opp i et utkast, slettes; et utkast kan også vise vedlegg som er bundet av et brev.
  const lastetOpp = new Set<string>();
  const utkastene = new Map<string, VedleggForNySak>();

  async function slettUbrukte(vedlegg: Iterable<string>) {
    // Korrespondansen fjernes før kravet eller svaret med de samme vedleggene finnes.
    await tick();
    const brukt = vedleggeneI(iBruk());
    const ubrukte = [...vedlegg].filter((id) => lastetOpp.has(id) && !brukt.has(id));
    for (const id of ubrukte) lastetOpp.delete(id);
    // Et vedlegg som ikke lar seg slette, ligger ubundet i mellomlageret og ved ikke noe brev.
    await Promise.allSettled(ubrukte.map((id) => kjernesak.slettVedlegg(id)));
  }

  function nyGrense(noekkel: string) {
    const forkastet = () => utkastene.get(noekkel) !== grense;
    // Feilen hindrer at filvalget legger vedlegget i et utkast som er borte.
    const kontroller = () => {
      if (forkastet()) throw new Error(MOTTATT.forkastet);
    };
    const grense: VedleggForNySak = {
      async lastOpp(fil) {
        kontroller();
        const lastet = await kjernesak.lastOppVedlegg(fil);
        lastetOpp.add(lastet.vedlegg_id);
        if (forkastet()) void slettUbrukte([lastet.vedlegg_id]);
        kontroller();
        return lastet;
      },
      slett: (vedleggId) => slettUbrukte([vedleggId]),
    };
    return grense;
  }

  return {
    gjenoppta(utkast) {
      for (const id of vedleggeneI(utkast)) lastetOpp.add(id);
    },
    grense(noekkel) {
      const grense = utkastene.get(noekkel) ?? nyGrense(noekkel);
      utkastene.set(noekkel, grense);
      return grense;
    },
    forkast(noekkel) {
      utkastene.delete(noekkel);
      void slettUbrukte(lastetOpp);
    },
  };
}
