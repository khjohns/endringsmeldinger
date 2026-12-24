// Modellen i `saken.ts`, i formatet for runde 5 (#3462). Ikke en uavhengig lesning.
import { gyldige, kravet, posten, sak, spoer, stryk } from '../saken.ts';
import { UAVKLART } from '../format.ts';
import type { KravSvar, Svar, Utsagn } from './format.ts';

export function les(utsagn: Utsagn[]): Svar {
  const alle = gyldige(utsagn as Parameters<typeof gyldige>[0]), s = stryk(alle), x = sak(utsagn as Parameters<typeof sak>[0]);
  if (x.endringsordre) return { endringsordre: true, forholdet: null, vederlag: null, frist: null };
  const spor = (n: 'vederlag' | 'frist'): KravSvar => {
    const k = kravet(s, n);
    if (!k || k === UAVKLART) return k as KravSvar;
    const p = k.poster.map((y) => [y, posten(s, k.versjon, y)] as const);
    return {
      versjon: k.versjon, sum: p.reduce((a, [, y]) => a + (typeof y.avklart === 'number' ? y.avklart : 0), 0),
      poster: Object.fromEntries(p.map(([y, z]) => [y.id, { krevd: y.krevd !== null, innsigelser: Object.fromEntries(Object.entries(z.innsigelser).map(([v, i]) => [v, i.status])), spoer: spoer(alle, k, y), enigeHvisITide: z.enigeHvisITide, avklart: z.avklart }])),
    };
  };
  return { endringsordre: false, forholdet: x.forholdet as Svar['forholdet'], vederlag: spor('vederlag'), frist: spor('frist') };
}
export const hull = [];
