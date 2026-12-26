import type { VentendeBrev } from '#lib/api/godkjenning.ts';

/** Ruta til brevet, som argumentene til `resolve`. */
export const brevlenken = (b: Pick<VentendeBrev, 'prosjekt_id' | 'sak_id' | 'pakke_id'>) =>
  [
    '/[prosjektId]/[sakId]/godkjenning/[pakkeId]',
    { prosjektId: b.prosjekt_id, sakId: b.sak_id, pakkeId: b.pakke_id },
  ] as const;
