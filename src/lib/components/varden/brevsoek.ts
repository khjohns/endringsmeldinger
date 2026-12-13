import type { Brevet } from './lesing';
import { TRAADEN } from './tekster/traaden';

export type Utdrag = { foer: string; ord: string; etter: string };

/** Søker i frosne avsnitt (MM-U50) og i feltene som identifiserer brevet i tråden. */
export function finnBrev(brev: readonly Brevet[], soek: string) {
  const ord = soek.trim();
  if (!ord) return new Map<string, Utdrag | null>();
  const moenster = new RegExp(ord.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'iu');
  const treff = new Map<string, Utdrag | null>();
  for (const b of brev) {
    const feltene = [
      TRAADEN.hva(b),
      b.brevtittel ?? '',
      b.nummer === null ? '' : TRAADEN.nummer(b.nummer),
      b.merking ?? '',
      ...[b, ...b.ogsaaLagtTil].flatMap((r) => r.vedlegg.map((v) => v.filnavn)),
    ];
    const tekst = (b.avsnitt ?? [])
      .flatMap((a) => [a.overskrift, a.laast, a.utdypning])
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    const funnet = moenster.exec(tekst);
    if (funnet) {
      const start = funnet.index;
      const slutt = start + funnet[0].length;
      const foer = Math.max(0, start - 30);
      const etter = Math.min(tekst.length, slutt + 40);
      treff.set(b.id, {
        foer: (foer ? '… ' : '') + tekst.slice(foer, start),
        ord: funnet[0],
        etter: tekst.slice(slutt, etter) + (etter < tekst.length ? ' …' : ''),
      });
    } else if (feltene.some((felt) => moenster.test(felt))) {
      treff.set(b.id, null);
    }
  }
  return treff;
}
