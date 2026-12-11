/**
 * Partene og referansene øverst i brevet, satt sammen av det frosne brevhodet (LV-U88, LV-U90,
 * #1173). PDF-en (`server/levering.ts`) og visningen (`Brev.svelte`) leser dem herfra, så de ikke
 * setter dem sammen hver for seg.
 */

import { PARTEN, stor } from './ordlyd.ts';
import type { Brevhode, Part } from '../typer.ts';

/** Hilsenen over underskriften, når brevhodet har avsenderens navn (LV-U25, #2857). */
export const HILSENEN = 'Med vennlig hilsen';

export interface Hodelinje {
  tekst: string;
  dempet?: boolean;
}

export interface Referansefelt {
  etikett: string;
  verdier: string[];
}

/** Avsenderen, mottakeren, Deres ref. og Vår ref. i hodet. Partens navn er dempet. */
export interface Brevhodefeltene {
  avsender: Hodelinje[];
  mottaker: Hodelinje[];
  deres: Referansefelt;
  vaar: Referansefelt;
}

/**
 * Feltene i hodet i brevet fra `part` med merkingen `merking` og referansene `deresRef`, av
 * brevhodet `hode`. Et brev eldre enn brevhodet har bare partene og referansene. Saksnummeret i
 * WebSak er byggherrens referanse, så det står under Vår ref. i et brev fra byggherren og under
 * Deres ref. i et brev fra totalentreprenøren (LV-U88, LV-U91).
 */
export function brevhodefeltene(
  hode: Pick<Brevhode, 'avsender' | 'mottaker' | 'websak_saksnummer'> | undefined,
  part: Part,
  merking: string | null,
  deresRef: readonly string[]
): Brevhodefeltene {
  const byggherren = part === 'BH';
  const fra = stor(PARTEN[part]);
  const websak = hode?.websak_saksnummer ? [hode.websak_saksnummer] : [];
  const avsender = hode?.avsender.organisasjon;
  const mottaker = hode?.mottaker;
  return {
    avsender: [{ tekst: avsender ?? fra }, ...(avsender ? [{ tekst: fra, dempet: true }] : [])],
    mottaker: [
      ...(mottaker?.organisasjon ? [{ tekst: mottaker.organisasjon }] : []),
      ...(mottaker?.navn ? [{ tekst: `v/ ${mottaker.navn}` }] : []),
      { tekst: stor(PARTEN[byggherren ? 'TE' : 'BH']), dempet: true },
    ],
    deres: {
      etikett: !byggherren && websak.length ? 'Deres ref. (saksnr.):' : 'Deres ref.:',
      verdier: [...deresRef, ...(byggherren ? [] : websak)],
    },
    vaar: {
      etikett: byggherren && websak.length ? 'Vår ref. (saksnr.):' : 'Vår ref.:',
      verdier: [...(merking ? [merking] : []), ...(byggherren ? websak : [])],
    },
  };
}
