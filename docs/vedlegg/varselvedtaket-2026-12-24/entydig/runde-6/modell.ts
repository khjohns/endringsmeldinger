// Modellen i `saken.ts`, i formatet for lesernes runde 6 (#3462). Ikke en uavhengig lesning.
import { gyldige, kravet, posten, sak, spoer, stryk } from '../saken.ts';
import { UAVKLART } from '../format.ts';
import type { KravSvar, Svar, Utsagn } from './format.ts';

export function les(utsagn: Utsagn[]): Svar {
  const alle = gyldige(utsagn as Parameters<typeof gyldige>[0]), s = stryk(alle), x = sak(utsagn as Parameters<typeof sak>[0]);
  if (x.endringsordre) return { endringsordre: true, forholdet: null, vederlag: null, frist: null };
  const spor = (n: 'vederlag' | 'frist'): KravSvar => {
    const k = kravet(s, n), v = x[n];
    if (!k || k === UAVKLART || !v || typeof v === 'string') return k as KravSvar;
    const p = k.poster.map((y) => [y, posten(s, k.versjon, y)] as const);
    return {
      versjon: k.versjon, sum: v.sum, ...(n === 'frist' ? { iFristen: v.iFristen } : {}),
      poster: Object.fromEntries(p.map(([y, z]) => [y.id, {
        krevd: y.krevd !== null, innsigelser: Object.fromEntries(Object.entries(z.innsigelser).map(([i, w]) => [i, w.status])), spoer: spoer(alle, k, y),
        enigeHvisITide: z.enigeHvisITide, enigeHvisForholdet: x.girRett === 'tapt' ? 0 : z.avklart, avklart: x.girRett === 'ja' || z.tapt ? z.avklart : x.girRett === 'tapt' ? 0 : null,
      }])),
    };
  };
  return { endringsordre: false, forholdet: x.forholdet as Svar['forholdet'], vederlag: spor('vederlag'), frist: spor('frist') };
}
export const hull = [];
