/** Brevene bryteren over arket går mellom (U-6 i BF-56). */
import { brevene, type Brevet } from '#lib/components/varden/lesing.ts';
import { brevtraaden } from '#lib/kjernesak/kontekst.svelte.ts';
import type { Spor } from '#kjerne/typer.ts';
import type { Utledning } from '#kjerne/utledning/typer.ts';

type Svaret = { spor: Spor; bare_varselet?: unknown };

export interface Besvart {
  brev: Brevet;
  /** Det svaret gjelder i brevet. Et krav går foran, siden brevet da også har påberopelsen eller varselet. */
  hva: 'kravet' | 'paaberopelsen' | 'varselet';
}

export interface Brevvalget {
  /** Brevene svaret gjelder, det eldste først. */
  svarerPaa: Besvart[];
  /** De nyeste først, i begge listene. */
  sammeKrav: Brevet[];
  andre: Brevet[];
}

const svarene = (kommando: Record<string, unknown>): Svaret[] =>
  ([kommando.svar].flat() as (Svaret | undefined)[]).filter((s) => s !== undefined);

export function brevvalget(u: Utledning, kommando: Record<string, unknown>): Brevvalget {
  const alle = brevene(u);
  const traaden = brevtraaden(u);
  const har = (b: Brevet, s: Svaret) =>
    (traaden.get(b.id) ?? []).some(
      (d) => d.spor === s.spor && (d.art === 'krav' || (!!s.bare_varselet && d.art === 'varsel'))
    );
  const funnet = new Map<Brevet, Besvart['hva']>();
  for (const s of svarene(kommando)) {
    const brev = alle.findLast((b) => har(b, s));
    if (!brev || funnet.get(brev) === 'kravet') continue;
    funnet.set(
      brev,
      s.spor === 'forhold' ? 'paaberopelsen' : s.bare_varselet ? 'varselet' : 'kravet'
    );
  }
  const spor = new Set(svarene(kommando).map((s) => s.spor));
  const nyesteFoerst = alle.toReversed();
  const samme = (b: Brevet) => b.spor.some((s) => spor.has(s));
  return {
    svarerPaa: alle.flatMap((brev) => {
      const hva = funnet.get(brev);
      return hva ? [{ brev, hva }] : [];
    }),
    sammeKrav: nyesteFoerst.filter(samme),
    andre: nyesteFoerst.filter((b) => !samme(b)),
  };
}
