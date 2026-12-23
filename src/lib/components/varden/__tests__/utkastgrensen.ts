/** Grensen for vedleggene i et skjema som prøves alene, uten `Vardensak`. */

import type { Kjernesakkontekst } from '#lib/kjernesak/kontekst.svelte.ts';
import { utkastvedlegg } from '../utkastvedlegg.ts';

export const utkastgrensen = (kjernesak: Kjernesakkontekst) =>
  utkastvedlegg(kjernesak, () => null).grense('skjemaet');
